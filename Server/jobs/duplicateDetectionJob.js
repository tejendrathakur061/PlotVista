import Property from '../models/Property.js';
import DuplicateSuggestion from '../models/DuplicateSuggestion.js';
import {
  DUPLICATE_SCAN_STAGES,
  DUPLICATE_WINDOW_DAYS,
  DUPLICATE_WINDOW_MS,
  DUPLICATE_TITLE_SIMILARITY_THRESHOLD,
  DUPLICATE_MIN_SIGNALS,
  DUPLICATE_SUGGESTION_WINDOW_MS,
  confidenceForSignalCount,
  DUPLICATE_SIGNALS,
  DUPLICATE_BATCH_SIZE,
  DUPLICATE_DETECTION_INTERVAL_MS,
} from '../config/duplicateDetection.js';

const DAY_MS = 24 * 60 * 60 * 1000;

let timer = null;

const toList = async (value) => {
  if (Array.isArray(value)) return value;
  if (value && typeof value.lean === 'function') return await value.lean();
  if (value && typeof value.then === 'function') {
    const resolved = await value;
    if (Array.isArray(resolved)) return resolved;
    if (resolved && typeof resolved.lean === 'function') return await resolved.lean();
    return resolved ? [resolved] : [];
  }
  return value ? [value] : [];
};

const safeFind = async (model, filter, limit) => {
  try {
    const query = model.find(filter);
    const limited = typeof query?.limit === 'function' ? query.limit(limit) : query;
    return await toList(limited);
  } catch (error) {
    console.error('[duplicateDetectionJob] find failed:', error?.message || error);
    return [];
  }
};

const normalizeText = (value) => String(value || '').toLowerCase().replace(/[^\w\s]/g, '').replace(/\s+/g, ' ').trim();

const normalizeAddress = (value) => normalizeText(value);

const levenshtein = (a, b) => {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
};

const titleSimilarity = (a, b) => {
  const na = normalizeText(a);
  const nb = normalizeText(b);
  if (!na && !nb) return 1;
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const maxLen = Math.max(na.length, nb.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(na, nb) / maxLen;
};

const listingDate = (listing) => {
  const value = listing?.createdAt || listing?.submittedAt || listing?.approvedAt || listing?.updatedAt;
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
};

const pairKey = (a, b) => [String(a), String(b)].sort().join('|');

const computeSignals = (a, b, now) => {
  const signals = [];

  const addrA = normalizeAddress(a?.address);
  const addrB = normalizeAddress(b?.address);
  if (addrA && addrA === addrB) {
    signals.push(DUPLICATE_SIGNALS.ADDRESS);
  }

  const titleSim = titleSimilarity(a?.title, b?.title);
  const titleNormA = normalizeText(a?.title);
  const titleNormB = normalizeText(b?.title);
  if (titleSim > DUPLICATE_TITLE_SIMILARITY_THRESHOLD || (titleNormA && titleNormA === titleNormB)) {
    signals.push(DUPLICATE_SIGNALS.TITLE);
  }

  if (
    a?.listingMode &&
    a.listingMode === b?.listingMode &&
    a?.propertyType &&
    a.propertyType === b?.propertyType
  ) {
    signals.push(DUPLICATE_SIGNALS.MODE_TYPE);
  }

  const dateA = listingDate(a);
  const dateB = listingDate(b);
  if (dateA && dateB) {
    const diff = Math.abs(dateA.getTime() - dateB.getTime());
    if (diff <= DUPLICATE_WINDOW_MS) {
      signals.push(DUPLICATE_SIGNALS.RECENCY);
    }
  }

  return signals;
};

export const runOnce = async ({
  now = new Date(),
  batchSize = DUPLICATE_BATCH_SIZE,
  windowDays = DUPLICATE_WINDOW_DAYS,
} = {}) => {
  const summary = { scanned: 0, pairs: 0, created: 0, skipped: 0, failed: 0 };
  const windowMs = windowDays * DAY_MS;

  const candidates = await safeFind(
    Property,
    { stage: { $in: DUPLICATE_SCAN_STAGES } },
    batchSize,
  );

  const docs = Array.isArray(candidates) ? candidates : [];
  summary.scanned = docs.length;

  // Load existing suggestions within idempotency window.
  const cutoff = new Date(now.getTime() - DUPLICATE_SUGGESTION_WINDOW_MS);
  const existing = await safeFind(DuplicateSuggestion, { createdAt: { $gte: cutoff } }, 10000);
  const existingKeys = new Set();
  for (const suggestion of existing || []) {
    const ids = Array.isArray(suggestion?.listingIds) ? suggestion.listingIds : [];
    if (ids.length >= 2) {
      existingKeys.add(pairKey(ids[0], ids[1]));
      // Also register all pairs for groups stored as two ids only.
    }
  }

  for (let i = 0; i < docs.length; i++) {
    for (let j = i + 1; j < docs.length; j++) {
      const a = docs[i];
      const b = docs[j];
      const idA = a?._id ?? a?.id;
      const idB = b?._id ?? b?.id;
      if (!idA || !idB) continue;
      if (String(idA) === String(idB)) continue;

      const signals = computeSignals(a, b, now);
      // Apply windowDays override to recency if provided.
      if (windowDays !== DUPLICATE_WINDOW_DAYS) {
        // Recompute recency with override.
        const dateA = listingDate(a);
        const dateB = listingDate(b);
        const recencySignal = DUPLICATE_SIGNALS.RECENCY;
        const hasRecency = signals.includes(recencySignal);
        if (dateA && dateB) {
          const diff = Math.abs(dateA.getTime() - dateB.getTime());
          const within = diff <= windowMs;
          if (within && !hasRecency) signals.push(recencySignal);
          if (!within && hasRecency) {
            const idx = signals.indexOf(recencySignal);
            if (idx >= 0) signals.splice(idx, 1);
          }
        }
      }

      if (signals.length < DUPLICATE_MIN_SIGNALS) continue;

      summary.pairs += 1;

      const key = pairKey(idA, idB);
      if (existingKeys.has(key)) {
        summary.skipped += 1;
        continue;
      }

      const confidence = confidenceForSignalCount(signals.length);

      try {
        await DuplicateSuggestion.create({
          listingIds: [idA, idB],
          signals,
          confidence,
          status: 'pending',
          createdAt: now,
        });
        existingKeys.add(key);
        summary.created += 1;
      } catch (error) {
        console.error('[duplicateDetectionJob] create failed:', error?.message || error);
        summary.failed += 1;
      }
    }
  }

  console.log(
    `[duplicateDetectionJob] scanned=${summary.scanned} pairs=${summary.pairs} created=${summary.created} skipped=${summary.skipped} failed=${summary.failed}`,
  );
  return summary;
};

const runSafely = () =>
  runOnce().catch((error) => console.error('[duplicateDetectionJob] run failed:', error?.message || error));

export const startDuplicateDetectionJob = ({ intervalMs = DUPLICATE_DETECTION_INTERVAL_MS } = {}) => {
  if (process.env.DISABLE_DUPLICATE_DETECTION_JOB === 'true') {
    console.log('[duplicateDetectionJob] disabled.');
    return null;
  }
  if (timer) return timer;
  runSafely();
  timer = setInterval(runSafely, intervalMs);
  timer.unref?.();
  return timer;
};

export const stopDuplicateDetectionJob = () => {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
};

export const runDuplicateDetection = runOnce;
export const detectDuplicates = runOnce;
export const startJob = startDuplicateDetectionJob;
export const startDuplicateJob = startDuplicateDetectionJob;
export const stopJob = stopDuplicateDetectionJob;

export default {
  runOnce,
  runDuplicateDetection,
  detectDuplicates,
  startDuplicateDetectionJob,
  startJob,
  stopDuplicateDetectionJob,
};
