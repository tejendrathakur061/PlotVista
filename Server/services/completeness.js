/**
 * Stage 5 completeness score for a listing.
 *
 * One place holds the weights and the labels. The server stores the score on
 * every draft save and re-checks it at submit; the client shows the stored
 * score, so the numbers cannot drift apart.
 *
 * Weights add up to 100:
 *   title 10, description 10, propertyType 5, listingMode 5,
 *   price 15, photos 15, address 10, coordinates 5,
 *   rooms 10 (bedrooms 4, bathrooms 3, area 3), amenities 5,
 *   furnishing 5, neighborhoodNotes 5.
 */

export const COMPLETENESS_WEIGHTS = Object.freeze({
  title: 10,
  description: 10,
  propertyType: 5,
  listingMode: 5,
  price: 15,
  photos: 15,
  address: 10,
  coordinates: 5,
  bedrooms: 4,
  bathrooms: 3,
  area: 3,
  amenities: 5,
  furnishing: 5,
  neighborhoodNotes: 5,
});

/** A listing needs at least this score to be submitted for review. */
export const COMPLETENESS_THRESHOLD = 80;

/**
 * Stage 2 (Phase 2): a listing is "verified" when all of these hold:
 *   - the agent is verified (SellerVerification.status === 'approved'),
 *   - the listing passed the Phase 1 completeness check (score >= threshold),
 *   - the listing passed the Phase 1 profanity check (not flagged),
 *   - the listing has at least one photo.
 * Computed on read; never stored.
 */
export const isListingVerified = (listing = {}) => {
  if (!listing || listing.isVerifiedAgent !== true) return false;
  const score =
    typeof listing.completenessScore === 'number'
      ? listing.completenessScore
      : calculateCompleteness(listing).score;
  if (score < COMPLETENESS_THRESHOLD) return false;
  if (listing.profanityFlagged) return false;
  const photoCount = Array.isArray(listing.photos)
    ? listing.photos.length
    : Array.isArray(listing.images)
      ? listing.images.length
      : 0;
  if (photoCount < 1) return false;
  return true;
};

const hasText = (value) =>
  typeof value === 'string' ? value.trim().length > 0 : value != null;

const hasNumber = (value) =>
  value !== null &&
  value !== undefined &&
  value !== '' &&
  Number.isFinite(Number(value));
const hasCoordinate = (value) =>
  value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));

export const calculateCompleteness = (listing = {}) => {
  const missing = [];
  let score = 0;

  const add = (weight, present, label) => {
    if (present) score += weight;
    else missing.push(label);
  };

  add(COMPLETENESS_WEIGHTS.title, hasText(listing.title), 'Title missing');
  add(
    COMPLETENESS_WEIGHTS.description,
    hasText(listing.description),
    'Description missing',
  );
  add(
    COMPLETENESS_WEIGHTS.propertyType,
    hasText(listing.propertyType),
    'Property type missing',
  );
  add(
    COMPLETENESS_WEIGHTS.listingMode,
    hasText(listing.listingMode || listing.listingType),
    'Listing mode missing',
  );

  const isRent = (listing.listingMode || listing.listingType) === 'rent';
  const price = isRent ? listing.rentAmount : listing.salePrice;
  add(
    COMPLETENESS_WEIGHTS.price,
    hasNumber(price) && Number(price) >= 0,
    isRent ? 'Rent amount missing' : 'Sale price missing',
  );

  const photoCount = Array.isArray(listing.photos) ? listing.photos.length : 0;
  add(
    COMPLETENESS_WEIGHTS.photos,
    photoCount > 0,
    photoCount > 0 ? '' : 'Cover photo missing',
  );

  add(COMPLETENESS_WEIGHTS.address, hasText(listing.address), 'Address missing');
  add(
    COMPLETENESS_WEIGHTS.coordinates,
    hasCoordinate(listing.latitude) && hasCoordinate(listing.longitude),
    'Map location missing',
  );
  add(
    COMPLETENESS_WEIGHTS.bedrooms,
    hasNumber(listing.bedrooms),
    'Bedrooms missing',
  );
  add(
    COMPLETENESS_WEIGHTS.bathrooms,
    hasNumber(listing.bathrooms),
    'Bathrooms missing',
  );
  add(COMPLETENESS_WEIGHTS.area, hasNumber(listing.area), 'Area missing');
  add(
    COMPLETENESS_WEIGHTS.amenities,
    Array.isArray(listing.amenities) && listing.amenities.length > 0,
    'Amenities missing',
  );
  add(
    COMPLETENESS_WEIGHTS.furnishing,
    hasText(listing.furnishing),
    'Furnishing missing',
  );
  add(
    COMPLETENESS_WEIGHTS.neighborhoodNotes,
    hasText(listing.neighborhoodNotes),
    'Neighborhood notes missing',
  );

  const rounded = Math.round(score);
  return {
    score: rounded,
    missing,
    isComplete: rounded >= COMPLETENESS_THRESHOLD,
  };
};
