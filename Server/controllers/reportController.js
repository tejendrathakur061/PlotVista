import Report from '../models/Report.js';
import { getRateLimit } from '../config/rateLimits.js';

// Rate-limit config for reports lives in rateLimits.js under 'report_content'.
// Re-exported here for documentation; middleware is applied at route level.

export const createReport = async (req, res) => {
  try {
    const reporterId = req.user?._id;
    if (!reporterId) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const { targetType, targetId, reason, details } = req.body || {};
    if (!['listing', 'user', 'message', 'review'].includes(targetType)) {
      return res.status(400).json({ success: false, message: 'Invalid targetType.' });
    }
    if (!targetId) {
      return res.status(400).json({ success: false, message: 'targetId is required.' });
    }
    if (!['spam', 'scam', 'offensive', 'duplicate', 'other'].includes(reason)) {
      return res.status(400).json({ success: false, message: 'Invalid reason.' });
    }

    try {
      const report = await Report.create({
        reporterId,
        targetType,
        targetId,
        reason,
        details: details || null,
      });
      return res.status(201).json({ success: true, report });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({
          success: false,
          message: 'You have already reported this target.',
        });
      }
      throw error;
    }
  } catch (error) {
    console.error('createReport failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Failed to create report.' });
  }
};

export const getMyReports = async (req, res) => {
  try {
    const reporterId = req.user?._id;
    if (!reporterId) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    const reports = await Report.find({ reporterId }).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ success: true, reports });
  } catch (error) {
    console.error('getMyReports failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Failed to load reports.' });
  }
};