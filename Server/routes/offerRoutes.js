import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireActiveAccount } from '../middlewares/accountStatus.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { checkFeatureFlag } from '../middlewares/checkFeatureFlag.js';
import {
  createOffer,
  listOffers,
  getOffer,
  acceptOffer,
  rejectOffer,
  counterOffer,
  withdrawOffer,
  acceptCounterOffer,
  rejectCounterOffer,
  getOfferChain,
} from '../controllers/offerController.js';

const router = express.Router();
router.use(checkFeatureFlag('enable_offers'));

// POST /api/offers — buyer submits an offer; limit is per buyer per listing.
router.post(
  '/',
  authenticate,
  requireActiveAccount,
  rateLimit('submit_offer', {
    scope: (req) => req.body?.listingId || 'unknown',
  }),
  createOffer,
);
// Agent-only offer responses. Allowed moves come from offerLifecycle.js.
router.post(
  '/:id/accept',
  authenticate,
  requireActiveAccount,
  rateLimit('accept_offer'),
  acceptOffer,
);
router.post(
  '/:id/reject',
  authenticate,
  requireActiveAccount,
  rateLimit('reject_offer'),
  rejectOffer,
);
router.post(
  '/:id/counter',
  authenticate,
  requireActiveAccount,
  rateLimit('counter_offer'),
  counterOffer,
);
// Buyer-only counter responses and withdrawal. Allowed moves come from offerLifecycle.js.
router.post(
  '/:id/withdraw',
  authenticate,
  requireActiveAccount,
  rateLimit('withdraw_offer'),
  withdrawOffer,
);
router.post(
  '/:id/accept-counter',
  authenticate,
  requireActiveAccount,
  rateLimit('accept_offer'),
  acceptCounterOffer,
);
router.post(
  '/:id/reject-counter',
  authenticate,
  requireActiveAccount,
  rateLimit('reject_offer'),
  rejectCounterOffer,
);
// GET /api/offers/:id/chain — full offer chain for the buyer or agent.
router.get('/:id/chain', authenticate, getOfferChain);
// GET /api/offers — buyer's own offers or agent's received offers.
router.get('/', authenticate, listOffers);
// GET /api/offers/:id — buyer or agent of that offer only.
router.get('/:id', authenticate, getOffer);

export default router;