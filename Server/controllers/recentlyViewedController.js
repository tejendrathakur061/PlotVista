import mongoose from 'mongoose';
import RecentlyViewed from '../models/RecentlyViewed.js';
import Property from '../models/Property.js';
import {
  RECENTLY_VIEWED_LIMIT,
  RECENTLY_VIEWED_MAX_INPUT,
  activeCardsById,
  mergeEntries,
} from '../services/recentlyViewed.js';

const rowsToEntries = (rows) =>
  rows.map((row) => ({ id: String(row.propertyId), viewedAt: row.viewedAt }));

/** Keep only the newest `RECENTLY_VIEWED_LIMIT` rows for one buyer. */
const trimForUser = async (userId) => {
  const rows = await RecentlyViewed.find({ userId })
    .sort({ viewedAt: -1 })
    .select('_id')
    .lean();

  if (rows.length <= RECENTLY_VIEWED_LIMIT) return;
  const extra = rows.slice(RECENTLY_VIEWED_LIMIT).map((row) => row._id);
  await RecentlyViewed.deleteMany({ _id: { $in: extra } });
};

/** Stored entries joined with fresh Active-only cards, newest first. */
const listForUser = async (userId) => {
  const rows = await RecentlyViewed.find({ userId })
    .sort({ viewedAt: -1 })
    .limit(RECENTLY_VIEWED_LIMIT)
    .lean();

  if (rows.length === 0) return [];

  const cards = await activeCardsById(rows.map((row) => row.propertyId));
  const viewedAtById = new Map(
    rows.map((row) => [String(row.propertyId), row.viewedAt]),
  );

  return cards.map((card) => ({
    ...card,
    viewedAt: viewedAtById.get(card.id) || null,
  }));
};

/**
 * GET /api/users/me/recently-viewed
 * The buyer's own list. Non-Active listings are left out here, not deleted.
 */
export const listRecentlyViewed = async (req, res) => {
  try {
    const items = await listForUser(req.user._id);
    return res.status(200).json({ success: true, items });
  } catch (error) {
    console.error('Load recently viewed failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load your recently viewed listings.',
    });
  }
};

/**
 * POST /api/users/me/recently-viewed/:id
 * Record one open. Only an Active listing can be recorded.
 */
export const recordRecentlyViewed = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res
      .status(404)
      .json({ success: false, message: 'Listing not found.' });
  }

  try {
    const listing = await Property.findOne({
      _id: req.params.id,
      stage: 'active',
    })
      .select('_id')
      .lean();

    if (!listing) {
      return res
        .status(404)
        .json({ success: false, message: 'Listing not found.' });
    }

    await RecentlyViewed.findOneAndUpdate(
      { userId: req.user._id, propertyId: listing._id },
      { $set: { viewedAt: new Date() } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    );
    await trimForUser(req.user._id);

    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Record recently viewed failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to save this view.',
    });
  }
};

/**
 * POST /api/users/me/recently-viewed/merge
 * Body: { entries: [{ id, viewedAt }] }
 * Used once when a guest with local history signs in. The server list and the
 * local list become one list: newest first, no duplicates, later time wins.
 */
export const mergeRecentlyViewed = async (req, res) => {
  const rawEntries = Array.isArray(req.body?.entries) ? req.body.entries : [];
  if (rawEntries.length > RECENTLY_VIEWED_MAX_INPUT) {
    return res.status(400).json({
      success: false,
      message: `Send at most ${RECENTLY_VIEWED_MAX_INPUT} entries.`,
    });
  }

  const incoming = rawEntries
    .map((entry) => ({
      id: String(entry?.id ?? '').trim(),
      viewedAt: entry?.viewedAt,
    }))
    .filter((entry) => mongoose.isValidObjectId(entry.id));

  try {
    const existingRows = await RecentlyViewed.find({ userId: req.user._id })
      .select('propertyId viewedAt')
      .lean();
    const merged = mergeEntries(rowsToEntries(existingRows), incoming);

    for (const entry of merged) {
      await RecentlyViewed.findOneAndUpdate(
        { userId: req.user._id, propertyId: entry.id },
        { $set: { viewedAt: entry.viewedAt } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
    }
    await trimForUser(req.user._id);

    const items = await listForUser(req.user._id);
    return res.status(200).json({ success: true, items });
  } catch (error) {
    console.error('Merge recently viewed failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to merge your recently viewed listings.',
    });
  }
};

/**
 * DELETE /api/users/me/recently-viewed
 * Clear the buyer's server list. A later open starts a fresh list.
 */
export const clearRecentlyViewed = async (req, res) => {
  try {
    await RecentlyViewed.deleteMany({ userId: req.user._id });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Clear recently viewed failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to clear your recently viewed listings.',
    });
  }
};
