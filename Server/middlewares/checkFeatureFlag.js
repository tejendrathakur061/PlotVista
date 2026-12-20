import mongoose from 'mongoose';
import FeatureFlag from '../models/FeatureFlag.js';

export const checkFeatureFlag = (key) => async (req, res, next) => {
  // Fail open when the database is not connected (e.g. unit tests with mocked
  // models) so endpoints keep working.
  if (mongoose.connection.readyState !== 1) return next();
  try {
    const flag = await FeatureFlag.findOne({ key }).lean();
    if (flag && flag.enabled === false) {
      return res.status(404).json({ message: 'Feature is disabled.' });
    }
    return next();
  } catch (error) {
    return next(error);
  }
};
