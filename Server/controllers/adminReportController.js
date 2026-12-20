import Report from '../models/Report.js';
import Review from '../models/Review.js';
import AdminDecision from '../models/AdminDecision.js';
import * as notificationService from '../services/notificationService.js';

export const listReports = async (req, res) => {
  try {
    const { status, reason, targetType, page = 1 } = req.query || {};
    const filter = {};
    if (status && ['open', 'reviewed', 'dismissed'].includes(status)) {
      filter.status = status;
    }
    if (reason && ['spam', 'scam', 'offensive', 'duplicate', 'other'].includes(reason)) {
      filter.reason = reason;
    }
    if (targetType && ['listing', 'user', 'message', 'review'].includes(targetType)) {
      filter.targetType = targetType;
    }
    const limit = 20;
    const skip = (Number(page) - 1) * limit;
    const [reports, total] = await Promise.all([
      Report.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Report.countDocuments(filter),
    ]);
    return res.status(200).json({ success: true, reports, total, page: Number(page) });
  } catch (error) {
    console.error('listReports failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Failed to load reports.' });
  }
};

export const updateReportStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, note, flagReview } = req.body || {};
    if (!['reviewed', 'dismissed'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }
    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ success: false, message: 'Report not found.' });
    }
    const previousStatus = report.status;
    report.status = status;
    await report.save();

    await AdminDecision.create({
      actorId: req.user._id,
      action: `report_${status}`,
      targetType: 'report',
      targetId: report._id,
      note: note || null,
      meta: { previousStatus, reason: report.reason },
    });

    if (flagReview && report.targetType === 'review') {
      const review = await Review.findById(report.targetId);
      if (review) {
        review.status = 'flagged';
        await review.save();
        await AdminDecision.create({
          actorId: req.user._id,
          action: 'review_flagged',
          targetType: 'review',
          targetId: review._id,
          note: note || null,
          meta: { reportId: report._id },
        });
        notificationService.notify(review.agentId, 'review_flagged', {
          reviewId: String(review._id),
          listingId: String(review.listingId),
          message: 'One of your reviews was flagged for moderation.',
        }).catch(() => undefined);
      }
    }

    return res.status(200).json({ success: true, report });
  } catch (error) {
    console.error('updateReportStatus failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Failed to update report.' });
  }
};