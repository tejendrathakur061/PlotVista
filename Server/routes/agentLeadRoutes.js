import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { getLeadPipeline } from '../controllers/inquiryController.js';

const router = express.Router();

router.get('/pipeline', authenticate, getLeadPipeline);

export default router;
