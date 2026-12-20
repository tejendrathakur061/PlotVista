import User from '../models/User.js';
import Notification from '../models/Notification.js';
import NotificationPreference from '../models/NotificationPreference.js';
import transporter from '../config/mailer.js';
import {
  DIGEST_BATCH_SIZE,
  DIGEST_INTERVAL_MS,
  DIGEST_WINDOW_HOURS,
  digestDateKey,
  digestSubject,
} from '../config/notificationDigest.js';
import { defaultPreferenceFor } from '../config/notificationEvents.js';

const DAY_MS = 24 * 60 * 60 * 1000;

let timer = null;

const toList = async (value) => {
  if (Array.isArray(value)) return value;
  if (value && typeof value.lean === 'function') return value.lean();
  if (value && typeof value.then === 'function') return value;
  return value ? [value] : [];
};

const runSafely = () => runOnce().catch((error) => {
  console.error('[notificationDigestJob] run failed:', error.message);
});

export const runOnce = async ({ now = new Date(), batchSize = DIGEST_BATCH_SIZE } = {}) => {
  const summary = { sent: 0, skipped: 0, failed: 0 };
  const cutoff = new Date(now.getTime() - DIGEST_WINDOW_HOURS * DAY_MS);
  const todayKey = digestDateKey(now);

  let notifications = [];
  try {
    const query = Notification.find({
      readAt: null,
      createdAt: { $gte: cutoff },
    }).limit(batchSize);
    notifications = await toList(query);
  } catch (error) {
    console.error('[notificationDigestJob] load notifications failed:', error.message);
    return summary;
  }

  // Group unread notifications by recipient.
  const byRecipient = new Map();
  for (const notification of notifications || []) {
    const recipientId = String(notification.recipientId);
    if (!byRecipient.has(recipientId)) byRecipient.set(recipientId, []);
    byRecipient.get(recipientId).push(notification);
  }

  for (const [recipientId, userNotifications] of byRecipient) {
    // Load the user.
    let user = null;
    try {
      const raw = User.findById(recipientId);
      const doc = raw && typeof raw.select === 'function'
        ? await raw.select('email name emailNotificationsEnabled digestEmailsEnabled lastDigestSentAt')
        : raw;
      user = doc && typeof doc.lean === 'function' ? await doc.lean() : doc;
    } catch (error) {
      console.error('[notificationDigestJob] user load failed:', error.message);
      summary.skipped += 1;
      continue;
    }

    if (!user || !user.email) {
      summary.skipped += 1;
      continue;
    }

    // Idempotency: at most one digest per user per day.
    if (user.lastDigestSentAt && digestDateKey(user.lastDigestSentAt) === todayKey) {
      summary.skipped += 1;
      continue;
    }

    // Opt-outs.
    if (user.digestEmailsEnabled === false) {
      summary.skipped += 1;
      continue;
    }

    // Load preferences for this user.
    let preferenceRows = [];
    try {
      const raw = NotificationPreference.find({ userId: recipientId });
      preferenceRows = await toList(raw);
    } catch (error) {
      console.error('[notificationDigestJob] preference load failed:', error.message);
      preferenceRows = [];
    }
    const prefByEvent = new Map(
      (preferenceRows || []).map((row) => [row.eventType, row]),
    );

    // Group by event type; keep only email-enabled groups.
    const groups = new Map();
    for (const notification of userNotifications) {
      const eventType = notification.eventType;
      if (!groups.has(eventType)) groups.set(eventType, []);
      groups.get(eventType).push(notification);
    }

    const emailGroups = [];
    for (const [eventType, items] of groups) {
      const defaults = defaultPreferenceFor(eventType);
      const pref = prefByEvent.get(eventType);
      const eventEmail = pref ? Boolean(pref.email) : defaults.email;
      const emailEnabled =
        eventEmail === true && user.emailNotificationsEnabled !== false;
      if (emailEnabled) emailGroups.push([eventType, items]);
    }

    if (emailGroups.length === 0) {
      summary.skipped += 1;
      continue;
    }

    // Build the digest body.
    const lines = [];
    for (const [eventType, items] of emailGroups) {
      lines.push(`${eventType.replaceAll('_', ' ')} (${items.length})`);
      for (const item of items) {
        const title = item?.payload?.title;
        const message = item?.payload?.message;
        if (title) lines.push(`  - ${title}`);
        else if (message) lines.push(`  - ${message}`);
        else lines.push(`  - ${eventType}`);
        if (title && message) lines.push(`    ${message}`);
      }
      lines.push('');
    }
    const text = lines.join('\n').trim();

    try {
      await transporter.sendMail({
        to: user.email,
        subject: digestSubject(),
        text,
      });
      await User.updateOne(
        { _id: recipientId },
        { $set: { lastDigestSentAt: now } },
      );
      summary.sent += 1;
    } catch (error) {
      summary.failed += 1;
      console.error(
        `[notificationDigestJob] digest failed for user ${recipientId}:`,
        error.message,
      );
    }
  }

  console.log(
    `[notificationDigestJob] sent=${summary.sent} skipped=${summary.skipped} failed=${summary.failed}`,
  );

  return summary;
};

export const startDigestJob = ({ intervalMs = DIGEST_INTERVAL_MS, enabled = true } = {}) => {
  if (!enabled) {
    console.log('[notificationDigestJob] disabled. No digests will run.');
    return null;
  }
  if (timer) return timer;
  runSafely();
  timer = setInterval(runSafely, intervalMs);
  timer.unref?.();
  return timer;
};

export const stopDigestJob = () => {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
};
