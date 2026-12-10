import api from '@/lib/api';

/**
 * Stage 9 recently viewed, browser copy.
 *
 * - Works for guests and for buyers. A buyer's local entries are merged into the
 *   server list when the home page loads (see RecentlyViewedStrip).
 * - One entry per listing, newest first, at most 10. The oldest is dropped.
 * - Only the listing id and the view time are stored. Card data is always read
 *   again, so a changed price or photo shows up immediately.
 */
const STORAGE_KEY = 'plotvista:recently-viewed';
export const RECENTLY_VIEWED_LIMIT = 10;

const parseEntries = (raw) => {
  if (!Array.isArray(raw)) return [];
  const entries = [];
  for (const entry of raw) {
    const id = String(entry?.id ?? '').trim();
    const viewedAt = new Date(entry?.viewedAt ?? 0).getTime();
    if (!id || !Number.isFinite(viewedAt)) continue;
    entries.push({ id, viewedAt: new Date(viewedAt).toISOString() });
  }
  return entries.sort((a, b) => new Date(b.viewedAt) - new Date(a.viewedAt));
};

export const readRecentlyViewed = () => {
  if (typeof window === 'undefined') return [];
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];
    return parseEntries(JSON.parse(stored)).slice(0, RECENTLY_VIEWED_LIMIT);
  } catch {
    return [];
  }
};

const writeRecentlyViewed = (entries) => {
  if (typeof window === 'undefined') return [];
  const next = parseEntries(entries).slice(0, RECENTLY_VIEWED_LIMIT);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // A full or blocked storage must not break the page.
  }
  return next;
};

export const addRecentlyViewed = (id) => {
  const listingId = String(id || '').trim();
  if (!listingId) return readRecentlyViewed();
  const rest = readRecentlyViewed().filter((entry) => entry.id !== listingId);
  return writeRecentlyViewed([
    { id: listingId, viewedAt: new Date().toISOString() },
    ...rest,
  ]);
};

export const clearRecentlyViewed = () => {
  if (typeof window === 'undefined') return [];
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return [];
};

/**
 * Record a successful listing open: always in the browser, and on the server
 * when the visitor is signed in. A guest's 401 is expected and ignored.
 */
export const recordListingView = (id) => {
  addRecentlyViewed(id);
  api.post(`/users/me/recently-viewed/${id}`).catch(() => {});
};
