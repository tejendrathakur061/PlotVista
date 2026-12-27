import mongoose from 'mongoose';

const rescheduleEntrySchema = new mongoose.Schema(
  {
    from: { type: Date, required: true },
    to: { type: Date, required: true },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const appointmentSchema = new mongoose.Schema(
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
      enum: [
        'requested',
        'confirmed',
        'declined',
        'rescheduled',
        'completed',
        'cancelled',
        'no_show',
      ],
      default: 'requested',
    },
    scheduledAt: {
      type: Date,
      required: true,
      index: true,
    },
    durationMinutes: {
      type: Number,
      default: 30,
      min: 5,
    },
    mode: {
      type: String,
      enum: ['in_person', 'virtual'],
      default: 'in_person',
    },
    location: {
      type: String,
      default: null,
      trim: true,
      maxlength: 300,
    },
    videoLink: {
      type: String,
      default: null,
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    confirmedAt: { type: Date, default: null },
    declinedAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    noShowAt: { type: Date, default: null },
    reminder24hSentAt: { type: Date, default: null },
    reminder1hSentAt: { type: Date, default: null },
    declineReason: { type: String, default: null, maxlength: 500 },
    cancelReason: { type: String, default: null, maxlength: 500 },
    lateCancellation: { type: Boolean, default: false },
    rescheduleHistory: {
      type: [rescheduleEntrySchema],
      default: [],
    },
    inquiryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inquiry',
      default: null,
    },
  },
  { timestamps: true },
);

appointmentSchema.index(
  { agentId: 1, scheduledAt: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: { $in: ['requested', 'confirmed', 'rescheduled'] },
    },
  },
);
appointmentSchema.index({ buyerId: 1, scheduledAt: 1 });
appointmentSchema.index({ status: 1, scheduledAt: 1 });

export default mongoose.model('Appointment', appointmentSchema);
