import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireActiveAccount } from '../middlewares/accountStatus.js';
import {
  requestAppointment,
  listAppointments,
  getAppointment,
  confirmAppointment,
  declineAppointment,
  rescheduleAppointment,
  cancelAppointment,
  markNoShow,
  markComplete,
} from '../controllers/appointmentController.js';

const router = express.Router();

router.get('/', authenticate, listAppointments);
router.post('/', authenticate, requireActiveAccount, requestAppointment);
router.get('/:id', authenticate, getAppointment);
router.post('/:id/confirm', authenticate, confirmAppointment);
router.post('/:id/decline', authenticate, declineAppointment);
router.post('/:id/reschedule', authenticate, requireActiveAccount, rescheduleAppointment);
router.post('/:id/cancel', authenticate, cancelAppointment);
router.post('/:id/no-show', authenticate, markNoShow);
router.post('/:id/complete', authenticate, markComplete);

export default router;
