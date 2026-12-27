import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { processAvatarFile } from '../middlewares/avatarUpload.js';
import { processSellerDocument } from '../middlewares/sellerDocumentUpload.js';

import {
  changePassword,
  listSessions,
  revokeOtherSessions,
  revokeSession,
  updateCurrency,
  updateLanguage,
  updateProfile,
  uploadAvatar,
} from '../controllers/userController.js';
import {
  clearRecentlyViewed,
  listRecentlyViewed,
  mergeRecentlyViewed,
  recordRecentlyViewed,
} from '../controllers/recentlyViewedController.js';
import {
  decideSellerVerification,
  getMySellerVerification,
  listSellerVerifications,
  submitMySellerVerification,
  updateMySellerVerification,
} from '../controllers/sellerVerificationController.js';

const router = express.Router();

router.patch('/me/profile', authenticate, updateProfile);
router.patch('/me/password', authenticate, changePassword);
router.patch('/me/language', authenticate, updateLanguage);
router.patch('/me/currency', authenticate, updateCurrency);
router.get('/me/sessions', authenticate, listSessions);
router.post('/me/sessions/revoke-others', authenticate, revokeOtherSessions);
router.delete('/me/sessions/:sessionId', authenticate, revokeSession);
router.get('/me/recently-viewed', authenticate, listRecentlyViewed);
router.post(
  '/me/recently-viewed/merge',
  authenticate,
  mergeRecentlyViewed,
);
router.post(
  '/me/recently-viewed/:id',
  authenticate,
  recordRecentlyViewed,
);
router.delete(
  '/me/recently-viewed',
  authenticate,
  clearRecentlyViewed,
);
router.post('/me/avatar', authenticate, processAvatarFile, uploadAvatar);
router.get('/admin/seller-verifications', authenticate, requireAdmin, listSellerVerifications);
router.patch(
  '/admin/seller-verifications/:id',
  authenticate,
  requireAdmin,
  decideSellerVerification,
);
router.get('/me/seller-verification', authenticate, getMySellerVerification);
router.post(
  '/me/seller-verification',
  authenticate,
  processSellerDocument,
  submitMySellerVerification,
);
router.patch(
  '/me/seller-verification',
  authenticate,
  processSellerDocument,
  updateMySellerVerification,
);

export default router;
