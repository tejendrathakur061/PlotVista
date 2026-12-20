import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { getAvailableSlots } from '../controllers/appointmentController.js';

const router = express.Router();

router.get('/:agentId/available-slots', authenticate, getAvailableSlots);

export default router;
