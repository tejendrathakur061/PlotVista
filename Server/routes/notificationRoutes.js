import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  listNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
} from '../controllers/notificationController.js';

const router = express.Router();

router.get('/preferences', authenticate, getNotificationPreferences);
router.patch('/preferences', authenticate, updateNotificationPreferences);

router.get('/', authenticate, listNotifications);
router.get('/unread-count', authenticate, getUnreadCount);
router.post('/read-all', authenticate, markAllNotificationsRead);
router.post('/:id/read', authenticate, markNotificationRead);

export default router;
