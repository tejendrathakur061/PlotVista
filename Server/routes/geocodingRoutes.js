import express from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../middlewares/authenticate.js';
import { searchAddresses } from '../services/addressGeocoding.js';

const router = express.Router();

const searchLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  message: {
    success: false,
    message: 'Too many address searches. Please try again shortly.',
  },
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

router.get('/search', authenticate, searchLimiter, async (req, res) => {
  const query =
    typeof req.query.q === 'string'
      ? req.query.q.trim().replace(/\s+/g, ' ')
      : '';
  if (query.length < 3 || query.length > 200) {
    return res.status(400).json({
      success: false,
      message: 'Search text must be between 3 and 200 characters.',
    });
  }

  const controller = new AbortController();
  const onResponseClose = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.on('close', onResponseClose);

  try {
    const results = await searchAddresses(query, {
      signal: controller.signal,
    });
    if (!res.writableEnded) {
      return res.status(200).json({ success: true, results });
    }
  } catch (error) {
    if (controller.signal.aborted) return;
    console.error('Address geocoding failed:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Address search is temporarily unavailable.',
    });
  } finally {
    res.off('close', onResponseClose);
  }
});

export default router;
