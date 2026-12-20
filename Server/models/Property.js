import mongoose from 'mongoose';
import { PROPERTY_STAGES } from '../config/propertyLifecycle.js';
import { MEDIA_LIMITS } from '../config/mediaLimits.js';
import { BASE_CURRENCY, SUPPORTED_CURRENCIES } from '../config/currency.js';

export { PROPERTY_STAGES };

export const PROPERTY_TYPES = [
  'apartment',
  'villa',
  'house',
  'penthouse',
  'plot',
  'commercial',
];
export const LISTING_TYPES = ['sale', 'rent'];
export const MAX_PROPERTY_IMAGES = 6;
export const MAX_PROPERTY_PHOTOS = MEDIA_LIMITS.photoMaxCount;
const FURNISHING_TYPES = ['furnished', 'semi-furnished', 'unfurnished'];
const requiresLegacyListingDetails = function () {
  return this.stage !== 'draft' && !this.listingMode;
};

const propertyImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const propertyTour360Schema = new mongoose.Schema(
  {
    embedUrl: { type: String, required: true, trim: true },
    provider: {
      type: String,
      enum: ['matterport', 'kuula', 'youtube', 'custom'],
      required: true,
    },
    caption: { type: String, trim: true, maxlength: 300 },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const propertyVideoSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, required: true },
    thumbnailUrl: String,
    thumbnailPublicId: String,
    caption: String,
    sortOrder: Number,
    durationSeconds: Number,
    sizeBytes: Number,
    mimeType: String,
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const propertyPhotoSchema = new mongoose.Schema(
  {
    category: {
      type: String,
      enum: ['photo', 'floorplan'],
      default: 'photo',
    },
    url: String,
    thumbnailUrl: String,
    cardUrl: String,
    webpUrl: String,
    publicId: String,
    publicIds: {
      type: [String],
      default: [],
    },
    caption: { type: String, trim: true, maxlength: 300 },
    sortOrder: Number,
    isCover: Boolean,
  },
);

const propertySchema = new mongoose.Schema(
  {
    sellerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: requiresLegacyListingDetails,
      trim: true,
      maxlength: 5000,
    },
    propertyType: {
      type: String,
      required: true,
      enum: PROPERTY_TYPES,
    },
    listingMode: {
      type: String,
      enum: LISTING_TYPES,
    },
    typeSpecific: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    bedrooms: Number,
    bathrooms: Number,
    area: Number,
    areaUnit: {
      type: String,
      enum: ['sqft', 'sqm'],
      default: 'sqft',
    },
    furnishing: {
      type: String,
      enum: FURNISHING_TYPES,
    },
    salePrice: {
      type: Number,
      default: null,
    },
    rentAmount: {
      type: Number,
      default: null,
    },
    deposit: {
      type: Number,
      default: null,
    },
    maintenance: {
      type: Number,
      default: null,
    },
    rentPeriod: {
      type: String,
      enum: ['monthly', 'yearly'],
      default: null,
    },
    currency: {
      type: String,
      enum: SUPPORTED_CURRENCIES,
      default: BASE_CURRENCY,
    },
    amenities: {
      type: [String],
      default: [],
    },
    photos: {
      type: [propertyPhotoSchema],
      default: [],
    },
    videos: {
      type: [propertyVideoSchema],
      default: [],
    },
    tour360: {
      type: propertyTour360Schema,
      default: null,
    },
    address: String,
    latitude: Number,
    longitude: Number,
    // GeoJSON twin of latitude/longitude, used by the Stage 8 radius search.
    // Leaflet and the cards keep using the two numbers above.
    geo: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: undefined,
      },
    },
    neighborhoodNotes: String,
    wizardLastStep: {
      type: Number,
      default: 1,
    },
    listingType: {
      type: String,
      required: function () {
        return this.stage !== 'draft';
      },
      enum: LISTING_TYPES,
    },
    agentName: {
      type: String,
      required: requiresLegacyListingDetails,
      trim: true,
      maxlength: 120,
    },
    price: {
      type: Number,
      required: requiresLegacyListingDetails,
      min: 0,
    },
    location: {
      type: String,
      required: requiresLegacyListingDetails,
      trim: true,
      maxlength: 200,
    },
    stage: {
      type: String,
      required: true,
      enum: PROPERTY_STAGES,
      default: 'draft',
      index: true,
    },
    submittedAt: {
      type: Date,
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    rejectionReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
    expires_at: {
      type: Date,
      default: null,
    },
    reminderSentForExpiresAt: {
      type: Date,
      default: null,
    },
    views: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Stage 8 analytics: one count per unique viewer per listing per UTC day.
    uniqueViews: {
      type: Number,
      default: 0,
      min: 0,
    },
    // Stage 5 quality fields. The score is recalculated on every draft save;
    // the flags come from the profanity scan and are shown to admins.
    completenessScore: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    profanityFlagged: {
      type: Boolean,
      default: false,
    },
    profanityReason: {
      type: String,
      default: null,
    },
    scamFlagged: {
      type: Boolean,
      default: false,
    },
    scamFlagReason: {
      type: String,
      default: null,
    },
    scamFlagComputedAt: {
      type: Date,
      default: null,
    },
    images: {
      type: [propertyImageSchema],
      default: [],
      validate: {
        validator: (arr) => arr.length <= MAX_PROPERTY_IMAGES,
        message: `A listing can have at most ${MAX_PROPERTY_IMAGES} images.`,
      },
    },
  },
  { timestamps: true },
);

propertySchema.index({ sellerId: 1, updatedAt: -1 });
propertySchema.index({ stage: 1, listingType: 1, propertyType: 1 });
// Radius search: $geoWithin needs a 2dsphere index on the GeoJSON field.
propertySchema.index({ geo: '2dsphere' });
// Stage 7 search: Mongo's built-in full-text index over the searchable text
// fields. Title and description outrank address and neighbourhood notes.
propertySchema.index(
  {
    title: 'text',
    description: 'text',
    address: 'text',
    neighborhoodNotes: 'text',
  },
  {
    weights: {
      title: 10,
      description: 4,
      address: 3,
      neighborhoodNotes: 2,
    },
  },
);

// Keep the GeoJSON twin in sync whenever coordinates are saved. A draft saved
// before the location step has no point yet; the field is removed so the
// 2dsphere index skips it instead of rejecting the save.
propertySchema.pre('save', function syncGeo() {
  if (Number.isFinite(this.latitude) && Number.isFinite(this.longitude)) {
    this.geo = {
      type: 'Point',
      coordinates: [this.longitude, this.latitude],
    };
  } else {
    this.geo = undefined;
  }
});

const Property = mongoose.model('Property', propertySchema);

export default Property;
