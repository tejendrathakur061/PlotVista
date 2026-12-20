/**
 * Stage 5 (Phase 3): Recommended For You — single place for all weights
 * and limits.
 *
 * WEIGHTS are the strength of each buyer signal before recency decay:
 * - savedListing: saving a listing shows clear interest.
 * - recentlyViewed: a view is a weak interest signal.
 * - savedSearchMatch: an explicit saved-search match is a strong preference.
 * - inquiry: contacting an agent is a direct intent signal.
 * - appointment: requesting a viewing is a stronger intent signal.
 * - offer: making an offer is the strongest intent signal.
 *
 * Recency decay: a signal's weight is multiplied by
 * 0.5 ^ (ageInDays / RECENCY_DECAY_DAYS). A 30-day-old signal keeps half
 * its weight; older signals continue to decay smoothly.
 */
export const WEIGHTS = Object.freeze({
  savedListing: 1.0,
  recentlyViewed: 0.5,
  savedSearchMatch: 1.5,
  inquiry: 1.0,
  appointment: 1.5,
  offer: 2.0,
});

/** Maximum number of recommendations returned. */
export const MAX_RESULTS = 12;

/** Half-life in days for signal and listing recency decay. */
export const RECENCY_DECAY_DAYS = 30;

/** If the buyer has fewer signals than this, return no recommendations. */
export const MIN_SIGNALS_REQUIRED = 1;

/**
 * Weights for the parts of the buyer-profile similarity score.
 * Each part is normalized to 0..1 before its weight is applied.
 */
export const SIMILARITY_WEIGHTS = Object.freeze({
  propertyType: 1.0,
  listingMode: 0.5,
  priceBand: 1.0,
  amenities: 0.75,
  areaRange: 0.75,
});

/** Small preference for newer Active listings (maximum boost). */
export const LISTING_RECENCY_BOOST = 0.25;

/**
 * Upper limit on Active listings fetched for scoring in one request.
 * Candidates are the newest Active listings first, so scoring stays fast.
 */
export const MAX_CANDIDATE_POOL = 100;

/**
 * Browser-only cache lifetime for GET /api/recommendations, in seconds.
 * No server cache is used. The client sends Cache-Control: private, so a
 * buyer's response is never shared. A newly Active listing can appear on the
 * next server fetch; a cached browser response refreshes within this window.
 */
export const RECOMMENDATION_CACHE_TTL_SECONDS = 300;

/** Price band upper edges. The last band is "above the last edge". */
export const PRICE_BAND_EDGES = Object.freeze([
  250000,
  500000,
  1000000,
  2500000,
]);

/** Area band upper edges. The last band is "above the last edge". */
export const AREA_BAND_EDGES = Object.freeze([750, 1500, 3000]);

/**
 * Short reason templates shown on recommendation cards.
 * Keep these short so the chip fits on one line where possible.
 */
export const REASON_TEMPLATES = Object.freeze({
  savedSearchMatch: "Matches your saved search '{name}'",
  savedListing: 'Because you saved similar listings',
  recentlyViewed: 'Because you viewed similar listings',
  contacted: 'Based on listings you contacted',
  fallback: 'Because you searched for similar homes',
});

/** Maximum characters for a recommendation reason. */
export const REASON_MAX_LENGTH = 60;

/** Maximum bullets shown in the "Why this?" popover. */
export const MAX_EXPLANATIONS = 3;

/**
 * Short, buyer-only signal bullets for the "Why this?" popover.
 * They use counts from the signed-in buyer's own activity only.
 */
export const EXPLANATION_TEMPLATES = Object.freeze({
  matchedSearch: 'You searched for {summary}',
  savedListingOne: 'You saved 1 listing with similar features',
  savedListingMany: 'You saved {count} listings with similar features',
  recentlyViewedOne: 'You viewed 1 similar listing recently',
  recentlyViewedMany: 'You viewed {count} similar listings recently',
  contactedOne: 'You contacted an agent about 1 similar listing',
  contactedMany: 'You contacted agents about {count} similar listings',
  fallback: 'Similar type, price, and size to listings you explored',
});
