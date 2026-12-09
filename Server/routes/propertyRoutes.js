import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { processPropertyImages } from '../middlewares/propertyImageUpload.js';
import { requireDraftPropertyOwner } from '../middlewares/requireDraftPropertyOwner.js';
import { processPropertyPhoto } from '../middlewares/processPropertyPhoto.js';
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

const router = express.Router();

router.post('/', authenticate, createProperty);
router.post('/drafts', authenticate, createDraftProperty);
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
router.post('/:id/withdraw', authenticate, withdrawMyListing);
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
router.post('/:id/submit', authenticate, submitMyDraft);
router.get('/:id', authenticate, getMyProperty);
router.patch('/:id', authenticate, updateMyProperty);


router.post(
  '/:id/images',
  authenticate,
  processPropertyImages,
  uploadMyPropertyImages,
);
router.delete('/:id/images', authenticate, deleteMyPropertyImage);

export default router;
