import mongoose from 'mongoose';
import User from '../models/User.js';
import Property from '../models/Property.js';
import { recordPropertyTransition } from '../utils/recordPropertyTransition.js';
import AdminDecision from '../models/AdminDecision.js';
import SellerVerification from '../models/SellerVerification.js';
import * as notificationService from '../services/notificationService.js';

const validId = (id, res) => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({ success: false, message: 'A valid user ID is required.' });
  return false;
};

export const listAdminUsers = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Only admins can manage users.' });
  }
  try {
    const { role, status, search, page = 1, limit, pageSize } = req.query;
    const filter = {};
    if (role) filter.role = role;
    if (status) filter.accountStatus = status;
    if (search) {
      const q = String(search).trim();
      filter.$or = [
        { name: { $regex: q, $options: 'i' } },
        { userName: { $regex: q, $options: 'i' } },
        { email: { $regex: q, $options: 'i' } },
      ];
    }
    const pageNum = Math.max(1, Number(page) || 1);
    const requestedLimit = Number(limit || pageSize || 20);
    const pageLimit = Math.min(100, Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : 20));
    const skip = (pageNum - 1) * pageLimit;
    const [users, total] = await Promise.all([
      User.find(filter)
        .select('name userName email role accountStatus statusReason statusChangedAt statusExpiresAt createdAt updatedAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageLimit)
        .lean(),
      User.countDocuments(filter),
    ]);
    return res.status(200).json({
      success: true,
      users,
      total,
      page: pageNum,
      limit: pageLimit,
      pagination: {
        page: pageNum,
        limit: pageLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / pageLimit)),
        hasNext: skip + pageLimit < total,
        hasPrev: pageNum > 1,
      },
    });
  } catch (error) {
    console.error('List admin users failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to load users.' });
  }
};

export const getAdminUser = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Only admins can manage users.' });
  }
  if (!validId(req.params.id, res)) return;
  try {
    const user = await User.findById(req.params.id)
      .select('name userName email role accountStatus statusReason statusChangedAt statusChangedBy statusExpiresAt createdAt')
      .lean();
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    let verification = null;
    if (user.role === 'seller') {
      verification = await SellerVerification.findOne({ userId: req.params.id }).lean();
    }
    const decisions = await AdminDecision.find({ targetType: { $in: ['User', 'user'] }, targetId: req.params.id })
      .sort({ createdAt: -1 })
      .lean();
    return res.status(200).json({ success: true, user, verification, decisions });
  } catch (error) {
    console.error('Get admin user failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to load user.' });
  }
};

export const banUserAccount = async ({ actor, targetId, reason, expiresAt = null, permanent = true, bulkId = null }) => {
  if (!reason || String(reason).trim().length === 0) {
    throw new Error('Reason is required.');
  }
  const cleanReason = String(reason).trim().slice(0, 500);
  const target = await User.findById(targetId);
  if (!target) throw new Error('User not found.');
  if (String(target._id) === String(actor._id)) throw new Error('You cannot ban yourself.');

  const now = new Date();
  target.accountStatus = 'banned';
  target.statusReason = cleanReason;
  target.statusChangedAt = now;
  target.statusChangedBy = actor._id;
  target.statusExpiresAt = expiresAt;
  await target.save();

  const activeListings = await Property.find({ sellerId: target._id, stage: 'active' });
  for (const listing of activeListings) {
    const from = listing.stage;
    listing.stage = 'withdrawn';
    await listing.save();
    await recordPropertyTransition({
      propertyId: listing._id,
      from,
      to: 'withdrawn',
      actor: actor._id,
    });
    try {
      await notificationService.notify(String(target._id), 'listing_status_changed', {
        listingId: String(listing._id),
        listingTitle: listing.title,
        oldStatus: 'active',
        newStatus: 'withdrawn',
        status: 'withdrawn',
        stage: 'withdrawn',
        message: 'Your listing was withdrawn because your account was banned.',
      });
    } catch (e) {
      console.error('notify failed', e?.message);
    }
  }

  await AdminDecision.create({
    actorId: actor._id,
    action: 'ban',
    targetType: 'User',
    targetId: target._id,
    note: cleanReason,
    bulkId: bulkId || null,
    meta: { expiresAt, permanent, bulkId: bulkId || null },
  });

  return { success: true, user: target };
};

export const banAdminUser = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Only admins can manage users.' });
  }
  if (!validId(req.params.id, res)) return;
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!reason || reason.length > 500) {
    return res.status(400).json({ success: false, message: 'Reason is required (max 500 chars).' });
  }
  const permanent = req.body?.permanent !== false;
  let expiresAt = null;
  if (!permanent && req.body?.expiresAt) {
    const d = new Date(req.body.expiresAt);
    if (!Number.isFinite(d.getTime()) || d <= new Date()) {
      return res.status(400).json({ success: false, message: 'expiresAt must be a future date.' });
    }
    expiresAt = d;
  }

  try {
    const result = await banUserAccount({
      actor: req.user,
      targetId: req.params.id,
      reason,
      expiresAt,
      permanent,
    });
    return res.status(200).json(result);
  } catch (error) {
    console.error('Ban user failed:', error.message);
    if (error.message === 'User not found.') {
      return res.status(404).json({ success: false, message: error.message });
    }
    if (error.message === 'You cannot ban yourself.') {
      return res.status(400).json({ success: false, message: error.message });
    }
    return res.status(500).json({ success: false, message: 'Unable to ban user.' });
  }
};

export const suspendAdminUser = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Only admins can manage users.' });
  }
  if (!validId(req.params.id, res)) return;
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
  if (!reason || reason.length > 500) {
    return res.status(400).json({ success: false, message: 'Reason is required (max 500 chars).' });
  }
  const d = new Date(req.body?.expiresAt);
  if (!Number.isFinite(d.getTime()) || d <= new Date()) {
    return res.status(400).json({ success: false, message: 'expiresAt is required and must be a future date.' });
  }

  try {
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }
    if (String(target._id) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot suspend yourself.' });
    }

    const now = new Date();
    target.accountStatus = 'suspended';
    target.statusReason = reason;
    target.statusChangedAt = now;
    target.statusChangedBy = req.user._id;
    target.statusExpiresAt = d;
    await target.save();

    await AdminDecision.create({
      actorId: req.user._id,
      action: 'suspend',
      targetType: 'User',
      targetId: target._id,
      note: reason,
      meta: { expiresAt: d },
    });

    return res.status(200).json({ success: true, user: target });
  } catch (error) {
    console.error('Suspend user failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to suspend user.' });
  }
};

export const reactivateAdminUser = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Only admins can manage users.' });
  }
  if (!validId(req.params.id, res)) return;
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : 'Reactivated by admin.';

  try {
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const now = new Date();
    const prev = target.accountStatus;
    target.accountStatus = 'active';
    target.statusReason = null;
    target.statusChangedAt = now;
    target.statusChangedBy = req.user._id;
    target.statusExpiresAt = null;
    await target.save();

    await AdminDecision.create({
      actorId: req.user._id,
      action: 'reactivate',
      targetType: 'User',
      targetId: target._id,
      note: reason,
      meta: { previousStatus: prev },
    });

    return res.status(200).json({ success: true, user: target });
  } catch (error) {
    console.error('Reactivate user failed:', error.message);
    return res.status(500).json({ success: false, message: 'Unable to reactivate user.' });
  }
};
