import mongoose from 'mongoose';
import SavedListing from '../models/SavedListing.js';
import RecentlyViewed from '../models/RecentlyViewed.js';
import SavedSearch from '../models/SavedSearch.js';
import Inquiry from '../models/Inquiry.js';
import Appointment from '../models/Appointment.js';
import Offer from '../models/Offer.js';
import Property from '../models/Property.js';
import Block from '../models/Block.js';
import DismissedRecommendation from '../models/DismissedRecommendation.js';
import SellerVerification from '../models/SellerVerification.js';
import { listingMatchesSavedSearch } from './savedSearchMatcher.js';
import {
  SEARCH_CARD_FIELDS,
  toSearchCard,
} from './propertySearch.js';
import {
  AREA_BAND_EDGES,
  EXPLANATION_TEMPLATES,
  LISTING_RECENCY_BOOST,
  MAX_CANDIDATE_POOL,
  MAX_EXPLANATIONS,
  MAX_RESULTS,
  MIN_SIGNALS_REQUIRED,
  PRICE_BAND_EDGES,
  REASON_MAX_LENGTH,
  REASON_TEMPLATES,
  RECENCY_DECAY_DAYS,
  SIMILARITY_WEIGHTS,
  WEIGHTS,
} from '../config/recommendations.js';

/**
 * Stage 5 (Phase 3): Recommended For You — rule-based scoring only.
 *
 * No machine learning, vector search, or external API is used.
 * The buyer profile is computed on every request and is not stored.
 * No cache is used, so results stay fresh after saves, views, and searches.
 *
 * Exclusions (documented choice):
 * - Only Active listings can be recommended.
 * - Any listing in the buyer's saved list, recently-viewed store, inquiries,
 *   appointments, or offers is excluded. Recently viewed is the full Phase 1
 *   Stage 9 store (up to 10 rows), not a separate time window.
 * - Saved-search matches are a boost, using the Stage 4 matcher and the
 *   Stage 7 filter builder; filter logic is not duplicated here.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

const CANDIDATE_FIELDS = {
  ...SEARCH_CARD_FIELDS,
  stage: 1,
  amenities: 1,
  description: 1,
  neighborhoodNotes: 1,
  agentName: 1,
};

const isObjectId = (value) => mongoose.isValidObjectId(String(value || ''));

const idOf = (value) => (value ? String(value) : '');

const validDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
};

/** Signals older than a day decay smoothly; 30 days equals half weight. */
const recencyFactor = (value, now) => {
  const date = validDate(value);
  if (!date) return 1;
  const ageDays = Math.max(0, (now.getTime() - date.getTime()) / DAY_MS);
  return Math.pow(0.5, ageDays / RECENCY_DECAY_DAYS);
};

const addWeight = (map, key, amount) => {
  if (!key || !Number.isFinite(amount) || amount <= 0) return;
  map[key] = (map[key] || 0) + amount;
};

const totalOf = (map) =>
  Object.values(map).reduce((sum, value) => sum + value, 0);

const shareOf = (map, key) => {
  const total = totalOf(map);
  if (!key || total <= 0) return 0;
  return (map[key] || 0) / total;
};

const listingModeOf = (listing) => {
  const mode = listing?.listingMode || listing?.listingType;
  const normalized = typeof mode === 'string' ? mode.toLowerCase() : '';
  return normalized === 'sale' || normalized === 'rent' ? normalized : null;
};

const listingPriceOf = (listing) => {
  const mode = listingModeOf(listing);
  const raw =
    mode === 'rent'
      ? (listing?.rentAmount ?? listing?.price)
      : (listing?.salePrice ?? listing?.price);
  const price = Number(raw);
  return Number.isFinite(price) && price >= 0 ? price : null;
};

const priceBandFor = (price) => {
  const value = Number(price);
  if (!Number.isFinite(value) || value < 0) return null;
  return `band-${PRICE_BAND_EDGES.findIndex((edge) => value <= edge) + 1}`;
};

const areaBandFor = (area, unit) => {
  const value = Number(area);
  if (!Number.isFinite(value) || value < 0) return null;
  const normalizedUnit = String(unit || 'sqft').toLowerCase();
  const band = AREA_BAND_EDGES.findIndex((edge) => value <= edge) + 1;
  return `${normalizedUnit}:band-${band}`;
};

const rangeValue = ({ min, max }) => {
  const minValue = Number.isFinite(Number(min)) && min !== null && min !== ''
    ? Number(min)
    : null;
  const maxValue = Number.isFinite(Number(max)) && max !== null && max !== ''
    ? Number(max)
    : null;
  if (minValue !== null && maxValue !== null) return (minValue + maxValue) / 2;
  if (maxValue !== null) return maxValue;
  if (minValue !== null) return minValue;
  return null;
};

const splitList = (value) =>
  String(value || '')
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);

const addProfileListing = (profile, listing, weight) => {
  if (!listing || weight <= 0) return;

  if (listing.propertyType) {
    addWeight(profile.propertyTypes, String(listing.propertyType).toLowerCase(), weight);
  }

  const mode = listingModeOf(listing);
  if (mode) addWeight(profile.listingModes, mode, weight);

  const priceBand = priceBandFor(listingPriceOf(listing));
  if (priceBand) addWeight(profile.priceBands, priceBand, weight);

  for (const amenity of new Set(splitList(listing.amenities?.join?.(',') || listing.amenities))) {
    addWeight(profile.amenities, amenity, weight);
  }

  const areaBand = areaBandFor(listing.area, listing.areaUnit || 'sqft');
  if (areaBand) addWeight(profile.areaRanges, areaBand, weight);
};

const addProfileSavedSearch = (profile, search, weight) => {
  const criteria = search?.criteria;
  if (!criteria || typeof criteria !== 'object' || Array.isArray(criteria)) return;
  const filters =
    criteria.filters && typeof criteria.filters === 'object' && !Array.isArray(criteria.filters)
      ? criteria.filters
      : {};

  if (filters.mode) {
    addWeight(profile.listingModes, String(filters.mode).toLowerCase(), weight);
  }
  for (const type of splitList(filters.type)) {
    addWeight(profile.propertyTypes, type, weight);
  }
  for (const amenity of splitList(filters.amenities)) {
    addWeight(profile.amenities, amenity, weight);
  }

  const priceValue = rangeValue({
    min: filters.price_min,
    max: filters.price_max,
  });
  const priceBand = priceBandFor(priceValue);
  if (priceBand) addWeight(profile.priceBands, priceBand, weight);

  const areaValue = rangeValue({
    min: filters.area_min,
    max: filters.area_max,
  });
  const areaBand = areaBandFor(areaValue, filters.area_unit || 'sqft');
  if (areaBand) addWeight(profile.areaRanges, areaBand, weight);
};

const amenityOverlap = (profileAmenities, listingAmenities) => {
  const total = totalOf(profileAmenities);
  if (total <= 0) return 0;
  const matched = new Set(splitList(listingAmenities?.join?.(',') || listingAmenities));
  let overlap = 0;
  for (const amenity of matched) {
    overlap += profileAmenities[amenity] || 0;
  }
  return Math.min(1, overlap / total);
};

const profileSimilarity = (profile, listing) => {
  const components = {
    propertyType: shareOf(
      profile.propertyTypes,
      String(listing.propertyType || '').toLowerCase(),
    ),
    listingMode: shareOf(profile.listingModes, listingModeOf(listing)),
    priceBand: shareOf(
      profile.priceBands,
      priceBandFor(listingPriceOf(listing)),
    ),
    amenities: amenityOverlap(profile.amenities, listing.amenities),
    areaRange: shareOf(
      profile.areaRanges,
      areaBandFor(listing.area, listing.areaUnit || 'sqft'),
    ),
  };

  const weightSum = Object.values(SIMILARITY_WEIGHTS).reduce(
    (sum, value) => sum + value,
    0,
  );
  if (weightSum <= 0) return 0;

  const weighted = Object.entries(SIMILARITY_WEIGHTS).reduce(
    (sum, [key, weight]) => sum + (components[key] || 0) * weight,
    0,
  );
  return weighted / weightSum;
};

const listingRecencyBoost = (listing, now) => {
  const date =
    validDate(listing.approvedAt) ||
    validDate(listing.createdAt) ||
    validDate(listing.updatedAt);
  if (!date) return 0;
  const ageDays = Math.max(0, (now.getTime() - date.getTime()) / DAY_MS);
  return LISTING_RECENCY_BOOST * Math.pow(0.5, ageDays / RECENCY_DECAY_DAYS);
};

const pluralType = (type) => {
  switch (String(type || '').toLowerCase()) {
    case 'apartment':
      return 'apartments';
    case 'villa':
      return 'villas';
    case 'house':
      return 'houses';
    case 'penthouse':
      return 'penthouses';
    case 'plot':
      return 'plots';
    case 'commercial':
      return 'commercial spaces';
    default:
      return 'listings';
  }
};

const fillTemplate = (template, values = {}) =>
  String(template || '').replace(/\{(\w+)\}/g, (_, key) =>
    values[key] === undefined || values[key] === null ? '' : String(values[key]),
  );

const fitReason = (text) => {
  const value = String(text || '').trim();
  if (value.length <= REASON_MAX_LENGTH) return value;
  return `${value.slice(0, REASON_MAX_LENGTH - 1).trimEnd()}…`;
};

const describeSearchCriteria = (search) => {
  const criteria =
    search?.criteria && typeof search.criteria === 'object'
      ? search.criteria
      : {};
  const filters =
    criteria.filters && typeof criteria.filters === 'object'
      ? criteria.filters
      : {};
  const types = splitList(filters.type);
  const mode =
    filters.mode === 'sale'
      ? 'for sale'
      : filters.mode === 'rent'
        ? 'for rent'
        : '';
  const q = typeof criteria.q === 'string' ? criteria.q.trim() : '';
  const bedsValue = Number(filters.beds);
  const beds = Number.isFinite(bedsValue) && bedsValue > 0 ? bedsValue : null;
  let summary = '';

  if (beds !== null) {
    if (types.length === 1 && types[0] === 'apartment') {
      summary = `${beds}BHK apartments`;
    } else if (types.length > 0) {
      summary = `${beds}+ bed ${types.map(pluralType).join(', ')}`;
    } else {
      summary = `${beds}+ bed homes`;
    }
  } else if (types.length > 0) {
    summary = types.map(pluralType).join(', ');
  } else if (q) {
    summary = `homes matching "${q}"`;
  } else if (mode) {
    summary = `homes ${mode}`;
  } else {
    summary = 'similar homes';
  }

  if (mode && beds !== null) summary = `${summary} ${mode}`;
  if (mode && beds === null && types.length > 0) summary = `${summary} ${mode}`;
  return summary;
};

const buildReason = ({ matchedSearch, sourceWeights }) => {
  if (matchedSearch) {
    const name = matchedSearch.name
      ? String(matchedSearch.name).trim()
      : 'your saved search';
    return fitReason(
      fillTemplate(REASON_TEMPLATES.savedSearchMatch, { name }),
    );
  }

  if ((sourceWeights.savedListing || 0) > 0) {
    return fitReason(REASON_TEMPLATES.savedListing);
  }
  if ((sourceWeights.recentlyViewed || 0) > 0) {
    return fitReason(REASON_TEMPLATES.recentlyViewed);
  }
  if (
    (sourceWeights.offer || 0) > 0 ||
    (sourceWeights.appointment || 0) > 0 ||
    (sourceWeights.inquiry || 0) > 0
  ) {
    return fitReason(REASON_TEMPLATES.contacted);
  }
  return fitReason(REASON_TEMPLATES.fallback);
};

const buildExplanation = ({
  sourceCounts,
  matchedSearch,
  savedSearches,
}) => {
  const signals = [];

  if (matchedSearch) {
    signals.push(
      fillTemplate(EXPLANATION_TEMPLATES.matchedSearch, {
        summary: describeSearchCriteria(matchedSearch),
      }),
    );
  }

  if (sourceCounts.savedListing > 0) {
    signals.push(
      fillTemplate(
        sourceCounts.savedListing === 1
          ? EXPLANATION_TEMPLATES.savedListingOne
          : EXPLANATION_TEMPLATES.savedListingMany,
        { count: sourceCounts.savedListing },
      ),
    );
  }

  if (sourceCounts.recentlyViewed > 0) {
    signals.push(
      fillTemplate(
        sourceCounts.recentlyViewed === 1
          ? EXPLANATION_TEMPLATES.recentlyViewedOne
          : EXPLANATION_TEMPLATES.recentlyViewedMany,
        { count: sourceCounts.recentlyViewed },
      ),
    );
  }

  const contactedCount =
    (sourceCounts.inquiry || 0) +
    (sourceCounts.appointment || 0) +
    (sourceCounts.offer || 0);
  if (contactedCount > 0) {
    signals.push(
      fillTemplate(
        contactedCount === 1
          ? EXPLANATION_TEMPLATES.contactedOne
          : EXPLANATION_TEMPLATES.contactedMany,
        { count: contactedCount },
      ),
    );
  }

  if (!matchedSearch && savedSearches.length > 0) {
    signals.push(
      fillTemplate(EXPLANATION_TEMPLATES.matchedSearch, {
        summary: describeSearchCriteria(savedSearches[0]),
      }),
    );
  }

  if (signals.length === 0) {
    signals.push(EXPLANATION_TEMPLATES.fallback);
  }

  return signals.slice(0, MAX_EXPLANATIONS);
};

export const getRecommendations = async (buyerId, { now = new Date() } = {}) => {
  if (!isObjectId(buyerId)) return [];

  const [
    savedRows,
    viewedRows,
    savedSearchRows,
    inquiryRows,
    appointmentRows,
    offerRows,
    approvedVerifications,
    blockRows,
    dismissedRows,
  ] = await Promise.all([
    SavedListing.find({ userId: buyerId }).select('listingId savedAt').lean(),
    RecentlyViewed.find({ userId: buyerId }).select('propertyId viewedAt').lean(),
    SavedSearch.find({ userId: buyerId }).select('name criteria createdAt').lean(),
    Inquiry.find({ buyerId }).select('listingId lastMessageAt createdAt').lean(),
    Appointment.find({ buyerId })
      .select('listingId requestedAt scheduledAt createdAt')
      .lean(),
    Offer.find({ buyerId }).select('listingId createdAt updatedAt').lean(),
    SellerVerification.find({ status: 'approved' }).select('userId').lean(),
    Block.find({ blockerId: buyerId }).select('blockedUserId').lean(),
    DismissedRecommendation.find({ buyerId }).select('listingId').lean(),
  ]);

  const approvedSellerIds = new Set(
    (approvedVerifications || []).map((row) => String(row.userId)),
  );
  const blockedSellerIds = new Set(
    (blockRows || []).map((row) => String(row.blockedUserId)),
  );
  const dismissedIds = new Set(
    (dismissedRows || []).map((row) => String(row.listingId)),
  );

  const rawSignalCount =
    (savedRows || []).length +
    (viewedRows || []).length +
    (savedSearchRows || []).length +
    (inquiryRows || []).length +
    (appointmentRows || []).length +
    (offerRows || []).length;

  if (rawSignalCount < MIN_SIGNALS_REQUIRED) return [];

  const sourceCounts = {
    savedListing: 0,
    recentlyViewed: 0,
    savedSearch: 0,
    inquiry: 0,
    appointment: 0,
    offer: 0,
  };
  const sourceWeights = {
    savedListing: 0,
    recentlyViewed: 0,
    savedSearch: 0,
    inquiry: 0,
    appointment: 0,
    offer: 0,
  };
  const listingSignals = new Map();

  const addListingSignal = (source, listingId, timestamp) => {
    const id = idOf(listingId);
    if (!isObjectId(id)) return;
    const weight = WEIGHTS[source] * recencyFactor(timestamp, now);
    sourceCounts[source] += 1;
    sourceWeights[source] += weight;
    const current = listingSignals.get(id) || { weight: 0 };
    current.weight += weight;
    listingSignals.set(id, current);
  };

  for (const row of savedRows || []) {
    addListingSignal('savedListing', row.listingId, row.savedAt);
  }
  for (const row of viewedRows || []) {
    addListingSignal('recentlyViewed', row.propertyId, row.viewedAt);
  }
  for (const row of inquiryRows || []) {
    addListingSignal(
      'inquiry',
      row.listingId,
      row.lastMessageAt || row.createdAt,
    );
  }
  for (const row of appointmentRows || []) {
    addListingSignal(
      'appointment',
      row.listingId,
      row.requestedAt || row.createdAt || row.scheduledAt,
    );
  }
  for (const row of offerRows || []) {
    addListingSignal('offer', row.listingId, row.createdAt || row.updatedAt);
  }

  const savedSearches = (savedSearchRows || []).map((row) => {
    const weight = WEIGHTS.savedSearchMatch * recencyFactor(row.createdAt, now);
    sourceCounts.savedSearch += 1;
    sourceWeights.savedSearch += weight;
    return { ...row, weight };
  });

  const signalIds = [...listingSignals.keys()];
  const signalListings = signalIds.length
    ? await Property.find({ _id: { $in: signalIds } })
        .select(CANDIDATE_FIELDS)
        .lean()
    : [];

  const profile = {
    propertyTypes: {},
    listingModes: {},
    priceBands: {},
    amenities: {},
    areaRanges: {},
  };

  for (const listing of signalListings || []) {
    const signal = listingSignals.get(idOf(listing._id));
    if (signal) addProfileListing(profile, listing, signal.weight);
  }
  for (const search of savedSearches) {
    addProfileSavedSearch(profile, search, search.weight);
  }

  const excludedIds = new Set([...signalIds, ...dismissedIds]);
  const activeFilter = {
    stage: 'active',
    ...(excludedIds.size > 0 ? { _id: { $nin: [...excludedIds] } } : {}),
    // A buyer's block list always wins: blocked agents' listings never enter
    // the candidate pool.
    ...(blockedSellerIds.size > 0
      ? { sellerId: { $nin: [...blockedSellerIds] } }
      : {}),
  };

  const candidatePool = await Property.find(activeFilter)
    .select(CANDIDATE_FIELDS)
    .sort({ approvedAt: -1, createdAt: -1 })
    .limit(MAX_CANDIDATE_POOL)
    .lean();

  const scored = [];
  for (const listing of candidatePool || []) {
    const listingId = idOf(listing._id);
    if (!listingId || excludedIds.has(listingId)) continue;
    if (String(listing.stage || '').toLowerCase() !== 'active') continue;

    let matchedSearch = null;
    for (const search of savedSearches) {
      if (search.weight <= 0) continue;
      let matches = false;
      try {
        matches = listingMatchesSavedSearch(listing, search.criteria);
      } catch {
        matches = false;
      }
      if (
        matches &&
        (!matchedSearch || search.weight > matchedSearch.weight)
      ) {
        matchedSearch = search;
      }
    }

    const similarity = profileSimilarity(profile, listing);
    const searchBoost = matchedSearch ? matchedSearch.weight : 0;
    const recencyBoost = listingRecencyBoost(listing, now);
    const score = similarity + searchBoost + recencyBoost;
    const reason = buildReason({ matchedSearch, sourceWeights });
    const explanation = buildExplanation({
      sourceCounts,
      matchedSearch,
      savedSearches,
    });

    const isVerifiedAgent = approvedSellerIds.has(String(listing.sellerId));
    scored.push({
      ...toSearchCard({ ...listing, isVerifiedAgent }),
      agentName: listing.agentName || null,
      score: Math.round(score * 10000) / 10000,
      reason,
      explanation,
    });
  }

  scored.sort((left, right) => {
    if (right.score !== left.score) return right.score - left.score;
    const leftTime = validDate(left.approvedAt || left.createdAt)?.getTime() || 0;
    const rightTime = validDate(right.approvedAt || right.createdAt)?.getTime() || 0;
    if (rightTime !== leftTime) return rightTime - leftTime;
    return String(left.id).localeCompare(String(right.id));
  });

  return scored.slice(0, MAX_RESULTS);
};

export default getRecommendations;
