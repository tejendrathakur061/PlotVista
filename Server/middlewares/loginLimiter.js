import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

/**
 * Login limiter: five failed attempts per email address and IP, per 15 minutes.
 *
 * Why per email + IP, not IP only: one shared counter on the IP lets failures on
 * account A block a correct login on account B from the same office, school or
 * home network. QA saw this as a lockout before five real failures.
 *
 * The brute-force protection is still there. Each account gets only five guesses
 * per IP per window, so guessing one password stays slow. The trade-off is that
 * a bot that tries one password on many accounts from one IP sees five attempts
 * per account instead of five in total. Failures are still counted per IP on
 * every account, so the total work per IP grows with the number of accounts it
 * attacks, and a single account cannot be used as a free entry point.
 *
 * The email is lower-cased so "User@x.com" and "user@x.com" share a counter.
 * Requests without an email (malformed body) fall back to the IP alone, so a
 * broken client cannot skip the limiter.
 */
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    // ipKeyGenerator keeps IPv6 addresses in one bucket (a /64 subnet).
    const ip = ipKeyGenerator(req.ip);
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    return email ? `${ip}:${email}` : ip;
  },
  message: {
    success: false,
    message: 'Too many failed login attempts. Please try again in 15 minutes.',
  },
  statusCode: 429,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
