import mongoose from 'mongoose';
import { DEAL_MILESTONE_TYPES } from '../config/dealMilestones.js';

const dealMilestoneSchema = new mongoose.Schema(
  {
    dealId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deal',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: DEAL_MILESTONE_TYPES,
      required: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    occurredAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    notes: {
      type: String,
      default: null,
      trim: true,
      maxlength: 1000,
    },
    amount: {
      type: Number,
      default: null,
    },
    reference: {
      type: String,
      default: null,
      trim: true,
      maxlength: 255,
    },
    autoRecorded: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

dealMilestoneSchema.index({ dealId: 1, occurredAt: 1 });

const DealMilestone = mongoose.model('DealMilestone', dealMilestoneSchema);
export default DealMilestone;
