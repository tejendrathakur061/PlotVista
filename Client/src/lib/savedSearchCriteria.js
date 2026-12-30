import {
  AGE_OPTIONS,
  AMENITY_OPTIONS,
  FURNISHING_OPTIONS,
  PROPERTY_TYPE_OPTIONS,
  SORT_OPTIONS,
  countActiveFilters,
  defaultSortFor,
  parseSearchParams,
  prettify,
  serializeSearchState,
} from './searchParams.js';

/**
 * Stage 4: turn the current search state into the criteria shape accepted by
 * POST /api/saved-searches.
 *
 * It reuses the Stage 7 serializeSearchState output, so defaults and empty
 * values are omitted in exactly the same way as the search URL. Only query
 * parameters that affect results are kept; page and map camera parameters are
 * not part of saved-search criteria.
 */

export const DEFAULT_MAX_SAVED_SEARCHES = 20;

export const SAVED_SEARCH_FILTER_KEYS = [
  'mode',
  'type',
  'furnishing',
  'amenities',
  'price_min',
  'price_max',
  'beds',
  'baths',
  'area_min',
  'area_max',
  'area_unit',
  'days',
  'verified',
  'agent',
  'sw_lat',
  'sw_lng',
  'ne_lat',
  'ne_lng',
  'center_lat',
  'center_lng',
  'radius_km',
];

export const searchStateToCriteria = (state) => {
  const serialized = serializeSearchState(state);
  const params = new URLSearchParams(serialized);
  const q = String(params.get('q') || '').trim();
  const filters = {};

  for (const key of SAVED_SEARCH_FILTER_KEYS) {
    if (!params.has(key)) continue;
    const value = params.get(key);
    // sqft is the search default; the server stores only a non-default unit.
    if (key === 'area_unit' && value === 'sqft') continue;
    filters[key] = value;
  }

  const sort = params.get('sort') || defaultSortFor(q);
  return { q, filters, sort };
};

const stableValue = (value) => {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    const result = {};
    for (const key of Object.keys(value).sort()) {
      result[key] = stableValue(value[key]);
    }
    return result;
  }
  return value;
};

/** Stable string for comparing two normalized criteria objects. */
export const canonicalCriteriaKey = (criteria) =>
  JSON.stringify(stableValue(criteria || {}));

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const pluralType = (type) => {
  const word = String(type || '').replaceAll('-', ' ');
  if (!word) return '';
  if (word.endsWith('s')) return word;
  if (word.endsWith('y')) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
};

/**
 * Turn stored criteria back into the canonical Stage 7 search URL. This is the
 * reverse of searchStateToCriteria: parse the stored query parameters with the
 * shared parser, then serialize them again so defaults stay omitted.
 */
export const criteriaToSearchUrl = (criteria = {}) => {
  const params = new URLSearchParams();
  const q = typeof criteria?.q === 'string' ? criteria.q.trim() : '';
  if (q) params.set('q', q);

  const filters =
    criteria?.filters && typeof criteria.filters === 'object'
      ? criteria.filters
      : {};
  for (const key of SAVED_SEARCH_FILTER_KEYS) {
    const value = filters[key];
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  if (criteria?.sort) params.set('sort', String(criteria.sort));

  const query = serializeSearchState(parseSearchParams(params));
  return query ? `/search?${query}` : '/search';
};

const listValues = (value) =>
  String(value || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

// Saved searches can outlive a filter option. Only show labels that still
// exist in Stage 7, so a deleted amenity/type disappears from the summary.
const knownListValues = (value, allowed) => {
  const allowedSet = new Set(allowed);
  return listValues(value)
    .map((part) => part.toLowerCase())
    .filter((part) => allowedSet.has(part))
    .map(prettify);
};

const finiteNumber = (value) => {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
};

const formatCount = (value) => value.toLocaleString('en-US');

/**
 * Human-readable labels for a saved search's criteria, reusing the Stage 7
 * filter wording. Missing or malformed filters simply produce fewer labels.
 */
export const describeSavedSearchCriteria = (criteria = {}) => {
  const labels = [];
  const q = typeof criteria?.q === 'string' ? criteria.q.trim() : '';
  if (q) labels.push(`“${q}”`);

  const filters =
    criteria?.filters && typeof criteria.filters === 'object'
      ? criteria.filters
      : {};

  if (filters.mode === 'sale') labels.push('For sale');
  if (filters.mode === 'rent') labels.push('For rent');

  const types = knownListValues(filters.type, PROPERTY_TYPE_OPTIONS);
  if (types.length) labels.push(types.join(', '));

  const beds = finiteNumber(filters.beds);
  if (beds !== null) labels.push(`${formatCount(beds)}+ beds`);

  const baths = finiteNumber(filters.baths);
  if (baths !== null) labels.push(`${formatCount(baths)}+ baths`);

  const priceMin = finiteNumber(filters.price_min);
  const priceMax = finiteNumber(filters.price_max);
  if (priceMin !== null && priceMax !== null) {
    labels.push(`${currency.format(priceMin)}–${currency.format(priceMax)}`);
  } else if (priceMax !== null) {
    labels.push(`Under ${currency.format(priceMax)}`);
  } else if (priceMin !== null) {
    labels.push(`From ${currency.format(priceMin)}`);
  }

  const areaMin = finiteNumber(filters.area_min);
  const areaMax = finiteNumber(filters.area_max);
  if (areaMin !== null || areaMax !== null) {
    const unit = filters.area_unit === 'sqm' ? 'sq m' : 'sq ft';
    if (areaMin !== null && areaMax !== null) {
      labels.push(
        `${formatCount(areaMin)}–${formatCount(areaMax)} ${unit}`,
      );
    } else if (areaMax !== null) {
      labels.push(`Up to ${formatCount(areaMax)} ${unit}`);
    } else {
      labels.push(`From ${formatCount(areaMin)} ${unit}`);
    }
  }

  const furnishing = knownListValues(filters.furnishing, FURNISHING_OPTIONS);
  if (furnishing.length) labels.push(furnishing.join(', '));

  const amenities = knownListValues(filters.amenities, AMENITY_OPTIONS);
  if (amenities.length) labels.push(amenities.join(', '));

  if (filters.days) {
    const age = AGE_OPTIONS.find(
      (option) => option.value === String(filters.days),
    );
    if (age) labels.push(age.label);
  }

  if (filters.verified === '1' || filters.verified === 'true') {
    labels.push('Verified agents only');
  }

  if (filters.agent) labels.push('Selected advisor');

  if (
    ['sw_lat', 'sw_lng', 'ne_lat', 'ne_lng'].some(
      (key) =>
        filters[key] !== undefined &&
        filters[key] !== null &&
        filters[key] !== '',
    )
  ) {
    labels.push('Map area');
  }

  const radiusKm = finiteNumber(filters.radius_km);
  if (radiusKm !== null) labels.push(`Within ${formatCount(radiusKm)} km`);

  const sort = criteria?.sort ? String(criteria.sort) : '';
  if (sort && sort !== defaultSortFor(q)) {
    const sortOption = SORT_OPTIONS.find((option) => option.value === sort);
    if (sortOption) labels.push(`Sort: ${sortOption.label}`);
  }

  if (labels.length === 0) labels.push('All listings');
  return labels;
};

/** True when the criteria has no text and no active, still-valid filters. */
export const isBroadSavedSearch = (criteria = {}) => {
  const url = criteriaToSearchUrl(criteria);
  const query = url.includes('?') ? url.slice(url.indexOf('?') + 1) : '';
  const state = parseSearchParams(new URLSearchParams(query));
  return !state.q && countActiveFilters(state) === 0;
};

/** Suggested modal name based on the active filters. */
export const suggestSavedSearchName = (state) => {
  const parts = [];

  if (state.q) parts.push(state.q);
  if (Number.isFinite(state.bedroomsMin)) {
    parts.push(`${state.bedroomsMin}+ bed`);
  }
  if (state.propertyTypes?.length) {
    parts.push(state.propertyTypes.map(pluralType).join(', '));
  }
  if (state.mode) parts.push(state.mode === 'rent' ? 'for rent' : 'for sale');

  if (Number.isFinite(state.priceMin) && Number.isFinite(state.priceMax)) {
    parts.push(
      `${currency.format(state.priceMin)}–${currency.format(state.priceMax)}`,
    );
  } else if (Number.isFinite(state.priceMax)) {
    parts.push(`under ${currency.format(state.priceMax)}`);
  } else if (Number.isFinite(state.priceMin)) {
    parts.push(`over ${currency.format(state.priceMin)}`);
  }

  if (state.verifiedOnly) parts.push('verified agents');
  if (state.furnishing?.length === 1) parts.push(state.furnishing[0]);

  let name = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (!name) name = 'All listings';
  name = name.charAt(0).toUpperCase() + name.slice(1);
  return name.length > 80 ? name.slice(0, 80).trim() : name;
};
