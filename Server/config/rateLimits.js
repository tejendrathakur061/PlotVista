/**
 * Rate-limit configuration (Stage 2, Trust & Safety).
 *
 * Limits are per authenticated user (userId), not per IP.
 * Config lives here and nowhere else. Stage 3 plugs these into routes:
 *   router.post('/inquiries', requireAuth, rateLimit('contact_agent'), handler)
 */
export const RATE_LIMITS = Object.freeze({
  contact_agent: Object.freeze({ windowMs: 60 * 60 * 1000, max: 5 }),
  send_message: Object.freeze({ windowMs: 60 * 1000, max: 5 }),
  report_content: Object.freeze({ windowMs: 24 * 60 * 60 * 1000, max: 10 }),
  // Phase 3 offers: 3 offer submissions per buyer per listing per day.
  // The route scopes hits by listingId, so the 3/day limit is per listing.
  submit_offer: Object.freeze({ windowMs: 24 * 60 * 60 * 1000, max: 3 }),
  // Phase 3 offers: 5 counters per hour per agent.
  counter_offer: Object.freeze({ windowMs: 60 * 60 * 1000, max: 5 }),
  // Phase 3 offers: 10 accept/reject/withdraw actions per hour per user.
  accept_offer: Object.freeze({ windowMs: 60 * 60 * 1000, max: 10 }),
  reject_offer: Object.freeze({ windowMs: 60 * 60 * 1000, max: 10 }),
  withdraw_offer: Object.freeze({ windowMs: 60 * 60 * 1000, max: 10 }),
  // Dev-only action type used by /api/dev/rate-limit-test.
  rate_limit_test: Object.freeze({ windowMs: 60 * 1000, max: 3 }),
  // Stage 7: 2FA challenge completion attempts per user.
  two_factor_challenge: Object.freeze({ windowMs: 15 * 60 * 1000, max: 10 }),
});

export const getRateLimit = (actionType) => RATE_LIMITS[actionType] || null;