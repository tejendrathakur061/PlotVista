import rateLimit from 'express-rate-limit';

export const resendEmailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 3, // Maximum 3 requests
  message: {
    success: false,
    message: 'Too many verification email requests. Please try again later.',
  },
  statusCode: 429,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
