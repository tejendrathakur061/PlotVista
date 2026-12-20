import mongoose from 'mongoose';

/**
 * Stage 1 (Phase 2): one row per user and listing.
 *
 * A listing is saved when the row exists. The row belongs to at least one
 * collection through collectionIds: "All saved" is the set of rows, not a
 * stored collection. Saving the same listing again keeps the original savedAt
 * (idempotent). Rows are kept when a listing leaves Active; the list endpoints
 * hide those rows instead of deleting them.
 */
const savedListingSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
    },
    collectionIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Collection' }],
      default: [],
    },
    savedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { timestamps: false },
);

savedListingSchema.index({ userId: 1, listingId: 1 }, { unique: true });
savedListingSchema.index({ userId: 1, savedAt: -1 });
savedListingSchema.index({ userId: 1, collectionIds: 1 });
// Stage 8 per-listing analytics counts saves by listingId.
savedListingSchema.index({ listingId: 1 });

export default mongoose.model('SavedListing', savedListingSchema);
