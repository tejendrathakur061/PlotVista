import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireActiveAccount } from '../middlewares/accountStatus.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { processPropertyImages } from '../middlewares/propertyImageUpload.js';
import { requireDraftPropertyOwner } from '../middlewares/requireDraftPropertyOwner.js';
import { processPropertyPhoto } from '../middlewares/processPropertyPhoto.js';
import { processPropertyVideo } from '../middlewares/processPropertyVideo.js';
import {
  approvePendingProperty,
  createDraftProperty,
  createProperty,
  expireListing,
  getMyProperty,
  getRenewalPreview,
  listMyProperties,
  listLiveAdminProperties,
  listPendingProperties,
  markListingRented,
  markListingSold,
  markListingUnderOffer,
  reactivateListing,
  rejectPendingProperty,
  renewListingWithToken,
  saveMyPropertyAsDraft,
  submitMyDraft,
  updateMyProperty,
  updateMyPropertyPrice,
  withdrawMyListing,
} from '../controllers/propertyController.js';
import {
  deleteMyPropertyImage,
  uploadMyPropertyImages,
} from '../controllers/propertyImagesController.js';
import {
  deleteMyPropertyPhoto,
  reorderMyPropertyPhotos,
  updateMyPropertyPhoto,
  uploadMyPropertyPhoto,
} from '../controllers/propertyPhotosController.js';
import {
  completeMyPropertyVideoUpload,
  deleteMyPropertyVideo,
  initMyPropertyVideoUpload,
  updateMyPropertyVideo,
  uploadMyPropertyVideo,
} from '../controllers/propertyVideosController.js';
import {
  deleteMyPropertyTour360,
  saveMyPropertyTour360,
} from '../controllers/propertyTour360Controller.js';

const router = express.Router();

router.post('/', authenticate, requireActiveAccount, createProperty);
router.post('/drafts', authenticate, requireActiveAccount, createDraftProperty);
router.get('/me', authenticate, listMyProperties);
router.get('/admin/pending', authenticate, requireAdmin, listPendingProperties);
router.get('/admin/live', authenticate, requireAdmin, listLiveAdminProperties);
router.get('/:id/renew', getRenewalPreview);
router.post('/:id/renew', renewListingWithToken);
router.patch(
  '/:id/approve',
  authenticate,
  requireAdmin,
  approvePendingProperty,
);
router.post('/:id/reject', authenticate, rejectPendingProperty);
router.post('/:id/withdraw', authenticate, requireActiveAccount, withdrawMyListing);
router.post(
  '/:id/under-offer',
  authenticate,
  requireAdmin,
  markListingUnderOffer,
);
router.post('/:id/sold', authenticate, requireAdmin, markListingSold);
router.post('/:id/rented', authenticate, requireAdmin, markListingRented);
router.post('/:id/expire', authenticate, requireAdmin, expireListing);
router.post('/:id/reactivate', authenticate, reactivateListing);
router.patch(
  '/:id/draft',
  authenticate,
  requireDraftPropertyOwner,
  saveMyPropertyAsDraft,
);
router.post(
  '/:id/photos',
  authenticate,
  requireDraftPropertyOwner,
  processPropertyPhoto,
  uploadMyPropertyPhoto,
);
router.delete(
  '/:id/photos/:photoId',
  authenticate,
  requireDraftPropertyOwner,
  deleteMyPropertyPhoto,
);
router.patch(
  '/:id/photos/reorder',
  authenticate,
  requireDraftPropertyOwner,
  reorderMyPropertyPhotos,
);
router.patch(
  '/:id/photos/:photoId',
  authenticate,
  requireDraftPropertyOwner,
  updateMyPropertyPhoto,
);
router.post(
  '/:id/video',
  authenticate,
  requireDraftPropertyOwner,
  processPropertyVideo,
  uploadMyPropertyVideo,
);
router.post(
  '/:id/video/upload-init',
  authenticate,
  requireDraftPropertyOwner,
  initMyPropertyVideoUpload,
);
router.post(
  '/:id/video/upload-complete',
  authenticate,
  requireDraftPropertyOwner,
  completeMyPropertyVideoUpload,
);
router.delete(
  '/:id/video/:videoId',
  authenticate,
  requireDraftPropertyOwner,
  deleteMyPropertyVideo,
);
router.patch(
  '/:id/video/:videoId',
  authenticate,
  requireDraftPropertyOwner,
  updateMyPropertyVideo,
);
router.put(
  '/:id/tour360',
  authenticate,
  requireDraftPropertyOwner,
  saveMyPropertyTour360,
);
router.delete(
  '/:id/tour360',
  authenticate,
  requireDraftPropertyOwner,
  deleteMyPropertyTour360,
);
router.post('/:id/submit', authenticate, requireActiveAccount, submitMyDraft);
router.get('/:id', authenticate, getMyProperty);
router.patch('/:id/price', authenticate, requireActiveAccount, updateMyPropertyPrice);
router.patch('/:id', authenticate, requireActiveAccount, updateMyProperty);


router.post(
  '/:id/images',
  authenticate,
  processPropertyImages,
  uploadMyPropertyImages,
);
router.delete('/:id/images', authenticate, deleteMyPropertyImage);

export default router;
