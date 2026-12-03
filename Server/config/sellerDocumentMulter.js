import multer from 'multer';

const allowedMimeTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const sellerDocumentUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 5,
  },
  fileFilter(req, file, callback) {
    if (!allowedMimeTypes.has(file.mimetype)) {
      const error = new Error(
        'Only JPEG, PNG, WebP, or PDF documents are allowed.',
      );
      error.statusCode = 400;
      return callback(error);
    }

    return callback(null, true);
  },
});

export default sellerDocumentUpload;