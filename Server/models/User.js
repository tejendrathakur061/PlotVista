import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import validator from 'validator';

const buyerPreferencesSchema = new mongoose.Schema(
  {
    location: { type: String, default: '' },
    listingMode: { type: String, default: '' },
    minPrice: { type: Number, default: null },
    maxPrice: { type: Number, default: null },
    minBeds: { type: Number, default: null },
    minBaths: { type: Number, default: null },
    minArea: { type: Number, default: null },
    maxArea: { type: Number, default: null },
    propertyTypes: { type: [String], default: [] },
    furnishing: { type: [String], default: [] },
    amenities: { type: [String], default: [] },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required.'],
    },
    userName: {
      type: String,
      unique: true,
      required: [true, 'Username is required.'],
    },
    userNameChangedAt: {
      type: Date,
      default: null,
    },
    email: {
      type: String,
      unique: true,
      lowercase: true,
      required: [true, 'Email is required.'],
      trim: true,
      validate: {
        validator: (val) => validator.isEmail(val),
        message: 'Please enter a valid email address.',
      },
    },
    password: {
      type: String,
      required: false,
      validate: {
        validator: (val) => !val || validator.isStrongPassword(val),
        message: 'Please enter a strong password.',
      },
    },
    role: {
      type: String,
      required: [true, 'Role is required.'],
      enum: ['buyer', 'seller', 'admin'],
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    avatarPublicId: {
      type: String,
      default: null,
    },
    preferences: {
      type: buyerPreferencesSchema,
      default: undefined,
    },
    emailNotificationsEnabled: {
      type: Boolean,
      default: true,
    },
    digestEmailsEnabled: {
      type: Boolean,
      default: true,
    },
    lastDigestSentAt: {
      type: Date,
      default: null,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    deleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
    lateCancellationCount: {
      type: Number,
      default: 0,
    },
    noShowCount: {
      type: Number,
      default: 0,
    },
    accountStatus: {
      type: String,
      enum: ['active', 'suspended', 'banned'],
      default: 'active',
    },
    statusReason: {
      type: String,
      default: null,
      maxlength: 500,
    },
    statusChangedAt: {
      type: Date,
      default: null,
    },
    statusChangedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    statusExpiresAt: {
      type: Date,
      default: null,
    },
    twoFactorEnabled: {
      type: Boolean,
      default: false,
    },
    twoFactorSecret: {
      type: String,
      default: null,
    },
    twoFactorRecoveryCodes: {
      type: [String],
      default: null,
    },
    twoFactorEnabledAt: {
      type: Date,
      default: null,
    },
    googleId: {
      type: String,
      default: null,
      unique: true,
      sparse: true,
    },
    authProvider: {
      type: String,
      enum: ['password', 'google', 'both'],
      default: 'password',
    },
    preferredLanguage: {
      type: String,
      default: 'en',
    },
    preferredCurrency: {
      type: String,
      enum: ['USD', 'INR', 'EUR', 'GBP'],
      default: 'USD',
    },
  },
  { timestamps: true },
);

export const hashPassword = async function (password) {
  return await bcrypt.hash(password, 10);
};

export const comparePassword = async function (password, hashedPassword) {
  return await bcrypt.compare(password, hashedPassword);
};

const User = mongoose.model('User', userSchema);
export default User;
