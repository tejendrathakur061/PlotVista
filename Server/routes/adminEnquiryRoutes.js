import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import {
  listEnquiries,
  updateEnquiryStatus,
  deleteEnquiry,
} from '../controllers/enquiryController.js';

const router = express.Router();

router.get('/', authenticate, requireAdmin, listEnquiries);
router.patch('/:id', authenticate, requireAdmin, updateEnquiryStatus);
router.delete('/:id', authenticate, requireAdmin, deleteEnquiry);

export default router;
