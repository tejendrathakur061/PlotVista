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

const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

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
