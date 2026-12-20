import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireActiveAccount } from '../middlewares/accountStatus.js';
import { processDealDocument } from '../middlewares/dealDocumentUpload.js';
import { checkFeatureFlag } from '../middlewares/checkFeatureFlag.js';
import {
  listDeals,
  getDeal,
  getDealByOffer,
  uploadDealDocument,
  deleteDealDocument,
  listDealDocuments,
  transitionDeal,
  confirmCompletion,
  resolveDispute,
  createDealMilestone,
  deleteDealMilestone,
  getDealTimeline,
} from '../controllers/dealController.js';

const router = express.Router();
router.use(checkFeatureFlag('enable_deal_completion'));

router.get('/by-offer/:offerId', authenticate, getDealByOffer);
router.get('/:id/documents', authenticate, listDealDocuments);
router.post('/:id/documents', authenticate, requireActiveAccount, processDealDocument, uploadDealDocument);
router.delete('/:id/documents/:docId', authenticate, requireActiveAccount, deleteDealDocument);
router.post('/:id/transition', authenticate, requireActiveAccount, transitionDeal);
router.post('/:id/confirm-completion', authenticate, requireActiveAccount, confirmCompletion);
router.post('/:id/resolve-dispute', authenticate, requireActiveAccount, resolveDispute);
router.get('/:id/timeline', authenticate, getDealTimeline);
router.post('/:id/milestones', authenticate, requireActiveAccount, createDealMilestone);
router.delete('/:id/milestones/:milestoneId', authenticate, requireActiveAccount, deleteDealMilestone);
router.get('/:id', authenticate, getDeal);
router.get('/', authenticate, requireActiveAccount, listDeals);

export default router;
