/**
 * Listing lifecycle durations.
 *
 * Single source of truth for listing expiry and renewal-reminder windows
 * displayed in the UI. Keep these values in sync with
 * Server/config/listingLifecycle.js.
 * Do not duplicate these values anywhere else. Existing Active listings keep
 * their expires_at when these change (do not recalculate).
 */

export const DEFAULT_EXPIRY_DAYS = 90;

export const REMINDER_LEAD_DAYS = 7;
