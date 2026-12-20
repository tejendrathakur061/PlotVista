const STORAGE_KEY = 'propvista_comparison';
const MAX_ITEMS = 4;

const parseIds = (raw) => {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const result = [];
  for (const item of raw) {
    const id = String(item || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    result.push(id);
    if (result.length >= MAX_ITEMS) break;
  }
  return result;
};

export const COMPARISON_MAX_ITEMS = MAX_ITEMS;

export const readComparison = () => {
  if (typeof window === 'undefined') return [];
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    return parseIds(JSON.parse(stored));
  } catch {
    return [];
  }
};

export const writeComparison = (ids) => {
  const next = parseIds(ids);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }
  return next;
};

export const addComparisonId = (id, current = readComparison()) => {
  const listingId = String(id || '').trim();
  if (!listingId) return current;
  if (current.includes(listingId)) return current;
  if (current.length >= MAX_ITEMS) return current;
  return writeComparison([...current, listingId]);
};

export const removeComparisonId = (id, current = readComparison()) => {
  const listingId = String(id || '').trim();
  return writeComparison(current.filter((item) => item !== listingId));
};

export const clearComparisonStorage = () => writeComparison([]);
