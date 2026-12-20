import mongoose from 'mongoose';
import { NOTIFICATION_EVENT_TYPES } from '../config/notificationEvents.js';

/**
 * Stage 1 (Phase 2): an in-app notification for one recipient.
 *
 * channelsDelivered records which channels actually succeeded ('inApp' and/or
 * 'email'). status is 'sent' when every requested channel succeeded, 'partial'
 * when only some did, and 'failed' when none did. A failed email never removes
 * the in-app record.
 */
const notificationSchema = new mongoose.Schema(
  {
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    eventType: {
      type: String,
      required: true,
      enum: NOTIFICATION_EVENT_TYPES,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    createdAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    channelsDelivered: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: ['pending', 'sent', 'partial', 'failed'],
      default: 'pending',
    },
  },
  { timestamps: false },
);

notificationSchema.index({ recipientId: 1, createdAt: -1 });
notificationSchema.index({ recipientId: 1, readAt: 1 });

export default mongoose.model('Notification', notificationSchema);
