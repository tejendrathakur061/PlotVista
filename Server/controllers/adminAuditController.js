import mongoose from 'mongoose';
import User from '../models/User.js';
import Property from '../models/Property.js';
import Report from '../models/Report.js';
import Review from '../models/Review.js';
import Deal from '../models/Deal.js';
import DuplicateSuggestion from '../models/DuplicateSuggestion.js';
import SellerVerification from '../models/SellerVerification.js';
import Message from '../models/Message.js';
import AdminDecision from '../models/AdminDecision.js';

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const validId = (id) => mongoose.isValidObjectId(id);

const toId = (value) => (value ? String(value) : null);

const labelsFor = async (decisions) => {
  const byType = new Map();
  for (const decision of decisions) {
    const key = String(decision.targetType || '').toLowerCase();
    if (!byType.has(key)) byType.set(key, new Set());
    if (decision.targetId) byType.get(key).add(String(decision.targetId));
  }

  const labelMap = new Map();

  const addLabels = (type, docs, pick) => {
    for (const doc of docs || []) {
      labelMap.set(`${type}:${String(doc._id)}`, pick(doc));
    }
  };

  const userTypes = ['user'];
  for (const type of userTypes) {
    const ids = [...(byType.get(type) || [])];
    if (ids.length === 0) continue;
    const docs = await User.find({ _id: { $in: ids } }).select('name').lean();
    addLabels(type, docs, (doc) => doc.name || null);
  }

  const listingIds = [...(byType.get('listing') || [])];
  if (listingIds.length > 0) {
    const docs = await Property.find({ _id: { $in: listingIds } }).select('title').lean();
    addLabels('listing', docs, (doc) => doc.title || null);
  }

  const reviewIds = [...(byType.get('review') || [])];
  if (reviewIds.length > 0) {
    const docs = await Review.find({ _id: { $in: reviewIds } }).select('comment rating').lean();
    addLabels('review', docs, (doc) => doc.comment || `Rating ${doc.rating || ''}`.trim());
  }

  const reportIds = [...(byType.get('report') || [])];
  if (reportIds.length > 0) {
    const docs = await Report.find({ _id: { $in: reportIds } }).select('reason').lean();
    addLabels('report', docs, (doc) => doc.reason || null);
  }

  const dealIds = [...(byType.get('deal') || [])];
  if (dealIds.length > 0) {
    const docs = await Deal.find({ _id: { $in: dealIds } }).select('listingId').lean();
    const listingIdsForDeals = docs.map((doc) => doc.listingId).filter(Boolean);
    const listings = listingIdsForDeals.length
      ? await Property.find({ _id: { $in: listingIdsForDeals } }).select('title').lean()
      : [];
    const listingTitleById = new Map(listings.map((doc) => [String(doc._id), doc.title]));
    addLabels('deal', docs, (doc) => listingTitleById.get(String(doc.listingId)) || `Deal ${String(doc._id)}`);
  }

  const duplicateIds = [...(byType.get('duplicate') || byType.get('duplicate_suggestion') || [])];
  if (duplicateIds.length > 0) {
    const docs = await DuplicateSuggestion.find({ _id: { $in: duplicateIds } })
      .select('listingIds')
      .lean();
    addLabels('duplicate', docs, (doc) => `Duplicate suggestion (${(doc.listingIds || []).length} listings)`);
    addLabels('duplicate_suggestion', docs, (doc) => `Duplicate suggestion (${(doc.listingIds || []).length} listings)`);
  }

  const verificationIds = [...(byType.get('verification') || [])];
  if (verificationIds.length > 0) {
    const docs = await SellerVerification.find({ _id: { $in: verificationIds } })
      .populate('userId', 'name')
      .lean();
    addLabels('verification', docs, (doc) => doc.userId?.name || 'Seller verification');
  }

  const messageIds = [...(byType.get('message') || [])];
  if (messageIds.length > 0) {
    const docs = await Message.find({ _id: { $in: messageIds } }).select('body').lean();
    addLabels('message', docs, (doc) => (doc.body ? String(doc.body).slice(0, 80) : null));
  }

  const offerIds = [...(byType.get('offer') || [])];
  if (offerIds.length > 0) {
    const { default: Offer } = await import('../models/Offer.js');
    const docs = await Offer.find({ _id: { $in: offerIds } }).select('offerAmount currency').lean();
    addLabels('offer', docs, (doc) => `${doc.offerAmount || ''} ${doc.currency || ''}`.trim() || null);
  }

  return labelMap;
};

export const listAuditTrail = async (req, res) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Only admins can view the audit trail.' });
  }

  try {
    const {
      actorId,
      action,
      targetType,
      targetId,
      dateFrom,
      dateTo,
      search,
      page = 1,
      pageSize,
      sort,
    } = req.query || {};

    const pageNum = Math.max(1, Number(page) || 1);
    const requestedLimit = Number(pageSize || 20);
    const pageLimit = Math.min(100, Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : 20));
    const skip = (pageNum - 1) * pageLimit;

    const filter = {};

    if (actorId) {
      const actorTerm = String(actorId).trim();
      if (validId(actorTerm)) {
        filter.actorId = actorTerm;
      } else {
        const users = await User.find({
          $or: [
            { name: { $regex: actorTerm, $options: 'i' } },
            { userName: { $regex: actorTerm, $options: 'i' } },
            { email: { $regex: actorTerm, $options: 'i' } },
          ],
        })
          .select('_id')
          .lean();
        filter.actorId = { $in: users.map((user) => user._id) };
      }
    }

    if (action) {
      const requestedAction = String(action).trim();
      const actionAliases = {
        deal_dispute_resolved: ['resolve_dispute', 'deal_dispute_resolved'],
      };
      const aliased = actionAliases[requestedAction.toLowerCase()];
      filter.action = aliased ? { $in: aliased } : requestedAction;
    }

    if (targetType) {
      const type = String(targetType).trim();
      filter.targetType = { $regex: `^${escapeRegex(type)}$`, $options: 'i' };
    }

    if (targetId) {
      const id = String(targetId).trim();
      if (validId(id)) {
        filter.targetId = id;
      }
    }

    const fromDate = dateFrom;
    const toDate = dateTo;
    if (fromDate) {
      const d = new Date(fromDate);
      if (Number.isFinite(d.getTime())) {
        filter.createdAt = { ...(filter.createdAt || {}), $gte: d };
      }
    }
    if (toDate) {
      const d = new Date(toDate);
      if (Number.isFinite(d.getTime())) {
        filter.createdAt = { ...(filter.createdAt || {}), $lte: d };
      }
    }

    const searchTerm = typeof search === 'string' ? search.trim() : '';
    if (searchTerm) {
      const term = escapeRegex(searchTerm);
      const matchingActors = await User.find({
        $or: [
          { name: { $regex: searchTerm, $options: 'i' } },
          { userName: { $regex: searchTerm, $options: 'i' } },
          { email: { $regex: searchTerm, $options: 'i' } },
        ],
      })
        .select('_id')
        .lean();

      const orConditions = [
        { note: { $regex: term, $options: 'i' } },
        { actorId: { $in: matchingActors.map((user) => user._id) } },
      ];
      if (validId(searchTerm)) {
        orConditions.splice(1, 0, { targetId: searchTerm });
      }
      filter.$or = orConditions;
    }

    const sortDirection =
      String(sort || '').toLowerCase() === 'oldest' ||
      String(sort || '').toLowerCase() === 'asc' ||
      String(sort || '').toLowerCase() === 'createdat_asc'
        ? 1
        : -1;

    const [decisions, total] = await Promise.all([
      AdminDecision.find(filter)
        .sort({ createdAt: sortDirection })
        .skip(skip)
        .limit(pageLimit)
        .populate('actorId', 'name email')
        .lean(),
      AdminDecision.countDocuments(filter),
    ]);

    const labelMap = await labelsFor(decisions);

    const items = decisions.map((decision) => {
      const typeKey = String(decision.targetType || '').toLowerCase();
      const idKey = `${typeKey}:${String(decision.targetId)}`;
      return {
        id: String(decision._id),
        actorId: decision.actorId?._id ? String(decision.actorId._id) : toId(decision.actorId),
        actorName: decision.actorId?.name || null,
        action: decision.action,
        targetType: decision.targetType,
        targetId: toId(decision.targetId),
        targetLabel: labelMap.get(idKey) || null,
        reason: decision.note || null,
        metadata: decision.meta || null,
        createdAt: decision.createdAt,
      };
    });

    return res.status(200).json({
      success: true,
      items,
      total,
      page: pageNum,
      pageSize: pageLimit,
    });
  } catch (error) {
    console.error('List audit trail failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load audit trail.' });
  }
};

const csvEscape = (value) => {
  if (value === null || value === undefined) return '';
  const text = typeof value === 'string' ? value : String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
};

const labelCache = new Map();

const resolveOneLabel = async (type, id) => {
  const key = `${String(type || '').toLowerCase()}:${String(id)}`;
  if (labelCache.has(key)) return labelCache.get(key);
  const normalizedType = String(type || '').toLowerCase();
  let label = null;
  try {
    if (normalizedType === 'user') {
      const doc = await User.findById(id).select('name').lean();
      label = doc?.name || null;
    } else if (normalizedType === 'listing') {
      const doc = await Property.findById(id).select('title').lean();
      label = doc?.title || null;
    } else if (normalizedType === 'review') {
      const doc = await Review.findById(id).select('comment rating').lean();
      label = doc?.comment || (doc?.rating ? `Rating ${doc.rating}` : null);
    } else if (normalizedType === 'report') {
      const doc = await Report.findById(id).select('reason').lean();
      label = doc?.reason || null;
    } else if (normalizedType === 'deal') {
      const doc = await Deal.findById(id).select('listingId').lean();
      if (doc?.listingId) {
        const listing = await Property.findById(doc.listingId).select('title').lean();
        label = listing?.title || `Deal ${String(id)}`;
      } else {
        label = `Deal ${String(id)}`;
      }
    } else if (normalizedType === 'duplicate' || normalizedType === 'duplicate_suggestion') {
      const doc = await DuplicateSuggestion.findById(id).select('listingIds').lean();
      label = doc ? `Duplicate suggestion (${(doc.listingIds || []).length} listings)` : null;
    } else if (normalizedType === 'verification') {
      const doc = await SellerVerification.findById(id).populate('userId', 'name').lean();
      label = doc?.userId?.name || 'Seller verification';
    } else if (normalizedType === 'message') {
      const doc = await Message.findById(id).select('body').lean();
      label = doc?.body ? String(doc.body).slice(0, 80) : null;
    }
  } catch {
    label = null;
  }
  labelCache.set(key, label);
  return label;
};

export const exportAuditTrail = async (req, res) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Only admins can export the audit trail.' });
  }

  try {
    const { AUDIT_EXPORT_MAX_ROWS } = await import('../config/audit.js');

    const {
      actorId,
      action,
      targetType,
      targetId,
      dateFrom,
      dateTo,
      search,
    } = req.query || {};

    const filter = {};

    if (actorId) {
      const actorTerm = String(actorId).trim();
      if (mongoose.isValidObjectId(actorTerm)) {
        filter.actorId = actorTerm;
      } else {
        const users = await User.find({
          $or: [
            { name: { $regex: actorTerm, $options: 'i' } },
            { userName: { $regex: actorTerm, $options: 'i' } },
            { email: { $regex: actorTerm, $options: 'i' } },
          ],
        })
          .select('_id')
          .lean();
        filter.actorId = { $in: users.map((user) => user._id) };
      }
    }

    if (action) {
      const requestedAction = String(action).trim();
      const actionAliases = {
        deal_dispute_resolved: ['resolve_dispute', 'deal_dispute_resolved'],
      };
      const aliased = actionAliases[requestedAction.toLowerCase()];
      filter.action = aliased ? { $in: aliased } : requestedAction;
    }

    if (targetType) {
      const type = String(targetType).trim();
      filter.targetType = { $regex: `^${escapeRegex(type)}$`, $options: 'i' };
    }

    if (targetId) {
      const id = String(targetId).trim();
      if (mongoose.isValidObjectId(id)) {
        filter.targetId = id;
      }
    }

    if (dateFrom) {
      const d = new Date(dateFrom);
      if (Number.isFinite(d.getTime())) {
        filter.createdAt = { ...(filter.createdAt || {}), $gte: d };
      }
    }
    if (dateTo) {
      const d = new Date(dateTo);
      if (Number.isFinite(d.getTime())) {
        filter.createdAt = { ...(filter.createdAt || {}), $lte: d };
      }
    }

    const searchTerm = typeof search === 'string' ? search.trim() : '';
    if (searchTerm) {
      const term = escapeRegex(searchTerm);
      const matchingActors = await User.find({
        $or: [
          { name: { $regex: searchTerm, $options: 'i' } },
          { userName: { $regex: searchTerm, $options: 'i' } },
          { email: { $regex: searchTerm, $options: 'i' } },
        ],
      })
        .select('_id')
        .lean();

      const orConditions = [
        { note: { $regex: term, $options: 'i' } },
        { actorId: { $in: matchingActors.map((user) => user._id) } },
      ];
      if (validId(searchTerm)) {
        orConditions.splice(1, 0, { targetId: searchTerm });
      }
      filter.$or = orConditions;
    }

    const total = await AdminDecision.countDocuments(filter);
    if (total > AUDIT_EXPORT_MAX_ROWS) {
      return res.status(400).json({
        success: false,
        message: `Query matches ${total} rows, which exceeds the maximum export size of ${AUDIT_EXPORT_MAX_ROWS}. Narrow your filters.`,
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename=audit-${today}.csv`);

    const header = [
      'id',
      'createdAt',
      'actorName',
      'actorEmail',
      'action',
      'targetType',
      'targetId',
      'targetLabel',
      'reason',
      'metadata',
    ].join(',');
    res.write(`${header}\n`);

    const cursor = AdminDecision.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .populate('actorId', 'name email')
      .cursor();

    let rowCount = 0;
    for await (const doc of cursor) {
      const decision = doc?.toObject ? doc.toObject() : doc;
      const label = await resolveOneLabel(decision.targetType, decision.targetId);
      const row = [
        csvEscape(decision._id ? String(decision._id) : ''),
        csvEscape(decision.createdAt ? new Date(decision.createdAt).toISOString() : ''),
        csvEscape(decision.actorId?.name || ''),
        csvEscape(decision.actorId?.email || ''),
        csvEscape(decision.action || ''),
        csvEscape(decision.targetType || ''),
        csvEscape(decision.targetId ? String(decision.targetId) : ''),
        csvEscape(label || ''),
        csvEscape(decision.note || ''),
        csvEscape(JSON.stringify(decision.meta ?? null)),
      ].join(',');
      const ok = res.write(`${row}\n`);
      if (!ok) {
        await new Promise((resolve) => res.once('drain', resolve));
      }
      rowCount += 1;
    }

    res.end();

    try {
      await AdminDecision.create({
        actorId: req.user._id,
        action: 'audit_exported',
        targetType: 'audit',
        targetId: req.user._id,
        note: 'Audit trail exported to CSV.',
        meta: {
          filters: req.query || {},
          rowCount,
        },
      });
    } catch (error) {
      console.error('Audit export log failed:', error?.message || error);
    }
  } catch (error) {
    console.error('Audit export failed:', error?.message || error);
    if (!res.headersSent) {
      return res.status(500).json({ success: false, message: 'Unable to export audit trail.' });
    }
    res.end();
  }
};
