import express from 'express';
import rateLimit from 'express-rate-limit';
import { searchAddresses } from '../services/addressGeocoding.js';

/**
 * Stage 8 public geo proxy.
 *
 * The search page is open to visitors, so these two routes are public. They are
 * a server-side proxy only: the browser never talks to the geocoding provider,
 * and any provider credentials stay in the server environment.
 */
const router = express.Router();

const limiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
  message: {
    success: false,
    message: 'Too many address searches. Please try again shortly.',
  },
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});

const readQuery = (value) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';

const withAbortOnClose = async (res, work) => {
  const controller = new AbortController();
  const onClose = () => {
    if (!res.writableEnded) controller.abort();
  };
  res.on('close', onClose);

  try {
    return await work(controller.signal);
  } finally {
    res.off('close', onClose);
  }
};

// GET /api/geo/autocomplete?q=Mumbai - up to 5 address suggestions.
router.get('/autocomplete', limiter, async (req, res) => {
  const query = readQuery(req.query.q);
  if (query.length < 3 || query.length > 200) {
    return res.status(400).json({
      success: false,
      message: 'Search text must be between 3 and 200 characters.',
    });
  }

  try {
    const results = await withAbortOnClose(res, (signal) =>
      searchAddresses(query, { signal }),
    );
    if (res.writableEnded) return undefined;
    return res.status(200).json({ success: true, results });
  } catch (error) {
    if (error.name === 'AbortError') return undefined;
    console.error('Geo autocomplete failed:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Address search is temporarily unavailable.',
    });
  }
});

// GET /api/geo/geocode?address=Mumbai - the single best match, or null.
router.get('/geocode', limiter, async (req, res) => {
  const address = readQuery(req.query.address ?? req.query.q);
  if (address.length < 3 || address.length > 200) {
    return res.status(400).json({
      success: false,
      message: 'Address must be between 3 and 200 characters.',
    });
  }

  try {
    const results = await withAbortOnClose(res, (signal) =>
      searchAddresses(address, { signal }),
    );
    if (res.writableEnded) return undefined;
    return res.status(200).json({
      success: true,
      location: results[0] || null,
    });
  } catch (error) {
    if (error.name === 'AbortError') return undefined;
    console.error('Geo geocode failed:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Address search is temporarily unavailable.',
    });
  }
});

export default router;
