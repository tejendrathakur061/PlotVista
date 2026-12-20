import multer from 'multer';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import propertyVideoUpload from '../config/propertyVideoMulter.js';
import { MEDIA_LIMITS } from '../config/mediaLimits.js';

export const processPropertyVideo = (req, res, next) => {
  if (!isCloudinaryConfigured()) {
    return res.status(503).json({
      success: false,
      message: 'Video uploads are not configured.',
    });
  }

  propertyVideoUpload.single('video')(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE';
      return res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge
          ? `Video must be ${MEDIA_LIMITS.videoMaxSizeMB} MB or smaller.`
          : 'Upload exactly one video using the video field.',
      });
    }

    if (error.statusCode === 400) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error('Property video upload parsing failed:', error.message);
    return res.status(400).json({
      success: false,
      message: 'Invalid video upload.',
    });
  });
};