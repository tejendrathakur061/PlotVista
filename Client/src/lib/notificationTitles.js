// Single mapping from server eventType keys to readable notification titles.
export const NOTIFICATION_TITLES = Object.freeze({
  deal_created: 'Deal Created',
  deal_document_uploaded: 'Document Uploaded',
  deal_status_changed: 'Deal Status Changed',
  deal_cancelled: 'Deal Cancelled',
  deal_completed: 'Deal Completed',
  deal_disputed: 'Deal Disputed',
  deal_disputed_admin: 'Deal Disputed (Admin)',
  deal_resolved: 'Deal Dispute Resolved',
  deal_dispute_resolved: 'Deal Dispute Resolved',
  deal_milestone_recorded: 'Milestone Recorded',
  listing_price_changed: 'Listing Price Changed',
  listing_status_changed: 'Listing Status Changed',
  saved_search_new_match: 'New Listing Match',
  saved_search_price_drop: 'Price Drop Alert',
  new_message: 'New Message',
  offer_received: 'Offer Received',
  offer_accepted: 'Offer Accepted',
  offer_rejected: 'Offer Rejected',
  offer_rejected_by_sale: 'Offer Rejected',
  offer_countered: 'Counter Offer',
  offer_withdrawn: 'Offer Withdrawn',
  offer_expired: 'Offer Expired',
  lead_reminder: 'Lead Reminder',
  appointment_requested: 'Appointment Requested',
  appointment_confirmed: 'Appointment Confirmed',
  appointment_declined: 'Appointment Declined',
  appointment_rescheduled: 'Appointment Rescheduled',
  appointment_cancelled: 'Appointment Cancelled',
  appointment_reminder_24h: 'Appointment Reminder (24h)',
  appointment_reminder_1h: 'Appointment Reminder (1h)',
  appointment_completed: 'Appointment Completed',
  appointment_no_show: 'Appointment No-Show',
  review_response_received: 'Review Response Received',
  review_received: 'New Review Received',
  review_prompt: 'Review Requested',
  review_flagged: 'Review Flagged',
});

export const toTitleCase = (key) =>
  String(key || '')
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');

export const getNotificationTitle = (item) => {
  const eventType = item?.eventType || '';
  return NOTIFICATION_TITLES[eventType] || toTitleCase(eventType) || 'Notification';
};
