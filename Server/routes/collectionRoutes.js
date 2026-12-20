import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import {
  addListingToCollection,
  createCollection,
  deleteCollection,
  getCollection,
  getSharedCollection,
  listCollections,
  removeListingFromCollection,
  renameCollection,
  setCollectionShare,
} from '../controllers/collectionController.js';

const router = express.Router();

// Public share view: no authentication, Active listings only (server rule).
router.get('/share/:shareToken', getSharedCollection);

// Signed-in users only. Every query is limited to the caller's own collections.
router.get('/', authenticate, listCollections);
router.post('/', authenticate, createCollection);
router.get('/:id', authenticate, getCollection);
router.patch('/:id', authenticate, renameCollection);
router.delete('/:id', authenticate, deleteCollection);
router.patch('/:id/share', authenticate, setCollectionShare);
router.post('/:id/listings/:listingId', authenticate, addListingToCollection);
router.delete(
  '/:id/listings/:listingId',
  authenticate,
  removeListingFromCollection,
);

export default router;
