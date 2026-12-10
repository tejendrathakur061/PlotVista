import mongoose from 'mongoose';
import Property from '../models/Property.js';
import SellerVerification from '../models/SellerVerification.js';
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

const approvedSellerIds = async () => {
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
 * GET /api/listings/search
 *
 * Public. Only Active listings can ever be returned: the visibility rule is
 * applied inside buildSearchFilter, not by the client and not after the fact.
 */
export const searchListings = async (req, res) => {
  const state = parseSearchQuery(req.query);

  if (isStopWordOnly(state.tokens)) {
    return res.status(200).json({
      success: true,
      matchedBy: 'stop_words',
      ...emptySearchPage(state),
      filters: publicState(state),
    });
  }

  try {
    const approvedIds = state.verifiedOnly ? await approvedSellerIds() : null;
    const baseFilter = buildSearchFilter(state, {
      approvedSellerIds: approvedIds,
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

    return res.status(200).json({
      success: true,
      matchedBy,
      results: queryResult.documents.map(toSearchCard),
      total: queryResult.total,
      page: queryResult.page,
      pageSize: SEARCH_PAGE_SIZE,
      totalPages: Math.ceil(queryResult.total / SEARCH_PAGE_SIZE),
      sort: state.sort,
      filters: publicState(state),
    });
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
    return res.status(404).json({
      success: false,
      message: 'Listing not found.',
    });
  }

  try {
    const property = await Property.findOneAndUpdate(
      { _id: req.params.id, stage: 'active' },
      { $inc: { views: 1 } },
      { new: true },
    ).lean();

    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }

    const photos = (property.photos || [])
      .map((photo) => ({
        url: photo.url,
        cardUrl: photo.cardUrl,
        thumbnailUrl: photo.thumbnailUrl,
        caption: photo.caption,
        isCover: Boolean(photo.isCover),
      }))
      .filter((photo) => photo.url || photo.cardUrl || photo.thumbnailUrl);

    return res.status(200).json({
      success: true,
      listing: {
        ...toSearchCard(property),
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

    const byId = new Map(
      documents.map((document) => [String(document._id), toSearchCard(document)]),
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
