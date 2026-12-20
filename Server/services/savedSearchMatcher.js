import { criteriaToSearchQuery } from './savedSearchCriteria.js';
import {
  SEARCH_TEXT_FIELDS,
  buildSearchFilter,
  parseSearchQuery,
} from './propertySearch.js';

/**
 * Stage 4: does one listing match one saved search?
 *
 * The structured conditions are not written here. They come from the Stage 7
 * buildSearchFilter() function, so saved-search matching and public search
 * share one filter definition. This module only evaluates that Mongo filter
 * object against an in-memory listing document.
 *
 * Text search uses the same tokenizer and the same searchable fields as
 * Stage 7. Tokens match at a word start, like the Stage 7 prefix fallback.
 */

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const asComparable = (value) =>
  value instanceof Date ? value.getTime() : value;

const sameValue = (left, right) =>
  left !== null &&
  left !== undefined &&
  right !== null &&
  right !== undefined &&
  String(left) === String(right);

const compareValues = (actual, operand) => {
  const left = asComparable(actual);
  const right = asComparable(operand);
  if (left === null || left === undefined) return null;
  if (right === null || right === undefined) return null;
  if (typeof left === 'number' && typeof right === 'number') {
    return left < right ? -1 : left > right ? 1 : 0;
  }
  const leftTime = new Date(left).getTime();
  const rightTime = new Date(right).getTime();
  if (Number.isFinite(leftTime) && Number.isFinite(rightTime)) {
    return leftTime < rightTime ? -1 : leftTime > rightTime ? 1 : 0;
  }
  return String(left).localeCompare(String(right));
};

/** Evaluate a field condition produced by buildSearchFilter(). */
const matchesField = (actual, expected) => {
  if (
    expected === null ||
    expected === undefined ||
    typeof expected !== 'object' ||
    expected instanceof Date ||
    Array.isArray(expected)
  ) {
    return sameValue(actual, expected);
  }

  if (Object.hasOwn(expected, '$regex')) {
    const pattern = new RegExp(expected.$regex, expected.$options || '');
    return pattern.test(String(actual ?? ''));
  }

  for (const [operator, operand] of Object.entries(expected)) {
    if (operator === '$options') continue;

    if (operator === '$in') {
      if (!Array.isArray(operand)) return false;
      if (!operand.some((value) => sameValue(actual, value))) return false;
      continue;
    }

    if (operator === '$nin') {
      if (!Array.isArray(operand)) return false;
      if (operand.some((value) => sameValue(actual, value))) return false;
      continue;
    }

    if (operator === '$all') {
      if (!Array.isArray(operand) || !Array.isArray(actual)) return false;
      const actualStrings = actual.map(String);
      if (!operand.every((value) => actualStrings.includes(String(value)))) {
        return false;
      }
      continue;
    }

    if (operator === '$gte') {
      const order = compareValues(actual, operand);
      if (order === null || order < 0) return false;
      continue;
    }

    if (operator === '$lte') {
      const order = compareValues(actual, operand);
      if (order === null || order > 0) return false;
      continue;
    }

    // Unknown operator: refuse to match rather than guess.
    return false;
  }

  return true;
};

/** Evaluate a Mongo-style filter built by buildSearchFilter(). */
export const matchesSearchFilter = (listing, filter) => {
  if (!listing || !filter || typeof filter !== 'object') return false;

  for (const [key, condition] of Object.entries(filter)) {
    if (key === '$and') {
      if (!Array.isArray(condition)) return false;
      if (!condition.every((part) => matchesSearchFilter(listing, part))) {
        return false;
      }
      continue;
    }

    if (key === '$or') {
      if (!Array.isArray(condition)) return false;
      if (!condition.some((part) => matchesSearchFilter(listing, part))) {
        return false;
      }
      continue;
    }

    if (!matchesField(listing[key], condition)) return false;
  }

  return true;
};

/** Same tokenizer and fields as Stage 7; match each token at a word start. */
const matchesQueryText = (listing, tokens) => {
  if (tokens.length === 0) return true;
  const haystack = SEARCH_TEXT_FIELDS.map((field) =>
    String(listing[field] ?? ''),
  )
    .join(' ')
    .toLowerCase();

  return tokens.every((token) =>
    new RegExp(`\\b${escapeRegex(token.toLowerCase())}`).test(haystack),
  );
};

/**
 * Return true only when the listing is Active and satisfies every condition.
 *
 * @param {object} listing Property document or lean object.
 * @param {object} criteria Saved-search criteria: { q, filters, sort }.
 * @param {object} [options]
 * @param {string[]|null} [options.approvedSellerIds] Approved seller ids for
 *   verified-only criteria.
 * @param {string[]|null} [options.excludedSellerIds] Sellers excluded for the
 *   search owner (for example, blocked accounts).
 */
export const listingMatchesSavedSearch = (
  listing,
  criteria,
  { approvedSellerIds = null, excludedSellerIds = null } = {},
) => {
  if (!listing || String(listing.stage || '').toLowerCase() !== 'active') {
    return false;
  }
  if (
    !criteria ||
    typeof criteria !== 'object' ||
    Array.isArray(criteria)
  ) {
    return false;
  }

  const query = criteriaToSearchQuery(criteria);
  const state = parseSearchQuery(query);
  const filter = buildSearchFilter(state, {
    approvedSellerIds: state.verifiedOnly ? (approvedSellerIds || []) : null,
    excludedSellerIds,
  });

  if (!matchesSearchFilter(listing, filter)) return false;
  return matchesQueryText(listing, state.tokens);
};

export default listingMatchesSavedSearch;
