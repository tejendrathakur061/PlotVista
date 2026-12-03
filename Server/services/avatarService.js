import cloudinary from '../config/cloudinary.js';

export const uploadAvatarToCloudinary = (file) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'plotvista_avatars',
        resource_type: 'image',
        allowed_formats: ['avif', 'jpg', 'jpeg', 'png', 'webp'],
        transformation: [{ width: 512, height: 512, crop: 'limit' }],
        disable_promises: true,
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }

        if (!result) {
          return reject(new Error('Cloudinary returned no upload result.'));
        }

        return resolve(result);
      },
    );

    stream.once('error', reject);
    stream.end(file.buffer);
  });

export const destroyAvatar = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
    });

    if (result.result !== 'ok' && result.result !== 'not found') {
      console.error(`Cloudinary did not delete avatar ${publicId}.`);
    }
  } catch (error) {
    console.error('Cloudinary avatar cleanup failed:', error.message);
  }
};
