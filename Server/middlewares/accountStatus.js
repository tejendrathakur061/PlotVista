import User from '../models/User.js';

export const requireActiveAccount = async (req, res, next) => {
  if (!req.user) return next();
  try {
    const now = new Date();
    const expiresAt = req.user.statusExpiresAt ? new Date(req.user.statusExpiresAt) : null;
    if (req.user.accountStatus !== 'active' && expiresAt && expiresAt <= now) {
      await User.updateOne(
        { _id: req.user._id },
        { $set: { accountStatus: 'active', statusReason: null, statusChangedAt: now, statusExpiresAt: null, statusChangedBy: null } },
      );
      req.user.accountStatus = 'active';
      req.user.statusExpiresAt = null;
      return next();
    }
    if (req.user.accountStatus === 'suspended') {
      return res.status(403).json({ success: false, message: 'Your account is suspended.' });
    }
    if (req.user.accountStatus === 'banned') {
      return res.status(403).json({ success: false, message: 'Your account is banned.' });
    }
    return next();
  } catch (error) {
    console.error('account status check failed:', error?.message || error);
    return res.status(500).json({ success: false, message: 'Unable to verify account status.' });
  }
};

export const accountStatusMessage = (user) => {
  if (!user) return null;
  const now = new Date();
  if (user.accountStatus !== 'active' && user.statusExpiresAt && new Date(user.statusExpiresAt) <= now) {
    return null;
  }
  if (user.accountStatus === 'suspended') return 'Your account is suspended.';
  if (user.accountStatus === 'banned') return 'Your account is banned.';
  return null;
};