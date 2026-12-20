// Duplicate detection heuristic configuration (Stage 7 admin operations).
//
// Rule-based only: no ML or fuzzy matching beyond the configured Levenshtein
// threshold. Signals are evaluated per candidate pair; a suggestion is written
// when at least DUPLICATE_MIN_SIGNALS signals match.

export const DUPLICATE_DETECTION_ENABLED = true;

// Listing stages scanned for duplicates.
export const DUPLICATE_SCAN_STAGES = Object.freeze(['active', 'pending_review']);
export const SCAN_STAGES = DUPLICATE_SCAN_STAGES;

// Time window used for the "within N days" signal (listing age proximity).
export const DUPLICATE_WINDOW_DAYS = 90;
export const DUPLICATE_DETECTION_WINDOW_DAYS = DUPLICATE_WINDOW_DAYS;
export const WINDOW_DAYS = DUPLICATE_WINDOW_DAYS;
export const DUPLICATE_WINDOW_MS = DUPLICATE_WINDOW_DAYS * 24 * 60 * 60 * 1000;

// Idempotency: skip pairs already suggested within this window.
export const DUPLICATE_SUGGESTION_WINDOW_DAYS = DUPLICATE_WINDOW_DAYS;
export const SUGGESTION_WINDOW_DAYS = DUPLICATE_SUGGESTION_WINDOW_DAYS;
export const DUPLICATE_SUGGESTION_WINDOW_MS =
  DUPLICATE_SUGGESTION_WINDOW_DAYS * 24 * 60 * 60 * 1000;

// Title similarity (Levenshtein) threshold.
export const DUPLICATE_TITLE_SIMILARITY_THRESHOLD = 0.8;
export const TITLE_SIMILARITY_THRESHOLD = DUPLICATE_TITLE_SIMILARITY_THRESHOLD;

// Minimum number of matching signals required to create a suggestion.
export const DUPLICATE_MIN_SIGNALS = 2;
export const MIN_SIGNALS = DUPLICATE_MIN_SIGNALS;
export const SIGNAL_THRESHOLD = DUPLICATE_MIN_SIGNALS;

// Confidence levels by number of matching signals.
export const DUPLICATE_CONFIDENCE_HIGH_SIGNALS = 4;
export const DUPLICATE_CONFIDENCE_MEDIUM_SIGNALS = 3;
export const DUPLICATE_CONFIDENCE_LOW_SIGNALS = 2;

export const DUPLICATE_CONFIDENCE_LEVELS = Object.freeze({
  high: DUPLICATE_CONFIDENCE_HIGH_SIGNALS,
  medium: DUPLICATE_CONFIDENCE_MEDIUM_SIGNALS,
  low: DUPLICATE_CONFIDENCE_LOW_SIGNALS,
});

// Map a signal count to a confidence label.
export const confidenceForSignalCount = (count) => {
  if (count >= DUPLICATE_CONFIDENCE_HIGH_SIGNALS) return 'high';
  if (count >= DUPLICATE_CONFIDENCE_MEDIUM_SIGNALS) return 'medium';
  return 'low';
};

export const DUPLICATE_CONFIDENCE_THRESHOLDS = Object.freeze({
  high: DUPLICATE_CONFIDENCE_MEDIUM_SIGNALS,
  medium: DUPLICATE_MIN_SIGNALS,
  low: DUPLICATE_MIN_SIGNALS,
});

// Job scheduling.
export const DUPLICATE_DETECTION_INTERVAL_MS = 7 * 24 * 60 * 60 * 1000;
export const DUPLICATE_BATCH_SIZE = 500;
export const BATCH_SIZE = DUPLICATE_BATCH_SIZE;

// Signal names stored on suggestions.
export const DUPLICATE_SIGNALS = Object.freeze({
  ADDRESS: 'address',
  TITLE: 'title',
  MODE_TYPE: 'mode_type',
  RECENCY: 'within_90_days',
});

export const SIGNAL_NAMES = DUPLICATE_SIGNALS;
export default {
  DUPLICATE_SCAN_STAGES,
  SCAN_STAGES,
  DUPLICATE_WINDOW_DAYS,
  DUPLICATE_DETECTION_WINDOW_DAYS,
  WINDOW_DAYS,
  DUPLICATE_WINDOW_MS,
  DUPLICATE_SUGGESTION_WINDOW_DAYS,
  SUGGESTION_WINDOW_DAYS,
  DUPLICATE_SUGGESTION_WINDOW_MS,
  DUPLICATE_TITLE_SIMILARITY_THRESHOLD,
  TITLE_SIMILARITY_THRESHOLD,
  DUPLICATE_MIN_SIGNALS,
  MIN_SIGNALS,
  SIGNAL_THRESHOLD,
  DUPLICATE_CONFIDENCE_LEVELS,
  confidenceForSignalCount,
  DUPLICATE_CONFIDENCE_THRESHOLDS,
  DUPLICATE_DETECTION_INTERVAL_MS,
  DUPLICATE_BATCH_SIZE,
  BATCH_SIZE,
  DUPLICATE_SIGNALS,
  SIGNAL_NAMES,
};
