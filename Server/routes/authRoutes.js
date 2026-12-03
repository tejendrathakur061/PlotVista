import { Router } from 'express';
import {
  login,
  forgotPassword,
  getCurrentUser,
  logout,
  resendVerificationEmail,
  resetPassword,
  signup,
  verifyEmail,
} from '../controllers/authController.js';
import { resendEmailLimiter } from '../middlewares/resendEmailLimiter.js';
import { forgotPasswordLimiter } from '../middlewares/forgotPasswordLimiter.js';
import { resetPasswordLimiter } from '../middlewares/resetPasswordLimiter.js';
import { loginLimiter } from '../middlewares/loginLimiter.js';
import { authenticate } from '../middlewares/authenticate.js';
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

export default authRoute;
