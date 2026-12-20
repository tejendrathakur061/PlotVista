import { Router } from 'express';
import {
  login,
  forgotPassword,
  getCurrentUser,
  logout,
  resendVerificationEmail,
  completeTwoFactorChallenge,
  disableTwoFactor,
  googleAuthCallback,
  googleAuthStart,
  resetPassword,
  setupTwoFactor,
  signup,
  verifyEmail,
  verifyTwoFactor,
} from '../controllers/authController.js';
import { resendEmailLimiter } from '../middlewares/resendEmailLimiter.js';
import { forgotPasswordLimiter } from '../middlewares/forgotPasswordLimiter.js';
import { resetPasswordLimiter } from '../middlewares/resetPasswordLimiter.js';
import { loginLimiter } from '../middlewares/loginLimiter.js';
import { authenticate } from '../middlewares/authenticate.js';
import { rateLimit } from '../middlewares/rateLimit.js';
import { requireTwoFactorChallenge } from '../middlewares/twoFactorChallenge.js';
import { checkFeatureFlag } from '../middlewares/checkFeatureFlag.js';
const authRoute = Router();

authRoute.post('/signup', signup);
authRoute.post('/login', loginLimiter, login);
authRoute.get('/me', authenticate, getCurrentUser);
authRoute.post('/logout', logout);
authRoute.post('/verify-email', verifyEmail);
authRoute.get('/verify-email', verifyEmail);
authRoute.post(
  '/resend-verification',
  resendEmailLimiter,
  resendVerificationEmail,
);
authRoute.post('/forgot-password', forgotPasswordLimiter, forgotPassword);
authRoute.post('/reset-password', resetPasswordLimiter, resetPassword);
authRoute.post('/2fa/setup', authenticate, checkFeatureFlag('enable_2fa'), setupTwoFactor);
authRoute.post('/2fa/verify', authenticate, checkFeatureFlag('enable_2fa'), verifyTwoFactor);
authRoute.post('/2fa/disable', authenticate, checkFeatureFlag('enable_2fa'), disableTwoFactor);
authRoute.post(
  '/2fa/challenge',
  requireTwoFactorChallenge,
  rateLimit('two_factor_challenge'),
  completeTwoFactorChallenge,
);
authRoute.get('/google/start', checkFeatureFlag('enable_google_oauth'), googleAuthStart);
authRoute.get('/google/callback', checkFeatureFlag('enable_google_oauth'), googleAuthCallback);

export default authRoute;
