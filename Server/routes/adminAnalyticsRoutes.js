import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { getAnalyticsOverview } from '../controllers/adminAnalyticsController.js';

const router = express.Router();

router.get('/overview', authenticate, requireAdmin, getAnalyticsOverview);

export default router;