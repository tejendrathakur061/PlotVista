import LeadReminder from '../models/LeadReminder.js';
import * as notificationService from '../services/notificationService.js';

const DEFAULT_INTERVAL_MS = 15 * 60 * 1000;
const DEFAULT_BATCH_SIZE = 500;

let timer = null;

export const runOnce = async ({ now = new Date(), batchSize = DEFAULT_BATCH_SIZE } = {}) => {
  const summary = { fired: 0, skipped: 0, failed: 0 };
  const due = await LeadReminder.find({
    status: 'pending',
    remindAt: { $lte: now },
  })
    .limit(batchSize)
    .lean();

  for (const candidate of due) {
    // Idempotent claim: only one run can flip pending -> fired.
    const claimed = await LeadReminder.findOneAndUpdate(
      { _id: candidate._id, status: 'pending', remindAt: { $lte: now } },
      { $set: { status: 'fired', firedAt: now } },
      { new: true },
    );
    if (!claimed) {
      summary.skipped += 1;
      continue;
    }
    try {
      await notificationService.notify(claimed.agentId, 'lead_reminder', {
        inquiryId: String(claimed.inquiryId),
        note: claimed.note || null,
        title: 'Lead reminder',
        message: claimed.note || 'You have a lead reminder.',
      });
      summary.fired += 1;
    } catch (error) {
      // Roll back so the next run retries.
      await LeadReminder.updateOne(
        { _id: claimed._id, status: 'fired' },
        { $set: { status: 'pending', firedAt: null } },
      ).catch(() => undefined);
      summary.failed += 1;
      console.error('[leadReminderJob] notify failed:', error?.message || error);
    }
  }

  console.log(
    `[leadReminderJob] fired=${summary.fired} skipped=${summary.skipped} failed=${summary.failed}`,
  );
  return summary;
};

const runSafely = () =>
  runOnce().catch((error) =>
    console.error('[leadReminderJob] run failed:', error?.message || error),
  );

export const startLeadReminderJob = ({
  intervalMs = DEFAULT_INTERVAL_MS,
  enabled = process.env.LEAD_REMINDER_JOB_ENABLED !== 'false' &&
    process.env.DISABLE_LEAD_REMINDER_JOB !== 'true',
} = {}) => {
  if (!enabled) {
    console.log('[leadReminderJob] disabled. No reminders will run.');
    return null;
  }
  if (timer) return timer;
  runSafely();
  timer = setInterval(runSafely, intervalMs);
  timer.unref?.();
  return timer;
};

export const stopLeadReminderJob = () => {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
};
