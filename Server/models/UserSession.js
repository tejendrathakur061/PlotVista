import mongoose from 'mongoose';

const userSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    deviceName: {
      type: String,
      required: true,
      maxlength: 120,
    },
    lastSeenAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    revokedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

userSessionSchema.index(
  { expiresAt: 1 },
  { expireAfterSeconds: 0 },
);
userSessionSchema.index({ userId: 1, revokedAt: 1, expiresAt: 1 });

const UserSession = mongoose.model('UserSession', userSessionSchema);
export default UserSession;
