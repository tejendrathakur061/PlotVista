import mongoose from 'mongoose';

const leadStatusChangeSchema = new mongoose.Schema(
  {
    inquiryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inquiry',
      required: true,
      index: true,
    },
    fromStatus: {
      type: String,
      enum: ['new', 'contacted', 'viewing', 'negotiating', 'closed', 'lost'],
      required: true,
    },
    toStatus: {
      type: String,
      enum: ['new', 'contacted', 'viewing', 'negotiating', 'closed', 'lost'],
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    note: {
      type: String,
      default: null,
      maxlength: 1000,
      trim: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

leadStatusChangeSchema.index({ inquiryId: 1, createdAt: -1 });

export default mongoose.model('LeadStatusChange', leadStatusChangeSchema);
