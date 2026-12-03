import multer from 'multer';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import upload from '../config/multer.js';

export const processAvatarFile = (req, res, next) => {
  if (!isCloudinaryConfigured()) {
    return res.status(503).json({
      success: false,
      message: 'Image uploads are not configured.',
    });
  }

  upload.single('avatar')(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE';
      return res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge
          ? 'Avatar images must be 5 MB or smaller.'
          : 'Invalid avatar upload.',
      });
    }

    if (error.statusCode === 400) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error('Cloudinary avatar upload failed:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Failed to upload avatar.',
    });
  });
};
