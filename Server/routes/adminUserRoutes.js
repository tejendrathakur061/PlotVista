import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import {
  listAdminUsers,
  getAdminUser,
  banAdminUser,
  suspendAdminUser,
  reactivateAdminUser,
} from '../controllers/adminUserController.js';

const router = express.Router();

router.get('/', authenticate, requireAdmin, listAdminUsers);
router.get('/:id', authenticate, requireAdmin, getAdminUser);
router.post('/:id/ban', authenticate, requireAdmin, banAdminUser);
router.post('/:id/suspend', authenticate, requireAdmin, suspendAdminUser);
router.post('/:id/reactivate', authenticate, requireAdmin, reactivateAdminUser);

export default router;