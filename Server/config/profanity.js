/**
 * Banned words for listing text.
 *
 * Single source of truth: the scan service and the tests read this list only.
 * Matching is whole-word and case-insensitive, so "class" never matches "ass"
 * and "Scunthorpe" is not flagged. Add one word per line; keep the list short
 * and obvious. Placeholders are marked so a real moderation list can replace
 * them later.
 */
export const PROFANITY_WORDS = Object.freeze([
  'asshole',
  'bastard',
  'bitch',
  'cunt',
  'damn',
  'dick',
  'fuck',
  'fucking',
  'prick',
  'shit',
  'slut',
  'whore',
  // Placeholders for a longer moderation list (product decision, Phase 2).
  'placeholder-banned-word-1',
  'placeholder-banned-word-2',
]);
