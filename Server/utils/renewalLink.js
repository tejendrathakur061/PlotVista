import jwt from 'jsonwebtoken';
import { REMINDER_LEAD_DAYS } from '../config/listingLifecycle.js';

/**
 * Signed, single-cycle renewal token.
 *
 * The token names the listing and expires with the reminder window. The
 * accepting frontend route / renew endpoint is part of Phase 2; this module
 * only produces the link the reminder email points at.
 */
export const createRenewalToken = (propertyId) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign(
    { listingId: String(propertyId), purpose: 'listing-renewal' },
    process.env.JWT_SECRET,
    { expiresIn: `${REMINDER_LEAD_DAYS}d` },
  );
};

export const buildRenewalLink = (propertyId) => {
  if (!process.env.FRONTEND_URL) {
    throw new Error('FRONTEND_URL must be configured');
  }

  const token = createRenewalToken(propertyId);
  return (
    `${process.env.FRONTEND_URL.replace(/\/$/, '')}/listings/${propertyId}/renew` +
    `?token=${encodeURIComponent(token)}`
  );
};

/** True only for a valid, unexpired token issued for this exact listing. */
export const verifyRenewalToken = (token, propertyId) => {
  if (!token || !process.env.JWT_SECRET) return false;

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    return (
      payload?.purpose === 'listing-renewal' &&
      String(payload.listingId) === String(propertyId)
    );
  } catch {
    return false;
  }
};
