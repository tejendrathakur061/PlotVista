import multer from 'multer';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import messageAttachmentUpload from '../config/messageAttachmentMulter.js';

export const processMessageAttachments = (req, res, next) => {
  if (!isCloudinaryConfigured()) {
    return res.status(503).json({
      success: false,
      message: 'File uploads are not configured.',
    });
  }

  messageAttachmentUpload.array('attachments', 3)(req, res, (error) => {
    if (!error) return next();

    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE';
      const tooMany = error.code === 'LIMIT_FILE_COUNT';
      return res.status(tooLarge ? 413 : 400).json({
        success: false,
        message: tooLarge
          ? 'Each file must be 10 MB or smaller.'
          : tooMany
            ? 'You can attach at most 3 files per message.'
            : 'Invalid file upload.',
      });
    }

    if (error.statusCode === 400) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error('Message attachment upload failed:', error.message);
    return res.status(502).json({
      success: false,
      message: 'Failed to upload files.',
    });
  });
};
