import multer from 'multer';
import { MEDIA_LIMITS } from './mediaLimits.js';

const allowedMimeTypes = new Set(MEDIA_LIMITS.videoAllowedTypes);

const propertyVideoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MEDIA_LIMITS.videoMaxSizeMB * 1024 * 1024,
    files: 1,
    fields: 0,
  },
  fileFilter(req, file, callback) {
    if (!allowedMimeTypes.has(file.mimetype)) {
      const error = new Error(
        'Only MP4 or WebM videos are allowed.',
      );
      error.statusCode = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

export default propertyVideoUpload;