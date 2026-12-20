import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import {
  createAvailability,
  listAvailability,
  updateAvailability,
  deleteAvailability,
} from '../controllers/agentAvailabilityController.js';

const router = express.Router();

const agentOnly = (req, res, next) => {
  if (req.user?.role !== 'seller' && req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Agent access required.' });
  }
  next();
};

router.get('/', authenticate, agentOnly, listAvailability);
router.post('/', authenticate, agentOnly, createAvailability);
router.patch('/:id', authenticate, agentOnly, updateAvailability);
router.delete('/:id', authenticate, agentOnly, deleteAvailability);

export default router;
