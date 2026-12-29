import mongoose from 'mongoose';
import Property, { PROPERTY_TYPES, LISTING_TYPES } from '../models/Property.js';
import SellerVerification from '../models/SellerVerification.js';
import User from '../models/User.js';
import { AMENITIES } from '../config/amenities.js';
import { isSupportedCurrency } from '../config/currency.js';
import { sendPropertyApprovalEmail } from '../utils/sendPropertyApprovalEmail.js';
import { getSellerVerificationStatus } from '../utils/sellerVerificationStatus.js';
import {
  canTransition,
  describeTransition,
  getAdminAllowedActions,
  getOwnerAllowedActions,
} from '../config/propertyLifecycle.js';
import { recordPropertyTransition } from '../utils/recordPropertyTransition.js';
import {
  DEFAULT_EXPIRY_DAYS,
  REMINDER_LEAD_DAYS,
} from '../config/listingLifecycle.js';
import { verifyRenewalToken } from '../utils/renewalLink.js';
import {
  COMPLETENESS_THRESHOLD,
  calculateCompleteness,
} from '../services/completeness.js';
import { scanListing } from '../services/profanity.js';
import { isListingVerified } from '../services/completeness.js';
import SavedListing from '../models/SavedListing.js';
import * as notificationService from '../services/notificationService.js';
import {
  alertForNewlyActiveListing,
  alertForPriceDrop,
} from '../jobs/savedSearchAlertJob.js';
import { applyScamFlag } from '../services/scamHeuristics.js';

const propertyTypeSet = new Set(PROPERTY_TYPES);
const listingTypeSet = new Set(LISTING_TYPES);
const amenitySet = new Set(AMENITIES);
const listingFields = [
  'title',
  'description',
  'propertyType',
  'listingType',
  'agentName',
  'price',
  'location',
];
const draftOnlyFields = [
  'listingMode',
  'typeSpecific',
  'bedrooms',
  'bathrooms',
  'area',
  'areaUnit',
  'furnishing',
  'salePrice',
  'rentAmount',
  'deposit',
  'maintenance',
  'rentPeriod',
  'currency',
  'amenities',
  'photos',
  'address',
  'latitude',
  'longitude',
  'neighborhoodNotes',
  'wizardLastStep',
];
const draftFields = new Set([...listingFields, ...draftOnlyFields]);
const rentFields = ['rentAmount', 'rentPeriod', 'deposit', 'maintenance'];

const toPublic = (property) => {
  // The stored score is recalculated on every save. Reading it back through the
  // same service also covers records saved before Stage 5 existed.
  const completeness = calculateCompleteness(property);

  const isVerifiedAgent = Boolean(property?.isVerifiedAgent);
  const isVerifiedListing = isListingVerified({
    ...property,
    isVerifiedAgent,
  });

  return {
  id: property._id.toString(),
  title: property.title,
  completenessScore: completeness.score,
  completenessMissing: completeness.missing,
  profanityFlagged: Boolean(property.profanityFlagged),
  profanityReason: property.profanityReason || null,
  scamFlagged: Boolean(property.scamFlagged),
  scamFlagReason: property.scamFlagReason || null,
  scamFlagComputedAt: property.scamFlagComputedAt || null,
  isVerifiedListing,
  description: property.description,
  propertyType: property.propertyType,
  listingMode: property.listingMode,
  typeSpecific: property.typeSpecific,
  bedrooms: property.bedrooms,
  bathrooms: property.bathrooms,
  area: property.area,
  areaUnit: property.areaUnit,
  furnishing: property.furnishing,
  salePrice: property.salePrice,
  rentAmount: property.rentAmount,
  deposit: property.deposit,
  maintenance: property.maintenance,
  rentPeriod: property.rentPeriod,
  currency: property.currency || 'USD',
  amenities: property.amenities,
  videos: (property.videos || []).map((video) => ({
    id: video._id?.toString(),
    url: video.url,
    publicId: video.publicId,
    thumbnailUrl: video.thumbnailUrl,
    thumbnailPublicId: video.thumbnailPublicId,
    caption: video.caption,
    sortOrder: video.sortOrder,
    durationSeconds: video.durationSeconds,
    sizeBytes: video.sizeBytes,
    mimeType: video.mimeType,
    createdAt: video.createdAt,
  })),
  tour360: property.tour360
    ? {
        embedUrl: property.tour360.embedUrl,
        provider: property.tour360.provider,
        caption: property.tour360.caption,
        createdAt: property.tour360.createdAt,
      }
    : null,
  photos: (property.photos || []).map((photo) => ({
    id: photo._id?.toString(),
    category: photo.category === 'floorplan' ? 'floorplan' : 'photo',
    url: photo.url,
    thumbnailUrl: photo.thumbnailUrl,
    cardUrl: photo.cardUrl,
    webpUrl: photo.webpUrl,
    publicId: photo.publicId,
    caption: photo.caption,
    sortOrder: photo.sortOrder,
    isCover: photo.isCover,
  })),
  address: property.address,
  latitude: property.latitude,
  longitude: property.longitude,
  neighborhoodNotes: property.neighborhoodNotes,
  wizardLastStep: property.wizardLastStep,
  listingType: property.listingType,
  agentName: property.agentName,
  agentId: property.sellerId ? String(property.sellerId) : null,
  price: property.price,
  location: property.location,
  stage: property.stage,
  submittedAt: property.submittedAt,
  approvedAt: property.approvedAt,
  approvedBy: property.approvedBy ? property.approvedBy.toString() : null,
  rejectionReason: property.rejectionReason,
  expiresAt: property.expiresAt,
  expires_at: property.expires_at,
  images: (property.images || []).map((img) => ({
    url: img.url,
    publicId: img.publicId,
  })),
  createdAt: property.createdAt,
  updatedAt: property.updatedAt,
  ...(property.sellerId?.name
    ? {
        seller: {
          name: property.sellerId.name,
          email: property.sellerId.email,
          isVerifiedAgent,
        },
      }
    : {}),
  };
};

/**
 * Seller-facing listing shape. allowedActions is derived from the central
 * transition rules, never from a hand-maintained button list.
 */
const toSellerListing = async (property) => ({
  ...(await toPublic(property)),
  allowedActions: getOwnerAllowedActions(property.stage),
});

const toAdminListing = async (property) => ({
  ...(await toPublic(property)),
  allowedActions: getAdminAllowedActions(property.stage),
});

const validateField = (field, value, clean, errors) => {
  switch (field) {
    case 'title':
      if (
        typeof value !== 'string' ||
        !value.trim() ||
        value.trim().length > 120
      ) {
        errors.push('Title must be between 1 and 120 characters.');
      } else clean.title = value.trim();
      break;
    case 'description':
      if (
        typeof value !== 'string' ||
        !value.trim() ||
        value.trim().length > 5000
      ) {
        errors.push('Description must be between 1 and 5000 characters.');
      } else clean.description = value.trim();
      break;
    case 'propertyType':
      if (!propertyTypeSet.has(value)) {
        errors.push('Valid property type is required.');
      } else clean.propertyType = value;
      break;
    case 'listingType':
      if (!listingTypeSet.has(value)) {
        errors.push('Valid listing type is required.');
      } else clean.listingType = value;
      break;
    case 'agentName':
      if (
        typeof value !== 'string' ||
        !value.trim() ||
        value.trim().length > 120
      ) {
        errors.push('Agent name must be between 1 and 120 characters.');
      } else clean.agentName = value.trim();
      break;
    case 'price':
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        errors.push('Price must be a non-negative number.');
      } else clean.price = value;
      break;
    case 'location':
      if (
        typeof value !== 'string' ||
        !value.trim() ||
        value.trim().length > 200
      ) {
        errors.push('Location must be between 1 and 200 characters.');
      } else clean.location = value.trim();
      break;
    default:
      break;
  }
};

const validateListingPayload = (
  body,
  res,
  { requireAll = false, allowEmpty = false } = {},
) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({
      success: false,
      message: 'A valid listing payload is required.',
    });
    return null;
  }

  if (Object.hasOwn(body, 'stage') || Object.hasOwn(body, 'status')) {
    res.status(400).json({
      success: false,
      message: 'Listing status is managed automatically.',
    });
    return null;
  }

  const unexpected = Object.keys(body).filter(
    (field) => !listingFields.includes(field),
  );
  if (unexpected.length > 0) {
    res.status(400).json({
      success: false,
      message: 'Only listing details can be updated.',
    });
    return null;
  }

  const fields = requireAll ? listingFields : Object.keys(body);
  if (fields.length === 0 && !allowEmpty) {
    res.status(400).json({
      success: false,
      message: 'At least one listing detail is required.',
    });
    return null;
  }

  const clean = {};
  const errors = [];
  for (const field of fields) {
    validateField(field, body[field], clean, errors);
  }

  if (errors.length > 0) {
    res.status(400).json({ success: false, message: errors[0] });
    return null;
  }

  return clean;
};

const validateDraftPayload = (
  body,
  res,
  property = {},
  { requireBasics = false } = {},
) => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    res.status(400).json({
      success: false,
      message: 'A valid listing payload is required.',
    });
    return null;
  }

  if (Object.hasOwn(body, 'stage') || Object.hasOwn(body, 'status')) {
    res.status(400).json({
      success: false,
      message: 'Listing status is managed automatically.',
    });
    return null;
  }

  const unexpected = Object.keys(body).filter((field) => !draftFields.has(field));
  if (unexpected.length > 0) {
    res.status(400).json({
      success: false,
      message: 'Only listing details can be updated.',
    });
    return null;
  }

  const legacyFields = Object.fromEntries(
    Object.entries(body).filter(
      ([field]) => listingFields.includes(field) && field !== 'description',
    ),
  );
  if (
    requireBasics &&
    (!Object.hasOwn(legacyFields, 'title') ||
      !Object.hasOwn(legacyFields, 'propertyType'))
  ) {
    res.status(400).json({
      success: false,
      message: 'Title and property type are required to start a draft.',
    });
    return null;
  }
  const clean = validateListingPayload(legacyFields, res, { allowEmpty: true });
  if (!clean) return null;
  if (Object.hasOwn(body, 'description')) {
    if (
      typeof body.description !== 'string' ||
      body.description.trim().length > 5000
    ) {
      res.status(400).json({
        success: false,
        message: 'Description must be 5000 characters or fewer.',
      });
      return null;
    }
    clean.description = body.description.trim();
  }

  for (const field of draftOnlyFields) {
    if (Object.hasOwn(body, field)) clean[field] = body[field];
  }

  if (
    Object.hasOwn(clean, 'listingMode') &&
    !listingTypeSet.has(clean.listingMode)
  ) {
    res.status(400).json({
      success: false,
      message: 'Valid listing mode is required.',
    });
    return null;
  }

  if (
    Object.hasOwn(clean, 'rentPeriod') &&
    clean.rentPeriod !== null &&
    clean.rentPeriod !== undefined &&
    !['monthly', 'yearly'].includes(clean.rentPeriod)
  ) {
    res.status(400).json({
      success: false,
      message: 'Rent period must be monthly or yearly.',
    });
    return null;
  }

  if (
    Object.hasOwn(clean, 'currency') &&
    !isSupportedCurrency(clean.currency)
  ) {
    res.status(400).json({
      success: false,
      message: 'Unsupported currency.',
    });
    return null;
  }

  if (Object.hasOwn(clean, 'amenities')) {
    if (!Array.isArray(clean.amenities)) {
      res.status(400).json({
        success: false,
        message: 'Amenities must be an array.',
      });
      return null;
    }
    if (clean.amenities.some((amenity) => !amenitySet.has(amenity))) {
      res.status(400).json({
        success: false,
        message: 'One or more amenities are not allowed.',
      });
      return null;
    }
  }

  if (
    Object.hasOwn(clean, 'wizardLastStep') &&
    (!Number.isInteger(clean.wizardLastStep) || clean.wizardLastStep < 1)
  ) {
    res.status(400).json({
      success: false,
      message: 'Wizard step must be a positive whole number.',
    });
    return null;
  }

  const valueAfterPatch = (field) =>
    Object.hasOwn(clean, field) ? clean[field] : property[field];
  const isPresent = (value) => value !== null && value !== undefined;
  const hasSalePrice = isPresent(valueAfterPatch('salePrice'));
  const hasRentFields = rentFields.some((field) =>
    isPresent(valueAfterPatch(field)),
  );
  const listingMode = valueAfterPatch('listingMode');

  if (
    (listingMode === 'sale' && hasRentFields) ||
    (listingMode === 'rent' && hasSalePrice) ||
    (hasSalePrice && hasRentFields)
  ) {
    res.status(400).json({
      success: false,
      message: 'Sale and rental pricing fields cannot be combined.',
    });
    return null;
  }

  return clean;
};

/**
 * Stage 5: one place fills the stored quality fields. Call it right before a
 * draft (or a submission) is saved, so the stored score always matches the
 * current text.
 */
const applyListingQuality = (property) => {
  const { score } = calculateCompleteness(property);
  const scan = scanListing(property);

  property.completenessScore = score;
  property.profanityFlagged = scan.flagged;
  property.profanityReason = scan.matches.length
    ? scan.matches.join(', ')
    : null;

  return { score, scan };
};

const alertSavedSearchMatches = async (property) => {
  // No database connection in unit tests: skip the background work.
  if (mongoose.connection.readyState !== 1) return;
  try {
    await alertForNewlyActiveListing(property);
  } catch (error) {
    console.error('Saved search alert failed:', error?.message || error);
  }
};

const alertSavedSearchPriceDrops = async (property, oldPrice, newPrice) => {
  // No database connection in unit tests: skip the background work.
  if (mongoose.connection.readyState !== 1) return;
  try {
    await alertForPriceDrop(property, { oldPrice, newPrice });
  } catch (error) {
    console.error('Saved search price-drop alert failed:', error?.message || error);
  }
};

const notifySavers = async (listingId, eventType, payload) => {
  try {
    let query = SavedListing.find({ listingId });
    if (query && typeof query.select === 'function') {
      query = query.select('userId');
    }
    const rows = Array.isArray(query)
      ? query
      : await (typeof query?.lean === 'function' ? query.lean() : query);
    const userIds = [
      ...new Set((rows || []).map((row) => String(row?.userId)).filter(Boolean)),
    ];
    await Promise.all(
      userIds.map((userId) =>
        notificationService.notify(userId, eventType, payload),
      ),
    );
  } catch (error) {
    console.error('Listing alert failed:', error?.message || error);
  }
};

const requireSeller = (req, res) => {
  if (req.user.role === 'seller') return true;
  res.status(403).json({
    success: false,
    message: 'Only seller accounts can manage listings.',
  });
  return false;
};

const validId = (id, res) => {
  if (mongoose.isValidObjectId(id)) return true;
  res.status(400).json({
    success: false,
    message: 'A valid listing ID is required.',
  });
  return false;
};

/**
 * AC9: expiry is stamped only when a listing enters Active. An already-Active
 * listing keeps its stored expires_at when DEFAULT_EXPIRY_DAYS changes; there
 * is deliberately no recalculation or migration.
 */
const computeActiveExpiry = () =>
  new Date(Date.now() + DEFAULT_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

/**
 * True when an Active listing is close enough to expiry that the emailed
 * renewal link must work (the reminder goes out REMINDER_LEAD_DAYS early).
 */
const insideReminderWindow = (expiresAt) =>
  expiresAt instanceof Date &&
  Number.isFinite(expiresAt.getTime()) &&
  expiresAt.getTime() - Date.now() <= REMINDER_LEAD_DAYS * 24 * 60 * 60 * 1000;

const ACTIVE_EXPIRY_RESET_SOURCES = new Set([
  'pending_review',
  'withdrawn',
  'expired',
]);

const refuseTransition = (res, from, to) =>
  res.status(409).json({
    success: false,
    message: `${describeTransition(from, to)} This transition is not allowed.`,
  });

/**
 * Apply an admin- or system-driven stage transition, refusing anything the
 * central transition table does not allow.
 */
const applyStageTransition = async (
  req,
  res,
  { to, actor, requireOwner = false },
) => {
  if (!validId(req.params.id, res)) return;

  try {
    const property = await Property.findOne({ _id: req.params.id });
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }

    if (requireOwner && String(property.sellerId) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the listing owner can change this listing.',
      });
    }

    const from = property.stage;
    if (!canTransition(from, to, actor)) {
      return refuseTransition(res, from, to);
    }

    // Renewals (Withdrawn/Expired -> Active) get a fresh expiry; moving back
    // from Under Offer to Active is not a renewal, so it keeps its expiry.
    if (to === 'active' && ACTIVE_EXPIRY_RESET_SOURCES.has(from)) {
      property.expires_at = computeActiveExpiry();
      // A renewal starts a fresh reminder cycle.
      property.reminderSentForExpiresAt = null;
    }

    property.stage = to;
    await property.save();
    await recordPropertyTransition({
      propertyId: property._id,
      from,
      to,
      actor: actor === 'system' ? 'system' : req.user._id,
    });

    if (to === 'active' && from !== 'active') {
      await alertSavedSearchMatches(property);
    }

    if (['sold', 'rented', 'expired'].includes(to)) {
      await notifySavers(String(property._id), 'listing_status_changed', {
        listingId: String(property._id),
        oldStatus: from,
        newStatus: to,
        status: to,
        stage: to,
      });
    }

    return res
      .status(200)
      .json({ success: true, property: await toPublic(property) });
  } catch (error) {
    console.error('Listing stage transition failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to update the listing stage.',
    });
  }
};

/**
 * Stage 2 gate: the one place that turns a verification record into the 403
 * message. Submit and direct create both use it, so the rule exists once.
 * Returns null when the seller is approved.
 */
const sellerVerificationMessage = (verification) => {
  const status = getSellerVerificationStatus(verification);
  if (status === 'approved') return null;
  if (status === 'pending') {
    return 'Your seller verification is pending admin review. You cannot publish listings yet.';
  }
  if (status === 'rejected') {
    return `Your seller verification is rejected: ${verification.rejectionReason || 'please re-submit with valid documents.'}`;
  }
  return 'Your seller verification is not submitted. Complete seller verification before publishing listings.';
};

/**
 * Load the caller's verification and refuse with 403 when it is not approved.
 * Returns true when the caller may continue.
 */
const requireApprovedSeller = async (req, res, { suffix = '' } = {}) => {
  if (req.user.accountStatus === 'suspended' || req.user.accountStatus === 'banned') {
    res.status(403).json({ success: false, message: `Your account is ${req.user.accountStatus}.` });
    return false;
  }
  const verification = await SellerVerification.findOne({
    userId: req.user._id,
  });
  const message = sellerVerificationMessage(verification);
  if (!message) return true;

  res.status(403).json({ success: false, message: `${message}${suffix}` });
  return false;
};

const createListing = async (req, res, stage) => {
  if (!requireSeller(req, res)) return;
  const clean = validateListingPayload(req.body, res, { requireAll: true });
  if (!clean) return;

  try {
    const property = await Property.create({
      ...clean,
      sellerId: req.user._id,
      stage,
    });

    if (stage === 'pending_review') {
      await applyScamFlag(property);
      await property.save();
    }
    await recordPropertyTransition({
      propertyId: property._id,
      from: null,
      to: stage,
      actor: req.user._id,
    });
    return res
      .status(201)
      .json({ success: true, property: await toPublic(property) });
  } catch (error) {
    console.error('Create property failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to create listing.',
    });
  }
};

export const createProperty = async (req, res) => {
  // A listing created here goes straight to Pending Review, so it needs the
  // same approval gate as a manual submit. Drafts stay open to any seller.
  if (!requireSeller(req, res)) return;
  const approved = await requireApprovedSeller(req, res, {
    suffix: ' Submit a listing from a draft after approval.',
  });
  if (!approved) return;

  return createListing(req, res, 'pending_review');
};

export const createDraftProperty = async (req, res) => {
  if (!requireSeller(req, res)) return;
  const clean = validateDraftPayload(req.body, res, {}, { requireBasics: true });
  if (!clean) return;

  try {
    const draft = {
      ...clean,
      sellerId: req.user._id,
      stage: 'draft',
    };
    applyListingQuality(draft);
    const property = await Property.create(draft);
    await recordPropertyTransition({
      propertyId: property._id,
      from: null,
      to: 'draft',
      actor: req.user._id,
    });
    return res
      .status(201)
      .json({ success: true, property: await toPublic(property) });
  } catch (error) {
    console.error('Create property draft failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to create listing draft.',
    });
  }
};

export const updateMyProperty = async (req, res) => {
  if (!requireSeller(req, res)) return;
  if (!validId(req.params.id, res)) return;

  const clean = validateListingPayload(req.body, res);
  if (!clean) return;

  try {
    const property = await Property.findOne({
      _id: req.params.id,
      sellerId: req.user._id,
    });
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }
    if (property.stage !== 'draft') {
      return res.status(409).json({
        success: false,
        message:
          'Only draft listings can be edited. Withdraw the listing to draft first to make changes.',
      });
    }

    const oldSalePrice = property.salePrice;
    const oldRentAmount = property.rentAmount;

    Object.assign(property, clean);
    applyListingQuality(property);
    await property.save();

    const priceChanged =
      (Object.hasOwn(clean, 'salePrice') &&
        clean.salePrice !== oldSalePrice) ||
      (Object.hasOwn(clean, 'rentAmount') &&
        clean.rentAmount !== oldRentAmount);
    if (
      priceChanged &&
      property.stage !== 'expired' &&
      property.stage !== 'sold' &&
      property.stage !== 'rented'
    ) {
      await notifySavers(String(property._id), 'listing_price_changed', {
        listingId: String(property._id),
        oldPrice: oldSalePrice ?? oldRentAmount ?? null,
        newPrice: property.salePrice ?? property.rentAmount ?? null,
        oldSalePrice,
        newSalePrice: property.salePrice,
        oldRentAmount,
        newRentAmount: property.rentAmount,
      });
      await alertSavedSearchPriceDrops(
        property,
        oldSalePrice ?? oldRentAmount ?? null,
        property.salePrice ?? property.rentAmount ?? null,
      );
    }

    return res
      .status(200)
      .json({ success: true, property: await toPublic(property) });
  } catch (error) {
    console.error('Update property failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to update listing.',
    });
  }
};

export const updateMyPropertyPrice = async (req, res) => {
  if (!requireSeller(req, res)) return;
  if (!validId(req.params.id, res)) return;

  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({
      success: false,
      message: 'A valid price update is required.',
    });
  }
  const allowed = ['salePrice', 'rentAmount', 'rentPeriod'];
  const unexpected = Object.keys(body).filter((field) => !allowed.includes(field));
  if (unexpected.length > 0) {
    return res.status(400).json({
      success: false,
      message: 'Only salePrice, rentAmount, and rentPeriod can be updated here.',
    });
  }
  if (Object.keys(body).length === 0) {
    return res.status(400).json({
      success: false,
      message: 'At least one price field is required.',
    });
  }
  const isNonNegativeNumber = (value) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0;
  if (Object.hasOwn(body, 'salePrice') && !isNonNegativeNumber(body.salePrice)) {
    return res.status(400).json({
      success: false,
      message: 'Sale price must be a non-negative number.',
    });
  }
  if (Object.hasOwn(body, 'rentAmount') && !isNonNegativeNumber(body.rentAmount)) {
    return res.status(400).json({
      success: false,
      message: 'Rent amount must be a non-negative number.',
    });
  }
  if (
    Object.hasOwn(body, 'rentPeriod') &&
    body.rentPeriod !== null &&
    !['monthly', 'yearly'].includes(body.rentPeriod)
  ) {
    return res.status(400).json({
      success: false,
      message: 'Rent period must be monthly or yearly.',
    });
  }

  try {
    const property = await Property.findOne({
      _id: req.params.id,
      sellerId: req.user._id,
    });
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }
    if (property.stage !== 'active') {
      return res.status(409).json({
        success: false,
        message: 'Only active listings can change price here.',
      });
    }

    const listingMode = property.listingMode || property.listingType;
    if (listingMode === 'rent' && Object.hasOwn(body, 'salePrice')) {
      return res.status(400).json({
        success: false,
        message: 'Only rentAmount and rentPeriod can be updated for a rental listing.',
      });
    }
    if (
      listingMode === 'sale' &&
      (Object.hasOwn(body, 'rentAmount') || Object.hasOwn(body, 'rentPeriod'))
    ) {
      return res.status(400).json({
        success: false,
        message: 'Only salePrice can be updated for a sale listing.',
      });
    }

    const oldSalePrice = property.salePrice;
    const oldRentAmount = property.rentAmount;

    if (Object.hasOwn(body, 'salePrice')) {
      property.salePrice = body.salePrice;
      property.price = body.salePrice;
    }
    if (Object.hasOwn(body, 'rentAmount')) {
      property.rentAmount = body.rentAmount;
      property.price = body.rentAmount;
    }
    if (Object.hasOwn(body, 'rentPeriod')) {
      property.rentPeriod = body.rentPeriod;
    }
    await property.save();

    const priceChanged =
      (Object.hasOwn(body, 'salePrice') && property.salePrice !== oldSalePrice) ||
      (Object.hasOwn(body, 'rentAmount') && property.rentAmount !== oldRentAmount);
    if (priceChanged) {
      await notifySavers(String(property._id), 'listing_price_changed', {
        listingId: String(property._id),
        oldPrice: oldSalePrice ?? oldRentAmount ?? null,
        newPrice: property.salePrice ?? property.rentAmount ?? null,
        oldSalePrice,
        newSalePrice: property.salePrice,
        oldRentAmount,
        newRentAmount: property.rentAmount,
      });
      await alertSavedSearchPriceDrops(
        property,
        oldSalePrice ?? oldRentAmount ?? null,
        property.salePrice ?? property.rentAmount ?? null,
      );
    }

    return res.status(200).json({
      success: true,
      priceChanged,
      property: await toPublic(property),
    });
  } catch (error) {
    console.error('Update listing price failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to update listing price.',
    });
  }
};

export const saveMyPropertyAsDraft = async (req, res) => {
  if (!requireSeller(req, res)) return;
  const property = req.property;
  const clean = validateDraftPayload(req.body, res, property);
  if (!clean) return;

  try {
    if (
      Object.hasOwn(clean, 'propertyType') &&
      clean.propertyType !== property.propertyType
    ) {
      clean.typeSpecific = {};
    }

    const oldSalePrice = property.salePrice;
    const oldRentAmount = property.rentAmount;

    Object.assign(property, clean);
    applyListingQuality(property);
    await property.save();

    const priceChanged =
      (Object.hasOwn(clean, 'salePrice') &&
        clean.salePrice !== oldSalePrice) ||
      (Object.hasOwn(clean, 'rentAmount') &&
        clean.rentAmount !== oldRentAmount);
    if (
      priceChanged &&
      property.stage !== 'expired' &&
      property.stage !== 'sold' &&
      property.stage !== 'rented'
    ) {
      await notifySavers(String(property._id), 'listing_price_changed', {
        listingId: String(property._id),
        oldPrice: oldSalePrice ?? oldRentAmount ?? null,
        newPrice: property.salePrice ?? property.rentAmount ?? null,
        oldSalePrice,
        newSalePrice: property.salePrice,
        oldRentAmount,
        newRentAmount: property.rentAmount,
      });
      await alertSavedSearchPriceDrops(
        property,
        oldSalePrice ?? oldRentAmount ?? null,
        property.salePrice ?? property.rentAmount ?? null,
      );
    }

    return res
      .status(200)
      .json({ success: true, property: await toPublic(property) });
  } catch (error) {
    console.error('Save listing draft failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to save listing draft.',
    });
  }
};

export const submitMyDraft = async (req, res) => {
  if (!requireSeller(req, res)) return;
  try {
    const approved = await requireApprovedSeller(req, res);
    if (!approved) return;

    if (!validId(req.params.id, res)) return;

    const clean = validateListingPayload(req.body, res, { allowEmpty: true });
    if (!clean) return;

    const property = await Property.findOne({
      _id: req.params.id,
      sellerId: req.user._id,
    });
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }
    if (!canTransition(property.stage, 'pending_review', 'seller')) {
      return res.status(409).json({
        success: false,
        message: `${describeTransition(property.stage, 'pending_review')} Only draft listings can be submitted for review.`,
      });
    }

    const oldSalePrice = property.salePrice;
    const oldRentAmount = property.rentAmount;

    Object.assign(property, clean);
    const { score, scan } = applyListingQuality(property);

    if (score < COMPLETENESS_THRESHOLD) {
      return res.status(400).json({
        success: false,
        message: 'Incomplete listing',
        missing: calculateCompleteness(property).missing,
        completenessScore: score,
      });
    }

    if (scan.flagged) {
      return res.status(400).json({
        success: false,
        message: 'Listing contains flagged content',
        reason: scan.matches,
      });
    }

    await applyScamFlag(property);

    Object.assign(property, {
      stage: 'pending_review',
      submittedAt: new Date(),
      approvedAt: null,
      approvedBy: null,
      rejectionReason: null,
    });
    if (property.listingMode) {
      property.listingType = property.listingMode;
      property.price =
        property.listingMode === 'sale'
          ? property.salePrice
          : property.rentAmount;
      if (property.address?.trim()) {
        property.location = property.address.trim();
      }
    }
    await property.save();
    await recordPropertyTransition({
      propertyId: property._id,
      from: 'draft',
      to: 'pending_review',
      actor: req.user._id,
    });

    const priceChanged =
      (Object.hasOwn(clean, 'salePrice') &&
        clean.salePrice !== oldSalePrice) ||
      (Object.hasOwn(clean, 'rentAmount') &&
        clean.rentAmount !== oldRentAmount);
    if (
      priceChanged &&
      property.stage !== 'expired' &&
      property.stage !== 'sold' &&
      property.stage !== 'rented'
    ) {
      await notifySavers(String(property._id), 'listing_price_changed', {
        listingId: String(property._id),
        oldPrice: oldSalePrice ?? oldRentAmount ?? null,
        newPrice: property.salePrice ?? property.rentAmount ?? null,
        oldSalePrice,
        newSalePrice: property.salePrice,
        oldRentAmount,
        newRentAmount: property.rentAmount,
      });
      await alertSavedSearchPriceDrops(
        property,
        oldSalePrice ?? oldRentAmount ?? null,
        property.salePrice ?? property.rentAmount ?? null,
      );
    }

    return res
      .status(200)
      .json({ success: true, property: await toPublic(property) });
  } catch (error) {
    console.error('Submit property for review failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to submit listing for review.',
    });
  }
};

export const listMyProperties = async (req, res) => {
  if (!requireSeller(req, res)) return;

  try {
    const properties = await Property.find({ sellerId: req.user._id })
      .sort({ updatedAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      properties: await Promise.all(properties.map(toSellerListing)),
    });
  } catch (error) {
    console.error('List properties failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load listings.',
    });
  }
};

export const listPendingProperties = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Only admins can review listings.',
    });
  }

  try {
    const properties = await Property.find({ stage: 'pending_review' })
      .sort({ createdAt: 1 })
      .populate('sellerId', 'name email')
      .lean();

    return res.status(200).json({
      success: true,
      properties: await Promise.all(properties.map(toPublic)),
    });
  } catch (error) {
    console.error('List pending properties failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load pending listings.',
    });
  }
};

const INVALID_RENEWAL_LINK =
  'This renewal link is invalid or has expired.';

/**
 * Public renewal preview for the emailed link. Read-only: it never performs a
 * transition; the seller must confirm explicitly.
 */
export const getRenewalPreview = async (req, res) => {
  if (!validId(req.params.id, res)) return;
  if (!verifyRenewalToken(req.query?.token, req.params.id)) {
    return res.status(403).json({
      success: false,
      message: INVALID_RENEWAL_LINK,
    });
  }

  try {
    const property = await Property.findOne({ _id: req.params.id }).lean();
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }

    // The reminder email is sent a week before expiry, so an Active listing
    // inside that window must also be renewable: it only moves expires_at
    // forward. An older link stays inert until the listing is due.
    const renewable =
      canTransition(property.stage, 'active', 'seller') ||
      (property.stage === 'active' && insideReminderWindow(property.expires_at));

    return res.status(200).json({
      success: true,
      property: {
        id: property._id.toString(),
        title: property.title,
        stage: property.stage,
        expires_at: property.expires_at,
      },
      renewable,
      newExpiresAt: renewable ? computeActiveExpiry() : null,
    });
  } catch (error) {
    console.error('Load renewal preview failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load this renewal link.',
    });
  }
};

export const renewListingWithToken = async (req, res) => {
  if (!validId(req.params.id, res)) return;
  if (!verifyRenewalToken(req.query?.token, req.params.id)) {
    return res.status(403).json({
      success: false,
      message: INVALID_RENEWAL_LINK,
    });
  }

  try {
    const property = await Property.findOne({ _id: req.params.id });
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }

    const from = property.stage;
    const isEarlyRenewal =
      from === 'active' && insideReminderWindow(property.expires_at);
    if (!isEarlyRenewal && !canTransition(from, 'active', 'seller')) {
      return res.status(409).json({
        success: false,
        message: `This listing is not renewable because it is ${from.replaceAll('_', ' ')}.`,
      });
    }

    // Actor here is the owner identified by the signed link, not an
    // interactive session; only the winning conditional update records.
    const updated = await Property.findOneAndUpdate(
      { _id: req.params.id, stage: from },
      {
        $set: {
          stage: 'active',
          expires_at: computeActiveExpiry(),
          reminderSentForExpiresAt: null,
        },
      },
      { new: true, runValidators: true },
    );

    if (!updated) {
      return res.status(409).json({
        success: false,
        message: 'This listing has already been renewed or changed.',
      });
    }

    // An early renewal keeps the listing Active, so there is no stage
    // transition to record.
    if (!isEarlyRenewal) {
      await recordPropertyTransition({
        propertyId: updated._id,
        from,
        to: 'active',
        actor: updated.sellerId,
      });
      await alertSavedSearchMatches(updated);
    }

    return res.status(200).json({
      success: true,
      property: await toPublic(updated),
      expires_at: updated.expires_at,
    });
  } catch (error) {
    console.error('Renew listing with token failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to renew this listing.',
    });
  }
};

export const listLiveAdminProperties = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Only admins can review listings.',
    });
  }

  try {
    const properties = await Property.find({
      stage: { $in: ['active', 'under_offer'] },
    })
      .sort({ updatedAt: -1 })
      .populate('sellerId', 'name email')
      .lean();

    return res.status(200).json({
      success: true,
      properties: await Promise.all(properties.map(toAdminListing)),
    });
  } catch (error) {
    console.error('List live admin properties failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load live listings.',
    });
  }
};

export const approvePendingProperty = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Only admins can approve listings.',
    });
  }
  if (!validId(req.params.id, res)) return;

  try {
    const property = await Property.findOneAndUpdate(
      { _id: req.params.id, stage: 'pending_review' },
      {
        $set: {
          stage: 'active',
          approvedAt: new Date(),
          approvedBy: req.user._id,
          rejectionReason: null,
          expires_at: computeActiveExpiry(),
          reminderSentForExpiresAt: null,
        },
      },
      { new: true, runValidators: true },
    );
    if (!property) {
      const exists = await Property.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({
        success: false,
        message: exists
          ? 'Only pending listings can be approved.'
          : 'Listing not found.',
      });
    }

    await recordPropertyTransition({
      propertyId: property._id,
      from: 'pending_review',
      to: 'active',
      actor: req.user._id,
    });

    await alertSavedSearchMatches(property);

    let notificationSent = false;
    try {
      const seller = await User.findById(property.sellerId).select(
        'name email',
      );
      if (!seller?.email) {
        throw new Error('Seller email is unavailable.');
      }
      await sendPropertyApprovalEmail({
        email: seller.email,
        name: seller.name,
        title: property.title,
      });
      notificationSent = true;
    } catch (notificationError) {
      console.error(
        'Listing approval email failed:',
        notificationError.message,
      );
    }

    return res.status(200).json({
      success: true,
      property: await toPublic(property),
      notificationSent,
      ...(!notificationSent && {
        message: 'Listing approved, but the seller email could not be sent.',
      }),
    });
  } catch (error) {
    console.error('Approve property failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to approve listing.',
    });
  }
};

export const rejectPendingProperty = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Only admins can reject listings.',
    });
  }
  if (!validId(req.params.id, res)) return;

  const rejectionReason =
    typeof req.body?.rejectionReason === 'string'
      ? req.body.rejectionReason.trim()
      : '';
  if (!rejectionReason || rejectionReason.length > 500) {
    return res.status(400).json({
      success: false,
      message: 'Rejection reason must be between 1 and 500 characters.',
    });
  }

  try {
    const property = await Property.findOneAndUpdate(
      { _id: req.params.id, stage: 'pending_review' },
      {
        $set: {
          stage: 'draft',
          rejectionReason,
          submittedAt: null,
          approvedAt: null,
          approvedBy: null,
        },
      },
      { new: true, runValidators: true },
    );
    if (!property) {
      const exists = await Property.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({
        success: false,
        message: exists
          ? 'Only pending listings can be rejected.'
          : 'Listing not found.',
      });
    }

    await recordPropertyTransition({
      propertyId: property._id,
      from: 'pending_review',
      to: 'draft',
      actor: req.user._id,
    });

    return res.status(200).json({
      success: true,
      property: await toPublic(property),
    });
  } catch (error) {
    console.error('Reject property failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to reject listing.',
    });
  }
};

export const withdrawMyListing = async (req, res) => {
  if (!requireSeller(req, res)) return;
  if (!validId(req.params.id, res)) return;

  try {
    const property = await Property.findOne({
      _id: req.params.id,
      sellerId: req.user._id,
    });
    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }
    const from = property.stage;
    if (!canTransition(from, 'withdrawn', 'seller')) {
      return refuseTransition(res, from, 'withdrawn');
    }

    property.stage = 'withdrawn';
    await property.save();
    await recordPropertyTransition({
      propertyId: property._id,
      from,
      to: 'withdrawn',
      actor: req.user._id,
    });

    await notifySavers(String(property._id), 'listing_status_changed', {
      listingId: String(property._id),
      oldStatus: from,
      newStatus: 'withdrawn',
      status: 'withdrawn',
      stage: 'withdrawn',
    });

    return res
      .status(200)
      .json({ success: true, property: await toPublic(property) });
  } catch (error) {
    console.error('Withdraw property failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to withdraw listing.',
    });
  }
};

export const markListingUnderOffer = (req, res) =>
  applyStageTransition(req, res, { to: 'under_offer', actor: 'admin' });

export const markListingSold = (req, res) =>
  applyStageTransition(req, res, { to: 'sold', actor: 'admin' });

export const markListingRented = (req, res) =>
  applyStageTransition(req, res, { to: 'rented', actor: 'admin' });

export const expireListing = (req, res) =>
  applyStageTransition(req, res, { to: 'expired', actor: 'system' });

export const reactivateListing = (req, res) => {
  const actor =
    req.user.role === 'admin'
      ? 'admin'
      : req.user.role === 'seller'
        ? 'seller'
        : null;

  if (!actor) {
    return res.status(403).json({
      success: false,
      message: 'Only the listing owner or an admin can reactivate a listing.',
    });
  }

  return applyStageTransition(req, res, {
    to: 'active',
    actor,
    requireOwner: actor === 'seller',
  });
};

export const getMyProperty = async (req, res) => {
  if (!validId(req.params.id, res)) return;

  try {
    const property = await Property.findOne({
      _id: req.params.id,
      sellerId: req.user._id,
    }).lean();

    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Listing not found.',
      });
    }

    return res
      .status(200)
      .json({ success: true, property: await toSellerListing(property) });
  } catch (error) {
    console.error('Get property failed:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Unable to load listing.',
    });
  }
};
