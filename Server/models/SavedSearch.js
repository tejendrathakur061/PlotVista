import mongoose from 'mongoose';
import { SAVED_SEARCH_NAME_MAX_LENGTH } from '../config/savedSearchLimits.js';

/**
 * Stage 4 (Saved Searches + Alerts): one saved search belongs to one user.
 *
 * criteria is the normalized search object: { q, filters, sort }.
 * Only non-default filter values are stored. The controller owns validation
 * and normalization; this schema stores the result and enforces shape limits.
 */
const savedSearchSchema = new mongoose.Schema(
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
      maxlength: SAVED_SEARCH_NAME_MAX_LENGTH,
    },
    criteria: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    alertEnabled: {
      type: Boolean,
      default: true,
    },
    lastAlertedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

savedSearchSchema.index({ userId: 1, createdAt: -1 });

export default mongoose.model('SavedSearch', savedSearchSchema);
