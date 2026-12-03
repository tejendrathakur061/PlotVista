import crypto from 'crypto';
import jwt from 'jsonwebtoken';

export const generateToken = () => {
  return crypto.randomBytes(32).toString("hex");
};

export const hashToken = (token) => {
  if (typeof token !== 'string' || !token.trim()) {
    throw new TypeError('Token must be a non-empty string');
  }

  return crypto
    .createHash("sha256")
    .update(token.trim())
    .digest("hex");
};

export const generateAuthToken = (user, sessionId, expiresIn) => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  const claims = {
    id: user._id,
    email: user.email,
    role: user.role,
  };
  if (sessionId) claims.sid = sessionId;

  return jwt.sign(claims, process.env.JWT_SECRET, {
    expiresIn: expiresIn || process.env.JWT_EXPIRES_IN || '7d',
  });
};