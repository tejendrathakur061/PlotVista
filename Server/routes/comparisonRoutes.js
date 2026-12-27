import express from 'express';
import { checkFeatureFlag } from '../middlewares/checkFeatureFlag.js';
import { authenticate } from '../middlewares/authenticate.js';
import { requireActiveAccount } from '../middlewares/accountStatus.js';
import {
  getComparison,
  addComparison,
  removeComparison,
  clearComparison,
} from '../controllers/comparisonController.js';

const router = express.Router();
router.use(checkFeatureFlag('enable_comparison'));


router.get('/me', authenticate, getComparison);
router.post('/:listingId', authenticate, requireActiveAccount, addComparison);
// /me must come before /:listingId so "me" is not read as a listing id.
router.delete('/me', authenticate, requireActiveAccount, clearComparison);
router.delete('/:listingId', authenticate, requireActiveAccount, removeComparison);

export default router;
