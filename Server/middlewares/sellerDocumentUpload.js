import multer from 'multer';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import sellerDocumentUpload from '../config/sellerDocumentMulter.js';

export const processSellerDocument = (req, res, next) => {
  sellerDocumentUpload.single('document')(req, res, (error) => {
    if (!error) {
      if (req.file && !isCloudinaryConfigured()) {
        return res.status(503).json({
          success: false,
          message: 'Document uploads are not configured.',
        });
      }
      return next();
    }

    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE';
      return res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge
          ? 'Verification documents must be 10 MB or smaller.'
          : 'Invalid document upload.',
      });
    }

    if (error.statusCode === 400) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error('Seller document upload failed:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Failed to upload verification document.',
    });
  });
};