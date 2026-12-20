import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import rateLimit from '../middlewares/rateLimit.js';
import { createReport, getMyReports } from '../controllers/reportController.js';

const router = express.Router();

// POST /api/reports
router.post('/', authenticate, rateLimit('report_content'), createReport);
// GET /api/reports/me
router.get('/me', authenticate, getMyReports);

export default router;