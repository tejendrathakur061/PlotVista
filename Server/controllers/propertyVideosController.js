import mongoose from 'mongoose';
import crypto from 'node:crypto';
import cloudinary, { uploadBufferToCloudinary } from '../config/cloudinary.js';
import { MEDIA_LIMITS } from '../config/mediaLimits.js';

const toPublicVideo = (video) => ({
  id: video._id?.toString(),
  url: video.url,
  publicId: video.publicId,
  thumbnailUrl: video.thumbnailUrl,
  thumbnailPublicId: video.thumbnailPublicId,
  caption: video.caption,
  sortOrder: video.sortOrder,
  durationSeconds: video.durationSeconds,
  sizeBytes: video.sizeBytes,
  mimeType: video.mimeType,
  createdAt: video.createdAt,
});

const toPublicVideos = (videos) => (videos || []).map(toPublicVideo);

export const uploadMyPropertyVideo = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage listing videos.',
    });
  }
  if (!req.file) {
    return res.status(400).json({
      success: false,
      message: 'A video is required.',
    });
  }

  const property = req.property;
  if (property.videos.length >= MEDIA_LIMITS.videoMaxCount) {
    return res.status(400).json({
      success: false,
      message: `A listing can have at most ${MEDIA_LIMITS.videoMaxCount} video.`,
    });
  }

  let uploaded;
  try {
    uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: `plotvista/properties/${property._id}/videos`,
      resource_type: 'video',
    });
  } catch (error) {
    console.error('Cloudinary property video upload failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Video upload failed; the listing was not changed. Please retry.',
    });
  }

  if (
    Number.isFinite(uploaded?.duration) &&
    uploaded.duration > MEDIA_LIMITS.videoMaxDurationSeconds
  ) {
    try {
      await cloudinary.uploader.destroy(uploaded.public_id, {
        resource_type: 'video',
      });
    } catch (cleanupError) {
      console.error('Failed to clean up oversized video:', cleanupError);
    }
    return res.status(400).json({
      success: false,
      message: `Video must be ${MEDIA_LIMITS.videoMaxDurationSeconds} seconds or shorter.`,
    });
  }

  if (!uploaded?.secure_url || !uploaded?.public_id) {
    try {
      await cloudinary.uploader.destroy(uploaded?.public_id, {
        resource_type: 'video',
      });
    } catch (cleanupError) {
      console.error('Failed to clean up invalid video upload:', cleanupError);
    }
    return res.status(500).json({
      success: false,
      message: 'Video upload failed; the listing was not changed. Please retry.',
    });
  }

  const thumbnailUrl = `https://res.cloudinary.com/${cloudinary.config().cloud_name}/video/upload/so_0/${uploaded.public_id}.jpg`;

  const video = {
    _id: new mongoose.Types.ObjectId(),
    url: uploaded.secure_url,
    publicId: uploaded.public_id,
    thumbnailUrl,
    thumbnailPublicId: uploaded.public_id,
    caption: '',
    sortOrder: property.videos.length,
    durationSeconds: Number.isFinite(uploaded.duration)
      ? uploaded.duration
      : undefined,
    sizeBytes: req.file.size,
    mimeType: req.file.mimetype,
    createdAt: new Date(),
  };

  const originalVideos = [...property.videos];
  property.videos.push(video);

  try {
    await property.save();
  } catch (error) {
    property.videos.splice(0, property.videos.length, ...originalVideos);
    console.error('Save property video failed:', error.message);
    try {
      await cloudinary.uploader.destroy(uploaded.public_id, {
        resource_type: 'video',
      });
    } catch (cleanupError) {
      console.error('Failed to clean up unsaved property video:', cleanupError);
    }
    return res.status(500).json({
      success: false,
      message: 'Unable to save video; the listing was not changed. Please retry.',
    });
  }

  return res.status(201).json({
    success: true,
    video: toPublicVideo(video),
    videos: toPublicVideos(property.videos),
  });
};

export const deleteMyPropertyVideo = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage listing videos.',
    });
  }
  if (!mongoose.isValidObjectId(req.params.videoId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid video ID is required.',
    });
  }

  const property = req.property;
  const videoIndex = property.videos.findIndex(
    (video) => video._id?.toString() === req.params.videoId,
  );
  if (videoIndex === -1) {
    return res.status(404).json({
      success: false,
      message: 'Video not found on this listing.',
    });
  }

  const originalVideos = [...property.videos];
  const originalOrder = property.videos.map((video) => video.sortOrder);
  const [video] = property.videos.splice(videoIndex, 1);
  property.videos.forEach((item, index) => {
    item.sortOrder = index;
  });

  try {
    await property.save();
  } catch (error) {
    property.videos.splice(0, property.videos.length, ...originalVideos);
    property.videos.forEach((item, index) => {
      item.sortOrder = originalOrder[index];
    });
    console.error('Remove property video failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to remove video from listing.',
    });
  }

  try {
    await cloudinary.uploader.destroy(video.publicId, {
      resource_type: 'video',
    });
  } catch (error) {
    console.error('Failed to delete property video asset:', error);
    return res.status(500).json({
      success: false,
      message: 'Video was removed from the listing, but storage cleanup failed.',
    });
  }

  return res.status(200).json({
    success: true,
    videos: toPublicVideos(property.videos),
  });
};

export const updateMyPropertyVideo = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage listing videos.',
    });
  }
  if (!mongoose.isValidObjectId(req.params.videoId)) {
    return res.status(400).json({
      success: false,
      message: 'A valid video ID is required.',
    });
  }

  const body = req.body;
  if (
    !body ||
    typeof body !== 'object' ||
    Array.isArray(body) ||
    Object.keys(body).length === 0 ||
    Object.keys(body).some((key) => !['caption'].includes(key))
  ) {
    return res.status(400).json({
      success: false,
      message: 'Provide a caption to update a video.',
    });
  }
  if (
    Object.hasOwn(body, 'caption') &&
    body.caption !== null &&
    typeof body.caption !== 'string'
  ) {
    return res.status(400).json({
      success: false,
      message: 'Video caption must be a string.',
    });
  }
  if (
    Object.hasOwn(body, 'caption') &&
    typeof body.caption === 'string' &&
    body.caption.length > 300
  ) {
    return res.status(400).json({
      success: false,
      message: 'Video caption must be 300 characters or fewer.',
    });
  }

  const property = req.property;
  const video = property.videos.find(
    (item) => item._id?.toString() === req.params.videoId,
  );
  if (!video) {
    return res.status(404).json({
      success: false,
      message: 'Video not found on this listing.',
    });
  }

  const originalCaption = video.caption;
  if (Object.hasOwn(body, 'caption')) video.caption = body.caption;

  try {
    await property.save();
  } catch (error) {
    video.caption = originalCaption;
    console.error('Update property video failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to update listing video.',
    });
  }

  return res.status(200).json({
    success: true,
    videos: toPublicVideos(property.videos),
  });
};
export const initMyPropertyVideoUpload = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage listing videos.',
    });
  }

  const property = req.property;
  if (property.videos.length >= MEDIA_LIMITS.videoMaxCount) {
    return res.status(400).json({
      success: false,
      message: `A listing can have at most ${MEDIA_LIMITS.videoMaxCount} video.`,
    });
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return res.status(503).json({
      success: false,
      message: 'Video uploads are not configured.',
    });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = `plotvista/properties/${property._id}/videos`;
  const paramsToSign = { folder, timestamp };
  const signature = crypto
    .createHash('sha1')
    .update(
      Object.keys(paramsToSign)
        .sort()
        .map((key) => `${key}=${paramsToSign[key]}`)
        .join('&') + apiSecret,
    )
    .digest('hex');

  return res.status(200).json({
    success: true,
    uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/video/upload`,
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    chunkSize: MEDIA_LIMITS.videoChunkSizeMB * 1024 * 1024,
    uniqueUploadId: crypto.randomUUID(),
    maxDurationSeconds: MEDIA_LIMITS.videoMaxDurationSeconds,
  });
};

export const completeMyPropertyVideoUpload = async (req, res) => {
  if (req.user.role !== 'seller') {
    return res.status(403).json({
      success: false,
      message: 'Only seller accounts can manage listing videos.',
    });
  }

  const property = req.property;
  if (property.videos.length >= MEDIA_LIMITS.videoMaxCount) {
    return res.status(400).json({
      success: false,
      message: `A listing can have at most ${MEDIA_LIMITS.videoMaxCount} video.`,
    });
  }

  const body = req.body || {};
  const publicId = typeof body.publicId === 'string' ? body.publicId : '';
  const secureUrl = typeof body.secureUrl === 'string' ? body.secureUrl : '';
  const url = typeof body.url === 'string' ? body.url : secureUrl;
  const folder = `plotvista/properties/${property._id}/videos`;

  if (!publicId.startsWith(`${folder}/`)) {
    return res.status(400).json({
      success: false,
      message: 'Uploaded video does not belong to this listing.',
    });
  }
  if (!secureUrl || !secureUrl.includes(publicId)) {
    return res.status(400).json({
      success: false,
      message: 'Uploaded video URL is invalid.',
    });
  }

  const format = typeof body.format === 'string' ? body.format.toLowerCase() : '';
  const mimeType =
    typeof body.mimeType === 'string' ? body.mimeType.toLowerCase() : '';
  const typeAllowed =
    MEDIA_LIMITS.videoAllowedTypes.includes(mimeType) ||
    ['mp4', 'webm'].includes(format);
  if (!typeAllowed) {
    return res.status(400).json({
      success: false,
      message: 'Only MP4 or WebM videos are allowed.',
    });
  }

  const duration = Number(body.duration);
  if (Number.isFinite(duration) && duration > MEDIA_LIMITS.videoMaxDurationSeconds) {
    return res.status(400).json({
      success: false,
      message: `Video must be ${MEDIA_LIMITS.videoMaxDurationSeconds} seconds or shorter.`,
    });
  }

  const thumbnailUrl = `https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/video/upload/so_0/${publicId}.jpg`;

  const video = {
    _id: new mongoose.Types.ObjectId(),
    url: secureUrl || url,
    publicId,
    thumbnailUrl,
    thumbnailPublicId: publicId,
    caption: '',
    sortOrder: property.videos.length,
    durationSeconds: Number.isFinite(duration) ? duration : undefined,
    sizeBytes: Number.isFinite(Number(body.bytes)) ? Number(body.bytes) : undefined,
    mimeType: mimeType || undefined,
    createdAt: new Date(),
  };

  const originalVideos = [...property.videos];
  property.videos.push(video);

  try {
    await property.save();
  } catch (error) {
    property.videos.splice(0, property.videos.length, ...originalVideos);
    console.error('Save resumable property video failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to save video; the listing was not changed. Please retry.',
    });
  }

  return res.status(201).json({
    success: true,
    video: toPublicVideo(video),
    videos: toPublicVideos(property.videos),
  });
};
