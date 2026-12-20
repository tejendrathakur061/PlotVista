import Property from '../models/Property.js';
import Review from '../models/Review.js';
import Report from '../models/Report.js';
import User from '../models/User.js';
import {
  MODERATION_QUEUE_TYPES,
  MODERATION_DEFAULT_PAGE_SIZE,
  MODERATION_MAX_PAGE_SIZE,
  MODERATION_TYPE_FLAGS,
} from '../config/moderationQueue.js';

const toId = (value) => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  if (typeof value.toString === 'function') return value.toString();
  return null;
};

const excerpt = (value, max = 160) => {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
};

const safeDate = (value) => {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
};

const safePopulate = async (query, populateSpec) => {
  if (!query) return [];
  if (typeof query.populate === 'function') {
    try {
      const populated = query.populate(populateSpec);
      if (populated && typeof populated.lean === 'function') {
        return await populated.lean();
      }
      if (Array.isArray(populated)) return populated;
      return await populated;
    } catch {
      // Fall through to unpopulated handling.
    }
  }
  if (typeof query.lean === 'function') return await query.lean();
  if (Array.isArray(query)) return query;
  return await query;
};

const fetchDocs = async (model, filter) => {
  try {
    return await safePopulate(model.find(filter), undefined);
  } catch {
    return [];
  }
};

const userShape = (user) => {
  if (!user) return null;
  return {
    id: toId(user),
    name: user.name || user.userName || null,
    email: user.email || null,
  };
};

const listingReason = (doc) => doc.scamFlagReason || 'scam';

const matchesReason = (item, reasonFilter) => {
  if (!reasonFilter) return true;
  const itemReason = String(item.reason || '').toLowerCase();
  const filter = String(reasonFilter).toLowerCase();
  if (item.targetType === 'listing' && filter === 'scam') return true;
  if (item.targetType === 'review' && filter === 'flagged') return true;
  return itemReason === filter || itemReason.includes(filter);
};

const matchesSearch = (item, search) => {
  if (!search) return true;
  const term = String(search).toLowerCase();
  const haystack = [
    item.reason,
    item.context?.title,
    item.context?.body,
    item.context?.targetOwner?.name,
    item.reportedBy?.name,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  return haystack.includes(term);
};

const matchesDateRange = (item, from, to) => {
  const created = safeDate(item.createdAt);
  if (!created) return true;
  if (from && created < from) return false;
  if (to && created > to) return false;
  return true;
};

const normalizeListing = (doc) => {
  const owner = userShape(doc.sellerId);
  const createdAt = safeDate(doc.scamFlagComputedAt || doc.updatedAt || doc.createdAt);
  return {
    id: toId(doc),
    targetType: 'listing',
    targetId: toId(doc),
    reason: listingReason(doc),
    reportedBy: null,
    createdAt,
    context: {
      title: doc.title || null,
      body: excerpt(doc.description, 160),
      link: `/listings/${toId(doc)}`,
      targetOwner: owner,
    },
  };
};

const normalizeReview = (doc) => {
  const owner = userShape(doc.agentId);
  const listing = doc.listingId && typeof doc.listingId === 'object' ? doc.listingId : null;
  const title = listing?.title ? `Review on ${listing.title}` : 'Review';
  const createdAt = safeDate(doc.flaggedAt || doc.updatedAt || doc.createdAt);
  return {
    id: toId(doc),
    targetType: 'review',
    targetId: toId(doc),
    reason: doc.flaggedReason || 'flagged',
    reportedBy: null,
    createdAt,
    context: {
      title,
      body: excerpt(doc.body, 160),
      link: listing ? `/listings/${toId(listing)}` : `/reviews/${toId(doc)}`,
      targetOwner: owner,
    },
  };
};

const resolveReportContext = async (report) => {
  let title = null;
  let body = null;
  let link = null;
  let owner = null;

  try {
    if (report.targetType === 'listing') {
      const listing = await Property.findById(report.targetId)
        .select('title description sellerId')
        .populate('sellerId', 'name email')
        .lean();
      if (listing) {
        title = listing.title || null;
        body = excerpt(listing.description, 160);
        link = `/listings/${toId(listing)}`;
        owner = userShape(listing.sellerId);
      }
    } else if (report.targetType === 'user') {
      const user = await User.findById(report.targetId).select('name userName email').lean();
      if (user) {
        title = user.name || user.userName || null;
        link = `/users/${toId(user)}`;
        owner = userShape(user);
      }
    } else if (report.targetType === 'review') {
      const review = await Review.findById(report.targetId)
        .populate('agentId', 'name email')
        .populate('listingId', 'title')
        .lean();
      if (review) {
        title = review.listingId?.title ? `Review on ${review.listingId.title}` : 'Review';
        body = excerpt(review.body, 160);
        link = review.listingId ? `/listings/${toId(review.listingId)}` : `/reviews/${toId(review)}`;
        owner = userShape(review.agentId);
      }
    } else if (report.targetType === 'message') {
      title = 'Message';
      link = report.targetId ? `/messages/${toId(report.targetId)}` : null;
    }
  } catch {
    // Keep partial context.
  }

  if (!title) title = report.details || report.reason || report.targetType;
  if (!body) body = excerpt(report.details, 160);

  return { title, body, link, targetOwner: owner };
};

const normalizeReport = async (report) => {
  const reporter = userShape(report.reporterId);
  const context = await resolveReportContext(report);
  return {
    id: toId(report),
    targetType: report.targetType,
    targetId: toId(report.targetId),
    reason: report.reason,
    reportedBy: reporter,
    createdAt: safeDate(report.createdAt),
    context: {
      title: context.title,
      body: context.body,
      link: context.link,
      targetOwner: context.targetOwner,
    },
  };
};

export const getModerationQueue = async (req, res) => {
  try {
    const {
      targetType,
      status,
      reason,
      search,
      dateFrom,
      dateTo,
      startDate,
      endDate,
      from,
      to,
      page = 1,
      limit,
      pageSize,
    } = req.query || {};

    const enabledTypes = MODERATION_QUEUE_TYPES.filter(
      (type) => MODERATION_TYPE_FLAGS[type] !== false,
    );

    const pageNum = Math.max(1, Number(page) || 1);
    const requestedLimit = Number(limit || pageSize || MODERATION_DEFAULT_PAGE_SIZE);
    const pageLimit = Math.min(
      MODERATION_MAX_PAGE_SIZE,
      Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : MODERATION_DEFAULT_PAGE_SIZE),
    );

    const fromDate = safeDate(dateFrom || startDate || from);
    const toDate = safeDate(dateTo || endDate || to);

    // Collect base moderation items.
    const items = [];

    if (enabledTypes.includes('listing')) {
      const docs = await safePopulate(
        Property.find({ scamFlagged: true, stage: 'pending_review' }),
        'sellerId',
      );
      for (const doc of docs || []) {
        if (status && status !== 'pending_review') continue;
        const item = normalizeListing(doc);
        if (matchesReason(item, reason) && matchesSearch(item, search) && matchesDateRange(item, fromDate, toDate)) {
          items.push(item);
        }
      }
    }

    if (enabledTypes.includes('review')) {
      const docs = await safePopulate(
        Review.find({ status: 'flagged' }),
        ['agentId', 'reviewerId', 'listingId'],
      );
      for (const doc of docs || []) {
        if (status && status !== 'flagged') continue;
        const item = normalizeReview(doc);
        if (matchesReason(item, reason) && matchesSearch(item, search) && matchesDateRange(item, fromDate, toDate)) {
          items.push(item);
        }
      }
    }

    if (enabledTypes.includes('report')) {
      const reportFilter = { status: 'open' };
      if (status && status !== 'open') {
        // Allow status filter to override only if it is a valid report status.
        if (['open', 'reviewed', 'dismissed'].includes(status)) {
          reportFilter.status = status;
        }
      }
      if (reason && ['spam', 'scam', 'offensive', 'duplicate', 'other'].includes(reason)) {
        reportFilter.reason = reason;
      }
      if (targetType && ['listing', 'user', 'message', 'review'].includes(targetType)) {
        reportFilter.targetType = targetType;
      }

      const docs = await safePopulate(Report.find(reportFilter), 'reporterId');
      for (const doc of docs || []) {
        const item = await normalizeReport(doc);
        // Apply targetType filter for unified item type as well.
        if (targetType && !['listing', 'user', 'message', 'review'].includes(targetType)) {
          if (item.targetType !== targetType) continue;
        }
        if (matchesReason(item, reason) && matchesSearch(item, search) && matchesDateRange(item, fromDate, toDate)) {
          items.push(item);
        }
      }
    }

    // Filter by targetType for non-report items.
    let filtered = items;
    if (targetType && !['listing', 'user', 'message', 'review'].includes(targetType)) {
      filtered = filtered.filter((item) => item.targetType === targetType);
    }

    // Sort newest first.
    filtered.sort((a, b) => {
      const aTime = safeDate(a.createdAt)?.getTime() || 0;
      const bTime = safeDate(b.createdAt)?.getTime() || 0;
      return bTime - aTime;
    });

    const total = filtered.length;
    const skip = (pageNum - 1) * pageLimit;
    const pageItems = filtered.slice(skip, skip + pageLimit);

    const countsBySource = {
      listings: items.filter((item) => item.id && item.reportedBy === null && item.targetType === 'listing' && item.context?.link?.startsWith('/listings')).length,
    };
    // More explicit source counts:
    const sourceCounts = {
      listings: 0,
      reviews: 0,
      reports: 0,
    };
    // Recompute source counts from unfiltered collected items by checking reportedBy and targetType.
    // We didn't store source, so infer: reports have reportedBy object; reviews have targetType review and no reportedBy; listings have targetType listing and no reportedBy.
    // But reports about listings also targetType listing with reportedBy. Count reports separately first.
    let listingsCount = 0;
    let reviewsCount = 0;
    let reportsCount = 0;
    for (const item of items) {
      if (item.reportedBy) reportsCount += 1;
      else if (item.targetType === 'review') reviewsCount += 1;
      else if (item.targetType === 'listing') listingsCount += 1;
    }
    sourceCounts.listings = listingsCount;
    sourceCounts.reviews = reviewsCount;
    sourceCounts.reports = reportsCount;

    const byTargetType = {};
    for (const item of items) {
      byTargetType[item.targetType] = (byTargetType[item.targetType] || 0) + 1;
    }

    const filteredSourceCounts = { listings: 0, reviews: 0, reports: 0 };
    for (const item of filtered) {
      if (item.reportedBy) filteredSourceCounts.reports += 1;
      else if (item.targetType === 'review') filteredSourceCounts.reviews += 1;
      else if (item.targetType === 'listing') filteredSourceCounts.listings += 1;
    }

    const groups = {
      listings: {
        count: filteredSourceCounts.listings,
        items: pageItems.filter((item) => !item.reportedBy && item.targetType === 'listing'),
      },
      reviews: {
        count: filteredSourceCounts.reviews,
        items: pageItems.filter((item) => !item.reportedBy && item.targetType === 'review'),
      },
      reports: {
        count: filteredSourceCounts.reports,
        items: pageItems.filter((item) => Boolean(item.reportedBy)),
      },
    };

    const pagination = {
      page: pageNum,
      limit: pageLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageLimit)),
      hasNext: skip + pageLimit < total,
      hasPrev: pageNum > 1,
    };

    return res.status(200).json({
      success: true,
      items: pageItems,
      queue: pageItems,
      results: pageItems,
      data: pageItems,
      groups,
      counts: {
        listings: filteredSourceCounts.listings,
        reviews: filteredSourceCounts.reviews,
        reports: filteredSourceCounts.reports,
        total,
      },
      countsByTargetType: byTargetType,
      total,
      totalCount: total,
      page: pageNum,
      limit: pageLimit,
      pagination,
    });
  } catch (error) {
    console.error('getModerationQueue failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Failed to load moderation queue.' });
  }
};