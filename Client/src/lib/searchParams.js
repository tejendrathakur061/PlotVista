/**
 * Stage 7 search URL helpers — the single source of truth for the browser.
 *
 * Every filter and the sort/page live in the URL. Parsing normalizes (drops
 * unknown/invalid values, swaps inverted ranges) and serializing always emits
 * the same stable order with defaults omitted, so the same search always
 * produces the same URL.
 */

export const PAGE_SIZE = 12;

export const PROPERTY_TYPE_OPTIONS = [
  'apartment',
  'villa',
  'house',
  'penthouse',
  'plot',
  'commercial',
];

export const FURNISHING_OPTIONS = ['furnished', 'semi-furnished', 'unfurnished'];

export const AMENITY_OPTIONS = [
  'pool',
  'gym',
  'parking',
  'security',
  'elevator',
  'balcony',
  'garden',
  'power-backup',
  'water-supply',
  'cctv',
];

export const MODE_OPTIONS = [
  { value: '', label: 'All' },
  { value: 'sale', label: 'Buy' },
  { value: 'rent', label: 'Rent' },
];

export const SORT_OPTIONS = [
  { value: 'relevance', label: 'Relevance' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'newest', label: 'Newest' },
  { value: 'views', label: 'Most viewed' },
];

export const AGE_OPTIONS = [
  { value: '', label: 'Any time' },
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
];

export const AREA_UNIT_OPTIONS = [
  { value: 'sqft', label: 'sq ft' },
  { value: 'sqm', label: 'sq m' },
];

const SORT_VALUES = SORT_OPTIONS.map((option) => option.value);
const UNIT_VALUES = AREA_UNIT_OPTIONS.map((option) => option.value);
const propertyTypeSet = new Set(PROPERTY_TYPE_OPTIONS);
const furnishingSet = new Set(FURNISHING_OPTIONS);
const amenitySet = new Set(AMENITY_OPTIONS);

const readList = (value, allowed) => {
  if (!value) return [];
  const seen = new Set();
  for (const part of String(value).split(',')) {
    const normalized = part.trim().toLowerCase();
    if (allowed.has(normalized)) seen.add(normalized);
  }
  return [...seen].sort();
};

const readNumber = (value) => {
  if (value === null || value === undefined || String(value).trim() === '') {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
};

export const EMPTY_SEARCH_STATE = {
  q: '',
  mode: '',
  propertyTypes: [],
  furnishing: [],
  amenities: [],
  priceMin: null,
  priceMax: null,
  bedroomsMin: null,
  bathroomsMin: null,
  areaMin: null,
  areaMax: null,
  areaUnit: '',
  days: '',
  verifiedOnly: false,
  sort: '',
  page: 1,
};

export const defaultSortFor = (q) => (q ? 'relevance' : 'newest');

/** Parse a URLSearchParams-like object into a normalized search state. */
export const parseSearchParams = (searchParams) => {
  const get = (key) => {
    if (typeof searchParams?.get === 'function') return searchParams.get(key);
    return searchParams?.[key] ?? null;
  };

  const q = String(get('q') || '')
    .replace(/\s+/g, ' ')
    .trim();

  const mode = ['sale', 'rent'].includes(get('mode')) ? get('mode') : '';

  let priceMin = readNumber(get('price_min'));
  let priceMax = readNumber(get('price_max'));
  if (priceMin !== null && priceMax !== null && priceMin > priceMax) {
    [priceMin, priceMax] = [priceMax, priceMin];
  }

  let areaMin = readNumber(get('area_min'));
  let areaMax = readNumber(get('area_max'));
  if (areaMin !== null && areaMax !== null && areaMin > areaMax) {
    [areaMin, areaMax] = [areaMax, areaMin];
  }

  const areaUnitValue = get('area_unit');
  const areaUnit = UNIT_VALUES.includes(areaUnitValue) ? areaUnitValue : '';

  const daysValue = get('days');
  const days = ['7', '30', '90'].includes(daysValue) ? daysValue : '';

  const sortValue = get('sort');
  let sort = SORT_VALUES.includes(sortValue) ? sortValue : defaultSortFor(q);
  if (sort === 'relevance' && !q) sort = 'newest';

  const pageValue = Number.parseInt(get('page') || '1', 10);
  const page = Number.isFinite(pageValue) && pageValue > 0 ? pageValue : 1;

  return {
    q,
    mode,
    propertyTypes: readList(get('type'), propertyTypeSet),
    furnishing: readList(get('furnishing'), furnishingSet),
    amenities: readList(get('amenities'), amenitySet),
    priceMin,
    priceMax,
    bedroomsMin: readNumber(get('beds')),
    bathroomsMin: readNumber(get('baths')),
    areaMin,
    areaMax,
    areaUnit,
    days,
    verifiedOnly: ['1', 'true'].includes(get('verified')),
    sort,
    page,
  };
};

/** Serialize a state to a stable, default-free query string. */
export const serializeSearchState = (state) => {
  const params = new URLSearchParams();
  const q = String(state.q || '').trim();
  if (q) params.set('q', q);
  if (state.mode) params.set('mode', state.mode);
  if (state.propertyTypes?.length) {
    params.set('type', [...state.propertyTypes].sort().join(','));
  }
  if (state.furnishing?.length) {
    params.set('furnishing', [...state.furnishing].sort().join(','));
  }
  if (state.amenities?.length) {
    params.set('amenities', [...state.amenities].sort().join(','));
  }
  if (Number.isFinite(state.priceMin)) {
    params.set('price_min', String(state.priceMin));
  }
  if (Number.isFinite(state.priceMax)) {
    params.set('price_max', String(state.priceMax));
  }
  if (Number.isFinite(state.bedroomsMin)) {
    params.set('beds', String(state.bedroomsMin));
  }
  if (Number.isFinite(state.bathroomsMin)) {
    params.set('baths', String(state.bathroomsMin));
  }
  // The unit only applies alongside an area range; omit it otherwise so the
  // URL stays canonical.
  const hasAreaRange =
    Number.isFinite(state.areaMin) || Number.isFinite(state.areaMax);
  if (hasAreaRange) {
    if (Number.isFinite(state.areaMin)) {
      params.set('area_min', String(state.areaMin));
    }
    if (Number.isFinite(state.areaMax)) {
      params.set('area_max', String(state.areaMax));
    }
    if (state.areaUnit) params.set('area_unit', state.areaUnit);
  }
  if (state.days) params.set('days', state.days);
  if (state.verifiedOnly) params.set('verified', '1');
  if (state.sort && state.sort !== defaultSortFor(q)) {
    params.set('sort', state.sort);
  }
  if (Number.isFinite(state.page) && state.page > 1) {
    params.set('page', String(state.page));
  }
  return params.toString();
};

/** Toggle one value in a multi-select filter. */
export const toggleValue = (values, value) =>
  values.includes(value)
    ? values.filter((entry) => entry !== value)
    : [...values, value].sort();

/** Human label for a slug such as "semi-furnished" or "power-backup". */
export const prettify = (value) =>
  String(value || '')
    .replaceAll('-', ' ')
    .replace(/^\w/, (character) => character.toUpperCase());

/** How many filter facets are applied (search text is counted separately). */
export const countActiveFilters = (state) => {
  let count = 0;
  if (state.mode) count += 1;
  count += state.propertyTypes.length;
  count += state.furnishing.length;
  count += state.amenities.length;
  if (Number.isFinite(state.priceMin) || Number.isFinite(state.priceMax)) {
    count += 1;
  }
  if (Number.isFinite(state.bedroomsMin)) count += 1;
  if (Number.isFinite(state.bathroomsMin)) count += 1;
  if (Number.isFinite(state.areaMin) || Number.isFinite(state.areaMax)) {
    count += 1;
  }
  if (state.days) count += 1;
  if (state.verifiedOnly) count += 1;
  return count;
};

/** The active filters, used for the empty state and for "clear all". */
export const describeActiveFilters = (state) => {
  const labels = [];
  if (state.q) labels.push(`“${state.q}”`);
  if (state.mode) labels.push(state.mode === 'rent' ? 'For rent' : 'For sale');
  if (state.propertyTypes.length) {
    labels.push(state.propertyTypes.map(prettify).join(', '));
  }
  if (state.furnishing.length) {
    labels.push(state.furnishing.map(prettify).join(', '));
  }
  if (state.amenities.length) {
    labels.push(state.amenities.map(prettify).join(', '));
  }
  if (Number.isFinite(state.priceMin) || Number.isFinite(state.priceMax)) {
    labels.push('Price range');
  }
  if (Number.isFinite(state.bedroomsMin)) labels.push(`${state.bedroomsMin}+ beds`);
  if (Number.isFinite(state.bathroomsMin)) {
    labels.push(`${state.bathroomsMin}+ baths`);
  }
  if (Number.isFinite(state.areaMin) || Number.isFinite(state.areaMax)) {
    labels.push('Area');
  }
  if (state.days) labels.push(`Listed in ${state.days} days`);
  if (state.verifiedOnly) labels.push('Verified agents only');
  return labels;
};
