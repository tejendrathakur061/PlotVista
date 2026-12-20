import mongoose from 'mongoose';
import Collection from '../models/Collection.js';
import SavedListing from '../models/SavedListing.js';
import Property from '../models/Property.js';
import { activeCardsById } from '../services/recentlyViewed.js';
import {
  MAX_COLLECTIONS_PER_USER,
  SHARE_TOKEN_PATTERN,
  collectionNameQuery,
  generateShareToken,
  validateCollectionName,
  validatePublicName,
} from '../services/collectionRules.js';

const NOT_ACTIVE_MESSAGE = 'Only live listings can be saved.';
const SHARE_UNAVAILABLE_MESSAGE =
  'This shared collection is no longer available.';

const invalidId = (res, label = 'collection') =>
  res.status(400).json({
    success: false,
    message: `A valid ${label} ID is required.`,
  });

const toIdStrings = (values = []) => values.map((value) => String(value));

// Owner-only shape. shareToken is never sent on a public endpoint.
const toCollection = (collection, listingCount = 0) => ({
  id: String(collection._id),
  name: collection.name,
  isPublic: Boolean(collection.isPublic),
  shareToken: collection.shareToken || null,
  publicName: collection.publicName || null,
  createdAt: collection.createdAt || null,
  listingCount,
});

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
 * GET /api/collections
 * The user's own collections with live listing counts, plus the computed
 * "All saved" virtual collection. "All saved" is not stored: it is the union of
 * every SavedListing row with an Active listing.
 */
export const listCollections = async (req, res) => {
  try {
    const collections = await Collection.find({ userId: req.user._id })
      .sort({ createdAt: 1 })
      .lean();

    const savedRows = await SavedListing.find({ userId: req.user._id })
      .select('listingId collectionIds')
      .lean();

    let activeIds = new Set();
    if (savedRows.length > 0) {
      const active = await Property.find({
        _id: { $in: savedRows.map((row) => row.listingId) },
        stage: 'active',
      })
        .select('_id')
        .lean();
      activeIds = new Set(toIdStrings(active.map((item) => item._id)));
    }

    const counts = new Map();
    let allSaved = 0;
    for (const row of savedRows) {
      if (!activeIds.has(String(row.listingId))) continue;
      allSaved += 1;
      for (const collectionId of row.collectionIds || []) {
        const key = String(collectionId);
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }

    return res.status(200).json({
      success: true,
      collections: collections.map((collection) =>
        toCollection(collection, counts.get(String(collection._id)) || 0),
      ),
      allSaved: { name: 'All saved', listingCount: allSaved },
    });
  } catch (error) {
    console.error('List collections failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load your collections.',
    });
  }
};

/**
 * POST /api/collections
 * Body: { name }. Private by default. Names are unique per user, ignoring
 * case.
 */
export const createCollection = async (req, res) => {
  const check = validateCollectionName(req.body?.name);
  if (!check.ok) {
    return res.status(400).json({ success: false, message: check.message });
  }

  try {
    const existing = await Collection.findOne(
      collectionNameQuery(req.user._id, check.name),
    )
      .select('_id')
      .lean();
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'A collection with this name already exists.',
      });
    }

    const total = await Collection.countDocuments({ userId: req.user._id });
    if (total >= MAX_COLLECTIONS_PER_USER) {
      return res.status(400).json({
        success: false,
        message: `You can have at most ${MAX_COLLECTIONS_PER_USER} collections.`,
      });
    }

    const collection = await Collection.create({
      userId: req.user._id,
      name: check.name,
      isPublic: false,
      shareToken: null,
      publicName: null,
    });

    return res
      .status(201)
      .json({ success: true, collection: toCollection(collection) });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A collection with this name already exists.',
      });
    }
    console.error('Create collection failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to create the collection.',
    });
  }
};

/**
 * GET /api/collections/:id
 * One own collection, with its Active listings, newest save first.
 */
export const getCollection = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);

  try {
    const collection = await Collection.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).lean();
    if (!collection) {
      return res.status(404).json({
        success: false,
        message: 'Collection not found.',
      });
    }

    const rows = await SavedListing.find({
      userId: req.user._id,
      collectionIds: collection._id,
    })
      .sort({ savedAt: -1 })
      .lean();

    const cards = await activeCardsById(rows.map((row) => row.listingId));
    const savedAtById = new Map(
      rows.map((row) => [String(row.listingId), row.savedAt]),
    );

    const items = cards.map((card) => ({
      ...card,
      savedAt: savedAtById.get(card.id) || null,
    }));

    return res.status(200).json({
      success: true,
      collection: toCollection(collection, items.length),
      items,
    });
  } catch (error) {
    console.error('Load collection failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load this collection.',
    });
  }
};

/**
 * PATCH /api/collections/:id
 * Body: { name }. Rename one own collection.
 */
export const renameCollection = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);

  const check = validateCollectionName(req.body?.name);
  if (!check.ok) {
    return res.status(400).json({ success: false, message: check.message });
  }

  try {
    const collection = await Collection.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!collection) {
      return res.status(404).json({
        success: false,
        message: 'Collection not found.',
      });
    }

    const duplicate = await Collection.findOne({
      ...collectionNameQuery(req.user._id, check.name),
      _id: { $ne: collection._id },
    })
      .select('_id')
      .lean();
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: 'A collection with this name already exists.',
      });
    }

    collection.name = check.name;
    await collection.save();

    return res
      .status(200)
      .json({ success: true, collection: toCollection(collection) });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'A collection with this name already exists.',
      });
    }
    console.error('Rename collection failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to rename the collection.',
    });
  }
};

/**
 * DELETE /api/collections/:id
 * Delete one own collection and remove its membership. A listing that was
 * only in this collection is unsaved (its row is deleted); a listing in other
 * collections stays saved there.
 */
export const deleteCollection = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);

  try {
    const collection = await Collection.findOne({
      _id: req.params.id,
      userId: req.user._id,
    }).lean();
    if (!collection) {
      return res.status(404).json({
        success: false,
        message: 'Collection not found.',
      });
    }

    const affected = await SavedListing.find({
      userId: req.user._id,
      collectionIds: collection._id,
    })
      .select('_id')
      .lean();

    await Collection.deleteOne({
      _id: collection._id,
      userId: req.user._id,
    });
    await SavedListing.updateMany(
      { userId: req.user._id, collectionIds: collection._id },
      { $pull: { collectionIds: collection._id } },
    );

    let unsavedCount = 0;
    if (affected.length > 0) {
      const result = await SavedListing.deleteMany({
        _id: { $in: affected.map((row) => row._id) },
        collectionIds: { $size: 0 },
      });
      unsavedCount = result?.deletedCount || 0;
    }

    return res.status(200).json({
      success: true,
      removedListings: affected.length,
      unsavedCount,
    });
  } catch (error) {
    console.error('Delete collection failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to delete the collection.',
    });
  }
};

/**
 * PATCH /api/collections/:id/share
 * Body: { isPublic: boolean, publicName?: string }
 * - isPublic true: keep the current token if the collection is already public,
 *   else generate a new random token (32+ hex chars). Optional publicName is
 *   the title shown on the public page; the owner is never shown.
 * - isPublic false: revoke. Clears shareToken (and publicName), so the old link
 *   stops working. Making the collection public again gives a new token.
 */
export const setCollectionShare = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);

  const isPublic = req.body?.isPublic;
  if (typeof isPublic !== 'boolean') {
    return res.status(400).json({
      success: false,
      message: 'isPublic must be true or false.',
    });
  }

  let publicName;
  if (Object.hasOwn(req.body || {}, 'publicName')) {
    const check = validatePublicName(req.body.publicName);
    if (!check.ok) {
      return res.status(400).json({ success: false, message: check.message });
    }
    publicName = check.name;
  }

  try {
    const collection = await Collection.findOne({
      _id: req.params.id,
      userId: req.user._id,
    });
    if (!collection) {
      return res.status(404).json({
        success: false,
        message: 'Collection not found.',
      });
    }

    if (isPublic) {
      if (publicName !== undefined) collection.publicName = publicName;
      if (!collection.isPublic || !collection.shareToken) {
        collection.shareToken = generateShareToken();
      }
      collection.isPublic = true;
    } else {
      collection.isPublic = false;
      collection.shareToken = null;
      collection.publicName = null;
    }

    await collection.save();

    return res
      .status(200)
      .json({ success: true, collection: toCollection(collection) });
  } catch (error) {
    console.error('Update collection sharing failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to update sharing for this collection.',
    });
  }
};

/**
 * GET /api/collections/share/:shareToken
 * Public, no authentication. A token that is unknown, revoked, or belongs to
 * a private collection returns 404 with the same "no longer available" message.
 * Only Active listings are returned: the visibility rule is applied here on
 * the server through activeCardsById, so a client cannot bypass it.
 */
export const getSharedCollection = async (req, res) => {
  const token = String(req.params.shareToken || '').trim().toLowerCase();
  if (!SHARE_TOKEN_PATTERN.test(token)) {
    return res.status(404).json({
      success: false,
      code: 'SHARE_UNAVAILABLE',
      message: SHARE_UNAVAILABLE_MESSAGE,
    });
  }

  try {
    const collection = await Collection.findOne({
      shareToken: token,
      isPublic: true,
    }).lean();
    if (!collection) {
      return res.status(404).json({
        success: false,
        code: 'SHARE_UNAVAILABLE',
        message: SHARE_UNAVAILABLE_MESSAGE,
      });
    }

    const rows = await SavedListing.find({
      userId: collection.userId,
      collectionIds: collection._id,
    })
      .sort({ savedAt: -1 })
      .lean();

    const items = await activeCardsById(rows.map((row) => row.listingId));

    return res.status(200).json({
      success: true,
      collection: {
        // The owner is anonymous by default: no name, email, or id is sent.
        // publicName, when set, is the title shown on the public page.
        name: collection.publicName || collection.name,
        publicName: collection.publicName || null,
        isPublic: true,
        listingCount: items.length,
      },
      items,
    });
  } catch (error) {
    console.error('Load shared collection failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load this shared collection.',
    });
  }
};

/**
 * POST /api/collections/:id/listings/:listingId
 * Add one Active listing to one own collection. Creates the saved row on the
 * first add. Idempotent.
 */
export const addListingToCollection = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);
  if (!mongoose.isValidObjectId(req.params.listingId)) {
    return invalidId(res, 'listing');
  }

  try {
    const collection = await Collection.findOne({
      _id: req.params.id,
      userId: req.user._id,
    })
      .select('_id')
      .lean();
    if (!collection) {
      return res.status(404).json({
        success: false,
        message: 'Collection not found.',
      });
    }

    const listing = await requireActiveListing(req.params.listingId, res);
    if (!listing) return undefined;

    const saved = await SavedListing.findOneAndUpdate(
      { userId: req.user._id, listingId: listing._id },
      {
        $setOnInsert: { savedAt: new Date() },
        $addToSet: { collectionIds: collection._id },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();

    return res.status(200).json({
      success: true,
      saved: true,
      collectionId: String(collection._id),
      listingId: String(listing._id),
      savedAt: saved?.savedAt || null,
      collectionIds: toIdStrings(saved?.collectionIds),
    });
  } catch (error) {
    console.error('Add listing to collection failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to add the listing to this collection.',
    });
  }
};

/**
 * DELETE /api/collections/:id/listings/:listingId
 * Remove one listing from one own collection. Other memberships stay. If this
 * was the last collection, the listing is unsaved (row deleted). Idempotent.
 */
export const removeListingFromCollection = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return invalidId(res);
  if (!mongoose.isValidObjectId(req.params.listingId)) {
    return invalidId(res, 'listing');
  }

  try {
    const collection = await Collection.findOne({
      _id: req.params.id,
      userId: req.user._id,
    })
      .select('_id')
      .lean();
    if (!collection) {
      return res.status(404).json({
        success: false,
        message: 'Collection not found.',
      });
    }

    const row = await SavedListing.findOneAndUpdate(
      { userId: req.user._id, listingId: req.params.listingId },
      { $pull: { collectionIds: collection._id } },
      { new: true },
    ).lean();

    const remaining = toIdStrings(row?.collectionIds);
    if (row && remaining.length === 0) {
      await SavedListing.deleteOne({
        userId: req.user._id,
        listingId: req.params.listingId,
      });
      return res.status(200).json({
        success: true,
        saved: false,
        collectionId: String(collection._id),
        listingId: String(req.params.listingId),
        collectionIds: [],
      });
    }

    return res.status(200).json({
      success: true,
      saved: Boolean(row),
      collectionId: String(collection._id),
      listingId: String(req.params.listingId),
      collectionIds: remaining,
    });
  } catch (error) {
    console.error('Remove listing from collection failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to remove the listing from this collection.',
    });
  }
};
