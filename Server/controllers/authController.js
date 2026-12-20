import User, { comparePassword, hashPassword } from '../models/User.js';
import { generateAuthToken, generateToken, hashToken } from '../utils/token.js';
import { sendVerificationEmail } from '../utils/sendVerificationEmail.js';
import { sendPasswordResetEmail } from '../utils/sendPasswordResetEmail.js';
import EmailVerification from '../models/EmailVerification.js';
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

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'User already exists.',
      });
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

    const token = generateToken();
    const tokenHash = hashToken(token);
    const verification = await EmailVerification.create({
      userId: user._id,
      tokenHash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    try {
      await sendVerificationEmail(user.email, token);
    } catch (emailError) {
      const deletedAt = new Date();
      await EmailVerification.updateOne(
        { _id: verification._id },
        { $set: { invalidatedAt: deletedAt } },
      );
      await User.updateOne(
        { _id: user._id },
        { $set: { deleted: true, deletedAt } },
      );
      throw emailError;
    }

    return res.status(201).json({
      success: true,
      message: 'Signup successful. Please verify your email.',
    });
  } catch (error) {
    console.error('Signup error:', error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'User already exists.',
      });
    }

    if (error.message?.includes('must be configured')) {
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

export const resendVerificationEmail = async (req, res) => {
  try {
    const { email } = req.body;
    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email is required.',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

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

    const invalidatedAt = new Date();
    await EmailVerification.updateMany(
      {
        userId: user._id,
        usedAt: null,
        invalidatedAt: null,
      },
      { $set: { invalidatedAt } },
    );

    const token = generateToken();
    const tokenHash = hashToken(token);
    const verification = await EmailVerification.create({
      userId: user._id,
      tokenHash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    try {
      await sendVerificationEmail(user.email, token);
    } catch (emailError) {
      await EmailVerification.updateOne(
        { _id: verification._id },
        { $set: { invalidatedAt: new Date() } },
      );
      throw emailError;
    }

    return res.status(200).json({
      success: true,
      message: 'A new verification email has been sent.',
    });
  } catch (error) {
    console.error('Resend verification error:', error.message);

    if (error.message?.includes('must be configured')) {
      return res.status(500).json({
        success: false,
        message: 'Email delivery is not configured.',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Unable to resend verification email.',
    });
  }
};

export const forgotPassword = async (req, res) => {
  const { email } = req.body;

  if (typeof email !== 'string' || !validator.isEmail(email.trim())) {
    return res.status(400).json({
      success: false,
      message: 'A valid email address is required.',
    });
  }

  try {
    const user = await User.findOne({
      email: email.toLowerCase().trim(),
      deleted: { $ne: true },
    });

    if (user) {
      const invalidatedAt = new Date();
      await PasswordReset.updateMany(
        {
          userId: user._id,
          usedAt: null,
          invalidatedAt: null,
        },
        { $set: { invalidatedAt } },
      );

      const token = generateToken();
      const reset = await PasswordReset.create({
        userId: user._id,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      });

      try {
        await sendPasswordResetEmail(user.email, token);
      } catch (emailError) {
        await PasswordReset.updateOne(
          { _id: reset._id },
          { $set: { invalidatedAt: new Date() } },
        );
        throw emailError;
      }
    }

    return res.status(200).json({
      success: true,
      message:
        'If an account exists for this email, a reset link will be sent.',
    });
  } catch (error) {
    console.error('Forgot password error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to process the password reset request.',
    });
  }
};

export const resetPassword = async (req, res) => {
  const { token, password } = req.body;

  if (typeof token !== 'string' || !token.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Password reset token is required.',
    });
  }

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
          clearOAuthCookies();
          return res.redirect(`${frontendUrl}/login?error=email_not_verified`);
        }
        user.googleId = googleId;
        user.authProvider = user.password ? 'both' : 'google';
        user.isVerified = true;
        linkedNow = Boolean(user.password);
        await user.save();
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
