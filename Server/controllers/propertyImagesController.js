import mongoose from 'mongoose';
import cloudinary, { uploadBufferToCloudinary } from '../config/cloudinary.js';
import Property, { MAX_PROPERTY_IMAGES } from '../models/Property.js';

const toPublic = (property) => ({
  id: property._id.toString(),
  title: property.title,
  description: property.description,
  propertyType: property.propertyType,
  listingType: property.listingType,
  agentName: property.agentName,
  price: property.price,
  location: property.location,
  stage: property.stage,
  publishedAt: property.publishedAt,
  images: (property.images || []).map((img) => ({
    url: img.url,
    publicId: img.publicId,
  })),
  createdAt: property.createdAt,
  updatedAt: property.updatedAt,
});

const destroyCloudinaryImage = (publicId) =>
  cloudinary.uploader
    .destroy(publicId, { resource_type: 'image' })
    .catch(() => undefined);

export const uploadMyPropertyImages = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage listing images.',
    });
  }

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'A valid listing ID is required.',
    });
  }

  if (!req.files || req.files.length === 0) {
    return res.status(400).json({
      success: false,
      message: 'At least one image is required.',
    });
  }

  let property;
  try {
    property = await Property.findOne({
      _id: req.params.id,
      sellerId: req.user._id,
    });
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }
  } catch (error) {
    console.error('Load property failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load listing.',
    });
  }

  const remaining = MAX_PROPERTY_IMAGES - property.images.length;
  if (remaining <= 0) {
    return res.status(400).json({
      success: false,
      message: `This listing already has the maximum of ${MAX_PROPERTY_IMAGES} images.`,
    });
  }

  if (req.files.length > remaining) {
    return res.status(400).json({
      success: false,
      message: `You can add ${remaining} more image${remaining === 1 ? '' : 's'}.`,
    });
  }

  const uploaded = [];
  try {
    for (const file of req.files) {
      const result = await uploadBufferToCloudinary(file.buffer, {
        folder: 'plotvista/properties',
        resource_type: 'image',
      });
      if (!result.secure_url || !result.public_id) {
        throw new Error('Cloudinary returned an invalid image response.');
      }
      uploaded.push({
        url: result.secure_url,
        publicId: result.public_id,
        uploadedAt: new Date(),
      });
    }
  } catch (error) {
    console.error('Cloudinary property image upload failed:', error.message);
    await Promise.all(
      uploaded.map((img) => destroyCloudinaryImage(img.publicId)),
    );
    return res.status(502).json({
      success: false,
      message: 'Failed to upload one or more images.',
    });
  }

  property.images.push(...uploaded);

  try {
    await property.save();
  } catch (error) {
    console.error('Save property images failed:', error.message);
    await Promise.all(
      uploaded.map((img) => destroyCloudinaryImage(img.publicId)),
    );
    return res.status(500).json({
      success: false,
      message: 'Unable to save images.',
    });
  }

  return res.status(200).json({ success: true, property: toPublic(property) });
};

export const deleteMyPropertyImage = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage listing images.',
    });
  }

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({
      success: false,
      message: 'A valid listing ID is required.',
    });
  }

  const publicId =
    typeof req.query.publicId === 'string' ? req.query.publicId.trim() : '';
  if (!publicId) {
    return res.status(400).json({
      success: false,
      message: 'A valid image publicId is required.',
    });
  }

  let property;
  try {
    property = await Property.findOne({
      _id: req.params.id,
      sellerId: req.user._id,
    });
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }
  } catch (error) {
    console.error('Load property failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load listing.',
    });
  }

  const imageIndex = property.images.findIndex(
    (img) => img.publicId === publicId,
  );
  if (imageIndex === -1) {
    return res.status(404).json({
      success: false,
      message: 'Image not found on this listing.',
    });
  }

  property.images.splice(imageIndex, 1);

  try {
    await property.save();
  } catch (error) {
    console.error('Remove property image failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to remove image.',
    });
  }

  await destroyCloudinaryImage(publicId);

  return res.status(200).json({ success: true, property: toPublic(property) });
};
