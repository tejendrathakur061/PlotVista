import rateLimit from 'express-rate-limit';

export const forgotPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  message: {
    success: false,
    message: 'Too many password reset requests. Please try again later.',
  },
  statusCode: 429,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
