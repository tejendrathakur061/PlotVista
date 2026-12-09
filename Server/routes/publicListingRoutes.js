import express from 'express';
import {
  getPublicListing,
  searchListings,
} from '../controllers/listingSearchController.js';

const router = express.Router();

// Public buyer-facing endpoints: no authentication, Active listings only.
router.get('/search', searchListings);
router.get('/:id', getPublicListing);

export default router;
