// Central caps for listing media. Photos and floor plans are stored in the
// same Property.photos array (distinguished by `category`), but each category
// keeps its own count and sort order.
export const MEDIA_LIMITS = {
  photoMaxCount: 20,
  floorPlanMaxCount: 5,
  videoMaxCount: 1,
  videoMaxSizeMB: 50,
  videoAllowedTypes: ['video/mp4', 'video/webm'],
  videoMaxDurationSeconds: 120,
  videoChunkSizeMB: 6,
  resumableUploadThresholdMB: 10,
  tour360MaxCount: 1,
  mediaCleanupEnabled: process.env.MEDIA_CLEANUP_ENABLED !== 'false',
  mediaCleanupIntervalHours: Number(process.env.MEDIA_CLEANUP_INTERVAL_HOURS || 24),
  orphanGraceHours: Number(process.env.ORPHAN_GRACE_HOURS || 24),
  cloudinaryFolderPrefix: process.env.CLOUDINARY_FOLDER_PREFIX || 'plotvista/',
  mediaCleanupDryRun: process.env.NODE_ENV !== 'production',
  allowedTourProviders: {
    matterport: [/^https:\/\/my\.matterport\.com\//i],
    kuula: [/^https:\/\/kuula\.co\//i],
    youtube: [
      /^https:\/\/(www\.)?youtube\.com\/embed\//i,
      /^https:\/\/youtu\.be\//i,
    ],
    custom: [],
  },
};

export const MEDIA_CLEANUP = {
  enabled: MEDIA_LIMITS.mediaCleanupEnabled,
  intervalHours: MEDIA_LIMITS.mediaCleanupIntervalHours,
  orphanGraceHours: MEDIA_LIMITS.orphanGraceHours,
  cloudinaryFolderPrefix: MEDIA_LIMITS.cloudinaryFolderPrefix,
  dryRun: MEDIA_LIMITS.mediaCleanupDryRun,
};

export default MEDIA_LIMITS;