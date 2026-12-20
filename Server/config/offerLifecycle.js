/**
 * Offer lifecycle — the single source of truth for offer status changes.
 *
 * Every state-changing offer endpoint and job must call canTransition()
 * before it changes Offer.status. Do not hardcode transition rules elsewhere.
 *
 * Each table row has:
 * - fromStatus: current offer status
 * - toStatus: next offer status
 * - actorRole: who may make the change ('buyer' | 'agent' | 'system')
 * - action: short action name used by handlers and UI labels
 */
export const OFFER_STATUSES = Object.freeze([
  'pending',
  'countered',
  'accepted',
  'rejected',
  'expired',
  'withdrawn',
]);

export const OFFER_INITIAL_STATUS = 'pending';

// Offer expiry sweep cadence. Used by Server/jobs/offerExpiryJob.js.
export const EXPIRY_JOB_INTERVAL_MINUTES = 15;

// Maximum allowed offer amount as a multiple of the listing asking price.
export const MAX_OFFER_AMOUNT_MULTIPLIER = 10;

export const OFFER_ACTOR_ROLES = Object.freeze(['buyer', 'agent', 'system']);

export const OFFER_TRANSITIONS = Object.freeze([
  Object.freeze({
    fromStatus: 'pending',
    toStatus: 'accepted',
    actorRole: 'agent',
    action: 'accept',
  }),
  Object.freeze({
    fromStatus: 'pending',
    toStatus: 'rejected',
    actorRole: 'agent',
    action: 'reject',
  }),
  Object.freeze({
    fromStatus: 'pending',
    toStatus: 'countered',
    actorRole: 'agent',
    action: 'counter',
  }),
  Object.freeze({
    fromStatus: 'pending',
    toStatus: 'withdrawn',
    actorRole: 'buyer',
    action: 'withdraw',
  }),
  Object.freeze({
    fromStatus: 'pending',
    toStatus: 'expired',
    actorRole: 'system',
    action: 'expire',
  }),
  Object.freeze({
    fromStatus: 'countered',
    toStatus: 'accepted',
    actorRole: 'buyer',
    action: 'accept',
  }),
  Object.freeze({
    fromStatus: 'countered',
    toStatus: 'rejected',
    actorRole: 'buyer',
    action: 'reject',
  }),
  Object.freeze({
    fromStatus: 'countered',
    toStatus: 'pending',
    actorRole: 'agent',
    action: 'counter',
  }),
  Object.freeze({
    fromStatus: 'countered',
    toStatus: 'withdrawn',
    actorRole: 'buyer',
    action: 'withdraw',
  }),
  Object.freeze({
    fromStatus: 'countered',
    toStatus: 'expired',
    actorRole: 'system',
    action: 'expire',
  }),
]);

/**
 * Returns the matching transition row, or null when the move is not allowed.
 */
export const getOfferTransition = (fromStatus, toStatus, actorRole, action = null) =>
  OFFER_TRANSITIONS.find(
    (row) =>
      row.fromStatus === fromStatus &&
      row.toStatus === toStatus &&
      row.actorRole === actorRole &&
      (action === null || row.action === action),
  ) || null;

export const canTransition = (fromStatus, toStatus, actorRole, action = null) =>
  Boolean(getOfferTransition(fromStatus, toStatus, actorRole, action));

// Explicit alias so callers can avoid a name clash with propertyLifecycle.js.
export const canTransitionOffer = canTransition;

export const getAllowedOfferTransitions = (fromStatus, actorRole) =>
  OFFER_TRANSITIONS.filter(
    (row) => row.fromStatus === fromStatus && row.actorRole === actorRole,
  );
