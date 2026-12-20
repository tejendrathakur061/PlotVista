import Property from '../models/Property.js';
import Block from '../models/Block.js';
import SavedSearch from '../models/SavedSearch.js';
import SavedSearchAlert from '../models/SavedSearchAlert.js';
import SellerVerification from '../models/SellerVerification.js';
import * as notificationService from '../services/notificationService.js';
import {
  BATCH_SIZE,
  PRICE_DROP_THRESHOLD_PCT,
  SAFETY_NET_INTERVAL_MINUTES,
} from '../config/savedSearchAlerts.js';
import { criteriaToSearchQueryString } from '../services/savedSearchCriteria.js';
import { listingMatchesSavedSearch } from '../services/savedSearchMatcher.js';

const MINUTE_MS = 60 * 1000;
const DEFAULT_INTERVAL_MS = SAFETY_NET_INTERVAL_MINUTES * MINUTE_MS;

let timer = null;
let lastScanAt = null;

const toArray = async (value) => {
  if (Array.isArray(value)) return value;
  if (value && typeof value.lean === 'function') return value.lean();
  if (value && typeof value.then === 'function') return value;
  return value ? [value] : [];
};

const loadEnabledSearches = async () => {
  const query = SavedSearch.find({ alertEnabled: true });
  const rows = await toArray(query);
  return rows.filter((row) => row && row.alertEnabled !== false && row.criteria);
};

const loadApprovedSellerIds = async () => {
  const query = SellerVerification.find({ status: 'approved' });
  const rows = await toArray(query);
  return rows.map((row) => String(row.userId));
};

/**
 * Load each saved-search owner's blocked seller ids. Alerts use the same block
 * rule as public search, so a listing from a blocked agent never alerts.
 */
const loadBlockedSellerMap = async (searches) => {
  const userIds = [
    ...new Set(
      searches.map((search) => String(search?.userId || '')).filter(Boolean),
    ),
  ];
  if (userIds.length === 0) return new Map();
  try {
    const rows = await toArray(
      Block.find({ blockerId: { $in: userIds } }),
    );
    const byUser = new Map();
    for (const row of rows) {
      if (!row?.blockerId || !row?.blockedUserId) continue;
      const key = String(row.blockerId);
      const list = byUser.get(key) || [];
      list.push(String(row.blockedUserId));
      byUser.set(key, list);
    }
    return byUser;
  } catch (error) {
    console.error(
      '[savedSearchAlertJob] blocked seller lookup failed:',
      error?.message || error,
    );
    return new Map();
  }
};

const loadMatchOptions = async (searches) => {
  const needsVerified = searches.some(
    (search) => search.criteria?.filters?.verified === '1',
  );
  let approvedSellerIds = null;
  if (needsVerified) {
    try {
      approvedSellerIds = await loadApprovedSellerIds();
    } catch (error) {
      console.error(
        '[savedSearchAlertJob] approved seller lookup failed:',
        error?.message || error,
      );
      approvedSellerIds = [];
    }
  }
  const blockedByUser = await loadBlockedSellerMap(searches);
  return { approvedSellerIds, blockedByUser };
};

/** UTC day bucket: at most one alert per search + listing + reason per day. */
export const alertDateBucketFor = (now = new Date()) => {
  const date = now instanceof Date ? now : new Date(now);
  const safe = Number.isFinite(date.getTime()) ? date : new Date();
  return safe.toISOString().slice(0, 10);
};

/**
 * Record one alert for a search + listing + reason + UTC day.
 * The upsert plus unique index makes this idempotent: only the first writer
 * creates the row for that day, and later runs do not create a second alert.
 * Different reasons and different days are separate rows, so new_match and
 * price_drop can both exist, and a later price drop on another day can alert.
 */
const recordAlert = async ({ savedSearchId, listingId, userId, reason, now }) => {
  const alertDateBucket = alertDateBucketFor(now);
  let result;
  try {
    result = await SavedSearchAlert.updateOne(
      { savedSearchId, listingId, reason, alertDateBucket },
      {
        $setOnInsert: {
          savedSearchId,
          listingId,
          userId,
          reason,
          alertDateBucket,
          sentAt: now,
        },
      },
      { upsert: true },
    );
  } catch (error) {
    // A concurrent writer may win the unique index race; that is not an error.
    if (error?.code === 11000) return false;
    throw error;
  }

  if (result && typeof result.upsertedCount === 'number') {
    return result.upsertedCount === 1;
  }
  if (result && typeof result.upsertedId === 'object' && result.upsertedId) {
    return true;
  }
  return Boolean(result?.upsertedCount || result?.upsertedId);
};

/**
 * True when newPrice is lower than oldPrice by at least thresholdPct percent.
 * Price increases and invalid prices never qualify. With the default 0, any
 * drop qualifies.
 */
export const meetsPriceDropThreshold = (
  oldPrice,
  newPrice,
  thresholdPct = PRICE_DROP_THRESHOLD_PCT,
) => {
  const oldNumber = Number(oldPrice);
  const newNumber = Number(newPrice);
  if (!Number.isFinite(oldNumber) || !Number.isFinite(newNumber)) return false;
  if (oldNumber <= 0 || newNumber >= oldNumber) return false;
  const dropPct = ((oldNumber - newNumber) / oldNumber) * 100;
  const parsedThreshold = Number(thresholdPct);
  const threshold = Number.isFinite(parsedThreshold)
    ? Math.max(0, parsedThreshold)
    : PRICE_DROP_THRESHOLD_PCT;
  return dropPct >= threshold;
};

const frontendBaseUrl = () =>
  (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');

const listingModeFor = (listing) => {
  if (listing.listingMode === 'rent' || listing.listingMode === 'sale') {
    return listing.listingMode;
  }
  return listing.listingType === 'rent' ? 'rent' : 'sale';
};

const listingPriceFor = (listing) => {
  const mode = listingModeFor(listing);
  const raw =
    mode === 'rent'
      ? (listing.rentAmount ?? listing.price)
      : (listing.salePrice ?? listing.price);
  const price = Number(raw);
  return Number.isFinite(price) ? price : null;
};

const coverThumbnailFor = (listing) => {
  const photos = Array.isArray(listing.photos) ? listing.photos : [];
  const cover = photos.find((photo) => photo?.isCover) || photos[0];
  return (
    cover?.thumbnailUrl ||
    cover?.cardUrl ||
    cover?.url ||
    (Array.isArray(listing.images) ? listing.images[0]?.url : null) ||
    null
  );
};

const alertPayloadFor = ({
  listing,
  search,
  reason,
  oldPrice = null,
  newPrice = null,
}) => {
  const mode = listingModeFor(listing);
  const searchName = search.name || 'Saved search';
  const listingTitle = listing.title || 'Listing';
  const base = frontendBaseUrl();
  const queryString = criteriaToSearchQueryString(search.criteria);
  const currentPrice = listingPriceFor(listing);
  const price =
    reason === 'price_drop' && Number.isFinite(Number(newPrice))
      ? Number(newPrice)
      : currentPrice;

  const payload = {
    savedSearchId: String(search._id),
    savedSearchName: searchName,
    listingId: String(listing._id),
    listingTitle,
    price,
    listingMode: mode,
    rentPeriod: mode === 'rent' ? listing.rentPeriod || 'monthly' : null,
    thumbnailUrl: coverThumbnailFor(listing),
    runSearchUrl: `${base}/search${queryString ? `?${queryString}` : ''}`,
    listingDetailUrl: `${base}/listings/${listing._id}`,
    title:
      reason === 'price_drop'
        ? 'Price drop on a saved-search match'
        : 'New listing matches your saved search',
    message:
      reason === 'price_drop'
        ? `${listingTitle} has a new lower price in "${searchName}".`
        : `${listingTitle} matches "${searchName}".`,
  };

  if (reason === 'price_drop') {
    const oldNumber = Number(oldPrice);
    if (Number.isFinite(oldNumber) && price !== null && oldNumber > 0) {
      const amount = oldNumber - price;
      payload.oldPrice = oldNumber;
      payload.priceDropAmount = amount;
      payload.priceDropPct = Math.round((amount / oldNumber) * 10000) / 100;
    }
  }

  return payload;
};

/**
 * Shared matcher loop for one active listing and one alert reason.
 * After a new SavedSearchAlert row is created, the Stage 1 notification
 * service delivers the in-app notice and email using the user's preferences.
 */
const processListingMatches = async (
  listing,
  reason,
  {
    now = new Date(),
    searches = null,
    approvedSellerIds = undefined,
    blockedByUser = undefined,
    oldPrice = null,
    newPrice = null,
  } = {},
) => {
  const summary = {
    scanned: 0,
    matched: 0,
    created: 0,
    skipped: 0,
    notified: 0,
    failed: 0,
  };

  if (!listing || String(listing.stage || '').toLowerCase() !== 'active') {
    return summary;
  }

  const activeSearches = searches || (await loadEnabledSearches());
  const matchOptions =
    approvedSellerIds !== undefined && blockedByUser !== undefined
      ? { approvedSellerIds, blockedByUser }
      : await loadMatchOptions(activeSearches);

  summary.scanned = activeSearches.length;

  for (const search of activeSearches) {
    if (search.alertEnabled === false) continue;

    const excludedSellerIds = Array.isArray(
      matchOptions.blockedByUser?.get(String(search.userId)),
    )
      ? matchOptions.blockedByUser.get(String(search.userId))
      : [];
    let matches = false;
    try {
      matches = listingMatchesSavedSearch(listing, search.criteria, {
        approvedSellerIds: matchOptions.approvedSellerIds,
        excludedSellerIds,
      });
    } catch (error) {
      summary.failed += 1;
      console.error(
        `[savedSearchAlertJob] matcher failed for search ${search?._id}:`,
        error?.message || error,
      );
      continue;
    }
    if (!matches) continue;

    summary.matched += 1;
    const created = await recordAlert({
      savedSearchId: search._id,
      listingId: listing._id,
      userId: search.userId,
      reason,
      now,
    });
    if (created) {
      summary.created += 1;
      const eventType =
        reason === 'price_drop'
          ? 'saved_search_price_drop'
          : 'saved_search_new_match';
      const payload = alertPayloadFor({
        listing,
        search,
        reason,
        oldPrice,
        newPrice,
      });
      try {
        const outcome = await notificationService.notify(
          search.userId,
          eventType,
          payload,
        );
        if (outcome?.success) summary.notified += 1;
      } catch (error) {
        console.error(
          '[savedSearchAlertJob] notification failed:',
          error?.message || error,
        );
      }
    } else summary.skipped += 1;
  }

  return summary;
};

/**
 * Process one newly Active listing against all enabled saved searches.
 * Notification delivery is added in Prompt 5; this job records the alert.
 */
export const processActiveListing = async (listing, options = {}) =>
  processListingMatches(listing, 'new_match', options);

/**
 * Process a price drop on an Active listing against all enabled saved searches.
 * Only a real drop that meets PRICE_DROP_THRESHOLD_PCT creates alerts.
 */
export const processPriceDrop = async (
  listing,
  {
    oldPrice,
    newPrice,
    thresholdPct = PRICE_DROP_THRESHOLD_PCT,
    ...options
  } = {},
) => {
  if (!meetsPriceDropThreshold(oldPrice, newPrice, thresholdPct)) {
    return { scanned: 0, matched: 0, created: 0, skipped: 0, notified: 0 };
  }
  return processListingMatches(listing, 'price_drop', {
    ...options,
    oldPrice,
    newPrice,
  });
};

/**
 * Event entry point: called after a listing becomes Active (approval,
 * reactivation, or renewal). A failure here must never fail the transition.
 */
export const alertForNewlyActiveListing = async (listing, { now = new Date() } = {}) => {
  try {
    return await processActiveListing(listing, { now });
  } catch (error) {
    console.error(
      '[savedSearchAlertJob] event processing failed:',
      error?.message || error,
    );
    return { scanned: 0, matched: 0, created: 0, skipped: 0, failed: true };
  }
};

/**
 * Event entry point: called when a live listing's price drops. A failure here
 * must never fail the listing update.
 */
export const alertForPriceDrop = async (
  listing,
  {
    oldPrice,
    newPrice,
    now = new Date(),
    thresholdPct = PRICE_DROP_THRESHOLD_PCT,
  } = {},
) => {
  try {
    return await processPriceDrop(listing, {
      oldPrice,
      newPrice,
      now,
      thresholdPct,
    });
  } catch (error) {
    console.error(
      '[savedSearchAlertJob] price-drop processing failed:',
      error?.message || error,
    );
    return { scanned: 0, matched: 0, created: 0, skipped: 0, failed: true };
  }
};

const recentActiveFilter = (since) => ({
  stage: 'active',
  $or: [
    { approvedAt: { $gte: since } },
    { updatedAt: { $gte: since } },
    { createdAt: { $gte: since } },
  ],
});

/**
 * Safety-net scan: find Active listings created or changed since the last
 * run and process their alerts. Duplicate alerts are blocked by the unique
 * index, so overlapping scans are safe.
 */
export const runOnce = async ({
  now = new Date(),
  batchSize = BATCH_SIZE,
  since = null,
} = {}) => {
  const summary = { scanned: 0, matched: 0, created: 0, skipped: 0, failed: 0 };
  const lookbackMs = SAFETY_NET_INTERVAL_MINUTES * MINUTE_MS;
  const cutoff = since || lastScanAt || new Date(now.getTime() - lookbackMs);

  const searches = await loadEnabledSearches();
  if (searches.length === 0) {
    lastScanAt = now;
    console.log('[savedSearchAlertJob] scanned=0 matched=0 created=0 skipped=0');
    return summary;
  }

  const { approvedSellerIds, blockedByUser } = await loadMatchOptions(searches);

  const query = Property.find(recentActiveFilter(cutoff));
  if (query && typeof query.sort === 'function') query.sort({ updatedAt: -1 });
  if (query && typeof query.limit === 'function') query.limit(batchSize);
  const listings = await toArray(query);

  for (const listing of listings) {
    summary.scanned += 1;
    try {
      const result = await processActiveListing(listing, {
        now,
        searches,
        approvedSellerIds,
        blockedByUser,
      });
      summary.matched += result.matched;
      summary.created += result.created;
      summary.skipped += result.skipped;
      summary.failed += result.failed || 0;
    } catch (error) {
      summary.failed += 1;
      console.error(
        `[savedSearchAlertJob] listing ${listing?._id} failed:`,
        error?.message || error,
      );
    }
  }

  lastScanAt = now;
  console.log(
    `[savedSearchAlertJob] scanned=${summary.scanned} matched=${summary.matched} created=${summary.created} skipped=${summary.skipped} failed=${summary.failed}`,
  );
  return summary;
};

/** Reset in-memory scan state. Used by tests. */
export const resetScanState = () => {
  lastScanAt = null;
};

const runSafely = () =>
  runOnce().catch((error) =>
    console.error('[savedSearchAlertJob] run failed:', error?.message || error),
  );

/**
 * Run the safety-net scan every 60 minutes, with an initial run at boot.
 * Disable with SAVED_SEARCH_ALERT_JOB_ENABLED=false or
 * DISABLE_SAVED_SEARCH_ALERT_JOB=true.
 */
export const startSavedSearchAlertJob = ({
  intervalMs = DEFAULT_INTERVAL_MS,
  enabled = process.env.SAVED_SEARCH_ALERT_JOB_ENABLED !== 'false' &&
    process.env.DISABLE_SAVED_SEARCH_ALERT_JOB !== 'true',
} = {}) => {
  if (!enabled) {
    console.log('[savedSearchAlertJob] disabled. No scans will run.');
    return null;
  }
  if (timer) return timer;
  runSafely();
  timer = setInterval(runSafely, intervalMs);
  timer.unref?.();
  return timer;
};

export const stopSavedSearchAlertJob = () => {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
};
