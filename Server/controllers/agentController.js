import mongoose from 'mongoose';
import User from '../models/User.js';
import Property from '../models/Property.js';
import Review from '../models/Review.js';
import SellerVerification from '../models/SellerVerification.js';
import { getReviewSummaryForAgent } from './reviewController.js';

const TYPE_LABELS = {
  apartment: 'Apartments',
  villa: 'Villas',
  house: 'Houses',
  penthouse: 'Penthouses',
  plot: 'Plots',
  commercial: 'Commercial',
};

const cityFromLocation = (location) => {
  if (!location) return '';
  const parts = String(location)
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 1 ? parts[1] : parts[0] || '';
};

const mostCommon = (values) => {
  const counts = new Map();
  for (const value of values) {
    if (!value) continue;
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  let best = '';
  let bestCount = 0;
  for (const [value, count] of counts) {
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
};

/**
 * GET /api/agents
 * Public list of verified advisors for the Advisors page.
 * Location and specialty come from the advisor's live listings.
 */
export const listAgents = async (req, res) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      return res.status(200).json({ success: true, agents: [] });
    }

    const verifications = await SellerVerification.find({ status: 'approved' })
      .select('userId agencyName verifiedAt')
      .lean();
    const verificationByUser = new Map(
      verifications.map((v) => [String(v.userId), v]),
    );
    const ids = [...verificationByUser.keys()]
      .filter((id) => mongoose.isValidObjectId(id))
      .map((id) => new mongoose.Types.ObjectId(id));
    if (ids.length === 0) {
      return res.status(200).json({ success: true, agents: [] });
    }

    const [users, listingRows, reviewRows] = await Promise.all([
      User.find({
        _id: { $in: ids },
        role: 'seller',
        deleted: { $ne: true },
        accountStatus: { $ne: 'banned' },
      })
        .select('name userName avatarUrl createdAt')
        .lean(),
      Property.aggregate([
        { $match: { sellerId: { $in: ids }, stage: 'active' } },
        {
          $group: {
            _id: '$sellerId',
            activeListings: { $sum: 1 },
            types: { $push: '$propertyType' },
            locations: { $push: '$location' },
          },
        },
      ]),
      Review.aggregate([
        { $match: { agentId: { $in: ids }, status: 'published' } },
        {
          $group: {
            _id: '$agentId',
            avg: { $avg: '$rating' },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const listingByAgent = new Map(listingRows.map((row) => [String(row._id), row]));
    const reviewByAgent = new Map(reviewRows.map((row) => [String(row._id), row]));

    const agents = users
      .map((user) => {
        const key = String(user._id);
        const listing = listingByAgent.get(key);
        const review = reviewByAgent.get(key);
        const typeCounts = new Map();
        for (const type of listing?.types || []) {
          typeCounts.set(type, (typeCounts.get(type) || 0) + 1);
        }
        const topTypes = [...typeCounts.entries()]
          .sort((a, b) => b[1] - a[1] || TYPE_LABELS[a[0]]?.localeCompare(TYPE_LABELS[b[0]] || '') || 0)
          .slice(0, 2)
          .map(([type]) => TYPE_LABELS[type] || type);
        return {
          id: key,
          name: user.name || user.userName || 'Advisor',
          userName: user.userName || null,
          avatarUrl: user.avatarUrl || null,
          agencyName: verificationByUser.get(key)?.agencyName || null,
          location: mostCommon((listing?.locations || []).map(cityFromLocation)),
          specialty: topTypes.join(' & '),
          activeListings: listing?.activeListings || 0,
          isVerifiedAgent: true,
          reviewSummary: {
            averageRating: review ? Math.round(review.avg * 10) / 10 : null,
            reviewCount: review ? review.count : 0,
          },
          memberSince: verificationByUser.get(key)?.verifiedAt || user.createdAt || null,
        };
      })
      .sort((a, b) => b.activeListings - a.activeListings || a.name.localeCompare(b.name));

    return res.status(200).json({ success: true, agents });
  } catch (error) {
    console.error('listAgents failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load advisors.' });
  }
};

export const getAgentProfile = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Agent not found.' });
    }
    const user = await User.findById(req.params.id).select('name userName avatarUrl role').lean();
    if (!user) {
      return res.status(404).json({ success: false, message: 'Agent not found.' });
    }
    const reviewSummary =
      mongoose.connection.readyState === 1
        ? await getReviewSummaryForAgent(user._id)
        : { averageRating: null, reviewCount: 0 };
    const approved = await SellerVerification.exists({
      userId: user._id,
      status: 'approved',
    });
    const isVerifiedAgent = Boolean(approved);
    return res.status(200).json({
      success: true,
      agent: {
        ...user,
        isVerified: isVerifiedAgent,
        isVerifiedAgent,
        reviewSummary,
      },
    });
  } catch (error) {
    console.error('getAgentProfile failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load agent.' });
  }
};
