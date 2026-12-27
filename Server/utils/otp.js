import crypto from 'node:crypto';
import bcrypt from 'bcrypt';

export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

/** Generate a 6-digit numeric code (100000-999999). */
export const generateOtp = () => String(crypto.randomInt(100000, 1000000));

/** Hash a code with bcrypt before storing it. Never store plaintext codes. */
export const hashOtp = (otp) => bcrypt.hash(String(otp), 10);

/** Compare a submitted code with a stored bcrypt hash. */
export const compareOtp = (otp, otpHash) => bcrypt.compare(String(otp), otpHash);
