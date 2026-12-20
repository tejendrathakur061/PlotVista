import mongoose from 'mongoose';
import Property from '../models/Property.js';
import {
  SCAM_PRICE_THRESHOLD,
  SCAM_MIN_SAMPLE_SIZE,
  SCAM_LOOKBACK_DAYS,
} from '../config/scamHeuristics.js';

const median = (values) => {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return (sorted[mid - 1] + sorted[mid]) / 2;
  }
  return sorted[mid];
};

/**
 * Compute whether a listing should be flagged as a potential scam.
 * Returns { flagged: boolean, reason: string|null, median: number|null, sampleSize: number }.
 *
 * Logic:
 *  - Find similar Active listings (same propertyType + listingMode + areaUnit),
 *    approved within the last lookbackDays.
 *  - If fewer than minSampleSize, skip (not enough data).
 *  - Compute median price of similar listings.
 *  - If listing price < median * (1 - threshold), flag it.
 */
export const computeScamFlag = async (listing) => {
  const price = Number(
    listing?.price ?? listing?.salePrice ?? listing?.rentAmount ?? NaN,
  );
  const propertyType = listing?.propertyType;
  const listingMode = listing?.listingMode || listing?.listingType;
  const areaUnit = listing?.areaUnit || 'sqft';

  if (!Number.isFinite(price) || !propertyType || !listingMode) {
    return { flagged: false, reason: null, median: null, sampleSize: 0 };
  }

  const cutoff = new Date(
    Date.now() - SCAM_LOOKBACK_DAYS * 24 * 60 * 60 * 1000,
  );

  if (mongoose.connection.readyState !== 1) {
    return { flagged: false, reason: null, median: null, sampleSize: 0 };
  }

  const similarQuery = Property.find({
    _id: { $ne: listing._id },
    stage: 'active',
    propertyType,
    listingMode,
    areaUnit,
    approvedAt: { $gte: cutoff },
  });
  const similar =
    typeof similarQuery.lean === 'function'
      ? await similarQuery.lean()
      : await similarQuery;

  const prices = similar
    .map((item) => {
      const p = item.listingMode === 'rent' ? item.rentAmount : item.salePrice;
      return Number.isFinite(p) ? p : Number(item.price);
    })
    .filter((p) => Number.isFinite(p) && p > 0);

  if (prices.length < SCAM_MIN_SAMPLE_SIZE) {
    return {
      flagged: false,
      reason: null,
      median: null,
      sampleSize: prices.length,
    };
  }

  const med = median(prices);
  if (!Number.isFinite(med) || med <= 0) {
    return { flagged: false, reason: null, median: null, sampleSize: prices.length };
  }

  const floor = med * (1 - SCAM_PRICE_THRESHOLD);
  if (price < floor) {
    return {
      flagged: true,
      reason: `Price ${price} is more than ${Math.round(
        SCAM_PRICE_THRESHOLD * 100,
      )}% below the median (${Math.round(med)}) of similar listings.`,
      median: med,
      sampleSize: prices.length,
    };
  }

  return {
    flagged: false,
    reason: null,
    median: med,
    sampleSize: prices.length,
  };
};

/**
 * Apply the scam flag to a listing document (mutates). Call before save.
 */
export const applyScamFlag = async (property) => {
  const result = await computeScamFlag(property);
  property.scamFlagged = result.flagged;
  property.scamFlagReason = result.reason;
  property.scamFlagComputedAt = new Date();
  return result;
};