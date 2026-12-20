/**
 * Offer submission rules.
 *
 * Currency: Property has no currency field today. The system currency is USD,
 * matching the USD price formatting in Client/src/lib/listingFormat.js.
 * If a listing later stores its own currency, the offer controller uses it;
 * otherwise it falls back to SYSTEM_CURRENCY.
 *
 * Reasonable amount: an offer must be greater than 0 and no more than
 * MAX_OFFER_MULTIPLIER (10x) the listing's reference asking price
 * (salePrice for sale listings, rentAmount for rent listings, price fallback).
 * More than 10x is rejected as an absurd offer.
 */
export const SYSTEM_CURRENCY = 'USD';
export const MAX_OFFER_MULTIPLIER = 10;
export const MAX_CONDITIONS_LENGTH = 1000;
export const MAX_REJECTION_REASON_LENGTH = 1000;
