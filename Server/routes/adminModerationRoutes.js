import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { getModerationQueue } from '../controllers/adminModerationController.js';
import {
  performModerationAction,
  performModerationBulk,
} from '../controllers/adminModerationActionsController.js';

const router = express.Router();

router.get('/queue', authenticate, requireAdmin, getModerationQueue);
router.post('/actions', authenticate, requireAdmin, performModerationAction);
router.post('/bulk', authenticate, requireAdmin, performModerationBulk);

export default router;