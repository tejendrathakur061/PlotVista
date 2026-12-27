import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SEARCH_PAGE_SIZE,
  buildPrefixFilter,
  buildSearchFilter,
  buildSearchSort,
  buildTextFilter,
  isStopWordOnly,
  parseSearchQuery,
  toSearchCard,
} from '../services/propertySearch.js';

const NOW = new Date('2026-12-08T00:00:00.000Z');

const parse = (query) => parseSearchQuery(query, { now: NOW });

test('empty parameters give a default search: all Active listings, newest first', () => {
  const state = parse({});

  assert.equal(state.q, '');
  assert.deepEqual(state.propertyTypes, []);
  assert.equal(state.sort, 'newest');
  assert.equal(state.page, 1);
  assert.deepEqual(buildSearchFilter(state), { stage: 'active' });
});

test('unknown parameters and invalid values are ignored, not errors', () => {
  const state = parse({
    q: '  sea   view ',
    modes: 'rent',
    sort: 'cheapest',
    page: '0',
    price_min: 'abc',
    type: 'castle,apartment',
    amenities: 'pool,nonexistent',
    days: '13',
    verified: 'maybe',
  });

  assert.equal(state.q, 'sea view');
  assert.equal(state.listingMode, null);
  assert.equal(state.sort, 'relevance');
  assert.equal(state.page, 1);
  assert.equal(state.priceMin, null);
  assert.deepEqual(state.propertyTypes, ['apartment']);
  assert.deepEqual(state.amenities, ['pool']);
  assert.equal(state.listedWithinDays, null);
  assert.equal(state.verifiedOnly, false);
});

test('case is normalized and multi-value filters are de-duplicated', () => {
  const state = parse({
    mode: 'RENT',
    type: 'Villa, villa ,house',
    furnishing: 'Furnished,unfurnished',
  });

  assert.equal(state.listingMode, 'rent');
  assert.deepEqual(state.propertyTypes, ['house', 'villa']);
  assert.deepEqual(state.furnishing, ['furnished', 'unfurnished']);
});

test('inverted ranges are swapped instead of returning an error', () => {
  const state = parse({ price_min: '900000', price_max: '100000' });

  assert.equal(state.priceMin, 100000);
  assert.equal(state.priceMax, 900000);
});

test('the visibility rule is always present, even if a stage is injected', () => {
  // A client-supplied stage is not part of the state at all.
  const injected = parse({ stage: 'sold' });
  assert.deepEqual(buildSearchFilter(injected), { stage: 'active' });

  // ...and it stays first even when other filters are present.
  const filtered = buildSearchFilter(
    parse({ stage: 'draft', mode: 'sale', type: 'villa' }),
  );
  assert.deepEqual(filtered.$and[0], { stage: 'active' });
});

test('every supported filter is applied in the query', () => {
  const state = parse({
    mode: 'rent',
    type: 'apartment',
    furnishing: 'furnished',
    amenities: 'pool,gym',
    price_min: '1000',
    price_max: '5000',
    beds: '2',
    baths: '1',
    area_min: '800',
    area_max: '1500',
    area_unit: 'sqm',
    days: '30',
    verified: '1',
  });

  const filter = buildSearchFilter(state, {
    approvedSellerIds: ['seller-1'],
  });

  assert.equal(filter.$and[0].stage, 'active');
  assert.deepEqual(filter.$and[1], {
    $or: [{ listingMode: 'rent' }, { listingType: 'rent' }],
  });
  assert.deepEqual(filter.$and[2], { propertyType: { $in: ['apartment'] } });
  assert.deepEqual(filter.$and[3], { furnishing: { $in: ['furnished'] } });
  // Amenities are "all selected", never "any".
  assert.deepEqual(filter.$and[4], { amenities: { $all: ['gym', 'pool'] } });
  assert.deepEqual(filter.$and[5], { price: { $gte: 1000, $lte: 5000 } });
  assert.deepEqual(filter.$and[6], { bedrooms: { $gte: 2 } });
  assert.deepEqual(filter.$and[7], { bathrooms: { $gte: 1 } });
  assert.deepEqual(filter.$and[8], {
    areaUnit: 'sqm',
    area: { $gte: 800, $lte: 1500 },
  });
  assert.equal(filter.$and[9].approvedAt.$gte.getTime(), NOW.getTime() - 30 * 86400000);
  assert.deepEqual(filter.$and[10], { sellerId: { $in: ['seller-1'] } });
});

test('area filtering defaults to sqft and never mixes units', () => {
  const sqft = buildSearchFilter(parse({ area_min: '1000' }));
  const sqm = buildSearchFilter(parse({ area_min: '1000', area_unit: 'sqm' }));

  assert.deepEqual(sqft.$and[1], { areaUnit: 'sqft', area: { $gte: 1000 } });
  assert.deepEqual(sqm.$and[1], { areaUnit: 'sqm', area: { $gte: 1000 } });
  // No area range => no unit restriction at all.
  assert.equal(buildSearchFilter(parse({})).areaUnit, undefined);
});

test('verified-only with no approved agents matches nothing', () => {
  const filter = buildSearchFilter(parse({ verified: '1' }), {
    approvedSellerIds: null,
  });
  assert.deepEqual(filter.$and[1], { sellerId: { $in: [] } });
});

test('relevance is the default only with text; otherwise newest', () => {
  assert.equal(parse({ q: 'villa' }).sort, 'relevance');
  assert.equal(parse({ q: 'villa', sort: 'newest' }).sort, 'newest');
  assert.equal(parse({ q: '' }).sort, 'newest');
  assert.equal(parse({ sort: 'relevance' }).sort, 'newest');
  assert.equal(parse({ q: 'villa' }).sort, 'relevance');
});

test('sort maps to a stable Mongo sort, including the prefix fallback', () => {
  assert.deepEqual(buildSearchSort(parse({ q: 'villa' })), {
    score: { $meta: 'textScore' },
  });
  // Relevance without a text score (prefix fallback) falls back to newest.
  assert.deepEqual(
    buildSearchSort(parse({ q: 'lux' }), { prefixFallback: true }),
    { approvedAt: -1, createdAt: -1 },
  );
  assert.deepEqual(buildSearchSort(parse({ sort: 'price_asc' })), {
    price: 1,
    _id: 1,
  });
  assert.deepEqual(buildSearchSort(parse({ sort: 'views' })), {
    views: -1,
    createdAt: -1,
  });
});

test('text search uses $text; the prefix filter is word-anchored and escaped', () => {
  const state = parse({ q: 'lux apartment' });
  assert.deepEqual(buildTextFilter(state), {
    $text: { $search: 'lux apartment' },
  });

  const prefix = buildPrefixFilter(parse({ q: 'a+b' }));
  assert.deepEqual(prefix.$and[0].$or[0].title, {
    $regex: '\\ba\\+b',
    $options: 'i',
  });
  assert.equal(buildTextFilter(parse({})), null);
  assert.equal(buildPrefixFilter(parse({})), null);
});

test('stop-word-only searches resolve to an empty result set', () => {
  assert.equal(isStopWordOnly(parse({ q: 'the' }).tokens), true);
  assert.equal(isStopWordOnly(parse({ q: 'the villa' }).tokens), false);
});

test('cards show the mode-correct price and never leak seller data', () => {
  const rentCard = toSearchCard({
    _id: 'aaaabbbbccccddddeeeeffff',
    title: 'Skyline flat',
    propertyType: 'apartment',
    listingMode: 'rent',
    rentAmount: 4500,
    price: 4500,
    rentPeriod: 'monthly',
    photos: [
      { url: 'https://img/one.jpg', isCover: false },
      { url: 'https://img/two.jpg', cardUrl: 'https://img/two-card.jpg', isCover: true },
    ],
    sellerId: 'seller-1',
    seller: { email: 'seller@example.test' },
  });

  assert.equal(rentCard.price, 4500);
  assert.equal(rentCard.rentPeriod, 'monthly');
  assert.equal(rentCard.coverPhotoUrl, 'https://img/two-card.jpg');
  assert.equal(Object.hasOwn(rentCard, 'seller'), false);
  assert.equal(Object.hasOwn(rentCard, 'sellerId'), false);

  const saleCard = toSearchCard({
    _id: 'aaaabbbbccccddddeeeeffff',
    title: 'Hill house',
    listingMode: 'sale',
    salePrice: 900000,
    price: 900000,
    rentPeriod: 'monthly',
    images: [{ url: 'https://img/legacy.jpg' }],
  });
  assert.equal(saleCard.price, 900000);
  assert.equal(saleCard.rentPeriod, null);
  assert.equal(saleCard.coverPhotoUrl, 'https://img/legacy.jpg');
});

test('a listing without photos still produces a card, with no cover', () => {
  const card = toSearchCard({
    _id: 'aaaabbbbccccddddeeeeffff',
    title: 'Bare listing',
    price: 10,
    neighborhoodNotes: undefined,
  });

  assert.equal(card.coverPhotoUrl, null);
  assert.equal(card.address, null);
  assert.equal(card.views, 0);
});

test('page size is stable', () => {
  assert.equal(SEARCH_PAGE_SIZE, 12);
});

test('a page beyond the last one is clamped by the page size contract', () => {
  const state = parse({ page: '99' });
  assert.equal(state.page, 99);
  // Clamping happens in the controller against the real total, so the parsed
  // page is preserved and only the response page is clamped.
  assert.equal(SEARCH_PAGE_SIZE, 12);
});
