import multer from 'multer';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import propertyImageUpload from '../config/propertyImageMulter.js';

export const processPropertyImages = (req, res, next) => {
  if (!isCloudinaryConfigured()) {
    return res.status(503).json({
      success: false,
      message: 'Image uploads are not configured.',
    });
  }

  propertyImageUpload.array('images', 6)(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE';
      const tooMany = error.code === 'LIMIT_FILE_COUNT';
      return res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge
          ? 'Each image must be 5 MB or smaller.'
          : tooMany
            ? 'You can upload at most 6 images at a time.'
            : 'Invalid image upload.',
      });
    }

    if (error.statusCode === 400) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error('Property image upload failed:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Failed to upload images.',
    });
  });
};
