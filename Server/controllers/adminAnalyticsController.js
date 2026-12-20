import mongoose from 'mongoose';
import Property from '../models/Property.js';
import User from '../models/User.js';
import SellerVerification from '../models/SellerVerification.js';
import Inquiry from '../models/Inquiry.js';
import SavedListing from '../models/SavedListing.js';
import Appointment from '../models/Appointment.js';
import Review from '../models/Review.js';

const DAY_MS = 24 * 60 * 60 * 1000;

const parseSinceDays = (value) => {
  const raw = String(value || '30d').trim().toLowerCase();
  const match = raw.match(/^(\d+)\s*d$/);
  const days = match ? Number(match[1]) : 30;
  if (!Number.isFinite(days) || days <= 0) return 30;
  return Math.min(days, 365);
};

const safeCount = async (model, filter = {}) => {
  try {
    if (typeof model.countDocuments === 'function') {
      return await model.countDocuments(filter);
    }
    if (typeof model.find === 'function') {
      const result = model.find(filter);
      const list = Array.isArray(result) ? result : (typeof result?.lean === 'function' ? await result.lean() : (typeof result?.then === 'function' ? await result : []));
      return Array.isArray(list) ? list.length : 0;
    }
    return 0;
  } catch {
    return 0;
  }
};

const safeFind = async (model, filter = {}, sort = null, limit = null) => {
  try {
    let query = model.find(filter);
    if (sort && typeof query.sort === 'function') query = query.sort(sort);
    if (limit && typeof query.limit === 'function') query = query.limit(limit);
    if (typeof query.lean === 'function') return await query.lean();
    if (Array.isArray(query)) return query;
    if (typeof query.then === 'function') return await query;
    return [];
  } catch {
    return [];
  }
};

const safeAggregate = async (model, pipeline) => {
  try {
    if (typeof model.aggregate === 'function') {
      const result = await model.aggregate(pipeline);
      return Array.isArray(result) ? result : [];
    }
    return [];
  } catch {
    return [];
  }
};

const toId = (value) => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

const requireAdmin = (req, res) => {
  if (req.user?.role === 'admin') return true;
  res.status(403).json({ success: false, message: 'Only admins can view analytics.' });
  return false;
};

export const getAnalyticsOverview = async (req, res) => {
  if (!requireAdmin(req, res)) return;

  try {
    const sinceDays = parseSinceDays(req.query?.since);
    const now = new Date();
    const sinceDate = new Date(now.getTime() - sinceDays * DAY_MS);
    const d7 = new Date(now.getTime() - 7 * DAY_MS);
    const d30 = new Date(now.getTime() - 30 * DAY_MS);

    // Listings
    const totalListings = await safeCount(Property, {});
    const createdLast7d = await safeCount(Property, { createdAt: { $gte: d7 } });
    const createdLast30d = await safeCount(Property, { createdAt: { $gte: d30 } });
    const activatedLast7d = await safeCount(Property, { approvedAt: { $gte: d7 } });
    const activatedLast30d = await safeCount(Property, { approvedAt: { $gte: d30 } });
    const activeNow = await safeCount(Property, { stage: 'active' });

    // Agents
    const totalAgents = await safeCount(User, { role: 'seller' });
    const activeAgentsLast30d = await safeCount(User, { role: 'seller', updatedAt: { $gte: d30 } });
    const verifiedNow = await safeCount(SellerVerification, { status: 'approved' });
    const pendingVerification = await safeCount(SellerVerification, { status: 'pending' });

    // Leads
    const totalInquiries = await safeCount(Inquiry, {});
    const funnelRows = await safeAggregate(Inquiry, [
      { $group: { _id: '$leadStatus', count: { $sum: 1 } } },
    ]);
    const funnelByStatus = {
      new: 0,
      contacted: 0,
      viewing: 0,
      negotiating: 0,
      closed: 0,
      lost: 0,
    };
    for (const row of funnelRows) {
      if (row && Object.prototype.hasOwnProperty.call(funnelByStatus, row._id)) {
        funnelByStatus[row._id] = row.count || 0;
      }
    }

    // Search (views proxy; search events not tracked)
    const viewAgg = await safeAggregate(Property, [
      { $group: { _id: null, totalViews: { $sum: '$views' } } },
    ]);
    const totalViews = viewAgg?.[0]?.totalViews || 0;
    const searchToInquiryRate = totalViews > 0 ? totalInquiries / totalViews : 0;

    // Popular
    const topLocationsRows = await safeAggregate(Property, [
      { $match: { address: { $ne: null } } },
      { $group: { _id: '$address', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);
    const topLocations = topLocationsRows.map((r) => ({ location: r._id, count: r.count }));

    const topTypesRows = await safeAggregate(Property, [
      { $group: { _id: '$propertyType', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);
    const topPropertyTypes = topTypesRows.map((r) => ({ propertyType: r._id, count: r.count }));

    // Top listings
    const topListingDocs = await safeFind(Property, {}, { views: -1 }, 10);
    const topListings = [];
    for (const doc of topListingDocs) {
      const id = doc._id;
      const inquiries = await safeCount(Inquiry, { listingId: id });
      const saves = await safeCount(SavedListing, { listingId: id });
      const appointmentRequests = await safeCount(Appointment, { listingId: id });
      topListings.push({
        listingId: toId(id),
        title: doc.title || null,
        views: doc.views || 0,
        inquiries,
        saves,
        appointmentRequests,
      });
    }

    // Top agents
    const groupedAgents = await safeAggregate(Property, [
      { $group: { _id: '$sellerId', listings: { $sum: 1 } } },
      { $sort: { listings: -1 } },
      { $limit: 10 },
    ]);

    // Fallback if aggregate unavailable
    let agentGroups = groupedAgents;
    if (agentGroups.length === 0) {
      const all = await safeFind(Property, {}, null, 1000);
      const map = new Map();
      for (const doc of all) {
        const key = toId(doc.sellerId);
        if (!key) continue;
        map.set(key, (map.get(key) || 0) + 1);
      }
      agentGroups = Array.from(map.entries())
        .map(([id, listings]) => ({ _id: id, listings }))
        .sort((a, b) => b.listings - a.listings)
        .slice(0, 10);
    }

    const topAgents = [];
    for (const group of agentGroups) {
      const agentId = toId(group._id);
      let name = null;
      try {
        const user = await User.findById(group._id).select('name userName').lean();
        name = user?.name || user?.userName || null;
      } catch {
        name = null;
      }
      const leadsClosed = await safeCount(Inquiry, { agentId: group._id, leadStatus: 'closed' });
      const reviewRows = await safeAggregate(Review, [
        { $match: { agentId: group._id, status: 'published' } },
        { $group: { _id: null, avg: { $avg: '$rating' } } },
      ]);
      const reviewAvg = reviewRows?.[0]?.avg != null ? Number(reviewRows[0].avg.toFixed(2)) : null;
      topAgents.push({
        agentId,
        name,
        listings: group.listings || 0,
        leadsClosed,
        reviewAvg,
      });
    }

    const gaps = [
      'Search events are not tracked in Phase 1/Stage 7; totalSearches is 0. Views are used as a proxy for search-to-inquiry rate.',
      'Filter usage is not tracked; topFilters is empty.',
      'Real-time dashboards and export are deferred to Phase 3.',
    ];

    return res.status(200).json({
      success: true,
      since: `${sinceDays}d`,
      sinceDays,
      windowStart: sinceDate,
      listings: {
        total: totalListings,
        createdLast7d,
        createdLast30d,
        activatedLast7d,
        activatedLast30d,
        activeNow,
      },
      agents: {
        total: totalAgents,
        activeLast30d: activeAgentsLast30d,
        verifiedNow,
        pendingVerification,
      },
      leads: {
        totalInquiries,
        funnelByStatus,
      },
      search: {
        totalSearches: 0,
        searchToInquiryRate,
        viewsTotal: totalViews,
        gap: 'Search events are not tracked; views are used as a proxy.',
      },
      popular: {
        topLocations,
        topPropertyTypes,
        topFilters: [],
        gap: 'Filter usage is not tracked in Phase 1/Stage 7.',
      },
      topListings,
      topAgents,
      gaps,
    });
  } catch (error) {
    console.error('getAnalyticsOverview failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load analytics.' });
  }
};