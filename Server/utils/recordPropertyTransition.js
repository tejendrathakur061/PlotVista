import PropertyTransition from '../models/PropertyTransition.js';

/**
 * Persist the audit record for a listing stage change.
 *
 * `actor` must be a user id or the literal "system". The record is written
 * after the stage change is saved; callers fail the request if it cannot be
 * stored, so a transition is never reported as successful without a record.
 */
export const recordPropertyTransition = async ({
  propertyId,
  from = null,
  to,
  actor,
}) => {
  if (!propertyId || !to || !actor) {
    throw new Error(
      'A transition record requires a propertyId, a destination stage, and an actor.',
    );
  }

  return PropertyTransition.create({
    propertyId,
    from: from ?? null,
    to,
    actor: String(actor),
  });
};
