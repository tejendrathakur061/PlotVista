import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import {
  listDuplicateSuggestions,
  dismissDuplicateSuggestion,
  mergeDuplicateSuggestion,
} from '../controllers/adminDuplicateController.js';

const router = express.Router();

router.get('/', authenticate, requireAdmin, listDuplicateSuggestions);
router.get('/suggestions', authenticate, requireAdmin, listDuplicateSuggestions);
router.post('/:id/dismiss', authenticate, requireAdmin, dismissDuplicateSuggestion);
router.post('/:id/merge', authenticate, requireAdmin, mergeDuplicateSuggestion);

export default router;