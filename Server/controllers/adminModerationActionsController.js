import mongoose from 'mongoose';
import Property from '../models/Property.js';
import Review from '../models/Review.js';
import Report from '../models/Report.js';
import AdminDecision from '../models/AdminDecision.js';
import User from '../models/User.js';
import { banUserAccount } from './adminUserController.js';
import { recordPropertyTransition } from '../utils/recordPropertyTransition.js';

const toId = (value) => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (value._id) return String(value._id);
  return String(value);
};

const validObjectId = (id) => mongoose.isValidObjectId(id);

const ACTION_ALIASES = {
  listing: {
    dismiss: ['dismiss', 'dismiss_flag', 'dismissFlag', 'clear_flag', 'clearFlag'],
    mark_reviewed: ['mark_reviewed', 'markReviewed', 'reviewed', 'keep'],
    reject: ['reject', 'reject_listing', 'rejectListing'],
    ban: ['ban', 'ban_owner', 'banOwner'],
  },
  review: {
    dismiss: ['dismiss', 'dismiss_flag', 'publish'],
    remove: ['remove', 'remove_review', 'delete'],
    ban: ['ban', 'ban_reviewer', 'banReviewer'],
  },
  report: {
    mark_reviewed: ['mark_reviewed', 'markReviewed', 'reviewed'],
    dismiss: ['dismiss', 'dismiss_report', 'dismissReport'],
    escalate: ['escalate', 'escalate_report', 'escalateReport'],
  },
  user: {
    ban: ['ban', 'ban_user', 'banUser'],
  },
};

const canonicalAction = (targetType, action) => {
  const map = ACTION_ALIASES[targetType];
  if (!map || typeof action !== 'string') return null;
  const normalized = action.trim().toLowerCase();
  for (const [canonical, aliases] of Object.entries(map)) {
    if (aliases.map((a) => a.toLowerCase()).includes(normalized)) {
      return canonical;
    }
  }
  return null;
};

const requireAdmin = (req, res) => {
  if (req.user?.role === 'admin') return true;
  res.status(403).json({ success: false, message: 'Only admins can manage moderation.' });
  return false;
};

const logDecision = async ({ actor, action, targetType, targetId, reason = null, bulkId = null, meta = null }) => {
  await AdminDecision.create({
    actorId: actor._id,
    action,
    targetType,
    targetId,
    note: reason || null,
    bulkId: bulkId || null,
    meta: { ...(meta || {}), reason: reason || null, bulkId: bulkId || null },
  });
};

export const performModerationAction = async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const { targetType, targetId, action, reason } = req.body || {};
  const normalizedType = String(targetType || '').trim().toLowerCase();
  if (!['listing', 'review', 'report', 'user'].includes(normalizedType)) {
    return res.status(400).json({ success: false, message: 'Invalid targetType.' });
  }
  if (!validObjectId(targetId)) {
    return res.status(400).json({ success: false, message: 'A valid targetId is required.' });
  }
  const canonical = canonicalAction(normalizedType, action);
  if (!canonical) {
    return res.status(400).json({ success: false, message: 'Invalid action for this target type.' });
  }

  const cleanReason = typeof reason === 'string' ? reason.trim() : '';

  try {
    if (normalizedType === 'listing') {
      const property = await Property.findById(targetId);
      if (!property) {
        return res.status(404).json({ success: false, message: 'Listing not found.' });
      }

      if (canonical === 'dismiss') {
        property.scamFlagged = false;
        property.scamFlagReason = null;
        await property.save();
      } else if (canonical === 'mark_reviewed') {
        // Keep the listing as-is; the review is recorded in the decision log.
      } else if (canonical === 'reject') {
        if (!cleanReason) {
          return res.status(400).json({ success: false, message: 'Reason is required.' });
        }
        const from = property.stage;
        property.stage = 'draft';
        property.rejectionReason = cleanReason;
        property.approvedAt = null;
        property.approvedBy = null;
        await property.save();
        await recordPropertyTransition({
          propertyId: property._id,
          from,
          to: 'draft',
          actor: req.user._id,
        });
      } else if (canonical === 'ban') {
        if (!cleanReason) {
          return res.status(400).json({ success: false, message: 'Reason is required.' });
        }
        await banUserAccount({
          actor: req.user,
          targetId: property.sellerId,
          reason: cleanReason,
        });
      }

      if (canonical !== 'ban') {
        await logDecision({
          actor: req.user,
          action: canonical,
          targetType: 'listing',
          targetId: property._id,
          reason: cleanReason || null,
        });
      } else {
        await logDecision({
          actor: req.user,
          action: 'ban',
          targetType: 'listing',
          targetId: property._id,
          reason: cleanReason,
          meta: { chainedUserId: property.sellerId },
        });
      }

      return res.status(200).json({ success: true, targetType: 'listing', targetId: toId(property._id), action: canonical });
    }

    if (normalizedType === 'review') {
      const review = await Review.findById(targetId);
      if (!review) {
        return res.status(404).json({ success: false, message: 'Review not found.' });
      }

      if (canonical === 'dismiss') {
        review.status = 'published';
        review.flaggedReason = null;
        review.flaggedAt = null;
        await review.save();
      } else if (canonical === 'remove') {
        review.status = 'removed';
        await review.save();
      } else if (canonical === 'ban') {
        if (!cleanReason) {
          return res.status(400).json({ success: false, message: 'Reason is required.' });
        }
        await banUserAccount({
          actor: req.user,
          targetId: review.reviewerId,
          reason: cleanReason,
        });
      }

      await logDecision({
        actor: req.user,
        action: canonical,
        targetType: 'review',
        targetId: review._id,
        reason: cleanReason || null,
        meta: canonical === 'ban' ? { chainedUserId: review.reviewerId } : null,
      });

      return res.status(200).json({ success: true, targetType: 'review', targetId: toId(review._id), action: canonical });
    }

    if (normalizedType === 'report') {
      const report = await Report.findById(targetId);
      if (!report) {
        return res.status(404).json({ success: false, message: 'Report not found.' });
      }

      if (canonical === 'mark_reviewed') {
        report.status = 'reviewed';
        await report.save();
      } else if (canonical === 'dismiss') {
        report.status = 'dismissed';
        await report.save();
      } else if (canonical === 'escalate') {
        report.status = 'reviewed';
        await report.save();

        if (report.targetType === 'listing') {
          await Property.updateOne(
            { _id: report.targetId },
            {
              $set: {
                scamFlagged: true,
                scamFlagReason: cleanReason || 'Escalated from report',
                scamFlagComputedAt: new Date(),
              },
            },
          );
        } else if (report.targetType === 'review') {
          await Review.updateOne(
            { _id: report.targetId },
            {
              $set: {
                status: 'flagged',
                flaggedReason: cleanReason || report.reason || 'Escalated from report',
                flaggedAt: new Date(),
              },
            },
          );
        }
      }

      await logDecision({
        actor: req.user,
        action: canonical,
        targetType: 'report',
        targetId: report._id,
        reason: cleanReason || null,
        meta: { reportTargetType: report.targetType, reportTargetId: report.targetId },
      });

      return res.status(200).json({ success: true, targetType: 'report', targetId: toId(report._id), action: canonical });
    }

    if (normalizedType === 'user') {
      if (canonical !== 'ban') {
        return res.status(400).json({ success: false, message: 'Invalid action for this target type.' });
      }
      if (!cleanReason) {
        return res.status(400).json({ success: false, message: 'Reason is required.' });
      }
      await banUserAccount({
        actor: req.user,
        targetId,
        reason: cleanReason,
      });
      return res.status(200).json({ success: true, targetType: 'user', targetId, action: 'ban' });
    }

    return res.status(400).json({ success: false, message: 'Unsupported target type.' });
  } catch (error) {
    console.error('moderation action failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to perform moderation action.' });
  }
};

export const performModerationBulk = async (req, res) => {
  if (!requireAdmin(req, res)) return;
  const { targetType, targetIds, action, reason } = req.body || {};
  const normalizedType = String(targetType || '').trim().toLowerCase();
  if (!['listing', 'review', 'report', 'user'].includes(normalizedType)) {
    return res.status(400).json({ success: false, message: 'Invalid targetType.' });
  }
  if (!Array.isArray(targetIds) || targetIds.length === 0) {
    return res.status(400).json({ success: false, message: 'targetIds must be a non-empty array.' });
  }
  const canonical = canonicalAction(normalizedType, action);
  if (!canonical) {
    return res.status(400).json({ success: false, message: 'Invalid action for this target type.' });
  }

  const cleanReason = typeof reason === 'string' ? reason.trim() : '';
  if (canonical === 'ban' || canonical === 'reject') {
    if (!cleanReason) {
      return res.status(400).json({ success: false, message: 'Reason is required.' });
    }
  }

  const bulkId = new mongoose.Types.ObjectId();
  const results = [];

  for (const rawId of targetIds) {
    const id = toId(rawId);
    if (!validObjectId(id)) {
      results.push({ id, success: false, error: 'Invalid id.' });
      continue;
    }

    try {
      if (normalizedType === 'report') {
        const report = await Report.findById(id);
        if (!report) throw new Error('Report not found.');
        if (canonical === 'mark_reviewed') {
          report.status = 'reviewed';
          await report.save();
        } else if (canonical === 'dismiss') {
          report.status = 'dismissed';
          await report.save();
        } else if (canonical === 'escalate') {
          report.status = 'reviewed';
          await report.save();
          if (report.targetType === 'listing') {
            await Property.updateOne(
              { _id: report.targetId },
              { $set: { scamFlagged: true, scamFlagReason: cleanReason || 'Escalated from report', scamFlagComputedAt: new Date() } },
            );
          } else if (report.targetType === 'review') {
            await Review.updateOne(
              { _id: report.targetId },
              { $set: { status: 'flagged', flaggedReason: cleanReason || report.reason || 'Escalated from report', flaggedAt: new Date() } },
            );
          }
        } else {
          throw new Error('Unsupported bulk action.');
        }

        await logDecision({
          actor: req.user,
          action: canonical,
          targetType: 'report',
          targetId: report._id,
          reason: cleanReason || null,
          bulkId,
          meta: { reportTargetType: report.targetType, reportTargetId: report.targetId },
        });
        results.push({ id, success: true });
      } else if (normalizedType === 'review') {
        const review = await Review.findById(id);
        if (!review) throw new Error('Review not found.');
        if (canonical === 'dismiss') {
          review.status = 'published';
          review.flaggedReason = null;
          review.flaggedAt = null;
          await review.save();
        } else if (canonical === 'remove') {
          review.status = 'removed';
          await review.save();
        } else if (canonical === 'mark_reviewed') {
          review.status = 'published';
          review.flaggedReason = null;
          review.flaggedAt = null;
          await review.save();
        } else {
          throw new Error('Unsupported bulk action.');
        }

        await logDecision({
          actor: req.user,
          action: canonical,
          targetType: 'review',
          targetId: review._id,
          reason: cleanReason || null,
          bulkId,
        });
        results.push({ id, success: true });
      } else if (normalizedType === 'user') {
        if (canonical !== 'ban') throw new Error('Unsupported bulk action.');
        await banUserAccount({
          actor: req.user,
          targetId: id,
          reason: cleanReason,
          bulkId,
        });
        results.push({ id, success: true });
      } else if (normalizedType === 'listing') {
        const property = await Property.findById(id);
        if (!property) throw new Error('Listing not found.');
        if (canonical === 'dismiss') {
          property.scamFlagged = false;
          property.scamFlagReason = null;
          await property.save();
        } else if (canonical === 'mark_reviewed') {
          // Keep as-is.
        } else {
          throw new Error('Unsupported bulk action.');
        }
        await logDecision({
          actor: req.user,
          action: canonical,
          targetType: 'listing',
          targetId: property._id,
          reason: cleanReason || null,
          bulkId,
        });
        results.push({ id, success: true });
      }
    } catch (error) {
      results.push({ id, success: false, error: error?.message || 'Failed.' });
    }
  }

  const succeeded = results.filter((r) => r.success).length;
  return res.status(200).json({
    success: true,
    bulkId,
    results,
    summary: {
      total: results.length,
      succeeded,
      failed: results.length - succeeded,
    },
  });
};

export const listDecisions = async (req, res) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Only admins can view decisions.' });
  }
  try {
    const {
      actor,
      actorId,
      action,
      targetType,
      dateFrom,
      dateTo,
      startDate,
      endDate,
      from,
      to,
      search,
      q,
      page = 1,
      limit,
      pageSize,
    } = req.query || {};

    const filter = {};
    const actorFilter = actor || actorId;
    if (actorFilter) {
      if (validObjectId(actorFilter)) {
        filter.actorId = actorFilter;
      } else {
        // Allow filtering by admin name when an id is not provided.
        const users = await User.find({
          $or: [
            { name: { $regex: String(actorFilter), $options: 'i' } },
            { userName: { $regex: String(actorFilter), $options: 'i' } },
            { email: { $regex: String(actorFilter), $options: 'i' } },
          ],
        }).select('_id').lean();
        filter.actorId = { $in: users.map((u) => u._id) };
      }
    }
    if (action) filter.action = String(action).trim();
    if (targetType) filter.targetType = String(targetType).trim();

    const searchTerm = search || q;
    if (searchTerm) {
      const term = String(searchTerm).trim();
      filter.$or = [
        { targetId: { $regex: term, $options: 'i' } },
        { note: { $regex: term, $options: 'i' } },
      ];
    }
    const fromDate = dateFrom || startDate || from;
    const toDate = dateTo || endDate || to;
    if (fromDate) {
      const d = new Date(fromDate);
      if (Number.isFinite(d.getTime())) {
        filter.createdAt = { ...(filter.createdAt || {}), $gte: d };
      }
    }
    if (toDate) {
      const d = new Date(toDate);
      if (Number.isFinite(d.getTime())) {
        filter.createdAt = { ...(filter.createdAt || {}), $lte: d };
      }
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const requestedLimit = Number(limit || pageSize || 20);
    const pageLimit = Math.min(100, Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : 20));
    const skip = (pageNum - 1) * pageLimit;

    const [decisions, total] = await Promise.all([
      AdminDecision.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageLimit)
        .populate('actorId', 'name email')
        .lean(),
      AdminDecision.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      decisions,
      total,
      page: pageNum,
      limit: pageLimit,
      pagination: {
        page: pageNum,
        limit: pageLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageLimit)),
      },
    });
  } catch (error) {
    console.error('listDecisions failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Failed to load decisions.' });
  }
};