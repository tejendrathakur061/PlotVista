import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { processAvatarFile } from '../middlewares/avatarUpload.js';
import { processSellerDocument } from '../middlewares/sellerDocumentUpload.js';

import {
  listSessions,
  revokeOtherSessions,
  revokeSession,
  updateProfile,
  uploadAvatar,
} from '../controllers/userController.js';
import {
  getMySellerVerification,
  submitMySellerVerification,
  updateMySellerVerification,
} from '../controllers/sellerVerificationController.js';

const router = express.Router();

router.patch('/me/profile', authenticate, updateProfile);
router.get('/me/sessions', authenticate, listSessions);
router.post('/me/sessions/revoke-others', authenticate, revokeOtherSessions);
router.delete('/me/sessions/:sessionId', authenticate, revokeSession);
router.post('/me/avatar', authenticate, processAvatarFile, uploadAvatar);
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
