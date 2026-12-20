import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { listDisputedDeals, getAdminDealDetail } from '../controllers/adminDealController.js';

const router = express.Router();

router.get('/disputed', authenticate, listDisputedDeals);
router.get('/:id', authenticate, getAdminDealDetail);

export default router;
