import mongoose from 'mongoose';
import Deal from '../models/Deal.js';
import DealStatusChange from '../models/DealStatusChange.js';
import DealDocument from '../models/DealDocument.js';
import DealMilestone from '../models/DealMilestone.js';
import AdminDecision from '../models/AdminDecision.js';
import Offer from '../models/Offer.js';
import Property from '../models/Property.js';
import User from '../models/User.js';
import * as notificationService from '../services/notificationService.js';
import { uploadBufferToCloudinary } from '../config/cloudinary.js';
import {
  DEAL_DOCUMENT_TYPES,
  MAX_DEAL_DOCUMENTS,
  getRequiredDealDocuments,
  getMissingRequiredDocuments as getMissingFromTypes,
} from '../config/dealDocuments.js';
import {
  DEAL_MILESTONE_TYPES,
  DEAL_MILESTONE_LABELS,
  AUTO_RECORDED_MILESTONES,
  isManualMilestoneType,
} from '../config/dealMilestones.js';
import {
  DEAL_STATUSES,
  DEAL_TRANSITIONS,
  DEAL_INITIAL_STATUS,
  canTransitionDeal,
  getDealTransition,
} from '../config/dealLifecycle.js';

const FRONTEND_URL = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(
  /\/$/,
  '',
);
const dealLink = (dealId) => `${FRONTEND_URL}/deals/${dealId}`;

const validId = (id, res, label = 'id') => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({
    success: false,
    message: `A valid ${label} is required.`,
  });
  return false;
};

const toDealJson = (deal) => (deal?.toObject ? deal.toObject() : deal);

const loadUserName = async (userId) => {
  if (!userId) return null;
  try {
    const user = await User.findById(userId).select('name').lean();
    return user?.name || null;
  } catch {
    return null;
  }
};

const loadListingTitle = async (listingId) => {
  if (!listingId) return null;
  try {
    const property = await Property.findById(listingId).lean();
    return property?.title || null;
  } catch {
    return null;
  }
};

const enrichDealNames = async (deal) => {
  if (!deal) return deal;
  const plain = toDealJson(deal);
  const listingTitle = await loadListingTitle(deal.listingId);
  return {
    ...plain,
    listingTitle,
    buyerName: (await loadUserName(deal.buyerId)) || 'Buyer',
    agentName: (await loadUserName(deal.agentId)) || 'Agent',
  };
};

const canAccessDeal = (deal, req) => {
  if (!deal || !req?.user) return false;
  if (req.user.role === 'admin') return true;
  return (
    String(deal.buyerId) === String(req.user._id) ||
    String(deal.agentId) === String(req.user._id)
  );
};

const notifySafely = (userId, eventType, payload) =>
  notificationService.notify(userId, eventType, payload).catch(() => undefined);

/**
 * Spawn a Deal for an accepted offer. Idempotent: if a Deal for offerId already
 * exists, return it without creating a duplicate.
 */
export const spawnDealForOffer = async (offer, listing) => {
  try {
    if (mongoose.connection.readyState !== 1) return null;
    if (!offer?._id) return null;
    const existing = await Deal.findOne({ offerId: offer._id }).lean();
    if (existing) return existing;

    const listingMode =
      (listing && (listing.listingMode || listing.listingType)) === 'rent'
        ? 'rent'
        : 'sale';

    const deal = await Deal.create({
      offerId: offer._id,
      listingId: offer.listingId,
      buyerId: offer.buyerId,
      agentId: offer.agentId,
      listingMode,
      dealAmount: offer.offerAmount,
      currency:
        offer.currency ||
        (typeof listing?.currency === 'string' && listing.currency.trim()
          ? listing.currency.trim().toUpperCase()
          : 'USD'),
      status: DEAL_INITIAL_STATUS,
      rentStartDate: null,
      rentEndDate: null,
      depositAmount:
        listingMode === 'rent' ? listing?.deposit ?? null : null,
      noticePeriodDays: null,
      handoverDate: null,
    });

    // Record initial status change (best-effort).
    try {
      await DealStatusChange.create({
        dealId: deal._id,
        fromStatus: null,
        toStatus: DEAL_INITIAL_STATUS,
        actorRole: 'system',
        actorId: null,
        reason: 'Deal created from accepted offer.',
      });
    } catch (err) {
      console.error('DealStatusChange create failed:', err?.message || err);
    }

    // Auto-record offer_accepted milestone.
    try {
      await DealMilestone.create({
        dealId: deal._id,
        type: 'offer_accepted',
        label: DEAL_MILESTONE_LABELS.offer_accepted,
        occurredAt: new Date(),
        recordedBy: null,
        notes: null,
        amount: null,
        reference: null,
        autoRecorded: true,
      });
    } catch (err) {
      console.error('DealMilestone create failed:', err?.message || err);
    }

    // Notify both parties.
    const listingTitle = listing?.title || (await loadListingTitle(offer.listingId));
    const buyerName = (await loadUserName(offer.buyerId)) || 'Buyer';
    const agentName = (await loadUserName(offer.agentId)) || 'Agent';
    const payload = {
      dealId: String(deal._id),
      offerId: String(offer._id),
      listingId: String(offer.listingId),
      listingTitle,
      dealAmount: offer.offerAmount,
      currency: deal.currency,
      status: deal.status,
      reason: null,
      link: dealLink(String(deal._id)),
      message: `A deal has been created for ${listingTitle || 'your listing'}.`,
    };
    notifySafely(offer.buyerId, 'deal_created', {
      ...payload,
      buyerName,
      agentName,
      otherPartyName: agentName,
    });
    notifySafely(offer.agentId, 'deal_created', {
      ...payload,
      buyerName,
      agentName,
      otherPartyName: buyerName,
    });

    return toDealJson(deal);
  } catch (error) {
    // Duplicate key or other failure: do not break offer acceptance.
    console.error('spawnDealForOffer failed:', error?.message || error);
    try {
      const existing = await Deal.findOne({ offerId: offer._id }).lean();
      return existing ? toDealJson(existing) : null;
    } catch {
      return null;
    }
  }
};

export const listDeals = async (req, res) => {
  try {
    const userId = req.user._id;
    const role = req.user.role;

    let filter = {};
    if (role === 'buyer') {
      filter.buyerId = userId;
    } else if (role === 'seller') {
      filter.agentId = userId;
    } else if (role === 'admin') {
      // no restriction
    } else {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const { status, listingId, sort, order } = req.query || {};

    if (status !== undefined && status !== '') {
      filter.status = String(status);
    }
    if (listingId !== undefined && listingId !== '') {
      if (!mongoose.isValidObjectId(listingId)) {
        return res.status(400).json({
          success: false,
          message: 'A valid listingId is required.',
        });
      }
      filter.listingId = listingId;
    }

    const sortValue = String(sort || '').toLowerCase();
    const orderValue = String(order || '').toLowerCase();
    let direction = -1;
    if (
      orderValue === 'asc' ||
      orderValue === 'ascending' ||
      ['oldest', 'asc', 'createdat_asc', 'created_at_asc'].includes(sortValue)
    ) {
      direction = 1;
    } else if (
      orderValue === 'desc' ||
      orderValue === 'descending' ||
      ['newest', 'desc', '-createdat', 'createdat_desc'].includes(sortValue)
    ) {
      direction = -1;
    }

    const sortField = sortValue === 'updatedat' || sortValue === 'updated' || sortValue === 'updatedat_desc' || sortValue === 'updatedat_asc'
      ? 'updatedAt'
      : 'createdAt';
    const deals = await Deal.find(filter).sort({ [sortField]: direction }).lean();
    const enriched = await Promise.all(deals.map((d) => enrichDealNames(d)));
    return res.status(200).json({
      success: true,
      deals: enriched,
      total: enriched.length,
    });
  } catch (error) {
    console.error('listDeals failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load deals.',
    });
  }
};

export const getDeal = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return undefined;
    const deal = await Deal.findById(req.params.id);
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }
    if (!canAccessDeal(deal, req)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    const enriched = await enrichDealNames(deal);
    const missingDocuments = await getMissingRequiredDocuments(deal);
    enriched.missingDocuments = missingDocuments;
    enriched.latestDispute =
      deal.disputedAt || deal.disputeReason || deal.resolutionNote
        ? {
            reason: deal.disputeReason || null,
            disputedAt: deal.disputedAt || null,
            disputedBy: deal.disputedBy || null,
            resolutionNote: deal.resolutionNote || null,
          }
        : null;
    return res.status(200).json({ success: true, deal: enriched });
  } catch (error) {
    console.error('getDeal failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load deal.' });
  }
};

export const getDealByOffer = async (req, res) => {
  try {
    if (!validId(req.params.offerId, res, 'offerId')) return undefined;
    const deal = await Deal.findOne({ offerId: req.params.offerId });
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }
    if (!canAccessDeal(deal, req)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    const enriched = await enrichDealNames(deal);
    return res.status(200).json({ success: true, deal: enriched });
  } catch (error) {
    console.error('getDealByOffer failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load deal.' });
  }
};

const toDocumentJson = (doc) => (doc?.toObject ? doc.toObject() : doc);

export const getMissingRequiredDocuments = async (deal) => {
  if (!deal?._id) return [];
  try {
    const docs = await DealDocument.find({ dealId: deal._id })
      .select('type')
      .lean();
    const uploadedTypes = (docs || []).map((d) => d.type);
    const required = getRequiredDealDocuments(deal.listingMode);
    const uploadedSet = new Set(uploadedTypes);
    return required.filter((type) => !uploadedSet.has(type));
  } catch (error) {
    console.error('getMissingRequiredDocuments failed:', error?.message || error);
    return [];
  }
};

const tryAutoTransitionDeal = async (deal) => {
  if (!deal || deal.status !== 'documents_pending') return deal;
  const missing = await getMissingRequiredDocuments(deal);
  if (missing.length > 0) return deal;
  if (!canTransitionDeal(deal.status, 'in_progress', 'system')) return deal;
  try {
    deal.status = 'in_progress';
    if (typeof deal.save === 'function') await deal.save();
    else await Deal.updateOne({ _id: deal._id }, { $set: { status: 'in_progress' } });
    await DealStatusChange.create({
      dealId: deal._id,
      fromStatus: 'documents_pending',
      toStatus: 'in_progress',
      actorRole: 'system',
      actorId: null,
      reason: 'All required documents uploaded.',
    });
    try {
      await DealMilestone.create({
        dealId: deal._id,
        type: 'docs_uploaded',
        label: DEAL_MILESTONE_LABELS.docs_uploaded,
        occurredAt: new Date(),
        recordedBy: null,
        autoRecorded: true,
      });
    } catch (err) {
      console.error('DealMilestone create failed:', err?.message || err);
    }
  } catch (error) {
    console.error('tryAutoTransitionDeal failed:', error?.message || error);
  }
  return deal;
};

export const uploadDealDocument = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return undefined;

    const deal = await Deal.findById(req.params.id);
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }

    const isBuyer = String(deal.buyerId) === String(req.user._id);
    const isAgent = String(deal.agentId) === String(req.user._id);
    if (!isBuyer && !isAgent) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const type = req.body?.type;
    if (!DEAL_DOCUMENT_TYPES.includes(type)) {
      return res.status(400).json({
        success: false,
        message: `Invalid document type. Must be one of: ${DEAL_DOCUMENT_TYPES.join(', ')}.`,
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'A document file is required.',
      });
    }
    if (!req.file.size) {
      return res.status(400).json({
        success: false,
        message: 'Empty files are not allowed.',
      });
    }

    const count = await DealDocument.countDocuments({ dealId: deal._id });
    if (count >= MAX_DEAL_DOCUMENTS) {
      return res.status(400).json({
        success: false,
        message: `This deal already has the maximum of ${MAX_DEAL_DOCUMENTS} documents.`,
      });
    }

    let result;
    try {
      result = await uploadBufferToCloudinary(req.file.buffer, {
        folder: 'plotvista/deal-documents',
        resource_type: 'auto',
      });
    } catch (error) {
      console.error('Cloudinary deal document upload failed:', error?.message || error);
      return res.status(502).json({
        success: false,
        message: 'Failed to upload document.',
      });
    }
    if (!result?.secure_url || !result?.public_id) {
      return res.status(502).json({
        success: false,
        message: 'Failed to upload document.',
      });
    }

    const uploaderRole = isBuyer ? 'buyer' : 'agent';
    let doc;
    try {
      doc = await DealDocument.create({
        dealId: deal._id,
        uploadedBy: req.user._id,
        uploaderRole,
        type,
        filename: req.file.originalname,
        url: result.secure_url,
        publicId: result.public_id,
        mimeType: req.file.mimetype,
        size: req.file.size,
        status: 'uploaded',
      });
    } catch (error) {
      console.error('DealDocument create failed:', error?.message || error);
      // Clean up the orphaned Cloudinary asset.
      try {
        const cloudinary = (await import('../config/cloudinary.js')).default;
        const resourceType =
          req.file.mimetype === 'application/pdf' ? 'raw' : 'image';
        await cloudinary.uploader.destroy(result.public_id, {
          resource_type: resourceType,
        });
      } catch (cleanupError) {
        console.error('Cloudinary cleanup failed:', cleanupError?.message || cleanupError);
      }
      return res.status(500).json({
        success: false,
        message: 'Unable to save document metadata.',
      });
    }

    const otherPartyId = isBuyer ? deal.agentId : deal.buyerId;
    const listingTitle = await loadListingTitle(deal.listingId);
    const uploaderName = req.user?.name || (isBuyer ? 'Buyer' : 'Agent');
    notifySafely(otherPartyId, 'deal_document_uploaded', {
      dealId: String(deal._id),
      documentId: String(doc._id),
      type,
      filename: req.file.originalname,
      uploaderRole,
      listingTitle,
      status: deal.status,
      reason: null,
      uploaderName,
      otherPartyName: uploaderName,
      link: dealLink(String(deal._id)),
      message: `A ${type} document was uploaded for your deal.`,
    });

    await tryAutoTransitionDeal(deal);

    return res.status(201).json({
      success: true,
      document: toDocumentJson(doc),
    });
  } catch (error) {
    console.error('uploadDealDocument failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to upload document.',
    });
  }
};

export const deleteDealDocument = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return undefined;
    if (!validId(req.params.docId, res, 'docId')) return undefined;

    const deal = await Deal.findById(req.params.id);
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }

    const doc = await DealDocument.findById(req.params.docId);
    if (!doc || String(doc.dealId) !== String(deal._id)) {
      return res.status(404).json({ success: false, message: 'Document not found.' });
    }

    if (String(doc.uploadedBy) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the uploader can delete this document.',
      });
    }

    if (doc.publicId) {
      try {
        const cloudinary = (await import('../config/cloudinary.js')).default;
        const resourceType =
          doc.mimeType === 'application/pdf' ? 'raw' : 'image';
        await cloudinary.uploader.destroy(doc.publicId, {
          resource_type: resourceType,
        });
      } catch (error) {
        console.error('Cloudinary destroy failed:', error?.message || error);
      }
    }

    await DealDocument.deleteOne({ _id: doc._id });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('deleteDealDocument failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to delete document.',
    });
  }
};

export const listDealDocuments = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return undefined;

    const deal = await Deal.findById(req.params.id);
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }
    if (!canAccessDeal(deal, req)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const docs = await DealDocument.find({ dealId: deal._id })
      .sort({ createdAt: 1 })
      .lean();

    const documents = (docs || []).map((d) => ({
      _id: d._id,
      dealId: d.dealId,
      uploadedBy: d.uploadedBy,
      uploaderRole: d.uploaderRole,
      type: d.type,
      filename: d.filename,
      url: d.url,
      mimeType: d.mimeType,
      size: d.size,
      status: d.status,
      uploadedAt: d.createdAt,
    }));

    const missingDocuments = await getMissingRequiredDocuments(deal);
    return res.status(200).json({
      success: true,
      documents,
      total: documents.length,
      missingDocuments,
    });
  } catch (error) {
    console.error('listDealDocuments failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load documents.',
    });
  }
};

const actorRoleFor = (req) =>
  req.user?.role === 'admin'
    ? 'admin'
    : req.user?.role === 'seller'
      ? 'agent'
      : 'buyer';

const notifyDealParties = (deal, eventType, payload, includeAdmins = false) => {
  notifySafely(deal.buyerId, eventType, payload);
  notifySafely(deal.agentId, eventType, payload);
  if (includeAdmins) {
    User.find({ role: 'admin' })
      .select('_id')
      .lean()
      .then((admins) => {
        (admins || []).forEach((a) => {
          if (a?._id) notifySafely(a._id, eventType, payload);
        });
      })
      .catch(() => undefined);
  }
};

export const transitionDeal = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return undefined;
    const deal = await Deal.findById(req.params.id);
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }
    if (!canAccessDeal(deal, req)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const to = req.body?.to;
    if (!DEAL_STATUSES.includes(to)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${DEAL_STATUSES.join(', ')}.`,
      });
    }

    const actorRole = actorRoleFor(req);
    const transition = getDealTransition(deal.status, to, actorRole);
    if (!transition) {
      // Distinguish actor mismatch (403) from invalid transition (400).
      const anyTransition = DEAL_TRANSITIONS.some(
        (row) => row.fromStatus === deal.status && row.toStatus === to,
      );
      if (anyTransition) {
        return res.status(403).json({
          success: false,
          message: 'You are not allowed to perform this transition.',
        });
      }
      return res.status(400).json({
        success: false,
        message: `Cannot transition from '${deal.status}' to '${to}'.`,
      });
    }

    const reason =
      typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    if (transition.requiresReason && !reason) {
      return res.status(400).json({
        success: false,
        message: 'reason is required for this transition.',
      });
    }

    const from = deal.status;
    if (to === 'disputed') {
      deal.disputeReason = reason || deal.disputeReason;
      deal.disputedAt = new Date();
      deal.disputedBy = req.user._id;
    }
    if (to === 'cancelled' || to === 'in_progress') {
      // store reason in resolutionNote for cancelled/return
      if (reason) deal.resolutionNote = reason;
    }

    deal.status = to;
    if (typeof deal.save === 'function') await deal.save();

    await DealStatusChange.create({
      dealId: deal._id,
      fromStatus: from,
      toStatus: to,
      actorRole,
      actorId: req.user._id,
      reason: reason || null,
    });

    if (to === 'completed') {
      try {
        await DealMilestone.create({
          dealId: deal._id,
          type: 'completed',
          label: DEAL_MILESTONE_LABELS.completed,
          occurredAt: new Date(),
          recordedBy: null,
          autoRecorded: true,
        });
      } catch (err) {
        console.error('DealMilestone create failed:', err?.message || err);
      }
    }

    const listingTitle = await loadListingTitle(deal.listingId);
    const buyerName = (await loadUserName(deal.buyerId)) || 'Buyer';
    const agentName = (await loadUserName(deal.agentId)) || 'Agent';
    const actorName = req.user?.name || null;
    const payload = {
      dealId: String(deal._id),
      listingTitle,
      status: to,
      fromStatus: from,
      toStatus: to,
      reason: reason || null,
      actorName,
      buyerName,
      agentName,
      otherPartyName:
        String(deal.buyerId) === String(req.user._id) ? agentName : buyerName,
      link: dealLink(String(deal._id)),
      message: `Deal status changed from ${from} to ${to}.`,
    };

    let eventType = 'deal_status_changed';
    if (to === 'cancelled') eventType = 'deal_cancelled';
    else if (to === 'disputed') eventType = 'deal_disputed';
    else if (to === 'completed') eventType = 'deal_completed';

    if (to === 'disputed') {
      // Parties get deal_disputed; admins get deal_disputed_admin.
      const otherPartyId =
        String(deal.buyerId) === String(req.user._id)
          ? deal.agentId
          : deal.buyerId;
      notifySafely(otherPartyId, 'deal_disputed', payload);
      notifySafely(req.user._id, 'deal_disputed', payload);
      const adminPayload = {
        ...payload,
        link: `${FRONTEND_URL}/admin/deals/${deal._id}`,
      };
      User.find({ role: 'admin' })
        .select('_id')
        .lean()
        .then((admins) => {
          (admins || []).forEach((a) => {
            if (a?._id) notifySafely(a._id, 'deal_disputed_admin', adminPayload);
          });
        })
        .catch(() => undefined);
    } else {
      const otherPartyId =
        String(deal.buyerId) === String(req.user._id)
          ? deal.agentId
          : deal.buyerId;
      notifySafely(otherPartyId, eventType, payload);
    }

    const enriched = await enrichDealNames(deal);
    enriched.missingDocuments = await getMissingRequiredDocuments(deal);
    return res.status(200).json({ success: true, deal: enriched });
  } catch (error) {
    console.error('transitionDeal failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to transition deal.',
    });
  }
};

export const confirmCompletion = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return undefined;
    const deal = await Deal.findById(req.params.id);
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }
    if (!canAccessDeal(deal, req)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }
    if (deal.status !== 'in_progress') {
      return res.status(400).json({
        success: false,
        message: `Deal cannot be completed from status '${deal.status}'.`,
      });
    }

    const actorRole = actorRoleFor(req);
    if (actorRole !== 'buyer' && actorRole !== 'agent') {
      return res.status(403).json({
        success: false,
        message: 'Only deal participants can confirm completion.',
      });
    }

    const now = new Date();
    if (actorRole === 'buyer') deal.buyerCompletedAt = now;
    else deal.agentCompletedAt = now;
    if (typeof deal.save === 'function') await deal.save();

    let completed = false;
    if (deal.buyerCompletedAt && deal.agentCompletedAt) {
      const from = deal.status;
      deal.status = 'completed';
      if (typeof deal.save === 'function') await deal.save();
      await DealStatusChange.create({
        dealId: deal._id,
        fromStatus: from,
        toStatus: 'completed',
        actorRole,
        actorId: req.user._id,
        reason: 'Both parties confirmed completion.',
      });
      completed = true;
      try {
        await DealMilestone.create({
          dealId: deal._id,
          type: 'completed',
          label: DEAL_MILESTONE_LABELS.completed,
          occurredAt: new Date(),
          recordedBy: null,
          autoRecorded: true,
        });
      } catch (err) {
        console.error('DealMilestone create failed:', err?.message || err);
      }
      const listingTitle = await loadListingTitle(deal.listingId);
      const buyerName = (await loadUserName(deal.buyerId)) || 'Buyer';
      const agentName = (await loadUserName(deal.agentId)) || 'Agent';
      const payload = {
        dealId: String(deal._id),
        listingTitle,
        status: 'completed',
        reason: 'Both parties confirmed completion.',
        buyerName,
        agentName,
        otherPartyName: buyerName === req.user?.name ? agentName : buyerName,
        link: dealLink(String(deal._id)),
        message: 'Deal completed.',
      };
      notifySafely(deal.buyerId, 'deal_completed', payload);
      notifySafely(deal.agentId, 'deal_completed', payload);
    }

    const enriched = await enrichDealNames(deal);
    enriched.missingDocuments = await getMissingRequiredDocuments(deal);
    return res.status(200).json({
      success: true,
      completed,
      deal: enriched,
    });
  } catch (error) {
    console.error('confirmCompletion failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to confirm completion.',
    });
  }
};

export const resolveDispute = async (req, res) => {
  try {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only admins can resolve disputes.',
      });
    }
    if (!validId(req.params.id, res)) return undefined;
    const deal = await Deal.findById(req.params.id);
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }
    if (deal.status !== 'disputed') {
      return res.status(400).json({
        success: false,
        message: `Deal is not disputed (status: ${deal.status}).`,
      });
    }

    const resolution = req.body?.resolution;
    if (!['return_to_progress', 'cancel'].includes(resolution)) {
      return res.status(400).json({
        success: false,
        message: "resolution must be 'return_to_progress' or 'cancel'.",
      });
    }
    const note =
      typeof req.body?.note === 'string' ? req.body.note.trim() : '';
    if (!note) {
      return res.status(400).json({
        success: false,
        message: 'note is required.',
      });
    }

    const to =
      resolution === 'return_to_progress' ? 'in_progress' : 'cancelled';
    if (!canTransitionDeal('disputed', to, 'admin')) {
      return res.status(400).json({
        success: false,
        message: `Cannot transition from 'disputed' to '${to}'.`,
      });
    }

    const from = deal.status;
    deal.status = to;
    deal.resolutionNote = note;
    if (typeof deal.save === 'function') await deal.save();

    await DealStatusChange.create({
      dealId: deal._id,
      fromStatus: from,
      toStatus: to,
      actorRole: 'admin',
      actorId: req.user._id,
      reason: note,
    });

    await AdminDecision.create({
      actorId: req.user._id,
      action: 'resolve_dispute',
      targetType: 'deal',
      targetId: deal._id,
      note,
      meta: { resolution },
    });

    const listingTitle = await loadListingTitle(deal.listingId);
    const buyerName = (await loadUserName(deal.buyerId)) || 'Buyer';
    const agentName = (await loadUserName(deal.agentId)) || 'Agent';
    const payload = {
      dealId: String(deal._id),
      listingTitle,
      status: to,
      fromStatus: from,
      toStatus: to,
      reason: note,
      note,
      buyerName,
      agentName,
      otherPartyName: buyerName,
      link: dealLink(String(deal._id)),
      message:
        resolution === 'return_to_progress'
          ? 'Your deal dispute was resolved and the deal is back in progress.'
          : 'Your deal dispute was resolved and the deal was cancelled.',
    };
    notifySafely(deal.buyerId, 'deal_dispute_resolved', payload);
    notifySafely(deal.agentId, 'deal_dispute_resolved', payload);

    const enriched = await enrichDealNames(deal);
    enriched.missingDocuments = await getMissingRequiredDocuments(deal);
    return res.status(200).json({ success: true, deal: enriched });
  } catch (error) {
    console.error('resolveDispute failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to resolve dispute.',
    });
  }
};

export const createDealMilestone = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return undefined;
    const deal = await Deal.findById(req.params.id);
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }
    const isBuyer = String(deal.buyerId) === String(req.user._id);
    const isAgent = String(deal.agentId) === String(req.user._id);
    if (!isBuyer && !isAgent) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const type = req.body?.type;
    if (!DEAL_MILESTONE_TYPES.includes(type)) {
      return res.status(400).json({
        success: false,
        message: `Invalid milestone type. Must be one of: ${DEAL_MILESTONE_TYPES.join(', ')}.`,
      });
    }
    if (!isManualMilestoneType(type)) {
      return res.status(400).json({
        success: false,
        message: `Milestone type '${type}' is auto-recorded and cannot be added manually.`,
      });
    }

    let occurredAt = new Date();
    if (req.body?.occurredAt) {
      const parsed = new Date(req.body.occurredAt);
      if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'occurredAt must be a valid date.',
        });
      }
      occurredAt = parsed;
    }

    const label =
      typeof req.body?.label === 'string' && req.body.label.trim()
        ? req.body.label.trim()
        : DEAL_MILESTONE_LABELS[type] || type;
    const notes =
      typeof req.body?.notes === 'string' ? req.body.notes.trim() || null : null;

    let amount = null;
    if (req.body?.amount !== undefined && req.body?.amount !== null && req.body?.amount !== '') {
      const parsedAmount = Number(req.body.amount);
      if (!Number.isFinite(parsedAmount) || parsedAmount < 0) {
        return res.status(400).json({
          success: false,
          message: 'amount must be a number greater than or equal to 0.',
        });
      }
      amount = parsedAmount;
    }
    if (type === 'deposit_paid' && amount === null && deal.depositAmount != null) {
      amount = deal.depositAmount;
    }
    const reference =
      typeof req.body?.reference === 'string'
        ? req.body.reference.trim() || null
        : null;

    const milestone = await DealMilestone.create({
      dealId: deal._id,
      type,
      label,
      occurredAt,
      recordedBy: req.user._id,
      notes,
      amount,
      reference,
      autoRecorded: false,
    });

    const otherPartyId =
      String(deal.buyerId) === String(req.user._id)
        ? deal.agentId
        : deal.buyerId;
    const listingTitle = await loadListingTitle(deal.listingId);
    notifySafely(otherPartyId, 'deal_milestone_recorded', {
      dealId: String(deal._id),
      milestoneId: String(milestone._id),
      type,
      label,
      amount,
      reference,
      listingTitle,
      status: deal.status,
      reason: null,
      otherPartyName: req.user?.name || null,
      link: dealLink(String(deal._id)),
      message: `Milestone recorded: ${label}.`,
    });

    return res.status(201).json({
      success: true,
      milestone: milestone.toObject ? milestone.toObject() : milestone,
    });
  } catch (error) {
    console.error('createDealMilestone failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to record milestone.',
    });
  }
};

export const deleteDealMilestone = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return undefined;
    if (!validId(req.params.milestoneId, res, 'milestoneId')) return undefined;

    const deal = await Deal.findById(req.params.id);
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }
    if (!canAccessDeal(deal, req)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const milestone = await DealMilestone.findById(req.params.milestoneId);
    if (!milestone || String(milestone.dealId) !== String(deal._id)) {
      return res.status(404).json({ success: false, message: 'Milestone not found.' });
    }
    if (milestone.autoRecorded) {
      return res.status(400).json({
        success: false,
        message: 'Auto-recorded milestones cannot be deleted.',
      });
    }
    if (
      String(milestone.recordedBy) !== String(req.user._id) &&
      req.user?.role !== 'admin'
    ) {
      return res.status(403).json({
        success: false,
        message: 'Only the recorder or an admin can delete this milestone.',
      });
    }

    await DealMilestone.deleteOne({ _id: milestone._id });
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('deleteDealMilestone failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to delete milestone.',
    });
  }
};

export const getDealTimeline = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return undefined;
    const deal = await Deal.findById(req.params.id);
    if (!deal) {
      return res.status(404).json({ success: false, message: 'Deal not found.' });
    }
    if (!canAccessDeal(deal, req)) {
      return res.status(403).json({ success: false, message: 'Access denied.' });
    }

    const milestones = await DealMilestone.find({ dealId: deal._id })
      .sort({ occurredAt: 1 })
      .lean();
    return res.status(200).json({
      success: true,
      milestones: milestones || [],
      total: (milestones || []).length,
    });
  } catch (error) {
    console.error('getDealTimeline failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load timeline.',
    });
  }
};
