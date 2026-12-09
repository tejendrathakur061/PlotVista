import express from 'express';
import { authenticate } from '../middlewares/authenticate.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { runOnce as runExpiryJob } from '../jobs/expiryJob.js';
import { runOnce as runReminderJob } from '../jobs/reminderJob.js';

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

export default router;
