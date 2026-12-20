import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { listReports, updateReportStatus } from '../controllers/adminReportController.js';

const router = express.Router();

router.get('/reports', authenticate, requireAdmin, listReports);
router.patch('/reports/:id', authenticate, requireAdmin, updateReportStatus);

export default router;