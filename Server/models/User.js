import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import validator from 'validator';

const buyerPreferencesSchema = new mongoose.Schema(
  {
    location: { type: String, default: '' },
    minPrice: { type: Number, default: null },
    maxPrice: { type: Number, default: null },
    minBeds: { type: Number, default: null },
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
      required: [true, 'Password is required.'],
      validate: {
        validator: (val) => validator.isStrongPassword(val),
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
