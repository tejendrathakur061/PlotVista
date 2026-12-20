/**
 * The one place that lists notification event types and their defaults.
 *
 * Defaults apply when a user has no NotificationPreference row for an event.
 * The master email toggle (User.emailNotificationsEnabled) can still turn all
 * email off on top of these.
 */
export const NOTIFICATION_EVENTS = Object.freeze({
  // Deal events (Stage 2, Deal Completion).
  deal_created: Object.freeze({
    label: 'Deal created',
    email: true,
    inApp: true,
  }),
  deal_document_uploaded: Object.freeze({
    label: 'Deal document uploaded',
    email: true,
    inApp: true,
  }),
  deal_status_changed: Object.freeze({
    label: 'Deal status changed',
    email: true,
    inApp: true,
  }),
  deal_cancelled: Object.freeze({
    label: 'Deal cancelled',
    email: true,
    inApp: true,
  }),
  deal_completed: Object.freeze({
    label: 'Deal completed',
    email: true,
    inApp: true,
  }),
  deal_disputed: Object.freeze({
    label: 'Deal disputed',
    email: true,
    inApp: true,
  }),
  deal_disputed_admin: Object.freeze({
    label: 'Deal disputed (admin)',
    email: false,
    inApp: true,
  }),
  deal_resolved: Object.freeze({
    label: 'Deal dispute resolved',
    email: true,
    inApp: true,
  }),
  deal_dispute_resolved: Object.freeze({
    label: 'Deal dispute resolved',
    email: true,
    inApp: true,
  }),
  deal_milestone_recorded: Object.freeze({
    label: 'Deal milestone recorded',
    email: true,
    inApp: true,
  }),
  listing_price_changed: Object.freeze({
    label: 'Price changes on saved listings',
    email: false,
    inApp: true,
  }),
  listing_status_changed: Object.freeze({
    label: 'Status changes on saved listings',
    email: true,
    inApp: true,
  }),
  // Stage 4 saved-search alerts: email and in-app are ON by default.
  // Users can turn each event off in the Stage 1 preferences UI.
  saved_search_new_match: Object.freeze({
    label: 'New listings matching a saved search',
    email: true,
    inApp: true,
  }),
  saved_search_price_drop: Object.freeze({
    label: 'Price drops on saved-search matches',
    email: true,
    inApp: true,
  }),
  new_message: Object.freeze({
    label: 'New messages in inquiries',
    email: false,
    inApp: true,
  }),
  // Offer events default to email and in-app delivery enabled.
  offer_received: Object.freeze({
    label: 'Offer received',
    email: true,
    inApp: true,
  }),
  offer_accepted: Object.freeze({
    label: 'Offer accepted',
    email: true,
    inApp: true,
  }),
  offer_rejected: Object.freeze({
    label: 'Offer rejected',
    email: true,
    inApp: true,
  }),
  offer_rejected_by_sale: Object.freeze({
    label: 'Offer rejected because another offer was accepted',
    email: true,
    inApp: true,
  }),
  offer_countered: Object.freeze({
    label: 'Offer countered',
    email: true,
    inApp: true,
  }),
  offer_withdrawn: Object.freeze({
    label: 'Offer withdrawn',
    email: true,
    inApp: true,
  }),
  offer_expired: Object.freeze({
    label: 'Offer expired',
    email: true,
    inApp: true,
  }),
  lead_reminder: Object.freeze({
    label: 'Lead reminders',
    email: false,
    inApp: true,
  }),
  appointment_requested: Object.freeze({
    label: 'New appointment requests',
    email: true,
    inApp: true,
  }),
  appointment_confirmed: Object.freeze({
    label: 'Appointment confirmed',
    email: true,
    inApp: true,
  }),
  appointment_declined: Object.freeze({
    label: 'Appointment declined',
    email: true,
    inApp: true,
  }),
  appointment_rescheduled: Object.freeze({
    label: 'Appointment rescheduled',
    email: true,
    inApp: true,
  }),
  appointment_cancelled: Object.freeze({
    label: 'Appointment cancelled',
    email: true,
    inApp: true,
  }),
  appointment_reminder_24h: Object.freeze({
    label: 'Appointment reminder (24h)',
    email: true,
    inApp: true,
  }),
  appointment_reminder_1h: Object.freeze({
    label: 'Appointment reminder (1h)',
    email: true,
    inApp: true,
  }),
  appointment_completed: Object.freeze({
    label: 'Appointment completed (feedback)',
    email: true,
    inApp: true,
  }),
  appointment_no_show: Object.freeze({
    label: 'Appointment no-show',
    email: true,
    inApp: true,
  }),
  review_response_received: Object.freeze({
    label: 'Agent response to your review',
    email: true,
    inApp: true,
  }),
  review_received: Object.freeze({
    label: 'New review on your listing',
    email: true,
    inApp: true,
  }),
  review_prompt: Object.freeze({
    label: 'Review prompt after viewing',
    email: true,
    inApp: true,
  }),
  review_flagged: Object.freeze({
    label: 'Your review was flagged',
    email: false,
    inApp: true,
  }),
});

export const NOTIFICATION_EVENT_TYPES = Object.freeze(
  Object.keys(NOTIFICATION_EVENTS),
);

export const isNotificationEvent = (eventType) =>
  Object.prototype.hasOwnProperty.call(NOTIFICATION_EVENTS, eventType);

export const defaultPreferenceFor = (eventType) => {
  const entry = NOTIFICATION_EVENTS[eventType];
  if (!entry) return { email: false, inApp: true };
  return { email: Boolean(entry.email), inApp: Boolean(entry.inApp) };
};
