import mongoose from 'mongoose';
import Review from '../models/Review.js';
import Appointment from '../models/Appointment.js';
import { EDIT_WINDOW_DAYS, REVIEW_BODY_MAX_CHARS, MAX_REPORTS_BEFORE_AUTO_FLAG } from '../config/reviewPolicy.js';
import Report from '../models/Report.js';
import * as notificationService from '../services/notificationService.js';

const validId = (id, res) => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({ success: false, message: 'A valid id is required.' });
  return false;
};

export const createReview = async (req, res) => {
  try {
    const reviewerId = req.user._id;
    const { appointmentId, rating, body } = req.body || {};
    if (!mongoose.isValidObjectId(appointmentId)) {
      return res.status(400).json({ success: false, message: 'A valid appointmentId is required.' });
    }
    const r = Number(rating);
    if (!Number.isInteger(r) || r < 1 || r > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be an integer 1-5.' });
    }
    if (!body || typeof body !== 'string' || !body.trim()) {
      return res.status(400).json({ success: false, message: 'body is required.' });
    }
    if (body.trim().length > REVIEW_BODY_MAX_CHARS) {
      return res.status(400).json({ success: false, message: `body must be at most ${REVIEW_BODY_MAX_CHARS} chars.` });
    }

    const appt = await Appointment.findById(appointmentId).lean();
    if (!appt) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }
    if (String(appt.buyerId) !== String(reviewerId)) {
      return res.status(403).json({ success: false, message: 'Only the buyer can review this appointment.' });
    }
    if (appt.status !== 'completed') {
      return res.status(403).json({ success: false, message: 'Reviews are only allowed after a completed appointment.' });
    }

    const existing = await Review.findOne({ appointmentId }).lean();
    if (existing) {
      return res.status(409).json({ success: false, message: 'A review already exists for this appointment.' });
    }

    const review = await Review.create({
      appointmentId,
      listingId: appt.listingId,
      agentId: appt.agentId,
      reviewerId,
      rating: r,
      body: body.trim(),
      status: 'published',
    });

    notificationService.notify(appt.agentId, 'review_received', {
      listingId: String(appt.listingId),
      reviewerName: req.user?.name || 'A buyer',
      rating: r,
      reviewId: String(review._id),
      message: `${req.user?.name || 'A buyer'} left a ${r}-star review.`,
    }).catch(() => undefined);

    return res.status(201).json({ success: true, review });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ success: false, message: 'A review already exists for this appointment.' });
    }
    console.error('createReview failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to create review.' });
  }
};

export const listReviews = async (req, res) => {
  try {
    const { listingId, agentId, reviewerId, status } = req.query || {};
    const filter = {};
    if (listingId && mongoose.isValidObjectId(listingId)) filter.listingId = listingId;
    if (agentId && mongoose.isValidObjectId(agentId)) filter.agentId = agentId;
    if (reviewerId && mongoose.isValidObjectId(reviewerId)) filter.reviewerId = reviewerId;

    const isOwner = req.user && (req.user.role === 'admin');
    // Public: only published. Authenticated non-admin sees own reviews regardless.
    if (!req.user) {
      filter.status = { $in: ['published', 'flagged'] };
    } else if (req.user.role !== 'admin') {
      filter.$or = [{ status: { $in: ['published', 'flagged'] } }, { reviewerId: req.user._id }];
    } else if (status) {
      filter.status = status;
    }

    const reviews = await Review.find(filter)
      .sort({ createdAt: -1 })
      .populate('reviewerId', 'name')
      .populate('agentId', 'name')
      .lean();
    return res.status(200).json({ success: true, reviews });
  } catch (error) {
    console.error('listReviews failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load reviews.' });
  }
};

export const getReview = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const review = await Review.findById(req.params.id).lean();
    if (!review) return res.status(404).json({ success: false, message: 'Review not found.' });
    if (review.status === 'removed') {
      const isOwner = req.user && (String(review.reviewerId) === String(req.user._id) || req.user.role === 'admin');
      if (!isOwner) {
        return res.status(404).json({ success: false, message: 'Review not found.' });
      }
    }
    return res.status(200).json({ success: true, review });
  } catch (error) {
    console.error('getReview failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to load review.' });
  }
};

export const updateReview = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ success: false, message: 'Review not found.' });
    if (String(review.reviewerId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the author can edit.' });
    }
    const now = new Date();
    const windowMs = EDIT_WINDOW_DAYS * 24 * 60 * 60 * 1000;
    if (now.getTime() - new Date(review.createdAt).getTime() > windowMs) {
      return res.status(403).json({ success: false, message: 'Edit window has expired.' });
    }
    const { rating, body } = req.body || {};
    if (rating !== undefined) {
      const r = Number(rating);
      if (!Number.isInteger(r) || r < 1 || r > 5) {
        return res.status(400).json({ success: false, message: 'Rating must be an integer 1-5.' });
      }
      review.rating = r;
    }
    if (body !== undefined) {
      if (typeof body !== 'string' || !body.trim()) {
        return res.status(400).json({ success: false, message: 'body cannot be empty.' });
      }
      if (body.trim().length > REVIEW_BODY_MAX_CHARS) {
        return res.status(400).json({ success: false, message: `body must be at most ${REVIEW_BODY_MAX_CHARS} chars.` });
      }
      review.body = body.trim();
    }
    await review.save();
    return res.status(200).json({ success: true, review: review.toObject ? review.toObject() : review });
  } catch (error) {
    console.error('updateReview failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to update review.' });
  }
};

export const deleteReview = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ success: false, message: 'Review not found.' });
    if (String(review.reviewerId) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only the author can delete.' });
    }
    review.status = 'removed';
    await review.save();
    return res.status(200).json({ success: true, message: 'Review removed.' });
  } catch (error) {
    console.error('deleteReview failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to delete review.' });
  }
};

export const respondToReview = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const { body } = req.body || {};
    if (!body || typeof body !== 'string' || !body.trim()) {
      return res.status(400).json({ success: false, message: 'body is required.' });
    }
    if (body.trim().length > REVIEW_BODY_MAX_CHARS) {
      return res.status(400).json({ success: false, message: `body must be at most ${REVIEW_BODY_MAX_CHARS} chars.` });
    }
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ success: false, message: 'Review not found.' });
    if (String(review.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the reviewed agent can respond.' });
    }
    if (review.agentResponse) {
      return res.status(400).json({ success: false, message: 'A response already exists for this review.' });
    }
    review.agentResponse = { body: body.trim(), respondedAt: new Date() };
    await review.save();

    notificationService.notify(review.reviewerId, 'review_response_received', {
      reviewId: String(review._id),
      listingId: String(review.listingId),
      message: 'The agent responded to your review.',
    }).catch(() => undefined);

    return res.status(200).json({ success: true, review: review.toObject ? review.toObject() : review });
  } catch (error) {
    console.error('respondToReview failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to respond to review.' });
  }
};

export const editResponse = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const { body } = req.body || {};
    if (!body || typeof body !== 'string' || !body.trim()) {
      return res.status(400).json({ success: false, message: 'body is required.' });
    }
    if (body.trim().length > REVIEW_BODY_MAX_CHARS) {
      return res.status(400).json({ success: false, message: `body must be at most ${REVIEW_BODY_MAX_CHARS} chars.` });
    }
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ success: false, message: 'Review not found.' });
    if (String(review.agentId) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the reviewed agent can edit the response.' });
    }
    if (!review.agentResponse) {
      return res.status(400).json({ success: false, message: 'No response exists to edit.' });
    }
    review.agentResponse.body = body.trim();
    review.agentResponse.respondedAt = new Date();
    await review.save();
    return res.status(200).json({ success: true, review: review.toObject ? review.toObject() : review });
  } catch (error) {
    console.error('editResponse failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to edit response.' });
  }
};

export const reportReview = async (req, res) => {
  try {
    if (!validId(req.params.id, res)) return;
    const review = await Review.findById(req.params.id);
    if (!review) return res.status(404).json({ success: false, message: 'Review not found.' });
    const { reason, details } = req.body || {};
    if (!['spam', 'scam', 'offensive', 'duplicate', 'other'].includes(reason)) {
      return res.status(400).json({ success: false, message: 'Invalid reason.' });
    }
    try {
      const report = await Report.create({
        reporterId: req.user._id,
        targetType: 'review',
        targetId: review._id,
        reason,
        details: details || null,
      });
      const count = await Report.countDocuments({ targetType: 'review', targetId: review._id });
      if (count >= MAX_REPORTS_BEFORE_AUTO_FLAG && review.status !== 'removed') {
        review.status = 'flagged';
        await review.save();
      }
      return res.status(201).json({ success: true, report });
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({ success: false, message: 'You have already reported this review.' });
      }
      throw error;
    }
  } catch (error) {
    console.error('reportReview failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to report review.' });
  }
};

export const getReviewSummaryForListing = async (listingId) => {
  const agg = await Review.aggregate([
    { $match: { listingId: new mongoose.Types.ObjectId(listingId), status: 'published' } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const row = agg[0];
  return {
    averageRating: row ? Math.round(row.avg * 10) / 10 : null,
    reviewCount: row ? row.count : 0,
  };
};

export const getReviewSummaryForAgent = async (agentId) => {
  const agg = await Review.aggregate([
    { $match: { agentId: new mongoose.Types.ObjectId(agentId), status: 'published' } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const row = agg[0];
  return {
    averageRating: row ? Math.round(row.avg * 10) / 10 : null,
    reviewCount: row ? row.count : 0,
  };
};
