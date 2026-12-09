import Property from '../models/Property.js';
import User from '../models/User.js';
import { REMINDER_LEAD_DAYS } from '../config/listingLifecycle.js';
import { buildRenewalLink } from '../utils/renewalLink.js';
import { sendRenewalReminderEmail } from '../utils/sendRenewalReminderEmail.js';

/**
 * Daily renewal-reminder job (Stage 6).
 *
 * Finds Active listings inside the REMINDER_LEAD_DAYS window and sends at most
 * one email per expires_at cycle. The cycle is claimed with a conditional
 * atomic update *before* sending, so a concurrent run cannot double-send; if
 * delivery fails the claim is released so the next run retries. expires_at is
 * never recalculated here and the listing stage is never changed.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_BATCH_SIZE = 500;

let timer = null;

const sameInstant = (left, right) =>
  left != null &&
  right != null &&
  new Date(left).getTime() === new Date(right).getTime();

/**
 * Send reminders for listings expiring within REMINDER_LEAD_DAYS.
 * Returns { sent, skipped, failed }.
 */
export const runOnce = async ({
  now = new Date(),
  batchSize = DEFAULT_BATCH_SIZE,
} = {}) => {
  const summary = { sent: 0, skipped: 0, failed: 0 };
  const leadCutoff = new Date(now.getTime() + REMINDER_LEAD_DAYS * DAY_MS);

  const candidates = await Property.find({
    stage: 'active',
    expires_at: { $gt: now, $lte: leadCutoff },
  })
    .limit(batchSize)
    .lean();

  for (const candidate of candidates) {
    if (
      sameInstant(candidate.reminderSentForExpiresAt, candidate.expires_at)
    ) {
      summary.skipped += 1;
      continue;
    }

    // Claim this expiry cycle before sending: only one run can win, and the
    // claim is rolled back below if delivery fails.
    const claimed = await Property.findOneAndUpdate(
      {
        _id: candidate._id,
        stage: 'active',
        expires_at: candidate.expires_at,
        reminderSentForExpiresAt: { $ne: candidate.expires_at },
      },
      { $set: { reminderSentForExpiresAt: candidate.expires_at } },
      { new: true },
    );

    if (!claimed) {
      summary.skipped += 1;
      continue;
    }

    try {
      const seller = await User.findById(claimed.sellerId).select(
        'name email',
      );
      if (!seller?.email) {
        throw new Error('Seller email is unavailable.');
      }

      await sendRenewalReminderEmail({
        email: seller.email,
        name: seller.name,
        title: claimed.title,
        listingId: claimed._id,
        expiresAt: claimed.expires_at,
        renewLink: buildRenewalLink(claimed._id),
      });

      summary.sent += 1;
    } catch (error) {
      // Do not keep the flag: the next run must retry this cycle.
      await Property.updateOne(
        {
          _id: claimed._id,
          reminderSentForExpiresAt: claimed.expires_at,
        },
        { $set: { reminderSentForExpiresAt: null } },
      ).catch((rollbackError) => {
        console.error(
          '[reminderJob] failed to release the reminder claim:',
          rollbackError.message,
        );
      });
      summary.failed += 1;
      console.error(
        `[reminderJob] reminder failed for listing ${claimed._id}:`,
        error.message,
      );
    }
  }

  console.log(
    `[reminderJob] sent=${summary.sent} skipped=${summary.skipped} failed=${summary.failed}`,
  );

  return summary;
};

const runSafely = () =>
  runOnce().catch((error) =>
    console.error('[reminderJob] run failed:', error.message),
  );

/**
 * Start the daily sweep. Enabled by default; set
 * LISTING_REMINDER_JOB_ENABLED=false (or DISABLE_REMINDER_JOB=true) to disable.
 */
export const startReminderJob = ({
  intervalMs = DAY_MS,
  enabled = process.env.LISTING_REMINDER_JOB_ENABLED !== 'false' &&
    process.env.DISABLE_REMINDER_JOB !== 'true',
} = {}) => {
  if (!enabled) {
    console.log('[reminderJob] disabled. No reminders will run.');
    return null;
  }

  if (timer) return timer;

  runSafely();
  timer = setInterval(runSafely, intervalMs);
  timer.unref?.();

  return timer;
};

export const stopReminderJob = () => {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
};
