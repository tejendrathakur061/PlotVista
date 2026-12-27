import mongoose from 'mongoose';
import { OFFER_STATUSES } from '../config/offerLifecycle.js';
import { SYSTEM_CURRENCY } from '../config/offerRules.js';

/**
 * Stage 1 (Phase 3): Offer and counter-offer chain.
 *
 * One Offer is one bid from a buyer on a listing. Counter-offers create a new
 * Offer row with parentOfferId pointing to the offer being countered. The
 * original row moves to 'countered' and counterCount tracks the chain depth.
 *
 * Currency defaults to the listing currency when present, else SYSTEM_CURRENCY
 * (USD). Property does not store a currency field today, so new offers use USD.
 */
const offerSchema = new mongoose.Schema(
  {
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    buyerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    offerAmount: {
      type: Number,
      required: true,
      validate: {
        validator: (value) => Number.isFinite(value) && value > 0,
        message: 'Offer amount must be greater than 0.',
      },
    },
    currency: {
      type: String,
      default: SYSTEM_CURRENCY,
      trim: true,
      uppercase: true,
      maxlength: 3,
    },
    conditions: {
      type: String,
      default: null,
      trim: true,
      maxlength: 1000,
    },
    validityUntil: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: OFFER_STATUSES,
      default: 'pending',
      required: true,
    },
    parentOfferId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offer',
      default: null,
    },
    respondedAt: {
      type: Date,
      default: null,
    },
    counterCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    rejectionReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 1000,
    },
    buyerRejectionReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true },
);

offerSchema.index({ listingId: 1, status: 1 });
offerSchema.index({ buyerId: 1, status: 1 });
offerSchema.index({ status: 1, validityUntil: 1 });

const Offer = mongoose.model('Offer', offerSchema);

export default Offer;
