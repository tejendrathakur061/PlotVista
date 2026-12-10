import mongoose from 'mongoose';

/**
 * Stage 9 recently viewed: one row per buyer and listing. The row is kept when
 * a listing leaves Active (the decision is "hide, do not prune"); only the trim
 * to the newest 10 removes rows.
 */
const recentlyViewedSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
    },
    viewedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { timestamps: false },
);

recentlyViewedSchema.index({ userId: 1, propertyId: 1 }, { unique: true });
recentlyViewedSchema.index({ userId: 1, viewedAt: -1 });

export default mongoose.model('RecentlyViewed', recentlyViewedSchema);
