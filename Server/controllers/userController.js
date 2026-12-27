import mongoose from 'mongoose';
import UserSession from '../models/UserSession.js';
import { AUTH_COOKIE_NAME, authCookieOptions } from '../utils/authCookie.js';
import {
  destroyAvatar,
  uploadAvatarToCloudinary,
} from '../services/avatarService.js';
import validator from 'validator';
import User, { comparePassword, hashPassword } from '../models/User.js';
import { readableDeviceName } from '../utils/deviceInfo.js';
import { sendError } from '../lib/i18n.js';

const USERNAME_CHANGE_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000;

const respondWithUsernameCooldown = (res, availableAt) => {
  const retryAfterSeconds = Math.max(
    0,
    Math.ceil((availableAt.getTime() - Date.now()) / 1000),
  );
  res.set('Retry-After', String(retryAfterSeconds));
  return res.status(429).json({
    success: false,
    message: 'Username can only be changed once every 14 days.',
    usernameChangeAvailableAt: availableAt.toISOString(),
  });
};

export const updateProfile = async (req, res) => {
  const allowedFields = new Set(['name', 'userName', 'preferences']);
  const body = req.body;
  const currentUserName = req.user.userName;
  let requestedUserName = currentUserName;

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({
      success: false,
      message: 'A valid profile update is required.',
    });
  }

  const unexpectedFields = Object.keys(body).filter(
    (field) => !allowedFields.has(field),
  );
  if (unexpectedFields.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Only name, username, and buyer preferences can be updated.',
    });
  }

  if (Object.keys(body).length === 0) {
    return res.status(400).json({
      success: false,
      message: 'At least one profile field is required.',
    });
  }

  if (Object.hasOwn(body, 'name')) {
    if (
      typeof body.name !== 'string' ||
      !body.name.trim() ||
      body.name.trim().length > 80
    ) {
      return res.status(400).json({
        success: false,
        message: 'Name must be between 1 and 80 characters.',
      });
    }
    req.user.name = body.name.trim();
  }

  if (Object.hasOwn(body, 'userName')) {
    if (
      typeof body.userName !== 'string' ||
      !/^[a-zA-Z0-9._-]{3,30}$/.test(body.userName.trim())
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Username must be 3-30 characters and use letters, numbers, dots, underscores, or hyphens.',
      });
    }
    requestedUserName = body.userName.trim();
  }
  const usernameChanged = requestedUserName !== currentUserName;

  if (Object.hasOwn(body, 'preferences')) {
    if (req.user.role !== 'buyer') {
      return res.status(403).json({
        success: false,
        message: 'Only buyer accounts can save search preferences.',
      });
    }

    const preferences = body.preferences;
    const preferenceFields = new Set([
      'location',
      'listingMode',
      'minPrice',
      'maxPrice',
      'minBeds',
      'minBaths',
      'minArea',
      'maxArea',
      'propertyTypes',
      'furnishing',
      'amenities',
    ]);
    const listFields = {
      propertyTypes: new Set([
        'apartment',
        'villa',
        'house',
        'penthouse',
        'plot',
        'commercial',
      ]),
      furnishing: new Set(['furnished', 'semi-furnished', 'unfurnished']),
      amenities: new Set([
        'pool',
        'gym',
        'parking',
        'security',
        'elevator',
        'balcony',
        'garden',
        'power-backup',
        'water-supply',
        'cctv',
      ]),
    };
    if (
      !preferences ||
      typeof preferences !== 'object' ||
      Array.isArray(preferences) ||
      Object.keys(preferences).some((field) => !preferenceFields.has(field))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Buyer preferences are invalid.',
      });
    }

    const nextPreferences = {
      ...(req.user.preferences?.toObject?.() || req.user.preferences || {}),
    };

    if (Object.hasOwn(preferences, 'location')) {
      if (
        typeof preferences.location !== 'string' ||
        preferences.location.trim().length > 100
      ) {
        return res.status(400).json({
          success: false,
          message: 'Preferred location must be 100 characters or fewer.',
        });
      }
      nextPreferences.location = preferences.location.trim();
    }

    if (Object.hasOwn(preferences, 'listingMode')) {
      const mode = preferences.listingMode;
      if (mode !== '' && mode !== 'sale' && mode !== 'rent') {
        return res.status(400).json({
          success: false,
          message: 'Listing type must be buy, rent, or any.',
        });
      }
      nextPreferences.listingMode = mode;
    }

    const numericFields = {
      minPrice: {
        integer: false,
        max: 10000000000,
        message: 'Budget values must be zero or greater.',
      },
      maxPrice: {
        integer: false,
        max: 10000000000,
        message: 'Budget values must be zero or greater.',
      },
      minBeds: {
        integer: true,
        max: 20,
        message: 'Minimum bedrooms must be a whole number from 0 to 20.',
      },
      minBaths: {
        integer: true,
        max: 20,
        message: 'Minimum bathrooms must be a whole number from 0 to 20.',
      },
      minArea: {
        integer: false,
        max: 10000000000,
        message: 'Area values must be zero or greater.',
      },
      maxArea: {
        integer: false,
        max: 10000000000,
        message: 'Area values must be zero or greater.',
      },
    };
    for (const [field, rule] of Object.entries(numericFields)) {
      if (!Object.hasOwn(preferences, field)) continue;
      const value = preferences[field];
      if (
        value !== null &&
        (typeof value !== 'number' ||
          !Number.isFinite(value) ||
          value < 0 ||
          value > rule.max ||
          (rule.integer && !Number.isInteger(value)))
      ) {
        return res.status(400).json({
          success: false,
          message: rule.message,
        });
      }
      nextPreferences[field] = value;
    }

    for (const [field, allowed] of Object.entries(listFields)) {
      if (!Object.hasOwn(preferences, field)) continue;
      const value = preferences[field];
      if (
        !Array.isArray(value) ||
        value.some((item) => typeof item !== 'string' || !allowed.has(item))
      ) {
        return res.status(400).json({
          success: false,
          message: 'Buyer preferences are invalid.',
        });
      }
      nextPreferences[field] = [...new Set(value)];
    }

    const rangeError = (minKey, maxKey, message) => {
      const min = nextPreferences[minKey] == null ? null : Number(nextPreferences[minKey]);
      const max = nextPreferences[maxKey] == null ? null : Number(nextPreferences[maxKey]);
      if (min !== null && max !== null && min > max) {
        return res.status(400).json({ success: false, message });
      }
      return null;
    };
    const priceError = rangeError(
      'minPrice',
      'maxPrice',
      'Minimum budget cannot exceed maximum budget.',
    );
    if (priceError) return priceError;
    const areaError = rangeError(
      'minArea',
      'maxArea',
      'Minimum area cannot exceed maximum area.',
    );
    if (areaError) return areaError;

    req.user.preferences = nextPreferences;
  }

  try {
    let savedUser = req.user;
    if (usernameChanged) {
      const now = new Date();
      const lastChangedAt = req.user.userNameChangedAt
        ? new Date(req.user.userNameChangedAt)
        : null;
      const availableAt = lastChangedAt
        ? new Date(lastChangedAt.getTime() + USERNAME_CHANGE_COOLDOWN_MS)
        : null;

      if (availableAt && availableAt > now) {
        return respondWithUsernameCooldown(res, availableAt);
      }

      const setFields = {
        userName: requestedUserName,
        userNameChangedAt: now,
      };
      if (Object.hasOwn(body, 'name')) setFields.name = req.user.name;
      if (Object.hasOwn(body, 'preferences')) {
        setFields.preferences = req.user.preferences;
      }

      savedUser = await User.findOneAndUpdate(
        {
          _id: req.user._id,
          $or: [
            { userNameChangedAt: { $exists: false } },
            { userNameChangedAt: null },
            {
              userNameChangedAt: {
                $lte: new Date(now.getTime() - USERNAME_CHANGE_COOLDOWN_MS),
              },
            },
          ],
        },
        { $set: setFields },
        { new: true, runValidators: true },
      );

      if (!savedUser) {
        return respondWithUsernameCooldown(
          res,
          new Date(now.getTime() + USERNAME_CHANGE_COOLDOWN_MS),
        );
      }
    } else {
      await req.user.save();
    }

    return res.status(200).json({
      success: true,
      user: {
        id: savedUser._id,
        name: savedUser.name,
        userName: savedUser.userName,
        email: savedUser.email,
        role: savedUser.role,
        isVerified: savedUser.isVerified,
        avatarUrl: savedUser.avatarUrl,
        preferences: savedUser.preferences,
        preferredLanguage: savedUser.preferredLanguage || 'en',
        preferredCurrency: savedUser.preferredCurrency || 'USD',
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'That username is already in use.',
      });
    }
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Profile details are invalid.',
      });
    }

    console.error('Profile update failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to save profile changes.',
    });
  }
};

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== 'string' || !currentPassword) {
    return res.status(400).json({
      success: false,
      message: 'Current password is required.',
    });
  }
  if (typeof newPassword !== 'string' || !validator.isStrongPassword(newPassword)) {
    return res.status(400).json({
      success: false,
      message:
        'Password must be at least 8 characters and include uppercase, lowercase, number, and symbol characters.',
    });
  }
  try {
    // The authenticated user record does not load the password hash.
    const user = await User.findById(req.user._id).select('password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }
    if (!user.password) {
      return res.status(400).json({
        success: false,
        message: 'This account uses Google sign-in and has no password to change.',
      });
    }
    const matches = await comparePassword(currentPassword, user.password);
    if (!matches) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }
    user.password = await hashPassword(newPassword);
    await user.save();
    return res.status(200).json({
      success: true,
      message: 'Password updated.',
    });
  } catch (error) {
    console.error('Password change failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to change password.',
    });
  }
};

export const listSessions = async (req, res) => {
  try {
    const now = new Date();
    const sessions = await UserSession.find({
      userId: req.user._id,
      revokedAt: null,
      expiresAt: { $gt: now },
    })
      .sort({ lastSeenAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      sessions: sessions.map((session) => ({
        id: session._id,
        deviceName: readableDeviceName(session.deviceName),
        createdAt: session.createdAt,
        lastSeenAt: session.lastSeenAt,
        isCurrent: session._id.toString() === req.session._id.toString(),
      })),
      activeCount: sessions.length,
    });
  } catch (error) {
    console.error('Failed to retrieve user sessions:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load signed-in devices.',
    });
  }
};

export const revokeOtherSessions = async (req, res) => {
  try {
    const result = await UserSession.updateMany(
      {
        userId: req.user._id,
        _id: { $ne: req.session._id },
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { revokedAt: new Date() } },
    );
    return res.status(200).json({
      success: true,
      revokedCount: result.modifiedCount,
    });
  } catch (error) {
    console.error('Failed to revoke other user sessions:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to sign out other devices.',
    });
  }
};

export const revokeSession = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.sessionId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid session ID is required.',
    });
  }

  try {
    const session = await UserSession.findOne({
      _id: req.params.sessionId,
      userId: req.user._id,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'That signed-in device was not found.',
      });
    }

    const isCurrent = session._id.toString() === req.session._id.toString();
    session.revokedAt = new Date();
    await session.save();
    if (isCurrent) {
      res.clearCookie(AUTH_COOKIE_NAME, authCookieOptions());
    }

    return res.status(200).json({
      success: true,
      currentSession: isCurrent,
    });
  } catch (error) {
    console.error('Failed to revoke user session:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to sign out that device.',
    });
  }
};

export const uploadAvatar = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'Avatar image is required.',
    });
  }

  let uploadedAvatar;
  try {
    uploadedAvatar = await uploadAvatarToCloudinary(req.file);
  } catch (error) {
    console.error('Cloudinary avatar upload failed:', error.message);
    const invalidImage = error.http_code === 400;
    return res.status(invalidImage ? 400 : 502).json({
      success: false,
      message: invalidImage
        ? 'The uploaded file is not a valid image.'
        : 'Failed to upload avatar.',
    });
  }

  if (!uploadedAvatar.secure_url || !uploadedAvatar.public_id) {
    console.error(
      'Cloudinary avatar response is missing its URL or public ID.',
    );
    if (uploadedAvatar.public_id) {
      await destroyAvatar(uploadedAvatar.public_id);
    }
    return res.status(502).json({
      success: false,
      message: 'Cloudinary did not return a valid avatar.',
    });
  }

  const previousPublicId = req.user.avatarPublicId;
  req.user.avatarUrl = uploadedAvatar.secure_url;
  req.user.avatarPublicId = uploadedAvatar.public_id;

  try {
    await req.user.save();
  } catch (error) {
    console.error('Failed to save avatar to user:', error.message);
    await destroyAvatar(uploadedAvatar.public_id);
    return res.status(500).json({
      success: false,
      message: 'Failed to save avatar.',
    });
  }

  if (previousPublicId && previousPublicId !== uploadedAvatar.public_id) {
    await destroyAvatar(previousPublicId);
  }

  return res.status(200).json({ avatarUrl: uploadedAvatar.secure_url });
};

export const updateLanguage = async (req, res) => {
  const language = req.body?.language;
  if (typeof language !== 'string' || !['en', 'hi'].includes(language)) {
    return sendError(res, 400, 'error.validation.failed');
  }

  try {
    req.user.preferredLanguage = language;
    await req.user.save();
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
        preferredLanguage: req.user.preferredLanguage,
      },
    });
  } catch (error) {
    console.error('Language update failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to save language preference.',
    });
  }
};

export const updateCurrency = async (req, res) => {
  const currency = req.body?.currency;
  const supported = ['USD', 'INR', 'EUR', 'GBP'];
  if (typeof currency !== 'string' || !supported.includes(currency)) {
    return res.status(400).json({
      success: false,
      message: 'Unsupported currency.',
    });
  }

  try {
    req.user.preferredCurrency = currency;
    await req.user.save();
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
        preferredCurrency: req.user.preferredCurrency,
      },
    });
  } catch (error) {
    console.error('Currency update failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to save currency preference.',
    });
  }
};
