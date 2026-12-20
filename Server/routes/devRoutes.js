import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import rateLimit from '../middlewares/rateLimit.js';
import { runOnce as runExpiryJob } from '../jobs/expiryJob.js';
import { runOnce as runReminderJob } from '../jobs/reminderJob.js';
import { runOnce as runDigestJob } from '../jobs/notificationDigestJob.js';
import { runOnce as runAppointmentReminderJob } from '../jobs/appointmentReminderJob.js';
import { runOnce as runOfferExpiryJob } from '../jobs/offerExpiryJob.js';
import { runOnce as runMediaCleanupJob } from '../jobs/orphanedMediaCleanupJob.js';

const router = express.Router();

// Development-only operational triggers. Never exposed in production.
router.use((req, res, next) => {
  if (process.env.NODE_ENV === 'production') {
    return res.status(404).json({ message: 'Not found.' });
  }
  return next();
});

// POST /api/dev/run-expiry-job - run the expiry sweep once, on demand.
router.post('/run-expiry-job', authenticate, requireAdmin, async (req, res) => {
  try {
    const summary = await runExpiryJob();
    return res.json(summary);
  } catch (error) {
    return res.status(500).json({
      message: 'Expiry job failed.',
      error: error.message,
    });
  }
});

// POST /api/dev/run-reminder-job - run the reminder sweep once, on demand.
router.post(
  '/run-reminder-job',
  authenticate,
  requireAdmin,
  async (req, res) => {
    try {
      const summary = await runReminderJob();
      return res.json(summary);
    } catch (error) {
      return res.status(500).json({
        message: 'Reminder job failed.',
        error: error.message,
      });
    }
  },
);

// POST /api/dev/run-digest-job - run the daily digest once, on demand.
router.post('/run-digest-job', authenticate, requireAdmin, async (req, res) => {
  try {
    const summary = await runDigestJob();
    return res.json(summary);
  } catch (error) {
    return res.status(500).json({
      message: 'Digest job failed.',
      error: error.message,
    });
  }
});

// POST /api/dev/run-appointment-reminder-job - run appointment reminder sweep once.
router.post('/run-appointment-reminder-job', authenticate, requireAdmin, async (req, res) => {
  try {
    const summary = await runAppointmentReminderJob();
    return res.json(summary);
  } catch (error) {
    return res.status(500).json({
      message: 'Appointment reminder job failed.',
      error: error.message,
    });
  }
});

// POST /api/dev/run-offer-expiry-job - run the offer expiry sweep once.
router.post('/run-offer-expiry-job', authenticate, requireAdmin, async (req, res) => {
  try {
    const summary = await runOfferExpiryJob();
    return res.json(summary);
  } catch (error) {
    return res.status(500).json({
      message: 'Offer expiry job failed.',
      error: error.message,
    });
  }
});

// POST /api/dev/run-media-cleanup - run orphaned media cleanup once.
router.post('/run-media-cleanup', authenticate, requireAdmin, async (req, res) => {
  try {
    const dryRun =
      typeof req.body?.dryRun === 'boolean'
        ? req.body.dryRun
        : undefined;
    const summary = await runMediaCleanupJob({ dryRun });
    return res.json(summary);
  } catch (error) {
    return res.status(500).json({
      message: 'Media cleanup job failed.',
      error: error.message,
    });
  }
});

// POST /api/dev/rate-limit-test - exercise the per-user rate limiter (dev only).
router.post(
  '/rate-limit-test',
  authenticate,
  rateLimit('rate_limit_test'),
  async (req, res) => {
    return res.status(200).json({ success: true, message: 'OK' });
  },
);

export default router;
