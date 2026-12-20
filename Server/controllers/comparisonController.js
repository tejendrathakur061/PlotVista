import mongoose from 'mongoose';
import Comparison, { MAX_COMPARISON_ITEMS } from '../models/Comparison.js';
import Property from '../models/Property.js';
import { activeCardsById } from '../services/recentlyViewed.js';

const invalidId = (res) =>
  res.status(400).json({ success: false, message: 'A valid listing ID is required.' });

const requireActiveListing = async (listingId, res) => {
  const listing = await Property.findOne({ _id: listingId, stage: 'active' })
    .select('_id')
    .lean();
  if (listing) return listing;
  const exists = await Property.exists({ _id: listingId });
  await res.status(exists ? 403 : 404).json({
    success: false,
    message: exists ? 'Only live listings can be compared.' : 'Listing not found.',
  });
  return null;
};

export const getComparison = async (req, res) => {
  try {
    const doc = await Comparison.findOne({ userId: req.user._id }).lean();
    const ids = (doc?.listingIds || []).map((id) => String(id));
    const cards = await activeCardsById(ids);
    const cardById = new Map(cards.map((card) => [card.id, card]));
    const items = ids.map((id) => cardById.get(id)).filter(Boolean);
    return res.status(200).json({ success: true, items, ids: items.map((i) => i.id) });
  } catch (error) {
    console.error('Load comparison failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load comparison.' });
  }
};

export const addComparison = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.listingId)) return invalidId(res);

  try {
    const listing = await requireActiveListing(req.params.listingId, res);
    if (!listing) return undefined;

    let doc = await Comparison.findOne({ userId: req.user._id });
    if (!doc) {
      doc = await Comparison.create({ userId: req.user._id, listingIds: [listing._id] });
      return res.status(200).json({ success: true, added: true, full: false });
    }

    const ids = (doc.listingIds || []).map((id) => String(id));
    if (ids.includes(String(listing._id))) {
      return res.status(200).json({ success: true, added: false, full: ids.length >= MAX_COMPARISON_ITEMS });
    }
    if (ids.length >= MAX_COMPARISON_ITEMS) {
      return res.status(400).json({
        success: false,
        message: `You can compare at most ${MAX_COMPARISON_ITEMS} listings.`,
      });
    }

    doc.listingIds.push(listing._id);
    await doc.save();
    return res.status(200).json({
      success: true,
      added: true,
      full: doc.listingIds.length >= MAX_COMPARISON_ITEMS,
    });
  } catch (error) {
    console.error('Add comparison failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to add to comparison.' });
  }
};

export const removeComparison = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.listingId)) return invalidId(res);

  try {
    const doc = await Comparison.findOne({ userId: req.user._id });
    if (doc) {
      doc.listingIds = (doc.listingIds || []).filter(
        (id) => String(id) !== String(req.params.listingId),
      );
      await doc.save();
    }
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Remove comparison failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to remove from comparison.' });
  }
};

export const clearComparison = async (req, res) => {
  try {
    await Comparison.deleteOne({ userId: req.user._id });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Clear comparison failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to clear comparison.' });
  }
};
