import multer from 'multer';

const allowedMimeTypes = new Set([
  'image/avif',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 0,
  },
  fileFilter(req, file, callback) {
    if (!allowedMimeTypes.has(file.mimetype)) {
      const error = new Error(
        'Only AVIF, JPEG, PNG, or WebP images are allowed.',
      );
      error.statusCode = 400;
      return callback(error);
    }

    return callback(null, true);
  },
});

export default upload;