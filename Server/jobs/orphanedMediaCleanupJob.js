import cloudinary, { isCloudinaryConfigured } from '../config/cloudinary.js';
import { MEDIA_LIMITS, MEDIA_CLEANUP } from '../config/mediaLimits.js';
import Property from '../models/Property.js';

const DAY_MS = 24 * 60 * 60 * 1000;
let timer = null;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const withRetry = async (operation, attempts = 3) => {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt < attempts - 1) {
        await sleep(25 * 2 ** attempt);
      }
    }
  }
  throw lastError;
};

const toArray = async (value) => {
  if (Array.isArray(value)) return value;
  if (value && typeof value.lean === 'function') return await value.lean();
  if (value && typeof value.then === 'function') {
    const resolved = await value;
    if (Array.isArray(resolved)) return resolved;
    if (resolved && typeof resolved.lean === 'function') return resolved.lean();
    return resolved ? [resolved] : [];
  }
  return value ? [value] : [];
};

const callCloudinaryResources = async (api, options) => {
  const fn = api.resources;
  return withRetry(async () => {
    const result = fn(options);
    if (result && typeof result.then === 'function') return result;
    return new Promise((resolve, reject) => {
      fn((error, response) => {
        if (error) reject(error);
        else resolve(response);
      }, options);
    });
  });
};

const callCloudinaryDelete = async (cloudinaryInstance, publicIds, resourceType) => {
  const api = cloudinaryInstance.api;
  if (typeof api?.delete_resources === 'function') {
    const fn = api.delete_resources;
    const options = { resource_type: resourceType };
    return withRetry(async () => {
      const result = fn(publicIds, options);
      if (result && typeof result.then === 'function') return result;
      return new Promise((resolve, reject) => {
        fn(publicIds, (error, response) => {
          if (error) reject(error);
          else resolve(response);
        }, options);
      });
    });
  }

  if (typeof cloudinaryInstance.uploader?.destroy === 'function') {
    for (const publicId of publicIds) {
      await withRetry(() =>
        cloudinaryInstance.uploader.destroy(publicId, {
          resource_type: resourceType,
          type: 'upload',
          invalidate: true,
        }),
      );
    }
    return { deleted: publicIds };
  }

  throw new Error('Cloudinary delete API is not available.');
};

const collectReferencedPublicIds = async () => {
  const properties = await toArray(Property.find({}));
  const referenced = new Set();

  const add = (value) => {
    if (typeof value === 'string' && value) referenced.add(value);
  };

  for (const property of properties) {
    for (const photo of property.photos || []) {
      add(photo.publicId);
      for (const id of photo.publicIds || []) add(id);
    }
    for (const image of property.images || []) add(image.publicId);
    for (const video of property.videos || []) {
      add(video.publicId);
      add(video.thumbnailPublicId);
    }
  }

  return referenced;
};

const listAllAssets = async (prefix) => {
  const assetsByPublicId = new Map();
  for (const resourceType of ['image', 'video', 'raw']) {
    let cursor;
    do {
      const options = {
        resource_type: resourceType,
        type: 'upload',
        prefix,
        max_results: 500,
      };
      if (cursor) options.next_cursor = cursor;

      const page = await callCloudinaryResources(cloudinary.api, options);
      for (const resource of page?.resources || []) {
        if (!resource?.public_id) continue;
        if (!assetsByPublicId.has(resource.public_id)) {
          assetsByPublicId.set(resource.public_id, {
            publicId: resource.public_id,
            resourceType: resource.resource_type || resourceType,
            createdAt: resource.created_at ? new Date(resource.created_at) : null,
          });
        }
      }
      cursor = page?.next_cursor;
    } while (cursor);
  }
  return [...assetsByPublicId.values()];
};

export const runOnce = async ({
  now = new Date(),
  dryRun = MEDIA_CLEANUP.dryRun,
  folderPrefix = MEDIA_CLEANUP.cloudinaryFolderPrefix,
  graceHours = MEDIA_CLEANUP.orphanGraceHours,
  cloudinary: cloudinaryOverride,
  isConfigured = isCloudinaryConfigured,
} = {}) => {
  const summary = {
    scanned: 0,
    orphansFound: 0,
    deleted: 0,
    skipped: 0,
  };

  const client = cloudinaryOverride || cloudinary;

  if (typeof isConfigured === 'function' && !isConfigured()) {
    console.log('[orphanedMediaCleanupJob] Cloudinary is not configured; skipping run.');
    return { ...summary, error: 'Cloudinary is not configured.' };
  }

  const graceMs = graceHours * 60 * 60 * 1000;
  const referenced = await collectReferencedPublicIds();
  const assets = await listAllAssets(folderPrefix);

  summary.scanned = assets.length;

  const orphans = assets.filter((asset) => !referenced.has(asset.publicId));
  summary.orphansFound = orphans.length;

  const deletable = [];
  for (const asset of orphans) {
    const oldEnough =
      asset.createdAt instanceof Date &&
      Number.isFinite(asset.createdAt.getTime()) &&
      now.getTime() - asset.createdAt.getTime() >= graceMs;

    if (!oldEnough) {
      summary.skipped += 1;
      continue;
    }

    // Double-check against the current database state before deleting.
    const stillReferenced = referenced.has(asset.publicId);
    if (stillReferenced) {
      summary.skipped += 1;
      continue;
    }

    if (dryRun) {
      summary.skipped += 1;
      console.log(
        `[orphanedMediaCleanupJob] dry run: would delete ${asset.publicId}`,
      );
      continue;
    }

    deletable.push(asset);
  }

  const grouped = new Map();
  for (const asset of deletable) {
    if (!grouped.has(asset.resourceType)) grouped.set(asset.resourceType, []);
    grouped.get(asset.resourceType).push(asset.publicId);
  }

  for (const [resourceType, publicIds] of grouped.entries()) {
    try {
      await callCloudinaryDelete(client, publicIds, resourceType);
      summary.deleted += publicIds.length;
    } catch (error) {
      console.error(
        `[orphanedMediaCleanupJob] failed to delete ${publicIds.join(', ')}: ${error.message}`,
      );
      summary.skipped += publicIds.length;
    }
  }

  console.log(
    `[orphanedMediaCleanupJob] scanned=${summary.scanned} orphansFound=${summary.orphansFound} deleted=${summary.deleted} skipped=${summary.skipped} dryRun=${dryRun}`,
  );
  return summary;
};

const runSafely = (options = {}) =>
  runOnce(options).catch((error) =>
    console.error('[orphanedMediaCleanupJob] failed:', error.message),
  );

export const startOrphanedMediaCleanupJob = ({
  intervalMs = MEDIA_CLEANUP.intervalHours * 60 * 60 * 1000,
  enabled = MEDIA_CLEANUP.enabled,
  ...options
} = {}) => {
  if (process.env.DISABLE_MEDIA_CLEANUP_JOB === 'true' || !enabled) {
    console.log('[orphanedMediaCleanupJob] disabled.');
    return null;
  }
  if (timer) return timer;
  runSafely(options);
  timer = setInterval(() => runSafely(options), intervalMs);
  timer.unref?.();
  return timer;
};

export const stopOrphanedMediaCleanupJob = () => {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
};

export default {
  runOnce,
  startOrphanedMediaCleanupJob,
  stopOrphanedMediaCleanupJob,
};
