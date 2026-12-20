import mongoose from 'mongoose';

const inquirySchema = new mongoose.Schema(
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
    status: {
      type: String,
      enum: ['open', 'closed'],
      default: 'open',
    },
    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
    buyerLastReadAt: {
      type: Date,
      default: null,
    },
    agentLastReadAt: {
      type: Date,
      default: null,
    },
    leadStatus: {
      type: String,
      enum: ['new', 'contacted', 'viewing', 'negotiating', 'closed', 'lost'],
      default: 'new',
    },
    leadStatusChangedAt: {
      type: Date,
      default: null,
    },
    leadStatusChangedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true },
);

// One thread per (listing, buyer).
inquirySchema.index({ listingId: 1, buyerId: 1 }, { unique: true });
inquirySchema.index({ buyerId: 1, lastMessageAt: -1 });
inquirySchema.index({ agentId: 1, lastMessageAt: -1 });

export default mongoose.model('Inquiry', inquirySchema);
