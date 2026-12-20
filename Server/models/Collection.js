import mongoose from 'mongoose';

/**
 * Stage 1 (Phase 2): a named collection of saved listings, owned by one user.
 * Private by default. A public collection has a random shareToken and an
 * optional publicName; revoking clears both. The owner is never shown on the
 * public view.
 */
const collectionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    isPublic: {
      type: Boolean,
      default: false,
    },
    shareToken: {
      type: String,
      default: null,
    },
    publicName: {
      type: String,
      default: null,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

collectionSchema.index({ userId: 1, name: 1 }, { unique: true });
collectionSchema.index({ userId: 1, createdAt: 1 });
// A share token identifies one public collection. Private collections store null.
collectionSchema.index(
  { shareToken: 1 },
  {
    unique: true,
    partialFilterExpression: { shareToken: { $type: 'string' } },
  },
);

export default mongoose.model('Collection', collectionSchema);
