import mongoose from 'mongoose';
import { MAX_PROPERTY_PHOTOS } from '../models/Property.js';
import { createPropertyPhotoVariants } from '../services/propertyPhotoSharp.js';
import {
  destroyPropertyPhotoAssets,
  uploadPropertyPhotoVariants,
} from '../services/propertyPhotoStorage.js';

const getPhotoPublicIds = (photo) => [
  ...new Set([
    ...(photo.publicIds || []),
    photo.thumbnailPublicId,
    photo.cardPublicId,
    photo.webpPublicId,
    photo.publicId,
  ].filter(Boolean)),
];

const toPublicPhoto = (photo) => ({
  id: photo._id?.toString(),
  url: photo.url,
  thumbnailUrl: photo.thumbnailUrl,
  cardUrl: photo.cardUrl,
  webpUrl: photo.webpUrl,
  publicId: photo.publicId,
  caption: photo.caption,
  sortOrder: photo.sortOrder,
  isCover: photo.isCover,
});

const toPublicPhotos = (photos) => photos.map(toPublicPhoto);

const ensureCover = (photos) => {
  if (photos.length === 0 || photos.some((photo) => photo.isCover)) {
    return false;
  }
  photos[0].isCover = true;
  return true;
};

export const uploadMyPropertyPhoto = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage listing photos.',
    });
  }
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'A photo is required.',
    });
  }

  const property = req.property;
  if (property.photos.length >= MAX_PROPERTY_PHOTOS) {
    return res.status(400).json({
      success: false,
      message: `A listing can have at most ${MAX_PROPERTY_PHOTOS} photos.`,
    });
  }

  let variants;
  try {
    variants = await createPropertyPhotoVariants(req.file.buffer);
  } catch (error) {
    if (error.statusCode === 400) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }
    console.error('Failed to process property photo:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to process photo. Please retry.',
    });
  }

  let uploaded;
  try {
    uploaded = await uploadPropertyPhotoVariants(
      variants,
      `plotvista/properties/${property._id}/photos`,
    );
  } catch (error) {
    console.error('Cloudinary property photo upload failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Photo upload failed; the listing was not changed. Please retry.',
    });
  }

  const publicIds = Object.values(uploaded).map((variant) => variant.publicId);
  const photo = {
    _id: new mongoose.Types.ObjectId(),
    url: uploaded.full.url,
    thumbnailUrl: uploaded.thumbnail.url,
    cardUrl: uploaded.card.url,
    webpUrl: uploaded.webp.url,
    publicId: uploaded.full.publicId,
    publicIds,
    caption: '',
    sortOrder: property.photos.length,
    isCover: false,
  };
  const originalPhotos = [...property.photos];
  const originalCovers = property.photos.map((item) => item.isCover);
  property.photos.push(photo);
  const autoCoverSet = ensureCover(property.photos);

  try {
    await property.save();
  } catch (error) {
    property.photos.splice(0, property.photos.length, ...originalPhotos);
    property.photos.forEach((item, index) => {
      item.isCover = originalCovers[index];
    });
    console.error('Save property photo failed:', error.message);
    try {
      await destroyPropertyPhotoAssets(publicIds);
    } catch (cleanupError) {
      console.error('Failed to clean up unsaved property photo:', cleanupError);
    }
    return res.status(500).json({
      success: false,
      message: 'Unable to save photo; the listing was not changed. Please retry.',
    });
  }

  return res.status(201).json({
    success: true,
    photo: toPublicPhoto(photo),
    photos: toPublicPhotos(property.photos),
    autoCoverSet,
  });
};

export const deleteMyPropertyPhoto = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage listing photos.',
    });
  }
  if (!mongoose.isValidObjectId(req.params.photoId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid photo ID is required.',
    });
  }

  const property = req.property;
  const photoIndex = property.photos.findIndex(
    (photo) => photo._id?.toString() === req.params.photoId,
  );
  if (photoIndex === -1) {
    return res.status(404).json({
      success: false,
      message: 'Photo not found on this listing.',
    });
  }

  const originalPhotos = [...property.photos];
  const originalCovers = property.photos.map((photo) => photo.isCover);
  const originalOrder = property.photos.map((photo) => photo.sortOrder);
  const [photo] = property.photos.splice(photoIndex, 1);
  property.photos.forEach((item, index) => {
    item.sortOrder = index;
  });
  const autoCoverSet = ensureCover(property.photos);

  try {
    await property.save();
  } catch (error) {
    property.photos.splice(0, property.photos.length, ...originalPhotos);
    property.photos.forEach((item, index) => {
      item.isCover = originalCovers[index];
      item.sortOrder = originalOrder[index];
    });
    console.error('Remove property photo failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to remove photo from listing.',
    });
  }

  try {
    await destroyPropertyPhotoAssets(getPhotoPublicIds(photo));
  } catch (error) {
    console.error('Failed to delete property photo assets:', error);
    return res.status(500).json({
      success: false,
      message: 'Photo was removed from the listing, but storage cleanup failed.',
    });
  }

  return res.status(200).json({
    success: true,
    photos: toPublicPhotos(property.photos),
    autoCoverSet,
  });
};

export const reorderMyPropertyPhotos = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage listing photos.',
    });
  }

  const { orderedIds } = req.body || {};
  const photos = req.property.photos;
  const photoIds = photos.map((photo) => photo._id?.toString());
  if (
    !Array.isArray(orderedIds) ||
    orderedIds.length !== photoIds.length ||
    new Set(orderedIds).size !== photoIds.length ||
    orderedIds.some((id) => !photoIds.includes(id))
  ) {
    return res.status(400).json({
      success: false,
      message: 'orderedIds must contain each listing photo ID exactly once.',
    });
  }

  const originalPhotos = [...photos];
  const originalOrder = photos.map((photo) => photo.sortOrder);
  const originalCovers = photos.map((photo) => photo.isCover);
  const reorderedPhotos = orderedIds.map((id) =>
    photos.find((photo) => photo._id.toString() === id),
  );
  reorderedPhotos.forEach((photo, index) => {
    photo.sortOrder = index;
  });
  req.property.photos = reorderedPhotos;
  const autoCoverSet = ensureCover(req.property.photos);

  try {
    await req.property.save();
  } catch (error) {
    req.property.photos = originalPhotos;
    req.property.photos.forEach((photo, index) => {
      photo.sortOrder = originalOrder[index];
      photo.isCover = originalCovers[index];
    });
    console.error('Reorder property photos failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to reorder listing photos.',
    });
  }

  return res.status(200).json({
    success: true,
    photos: toPublicPhotos(req.property.photos),
    autoCoverSet,
  });
};

export const updateMyPropertyPhoto = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage listing photos.',
    });
  }
  if (!mongoose.isValidObjectId(req.params.photoId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid photo ID is required.',
    });
  }

  const body = req.body;
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).length === 0 ||
    Object.keys(body).some((key) => !['caption', 'isCover'].includes(key))
  ) {
    return res.status(400).json({
      success: false,
      message: 'Provide caption or isCover to update a photo.',
    });
  }
  if (
    Object.hasOwn(body, 'caption') &&
    body.caption !== null &&
    typeof body.caption !== 'string'
  ) {
    return res.status(400).json({
      success: false,
      message: 'Photo caption must be a string.',
    });
  }
  if (Object.hasOwn(body, 'isCover') && typeof body.isCover !== 'boolean') {
    return res.status(400).json({
      success: false,
      message: 'isCover must be a boolean.',
    });
  }

  const photos = req.property.photos;
  const photo = photos.find(
    (item) => item._id?.toString() === req.params.photoId,
  );
  if (!photo) {
    return res.status(404).json({
      success: false,
      message: 'Photo not found on this listing.',
    });
  }

  const originalCovers = photos.map((item) => item.isCover);
  const originalCaption = photo.caption;
  if (Object.hasOwn(body, 'caption')) photo.caption = body.caption;
  if (body.isCover === true) {
    photos.forEach((item) => {
      item.isCover = item._id.toString() === req.params.photoId;
    });
  } else if (body.isCover === false) {
    photo.isCover = false;
  }
  const autoCoverSet = ensureCover(photos);

  try {
    await req.property.save();
  } catch (error) {
    photos.forEach((item, index) => {
      item.isCover = originalCovers[index];
    });
    photo.caption = originalCaption;
    console.error('Update property photo failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to update listing photo.',
    });
  }

  return res.status(200).json({
    success: true,
    photos: toPublicPhotos(photos),
    autoCoverSet,
  });
};
