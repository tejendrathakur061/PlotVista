import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchAddresses } from '../services/addressGeocoding.js';

test('geocoding normalizes Nominatim results and caches repeated queries', async () => {
  const originalFetch = globalThis.fetch;
  const query = `plotvista geocoding test ${Date.now()}`;
  let fetchCount = 0;

  globalThis.fetch = async (url, options) => {
    fetchCount += 1;
    assert.equal(new URL(url).searchParams.get('q'), query);
    assert.match(options.headers['User-Agent'], /^PlotVista\/1\.0/);
    return {
      ok: true,
      json: async () => [
        {
          place_id: 123,
          display_name: 'Jaipur, Rajasthan, India',
          lat: '26.9124',
          lon: '75.7873',
        },
      ],
    };
  };

  try {
    const firstResults = await searchAddresses(query);
    const cachedResults = await searchAddresses(`  ${query}  `);

    assert.deepEqual(firstResults, [
      {
        placeId: '123',
        address: 'Jaipur, Rajasthan, India',
        latitude: 26.9124,
        longitude: 75.7873,
      },
    ]);
    assert.deepEqual(cachedResults, firstResults);
    assert.equal(fetchCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
