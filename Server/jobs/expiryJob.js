import Property from '../models/Property.js';
import { canTransition } from '../config/propertyLifecycle.js';
import { recordPropertyTransition } from '../utils/recordPropertyTransition.js';

// Automatic listing expiry (Stage 6): Active -> Expired through the central
// rules, audited as "system". expires_at is read, never recalculated, and no
// email is sent here. The stage: 'active' filter keeps runs idempotent.
const DAY_MS = 24 * 60 * 60 * 1000;
let timer = null;

export const runOnce = async ({ now = new Date(), batchSize = 500 } = {}) => {
  const summary = { flipped: 0, skipped: 0 };
  const due = await Property.find({ stage: 'active', expires_at: { $lt: now } })
    .limit(batchSize)
    .lean();

  for (const candidate of due) {
    if (!canTransition('active', 'expired', 'system')) {
      summary.skipped += 1;
      continue;
    }
    const property = await Property.findOneAndUpdate(
      { _id: candidate._id, stage: 'active', expires_at: { $lt: now } },
      { $set: { stage: 'expired' } },
      { new: true },
    );
    if (!property) {
      // Another run or a renewal won the race; only the winner records.
      summary.skipped += 1;
      continue;
    }
    await recordPropertyTransition({
      propertyId: property._id,
      from: 'active',
      to: 'expired',
      actor: 'system',
    });
    summary.flipped += 1;
  }

  console.log(`[expiryJob] flipped=${summary.flipped} skipped=${summary.skipped}`);
  return summary;
};

const runSafely = () =>
  runOnce().catch((e) => console.error('[expiryJob] failed:', e.message));

// Run at boot, then daily. DISABLE_EXPIRY_JOB=true turns it off.
export const startExpiryJob = ({ intervalMs = DAY_MS } = {}) => {
  if (process.env.DISABLE_EXPIRY_JOB === 'true') {
    console.log('[expiryJob] disabled.');
    return null;
  }
  if (timer) return timer;
  runSafely();
  timer = setInterval(runSafely, intervalMs);
  timer.unref?.();
  return timer;
};
