import express from 'express';
import { checkFeatureFlag } from '../middlewares/checkFeatureFlag.js';
import { authenticate } from '../middlewares/authenticate.js';
import { requireActiveAccount } from '../middlewares/accountStatus.js';
import {
  createSavedSearch,
  deleteSavedSearch,
  listSavedSearches,
  runSavedSearch,
  updateSavedSearch,
} from '../controllers/savedSearchController.js';

const router = express.Router();
router.use(checkFeatureFlag('enable_saved_searches'));


// Signed-in users only. Every query is scoped to the owner.
router.use(authenticate);

router.get('/', listSavedSearches);
router.post('/', requireActiveAccount, createSavedSearch);
router.get('/:id/run', runSavedSearch);
router.patch('/:id', requireActiveAccount, updateSavedSearch);
router.delete('/:id', requireActiveAccount, deleteSavedSearch);

export default router;
