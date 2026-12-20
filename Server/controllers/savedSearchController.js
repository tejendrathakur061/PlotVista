import mongoose from 'mongoose';
import SavedSearch from '../models/SavedSearch.js';
import SavedSearchAlert from '../models/SavedSearchAlert.js';
import {
  MAX_SAVED_SEARCHES_PER_USER,
  SAVED_SEARCH_NAME_MAX_LENGTH,
} from '../config/savedSearchLimits.js';
import {
  canonicalCriteriaKey,
  criteriaToSearchQuery,
  normalizeSavedSearchCriteria,
} from '../services/savedSearchCriteria.js';
import { executeListingSearch } from './listingSearchController.js';

const isPlainObject = (value) =>
  value !== null &&
  typeof value === 'object' &&
  !Array.isArray(value);

const invalidId = (res) =>
  res.status(400).json({
    success: false,
    message: 'A valid saved search ID is required.',
  });

const plain = (doc) =>
  doc && typeof doc.toObject === 'function' ? doc.toObject() : doc;

const readName = (value) => {
  if (typeof value !== 'string') {
    return { ok: false, message: 'name is required.' };
  }
  const name = value.trim();
  if (!name || name.length > SAVED_SEARCH_NAME_MAX_LENGTH) {
    return {
      ok: false,
      message: `name must be between 1 and ${SAVED_SEARCH_NAME_MAX_LENGTH} characters.`,
    };
  }
  return { ok: true, value: name };
};

/**
 * Find a saved search by id and require the current user to own it.
 * Admins get no bypass: every saved search is private to its owner.
 */
const findOwned = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    invalidId(res);
    return null;
  }

  const doc = await SavedSearch.findById(req.params.id);
  if (!doc) {
    res.status(404).json({ success: false, message: 'Saved search not found.' });
    return null;
  }
  if (String(doc.userId) !== String(req.user._id)) {
    res.status(403).json({
      success: false,
      message: 'You can only access your own saved searches.',
    });
    return null;
  }
  return doc;
};

/**
 * POST /api/saved-searches
 * Body: { name, criteria, alertEnabled? }
 */
export const createSavedSearch = async (req, res) => {
  const body = req.body;
  if (!isPlainObject(body)) {
    return res.status(400).json({
      success: false,
      message: 'A valid saved search payload is required.',
    });
  }

  const unexpected = Object.keys(body).filter(
    (key) => !['name', 'criteria', 'alertEnabled'].includes(key),
  );
  if (unexpected.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Only name, criteria, and alertEnabled can be set.',
    });
  }

  const nameResult = readName(body.name);
  if (!nameResult.ok) {
    return res.status(400).json({ success: false, message: nameResult.message });
  }

  if (body.criteria === undefined) {
    return res.status(400).json({
      success: false,
      message: 'criteria is required.',
    });
  }
  const criteriaResult = normalizeSavedSearchCriteria(body.criteria);
  if (!criteriaResult.ok) {
    return res.status(400).json({ success: false, message: criteriaResult.message });
  }

  if (body.alertEnabled !== undefined && typeof body.alertEnabled !== 'boolean') {
    return res.status(400).json({
      success: false,
      message: 'alertEnabled must be true or false.',
    });
  }

  try {
    const existing = await SavedSearch.find({ userId: req.user._id }).lean();
    const criteriaKey = canonicalCriteriaKey(criteriaResult.criteria);

    const duplicate = existing.some(
      (row) => canonicalCriteriaKey(row.criteria) === criteriaKey,
    );
    if (duplicate) {
      return res.status(400).json({
        success: false,
        message: 'You already have a saved search for these criteria.',
      });
    }

    if (existing.length >= MAX_SAVED_SEARCHES_PER_USER) {
      return res.status(400).json({
        success: false,
        message: `You can save at most ${MAX_SAVED_SEARCHES_PER_USER} searches.`,
      });
    }

    const doc = await SavedSearch.create({
      userId: req.user._id,
      name: nameResult.value,
      criteria: criteriaResult.criteria,
      alertEnabled: body.alertEnabled ?? true,
      lastAlertedAt: null,
    });

    return res.status(201).json({
      success: true,
      savedSearch: plain(doc),
    });
  } catch (error) {
    console.error('Create saved search failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to create this saved search.',
    });
  }
};

/**
 * GET /api/saved-searches
 * Owner filter only. Admin accounts see only their own rows.
 */
export const listSavedSearches = async (req, res) => {
  try {
    const savedSearches = await SavedSearch.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({
      success: true,
      savedSearches,
      maxSavedSearches: MAX_SAVED_SEARCHES_PER_USER,
    });
  } catch (error) {
    console.error('List saved searches failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load saved searches.',
    });
  }
};

/**
 * PATCH /api/saved-searches/:id
 * Body: { name?, alertEnabled? }
 */
export const updateSavedSearch = async (req, res) => {
  const body = req.body;
  if (!isPlainObject(body)) {
    return res.status(400).json({
      success: false,
      message: 'A valid update payload is required.',
    });
  }

  const keys = Object.keys(body);
  const unexpected = keys.filter(
    (key) => !['name', 'alertEnabled'].includes(key),
  );
  if (unexpected.length > 0 || keys.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'Only name and alertEnabled can be updated.',
    });
  }

  let name;
  if (Object.hasOwn(body, 'name')) {
    const nameResult = readName(body.name);
    if (!nameResult.ok) {
      return res.status(400).json({ success: false, message: nameResult.message });
    }
    name = nameResult.value;
  }

  if (
    Object.hasOwn(body, 'alertEnabled') &&
    typeof body.alertEnabled !== 'boolean'
  ) {
    return res.status(400).json({
      success: false,
      message: 'alertEnabled must be true or false.',
    });
  }

  try {
    const doc = await findOwned(req, res);
    if (!doc) return undefined;

    if (name !== undefined) doc.name = name;
    if (Object.hasOwn(body, 'alertEnabled')) {
      doc.alertEnabled = body.alertEnabled;
    }
    await doc.save();

    return res.status(200).json({
      success: true,
      savedSearch: plain(doc),
    });
  } catch (error) {
    console.error('Update saved search failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to update this saved search.',
    });
  }
};

/**
 * DELETE /api/saved-searches/:id
 *
 * Deletes the saved search and its SavedSearchAlert rows together. Alert
 * history belongs to the search, so it is not kept as an audit trail after
 * the owner removes the search.
 */
export const deleteSavedSearch = async (req, res) => {
  try {
    const doc = await findOwned(req, res);
    if (!doc) return undefined;

    await SavedSearchAlert.deleteMany({ savedSearchId: doc._id });
    await doc.deleteOne();
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Delete saved search failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to delete this saved search.',
    });
  }
};

/**
 * GET /api/saved-searches/:id/run
 *
 * Rebuilds search query parameters from the stored criteria and reuses the
 * Stage 7 search runner. The stored search is not modified.
 */
export const runSavedSearch = async (req, res) => {
  try {
    const doc = await findOwned(req, res);
    if (!doc) return undefined;

    const query = criteriaToSearchQuery(doc.criteria);
    const pageValue = req.query?.page;
    if (typeof pageValue === 'string' && /^[1-9]\d*$/.test(pageValue.trim())) {
      query.page = pageValue.trim();
    }

    const result = await executeListingSearch(query, { user: req.user });
    return res.status(200).json({
      ...result,
      savedSearch: plain(doc),
    });
  } catch (error) {
    console.error('Run saved search failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to run this saved search.',
    });
  }
};
