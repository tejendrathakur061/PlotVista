/**
 * Property listing stage transitions — the single source of truth.
 *
 * The Stage 3 lifecycle transitions (draft -> pending_review -> active and the
 * admin rejection pending_review -> draft) and the Stage 6 transitions live
 * here together. Nothing else may define, duplicate, or hardcode an allowed
 * transition; controllers must ask canTransition() before changing a stage.
 *
 * Actor names map to account roles as follows:
 * - "seller" is the listing owner (the product calls this an agent/owner).
 * - "admin" is an administrator.
 * - "system" is an automated job; its transition records store the literal
 *   actor "system" instead of a user id.
 */

export const PROPERTY_STAGES = [
  'draft',
  'pending_review',
  'active',
  'withdrawn',
  'expired',
  'under_offer',
  'sold',
  'rented',
];

export const PROPERTY_TRANSITION_ACTORS = ['admin', 'seller', 'system'];

export const PROPERTY_TRANSITIONS = Object.freeze({
  draft: Object.freeze({
    pending_review: Object.freeze(['seller']),
  }),
  pending_review: Object.freeze({
    active: Object.freeze(['admin']),
    draft: Object.freeze(['admin']),
  }),
  active: Object.freeze({
    withdrawn: Object.freeze(['seller']),
    expired: Object.freeze(['system']),
    under_offer: Object.freeze(['admin']),
  }),
  under_offer: Object.freeze({
    sold: Object.freeze(['admin']),
    rented: Object.freeze(['admin']),
    active: Object.freeze(['admin']),
  }),
  withdrawn: Object.freeze({
    active: Object.freeze(['seller']),
  }),
  expired: Object.freeze({
    active: Object.freeze(['seller']),
  }),
  sold: Object.freeze({}),
  rented: Object.freeze({}),
});

/**
 * The actors allowed to move a listing from `from` to `to`, or null when the
 * transition is not allowed at all.
 */
export const getTransitionActors = (from, to) =>
  PROPERTY_TRANSITIONS[from]?.[to] ?? null;

export const canTransition = (from, to, actor) =>
  Boolean(getTransitionActors(from, to)?.includes(actor));

/** A clear, user-facing refusal message for a disallowed transition. */
export const describeTransition = (from, to) =>
  `Cannot move a listing from "${from}" to "${to}".`;

/** Seller-facing action label for each owner-allowed destination stage. */
const OWNER_ACTION_BY_TARGET = Object.freeze({
  active: 'Renew',
  withdrawn: 'Withdraw',
});

/**
 * Seller actions for a stage, derived from the transition table for the
 * "seller" actor. A stage with no owner transition yields an empty list, so a
 * UI built from this can never offer an action the rules do not allow.
 */
export const getOwnerAllowedActions = (stage) => {
  const transitions = PROPERTY_TRANSITIONS[stage];
  if (!transitions) return [];

  return Object.entries(transitions)
    .filter(
      ([to, actors]) =>
        actors.includes('seller') && OWNER_ACTION_BY_TARGET[to],
    )
    .map(([to]) => OWNER_ACTION_BY_TARGET[to]);
};

/**
 * Admin action labels for the live pipeline transitions. Keyed by
 * "from:to" so approval transitions (Pending Review -> Active) never appear as
 * an action here.
 */
const ADMIN_ACTION_BY_TRANSITION = Object.freeze({
  'active:under_offer': 'Move to Under Offer',
  'under_offer:sold': 'Mark Sold',
  'under_offer:rented': 'Mark Rented',
  'under_offer:active': 'Back to Active',
});

/**
 * Admin actions for a stage, derived from the transition table for the
 * "admin" actor. There is deliberately no Active -> Sold/Rented action.
 */
export const getAdminAllowedActions = (stage) => {
  const transitions = PROPERTY_TRANSITIONS[stage];
  if (!transitions) return [];

  return Object.entries(transitions)
    .filter(
      ([to, actors]) =>
        actors.includes('admin') &&
        ADMIN_ACTION_BY_TRANSITION[`${stage}:${to}`],
    )
    .map(([to]) => ADMIN_ACTION_BY_TRANSITION[`${stage}:${to}`]);
};
