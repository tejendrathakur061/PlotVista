import mongoose from 'mongoose';

/**
 * Stage 3 (Phase 3): one comparison list per signed-in user.
 *
 * - At most 4 listing ids, deduplicated.
 * - Stored ids are not deleted when a listing leaves Active; the read path
 *   hides those entries instead.
 */
const comparisonSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    listingIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'Property',
      default: [],
      validate: {
        validator: (value) => Array.isArray(value) && value.length <= 4,
        message: 'A comparison can hold at most 4 listings.',
      },
    },
  },
  { timestamps: true },
);

comparisonSchema.index({ userId: 1 }, { unique: true });

export const MAX_COMPARISON_ITEMS = 4;
export default mongoose.model('Comparison', comparisonSchema);
