import mongoose from 'mongoose';
import User from '../models/User.js';
import SellerVerification from '../models/SellerVerification.js';
import { getReviewSummaryForAgent } from './reviewController.js';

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
