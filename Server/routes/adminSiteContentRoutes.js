import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import {
  listSiteContent,
  createSiteContent,
  updateSiteContent,
} from '../controllers/siteContentController.js';

const router = express.Router();

router.use(authenticate, requireAdmin);
router.get('/', listSiteContent);
router.post('/', createSiteContent);
router.patch('/:key', updateSiteContent);

export default router;
