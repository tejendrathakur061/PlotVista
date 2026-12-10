import express from 'express';
import {
  getPublicListing,
  recentListings,
  searchListings,
} from '../controllers/listingSearchController.js';

const router = express.Router();

// Public buyer-facing endpoints: no authentication, Active listings only.
router.get('/search', searchListings);
// Before /:id so "recent" is not read as a listing id.
router.get('/recent', recentListings);
router.get('/:id', getPublicListing);

export default router;
