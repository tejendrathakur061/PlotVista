import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import NotificationPreference from '../models/NotificationPreference.js';
import User from '../models/User.js';
import transporter from '../config/mailer.js';
import { buildSavedSearchEmail } from '../utils/savedSearchEmail.js';
import {
  NOTIFICATION_EVENTS,
  defaultPreferenceFor,
  isNotificationEvent,
} from '../config/notificationEvents.js';

/**
 * Load the effective preference for one user and event type. A missing row
 * falls back to the defaults in Server/config/notificationEvents.js.
 */
export const getNotificationPreference = async (userId, eventType) => {
  const defaults = defaultPreferenceFor(eventType);
  const row = await NotificationPreference.findOne({
    userId,
    eventType,
  }).lean();
  return {
    email: row ? Boolean(row.email) : defaults.email,
    inApp: row ? Boolean(row.inApp) : defaults.inApp,
  };
};

const subjectFor = (eventType, payload) => {
  const p = payload || {};
  const title = p.listingTitle ? ` — ${p.listingTitle}` : '';
  const labels = {
    appointment_requested: 'New appointment request',
    appointment_confirmed: 'Appointment confirmed',
    appointment_declined: 'Appointment declined',
    appointment_rescheduled: 'Appointment rescheduled',
    appointment_cancelled: 'Appointment cancelled',
    appointment_reminder_24h: 'Appointment reminder (24h)',
    appointment_reminder_1h: 'Appointment reminder (1h)',
    appointment_completed: 'Appointment completed',
    appointment_no_show: 'Appointment no-show',
  };
  const label =
    labels[eventType] ||
    NOTIFICATION_EVENTS[eventType]?.label ||
    eventType.replaceAll('_', ' ');
  return `PlotVista: ${label}${title}`;
};

const textFor = (payload) => {
  const p = payload || {};
  const lines = [];
  if (p.message) lines.push(p.message);
  if (p.listingTitle) lines.push(`Listing: ${p.listingTitle}`);
  if (p.status) lines.push(`Status: ${p.status}`);
  if (p.offerAmount !== undefined && p.offerAmount !== null) {
    lines.push(`Offer amount: ${p.currency || ''} ${p.offerAmount}`.trim());
  }
  if (p.counterAmount !== undefined && p.counterAmount !== null) {
    lines.push(`Counter amount: ${p.currency || ''} ${p.counterAmount}`.trim());
  }
  if (p.validityUntil) lines.push(`Valid until: ${p.validityUntil}`);
  if (p.rejectionReason) lines.push(`Rejection reason: ${p.rejectionReason}`);
  if (p.buyerRejectionReason) {
    lines.push(`Buyer rejection reason: ${p.buyerRejectionReason}`);
  }
  if (p.scheduledAt) lines.push(`Scheduled: ${p.scheduledAt}`);
  if (p.agentName) lines.push(`Agent: ${p.agentName}`);
  if (p.buyerName) lines.push(`Buyer: ${p.buyerName}`);
  if (p.location) lines.push(`Location: ${p.location}`);
  if (p.videoLink) lines.push(`Video link: ${p.videoLink}`);
  if (p.reason) lines.push(`Reason: ${p.reason}`);
  if (p.cancelReason) lines.push(`Cancel reason: ${p.cancelReason}`);
  if (p.note) lines.push(`Note: ${p.note}`);
  if (p.link) lines.push(`Link: ${p.link}`);
  if (p.cancelledBy) lines.push(`Cancelled by: ${p.cancelledBy}`);
  if (lines.length === 0) {
    try { return JSON.stringify(p); } catch { return String(p); }
  }
  return lines.join('\n');
};

/**
 * notify(userId, eventType, payload)
 *
 * Creates the in-app notification (when the preference allows it) and sends
 * the email (when the preference and the master toggle allow it). Email
 * delivery is best-effort: a failure is logged and does not remove or roll
 * back the in-app record. Returns { success, notificationId, channelsDelivered,
 * emailError }.
 */
export const notify = async (userId, eventType, payload = {}) => {
  if (!isNotificationEvent(eventType)) {
    console.error('Unknown notification event type:', eventType);
    return {
      success: false,
      notificationId: null,
      channelsDelivered: [],
      emailError: null,
      message: 'Unknown notification event type.',
    };
  }

  const user = await User.findById(userId)
    .select('email name emailNotificationsEnabled')
    .lean();
  const masterEmailEnabled = user?.emailNotificationsEnabled !== false;
  const preference = await getNotificationPreference(userId, eventType);

  const wantsInApp = preference.inApp === true;
  const wantsEmail = preference.email === true && masterEmailEnabled === true;

  let notification = null;
  const channelsDelivered = [];

  if (wantsInApp) {
    try {
      notification = await Notification.create({
        recipientId: userId,
        eventType,
        payload: payload || {},
        createdAt: new Date(),
        readAt: null,
        channelsDelivered: ['inApp'],
        status: 'pending',
      });
      channelsDelivered.push('inApp');
    } catch (error) {
      console.error('In-app notification create failed:', error.message);
    }
  }

  let emailError = null;
  if (wantsEmail) {
    try {
      if (!user?.email) throw new Error('Recipient email is unavailable.');
      const savedSearchEmail = buildSavedSearchEmail(eventType, payload);
      const mail = {
        to: user.email,
        subject: savedSearchEmail?.subject || subjectFor(eventType, payload),
        text: savedSearchEmail?.text || textFor(payload),
      };
      if (savedSearchEmail?.html) mail.html = savedSearchEmail.html;
      await transporter.sendMail(mail);
      channelsDelivered.push('email');
    } catch (error) {
      emailError = error;
      console.error('Notification email failed:', error.message);
    }
  }

  const requestedCount = (wantsInApp ? 1 : 0) + (wantsEmail ? 1 : 0);
  const status =
    channelsDelivered.length === 0
      ? 'failed'
      : channelsDelivered.length === requestedCount
        ? 'sent'
        : 'partial';

  if (notification) {
    try {
      await Notification.updateOne(
        { _id: notification._id },
        { $set: { channelsDelivered, status } },
      );
    } catch (error) {
      console.error('Notification status update failed:', error.message);
    }
  }

  return {
    success: channelsDelivered.length > 0,
    notificationId: notification ? String(notification._id) : null,
    channelsDelivered,
    emailError,
    status,
  };
};
