import mongoose from 'mongoose';

const leadReminderSchema = new mongoose.Schema(
  {
    inquiryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inquiry',
      required: true,
      index: true,
    },
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    remindAt: {
      type: Date,
      required: true,
      index: true,
    },
    note: {
      type: String,
      default: null,
      maxlength: 1000,
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending', 'fired', 'dismissed'],
      default: 'pending',
    },
    firedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

leadReminderSchema.index({ status: 1, remindAt: 1 });

export default mongoose.model('LeadReminder', leadReminderSchema);
