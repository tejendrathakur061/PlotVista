/**
 * Stage 8 agent analytics settings.
 *
 * Sorts are metric keys exposed by GET /api/agent/analytics/listings.
 * All metric sorts are descending. `newest` uses Property.createdAt.
 */
export const AGENT_ANALYTICS_DEFAULT_SORT = 'views';

export const AGENT_ANALYTICS_PAGE_SIZE = 10;

export const AGENT_ANALYTICS_MAX_PAGE_SIZE = 50;

export const AGENT_ANALYTICS_SORTS = {
  views: { field: 'views', direction: 'desc' },
  uniqueViews: { field: 'uniqueViews', direction: 'desc' },
  saves: { field: 'saves', direction: 'desc' },
  inquiries: { field: 'inquiries', direction: 'desc' },
  appointmentRequests: { field: 'appointmentRequests', direction: 'desc' },
  reviewAverage: { field: 'reviewAverage', direction: 'desc' },
  newest: { field: 'createdAt', direction: 'desc' },
};

export const AGENT_ANALYTICS_DEFAULT_RANGE = '30d';

export const AGENT_ANALYTICS_RANGE_DAYS = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
};

export const AGENT_ANALYTICS_UTC_TIMEZONE = 'UTC';

/**
 * Stage 8 benchmark settings.
 * Similar listings match on propertyType, listingMode, and areaUnit.
 * Only Active listings from the last 90 days are included.
 * Below the minimum sample size the endpoint returns available: false.
 */
export const AGENT_ANALYTICS_BENCHMARK = {
  minSampleSize: 5,
  windowDays: 90,
  matchFields: ['propertyType', 'listingMode', 'areaUnit'],
};
