import { AMENITIES } from '../config/amenities.js';
import { PROPERTY_TYPES } from '../models/Property.js';
import {
  SEARCH_AREA_UNITS,
  SEARCH_FURNISHING,
  SEARCH_MODES,
  SEARCH_RADIUS_KM,
  SEARCH_AGE_DAYS,
  SEARCH_SORTS,
} from './propertySearch.js';

/**
 * Stage 4: validate and normalize saved-search criteria.
 *
 * Canonical shape: { q, filters, sort }
 * - q is always present (empty string when there is no text).
 * - filters uses the same query-parameter names as GET /api/listings/search
 *   and contains only non-default values, in a fixed key order.
 * - sort is the resolved sort, so an omitted sort and an explicit default
 *   sort give the same saved search.
 *
 * The normalized criteria produce the same results as the Stage 7 URL.
 */

const SORT_VALUES = new Set(SEARCH_SORTS);
const MODE_VALUES = new Set(SEARCH_MODES);
const FURNISHING_VALUES = new Set(SEARCH_FURNISHING);
const UNIT_VALUES = new Set(SEARCH_AREA_UNITS);
const RADIUS_VALUES = new Set(SEARCH_RADIUS_KM);
const AGE_VALUES = new Set(SEARCH_AGE_DAYS.map(String));
const PROPERTY_TYPE_VALUES = new Set(PROPERTY_TYPES);
const AMENITY_VALUES = new Set(AMENITIES);

export const FILTER_KEYS = Object.freeze([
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
]);

const FILTER_KEY_SET = new Set(FILTER_KEYS);
const CRITERIA_KEYS = new Set(['q', 'filters', 'sort']);
const BOUND_KEYS = ['sw_lat', 'sw_lng', 'ne_lat', 'ne_lng'];
const RADIUS_KEYS = ['center_lat', 'center_lng', 'radius_km'];

const isPlainObject = (value) =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.getPrototypeOf(value) === Object.prototype;

const fail = (message) => ({ ok: false, message });

const isProvided = (value) => value !== undefined && value !== null;

const readNumber = (value, label) => {
  if (typeof value === 'number') {
    if (Number.isFinite(value) && value >= 0) return { ok: true, value };
    return fail(`${label} must be a non-negative number.`);
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const number = Number(value);
    if (Number.isFinite(number) && number >= 0) return { ok: true, value: number };
  }
  return fail(`${label} must be a non-negative number.`);
};

const readCoordinate = (value, limit, label) => {
  // Coordinates may be negative, so read a signed number directly.
  if (
    typeof value === 'boolean' ||
    value === '' ||
    value === null ||
    value === undefined ||
    (typeof value !== 'number' && typeof value !== 'string')
  ) {
    return fail(`${label} must be between -${limit} and ${limit}.`);
  }
  const raw = typeof value === 'number' ? value : Number(value.trim());
  if (!Number.isFinite(raw) || Math.abs(raw) > limit) {
    return fail(`${label} must be between -${limit} and ${limit}.`);
  }
  return { ok: true, value: Number(raw.toFixed(5)) };
};

const readList = (value, allowed, label) => {
  const raw = Array.isArray(value) ? value : [value];
  const values = [];
  for (const entry of raw) {
    if (typeof entry !== 'string' && typeof entry !== 'number') {
      return fail(`${label} contains an invalid value.`);
    }
    for (const part of String(entry).split(',')) {
      const normalized = part.trim().toLowerCase();
      if (!normalized) continue;
      if (!allowed.has(normalized)) {
        return fail(`${label} contains an invalid value: ${part.trim()}.`);
      }
      values.push(normalized);
    }
  }
  return { ok: true, value: [...new Set(values)].sort() };
};

const readBoolean = (value, label) => {
  if (typeof value === 'boolean') return { ok: true, value };
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['1', 'true', 'yes', 'on'].includes(normalized)) {
      return { ok: true, value: true };
    }
    if (['0', 'false', 'no', 'off'].includes(normalized)) {
      return { ok: true, value: false };
    }
  }
  return fail(`${label} must be true or false.`);
};

const defaultSortFor = (q) => (q ? 'relevance' : 'newest');

/**
 * Validate one filter object and return the canonical filters, with only
 * non-default values in fixed order.
 */
const normalizeFilters = (input) => {
  if (!isPlainObject(input)) {
    return fail('criteria.filters must be an object.');
  }

  for (const key of Object.keys(input)) {
    if (!FILTER_KEY_SET.has(key)) {
      return fail(`Unknown search filter: ${key}.`);
    }
  }

  const out = {};

  if (isProvided(input.mode) && input.mode !== '') {
    const mode = String(input.mode).trim().toLowerCase();
    if (!MODE_VALUES.has(mode)) return fail('mode must be sale or rent.');
    out.mode = mode;
  }

  if (isProvided(input.type) && input.type !== '') {
    const result = readList(input.type, PROPERTY_TYPE_VALUES, 'type');
    if (!result.ok) return result;
    if (result.value.length > 0) out.type = result.value.join(',');
  }

  if (isProvided(input.furnishing) && input.furnishing !== '') {
    const result = readList(input.furnishing, FURNISHING_VALUES, 'furnishing');
    if (!result.ok) return result;
    if (result.value.length > 0) out.furnishing = result.value.join(',');
  }

  if (isProvided(input.amenities) && input.amenities !== '') {
    const result = readList(input.amenities, AMENITY_VALUES, 'amenities');
    if (!result.ok) return result;
    if (result.value.length > 0) out.amenities = result.value.join(',');
  }

  let priceMin = null;
  let priceMax = null;
  if (isProvided(input.price_min) && input.price_min !== '') {
    const result = readNumber(input.price_min, 'price_min');
    if (!result.ok) return result;
    priceMin = result.value;
  }
  if (isProvided(input.price_max) && input.price_max !== '') {
    const result = readNumber(input.price_max, 'price_max');
    if (!result.ok) return result;
    priceMax = result.value;
  }
  if (priceMin !== null && priceMax !== null && priceMin > priceMax) {
    [priceMin, priceMax] = [priceMax, priceMin];
  }
  if (priceMin !== null) out.price_min = String(priceMin);
  if (priceMax !== null) out.price_max = String(priceMax);

  if (isProvided(input.beds) && input.beds !== '') {
    const result = readNumber(input.beds, 'beds');
    if (!result.ok) return result;
    out.beds = String(result.value);
  }

  if (isProvided(input.baths) && input.baths !== '') {
    const result = readNumber(input.baths, 'baths');
    if (!result.ok) return result;
    out.baths = String(result.value);
  }

  let areaMin = null;
  let areaMax = null;
  if (isProvided(input.area_min) && input.area_min !== '') {
    const result = readNumber(input.area_min, 'area_min');
    if (!result.ok) return result;
    areaMin = result.value;
  }
  if (isProvided(input.area_max) && input.area_max !== '') {
    const result = readNumber(input.area_max, 'area_max');
    if (!result.ok) return result;
    areaMax = result.value;
  }
  if (areaMin !== null && areaMax !== null && areaMin > areaMax) {
    [areaMin, areaMax] = [areaMax, areaMin];
  }

  let areaUnit = null;
  if (isProvided(input.area_unit) && input.area_unit !== '') {
    const unit = String(input.area_unit).trim().toLowerCase();
    if (!UNIT_VALUES.has(unit)) return fail('area_unit must be sqft or sqm.');
    areaUnit = unit;
  }
  if (areaMin !== null) out.area_min = String(areaMin);
  if (areaMax !== null) out.area_max = String(areaMax);
  // sqft is the search default, so only a non-default sqm is stored.
  if ((areaMin !== null || areaMax !== null) && areaUnit === 'sqm') {
    out.area_unit = 'sqm';
  }

  if (isProvided(input.days) && input.days !== '') {
    const days = String(input.days).trim();
    if (!AGE_VALUES.has(days)) {
      return fail('days must be 7, 30, or 90.');
    }
    out.days = days;
  }

  if (isProvided(input.verified) && input.verified !== '') {
    const result = readBoolean(input.verified, 'verified');
    if (!result.ok) return result;
    if (result.value) out.verified = '1';
  }

  if (isProvided(input.agent) && input.agent !== '') {
    const agent = String(input.agent).trim();
    if (!/^[a-f0-9]{24}$/i.test(agent)) {
      return fail('agent must be a valid agent ID.');
    }
    out.agent = agent;
  }

  const hasBounds = BOUND_KEYS.some(
    (key) => isProvided(input[key]) && input[key] !== '',
  );
  if (hasBounds) {
    if (BOUND_KEYS.some((key) => !isProvided(input[key]) || input[key] === '')) {
      return fail('A map box needs sw_lat, sw_lng, ne_lat, and ne_lng.');
    }
    const latitudeKeys = ['sw_lat', 'ne_lat'];
    const longitudeKeys = ['sw_lng', 'ne_lng'];
    for (const key of latitudeKeys) {
      const result = readCoordinate(input[key], 90, key);
      if (!result.ok) return result;
      out[key] = String(result.value);
    }
    for (const key of longitudeKeys) {
      const result = readCoordinate(input[key], 180, key);
      if (!result.ok) return result;
      out[key] = String(result.value);
    }
    const swLat = Number(out.sw_lat);
    const neLat = Number(out.ne_lat);
    const swLng = Number(out.sw_lng);
    const neLng = Number(out.ne_lng);
    out.sw_lat = String(Math.min(swLat, neLat));
    out.ne_lat = String(Math.max(swLat, neLat));
    out.sw_lng = String(Math.min(swLng, neLng));
    out.ne_lng = String(Math.max(swLng, neLng));
  }

  const hasRadius = RADIUS_KEYS.some(
    (key) => isProvided(input[key]) && input[key] !== '',
  );
  if (hasRadius) {
    if (RADIUS_KEYS.some((key) => !isProvided(input[key]) || input[key] === '')) {
      return fail('A radius search needs center_lat, center_lng, and radius_km.');
    }
    const lat = readCoordinate(input.center_lat, 90, 'center_lat');
    if (!lat.ok) return lat;
    const lng = readCoordinate(input.center_lng, 180, 'center_lng');
    if (!lng.ok) return lng;
    const radius = readNumber(input.radius_km, 'radius_km');
    if (!radius.ok) return radius;
    if (!RADIUS_VALUES.has(radius.value)) {
      return fail('radius_km is not an offered distance.');
    }
    out.center_lat = String(lat.value);
    out.center_lng = String(lng.value);
    out.radius_km = String(radius.value);
  }

  // Rebuild in FILTER_KEYS order so the stored object has a stable key order.
  const ordered = {};
  for (const key of FILTER_KEYS) {
    if (Object.hasOwn(out, key)) ordered[key] = out[key];
  }
  return { ok: true, value: ordered };
};

/**
 * Validate and normalize raw criteria from the request body.
 * Returns { ok: true, criteria } or { ok: false, message }.
 */
export const normalizeSavedSearchCriteria = (input) => {
  if (!isPlainObject(input)) {
    return fail('criteria must be an object.');
  }

  for (const key of Object.keys(input)) {
    if (!CRITERIA_KEYS.has(key)) {
      return fail(`Unknown criteria field: ${key}.`);
    }
  }

  let q = '';
  if (input.q !== undefined && input.q !== null) {
    if (typeof input.q !== 'string') return fail('criteria.q must be a string.');
    q = input.q.replace(/\s+/g, ' ').trim();
  }

  const filtersResult = normalizeFilters(
    input.filters === undefined ? {} : input.filters,
  );
  if (!filtersResult.ok) return filtersResult;

  const defaultSort = defaultSortFor(q);
  let sort = defaultSort;
  if (isProvided(input.sort) && input.sort !== '') {
    if (typeof input.sort !== 'string') {
      return fail('criteria.sort must be a string.');
    }
    const candidate = input.sort.trim().toLowerCase();
    if (!SORT_VALUES.has(candidate)) {
      return fail(`Unknown sort value: ${input.sort}.`);
    }
    sort = candidate;
  }
  if (sort === 'relevance' && !q) sort = 'newest';

  return {
    ok: true,
    criteria: { q, filters: filtersResult.value, sort },
  };
};

/**
 * Stable string used to compare two normalized criteria objects.
 * Keys are sorted recursively so field order never changes the result.
 */
export const canonicalCriteriaKey = (criteria) => {
  const stable = (value) => {
    if (Array.isArray(value)) return value.map(stable);
    if (value && typeof value === 'object') {
      const result = {};
      for (const key of Object.keys(value).sort()) {
        result[key] = stable(value[key]);
      }
      return result;
    }
    return value;
  };
  return JSON.stringify(stable(criteria));
};

/**
 * Turn stored criteria back into the query parameters accepted by the
 * Stage 7 search endpoint. Defaults are omitted just like the search URL.
 */
export const criteriaToSearchQuery = (criteria = {}) => {
  const source =
    criteria && typeof criteria === 'object' && !Array.isArray(criteria)
      ? criteria
      : {};
  const query = {};
  const q = typeof source.q === 'string' ? source.q.trim() : '';
  if (q) query.q = q;

  const filters = isPlainObject(source.filters) ? source.filters : {};
  for (const key of FILTER_KEYS) {
    if (Object.hasOwn(filters, key)) query[key] = filters[key];
  }

  const sort = source.sort;
  if (sort && sort !== defaultSortFor(q)) query.sort = sort;
  return query;
};

/** Stable query string for links back to the search page. */
export const criteriaToSearchQueryString = (criteria = {}) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(criteriaToSearchQuery(criteria))) {
    params.set(key, String(value));
  }
  return params.toString();
};
