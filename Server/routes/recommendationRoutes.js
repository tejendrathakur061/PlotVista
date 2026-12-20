import express from 'express';
import { checkFeatureFlag } from '../middlewares/checkFeatureFlag.js';
import {
  authenticate,
  optionalAuthenticate,
} from '../middlewares/authenticate.js';
import { requireActiveAccount } from '../middlewares/accountStatus.js';
import {
  dismissRecommendation,
  getMyRecommendations,
} from '../controllers/recommendationController.js';

const router = express.Router();
router.use(checkFeatureFlag('enable_recommendations'));


// Public home page can call this safely. Guests get an empty list; signed-in
// buyers get their own recommendations (query parameters are ignored).
router.get('/', optionalAuthenticate, getMyRecommendations);

// Auth required. Only active, signed-in buyers can dismiss a recommendation.
router.post(
  '/:listingId/dismiss',
  authenticate,
  requireActiveAccount,
  dismissRecommendation,
);

export default router;
