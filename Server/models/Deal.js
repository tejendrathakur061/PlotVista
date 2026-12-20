import mongoose from 'mongoose';
import { DEAL_STATUSES, DEAL_INITIAL_STATUS } from '../config/dealLifecycle.js';

const dealSchema = new mongoose.Schema(
  {
    offerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Offer',
      required: true,
      unique: true,
      index: true,
    },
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
    listingMode: {
      type: String,
      enum: ['sale', 'rent'],
      required: true,
    },
    dealAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: 'USD',
      trim: true,
      uppercase: true,
      maxlength: 3,
    },
    status: {
      type: String,
      enum: DEAL_STATUSES,
      default: DEAL_INITIAL_STATUS,
      required: true,
    },
    // Rental fields (nullable for sale deals).
    rentStartDate: { type: Date, default: null },
    rentEndDate: { type: Date, default: null },
    depositAmount: { type: Number, default: null },
    noticePeriodDays: { type: Number, default: null },
    // Sale fields (nullable for rent deals).
    handoverDate: { type: Date, default: null },
    // Completion confirmations (both parties must confirm).
    buyerCompletedAt: { type: Date, default: null },
    agentCompletedAt: { type: Date, default: null },
    // Dispute metadata.
    disputeReason: { type: String, default: null, trim: true, maxlength: 1000 },
    disputedAt: { type: Date, default: null },
    disputedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    resolutionNote: { type: String, default: null, trim: true, maxlength: 1000 },
  },
  { timestamps: true },
);

dealSchema.index({ buyerId: 1, status: 1 });
dealSchema.index({ agentId: 1, status: 1 });

const Deal = mongoose.model('Deal', dealSchema);
export default Deal;
