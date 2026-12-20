import mongoose from 'mongoose';

export const SAVED_SEARCH_ALERT_REASONS = Object.freeze([
  'new_match',
  'price_drop',
  'status_changed',
]);

/**
 * Stage 4: one alert record per saved search, listing, reason, and UTC day.
 * userId is denormalized from the saved search for fast user queries.
 *
 * Dedup policy: alertDateBucket is 'YYYY-MM-DD' in UTC. At most one alert is
 * sent per saved search + listing + reason per day. A later price drop on a
 * new day can create a new alert, while repeated job runs on the same day stay
 * idempotent. The unique index is the final guard against duplicate alerts.
 */
const savedSearchAlertSchema = new mongoose.Schema(
  {
    savedSearchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'SavedSearch',
      required: true,
    },
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: {
      type: String,
      enum: SAVED_SEARCH_ALERT_REASONS,
      required: true,
    },
    sentAt: {
      type: Date,
      default: Date.now,
    },
    alertDateBucket: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
  },
  { timestamps: false },
);

savedSearchAlertSchema.index(
  { savedSearchId: 1, listingId: 1, reason: 1, alertDateBucket: 1 },
  { unique: true },
);

export default mongoose.model('SavedSearchAlert', savedSearchAlertSchema);
