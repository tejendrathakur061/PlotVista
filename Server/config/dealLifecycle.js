/**
 * Deal lifecycle — the single source of truth for Deal.status changes.
 *
 * Every state-changing deal endpoint or job must call canTransitionDeal()
 * before it changes Deal.status. Do not hardcode transition rules elsewhere.
 *
 * Each table row has:
 * - fromStatus: current deal status
 * - toStatus: next deal status
 * - actorRole: who may make the change ('buyer' | 'agent' | 'admin' | 'system')
 * - action: short action name used by handlers and UI labels
 * - requiresReason: whether a reason string is required
 *
 * Policy notes:
 * - documents_pending -> in_progress may be triggered by the system when the
 *   required documents are uploaded, or manually by the buyer or the agent.
 * - in_progress -> completed requires both buyer and agent to confirm via
 *   confirmCompletion; direct transition is not allowed.
 * - A dispute may be raised from documents_pending or in_progress.
 * - disputed -> in_progress may be set by an admin after resolution, or by the
 *   buyer/agent withdrawing the dispute.
 * - Deleting a required document does not auto-revert status; missing docs are
 *   recalculated on read and shown in the UI.
 * - Duplicate document uploads of the same type are allowed (versioning).
 * - Milestones may use future dates (planned milestones).
 */
export const DEAL_STATUSES = Object.freeze([
  'documents_pending',
  'in_progress',
  'completed',
  'disputed',
  'cancelled',
]);

export const DEAL_INITIAL_STATUS = 'documents_pending';

export const DEAL_ACTOR_ROLES = Object.freeze([
  'buyer',
  'agent',
  'admin',
  'system',
]);

export const DEAL_TRANSITIONS = Object.freeze([
  // Documents uploaded / manual start.
  Object.freeze({ fromStatus: 'documents_pending', toStatus: 'in_progress', actorRole: 'system', action: 'start', requiresReason: false }),
  Object.freeze({ fromStatus: 'documents_pending', toStatus: 'in_progress', actorRole: 'agent', action: 'start', requiresReason: false }),
  Object.freeze({ fromStatus: 'documents_pending', toStatus: 'in_progress', actorRole: 'buyer', action: 'start', requiresReason: false }),
  // Cancellation before work starts.
  Object.freeze({ fromStatus: 'documents_pending', toStatus: 'cancelled', actorRole: 'buyer', action: 'cancel', requiresReason: true }),
  Object.freeze({ fromStatus: 'documents_pending', toStatus: 'cancelled', actorRole: 'agent', action: 'cancel', requiresReason: true }),
  // Dispute.
  Object.freeze({ fromStatus: 'documents_pending', toStatus: 'disputed', actorRole: 'buyer', action: 'dispute', requiresReason: true }),
  Object.freeze({ fromStatus: 'documents_pending', toStatus: 'disputed', actorRole: 'agent', action: 'dispute', requiresReason: true }),
  Object.freeze({ fromStatus: 'in_progress', toStatus: 'disputed', actorRole: 'buyer', action: 'dispute', requiresReason: true }),
  Object.freeze({ fromStatus: 'in_progress', toStatus: 'disputed', actorRole: 'agent', action: 'dispute', requiresReason: true }),
  // Cancellation during work.
  Object.freeze({ fromStatus: 'in_progress', toStatus: 'cancelled', actorRole: 'buyer', action: 'cancel', requiresReason: true }),
  Object.freeze({ fromStatus: 'in_progress', toStatus: 'cancelled', actorRole: 'agent', action: 'cancel', requiresReason: true }),
  // Dispute resolution.
  Object.freeze({ fromStatus: 'disputed', toStatus: 'in_progress', actorRole: 'admin', action: 'resolve', requiresReason: false }),
  Object.freeze({ fromStatus: 'disputed', toStatus: 'in_progress', actorRole: 'buyer', action: 'withdraw_dispute', requiresReason: false }),
  Object.freeze({ fromStatus: 'disputed', toStatus: 'in_progress', actorRole: 'agent', action: 'withdraw_dispute', requiresReason: false }),
  Object.freeze({ fromStatus: 'disputed', toStatus: 'cancelled', actorRole: 'admin', action: 'cancel', requiresReason: true }),
]);

export const getDealTransition = (fromStatus, toStatus, actorRole, action = null) =>
  DEAL_TRANSITIONS.find(
    (row) =>
      row.fromStatus === fromStatus &&
      row.toStatus === toStatus &&
      row.actorRole === actorRole &&
      (action === null || row.action === action),
  ) || null;

export const canTransitionDeal = (fromStatus, toStatus, actorRole, action = null) =>
  Boolean(getDealTransition(fromStatus, toStatus, actorRole, action));

export const getAllowedDealTransitions = (fromStatus, actorRole) =>
  DEAL_TRANSITIONS.filter(
    (row) => row.fromStatus === fromStatus && row.actorRole === actorRole,
  );
