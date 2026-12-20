/**
 * Stage 4 (Saved Searches + Alerts) job configuration.
 *
 * Event hook: when a listing becomes Active, matching alerts are processed
 * immediately from the property controller.
 *
 * Safety-net scan: runs once per hour (SAFETY_NET_INTERVAL_MINUTES = 60) to
 * find Active listings created or changed since the last scan and process any
 * alerts missed by the event hook. The unique SavedSearchAlert index makes
 * repeated scans safe: the same search + listing + reason is recorded once per
 * UTC day. alertDateBucket is 'YYYY-MM-DD' in UTC, so a later price drop on a
 * new day creates a new alert while same-day retries stay idempotent.
 */
export const SAFETY_NET_INTERVAL_MINUTES = 60;
export const BATCH_SIZE = 50;

/**
 * Minimum price drop for a saved-search price_drop alert, in percent.
 * 0 means any drop counts. A 5 means the new price must be at least 5% lower
 * than the old price. Price increases never create a price_drop alert.
 */
export const PRICE_DROP_THRESHOLD_PCT = 0;
