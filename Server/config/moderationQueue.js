export const MODERATION_QUEUE_TYPES = Object.freeze(['listing', 'review', 'report']);
export const MODERATION_TYPES = MODERATION_QUEUE_TYPES;
export const MODERATION_INCLUDE_TYPES = MODERATION_QUEUE_TYPES;

export const MODERATION_DEFAULT_PAGE_SIZE = 20;
export const DEFAULT_PAGE_SIZE = MODERATION_DEFAULT_PAGE_SIZE;
export const DEFAULT_LIMIT = MODERATION_DEFAULT_PAGE_SIZE;
export const PAGE_SIZE = MODERATION_DEFAULT_PAGE_SIZE;

export const MODERATION_MAX_PAGE_SIZE = 100;
export const MAX_PAGE_SIZE = MODERATION_MAX_PAGE_SIZE;

export const MODERATION_TYPE_FLAGS = Object.freeze({
  listing: true,
  review: true,
  report: true,
});