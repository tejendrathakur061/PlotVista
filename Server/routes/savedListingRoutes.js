import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireActiveAccount } from '../middlewares/accountStatus.js';
import {
  listSavedListings,
  saveListing,
  setSavedCollections,
  unsaveListing,
} from '../controllers/savedListingController.js';

const router = express.Router();

// Signed-in users only. The server enforces Active-only on save.
router.get('/', authenticate, listSavedListings);
router.post('/:listingId', authenticate, requireActiveAccount, saveListing);
router.put('/:listingId/collections', authenticate, setSavedCollections);
router.delete('/:listingId', authenticate, unsaveListing);

export default router;
