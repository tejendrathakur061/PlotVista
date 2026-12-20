import mongoose from 'mongoose';
import { NOTIFICATION_EVENT_TYPES } from '../config/notificationEvents.js';

/**
 * Stage 1 (Phase 2): one row per user and event type.
 *
 * email and inApp are the per-event switches. The master email toggle lives on
 * the User document (emailNotificationsEnabled) so one switch covers every
 * event. Defaults for a missing row come from Server/config/notificationEvents.js.
 */
const notificationPreferenceSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    eventType: {
      type: String,
      required: true,
      enum: NOTIFICATION_EVENT_TYPES,
    },
    email: {
      type: Boolean,
      required: true,
    },
    inApp: {
      type: Boolean,
      required: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

notificationPreferenceSchema.index({ userId: 1, eventType: 1 }, { unique: true });

export default mongoose.model('NotificationPreference', notificationPreferenceSchema);
