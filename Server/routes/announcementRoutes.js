import express from 'express';
import { optionalAuthenticate, authenticate } from '../middlewares/authenticate.js';
import {
  getActiveAnnouncements,
  dismissAnnouncement,
} from '../controllers/announcementController.js';

const router = express.Router();

router.get('/active', optionalAuthenticate, getActiveAnnouncements);
router.post('/:id/dismiss', authenticate, dismissAnnouncement);

export default router;
