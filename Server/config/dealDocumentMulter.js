import multer from 'multer';
import { ALLOWED_DEAL_DOCUMENT_MIME_TYPES, MAX_DEAL_DOCUMENT_SIZE_BYTES } from './dealDocuments.js';

const allowedMimeTypes = new Set(ALLOWED_DEAL_DOCUMENT_MIME_TYPES);

const dealDocumentUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_DEAL_DOCUMENT_SIZE_BYTES,
    files: 1,
    fields: 5,
  },
  fileFilter(req, file, callback) {
    if (!allowedMimeTypes.has(file.mimetype)) {
      const error = new Error(
        'Only PDF, JPEG, PNG, or WebP files are allowed.',
      );
      error.statusCode = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

export default dealDocumentUpload;
