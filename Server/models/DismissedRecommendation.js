import mongoose from 'mongoose';

/**
 * Stage 5: one row per buyer and dismissed recommendation listing.
 * A dismissal belongs to one buyer only. It changes no shared listing data
 * and does not affect search, saved lists, or recently viewed.
 */
const dismissedRecommendationSchema = new mongoose.Schema(
  {
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 200,
      default: 'not interested',
    },
    dismissedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { timestamps: false },
);

// A buyer can dismiss a listing once. The buyerId prefix also speeds up
// loading a buyer's dismissals on each recommendation request.
dismissedRecommendationSchema.index(
  { buyerId: 1, listingId: 1 },
  { unique: true },
);

const DismissedRecommendation = mongoose.model(
  'DismissedRecommendation',
  dismissedRecommendationSchema,
);

export default DismissedRecommendation;
