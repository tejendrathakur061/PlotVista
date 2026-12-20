import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import {
  listFeatureFlags,
  createFeatureFlag,
  updateFeatureFlag,
  deleteFeatureFlag,
  getPublicFeatureFlags,
} from '../controllers/featureFlagController.js';

const router = express.Router();

router.get('/public', getPublicFeatureFlags);
router.get('/', authenticate, requireAdmin, listFeatureFlags);
router.post('/', authenticate, requireAdmin, createFeatureFlag);
router.patch('/:key', authenticate, requireAdmin, updateFeatureFlag);
router.delete('/:key', authenticate, requireAdmin, deleteFeatureFlag);

export default router;
