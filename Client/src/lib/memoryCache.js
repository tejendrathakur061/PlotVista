const store = new Map();

export function get(key) {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt && Date.now() > entry.expiresAt) {
    store.delete(key);
    return undefined;
  }
  return entry.value;
}

export function set(key, value, ttlMs) {
  store.set(key, {
    value,
    expiresAt: ttlMs ? Date.now() + ttlMs : 0,
  });
}

export function clear(key) {
  if (key === undefined) store.clear();
  else store.delete(key);
}

export default { get, set, clear };
