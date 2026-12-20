import mongoose from 'mongoose';

/**
 * One row per recorded attempt. Stored in MongoDB for durability across
 * restarts. A TTL index removes rows older than the longest window (1 day)
 * so the collection does not grow forever.
 */
const rateLimitHitSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    actionType: {
      type: String,
      required: true,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: false },
);

rateLimitHitSchema.index({ userId: 1, actionType: 1, createdAt: 1 });
// Auto-expire after 1 day (longest configured window).
rateLimitHitSchema.index({ createdAt: 1 }, { expireAfterSeconds: 24 * 60 * 60 });

const RateLimitHit = mongoose.model('RateLimitHit', rateLimitHitSchema);
export default RateLimitHit;