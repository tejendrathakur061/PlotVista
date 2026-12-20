import mongoose from 'mongoose';

/**
 * Stage 8 analytics: one row per listing, viewer, and UTC day.
 *
 * The unique index makes the daily dedupe safe under concurrent requests.
 * The viewer key is the signed-in user id, or a hash of IP and user agent
 * for guests. Raw IP addresses are not stored.
 */
const listingViewSchema = new mongoose.Schema(
  {
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    viewerKey: {
      type: String,
      required: true,
    },
    viewDate: {
      type: String,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false },
);

listingViewSchema.index(
  { listingId: 1, viewerKey: 1, viewDate: 1 },
  { unique: true },
);
listingViewSchema.index({ listingId: 1, viewDate: 1 });

export default mongoose.model('ListingView', listingViewSchema);
