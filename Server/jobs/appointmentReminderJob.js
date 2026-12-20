import Appointment from '../models/Appointment.js';
import * as notificationService from '../services/notificationService.js';
import Property from '../models/Property.js';
import {
  REMINDER_24H_MINUTES,
  REMINDER_1H_MINUTES,
  JOB_INTERVAL_MINUTES,
} from '../config/appointmentScheduling.js';

const MIN_MS = 60 * 1000;
const DEFAULT_BATCH_SIZE = 500;

let timer = null;

export const runOnce = async ({ now = new Date(), batchSize = DEFAULT_BATCH_SIZE } = {}) => {
  const summary = { sent24h: 0, sent1h: 0, skipped: 0, failed: 0 };

  const twentyFourCutoff = new Date(now.getTime() + REMINDER_24H_MINUTES * MIN_MS);
  const oneHourCutoff = new Date(now.getTime() + REMINDER_1H_MINUTES * MIN_MS);

  // 24h reminders.
  const candidates24 = await Appointment.find({
    status: 'confirmed',
    reminder24hSentAt: null,
    scheduledAt: { $lte: twentyFourCutoff, $gt: oneHourCutoff },
  })
    .limit(batchSize)
    .lean();

  for (const c of candidates24) {
    const claimed = await Appointment.findOneAndUpdate(
      {
        _id: c._id,
        status: 'confirmed',
        reminder24hSentAt: null,
        scheduledAt: { $lte: twentyFourCutoff, $gt: oneHourCutoff },
      },
      { $set: { reminder24hSentAt: now } },
      { new: true },
    );
    if (!claimed) {
      summary.skipped += 1;
      continue;
    }
    try {
      const listing = await Property.findById(claimed.listingId).select('title').lean();
      const payload = {
        appointmentId: String(claimed._id),
        listingTitle: listing?.title || null,
        scheduledAt: claimed.scheduledAt.toISOString(),
        videoLink: claimed.videoLink || null,
        message: 'Appointment reminder (24h).',
      };
      await notificationService.notify(claimed.buyerId, 'appointment_reminder_24h', payload);
      await notificationService.notify(claimed.agentId, 'appointment_reminder_24h', payload);
      summary.sent24h += 1;
    } catch (error) {
      await Appointment.updateOne(
        { _id: claimed._id, reminder24hSentAt: now },
        { $set: { reminder24hSentAt: null } },
      ).catch(() => undefined);
      summary.failed += 1;
      console.error('[appointmentReminderJob] 24h failed:', error?.message || error);
    }
  }

  // 1h reminders.
  const candidates1 = await Appointment.find({
    status: 'confirmed',
    reminder1hSentAt: null,
    scheduledAt: { $lte: oneHourCutoff, $gt: now },
  })
    .limit(batchSize)
    .lean();

  for (const c of candidates1) {
    const claimed = await Appointment.findOneAndUpdate(
      {
        _id: c._id,
        status: 'confirmed',
        reminder1hSentAt: null,
        scheduledAt: { $lte: oneHourCutoff, $gt: now },
      },
      { $set: { reminder1hSentAt: now } },
      { new: true },
    );
    if (!claimed) {
      summary.skipped += 1;
      continue;
    }
    try {
      const listing = await Property.findById(claimed.listingId).select('title').lean();
      const payload = {
        appointmentId: String(claimed._id),
        listingTitle: listing?.title || null,
        scheduledAt: claimed.scheduledAt.toISOString(),
        videoLink: claimed.videoLink || null,
        message: 'Appointment reminder (1h).',
      };
      await notificationService.notify(claimed.buyerId, 'appointment_reminder_1h', payload);
      await notificationService.notify(claimed.agentId, 'appointment_reminder_1h', payload);
      summary.sent1h += 1;
    } catch (error) {
      await Appointment.updateOne(
        { _id: claimed._id, reminder1hSentAt: now },
        { $set: { reminder1hSentAt: null } },
      ).catch(() => undefined);
      summary.failed += 1;
      console.error('[appointmentReminderJob] 1h failed:', error?.message || error);
    }
  }

  console.log(
    `[appointmentReminderJob] sent24h=${summary.sent24h} sent1h=${summary.sent1h} skipped=${summary.skipped} failed=${summary.failed}`,
  );
  return summary;
};

const runSafely = () =>
  runOnce().catch((error) =>
    console.error('[appointmentReminderJob] run failed:', error?.message || error),
  );

export const startAppointmentReminderJob = ({
  intervalMs = JOB_INTERVAL_MINUTES * 60 * 1000,
  enabled = process.env.APPOINTMENT_REMINDER_JOB_ENABLED !== 'false' &&
    process.env.DISABLE_APPOINTMENT_REMINDER_JOB !== 'true',
} = {}) => {
  if (!enabled) {
    console.log('[appointmentReminderJob] disabled. No reminders will run.');
    return null;
  }
  if (timer) return timer;
  runSafely();
  timer = setInterval(runSafely, intervalMs);
  timer.unref?.();
  return timer;
};

export const stopAppointmentReminderJob = () => {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
};
