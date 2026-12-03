import mongoose from 'mongoose';
import Property from '../models/Property.js';

export const requireDraftPropertyOwner = async (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'A valid listing ID is required.',
    });
  }

  try {
    const property = await Property.findOne({ _id: req.params.id });
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }

    if (String(property.sellerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the listing owner can update this draft.',
      });
    }

    if (property.stage !== 'draft') {
      return res.status(403).json({
        success: false, 
        message: 'Only draft listings can be updated.',
      });
    }

    req.property = property;
    return next();
  } catch (error) {
    console.error('Failed to authorize draft listing update:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load listing.',
    });
  }
};
