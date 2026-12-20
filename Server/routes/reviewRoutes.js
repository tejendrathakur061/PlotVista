import express from 'express';
import { authenticate, optionalAuthenticate } from '../middlewares/authenticate.js';
import { requireActiveAccount } from '../middlewares/accountStatus.js';
import rateLimit from '../middlewares/rateLimit.js';
import {
  createReview,
  listReviews,
  getReview,
  updateReview,
  deleteReview,
  respondToReview,
  editResponse,
  reportReview,
} from '../controllers/reviewController.js';

const router = express.Router();

router.get('/', optionalAuthenticate, listReviews);
router.get('/:id', optionalAuthenticate, getReview);
router.post('/', authenticate, requireActiveAccount, createReview);
router.patch('/:id', authenticate, requireActiveAccount, updateReview);
router.delete('/:id', authenticate, deleteReview);
router.post('/:id/report', authenticate, rateLimit('report_content'), reportReview);
router.post('/:id/respond', authenticate, requireActiveAccount, respondToReview);
router.patch('/:id/respond', authenticate, requireActiveAccount, editResponse);
router.post('/:id/report', authenticate, rateLimit('report_content'), reportReview);

export default router;
