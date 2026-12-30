import Property, { PROPERTY_TYPES } from '../models/Property.js';
import { AMENITIES } from '../config/amenities.js';
import { isListingVerified } from './completeness.js';

/**
 * Stage 7 public search: the single place that turns URL query parameters into
 * a normalized search state and that state into a Mongo query.
 *
 * Deliberate decisions (see STAGE_7_NOTES.txt):
 * - Visibility: `stage: "active"` is added here, unconditionally, on every
 *   query. No caller can widen or override it.
 * - Amenities are matched with $all ("all selected amenities").
 * - Bedrooms/bathrooms are minimums ($gte).
 * - Price range and price sorting use the mirrored `price` field, which is the
 *   asking price: the sale price for sale listings, the rent amount for rent
 *   listings. The card shows the same field, so filter and display agree.
 * - Area is compared only against listings stored in the requested unit; values
 *   are never converted between sqft and sqm.
 * - Newest = approvedAt (when the listing became Active).
 * - Views = the `views` counter incremented by the public detail endpoint.
 */

export const SEARCH_PAGE_SIZE = 12;
export const SEARCH_SORTS = [
  'relevance',
  'price_asc',
  'price_desc',
  'newest',
  'views',
];
export const SEARCH_MODES = ['sale', 'rent'];
export const SEARCH_FURNISHING = ['furnished', 'semi-furnished', 'unfurnished'];
export const SEARCH_AREA_UNITS = ['sqft', 'sqm'];
export const SEARCH_AGE_DAYS = [7, 30, 90];
export const SEARCH_RADIUS_KM = [1, 2, 5, 10, 25, 50];
const EARTH_RADIUS_KM = 6378.1;

export const SEARCH_TEXT_FIELDS = [
  'title',
  'description',
  'address',
  'neighborhoodNotes',
];

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'for',
  'in',
  'is',
  'of',
  'on',
  'or',
  'the',
  'to',
  'with',
]);

const propertyTypeSet = new Set(PROPERTY_TYPES);
const amenitySet = new Set(AMENITIES);
const furnishingSet = new Set(SEARCH_FURNISHING);
const modeSet = new Set(SEARCH_MODES);
const unitSet = new Set(SEARCH_AREA_UNITS);
const ageDaySet = new Set(SEARCH_AGE_DAYS.map(String));
const sortSet = new Set(SEARCH_SORTS);

const readScalar = (value) =>
  Array.isArray(value) ? value[value.length - 1] : value;

const readList = (value, allowed) => {
  const raw = Array.isArray(value) ? value : [value];
  const seen = new Set();
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    for (const part of entry.split(',')) {
      const normalized = part.trim().toLowerCase();
      if (allowed.has(normalized)) seen.add(normalized);
    }
  }
  return [...seen].sort();
};

const readNumber = (value) => {
  const scalar = readScalar(value);
  if (typeof scalar !== 'string' && typeof scalar !== 'number') return null;
  if (typeof scalar === 'string' && scalar.trim() === '') return null;
  const number = Number(scalar);
  return Number.isFinite(number) && number >= 0 ? number : null;
};

/** Coordinates are signed, so the non-negative price reader cannot be used. */
const readCoordinate = (value, limit) => {
  const scalar = readScalar(value);
  if (typeof scalar !== 'string' && typeof scalar !== 'number') return null;
  if (typeof scalar === 'string' && scalar.trim() === '') return null;
  const number = Number(scalar);
  return Number.isFinite(number) && Math.abs(number) <= limit ? number : null;
};

const readLatitude = (value) => readCoordinate(value, 90);
const readLongitude = (value) => readCoordinate(value, 180);

/**
 * Map viewport (bbox). Only a complete, in-range box is used; a partial box is
 * ignored so a broken URL never narrows the search by accident. Inverted corners
 * are normalized the same way price ranges are.
 */
const readBounds = (source) => {
  const neLat = readLatitude(source.ne_lat);
  const neLng = readLongitude(source.ne_lng);
  const swLat = readLatitude(source.sw_lat);
  const swLng = readLongitude(source.sw_lng);

  if ([neLat, neLng, swLat, swLng].some((value) => value === null)) return null;

  return {
    neLat: Math.max(neLat, swLat),
    neLng: Math.max(neLng, swLng),
    swLat: Math.min(neLat, swLat),
    swLng: Math.min(neLng, swLng),
  };
};

/**
 * Radius search: a center point plus one of the offered distances. Both parts
 * are required, and the distance must be one the UI offers, so a hand-written
 * URL cannot run an unbounded or fractional circle.
 */
const readRadius = (source) => {
  const latitude = readLatitude(source.center_lat);
  const longitude = readLongitude(source.center_lng);
  const radiusKm = readNumber(source.radius_km);

  if (latitude === null || longitude === null) return null;
  if (radiusKm === null || !SEARCH_RADIUS_KM.includes(radiusKm)) return null;

  return { latitude, longitude, radiusKm };
};

const readBoolean = (value) => {
  const scalar = readScalar(value);
  if (scalar === true) return true;
  return ['1', 'true', 'yes', 'on'].includes(
    String(scalar ?? '').toLowerCase(),
  );
};

/** Words used for matching; quotes and minus signs are stripped because they
 * have special meaning to Mongo's $text parser and would otherwise let a URL
 * silently negate terms. */
export const tokenizeQuery = (value) => {
  const scalar = readScalar(value);
  if (typeof scalar !== 'string') return [];
  return scalar.replace(/["-]/g, ' ').trim().split(/\s+/).filter(Boolean);
};

export const isStopWordOnly = (tokens) =>
  tokens.length > 0 && tokens.every((token) => STOP_WORDS.has(token));

/**
 * Normalize arbitrary URL parameters. Unknown parameters are dropped, invalid
 * values are ignored, inverted ranges are swapped, and defaults are omitted
 * from the resolved state so both directions of URL <-> filters agree.
 */
export const parseSearchQuery = (query = {}, { now = new Date() } = {}) => {
  const source = query && typeof query === 'object' ? query : {};

  const q = Array.isArray(source.q) ? source.q.join(' ') : source.q;
  const searchText = typeof q === 'string' ? q.replace(/\s+/g, ' ').trim() : '';
  const tokens = tokenizeQuery(searchText);

  const modeValue = String(readScalar(source.mode ?? '') || '').toLowerCase();
  const listingMode = modeSet.has(modeValue) ? modeValue : null;

  let priceMin = readNumber(source.price_min);
  let priceMax = readNumber(source.price_max);
  if (priceMin !== null && priceMax !== null && priceMin > priceMax) {
    [priceMin, priceMax] = [priceMax, priceMin];
  }

  let areaMin = readNumber(source.area_min);
  let areaMax = readNumber(source.area_max);
  if (areaMin !== null && areaMax !== null && areaMin > areaMax) {
    [areaMin, areaMax] = [areaMax, areaMin];
  }

  const unitValue = String(
    readScalar(source.area_unit ?? '') || '',
  ).toLowerCase();
  const areaUnit = unitSet.has(unitValue) ? unitValue : null;

  const daysValue = String(readScalar(source.days ?? '') || '');
  const listedWithinDays = ageDaySet.has(daysValue) ? Number(daysValue) : null;

  const sortValue = String(readScalar(source.sort ?? '') || '').toLowerCase();
  let sort = sortSet.has(sortValue) ? sortValue : null;
  if (!sort) sort = searchText ? 'relevance' : 'newest';
  // Relevance only means something with search text; fall back to newest.
  if (sort === 'relevance' && !searchText) sort = 'newest';

  const pageValue = readScalar(source.page);
  const parsedPage = Number.parseInt(String(pageValue ?? ''), 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const agentValue = String(readScalar(source.agent ?? '') || '').trim();
  const agentId = /^[a-f0-9]{24}$/i.test(agentValue) ? agentValue : null;

  return {
    q: searchText,
    tokens,
    listingMode,
    propertyTypes: readList(source.type, propertyTypeSet),
    furnishing: readList(source.furnishing, furnishingSet),
    amenities: readList(source.amenities, amenitySet),
    priceMin,
    priceMax,
    bedroomsMin: readNumber(source.beds),
    bathroomsMin: readNumber(source.baths),
    areaMin,
    areaMax,
    areaUnit,
    listedWithinDays,
    verifiedOnly: readBoolean(source.verified),
    agentId,
    bounds: readBounds(source),
    radius: readRadius(source),
    sort,
    page,
    now,
  };
};

/**
 * Build the Mongo filter. The Active-only visibility rule is the first
 * condition and is never derived from client input.
 */
export const buildSearchFilter = (
  state,
  { approvedSellerIds = null, excludedSellerIds = null } = {},
) => {
  const conditions = [{ stage: 'active' }];

  if (state.listingMode) {
    conditions.push({
      $or: [
        { listingMode: state.listingMode },
        { listingType: state.listingMode },
      ],
    });
  }
  if (state.propertyTypes.length > 0) {
    conditions.push({ propertyType: { $in: state.propertyTypes } });
  }
  if (state.furnishing.length > 0) {
    conditions.push({ furnishing: { $in: state.furnishing } });
  }
  if (state.amenities.length > 0) {
    conditions.push({ amenities: { $all: state.amenities } });
  }
  if (state.priceMin !== null || state.priceMax !== null) {
    const price = {};
    if (state.priceMin !== null) price.$gte = state.priceMin;
    if (state.priceMax !== null) price.$lte = state.priceMax;
    conditions.push({ price });
  }
  if (state.bedroomsMin !== null) {
    conditions.push({ bedrooms: { $gte: state.bedroomsMin } });
  }
  if (state.bathroomsMin !== null) {
    conditions.push({ bathrooms: { $gte: state.bathroomsMin } });
  }
  if (state.areaMin !== null || state.areaMax !== null) {
    const area = {};
    if (state.areaMin !== null) area.$gte = state.areaMin;
    if (state.areaMax !== null) area.$lte = state.areaMax;
    conditions.push({
      areaUnit: state.areaUnit || 'sqft',
      area,
    });
  }
  if (state.listedWithinDays) {
    conditions.push({
      approvedAt: {
        $gte: new Date(
          state.now.getTime() - state.listedWithinDays * 24 * 60 * 60 * 1000,
        ),
      },
    });
  }
  if (state.verifiedOnly) {
    conditions.push({ sellerId: { $in: approvedSellerIds || [] } });
  }
  // One advisor's listings only, used by the Advisors page link.
  if (state.agentId) {
    conditions.push({ sellerId: state.agentId });
  }
  if (Array.isArray(excludedSellerIds) && excludedSellerIds.length > 0) {
    conditions.push({ sellerId: { $nin: excludedSellerIds } });
  }
  // Map viewport: the map drives the list, so the visible box narrows results.
  // Listings with no coordinates drop out of a box search.
  if (state.bounds) {
    conditions.push({
      latitude: { $gte: state.bounds.swLat, $lte: state.bounds.neLat },
      longitude: { $gte: state.bounds.swLng, $lte: state.bounds.neLng },
    });
  }
  // Radius search runs in the database against the 2dsphere index, not on the
  // client. It combines with every other condition above.
  if (state.radius) {
    conditions.push({
      geo: {
        $geoWithin: {
          $centerSphere: [
            [state.radius.longitude, state.radius.latitude],
            state.radius.radiusKm / EARTH_RADIUS_KM,
          ],
        },
      },
    });
  }

  return conditions.length === 1 ? conditions[0] : { $and: conditions };
};

/** Full-text clause: matches whole words, case-insensitively, with stemming. */
export const buildTextFilter = (state) =>
  state.tokens.length > 0
    ? { $text: { $search: state.tokens.join(' ') } }
    : null;

/**
 * Word-prefix clause, used only when the full-text pass finds nothing so
 * "lux" still finds "Luxury". Case-insensitive, anchored at a word boundary.
 */
export const buildPrefixFilter = (state) => {
  if (state.tokens.length === 0) return null;
  const escaped = state.tokens.map((token) =>
    token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  );
  return {
    $and: escaped.map((token) => ({
      $or: SEARCH_TEXT_FIELDS.map((field) => ({
        [field]: { $regex: `\\b${token}`, $options: 'i' },
      })),
    })),
  };
};

export const buildSearchSort = (state, { prefixFallback = false } = {}) => {
  switch (state.sort) {
    case 'price_asc':
      return { price: 1, _id: 1 };
    case 'price_desc':
      return { price: -1, _id: 1 };
    case 'views':
      return { views: -1, createdAt: -1 };
    case 'newest':
      return { approvedAt: -1, createdAt: -1 };
    case 'relevance':
    default:
      return prefixFallback
        ? { approvedAt: -1, createdAt: -1 }
        : { score: { $meta: 'textScore' } };
  }
};

export const SEARCH_CARD_FIELDS = {
  sellerId: 1,
  completenessScore: 1,
  profanityFlagged: 1,
  title: 1,
  propertyType: 1,
  listingMode: 1,
  listingType: 1,
  bedrooms: 1,
  bathrooms: 1,
  area: 1,
  areaUnit: 1,
  furnishing: 1,
  price: 1,
  salePrice: 1,
  rentAmount: 1,
  rentPeriod: 1,
  currency: 1,
  address: 1,
  location: 1,
  latitude: 1,
  longitude: 1,
  photos: 1,
  images: 1,
  views: 1,
  approvedAt: 1,
  createdAt: 1,
};

const coverPhotoUrl = (property) => {
  const photos = Array.isArray(property.photos) ? property.photos : [];
  const cover = photos.find((photo) => photo.isCover) || photos[0];
  const legacy = Array.isArray(property.images) ? property.images[0] : null;
  return (
    cover?.cardUrl || cover?.thumbnailUrl || cover?.url || legacy?.url || null
  );
};

/** Public card shape: no seller identity, no lifecycle internals. */
export const toSearchCard = (property) => {
  const listingMode =
    property.listingMode ||
    (property.listingType === 'rent' ? 'rent' : property.listingType) ||
    null;
  const price =
    listingMode === 'rent'
      ? (property.rentAmount ?? property.price)
      : (property.salePrice ?? property.price);

  return {
    id: String(property._id),
    title: property.title,
    propertyType: property.propertyType,
    listingMode,
    price: Number.isFinite(price) ? price : null,
    rentPeriod: listingMode === 'rent' ? property.rentPeriod || null : null,
    currency: property.currency || 'USD',
    bedrooms: property.bedrooms ?? null,
    bathrooms: property.bathrooms ?? null,
    area: property.area ?? null,
    areaUnit: property.areaUnit || 'sqft',
    furnishing: property.furnishing || null,
    address: property.address || property.location || null,
    latitude: Number.isFinite(property.latitude) ? property.latitude : null,
    longitude: Number.isFinite(property.longitude) ? property.longitude : null,
    coverPhotoUrl: coverPhotoUrl(property),
    agentId: property.sellerId ? String(property.sellerId) : null,
    isVerifiedAgent: Boolean(property.isVerifiedAgent),
    isVerifiedListing: isListingVerified(property),
    views: Number.isFinite(property.views) ? property.views : 0,
    approvedAt: property.approvedAt || null,
    createdAt: property.createdAt || null,
  };
};

export const emptySearchPage = (state) => ({
  results: [],
  total: 0,
  page: 1,
  pageSize: SEARCH_PAGE_SIZE,
  totalPages: 0,
  sort: state.sort,
});
