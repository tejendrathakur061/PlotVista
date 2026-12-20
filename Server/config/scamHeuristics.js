/**
 * Scam heuristics configuration (Stage 2, Trust & Safety).
 *
 * A listing is auto-flagged when its price is far below the median price of
 * similar Active listings. The flag is informational only: it never blocks
 * submission or bans the agent. It is shown to admins for review.
 *
 * Config lives here and nowhere else.
 */
export const SCAM_HEURISTICS = Object.freeze({
  // A listing is flagged when its price is below (median * (1 - threshold)).
  priceBelowMedianThreshold: 0.4,
  // Minimum number of similar Active listings required before flagging.
  // Below this sample size we skip (not enough market data).
  minSampleSize: 5,
  // Only consider similar listings approved within this many days.
  lookbackDays: 90,
});

export const SCAM_PRICE_THRESHOLD = SCAM_HEURISTICS.priceBelowMedianThreshold;
export const SCAM_MIN_SAMPLE_SIZE = SCAM_HEURISTICS.minSampleSize;
export const SCAM_LOOKBACK_DAYS = SCAM_HEURISTICS.lookbackDays;