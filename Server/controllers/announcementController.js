import mongoose from 'mongoose';
import Announcement from '../models/Announcement.js';
import AnnouncementDismissal from '../models/AnnouncementDismissal.js';
import AdminDecision from '../models/AdminDecision.js';

const audienceForRole = (role) => {
  if (role === 'buyer') return 'buyers';
  if (role === 'seller') return 'agents';
  if (role === 'admin') return 'admins';
  return null;
};

const toPublic = (doc) => ({
  id: doc._id,
  title: doc.title,
  body: doc.body,
  style: doc.style,
  actionLabel: doc.actionLabel,
  actionUrl: doc.actionUrl,
});

export const getActiveAnnouncements = async (req, res) => {
  try {
    const now = new Date();
    const audiences = ['all'];
    if (req.user?.role) {
      const roleAudience = audienceForRole(req.user.role);
      if (roleAudience) audiences.push(roleAudience);
    }

    const query = {
      active: true,
      startsAt: { $lte: now },
      endsAt: { $gt: now },
      audience: { $in: audiences },
    };

    const announcements = await Announcement.find(query).sort({ startsAt: -1 }).lean();

    let dismissed = new Set();
    if (req.user?._id) {
      const dismissals = await AnnouncementDismissal.find({
        userId: req.user._id,
        announcementId: { $in: announcements.map((a) => a._id) },
      }).lean();
      dismissed = new Set(dismissals.map((d) => String(d.announcementId)));
    }

    const result = announcements
      .filter((a) => !dismissed.has(String(a._id)))
      .map(toPublic);

    return res.json({ announcements: result });
  } catch (error) {
    console.error('getActiveAnnouncements error:', error);
    return res.status(500).json({ message: 'Unable to load announcements.' });
  }
};

export const dismissAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid announcement id.' });
    }
    const announcement = await Announcement.findById(id);
    if (!announcement) {
      return res.status(404).json({ message: 'Announcement not found.' });
    }
    await AnnouncementDismissal.updateOne(
      { userId: req.user._id, announcementId: announcement._id },
      { $setOnInsert: { userId: req.user._id, announcementId: announcement._id, dismissedAt: new Date() } },
      { upsert: true },
    );
    return res.json({ success: true });
  } catch (error) {
    console.error('dismissAnnouncement error:', error);
    return res.status(500).json({ message: 'Unable to dismiss announcement.' });
  }
};

export const listAnnouncements = async (req, res) => {
  try {
    const now = new Date();
    const { status, active } = req.query;
    const query = {};
    if (active === 'true') query.active = true;
    if (active === 'false') query.active = false;

    if (status === 'active') {
      query.active = true;
      query.startsAt = { $lte: now };
      query.endsAt = { $gt: now };
    } else if (status === 'upcoming') {
      query.active = true;
      query.startsAt = { $gt: now };
    } else if (status === 'expired') {
      query.endsAt = { $lte: now };
    }

    const items = await Announcement.find(query).sort({ startsAt: -1 }).lean();
    return res.json({ announcements: items });
  } catch (error) {
    console.error('listAnnouncements error:', error);
    return res.status(500).json({ message: 'Unable to list announcements.' });
  }
};

export const createAnnouncement = async (req, res) => {
  try {
    const {
      title,
      body,
      audience,
      style,
      actionLabel,
      actionUrl,
      startsAt,
      endsAt,
      active,
    } = req.body || {};

    const doc = await Announcement.create({
      title,
      body,
      audience,
      style,
      actionLabel,
      actionUrl,
      startsAt,
      endsAt,
      active,
      createdBy: req.user._id,
    });

    await AdminDecision.create({
      actorId: req.user._id,
      action: 'announcement_created',
      targetType: 'Announcement',
      targetId: doc._id,
      meta: { title: doc.title, audience: doc.audience },
    });

    return res.status(201).json({ announcement: doc });
  } catch (error) {
    if (error?.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    console.error('createAnnouncement error:', error);
    return res.status(500).json({ message: 'Unable to create announcement.' });
  }
};

export const updateAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid announcement id.' });
    }
    const allowed = [
      'title',
      'body',
      'audience',
      'style',
      'actionLabel',
      'actionUrl',
      'startsAt',
      'endsAt',
      'active',
    ];
    const updates = {};
    for (const key of allowed) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, key)) {
        updates[key] = req.body[key];
      }
    }

    const doc = await Announcement.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });
    if (!doc) {
      return res.status(404).json({ message: 'Announcement not found.' });
    }

    await AdminDecision.create({
      actorId: req.user._id,
      action: 'announcement_updated',
      targetType: 'Announcement',
      targetId: doc._id,
      meta: { fields: Object.keys(updates) },
    });

    return res.json({ announcement: doc });
  } catch (error) {
    if (error?.name === 'ValidationError') {
      return res.status(400).json({ message: error.message });
    }
    console.error('updateAnnouncement error:', error);
    return res.status(500).json({ message: 'Unable to update announcement.' });
  }
};

export const deleteAnnouncement = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Invalid announcement id.' });
    }
    const doc = await Announcement.findByIdAndDelete(id);
    if (!doc) {
      return res.status(404).json({ message: 'Announcement not found.' });
    }

    await AdminDecision.create({
      actorId: req.user._id,
      action: 'announcement_deleted',
      targetType: 'Announcement',
      targetId: doc._id,
      meta: { title: doc.title },
    });

    return res.json({ success: true });
  } catch (error) {
    console.error('deleteAnnouncement error:', error);
    return res.status(500).json({ message: 'Unable to delete announcement.' });
  }
};
