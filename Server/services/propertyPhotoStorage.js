import cloudinary, { uploadBufferToCloudinary } from '../config/cloudinary.js';

export const destroyPropertyPhotoAssets = async (publicIds) => {
  const uniqueIds = [...new Set(publicIds.filter(Boolean))];
  const results = await Promise.allSettled(
    uniqueIds.map((publicId) =>
      cloudinary.uploader.destroy(publicId, { resource_type: 'image' }),
    ),
  );
  const failures = results.filter((result) => result.status === 'rejected');

  if (failures.length > 0) {
    const error = new Error(
      `Failed to delete ${failures.length} Cloudinary photo variant(s).`,
    );
    error.failures = failures.map((failure) => failure.reason);
    throw error;
  }
};

export const uploadPropertyPhotoVariants = async (variants, folder) => {
  const uploaded = {};
  const publicIds = [];

  try {
    for (const [name, buffer] of Object.entries(variants)) {
      const result = await uploadBufferToCloudinary(buffer, {
        folder,
        resource_type: 'image',
      });
      if (result?.public_id) publicIds.push(result.public_id);
      if (!result?.secure_url || !result?.public_id) {
        throw new Error('Cloudinary returned an invalid photo variant.');
      }
      uploaded[name] = {
        url: result.secure_url,
        publicId: result.public_id,
      };
    }

    return uploaded;
  } catch (error) {
    try {
      await destroyPropertyPhotoAssets(publicIds);
    } catch (cleanupError) {
      console.error('Failed to clean up partial photo uploads:', cleanupError);
    }
    throw error;
  }
};
