import jwt from 'jsonwebtoken';

export const requireTwoFactorChallenge = (req, res, next) => {
  const challengeId = req.body?.challengeId;
  if (typeof challengeId !== 'string' || !challengeId.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Challenge ID is required.',
    });
  }

  try {
    const payload = jwt.verify(challengeId, process.env.JWT_SECRET);
    if (
      !payload ||
      typeof payload !== 'object' ||
      payload.purpose !== '2fa_challenge' ||
      typeof payload.id !== 'string'
    ) {
      return res.status(401).json({
        success: false,
        message: 'Challenge expired or invalid.',
      });
    }

    req.user = { _id: payload.id };
    req.twoFactorChallenge = payload;
    return next();
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Challenge expired or invalid.',
    });
  }
};