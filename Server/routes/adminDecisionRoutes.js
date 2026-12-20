import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { listDecisions } from '../controllers/adminModerationActionsController.js';

const router = express.Router();

router.get('/', authenticate, requireAdmin, listDecisions);

export default router;