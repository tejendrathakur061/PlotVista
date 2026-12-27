import crypto from 'node:crypto';
import mongoose from 'mongoose';
import Property from '../models/Property.js';
import ListingView from '../models/ListingView.js';
import ViewEvent from '../models/ViewEvent.js';
import { getReviewSummaryForListing } from './reviewController.js';
import User from '../models/User.js';
import SellerVerification from '../models/SellerVerification.js';
import Block from '../models/Block.js';
import { isListingVerified } from '../services/completeness.js';
import { sendError } from '../lib/i18n.js';
import {
  SEARCH_CARD_FIELDS,
  SEARCH_PAGE_SIZE,
  buildPrefixFilter,
  buildSearchFilter,
  buildSearchSort,
  buildTextFilter,
  emptySearchPage,
  isStopWordOnly,
  parseSearchQuery,
  toSearchCard,
} from '../services/propertySearch.js';

const currentViewDate = () => new Date().toISOString().slice(0, 10);

const viewerKeyFor = (req) => {
  if (req.user?._id) return `user:${String(req.user._id)}`;
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const userAgent = req.get?.('user-agent') || '';
  const hash = crypto
    .createHash('sha256')
    .update(`${ip}|${userAgent}`)
    .digest('hex')
    .slice(0, 32);
  return `guest:${hash}`;
};

const approvedSellerIds = async () => {
  if (mongoose.connection.readyState !== 1) return [];
  const verifications = await SellerVerification.find({ status: 'approved' })
    .select('userId')
    .lean();
  return verifications.map((verification) => verification.userId);
};

const runQuery = async (filter, { sort, page, withScore = false }) => {
  const projection = withScore
    ? { ...SEARCH_CARD_FIELDS, score: { $meta: 'textScore' } }
    : SEARCH_CARD_FIELDS;

  const total = await Property.countDocuments(filter);
  const totalPages = Math.ceil(total / SEARCH_PAGE_SIZE);
  // Clamp before fetching so an out-of-range ?page= still shows the last page.
  const safePage = totalPages > 0 ? Math.min(page, totalPages) : 1;

  const documents = await Property.find(filter)
    .select(projection)
    .sort(sort)
    .skip((safePage - 1) * SEARCH_PAGE_SIZE)
    .limit(SEARCH_PAGE_SIZE)
    .lean();

  return { total, documents, page: safePage };
};

/**
 * Run the Stage 7 public search and return the response payload.
 * Shared by GET /api/listings/search and GET /api/saved-searches/:id/run so
 * both paths use the same parser, filter builder, visibility rule, and sorting.
 */
export const executeListingSearch = async (
  query,
  { user = null, now = new Date() } = {},
) => {
  const state = parseSearchQuery(query, { now });

  if (isStopWordOnly(state.tokens)) {
    return {
      success: true,
      matchedBy: 'stop_words',
      ...emptySearchPage(state),
      filters: publicState(state),
    };
  }

  const blockedIds =
    user?._id && mongoose.connection.readyState === 1
      ? (
          await Block.find({ blockerId: user._id })
            .select('blockedUserId')
            .lean()
        ).map((block) => block.blockedUserId)
      : [];

  const allApprovedIds = await approvedSellerIds();
  const approvedSet = new Set(allApprovedIds.map((id) => String(id)));
  const approvedIds = state.verifiedOnly ? allApprovedIds : null;
  const baseFilter = buildSearchFilter(state, {
    approvedSellerIds: approvedIds,
    excludedSellerIds: blockedIds,
  });

  let matchedBy = null;
  let queryResult;

  const textFilter = buildTextFilter(state);
  if (textFilter) {
    const filter = { $and: [baseFilter, textFilter] };
    queryResult = await runQuery(filter, {
      sort: buildSearchSort(state),
      page: state.page,
      withScore: state.sort === 'relevance',
    });
    matchedBy = 'text';
  } else {
    queryResult = await runQuery(baseFilter, {
      sort: buildSearchSort(state),
      page: state.page,
    });
  }

  // Fall back to word-prefix matching only when full-text found nothing, so
  // a partial word ("lux") still finds "Luxury" without a second engine.
  if (textFilter && queryResult.total === 0 && state.tokens.length > 0) {
    const prefixFilter = { $and: [baseFilter, buildPrefixFilter(state)] };
    queryResult = await runQuery(prefixFilter, {
      sort: buildSearchSort(state, { prefixFallback: true }),
      page: state.page,
    });
    matchedBy = 'prefix';
  }

  return {
    success: true,
    matchedBy,
    results: queryResult.documents.map((doc) =>
      toSearchCard({
        ...doc,
        isVerifiedAgent: approvedSet.has(String(doc.sellerId)),
      }),
    ),
    total: queryResult.total,
    page: queryResult.page,
    pageSize: SEARCH_PAGE_SIZE,
    totalPages: Math.ceil(queryResult.total / SEARCH_PAGE_SIZE),
    sort: state.sort,
    filters: publicState(state),
  };
};

/**
 * GET /api/listings/search
 *
 * Public. Only Active listings can ever be returned: the visibility rule is
 * applied inside buildSearchFilter, not by the client and not after the fact.
 */
export const searchListings = async (req, res) => {
  try {
    const payload = await executeListingSearch(req.query, { user: req.user });
    return res.status(200).json(payload);
  } catch (error) {
    console.error('Search listings failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to search listings.',
    });
  }
};

/**
 * GET /api/listings/:id
 *
 * Public listing detail for an Active listing. Returns 404 for every other
 * stage, so a non-Active listing cannot be read by guessing its id. Each
 * successful read increments the view counter used by the "views" sort.
 */
export const getPublicListing = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return sendError(res, 404, 'error.listing.not_found');
  }

  try {
    const property = await Property.findOneAndUpdate(
      { _id: req.params.id, stage: 'active' },
      { $inc: { views: 1 } },
      { new: true },
    ).lean();

    if (!property) {
      return sendError(res, 404, 'error.listing.not_found');
    }

    // Unique views count once per viewer per listing per UTC day. A failed
    // write must never block the listing page.
    if (mongoose.connection.readyState === 1) {
      try {
        const viewDate = currentViewDate();
        const viewerKey = viewerKeyFor(req);
        const result = await ListingView.updateOne(
          { listingId: property._id, viewerKey, viewDate },
          {
            $setOnInsert: {
              listingId: property._id,
              viewerKey,
              viewDate,
              createdAt: new Date(),
            },
          },
          { upsert: true },
        );
        if (result.upsertedCount === 1) {
          await Property.updateOne(
            { _id: property._id },
            { $inc: { uniqueViews: 1 } },
          );
          property.uniqueViews =
            (Number.isFinite(property.uniqueViews) ? property.uniqueViews : 0) + 1;
        }
      } catch (viewError) {
        if (viewError?.code !== 11000) {
          console.error('Unique view tracking failed:', viewError.message);
        }
      }

      try {
        const dateBucket = currentViewDate();
        await ViewEvent.updateOne(
          { listingId: property._id, dateBucket },
          {
            $inc: { count: 1 },
            $setOnInsert: {
              listingId: property._id,
              dateBucket,
            },
          },
          { upsert: true },
        );
      } catch (dailyViewError) {
        if (dailyViewError?.code !== 11000) {
          console.error('Daily view tracking failed:', dailyViewError.message);
        }
      }
    }

    const photos = (property.photos || [])
      .map((photo) => ({
        id: photo._id?.toString(),
        category: photo.category === 'floorplan' ? 'floorplan' : 'photo',
        url: photo.url,
        cardUrl: photo.cardUrl,
        thumbnailUrl: photo.thumbnailUrl,
        caption: photo.caption,
        isCover: Boolean(photo.isCover),
      }))
      .filter((photo) => photo.url || photo.cardUrl || photo.thumbnailUrl);

    const [verification, seller, reviewSummary] = await Promise.all([
      mongoose.connection.readyState === 1
        ? SellerVerification.findOne({ userId: property.sellerId }) : null,
      mongoose.connection.readyState === 1
        ? User.findById(property.sellerId).select('email').lean() : null,
      mongoose.connection.readyState === 1
        ? getReviewSummaryForListing(property._id) : { averageRating: null, reviewCount: 0 },
    ]);
    let isVerifiedAgent = false;
    if (verification?.status === 'approved') isVerifiedAgent = true;

    // Contact masking: full agent email for authenticated users, masked for guests.
    const isAuthenticated = Boolean(req.user);
    let agentEmail = null;
    if (seller?.email) {
      if (isAuthenticated) {
        agentEmail = seller.email;
      } else {
        const [local, domain] = String(seller.email).split('@');
        agentEmail = domain
          ? `${(local || '').charAt(0) || '*'}***@${domain}`
          : '***';
      }
    }

    return res.status(200).json({
      success: true,
      listing: {
        ...toSearchCard({ ...property, isVerifiedAgent }),
        // The card shape hides lifecycle fields, but the detail page needs the
        // stage to gate compare/offer actions, schema availability and robots.
        stage: property.stage || 'active',
        agentName: property.agentName || null,
        agentEmail,
        contactVisible: isAuthenticated,
        isVerifiedAgent,
        reviewSummary,
        isVerifiedListing: isListingVerified({
          ...property,
          isVerifiedAgent,
        }),
        description: property.description || '',
        neighborhoodNotes: property.neighborhoodNotes || '',
        amenities: property.amenities || [],
        deposit: property.deposit ?? null,
        maintenance: property.maintenance ?? null,
        latitude: Number.isFinite(property.latitude) ? property.latitude : null,
        longitude: Number.isFinite(property.longitude)
          ? property.longitude
          : null,
        typeSpecific: property.typeSpecific || {},
        photos: photos.length
          ? photos
          : (property.images || []).map((image) => ({
              url: image.url,
              isCover: false,
            })),
        videos: (property.videos || []).map((video) => ({
          id: video._id?.toString(),
          url: video.url,
          thumbnailUrl: video.thumbnailUrl,
          caption: video.caption,
          sortOrder: video.sortOrder,
          durationSeconds: video.durationSeconds,
          mimeType: video.mimeType,
        })),
        tour360: property.tour360
          ? {
              embedUrl: property.tour360.embedUrl,
              provider: property.tour360.provider,
              caption: property.tour360.caption,
            }
          : null,
      },
    });
  } catch (error) {
    console.error('Load public listing failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load this listing.',
    });
  }
};

/**
 * GET /api/listings/recent?ids=a,b,c
 *
 * Public cards for a guest's local recently-viewed ids. Only Active listings
 * are returned, in the order the ids were asked for. A stale id drops out.
 */
export const recentListings = async (req, res) => {
  const raw = Array.isArray(req.query.ids)
    ? req.query.ids.join(',')
    : String(req.query.ids || '');

  const ids = [...new Set(raw.split(',').map((id) => id.trim()))]
    .filter((id) => mongoose.isValidObjectId(id))
    .slice(0, 20);

  if (ids.length === 0) {
    return res.status(200).json({ success: true, results: [] });
  }

  try {
    const documents = await Property.find({
      _id: { $in: ids },
      stage: 'active',
    })
      .select(SEARCH_CARD_FIELDS)
      .lean();

    const approvedSet = new Set(
      (await approvedSellerIds()).map((id) => String(id)),
    );

    const byId = new Map(
      documents.map((document) => [
        String(document._id),
        toSearchCard({
          ...document,
          isVerifiedAgent: approvedSet.has(String(document.sellerId)),
        }),
      ]),
    );

    return res.status(200).json({
      success: true,
      results: ids.map((id) => byId.get(id)).filter(Boolean),
    });
  } catch (error) {
    console.error('Load recent listings failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load recent listings.',
    });
  }
};

/** Only the resolved search state is echoed; tokens/now stay internal. */
function publicState(state) {
  const { tokens, now, ...rest } = state;
  return rest;
}
