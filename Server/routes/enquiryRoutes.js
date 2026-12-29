import express from 'express';
import rateLimit from 'express-rate-limit';
import { createEnquiry } from '../controllers/enquiryController.js';

const router = express.Router();

// Public form: limit by IP so a guest cannot flood the list.
const enquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: {
    success: false,
    message: 'Too many enquiries from this address. Please try again later.',
  },
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

// POST /api/enquiries
router.post('/', enquiryLimiter, createEnquiry);

export default router;
