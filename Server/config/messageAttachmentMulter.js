import multer from 'multer';

const allowedMimeTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const messageAttachmentUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 3,
    fields: 5,
  },
  fileFilter(req, file, callback) {
    if (!allowedMimeTypes.has(file.mimetype)) {
      const error = new Error(
        'Only JPEG, PNG, WebP images and PDF files are allowed.',
      );
      error.statusCode = 400;
      return callback(error);
    }
    return callback(null, true);
  },
});

export default messageAttachmentUpload;
