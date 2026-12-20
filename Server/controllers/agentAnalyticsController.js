import mongoose from 'mongoose';
import Property from '../models/Property.js';
import SavedListing from '../models/SavedListing.js';
import Inquiry from '../models/Inquiry.js';
import Appointment from '../models/Appointment.js';
import Review from '../models/Review.js';
import ViewEvent from '../models/ViewEvent.js';
import {
  AGENT_ANALYTICS_BENCHMARK,
  AGENT_ANALYTICS_DEFAULT_RANGE,
  AGENT_ANALYTICS_DEFAULT_SORT,
  AGENT_ANALYTICS_MAX_PAGE_SIZE,
  AGENT_ANALYTICS_PAGE_SIZE,
  AGENT_ANALYTICS_RANGE_DAYS,
  AGENT_ANALYTICS_SORTS,
  AGENT_ANALYTICS_UTC_TIMEZONE,
} from '../config/agentAnalytics.js';

const LISTING_FIELDS =
  '_id sellerId title stage views uniqueViews createdAt';
const DAY_MS = 24 * 60 * 60 * 1000;

const dateBucketFor = (date) => date.toISOString().slice(0, 10);

const buildDateBuckets = (days, now = new Date()) => {
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const startDate = new Date(todayUtc.getTime() - (days - 1) * DAY_MS);
  const endExclusive = new Date(todayUtc.getTime() + DAY_MS);
  const buckets = [];
  for (let index = 0; index < days; index += 1) {
    buckets.push(dateBucketFor(new Date(startDate.getTime() + index * DAY_MS)));
  }
  return { startDate, endExclusive, buckets };
};

const fillSeries = (buckets, rows) => {
  const counts = new Map((rows || []).map((row) => [String(row._id), row.count || 0]));
  return buckets.map((date) => ({ date, count: counts.get(date) || 0 }));
};

const median = (values) => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[middle - 1] + sorted[middle]) / 2
    : sorted[middle];
};

const percentile = (values, value) => {
  if (values.length === 0) return null;
  const lessOrEqual = values.filter((entry) => entry <= value).length;
  return Math.round((lessOrEqual / values.length) * 100);
};

const loadBenchmarkCounts = async (listingIds) => {
  if (listingIds.length === 0) {
    return { saves: new Map(), inquiries: new Map(), appointments: new Map() };
  }
  const [saveRows, inquiryRows, appointmentRows] = await Promise.all([
    SavedListing.aggregate([
      { $match: { listingId: { $in: listingIds } } },
      { $group: { _id: '$listingId', count: { $sum: 1 } } },
    ]),
    Inquiry.aggregate([
      { $match: { listingId: { $in: listingIds } } },
      { $group: { _id: '$listingId', count: { $sum: 1 } } },
    ]),
    Appointment.aggregate([
      { $match: { listingId: { $in: listingIds } } },
      { $group: { _id: '$listingId', count: { $sum: 1 } } },
    ]),
  ]);
  return {
    saves: toCountMap(saveRows),
    inquiries: toCountMap(inquiryRows),
    appointments: toCountMap(appointmentRows),
  };
};

const dateGroupPipeline = (listingIds, dateField, startDate, endExclusive) => [
  {
    $match: {
      listingId: { $in: listingIds },
      [dateField]: { $gte: startDate, $lt: endExclusive },
    },
  },
  {
    $group: {
      _id: {
        $dateToString: {
          format: '%Y-%m-%d',
          date: `$${dateField}`,
          timezone: AGENT_ANALYTICS_UTC_TIMEZONE,
        },
      },
      count: { $sum: 1 },
    },
  },
];

const requireAgent = (req, res) => {
  if (req.user?.role === 'seller' || req.user?.role === 'admin') return true;
  res.status(403).json({ success: false, message: 'Agent access required.' });
  return false;
};

const resolveSort = (value) => {
  const key = String(value || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(AGENT_ANALYTICS_SORTS, key)
    ? key
    : AGENT_ANALYTICS_DEFAULT_SORT;
};

const resolvePage = (value) => {
  const page = Number.parseInt(value, 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
};

const resolveLimit = (value) => {
  const limit = Number.parseInt(value, 10);
  if (!Number.isFinite(limit) || limit <= 0) return AGENT_ANALYTICS_PAGE_SIZE;
  return Math.min(limit, AGENT_ANALYTICS_MAX_PAGE_SIZE);
};

const resolveOrder = (value) =>
  String(value || '').trim().toLowerCase() === 'asc' ? 'asc' : 'desc';

const toCountMap = (rows) =>
  new Map((rows || []).map((row) => [String(row._id), row.count || 0]));

const loadCountMaps = async (listingIds) => {
  if (listingIds.length === 0) {
    return {
      saves: new Map(),
      inquiries: new Map(),
      appointments: new Map(),
      reviews: new Map(),
    };
  }

  const [saveRows, inquiryRows, appointmentRows, reviewRows] = await Promise.all([
    SavedListing.aggregate([
      { $match: { listingId: { $in: listingIds } } },
      { $group: { _id: '$listingId', count: { $sum: 1 } } },
    ]),
    Inquiry.aggregate([
      { $match: { listingId: { $in: listingIds } } },
      { $group: { _id: '$listingId', count: { $sum: 1 } } },
    ]),
    Appointment.aggregate([
      { $match: { listingId: { $in: listingIds } } },
      { $group: { _id: '$listingId', count: { $sum: 1 } } },
    ]),
    Review.aggregate([
      { $match: { listingId: { $in: listingIds }, status: 'published' } },
      {
        $group: {
          _id: '$listingId',
          average: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const reviews = new Map(
    (reviewRows || []).map((row) => [
      String(row._id),
      {
        average: row.average != null ? Number(row.average.toFixed(2)) : null,
        count: row.count || 0,
      },
    ]),
  );

  return {
    saves: toCountMap(saveRows),
    inquiries: toCountMap(inquiryRows),
    appointments: toCountMap(appointmentRows),
    reviews,
  };
};

const buildMetricRow = (property, maps) => {
  const listingId = String(property._id);
  const review = maps.reviews.get(listingId);
  return {
    listingId,
    title: property.title || '',
    stage: property.stage || '',
    views: Number.isFinite(property.views) ? property.views : 0,
    uniqueViews: Number.isFinite(property.uniqueViews) ? property.uniqueViews : 0,
    saves: maps.saves.get(listingId) || 0,
    inquiries: maps.inquiries.get(listingId) || 0,
    appointmentRequests: maps.appointments.get(listingId) || 0,
    reviewAverage: review?.average ?? null,
    reviewCount: review?.count || 0,
    createdAt: property.createdAt || null,
  };
};

const publicRow = ({ createdAt, ...row }) => row;

const sortRows = (rows, sortKey, order = 'desc') => {
  const config = AGENT_ANALYTICS_SORTS[sortKey];
  const multiplier = order === 'asc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    if (config.field === 'createdAt') {
      return (
        multiplier *
        (new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      );
    }
    const diff = multiplier * ((b[config.field] ?? 0) - (a[config.field] ?? 0));
    if (diff !== 0) return diff;
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });
};

const summarizeRows = (rows) => {
  const totals = {
    views: 0,
    uniqueViews: 0,
    saves: 0,
    inquiries: 0,
    appointmentRequests: 0,
    reviewCount: 0,
    ratingSum: 0,
  };
  for (const row of rows) {
    totals.views += Number.isFinite(row.views) ? row.views : 0;
    totals.uniqueViews += Number.isFinite(row.uniqueViews) ? row.uniqueViews : 0;
    totals.saves += Number.isFinite(row.saves) ? row.saves : 0;
    totals.inquiries += Number.isFinite(row.inquiries) ? row.inquiries : 0;
    totals.appointmentRequests += Number.isFinite(row.appointmentRequests)
      ? row.appointmentRequests
      : 0;
    if (Number.isFinite(row.reviewAverage) && row.reviewCount > 0) {
      totals.ratingSum += row.reviewAverage * row.reviewCount;
      totals.reviewCount += row.reviewCount;
    }
  }
  return {
    views: totals.views,
    uniqueViews: totals.uniqueViews,
    saves: totals.saves,
    inquiries: totals.inquiries,
    appointmentRequests: totals.appointmentRequests,
    reviewCount: totals.reviewCount,
    averageRating:
      totals.reviewCount > 0
        ? Number((totals.ratingSum / totals.reviewCount).toFixed(2))
        : null,
  };
};

/**
 * GET /api/agent/analytics/listings
 *
 * Per-listing metrics for the logged-in agent's own listings.
 * The sellerId filter is always req.user._id, so an agent can never read
 * another agent's listings through this endpoint.
 */
export const listAgentListingAnalytics = async (req, res) => {
  if (!requireAgent(req, res)) return;

  try {
    const sortKey = resolveSort(req.query?.sort);
    const order = resolveOrder(req.query?.order);
    const page = resolvePage(req.query?.page);
    const limit = resolveLimit(req.query?.limit);

    const properties = await Property.find({ sellerId: req.user._id })
      .select(LISTING_FIELDS)
      .lean();

    const maps = await loadCountMaps(properties.map((property) => property._id));
    const rows = properties.map((property) => buildMetricRow(property, maps));
    const sorted = sortRows(rows, sortKey, order);
    const total = sorted.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const start = (page - 1) * limit;
    const items = sorted.slice(start, start + limit).map(publicRow);

    return res.status(200).json({
      success: true,
      items,
      total,
      page,
      pageSize: limit,
      totalPages,
      sort: sortKey,
      order,
      summary: summarizeRows(rows),
    });
  } catch (error) {
    console.error('listAgentListingAnalytics failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load listing analytics.',
    });
  }
};

/**
 * GET /api/agent/analytics/listings/:id
 *
 * Detail for one listing. A listing owned by another agent returns 403.
 */
export const getAgentListingAnalytics = async (req, res) => {
  if (!requireAgent(req, res)) return;

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Listing not found.' });
  }

  try {
    const property = await Property.findById(req.params.id)
      .select(LISTING_FIELDS)
      .lean();

    if (!property) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }

    if (String(property.sellerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You can only view analytics for your own listings.',
      });
    }

    const maps = await loadCountMaps([property._id]);
    const row = publicRow(buildMetricRow(property, maps));

    return res.status(200).json({ success: true, listing: row });
  } catch (error) {
    console.error('getAgentListingAnalytics failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load listing analytics.',
    });
  }
};

/**
 * GET /api/agent/analytics/trends?range=7d|30d&listingId=optional
 *
 * Daily series for the logged-in agent's listings, or for one owned listing.
 * All date buckets use UTC. Missing days are filled with 0.
 */
export const getAgentAnalyticsTrends = async (req, res) => {
  if (!requireAgent(req, res)) return;

  const rangeKey = String(req.query?.range || AGENT_ANALYTICS_DEFAULT_RANGE)
    .trim()
    .toLowerCase();
  const days = AGENT_ANALYTICS_RANGE_DAYS[rangeKey];
  if (!days) {
    return res.status(400).json({
      success: false,
      message: 'range must be 7d, 30d, or 90d.',
    });
  }

  const listingIdParam = req.query?.listingId ? String(req.query.listingId) : null;
  if (listingIdParam && !mongoose.isValidObjectId(listingIdParam)) {
    return res.status(400).json({ success: false, message: 'Invalid listingId.' });
  }

  try {
    let listingIds;
    if (listingIdParam) {
      const property = await Property.findById(listingIdParam)
        .select('_id sellerId')
        .lean();
      if (!property) {
        return res.status(404).json({ success: false, message: 'Listing not found.' });
      }
      if (String(property.sellerId) !== String(req.user._id)) {
        return res.status(403).json({
          success: false,
          message: 'You can only view analytics for your own listings.',
        });
      }
      listingIds = [property._id];
    } else {
      const properties = await Property.find({ sellerId: req.user._id })
        .select('_id')
        .lean();
      listingIds = properties.map((property) => property._id);
    }

    const { startDate, endExclusive, buckets } = buildDateBuckets(days);

    if (listingIds.length === 0) {
      const empty = buckets.map((date) => ({ date, count: 0 }));
      return res.status(200).json({
        success: true,
        range: rangeKey,
        days,
        timezone: AGENT_ANALYTICS_UTC_TIMEZONE,
        listingId: listingIdParam,
        viewsByDay: empty,
        savesByDay: empty,
        inquiriesByDay: empty,
        appointmentsByDay: empty,
      });
    }

    const [viewRows, saveRows, inquiryRows, appointmentRows] = await Promise.all([
      ViewEvent.aggregate([
        {
          $match: {
            listingId: { $in: listingIds },
            dateBucket: { $gte: buckets[0], $lte: buckets[buckets.length - 1] },
          },
        },
        { $group: { _id: '$dateBucket', count: { $sum: '$count' } } },
      ]),
      SavedListing.aggregate(
        dateGroupPipeline(listingIds, 'savedAt', startDate, endExclusive),
      ),
      Inquiry.aggregate(
        dateGroupPipeline(listingIds, 'createdAt', startDate, endExclusive),
      ),
      Appointment.aggregate(
        dateGroupPipeline(listingIds, 'requestedAt', startDate, endExclusive),
      ),
    ]);

    return res.status(200).json({
      success: true,
      range: rangeKey,
      days,
      timezone: AGENT_ANALYTICS_UTC_TIMEZONE,
      listingId: listingIdParam,
      viewsByDay: fillSeries(buckets, viewRows),
      savesByDay: fillSeries(buckets, saveRows),
      inquiriesByDay: fillSeries(buckets, inquiryRows),
      appointmentsByDay: fillSeries(buckets, appointmentRows),
    });
  } catch (error) {
    console.error('getAgentAnalyticsTrends failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load analytics trends.',
    });
  }
};

/**
 * GET /api/agent/analytics/listings/:id/benchmark
 *
 * Compares one owned listing with active similar listings from the last 90
 * days. Only aggregate medians and percentiles are returned; other listings'
 * ids, titles, and agent identities never appear in the response.
 */
export const getAgentListingBenchmark = async (req, res) => {
  if (!requireAgent(req, res)) return;

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ success: false, message: 'Listing not found.' });
  }

  try {
    const listing = await Property.findById(req.params.id)
      .select(
        '_id sellerId title stage propertyType listingMode listingType areaUnit views createdAt',
      )
      .lean();

    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found.' });
    }

    if (String(listing.sellerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'You can only view analytics for your own listings.',
      });
    }

    const listingMode = listing.listingMode || listing.listingType || null;
    const areaUnit = listing.areaUnit || 'sqft';
    const cutoff = new Date(
      Date.now() - AGENT_ANALYTICS_BENCHMARK.windowDays * DAY_MS,
    );

    let similarProperties = [];
    if (listing.propertyType && listingMode) {
      similarProperties = await Property.aggregate([
        {
          $match: {
            stage: 'active',
            _id: { $ne: listing._id },
            propertyType: listing.propertyType,
            listingMode,
            areaUnit,
            createdAt: { $gte: cutoff },
          },
        },
        { $project: { _id: 1, views: 1 } },
      ]);
    }

    const similarIds = similarProperties.map((property) => property._id);
    const allIds = [...similarIds, listing._id];
    const maps = await loadBenchmarkCounts(allIds);
    const thisId = String(listing._id);
    const thisListing = {
      views: Number.isFinite(listing.views) ? listing.views : 0,
      saves: maps.saves.get(thisId) || 0,
      inquiries: maps.inquiries.get(thisId) || 0,
      appointmentRequests: maps.appointments.get(thisId) || 0,
    };

    if (similarIds.length < AGENT_ANALYTICS_BENCHMARK.minSampleSize) {
      return res.status(200).json({
        success: true,
        available: false,
        reason: 'Not enough similar listings',
        sampleSize: similarIds.length,
      });
    }

    const similarRows = similarProperties.map((property) => {
      const id = String(property._id);
      return {
        views: Number.isFinite(property.views) ? property.views : 0,
        saves: maps.saves.get(id) || 0,
        inquiries: maps.inquiries.get(id) || 0,
        appointmentRequests: maps.appointments.get(id) || 0,
      };
    });

    const series = {
      views: similarRows.map((row) => row.views),
      saves: similarRows.map((row) => row.saves),
      inquiries: similarRows.map((row) => row.inquiries),
      appointmentRequests: similarRows.map((row) => row.appointmentRequests),
    };

    return res.status(200).json({
      success: true,
      available: true,
      thisListing,
      benchmark: {
        medianViews: median(series.views),
        medianSaves: median(series.saves),
        medianInquiries: median(series.inquiries),
        medianAppointmentRequests: median(series.appointmentRequests),
        sampleSize: similarRows.length,
      },
      comparison: {
        viewsPercentile: percentile(series.views, thisListing.views),
        savesPercentile: percentile(series.saves, thisListing.saves),
        inquiriesPercentile: percentile(series.inquiries, thisListing.inquiries),
        appointmentRequestsPercentile: percentile(
          series.appointmentRequests,
          thisListing.appointmentRequests,
        ),
      },
    });
  } catch (error) {
    console.error('getAgentListingBenchmark failed:', error?.message || error);
    return res.status(500).json({
      success: false,
      message: 'Unable to load listing benchmark.',
    });
  }
};
