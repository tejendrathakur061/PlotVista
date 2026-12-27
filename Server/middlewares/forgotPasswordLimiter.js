import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

export const forgotPasswordLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => {
    const ip = ipKeyGenerator(req.ip);
    const email =
      typeof req.body?.email === 'string'
        ? req.body.email.trim().toLowerCase()
        : '';
    return email ? `${ip}:${email}` : ip;
  },
  message: {
    success: false,
    message: 'Too many code requests. Please try again later.',
  },
  statusCode: 429,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
