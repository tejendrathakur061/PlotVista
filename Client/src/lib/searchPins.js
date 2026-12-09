/**
 * Pins for the search map, built from the result set the list already has.
 *
 * Edge cases from the Stage 8 spec live here, so the map file stays small and
 * this logic can be checked on its own:
 *
 * - Invalid coordinates (null, 0,0, out of range) are skipped and reported.
 * - Two listings at the same point would stack, and only the top pin could be
 *   clicked, so each repeat is nudged around the first by ~11 m. The pin is then
 *   approximate by a few metres; the listing's own coordinates are not changed.
 */

/** A coordinate is usable only when it is a non-zero, in-range number pair. */
export const hasUsableCoordinates = (latitude, longitude) =>
  typeof latitude === 'number' &&
  Number.isFinite(latitude) &&
  Math.abs(latitude) <= 90 &&
  typeof longitude === 'number' &&
  Number.isFinite(longitude) &&
  Math.abs(longitude) <= 180 &&
  !(latitude === 0 && longitude === 0);

/** ~11 m at the equator: small enough to look stacked, large enough to click. */
const DUPLICATE_STEP = 0.0001;

export const buildPins = (results = []) => {
  const pins = [];
  const skipped = [];
  const seen = new Map();
  let duplicates = 0;

  for (const listing of results) {
    if (!hasUsableCoordinates(listing.latitude, listing.longitude)) {
      skipped.push(listing);
      continue;
    }

    const key = `${listing.latitude},${listing.longitude}`;
    const repeat = seen.get(key) ?? 0;
    seen.set(key, repeat + 1);

    let position = [listing.latitude, listing.longitude];
    if (repeat > 0) {
      // Golden angle spreads a third and fourth duplicate away from the first.
      const angle = (repeat * 137.5 * Math.PI) / 180;
      const step = DUPLICATE_STEP * repeat;
      position = [
        listing.latitude + Math.sin(angle) * step,
        listing.longitude + Math.cos(angle) * step,
      ];
      duplicates += 1;
    }

    pins.push({ listing, position });
  }

  return { pins, skipped, duplicates };
};
