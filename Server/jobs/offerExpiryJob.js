import Offer from '../models/Offer.js';
import User from '../models/User.js';
import * as notificationService from '../services/notificationService.js';
import {
  OFFER_TRANSITIONS,
  getOfferTransition,
  EXPIRY_JOB_INTERVAL_MINUTES,
} from '../config/offerLifecycle.js';

/**
 * Statuses that the expiry job may move to 'expired'. These are derived from
 * the central transition table, not hardcoded.
 */
const EXPIRABLE_STATUSES = Object.freeze(
  OFFER_TRANSITIONS.filter(
    (row) => row.actorRole === 'system' && row.toStatus === 'expired',
  ).map((row) => row.fromStatus),
);

const DEFAULT_BATCH_SIZE = 500;

let timer = null;

const payloadFor = (candidate, recipientRole, buyer, agent) => ({
  offerId: String(candidate._id),
  listingId: String(candidate.listingId),
  buyerName: buyer?.name || 'Buyer',
  agentName: agent?.name || 'Agent',
  offerAmount: candidate.offerAmount,
  currency: candidate.currency || 'USD',
  validityUntil: new Date(candidate.validityUntil).toISOString(),
  link: `${(process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '')}/offers/${candidate._id}`,
  message:
    recipientRole === 'buyer'
      ? `Your offer of ${candidate.currency || 'USD'} ${candidate.offerAmount} expired.`
      : `An offer of ${candidate.currency || 'USD'} ${candidate.offerAmount} expired.`,
});

export const runOnce = async ({ now = new Date(), batchSize = DEFAULT_BATCH_SIZE } = {}) => {
  const summary = {
    expired: 0,
    notified: 0,
    failed: 0,
    skipped: 0,
  };

  const candidates = await Offer.find({
    status: { $in: EXPIRABLE_STATUSES },
    validityUntil: { $lt: now },
  })
    .limit(batchSize)
    .lean();

  for (const candidate of candidates) {
    const transition = getOfferTransition(
      candidate.status,
      'expired',
      'system',
      'expire',
    );
    if (!transition) {
      summary.skipped += 1;
      continue;
    }

    // Only the current offer in a chain may expire. An offer that already
    // has a counter is historical and must stay in its responded state.
    const hasChild = await Offer.exists({ parentOfferId: candidate._id });
    if (hasChild) {
      summary.skipped += 1;
      continue;
    }

    // Atomic conditional update: only one concurrent run can win this offer.
    const result = await Offer.updateOne(
      {
        _id: candidate._id,
        status: { $in: EXPIRABLE_STATUSES },
        validityUntil: { $lt: now },
      },
      { $set: { status: transition.toStatus } },
    );

    if (!result || result.modifiedCount !== 1) {
      summary.skipped += 1;
      continue;
    }

    summary.expired += 1;

    const [buyer, agent] = await Promise.all([
      User.findById(candidate.buyerId).select('name').lean(),
      User.findById(candidate.agentId).select('name').lean(),
    ]);

    for (const recipient of [
      { id: candidate.buyerId, role: 'buyer' },
      { id: candidate.agentId, role: 'agent' },
    ]) {
      try {
        const outcome = await notificationService.notify(
          recipient.id,
          'offer_expired',
          payloadFor(candidate, recipient.role, buyer, agent),
        );
        if (outcome?.success) {
          summary.notified += 1;
        } else {
          summary.failed += 1;
        }
      } catch (error) {
        summary.failed += 1;
        console.error('[offerExpiryJob] notify failed:', error?.message || error);
      }
    }
  }

  console.log(
    `[offerExpiryJob] expired=${summary.expired} notified=${summary.notified} failed=${summary.failed} skipped=${summary.skipped}`,
  );
  return summary;
};

const runSafely = () =>
  runOnce().catch((error) =>
    console.error('[offerExpiryJob] run failed:', error?.message || error),
  );

export const startOfferExpiryJob = ({
  intervalMs = EXPIRY_JOB_INTERVAL_MINUTES * 60 * 1000,
  enabled =
    process.env.OFFER_EXPIRY_JOB_ENABLED !== 'false' &&
    process.env.DISABLE_OFFER_EXPIRY_JOB !== 'true',
} = {}) => {
  if (!enabled) {
    console.log('[offerExpiryJob] disabled. No offers will expire by job.');
    return null;
  }
  if (timer) return timer;
  runSafely();
  timer = setInterval(runSafely, intervalMs);
  timer.unref?.();
  return timer;
};

export const stopOfferExpiryJob = () => {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
};