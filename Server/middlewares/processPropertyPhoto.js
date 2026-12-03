import multer from 'multer';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import propertyPhotoUpload from '../config/propertyPhotoMulter.js';

export const processPropertyPhoto = (req, res, next) => {
  if (!isCloudinaryConfigured()) {
    return res.status(503).json({
      success: false,
      message: 'Photo uploads are not configured.',
    });
  }

  propertyPhotoUpload.single('photo')(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE';
      return res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge
          ? 'Photo must be 10 MB or smaller.'
          : 'Upload exactly one photo using the photo field.',
      });
    }

    if (error.statusCode === 400) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error('Property photo upload parsing failed:', error.message);
    return res.status(400).json({
      success: false,
      message: 'Invalid photo upload.',
    });
  });
};
