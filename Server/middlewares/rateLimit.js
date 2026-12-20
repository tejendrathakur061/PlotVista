import RateLimitHit from '../models/RateLimitHit.js';
import { getRateLimit } from '../config/rateLimits.js';

/**
 * rateLimit(actionType) — per-authenticated-user rate limiter.
 *
 * Usage (Stage 3):
 *   router.post('/inquiries', authenticate, rateLimit('contact_agent'), handler)
 *
 * Requires req.user (run authenticate first). Records each attempt in MongoDB.
 * Returns 429 with Retry-After (seconds) and a clear message when exceeded.
 */
export const rateLimit = (actionType, options = {}) => {
  const config = getRateLimit(actionType);

  return async (req, res, next) => {
    try {
      if (!config) {
        // Unknown action type: do not limit, but do not crash.
        return next();
      }

      const userId = req?.user?._id;
      if (!userId) {
        return res.status(401).json({
          success: false,
          message: 'Authentication required.',
        });
      }

      const now = Date.now();
      const windowStart = new Date(now - config.windowMs);

      // Optional scope lets one action keep separate counters per target
      // (for example, submit_offer per buyer per listing). Existing callers
      // omit options.scope and keep the original per-user behavior.
      const scopeValue =
        typeof options.scope === 'function' ? options.scope(req) : null;
      const hitActionType =
        scopeValue !== null &&
        scopeValue !== undefined &&
        String(scopeValue) !== ''
          ? `${actionType}:${String(scopeValue)}`
          : actionType;

      const recentCount = await RateLimitHit.countDocuments({
        userId,
        actionType: hitActionType,
        createdAt: { $gte: windowStart },
      });

      if (recentCount >= config.max) {
        // Find the oldest hit in the window to compute Retry-After.
        const oldest = await RateLimitHit.findOne({
          userId,
          actionType: hitActionType,
          createdAt: { $gte: windowStart },
        })
          .sort({ createdAt: 1 })
          .lean();

        const retryAfterMs = oldest
          ? oldest.createdAt.getTime() + config.windowMs - now
          : config.windowMs;
        const retryAfterSec = Math.max(1, Math.ceil(retryAfterMs / 1000));

        res.set('Retry-After', String(retryAfterSec));
        return res.status(429).json({
          success: false,
          message: `Rate limit exceeded for ${actionType}. Try again in ${retryAfterSec} seconds.`,
          retryAfter: retryAfterSec,
        });
      }

      await RateLimitHit.create({
        userId,
        actionType: hitActionType,
        createdAt: new Date(),
      });
      return next();
    } catch (error) {
      // Never let rate-limit internals become an unhandled exception.
      console.error('Rate limit check failed:', error?.message || error);
      return next();
    }
  };
};

export default rateLimit;