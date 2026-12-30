import User, { comparePassword, hashPassword } from '../models/User.js';
import { generateAuthToken, generateToken, hashToken } from '../utils/token.js';
import {
  OTP_TTL_MS,
  OTP_MAX_ATTEMPTS,
  generateOtp,
  hashOtp,
  compareOtp,
} from '../utils/otp.js';
import { sendOtpEmail } from '../utils/sendOtpEmail.js';
import { sendWelcomeEmail } from '../utils/sendWelcomeEmail.js';
import EmailVerification from '../models/EmailVerification.js';
import Otp from '../models/Otp.js';
import PasswordReset from '../models/PasswordReset.js';
import validator from 'validator';
import jwt from 'jsonwebtoken';
import { AUTH_COOKIE_NAME, authCookieOptions } from '../utils/authCookie.js';
import UserSession from '../models/UserSession.js';
import { getDeviceName } from '../utils/deviceInfo.js';
import crypto from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import {
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI,
  GOOGLE_OAUTH_SCOPES,
  isGoogleOAuthConfigured,
} from '../config/oauth.js';
import {
  encryptSecret,
  generateTotpSecret,
  generateQrDataUrl,
  createOtpauthUri,
  verifyTotpCode,
  generateRecoveryCodes,
  hashRecoveryCodes,
  verifyRecoveryCode,
} from '../utils/twoFactor.js';

const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;
const twoFactorChallenges = new Map();

const getEmail = (value) =>
  typeof value === 'string' ? value.toLowerCase().trim() : '';

const normalizeOtp = (value) =>
  typeof value === 'number'
    ? String(value)
    : typeof value === 'string'
      ? value.trim()
      : '';

const isSixDigitOtp = (value) => /^\d{6}$/.test(value);

const isEmailConfigError = (error) =>
  error.message?.includes('must be configured') || error.code === 'ECONNREFUSED';

const emailFailureMessage = (error, fallback) =>
  isEmailConfigError(error) ? 'Email delivery is not configured.' : fallback;

const issueOtp = async ({ userId = null, email, purpose }) => {
  await Otp.updateMany(
    { email, purpose, consumedAt: null },
    { $set: { consumedAt: new Date() } },
  );

  const otp = generateOtp();
  const otpHash = await hashOtp(otp);
  await Otp.create({
    userId,
    email,
    otpHash,
    purpose,
    attempts: 0,
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });
  return otp;
};

const verifyOtpCode = async ({
  userId = null,
  email,
  purpose,
  otp,
  consume = true,
}) => {
  if (!isSixDigitOtp(otp)) {
    return {
      ok: false,
      status: 400,
      message: 'A valid 6-digit code is required.',
    };
  }

  const record = await Otp.findOne({ email, purpose }).sort({
    createdAt: -1,
  });
  if (!record) {
    return { ok: false, status: 400, message: 'Invalid code. Please try again.' };
  }
  if (userId && record.userId && String(record.userId) !== String(userId)) {
    return { ok: false, status: 400, message: 'Invalid code. Please try again.' };
  }
  if (record.consumedAt) {
    return {
      ok: false,
      status: 400,
      message: 'This code was already used. Resend a new code.',
    };
  }
  if (new Date(record.expiresAt).getTime() <= Date.now()) {
    return {
      ok: false,
      status: 400,
      message: 'Code expired. Click "Resend code" for a new one.',
    };
  }
  if ((record.attempts || 0) >= OTP_MAX_ATTEMPTS) {
    return {
      ok: false,
      status: 429,
      message: 'Too many attempts. Resend a new code.',
    };
  }

  const matches = await compareOtp(otp, record.otpHash);
  if (!matches) {
    const updated = await Otp.findOneAndUpdate(
      { _id: record._id, consumedAt: null },
      { $inc: { attempts: 1 } },
      { returnDocument: 'after' },
    );
    const attempts = updated?.attempts ?? (record.attempts || 0) + 1;
    if (attempts >= OTP_MAX_ATTEMPTS) {
      return {
        ok: false,
        status: 429,
        message: 'Too many attempts. Resend a new code.',
      };
    }
    return { ok: false, status: 400, message: 'Invalid code. Please try again.' };
  }

  const consumed = await Otp.findOneAndUpdate(
    { _id: record._id, consumedAt: null, expiresAt: { $gt: new Date() } },
    {
      $set: consume
        ? { consumedAt: new Date() }
        : { verifiedAt: new Date() },
    },
    { returnDocument: 'after' },
  );
  if (!consumed) {
    return {
      ok: false,
      status: 400,
      message: 'Code expired. Click "Resend code" for a new one.',
    };
  }

  return { ok: true };
};

export const signup = async (req, res) => {
  try {
    const { name, userName, email, password, role } = req.body;
    if (!name || !userName || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required.',
      });
    }
    if (!['buyer', 'seller'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be buyer or seller.',
      });
    }
    if (typeof email !== 'string' || !validator.isEmail(email.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid email address.',
      });
    }
    if (typeof password !== 'string' || !validator.isStrongPassword(password)) {
      return res.status(400).json({
        success: false,
        message:
          'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol characters.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      if (existingUser.deleted && !existingUser.isVerified) {
        // Free accounts left behind by an abandoned signup so the email can be
        // used again.
        await EmailVerification.deleteMany({ userId: existingUser._id });
        await Otp.deleteMany({ email: normalizedEmail });
        await User.deleteOne({ _id: existingUser._id });
      } else if (!existingUser.isVerified) {
        return res.status(409).json({
          success: false,
          requiresOtp: true,
          email: normalizedEmail,
          message:
            'This email is already registered. Enter the code we sent, or use "Resend code".',
        });
      } else {
        return res.status(409).json({
          success: false,
          message: 'User already exists.',
        });
      }
    }

    const existingUserName = await User.findOne({ userName });
    if (existingUserName) {
      if (existingUserName.deleted && !existingUserName.isVerified) {
        await EmailVerification.deleteMany({ userId: existingUserName._id });
        await Otp.deleteMany({ email: existingUserName.email });
        await User.deleteOne({ _id: existingUserName._id });
      } else {
        return res.status(409).json({
          success: false,
          message: 'Username already taken.',
        });
      }
    }

    const hashedPassword = await hashPassword(password);

    const user = await User.create({
      name,
      userName,
      email: normalizedEmail,
      password: hashedPassword,
      role,
      isVerified: false,
    });

    const otp = await issueOtp({
      userId: user._id,
      email: user.email,
      purpose: 'signup',
    });

    try {
      await sendOtpEmail(user.email, otp, 'signup');
    } catch (emailError) {
      console.error('Signup verification code email error:', emailError.message);
      // Remove the half-created account so signup and Google linking are not
      // blocked by an unverified record when email delivery is down.
      await Promise.allSettled([
        Otp.deleteMany({ userId: user._id, purpose: 'signup' }),
        User.deleteOne({ _id: user._id, isVerified: false }),
      ]);
      return res.status(503).json({
        success: false,
        message: emailFailureMessage(
          emailError,
          'Could not send the verification email. Please try again.',
        ),
      });
    }

    return res.status(201).json({
      success: true,
      requiresOtp: true,
      email: user.email,
      emailSent: true,
      message: 'Signup successful. Enter the 6-digit code we sent to your email.',
    });
  } catch (error) {
    console.error('Signup error:', error.message);

    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern || {})[0];
      return res.status(409).json({
        success: false,
        message:
          duplicateField === 'userName'
            ? 'Username already taken.'
            : 'User already exists.',
      });
    }

    if (isEmailConfigError(error)) {
      return res.status(500).json({
        success: false,
        message: 'Email delivery is not configured.',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Signup failed.',
    });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const token = req.body?.token || req.query?.token;

    if (typeof token !== 'string' || !token.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Verification token is required.',
      });
    }

    const tokenHash = hashToken(token);
    const verification = await EmailVerification.findOneAndUpdate(
      {
        tokenHash,
        expiresAt: { $gt: new Date() },
        usedAt: null,
        invalidatedAt: null,
      },
      { $set: { usedAt: new Date() } },
      { returnDocument: 'after' },
    );

    if (!verification) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification link.',
      });
    }

    const user = await User.findOneAndUpdate(
      { _id: verification.userId, isVerified: false },
      { isVerified: true, deleted: false, deletedAt: null },
      { returnDocument: 'after' },
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Email verified successfully.',
    });
  } catch (error) {
    console.error('Email verification error:', error);

    return res.status(500).json({
      success: false,
      message: 'Email verification failed.',
    });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.password) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const passwordMatches = await comparePassword(password, user.password);
    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email before logging in.',
      });
    }

    if (user.deleted) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const now = new Date();
    if (user.accountStatus !== 'active' && user.statusExpiresAt && new Date(user.statusExpiresAt) <= now) {
      user.accountStatus = 'active';
      user.statusReason = null;
      user.statusChangedAt = now;
      user.statusExpiresAt = null;
      user.statusChangedBy = null;
      await user.save();
    }
    if (user.accountStatus === 'suspended') {
      return res.status(403).json({ success: false, message: 'Your account is suspended.' });
    }
    if (user.accountStatus === 'banned') {
      return res.status(403).json({ success: false, message: 'Your account is banned.' });
    }

    if (user.twoFactorEnabled) {
      const challengeId = jwt.sign(
        { id: user._id, purpose: '2fa_challenge' },
        process.env.JWT_SECRET,
        { expiresIn: '5m' },
      );
      twoFactorChallenges.set(challengeId, { attempts: 0 });

      return res.status(200).json({
        success: true,
        requires2FA: true,
        challengeId,
        message: 'Enter your 2FA code',
      });
    }

    const session = new UserSession({
      userId: user._id,
      deviceName: getDeviceName(req.get('user-agent')),
      lastSeenAt: now,
      expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    });
    const token = generateAuthToken(user, session._id.toString());
    const tokenPayload = jwt.decode(token);
    if (!Number.isInteger(tokenPayload?.exp)) {
      throw new Error('Authentication token has no expiration.');
    }
    session.expiresAt = new Date(tokenPayload.exp * 1000);
    await session.save();
    res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions());

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      user: {
        id: user._id,
        name: user.name,
        userName: user.userName,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        avatarUrl: user.avatarUrl,
        preferences: user.preferences,
        preferredLanguage: user.preferredLanguage || 'en',
        preferredCurrency: user.preferredCurrency || 'USD',
        twoFactorEnabled: Boolean(user.twoFactorEnabled),
        recoveryCodesRemaining: Array.isArray(user.twoFactorRecoveryCodes)
          ? user.twoFactorRecoveryCodes.length
          : 0,
        authProvider: user.authProvider || 'password',
      },
    });
  } catch (error) {
    console.error('Login error:', error.message);

    if (error.message === 'JWT_SECRET is not configured') {
      return res.status(500).json({
        success: false,
        message: 'Authentication is not configured.',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Login failed.',
    });
  }
};

export const getCurrentUser = (req, res) => {
  return res.status(200).json({
    success: true,
    user: {
      id: req.user._id,
      name: req.user.name,
      userName: req.user.userName,
      email: req.user.email,
      role: req.user.role,
      isVerified: req.user.isVerified,
      accountStatus: req.user.accountStatus || 'active',
      avatarUrl: req.user.avatarUrl,
              preferences: req.user.preferences,
        preferredLanguage: req.user.preferredLanguage || 'en',
        preferredCurrency: req.user.preferredCurrency || 'USD',
        twoFactorEnabled: Boolean(req.user.twoFactorEnabled),
      recoveryCodesRemaining: Array.isArray(req.user.twoFactorRecoveryCodes)
        ? req.user.twoFactorRecoveryCodes.length
        : 0,
      authProvider: req.user.authProvider || 'password',
    },
  });
};

export const logout = async (req, res) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  let payload;
  if (token && process.env.JWT_SECRET) {
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET, {
        ignoreExpiration: true,
      });
    } catch {
      payload = null;
    }
  }

  try {
    if (payload?.sid) {
      await UserSession.updateOne(
        {
          _id: payload.sid,
          userId: payload.id,
          revokedAt: null,
        },
        { $set: { revokedAt: new Date() } },
      );
    }
  } catch (error) {
    console.error('Failed to revoke logged-out session:', error.message);
    res.clearCookie(AUTH_COOKIE_NAME, authCookieOptions());
    return res.status(500).json({
      success: false,
      message: 'Unable to revoke this login session.',
    });
  }

  res.clearCookie(AUTH_COOKIE_NAME, authCookieOptions());
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
};

export const verifySignupOtp = async (req, res) => {
  try {
    const email = getEmail(req.body?.email);
    const otp = normalizeOtp(req.body?.otp);

    if (!email || !validator.isEmail(email)) {
      return res.status(400).json({
        success: false,
        message: 'A valid email address is required.',
      });
    }
    if (!isSixDigitOtp(otp)) {
      return res.status(400).json({
        success: false,
        message: 'A valid 6-digit code is required.',
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid code. Please try again.',
      });
    }

    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'Email already verified.',
      });
    }

    const result = await verifyOtpCode({
      userId: user._id,
      email,
      purpose: 'signup',
      otp,
    });
    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        message: result.message,
      });
    }

    user.isVerified = true;
    user.deleted = false;
    user.deletedAt = null;
    await user.save();

    try {
      await sendWelcomeEmail(user.email, { role: user.role, name: user.name });
    } catch (welcomeError) {
      console.error('Welcome email error:', welcomeError.message);
    }

    return res.status(200).json({
      success: true,
      message: 'Email verified successfully.',
    });
  } catch (error) {
    console.error('Verify OTP error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Email verification failed.',
    });
  }
};

export const resendSignupOtp = async (req, res) => {
  try {
    const email = getEmail(req.body?.email);
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required.',
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    if (user.isVerified) {
      return res.status(409).json({
        success: false,
        message: 'Email is already verified.',
      });
    }

    const otp = await issueOtp({
      userId: user._id,
      email,
      purpose: 'signup',
    });

    try {
      await sendOtpEmail(user.email, otp, 'signup');
    } catch (emailError) {
      console.error('Resend verification code error:', emailError.message);
      return res.status(500).json({
        success: false,
        message: emailFailureMessage(
          emailError,
          'Could not send verification email. Try again.',
        ),
      });
    }

    return res.status(200).json({
      success: true,
      message: 'A new verification code has been sent.',
    });
  } catch (error) {
    console.error('Resend verification code error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to resend verification code.',
    });
  }
};

// Alias kept for older clients that call /resend-verification.
export const resendVerificationEmail = resendSignupOtp;

const sendPasswordResetCode = async (user) => {
  const otp = await issueOtp({
    userId: user._id,
    email: user.email,
    purpose: 'password_reset',
  });

  try {
    await sendOtpEmail(user.email, otp, 'password_reset');
  } catch (emailError) {
    console.error('Password reset code email error:', emailError.message);
    if (process.env.NODE_ENV === 'production') {
      return emailFailureMessage(
        emailError,
        'Could not send password reset email. Try again.',
      );
    }
  }
  return null;
};

export const forgotPassword = async (req, res) => {
  const { email } = req.body;

  if (typeof email !== 'string' || !validator.isEmail(email.trim())) {
    return res.status(400).json({
      success: false,
      message: 'A valid email address is required.',
    });
  }

  const normalizedEmail = email.toLowerCase().trim();

  try {
    const user = await User.findOne({
      email: normalizedEmail,
      deleted: { $ne: true },
    });

    if (user) {
      const failure = await sendPasswordResetCode(user);
      if (failure) {
        return res.status(500).json({ success: false, message: failure });
      }
    }

    return res.status(200).json({
      success: true,
      message:
        'If an account exists for this email, a reset code will be sent.',
    });
  } catch (error) {
    console.error('Forgot password error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to process the password reset request.',
    });
  }
};

export const resendPasswordResetOtp = async (req, res) => {
  const { email } = req.body;

  if (typeof email !== 'string' || !validator.isEmail(email.trim())) {
    return res.status(400).json({
      success: false,
      message: 'A valid email address is required.',
    });
  }

  const normalizedEmail = email.toLowerCase().trim();

  try {
    const user = await User.findOne({
      email: normalizedEmail,
      deleted: { $ne: true },
    });

    if (user) {
      const failure = await sendPasswordResetCode(user);
      if (failure) {
        return res.status(500).json({ success: false, message: failure });
      }
    }

    // Same response whether or not the account exists.
    return res.status(200).json({
      success: true,
      message:
        'If an account exists for this email, a new code will be sent.',
    });
  } catch (error) {
    console.error('Resend password reset code error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to resend the password reset code.',
    });
  }
};

export const verifyPasswordResetOtp = async (req, res) => {
  const email = getEmail(req.body?.email);
  const otp = normalizeOtp(req.body?.otp);

  if (!email || !validator.isEmail(email)) {
    return res.status(400).json({
      success: false,
      message: 'A valid email address is required.',
    });
  }
  if (!isSixDigitOtp(otp)) {
    return res.status(400).json({
      success: false,
      message: 'A valid 6-digit code is required.',
    });
  }

  try {
    const user = await User.findOne({ email, deleted: { $ne: true } });
    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid code. Please try again.',
      });
    }

    const result = await verifyOtpCode({
      userId: user._id,
      email,
      purpose: 'password_reset',
      otp,
      consume: false,
    });
    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        message: result.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Code verified. Choose your new password.',
    });
  } catch (error) {
    console.error('Verify password reset code error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to verify the code.',
    });
  }
};

export const resetPassword = async (req, res) => {
  const { token, email, otp, newPassword, password } = req.body || {};

  // Legacy email-link flow (old reset links already sent).
  if (typeof token === 'string' && token.trim()) {
    if (typeof password !== 'string' || !validator.isStrongPassword(password)) {
      return res.status(400).json({
        success: false,
        message:
          'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol characters.',
      });
    }

    try {
      const reset = await PasswordReset.findOneAndUpdate(
        {
          tokenHash: hashToken(token),
          expiresAt: { $gt: new Date() },
          usedAt: null,
          invalidatedAt: null,
        },
        { $set: { usedAt: new Date() } },
        { returnDocument: 'after' },
      );

      if (!reset) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired password reset link.',
        });
      }

      const user = await User.findById(reset.userId);
      if (!user || user.deleted) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired password reset link.',
        });
      }

      user.password = await hashPassword(password);
      await user.save();
      const invalidatedAt = new Date();
      await PasswordReset.updateMany(
        {
          userId: user._id,
          usedAt: null,
          invalidatedAt: null,
        },
        { $set: { invalidatedAt } },
      );

      return res.status(200).json({
        success: true,
        message: 'Password reset successful. You can now sign in.',
      });
    } catch (error) {
      console.error('Password reset error:', error.message);
      return res.status(500).json({
        success: false,
        message: 'Unable to reset the password.',
      });
    }
  }

  // OTP flow: either code + new password in one step, or a code that the user
  // already verified on the previous screen.
  const normalizedEmail = getEmail(email);
  const code = normalizeOtp(otp);
  const nextPassword = newPassword ?? password;

  if (!normalizedEmail || !validator.isEmail(normalizedEmail)) {
    return res.status(400).json({
      success: false,
      message: 'A valid email address is required.',
    });
  }
  if (code && !isSixDigitOtp(code)) {
    return res.status(400).json({
      success: false,
      message: 'A valid 6-digit code is required.',
    });
  }
  if (
    typeof nextPassword !== 'string' ||
    !validator.isStrongPassword(nextPassword)
  ) {
    return res.status(400).json({
      success: false,
      message:
        'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol characters.',
    });
  }

  try {
    const user = await User.findOne({
      email: normalizedEmail,
      deleted: { $ne: true },
    });
    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid code. Please try again.',
      });
    }

    let result;
    if (code) {
      result = await verifyOtpCode({
        userId: user._id,
        email: normalizedEmail,
        purpose: 'password_reset',
        otp: code,
      });
    } else {
      // Consume the code that was verified on the previous step.
      const verified = await Otp.findOneAndUpdate(
        {
          userId: user._id,
          email: normalizedEmail,
          purpose: 'password_reset',
          verifiedAt: { $ne: null },
          consumedAt: null,
          expiresAt: { $gt: new Date() },
        },
        { $set: { consumedAt: new Date() } },
        { sort: { createdAt: -1 }, returnDocument: 'after' },
      );
      result = verified
        ? { ok: true }
        : {
            ok: false,
            status: 400,
            message: 'Verification expired. Request a new code.',
          };
    }
    if (!result.ok) {
      return res.status(result.status).json({
        success: false,
        message: result.message,
      });
    }

    user.password = await hashPassword(nextPassword);
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password reset successful. You can now sign in.',
    });
  } catch (error) {
    console.error('Password reset error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to reset the password.',
    });
  }
};

export const setupTwoFactor = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user || user.deleted) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    if (user.twoFactorEnabled) {
      return res.status(400).json({
        success: false,
        message: '2FA already enabled',
      });
    }

    const secret = generateTotpSecret();
    const recoveryCodes = generateRecoveryCodes();
    const hashedRecoveryCodes = await hashRecoveryCodes(recoveryCodes);
    const otpauthUri = createOtpauthUri(secret, user.email);
    const qrDataUrl = await generateQrDataUrl(otpauthUri);

    user.twoFactorSecret = encryptSecret(secret);
    user.twoFactorRecoveryCodes = hashedRecoveryCodes;
    user.twoFactorEnabled = false;
    user.twoFactorEnabledAt = null;
    await user.save();

    return res.status(200).json({
      success: true,
      secret,
      qrDataUrl,
      recoveryCodes,
    });
  } catch (error) {
    console.error('2FA setup error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to set up 2FA.',
    });
  }
};

export const verifyTwoFactor = async (req, res) => {
  try {
    const code = req.body?.code;
    if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) {
      return res.status(400).json({
        success: false,
        message: 'A valid 6-digit code is required.',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.deleted) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (user.twoFactorEnabled) {
      return res.status(400).json({
        success: false,
        message: '2FA is already enabled.',
      });
    }
    if (!user.twoFactorSecret) {
      return res.status(400).json({
        success: false,
        message: '2FA setup has not been started.',
      });
    }

    const valid = verifyTotpCode(user.twoFactorSecret, code.trim(), user.email);
    if (!valid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid 2FA code.',
      });
    }

    user.twoFactorEnabled = true;
    user.twoFactorEnabledAt = new Date();
    await user.save();

    return res.status(200).json({
      success: true,
      message: '2FA enabled successfully.',
    });
  } catch (error) {
    console.error('2FA verify error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to verify 2FA.',
    });
  }
};

export const disableTwoFactor = async (req, res) => {
  try {
    const password = req.body?.password;
    const code = req.body?.code;

    if (typeof password !== 'string' || !password) {
      return res.status(400).json({
        success: false,
        message: 'Current password is required.',
      });
    }
    if (typeof code !== 'string' || !/^\d{6}$/.test(code.trim())) {
      return res.status(400).json({
        success: false,
        message: 'A valid 6-digit code is required.',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user || user.deleted) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (!user.twoFactorEnabled || !user.twoFactorSecret) {
      return res.status(400).json({
        success: false,
        message: '2FA is not enabled.',
      });
    }

    const passwordMatches = await comparePassword(password, user.password);
    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid password.',
      });
    }

    const valid = verifyTotpCode(user.twoFactorSecret, code.trim(), user.email);
    if (!valid) {
      return res.status(400).json({
        success: false,
        message: 'Invalid 2FA code.',
      });
    }

    user.twoFactorEnabled = false;
    user.twoFactorSecret = null;
    user.twoFactorRecoveryCodes = null;
    user.twoFactorEnabledAt = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: '2FA disabled successfully.',
    });
  } catch (error) {
    console.error('2FA disable error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to disable 2FA.',
    });
  }
};

export const completeTwoFactorChallenge = async (req, res) => {
  const challengeId = req.body?.challengeId;
  const code =
    typeof req.body?.code === 'string' ? req.body.code.trim() : '';

  if (typeof challengeId !== 'string' || !challengeId.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Challenge ID is required.',
    });
  }

  let payload;
  try {
    payload = jwt.verify(challengeId, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Challenge expired or invalid.',
    });
  }

  if (
    !payload ||
    typeof payload !== 'object' ||
    payload.purpose !== '2fa_challenge' ||
    typeof payload.id !== 'string'
  ) {
    return res.status(401).json({
      success: false,
      message: 'Challenge expired or invalid.',
    });
  }

  const challenge = twoFactorChallenges.get(challengeId);
  if (!challenge) {
    return res.status(401).json({
      success: false,
      message: 'Challenge expired or invalid.',
    });
  }

  if (challenge.attempts >= 3) {
    twoFactorChallenges.delete(challengeId);
    return res.status(401).json({
      success: false,
      message: 'Too many failed 2FA attempts. Please log in again.',
    });
  }

  try {
    const user = await User.findById(payload.id);
    if (!user || user.deleted || !user.twoFactorEnabled || !user.twoFactorSecret) {
      twoFactorChallenges.delete(challengeId);
      return res.status(401).json({
        success: false,
        message: 'Challenge expired or invalid.',
      });
    }

    if (user.accountStatus === 'suspended') {
      return res.status(403).json({ success: false, message: 'Your account is suspended.' });
    }
    if (user.accountStatus === 'banned') {
      return res.status(403).json({ success: false, message: 'Your account is banned.' });
    }

    let valid = false;
    let usedRecoveryCode = false;
    let recoveryCodeIndex = -1;

    if (/^\d{6}$/.test(code)) {
      valid = verifyTotpCode(user.twoFactorSecret, code, user.email);
    }

    if (!valid) {
      recoveryCodeIndex = await verifyRecoveryCode(
        code,
        user.twoFactorRecoveryCodes || [],
      );
      if (recoveryCodeIndex >= 0) {
        valid = true;
        usedRecoveryCode = true;
      }
    }

    if (!valid) {
      challenge.attempts += 1;
      if (challenge.attempts >= 3) {
        twoFactorChallenges.delete(challengeId);
      }
      return res.status(401).json({
        success: false,
        message: 'Invalid 2FA code.',
      });
    }

    if (usedRecoveryCode) {
      const remainingCodes = [...(user.twoFactorRecoveryCodes || [])];
      remainingCodes.splice(recoveryCodeIndex, 1);
      user.twoFactorRecoveryCodes = remainingCodes;
      await user.save();
    }

    const now = new Date();
    const session = new UserSession({
      userId: user._id,
      deviceName: getDeviceName(req.get('user-agent')),
      lastSeenAt: now,
      expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    });
    const token = generateAuthToken(user, session._id.toString());
    const tokenPayload = jwt.decode(token);
    if (!Number.isInteger(tokenPayload?.exp)) {
      throw new Error('Authentication token has no expiration.');
    }
    session.expiresAt = new Date(tokenPayload.exp * 1000);
    await session.save();
    res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions());

    twoFactorChallenges.delete(challengeId);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      user: {
        id: user._id,
        name: user.name,
        userName: user.userName,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        avatarUrl: user.avatarUrl,
        preferences: user.preferences,
        preferredLanguage: user.preferredLanguage || 'en',
        preferredCurrency: user.preferredCurrency || 'USD',
        twoFactorEnabled: Boolean(user.twoFactorEnabled),
        recoveryCodesRemaining: Array.isArray(user.twoFactorRecoveryCodes)
          ? user.twoFactorRecoveryCodes.length
          : 0,
        authProvider: user.authProvider || 'password',
      },
    });
  } catch (error) {
    console.error('2FA challenge error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to complete 2FA login.',
    });
  }
};

const getGoogleOAuthClient = () =>
  new OAuth2Client(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REDIRECT_URI,
  );

const getFrontendUrl = () =>
  (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

const isSafeReturnTo = (value) =>
  typeof value === 'string' &&
  value.startsWith('/') &&
  !value.startsWith('//');

export const googleAuthStart = (req, res) => {
  if (!isGoogleOAuthConfigured()) {
    return res.status(503).json({
      success: false,
      message: 'Google OAuth is not configured.',
    });
  }

  const state = crypto.randomBytes(32).toString('hex');
  const returnTo = isSafeReturnTo(req.query?.returnTo)
    ? req.query.returnTo
    : '/';
  const linkAccount = req.query?.link === '1';

  res.cookie('oauth_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 10 * 60 * 1000,
  });
  res.cookie('oauth_return_to', returnTo, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 10 * 60 * 1000,
  });
  res.cookie('oauth_link', linkAccount ? '1' : '0', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 10 * 60 * 1000,
  });

  const client = getGoogleOAuthClient();
  const url = client.generateAuthUrl({
    access_type: 'online',
    scope: GOOGLE_OAUTH_SCOPES,
    state,
    prompt: 'select_account',
  });

  return res.redirect(url);
};

export const googleAuthCallback = async (req, res) => {
  const frontendUrl = getFrontendUrl();
  const failureRedirect = `${frontendUrl}/login?error=google_auth_failed`;

  const clearOAuthCookies = () => {
    res.clearCookie('oauth_state', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });
    res.clearCookie('oauth_return_to', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });
    res.clearCookie('oauth_link', {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
    });
  };

  try {
    if (!isGoogleOAuthConfigured()) {
      clearOAuthCookies();
      return res.redirect(failureRedirect);
    }

    const code = req.query?.code;
    const state = req.query?.state;
    if (typeof req.query?.error === 'string') {
      clearOAuthCookies();
      if (req.query.error === 'access_denied') {
        return res.redirect(`${frontendUrl}/login?error=oauth_cancelled`);
      }
      return res.redirect(failureRedirect);
    }

    const cookieState = req.cookies?.oauth_state;
    const returnTo = isSafeReturnTo(req.cookies?.oauth_return_to)
      ? req.cookies.oauth_return_to
      : '/';
    const linkMode = req.cookies?.oauth_link === '1';
    let linkedNow = false;

    if (
      typeof code !== 'string' ||
      !code.trim() ||
      typeof state !== 'string' ||
      !state ||
      !cookieState ||
      state !== cookieState
    ) {
      clearOAuthCookies();
      return res.redirect(failureRedirect);
    }

    const client = getGoogleOAuthClient();
    const { tokens } = await client.getToken(code.trim());
    if (!tokens?.id_token) {
      clearOAuthCookies();
      return res.redirect(failureRedirect);
    }

    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (
      !payload ||
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      payload.email_verified !== true
    ) {
      clearOAuthCookies();
      return res.redirect(failureRedirect);
    }

    const googleId = payload.sub;
    const email = payload.email.toLowerCase().trim();
    const displayName =
      typeof payload.name === 'string' && payload.name.trim()
        ? payload.name.trim()
        : email.split('@')[0];

    let user = await User.findOne({ googleId });
    if (!user) {
      user = await User.findOne({ email });
    }

    if (user) {
      if (user.googleId && user.googleId !== googleId) {
        clearOAuthCookies();
        return res.redirect(`${frontendUrl}/login?error=google_account_conflict`);
      }

      if (!user.googleId) {
        if (!user.isVerified) {
          // Google has verified this email address. Let it claim the stale
          // unverified signup, and remove the old password so it cannot be
          // used to sign in after the takeover.
          user.googleId = googleId;
          user.authProvider = 'google';
          user.isVerified = true;
          user.set('password', undefined);
          await Otp.deleteMany({ userId: user._id, purpose: 'signup' });
          await user.save();
        } else {
          user.googleId = googleId;
          user.authProvider = user.password ? 'both' : 'google';
          user.isVerified = true;
          linkedNow = Boolean(user.password);
          await user.save();
        }
      }
    } else {
      let userName = displayName
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '')
        .slice(0, 20);
      if (userName.length < 3) userName = 'user';

      for (let attempt = 0; attempt < 5; attempt += 1) {
        const candidate =
          attempt === 0
            ? userName
            : `${userName}${crypto.randomBytes(3).toString('hex')}`;
        const existing = await User.findOne({ userName: candidate });
        if (!existing) {
          userName = candidate;
          break;
        }
        if (attempt === 4) {
          userName = `user${crypto.randomBytes(4).toString('hex')}`;
        }
      }

      user = await User.create({
        name: displayName,
        userName,
        email,
        role: 'buyer',
        isVerified: true,
        googleId,
        authProvider: 'google',
      });
    }

    if (user.deleted) {
      clearOAuthCookies();
      return res.redirect(failureRedirect);
    }

    const now = new Date();
    if (
      user.accountStatus !== 'active' &&
      user.statusExpiresAt &&
      new Date(user.statusExpiresAt) <= now
    ) {
      user.accountStatus = 'active';
      user.statusReason = null;
      user.statusChangedAt = now;
      user.statusExpiresAt = null;
      user.statusChangedBy = null;
      await user.save();
    }
    if (user.accountStatus === 'suspended' || user.accountStatus === 'banned') {
      clearOAuthCookies();
      return res.redirect(failureRedirect);
    }

    const session = new UserSession({
      userId: user._id,
      deviceName: getDeviceName(req.get('user-agent')),
      lastSeenAt: now,
      expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
    });
    const token = generateAuthToken(user, session._id.toString());
    const tokenPayload = jwt.decode(token);
    if (!Number.isInteger(tokenPayload?.exp)) {
      throw new Error('Authentication token has no expiration.');
    }
    session.expiresAt = new Date(tokenPayload.exp * 1000);
    await session.save();
    res.cookie(AUTH_COOKIE_NAME, token, authCookieOptions());

    clearOAuthCookies();
    let redirectPath = returnTo || '/';
    if (linkedNow) {
      redirectPath += redirectPath.includes('?') ? '&google_linked=1' : '?google_linked=1';
    }
    return res.redirect(`${frontendUrl}${redirectPath}`);
  } catch (error) {
    console.error('Google OAuth error:', error.message);
    clearOAuthCookies();
    return res.redirect(failureRedirect);
  }
};
