import mongoose from 'mongoose';
import SavedListing from '../models/SavedListing.js';
import Collection from '../models/Collection.js';
import Property from '../models/Property.js';
import { activeCardsById } from '../services/recentlyViewed.js';
import {
  DEFAULT_COLLECTION_NAME,
  MAX_COLLECTIONS_PER_USER,
  collectionNameQuery,
} from '../services/collectionRules.js';

const NOT_ACTIVE_MESSAGE = 'Only live listings can be saved.';

const invalidId = (res) =>
  res.status(400).json({
    success: false,
    message: 'A valid listing ID is required.',
  });

const toIdStrings = (values = []) => values.map((value) => String(value));

/** Find the user's "Favorites" collection, or create it. */
export const ensureDefaultCollection = async (userId) => {
  const existing = await Collection.findOne(
    collectionNameQuery(userId, DEFAULT_COLLECTION_NAME),
  ).lean();
  if (existing) return existing;

  try {
    return await Collection.create({
      userId,
      name: DEFAULT_COLLECTION_NAME,
    });
  } catch (error) {
    // Two first saves at the same moment: use the row the other request made.
    if (error?.code === 11000) {
      return Collection.findOne(
        collectionNameQuery(userId, DEFAULT_COLLECTION_NAME),
      ).lean();
    }
    throw error;
  }
};

/** 200 when the listing is Active, else 403 (not Active) or 404 (missing). */
const requireActiveListing = async (listingId, res) => {
  const listing = await Property.findOne({ _id: listingId, stage: 'active' })
    .select('_id')
    .lean();
  if (listing) return listing;

  const exists = await Property.exists({ _id: listingId });
  await res.status(exists ? 403 : 404).json({
    success: false,
    message: exists ? NOT_ACTIVE_MESSAGE : 'Listing not found.',
  });
  return null;
};

/**
 * POST /api/saved/:listingId
 * Quick save: add the Active listing to the default "Favorites" collection
 * (created on first save). Idempotent; keeps the original savedAt.
 */
export const saveListing = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.listingId)) return invalidId(res);

  try {
    const listing = await requireActiveListing(req.params.listingId, res);
    if (!listing) return undefined;

    const favorites = await ensureDefaultCollection(req.user._id);
    const saved = await SavedListing.findOneAndUpdate(
      { userId: req.user._id, listingId: listing._id },
      {
        $setOnInsert: { savedAt: new Date() },
        $addToSet: { collectionIds: favorites._id },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();

    return res.status(200).json({
      success: true,
      saved: true,
      listingId: String(listing._id),
      savedAt: saved?.savedAt || null,
      collectionIds: toIdStrings(saved?.collectionIds),
    });
  } catch (error) {
    console.error('Save listing failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to save this listing.',
    });
  }
};

/**
 * PUT /api/saved/:listingId/collections
 * Body: { collectionIds: [id...], ensureDefault?: boolean }
 * Set the exact collections for this listing.
 * - At least one collection: the listing must be Active and is saved (or
 *   updated) to exactly these collections.
 * - Empty list: the listing is unsaved (row and all memberships removed).
 * - ensureDefault: also include "Favorites" (created on first save). The
 *   picker uses this when the user has no collection yet.
 */
export const setSavedCollections = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.listingId)) return invalidId(res);

  const raw = req.body?.collectionIds;
  if (!Array.isArray(raw)) {
    return res.status(400).json({
      success: false,
      message: 'collectionIds must be an array.',
    });
  }
  if (raw.length > MAX_COLLECTIONS_PER_USER) {
    return res.status(400).json({
      success: false,
      message: `A listing can be in at most ${MAX_COLLECTIONS_PER_USER} collections.`,
    });
  }

  const requestedIds = [...new Set(raw.map(String))];
  if (requestedIds.some((id) => !mongoose.isValidObjectId(id))) {
    return res.status(400).json({
      success: false,
      message: 'A valid collection ID is required.',
    });
  }

  try {
    const owned = await Collection.find({ userId: req.user._id })
      .select('_id')
      .lean();
    const ownedIds = new Set(toIdStrings(owned.map((item) => item._id)));
    if (requestedIds.some((id) => !ownedIds.has(id))) {
      return res.status(400).json({
        success: false,
        message: 'One or more collections were not found.',
      });
    }

    let finalIds = requestedIds;
    if (req.body?.ensureDefault === true) {
      const favorites = await ensureDefaultCollection(req.user._id);
      finalIds = [...new Set([...finalIds, String(favorites._id)])];
    }

    if (finalIds.length === 0) {
      await SavedListing.deleteOne({
        userId: req.user._id,
        listingId: req.params.listingId,
      });
      return res.status(200).json({
        success: true,
        saved: false,
        listingId: String(req.params.listingId),
        collectionIds: [],
      });
    }

    const listing = await requireActiveListing(req.params.listingId, res);
    if (!listing) return undefined;

    const saved = await SavedListing.findOneAndUpdate(
      { userId: req.user._id, listingId: listing._id },
      {
        $set: { collectionIds: finalIds },
        $setOnInsert: { savedAt: new Date() },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();

    return res.status(200).json({
      success: true,
      saved: true,
      listingId: String(listing._id),
      savedAt: saved?.savedAt || null,
      collectionIds: finalIds,
    });
  } catch (error) {
    console.error('Set saved collections failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to update the saved collections for this listing.',
    });
  }
};

/**
 * DELETE /api/saved/:listingId
 * Unsave from every collection (row removed). Idempotent. Allowed for any
 * stage so a user can clean up a listing that has left Active.
 */
export const unsaveListing = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.listingId)) return invalidId(res);

  try {
    await SavedListing.deleteOne({
      userId: req.user._id,
      listingId: req.params.listingId,
    });

    return res.status(200).json({
      success: true,
      saved: false,
      listingId: String(req.params.listingId),
      collectionIds: [],
    });
  } catch (error) {
    console.error('Unsave listing failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to remove this listing from your saved list.',
    });
  }
};

/**
 * GET /api/saved
 * The signed-in user's saved listings ("All saved"), newest save first. Cards
 * are read fresh and only Active listings are shown; rows for listings that
 * are no longer Active are hidden, not deleted.
 */
export const listSavedListings = async (req, res) => {
  try {
    const rows = await SavedListing.find({ userId: req.user._id })
      .sort({ savedAt: -1 })
      .lean();

    if (rows.length === 0) {
      return res.status(200).json({ success: true, items: [] });
    }

    const cards = await activeCardsById(rows.map((row) => row.listingId));
    const rowById = new Map(
      rows.map((row) => [String(row.listingId), row]),
    );

    const items = cards.map((card) => {
      const row = rowById.get(card.id);
      return {
        ...card,
        savedAt: row?.savedAt || null,
        collectionIds: toIdStrings(row?.collectionIds),
      };
    });

    return res.status(200).json({ success: true, items });
  } catch (error) {
    console.error('Load saved listings failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load your saved listings.',
    });
  }
};
