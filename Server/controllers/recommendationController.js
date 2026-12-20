import mongoose from 'mongoose';
import DismissedRecommendation from '../models/DismissedRecommendation.js';
import Review from '../models/Review.js';
import { RECOMMENDATION_CACHE_TTL_SECONDS } from '../config/recommendations.js';
import { getRecommendations } from '../services/recommendationService.js';

const PRICE_FORMATTER = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

const AREA_FORMATTER = new Intl.NumberFormat('en-US');

const formatPrice = (price, mode, rentPeriod) => {
  const value = Number(price);
  if (!Number.isFinite(value)) return 'Price on request';
  const amount = PRICE_FORMATTER.format(value);
  if (mode !== 'rent') return amount;
  return `${amount} / ${rentPeriod === 'yearly' ? 'year' : 'month'}`;
};

const formatArea = (area, areaUnit) => {
  const value = Number(area);
  if (!Number.isFinite(value)) return null;
  const unit = areaUnit === 'sqm' ? 'sq m' : 'sq ft';
  return `${AREA_FORMATTER.format(value)} ${unit}`;
};

/**
 * GET /api/recommendations
 *
 * Optional auth:
 * - Guest, non-buyer, or inactive account: 200 with an empty list so the
 *   public home page does not break and shows no recommendation strip.
 *   Agents and admins do not get recommendations; only buyers do.
 *   A banned buyer, or a suspended buyer whose suspension has not expired,
 *   also gets an empty list. The endpoint still answers 200.
 * - Signed-in buyer: recommendations are always scoped to req.user._id.
 *   A buyerId query parameter is ignored.
 *
 * Cache decision:
 * - No server-side cache. Recommendations reflect the buyer's latest saves,
 *   views, and searches.
 * - A short private HTTP cache header is sent. The TTL comes from
 *   RECOMMENDATION_CACHE_TTL_SECONDS (5 minutes). "private" keeps one buyer's
 *   response out of shared caches. A listing that leaves Active is excluded on
 *   the next server fetch; the listing detail page also enforces Active-only
 *   visibility if a stale cached card is clicked.
 *
 * Rating lookup is one aggregate query for all returned listing ids, not one
 * query per item. Agent verification is also loaded once in the service.
 */
const isAccountInactive = (user, now = new Date()) => {
  if (!user) return true;
  if (user.accountStatus === 'banned') return true;
  if (user.accountStatus === 'suspended') {
    const expiresAt = user.statusExpiresAt
      ? new Date(user.statusExpiresAt)
      : null;
    return !expiresAt || Number.isNaN(expiresAt.getTime()) || expiresAt > now;
  }
  return false;
};

export const getMyRecommendations = async (req, res) => {
  const generatedAt = new Date().toISOString();
  res.set(
    'Cache-Control',
    `private, max-age=${RECOMMENDATION_CACHE_TTL_SECONDS}`,
  );

  if (
    !req.user ||
    req.user.role !== 'buyer' ||
    isAccountInactive(req.user)
  ) {
    return res.status(200).json({ items: [], generatedAt });
  }

  try {
    const recommendations = await getRecommendations(req.user._id);
    const listingIds = recommendations
      .map((item) => String(item.id || ''))
      .filter((id) => mongoose.isValidObjectId(id));

    const ratingByListing = new Map();
    if (listingIds.length > 0) {
      try {
        const rows = await Review.aggregate([
          {
            $match: {
              listingId: {
                $in: listingIds.map((id) => new mongoose.Types.ObjectId(id)),
              },
              status: 'published',
            },
          },
          {
            $group: {
              _id: '$listingId',
              average: { $avg: '$rating' },
              count: { $sum: 1 },
            },
          },
        ]);
        for (const row of rows || []) {
          ratingByListing.set(String(row._id), {
            averageRating:
              typeof row.average === 'number'
                ? Math.round(row.average * 10) / 10
                : null,
            reviewCount: Number.isFinite(row.count) ? row.count : 0,
          });
        }
      } catch (error) {
        console.error('Recommendation rating lookup failed:', error.message);
      }
    }

    const items = recommendations.map((item) => {
      const rating = ratingByListing.get(String(item.id)) || {
        averageRating: null,
        reviewCount: 0,
      };

      return {
        listing: {
          id: item.id,
          title: item.title ?? null,
          coverPhotoUrl: item.coverPhotoUrl ?? null,
          price: item.price ?? null,
          priceFormatted: formatPrice(
            item.price,
            item.listingMode,
            item.rentPeriod,
          ),
          listingMode: item.listingMode ?? null,
          rentPeriod: item.rentPeriod ?? null,
          bedrooms: item.bedrooms ?? null,
          bathrooms: item.bathrooms ?? null,
          area: item.area ?? null,
          areaUnit: item.areaUnit ?? null,
          areaFormatted: formatArea(item.area, item.areaUnit),
          propertyType: item.propertyType ?? null,
          address: item.address ?? null,
          agentName: item.agentName ?? null,
          isVerifiedAgent: Boolean(item.isVerifiedAgent),
          isVerifiedListing: Boolean(item.isVerifiedListing),
          rating,
        },
        reason: item.reason,
        explanation: Array.isArray(item.explanation)
          ? item.explanation
              .filter((line) => typeof line === 'string' && line.trim())
              .slice(0, 3)
          : [],
      };
    });

    return res.status(200).json({ items, generatedAt });
  } catch (error) {
    console.error('Load recommendations failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load recommendations.',
    });
  }
};

/**
 * POST /api/recommendations/:listingId/dismiss
 *
 * Auth required (buyer only, active account). Stores one dismissal per
 * buyer and listing. The optional reason defaults to "not interested".
 * Idempotent: dismissing the same listing again keeps the first record.
 */
export const dismissRecommendation = async (req, res) => {
  try {
    if (req.user?.role !== 'buyer') {
      return res.status(403).json({
        success: false,
        message: 'Only buyers can dismiss recommendations.',
      });
    }

    const { listingId } = req.params;
    if (!mongoose.isValidObjectId(listingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid listing id.',
      });
    }

    const rawReason =
      typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    const reason = rawReason ? rawReason.slice(0, 200) : 'not interested';
    const dismissedAt = new Date();

    const dismissal = await DismissedRecommendation.findOneAndUpdate(
      { buyerId: req.user._id, listingId },
      {
        $setOnInsert: {
          buyerId: req.user._id,
          listingId,
          reason,
          dismissedAt,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean();

    return res.status(200).json({
      success: true,
      dismissal: {
        listingId: String(listingId),
        reason: dismissal?.reason || reason,
        dismissedAt: dismissal?.dismissedAt || dismissedAt,
      },
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(200).json({ success: true });
    }
    console.error('Dismiss recommendation failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to dismiss recommendation.',
    });
  }
};
