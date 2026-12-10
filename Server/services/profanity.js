import { PROFANITY_WORDS } from '../config/profanity.js';

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Whole-word, case-insensitive match. One alternation per scan keeps the cost
 * low for a short list; multi-word entries are not supported on purpose.
 */
const pattern = new RegExp(
  `\\b(?:${PROFANITY_WORDS.map(escapeRegExp).join('|')})\\b`,
  'gi',
);

/**
 * Scan one text value.
 * @returns {{ flagged: boolean, matches: string[] }}
 */
export const scanText = (text) => {
  if (typeof text !== 'string' || !text.trim()) {
    return { flagged: false, matches: [] };
  }

  const matches = new Set();
  for (const hit of text.matchAll(pattern)) {
    matches.add(hit[0].toLowerCase());
  }

  return { flagged: matches.size > 0, matches: [...matches].sort() };
};

/** Fields that are scanned for a listing. */
export const PROFANITY_FIELDS = ['title', 'description', 'neighborhoodNotes'];

/**
 * Scan a whole listing. Returns the union of matches, sorted.
 * @returns {{ flagged: boolean, matches: string[] }}
 */
export const scanListing = (listing = {}) => {
  const matches = new Set();

  for (const field of PROFANITY_FIELDS) {
    const result = scanText(listing[field]);
    for (const word of result.matches) matches.add(word);
  }

  return { flagged: matches.size > 0, matches: [...matches].sort() };
};
