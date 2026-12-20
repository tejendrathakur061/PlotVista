import mongoose from 'mongoose';
import { MAX_PROPERTY_PHOTOS } from '../models/Property.js';
import { MEDIA_LIMITS } from '../config/mediaLimits.js';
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

const categoryOf = (photo) =>
  photo?.category === 'floorplan' ? 'floorplan' : 'photo';

const toPublicPhoto = (photo) => ({
  id: photo._id?.toString(),
  category: categoryOf(photo),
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
  const firstPhoto = photos.find(
    (photo) => categoryOf(photo) === 'photo',
  );
  if (!firstPhoto) return false;
  firstPhoto.isCover = true;
  return true;
};

const CATEGORY_ORDER = { photo: 0, floorplan: 1 };
const sortPropertyPhotos = (photos) =>
  [...photos].sort((a, b) => {
    const categoryComparison =
      (CATEGORY_ORDER[categoryOf(a)] ?? 9) -
      (CATEGORY_ORDER[categoryOf(b)] ?? 9);
    if (categoryComparison !== 0) return categoryComparison;
    return (a?.sortOrder ?? 0) - (b?.sortOrder ?? 0);
  });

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
  const requestedCategory = req.body?.category;
  const category =
    requestedCategory === undefined || requestedCategory === null || requestedCategory === ''
      ? 'photo'
      : requestedCategory;
  if (category !== 'photo' && category !== 'floorplan') {
    return res.status(400).json({
      success: false,
      message: 'Category must be either photo or floorplan.',
    });
  }
  const maxCount =
    category === 'floorplan'
      ? MEDIA_LIMITS.floorPlanMaxCount
      : MAX_PROPERTY_PHOTOS;
  const currentCount = property.photos.filter(
    (photo) => categoryOf(photo) === category,
  ).length;
  if (currentCount >= maxCount) {
    return res.status(400).json({
      success: false,
      message:
        category === 'floorplan'
          ? `A listing can have at most ${MEDIA_LIMITS.floorPlanMaxCount} floor plans.`
          : `A listing can have at most ${MAX_PROPERTY_PHOTOS} photos.`,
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
    category,
    url: uploaded.full.url,
    thumbnailUrl: uploaded.thumbnail.url,
    cardUrl: uploaded.card.url,
    webpUrl: uploaded.webp.url,
    publicId: uploaded.full.publicId,
    publicIds,
    caption: '',
    sortOrder: currentCount,
    isCover: false,
  };
  const originalPhotos = [...property.photos];
  const originalCovers = property.photos.map((item) => item.isCover);
  property.photos.push(photo);
  property.photos = sortPropertyPhotos(property.photos);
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
  const counters = { photo: 0, floorplan: 0 };
  property.photos = sortPropertyPhotos(property.photos);
  property.photos.forEach((item) => {
    const category = categoryOf(item);
    item.sortOrder = counters[category]++;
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

  const { orderedIds, category: requestedCategory } = req.body || {};
  const photos = req.property.photos;
  if (requestedCategory !== undefined && requestedCategory !== null && requestedCategory !== '' &&
      requestedCategory !== 'photo' && requestedCategory !== 'floorplan') {
    return res.status(400).json({
      success: false,
      message: 'Category must be either photo or floorplan.',
    });
  }

  const orderedEntries = Array.isArray(orderedIds)
    ? orderedIds.map((id) => photos.find((photo) => photo._id?.toString() === id))
    : [];
  if (
    !Array.isArray(orderedIds) ||
    orderedEntries.some((photo) => !photo) ||
    new Set(orderedIds).size !== orderedIds.length
  ) {
    return res.status(400).json({
      success: false,
      message: 'orderedIds must contain valid listing media IDs.',
    });
  }

  const inferredCategories = new Set(orderedEntries.map((photo) => categoryOf(photo)));
  if (inferredCategories.size !== 1) {
    return res.status(400).json({
      success: false,
      message: 'orderedIds must contain media from a single category.',
    });
  }
  const targetCategory =
    requestedCategory || [...inferredCategories][0];
  if (requestedCategory && requestedCategory !== [...inferredCategories][0]) {
    return res.status(400).json({
      success: false,
      message: 'orderedIds do not match the requested category.',
    });
  }

  const targetPhotos = photos.filter(
    (photo) => categoryOf(photo) === targetCategory,
  );
  const targetIds = targetPhotos.map((photo) => photo._id?.toString());
  if (
    orderedIds.length !== targetIds.length ||
    !targetIds.every((id) => orderedIds.includes(id))
  ) {
    return res.status(400).json({
      success: false,
      message:
        'orderedIds must contain each listing media ID for the selected category exactly once.',
    });
  }

  const originalPhotos = [...photos];
  const originalOrder = photos.map((photo) => photo.sortOrder);
  const originalCovers = photos.map((photo) => photo.isCover);

  orderedEntries.forEach((photo, index) => {
    photo.sortOrder = index;
  });
  req.property.photos = sortPropertyPhotos(req.property.photos);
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
  if (
    Object.hasOwn(body, 'caption') &&
    typeof body.caption === 'string' &&
    body.caption.length > 300
  ) {
    return res.status(400).json({
      success: false,
      message: 'Photo caption must be 300 characters or fewer.',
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
