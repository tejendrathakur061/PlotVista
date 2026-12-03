import sharp from 'sharp';

const ALLOWED_FORMATS = new Set(['jpeg', 'png', 'webp']);

const invalidPhotoError = (cause) => {
  const error = new Error('The uploaded file is not a valid JPEG, PNG, or WebP photo.');
  error.statusCode = 400;
  error.cause = cause;
  return error;
};

const resizedJpeg = (buffer, width) =>
  sharp(buffer)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toBuffer();

export const createPropertyPhotoVariants = async (buffer) => {
  try {
    const metadata = await sharp(buffer).metadata();
    if (!ALLOWED_FORMATS.has(metadata.format)) {
      throw invalidPhotoError();
    }

    const [thumbnail, card, full, webp] = await Promise.all([
      resizedJpeg(buffer, 300),
      resizedJpeg(buffer, 800),
      resizedJpeg(buffer, 1600),
      sharp(buffer)
        .rotate()
        .resize({ width: 1600, withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer(),
    ]);

    return { thumbnail, card, full, webp };
  } catch (error) {
    if (error.statusCode === 400) throw error;
    throw invalidPhotoError(error);
  }
};
