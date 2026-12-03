const NOMINATIM_ENDPOINT = 'https://nominatim.openstreetmap.org/search';
const REQUEST_INTERVAL_MS = 1000;
const CACHE_TTL_MS = 60 * 60 * 1000;
const EMPTY_CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 500;

const cache = new Map();
let lastRequestAt = 0;
let requestQueue = Promise.resolve();

const makeAbortError = () => {
  const error = new Error('Address search was cancelled.');
  error.name = 'AbortError';
  return error;
};

const waitForRateSlot = (delay, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(makeAbortError());
      return;
    }
    if (delay <= 0) {
      resolve();
      return;
    }

    const onAbort = () => {
      clearTimeout(timer);
      reject(makeAbortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, delay);
    signal?.addEventListener('abort', onAbort, { once: true });
  });

const scheduleNominatimRequest = (operation, signal) => {
  const request = requestQueue.then(async () => {
    if (signal?.aborted) throw makeAbortError();
    const delay = Math.max(
      0,
      REQUEST_INTERVAL_MS - (Date.now() - lastRequestAt),
    );
    await waitForRateSlot(delay, signal);
    if (signal?.aborted) throw makeAbortError();
    lastRequestAt = Date.now();
    return operation(signal);
  });

  requestQueue = request.catch(() => undefined);
  return request;
};

const fetchNominatimResults = async (query, signal) => {
  const url = new URL(NOMINATIM_ENDPOINT);
  url.search = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    addressdetails: '1',
    limit: '5',
  }).toString();

  const timeoutController = new AbortController();
  const timeout = setTimeout(() => timeoutController.abort(), 10000);
  const abortUpstream = () => timeoutController.abort();
  signal?.addEventListener('abort', abortUpstream, { once: true });

  try {
    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent':
          process.env.NOMINATIM_USER_AGENT ||
          'PlotVista/1.0 (property listing address search)',
      },
      signal: timeoutController.signal,
    });
    if (!response.ok) {
      throw new Error(`Nominatim returned HTTP ${response.status}.`);
    }

    const results = await response.json();
    if (!Array.isArray(results)) {
      throw new Error('Nominatim returned an invalid response.');
    }

    return results.flatMap((result) => {
      const latitude = Number(result.lat);
      const longitude = Number(result.lon);
      if (
        !Number.isFinite(latitude) ||
        latitude < -90 ||
        latitude > 90 ||
        !Number.isFinite(longitude) ||
        longitude < -180 ||
        longitude > 180 ||
        typeof result.display_name !== 'string'
      ) {
        return [];
      }

      return [
        {
          placeId: String(result.place_id),
          address: result.display_name,
          latitude,
          longitude,
        },
      ];
    });
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abortUpstream);
  }
};

const storeCacheEntry = (key, results) => {
  cache.delete(key);
  cache.set(key, {
    results,
    expiresAt: Date.now() +
      (results.length > 0 ? CACHE_TTL_MS : EMPTY_CACHE_TTL_MS),
  });
  while (cache.size > MAX_CACHE_ENTRIES) {
    cache.delete(cache.keys().next().value);
  }
};

export const searchAddresses = async (rawQuery, { signal } = {}) => {
  const query = rawQuery.trim().replace(/\s+/g, ' ');
  const cacheKey = query.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    cache.delete(cacheKey);
    cache.set(cacheKey, cached);
    return cached.results;
  }
  if (cached) cache.delete(cacheKey);

  const results = await scheduleNominatimRequest(
    (requestSignal) => fetchNominatimResults(query, requestSignal),
    signal,
  );
  storeCacheEntry(cacheKey, results);
  return results;
};
