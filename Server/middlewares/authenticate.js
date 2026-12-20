import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import UserSession from '../models/UserSession.js';
import { AUTH_COOKIE_NAME, authCookieOptions } from '../utils/authCookie.js';
import { getDeviceName } from '../utils/deviceInfo.js';
import { generateAuthToken } from '../utils/token.js';

const SESSION_ACTIVITY_INTERVAL_MS = 5 * 60 * 1000;
const DEFAULT_SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export const optionalAuthenticate = async (req, res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token || !process.env.JWT_SECRET) {
    return next();
  }
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return next();
  }
  if (!payload || typeof payload !== 'object' || !payload.id) {
    return next();
  }
  try {
    const user = await User.findOne({
      _id: payload.id,
      isVerified: true,
      deleted: { $ne: true },
    }).select('_id role accountStatus statusExpiresAt');
    if (user) req.user = user;
  } catch {
    // ignore; treat as anonymous
  }
  return next();
};

export const authenticate = async (req, res, next) => {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
    });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({
      success: false,
      message: 'Authentication is not configured.',
    });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
    });
  }

  if (!payload || typeof payload !== 'object' || !payload.id) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
    });
  }

  let user;
  try {
    user = await User.findOne({
      _id: payload.id,
      isVerified: true,
      deleted: { $ne: true },
    }    ).select(
      'name userName userNameChangedAt email role isVerified avatarUrl avatarPublicId preferences emailNotificationsEnabled accountStatus statusExpiresAt statusReason twoFactorEnabled twoFactorRecoveryCodes authProvider',
    );
  } catch (error) {
    console.error('Authentication lookup error:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to verify authentication.',
    });
  }

  if (!user) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required.',
    });
  }

  let session;
  try {
    const now = new Date();
    if (typeof payload.sid === 'string') {
      if (!mongoose.isValidObjectId(payload.sid)) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required.',
        });
      }

      session = await UserSession.findOne({
        _id: payload.sid,
        userId: user._id,
        revokedAt: null,
        expiresAt: { $gt: now },
      });

      if (!session) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required.',
        });
      }

      const lastSeenAt = session.lastSeenAt
        ? new Date(session.lastSeenAt).getTime()
        : 0;
      if (now.getTime() - lastSeenAt >= SESSION_ACTIVITY_INTERVAL_MS) {
        const updateResult = await UserSession.updateOne(
          {
            _id: session._id,
            revokedAt: null,
            expiresAt: { $gt: now },
          },
          { $set: { lastSeenAt: now } },
        );
        if (updateResult.matchedCount === 0) {
          return res.status(401).json({
            success: false,
            message: 'Authentication required.',
          });
        }
        session.lastSeenAt = now;
      }
    } else {
      const expiresAt = Number.isInteger(payload.exp)
        ? new Date(payload.exp * 1000)
        : new Date(now.getTime() + DEFAULT_SESSION_LIFETIME_MS);
      if (expiresAt <= now) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required.',
        });
      }

      const expiresIn = Number.isInteger(payload.exp)
        ? Math.max(1, payload.exp - Math.floor(now.getTime() / 1000))
        : undefined;
      session = await UserSession.create({
        userId: user._id,
        deviceName: getDeviceName(req.get('user-agent')),
        lastSeenAt: now,
        expiresAt,
      });
      const upgradedToken = generateAuthToken(
        user,
        session._id.toString(),
        expiresIn,
      );
      const upgradedPayload = jwt.decode(upgradedToken);
      if (Number.isInteger(upgradedPayload?.exp)) {
        const upgradedExpiry = new Date(upgradedPayload.exp * 1000);
        session.expiresAt = upgradedExpiry;
        await UserSession.updateOne(
          { _id: session._id },
          { $set: { expiresAt: upgradedExpiry } },
        );
      }
      res.cookie(
        AUTH_COOKIE_NAME,
        upgradedToken,
        authCookieOptions(expiresIn ? expiresIn * 1000 : undefined),
      );
    }
  } catch (error) {
    console.error('Authentication session lookup error:', error);
    return res.status(500).json({
      success: false,
      message: 'Unable to verify authentication.',
    });
  }

  req.user = user;
  req.session = session;
  return next();
};
