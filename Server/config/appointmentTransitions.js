// Central transition rules for appointment status changes.
// Keys: current status -> { buyer: [...], agent: [...] } allowed next statuses.
export const APPOINTMENT_TRANSITIONS = Object.freeze({
  requested: { buyer: ['cancelled'], agent: ['confirmed', 'declined', 'rescheduled'] },
  confirmed: { buyer: ['cancelled', 'rescheduled'], agent: ['completed', 'no_show', 'rescheduled', 'cancelled'] },
  rescheduled: { buyer: ['cancelled'], agent: ['confirmed', 'declined', 'rescheduled', 'cancelled'] },
  declined: { buyer: [], agent: [] },
  completed: { buyer: [], agent: [] },
  cancelled: { buyer: [], agent: [] },
  no_show: { buyer: [], agent: [] },
});

export const canTransition = (fromStatus, toStatus, actorRole) => {
  const allowed = APPOINTMENT_TRANSITIONS[fromStatus]?.[actorRole] || [];
  return allowed.includes(toStatus);
};
