import mongoose from 'mongoose';
import Property from '../models/Property.js';
import DuplicateSuggestion from '../models/DuplicateSuggestion.js';
import AdminDecision from '../models/AdminDecision.js';
import * as notificationService from '../services/notificationService.js';

const toId = (value) => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

const validObjectId = (id) => mongoose.isValidObjectId(id);

const requireAdmin = (req, res) => {
  if (req.user?.role === 'admin') return true;
  res.status(403).json({ success: false, message: 'Only admins can manage duplicate suggestions.' });
  return false;
};

const logDecision = async ({ actor, action, targetId, reason = null, meta = null }) => {
  await AdminDecision.create({
    actorId: actor._id,
    action,
    targetType: 'duplicate_suggestion',
    targetId,
    note: reason || null,
    meta: meta || null,
  });
};

const populateListings = async (suggestion) => {
  const ids = Array.isArray(suggestion?.listingIds) ? suggestion.listingIds : [];
  const listings = [];
  for (const rawId of ids) {
    const id = toId(rawId);
    let doc = null;
    try {
      if (typeof Property.findById === 'function') {
        const result = Property.findById(id);
        doc = result && typeof result.lean === 'function' ? await result.lean() : result;
      }
    } catch {
      doc = null;
    }
    listings.push(
      doc
        ? { id, title: doc.title, address: doc.address, listingMode: doc.listingMode, propertyType: doc.propertyType, stage: doc.stage, sellerId: doc.sellerId }
        : { id },
    );
  }
  return listings;
};

export const listDuplicateSuggestions = async (req, res) => {
  if (!requireAdmin(req, res)) return;
  try {
    const { status, page = 1, limit, pageSize } = req.query || {};
    const pageNum = Math.max(1, Number(page) || 1);
    const requestedLimit = Number(limit || pageSize || 20);
    const pageLimit = Math.min(100, Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : 20));

    const filter = {};
    if (status && status !== 'all') filter.status = String(status).trim();

    const findResult = DuplicateSuggestion.find(filter);
    const sorted = typeof findResult?.sort === 'function' ? findResult.sort({ createdAt: -1 }) : findResult;
    const skipped = typeof sorted?.skip === 'function' ? sorted.skip((pageNum - 1) * pageLimit) : sorted;
    const limited = typeof skipped?.limit === 'function' ? skipped.limit(pageLimit) : skipped;
    const suggestions = typeof limited?.lean === 'function' ? await limited.lean() : (Array.isArray(limited) ? limited : await limited);

    let total = 0;
    if (typeof DuplicateSuggestion.countDocuments === 'function') {
      total = await DuplicateSuggestion.countDocuments(filter);
    } else {
      total = Array.isArray(suggestions) ? suggestions.length : 0;
    }

    const enriched = [];
    for (const suggestion of suggestions || []) {
      const listings = await populateListings(suggestion);
      enriched.push({ ...suggestion, listings });
    }

    return res.status(200).json({
      success: true,
      suggestions: enriched,
      items: enriched,
      results: enriched,
      data: enriched,
      total,
      page: pageNum,
      limit: pageLimit,
      pagination: {
        page: pageNum,
        limit: pageLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageLimit)),
        hasNext: (pageNum - 1) * pageLimit + pageLimit < total,
        hasPrev: pageNum > 1,
      },
    });
  } catch (error) {
    console.error('listDuplicateSuggestions failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load duplicate suggestions.' });
  }
};

export const dismissDuplicateSuggestion = async (req, res) => {
  if (!requireAdmin(req, res)) return;
  if (!validObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'A valid suggestion ID is required.' });
  }
  try {
    const suggestion = await DuplicateSuggestion.findById(req.params.id);
    if (!suggestion) {
      return res.status(404).json({ success: false, message: 'Suggestion not found.' });
    }

    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : 'Dismissed by admin.';

    suggestion.status = 'dismissed';
    suggestion.decidedBy = req.user._id;
    suggestion.decidedAt = new Date();
    if (typeof suggestion.save === 'function') await suggestion.save();

    await logDecision({
      actor: req.user,
      action: 'dismiss',
      targetId: suggestion._id,
      reason,
      meta: { listingIds: suggestion.listingIds },
    });

    return res.status(200).json({ success: true, suggestion });
  } catch (error) {
    console.error('dismissDuplicateSuggestion failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to dismiss suggestion.' });
  }
};

export const mergeDuplicateSuggestion = async (req, res) => {
  if (!requireAdmin(req, res)) return;
  if (!validObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'A valid suggestion ID is required.' });
  }
  try {
    const suggestion = await DuplicateSuggestion.findById(req.params.id);
    if (!suggestion) {
      return res.status(404).json({ success: false, message: 'Suggestion not found.' });
    }

    const primaryListingId = toId(req.body?.primaryListingId || req.body?.primaryId);
    if (!primaryListingId || !validObjectId(primaryListingId)) {
      return res.status(400).json({ success: false, message: 'A valid primaryListingId is required.' });
    }

    const listingIds = (Array.isArray(suggestion.listingIds) ? suggestion.listingIds : []).map(toId);
    if (!listingIds.includes(primaryListingId)) {
      return res.status(400).json({ success: false, message: 'primaryListingId must be one of the suggestion listings.' });
    }

    const primaryResult = Property.findById(primaryListingId);
    const primary = primaryResult && typeof primaryResult.lean === 'function' ? await primaryResult.lean() : primaryResult;
    // Need a mutable document for title; fetch again without lean if needed.
    const primaryDoc = (primary && primary.title) ? primary : await Property.findById(primaryListingId);
    if (!primaryDoc) {
      return res.status(404).json({ success: false, message: 'Primary listing not found.' });
    }

    const rejectionReason = `Duplicate of ${primaryDoc.title}`;

    const rejectedIds = listingIds.filter((id) => id !== primaryListingId);

    for (const otherId of rejectedIds) {
      let listing = null;
      try {
        listing = await Property.findById(otherId);
      } catch {
        listing = null;
      }
      const from = listing?.stage || 'active';
      try {
        if (listing) {
          listing.stage = 'draft';
          listing.rejectionReason = rejectionReason;
          if (typeof listing.save === 'function') await listing.save();
        }
      } catch (error) {
        console.error('merge save failed:', error?.message || error);
      }

      // Fallback for stores that only expose updateOne.
      try {
        if (typeof Property.updateOne === 'function') {
          await Property.updateOne(
            { _id: otherId },
            { $set: { stage: 'draft', rejectionReason } },
          );
        }
      } catch (error) {
        console.error('merge updateOne failed:', error?.message || error);
      }

      const sellerId = toId(listing?.sellerId ?? listing?.sellerId?._id);
      if (sellerId) {
        try {
          await notificationService.notify(sellerId, 'listing_status_changed', {
            listingId: String(otherId),
            listingTitle: listing?.title || null,
            oldStatus: from,
            newStatus: 'draft',
            status: 'draft',
            stage: 'draft',
            reason: rejectionReason,
            message: rejectionReason,
          });
        } catch (error) {
          console.error('merge notify failed:', error?.message || error);
        }
      }
    }

    suggestion.status = 'merged';
    suggestion.primaryListingId = primaryListingId;
    suggestion.decidedBy = req.user._id;
    suggestion.decidedAt = new Date();
    if (typeof suggestion.save === 'function') await suggestion.save();

    await logDecision({
      actor: req.user,
      action: 'merge',
      targetId: suggestion._id,
      reason: rejectionReason,
      meta: {
        primaryListingId,
        rejectedListingIds: rejectedIds,
        listingIds,
      },
    });

    return res.status(200).json({
      success: true,
      suggestion,
      primaryListingId,
      rejectedListingIds: rejectedIds,
    });
  } catch (error) {
    console.error('mergeDuplicateSuggestion failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to merge suggestion.' });
  }
};
export const getDuplicateSuggestions = listDuplicateSuggestions;
export const dismissDuplicate = dismissDuplicateSuggestion;
export const mergeDuplicate = mergeDuplicateSuggestion;
