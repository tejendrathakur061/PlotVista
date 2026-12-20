import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { listAuditTrail, exportAuditTrail } from '../controllers/adminAuditController.js';

const router = express.Router();

router.get('/', authenticate, requireAdmin, listAuditTrail);
router.get('/export', authenticate, requireAdmin, exportAuditTrail);

export default router;
