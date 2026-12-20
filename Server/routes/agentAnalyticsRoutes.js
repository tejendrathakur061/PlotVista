import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import {
  getAgentAnalyticsTrends,
  getAgentListingAnalytics,
  getAgentListingBenchmark,
  listAgentListingAnalytics,
} from '../controllers/agentAnalyticsController.js';

const router = express.Router();

router.get('/trends', authenticate, getAgentAnalyticsTrends);
router.get('/listings', authenticate, listAgentListingAnalytics);
router.get('/listings/:id/benchmark', authenticate, getAgentListingBenchmark);
router.get('/listings/:id', authenticate, getAgentListingAnalytics);

export default router;
