import mongoose from 'mongoose';
import Property from '../models/Property.js';
import SellerVerification from '../models/SellerVerification.js';
import { SEARCH_CARD_FIELDS, toSearchCard } from './propertySearch.js';

/**
 * Stage 9 recently viewed rules.
 *
 * - At most 10 entries per viewer; the oldest is dropped.
 * - One entry per listing: a repeat open moves it to the front.
 * - A listing that is no longer Active is hidden, not deleted. The stored row
 *   stays so the list does not silently rewrite itself on every visit.
 * - Cards are read fresh from the Property collection, so price and photo are
 *   never a copy frozen at view time.
 */
export const RECENTLY_VIEWED_LIMIT = 10;
export const RECENTLY_VIEWED_MAX_INPUT = 50;

const toTime = (value) => {
  const time = new Date(value ?? 0).getTime();
  return Number.isFinite(time) ? time : 0;
};

/**
 * Merge two lists of { id, viewedAt }. Newest first, one row per listing, and
 * the later time wins when a listing is in both lists. The result is trimmed to
 * `limit`.
 */
export const mergeEntries = (base = [], incoming = [], limit = RECENTLY_VIEWED_LIMIT) => {
  const byId = new Map();

  for (const entry of [...base, ...incoming]) {
    const id = String(entry?.id ?? '').trim();
    if (!id) continue;
    const at = toTime(entry.viewedAt);
    const current = byId.get(id);
    if (!current || at > current.at) byId.set(id, { id, at });
  }

  return [...byId.values()]
    .sort((a, b) => b.at - a.at)
    .slice(0, limit)
    .map((entry) => ({ id: entry.id, viewedAt: new Date(entry.at) }));
};

/**
 * Public cards for the given ids, in the same order, Active listings only.
 * Ids that are missing, not Active, or deleted simply drop out.
 */
export const activeCardsById = async (ids = []) => {
  const wanted = [...new Set(ids.map((id) => String(id)))].filter(Boolean);
  if (wanted.length === 0) return [];

  const documents = await Property.find({
    _id: { $in: wanted },
    stage: 'active',
  })
    .select(SEARCH_CARD_FIELDS)
    .lean();

  let approvedSet = new Set();
  if (mongoose.connection.readyState === 1) {
    approvedSet = new Set(
      (
        await SellerVerification.find({ status: 'approved' })
          .select('userId')
          .lean()
      ).map((row) => String(row.userId)),
    );
  }

  const byId = new Map(
    documents.map((document) => [
      String(document._id),
      toSearchCard({
        ...document,
        isVerifiedAgent: approvedSet.has(String(document.sellerId)),
      }),
    ]),
  );

  return wanted.map((id) => byId.get(id)).filter(Boolean);
};
