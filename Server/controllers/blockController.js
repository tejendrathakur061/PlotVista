import Block from '../models/Block.js';
import mongoose from 'mongoose';

export const blockUser = async (req, res) => {
  try {
    const blockerId = req.user?._id;
    if (!blockerId) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const blockedUserId = req.params.userId;
    if (!mongoose.isValidObjectId(blockedUserId)) {
      return res.status(400).json({ success: false, message: 'Invalid userId.' });
    }
    if (String(blockerId) === String(blockedUserId)) {
      return res.status(400).json({ success: false, message: 'You cannot block yourself.' });
    }

    try {
      const block = await Block.create({ blockerId, blockedUserId });
      return res.status(201).json({ success: true, block });
    } catch (error) {
      if (error?.code === 11000) {
        // Idempotent: already blocked.
        const existing = await Block.findOne({ blockerId, blockedUserId }).lean();
        return res.status(200).json({ success: true, block: existing });
      }
      throw error;
    }
  } catch (error) {
    console.error('blockUser failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Failed to block user.' });
  }
};

export const unblockUser = async (req, res) => {
  try {
    const blockerId = req.user?._id;
    if (!blockerId) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const blockedUserId = req.params.userId;
    if (!mongoose.isValidObjectId(blockedUserId)) {
      return res.status(400).json({ success: false, message: 'Invalid userId.' });
    }
    await Block.deleteOne({ blockerId, blockedUserId });
    return res.status(200).json({ success: true, message: 'Unblocked.' });
  } catch (error) {
    console.error('unblockUser failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Failed to unblock user.' });
  }
};

export const getMyBlocks = async (req, res) => {
  try {
    const blockerId = req.user?._id;
    if (!blockerId) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const blocks = await Block.find({ blockerId })
      .populate('blockedUserId', 'name userName email')
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, blocks });
  } catch (error) {
    console.error('getMyBlocks failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Failed to load blocks.' });
  }
};