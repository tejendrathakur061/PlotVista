import mongoose from 'mongoose';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import NotificationPreference from '../models/NotificationPreference.js';
import {
  NOTIFICATION_EVENTS,
  NOTIFICATION_EVENT_TYPES,
  defaultPreferenceFor,
  isNotificationEvent,
} from '../config/notificationEvents.js';

const toPreference = (row, eventType) => {
  const defaults = defaultPreferenceFor(eventType);
  return {
    eventType,
    label: NOTIFICATION_EVENTS[eventType]?.label || eventType,
    email: row ? Boolean(row.email) : defaults.email,
    inApp: row ? Boolean(row.inApp) : defaults.inApp,
  };
};

const ensurePreferences = async (userId) => {
  const existing = await NotificationPreference.find({ userId }).lean();
  const byEvent = new Map(
    existing.map((row) => [row.eventType, row]),
  );

  const result = [];
  for (const eventType of NOTIFICATION_EVENT_TYPES) {
    let row = byEvent.get(eventType);
    if (!row) {
      const defaults = defaultPreferenceFor(eventType);
      try {
        row = await NotificationPreference.findOneAndUpdate(
          { userId, eventType },
          {
            $setOnInsert: {
              userId,
              eventType,
              email: defaults.email,
              inApp: defaults.inApp,
            },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true },
        ).lean();
      } catch (error) {
        if (error?.code !== 11000) throw error;
        row = await NotificationPreference.findOne({ userId, eventType }).lean();
      }
      byEvent.set(eventType, row);
    }
    result.push(toPreference(row, eventType));
  }
  return result;
};

export const getNotificationPreferences = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    const preferences = await ensurePreferences(user._id);

    return res.status(200).json({
      success: true,
      emailNotificationsEnabled: user.emailNotificationsEnabled !== false,
      preferences,
    });
  } catch (error) {
    console.error('Load notification preferences failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load notification preferences.',
    });
  }
};

export const updateNotificationPreferences = async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({
      success: false,
      message: 'A valid preference update is required.',
    });
  }

  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }

    if (Object.hasOwn(body, 'emailNotificationsEnabled')) {
      if (typeof body.emailNotificationsEnabled !== 'boolean') {
        return res.status(400).json({
          success: false,
          message: 'emailNotificationsEnabled must be true or false.',
        });
      }
      user.emailNotificationsEnabled = body.emailNotificationsEnabled;
      await user.save();
    }

    const updates = [];
    if (Array.isArray(body.preferences)) {
      updates.push(...body.preferences);
    }
    if (typeof body.eventType === 'string') {
      updates.push(body);
    }

    for (const update of updates) {
      if (!update || typeof update !== 'object' || Array.isArray(update)) continue;
      const eventType = update.eventType;
      if (typeof eventType !== 'string' || !isNotificationEvent(eventType)) {
        return res.status(400).json({
          success: false,
          message: 'A valid event type is required.',
        });
      }
      const patch = {};
      if (Object.hasOwn(update, 'email')) {
        if (typeof update.email !== 'boolean') {
          return res.status(400).json({
            success: false,
            message: 'email must be true or false.',
          });
        }
        patch.email = update.email;
      }
      if (Object.hasOwn(update, 'inApp')) {
        if (typeof update.inApp !== 'boolean') {
          return res.status(400).json({
            success: false,
            message: 'inApp must be true or false.',
          });
        }
        patch.inApp = update.inApp;
      }
      if (Object.keys(patch).length === 0) continue;

      const setOnInsert = {
        userId: user._id,
        eventType,
        email: defaultPreferenceFor(eventType).email,
        inApp: defaultPreferenceFor(eventType).inApp,
      };
      for (const key of Object.keys(patch)) delete setOnInsert[key];

      await NotificationPreference.findOneAndUpdate(
        { userId: user._id, eventType },
        {
          $set: patch,
          $setOnInsert: setOnInsert,
        },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
    }

    const preferences = await ensurePreferences(user._id);

    return res.status(200).json({
      success: true,
      emailNotificationsEnabled: user.emailNotificationsEnabled !== false,
      preferences,
    });
  } catch (error) {
    console.error('Update notification preferences failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to update notification preferences.',
    });
  }
};

const toNotification = (doc) => ({
  id: String(doc._id),
  eventType: doc.eventType,
  payload: doc.payload || {},
  createdAt: doc.createdAt,
  readAt: doc.readAt || null,
  read: Boolean(doc.readAt),
  channelsDelivered: doc.channelsDelivered || [],
  status: doc.status,
});

export const listNotifications = async (req, res) => {
  try {
    const rows = await Notification.find({ recipientId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();
    return res.status(200).json({
      success: true,
      items: rows.map(toNotification),
    });
  } catch (error) {
    console.error('Load notifications failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load notifications.',
    });
  }
};

export const getUnreadCount = async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      recipientId: req.user._id,
      readAt: null,
    });
    return res.status(200).json({ success: true, count });
  } catch (error) {
    console.error('Unread count failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load unread count.',
    });
  }
};

export const markNotificationRead = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'A valid notification ID is required.',
    });
  }
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.user._id, readAt: null },
      { $set: { readAt: new Date() } },
      { new: true },
    ).lean();
    if (!notification) {
      // Either not found or already read; return current state if exists.
      const existing = await Notification.findOne({
        _id: req.params.id,
        recipientId: req.user._id,
      }).lean();
      if (!existing) {
        return res.status(404).json({
          success: false,
          message: 'Notification not found.',
        });
      }
      return res.status(200).json({
        success: true,
        notification: toNotification(existing),
      });
    }
    return res.status(200).json({
      success: true,
      notification: toNotification(notification),
    });
  } catch (error) {
    console.error('Mark read failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to mark notification as read.',
    });
  }
};

export const markAllNotificationsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { recipientId: req.user._id, readAt: null },
      { $set: { readAt: new Date() } },
    );
    return res.status(200).json({ success: true });
  } catch (error) {
    console.error('Mark all read failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to mark all notifications as read.',
    });
  }
};
