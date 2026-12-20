import multer from 'multer';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import dealDocumentUpload from '../config/dealDocumentMulter.js';

export const processDealDocument = (req, res, next) => {
  if (!isCloudinaryConfigured()) {
    return res.status(503).json({
      success: false,
      message: 'File uploads are not configured.',
    });
  }

  dealDocumentUpload.single('document')(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE';
      return res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge
          ? 'Each document must be 10 MB or smaller.'
          : 'Invalid document upload.',
      });
    }

    if (error.statusCode === 400) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error('Deal document upload failed:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Failed to upload document.',
    });
  });
};
