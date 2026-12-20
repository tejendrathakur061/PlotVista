import { randomBytes } from 'node:crypto';

/**
 * Rules shared by the saved-listing and collection controllers.
 *
 * Semantics (one rule, used everywhere):
 * - A listing is saved when a SavedListing row exists for it.
 * - A saved listing always belongs to at least one collection.
 * - Removing a listing from a collection removes only that membership. When it
 *   was the last collection, the listing is unsaved (the row is deleted).
 * - Deleting a collection does the same for each listing that only lived in it.
 * - Unsaving a listing (DELETE /api/saved/:id or an empty collection set)
 *   removes the row and all of its memberships.
 */
export const DEFAULT_COLLECTION_NAME = 'Favorites';
export const COLLECTION_NAME_MAX_LENGTH = 60;
export const PUBLIC_NAME_MAX_LENGTH = 80;
export const MAX_COLLECTIONS_PER_USER = 50;

/**
 * A share token is 48 hex characters from 24 random bytes. It is not derived
 * from the collection id and cannot be guessed from it.
 */
export const SHARE_TOKEN_PATTERN = /^[a-f0-9]{32,128}$/;
export const generateShareToken = () => randomBytes(24).toString('hex');

/**
 * Validate the optional public title of a shared collection. An empty value
 * means "no public name" (null).
 */
export const validatePublicName = (value) => {
  if (value === null || value === undefined) return { ok: true, name: null };
  if (typeof value !== 'string') {
    return { ok: false, message: 'Public name must be text.' };
  }
  const name = value.trim().replace(/\s+/g, ' ');
  if (name.length > PUBLIC_NAME_MAX_LENGTH) {
    return {
      ok: false,
      message: `Public name must be ${PUBLIC_NAME_MAX_LENGTH} characters or fewer.`,
    };
  }
  return { ok: true, name: name || null };
};

export const cleanCollectionName = (value) =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';

/** Validate a collection name. Returns { ok, name } or { ok: false, message }. */
export const validateCollectionName = (value) => {
  const name = cleanCollectionName(value);
  if (!name) {
    return { ok: false, message: 'Collection name is required.' };
  }
  if (name.length > COLLECTION_NAME_MAX_LENGTH) {
    return {
      ok: false,
      message: `Collection name must be ${COLLECTION_NAME_MAX_LENGTH} characters or fewer.`,
    };
  }
  return { ok: true, name };
};

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Query for one user's collection by name, ignoring case. Used for the
 * duplicate check and for finding the default "Favorites" collection.
 */
export const collectionNameQuery = (userId, name) => ({
  userId,
  name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
});
