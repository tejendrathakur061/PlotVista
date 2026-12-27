import rateLimit, { ipKeyGenerator } from 'express-rate-limit';

const emailIpKey = (req) => {
  const ip = ipKeyGenerator(req.ip);
  const email =
    typeof req.body?.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : '';
  return email ? `${ip}:${email}` : ip;
};

/** Resend a code: 3 requests per 10 minutes per email and IP. */
export const otpResendLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 3,
  keyGenerator: emailIpKey,
  message: {
    success: false,
    message: 'Too many code requests. Please try again later.',
  },
  statusCode: 429,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
});
