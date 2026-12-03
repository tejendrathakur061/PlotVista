import rateLimit from 'express-rate-limit';

export const resetPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  message: {
    success: false,
    message: 'Too many password reset attempts. Please try again later.',
  },
  statusCode: 429,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
