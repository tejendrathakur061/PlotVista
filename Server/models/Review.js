import mongoose from 'mongoose';

const agentResponseSchema = new mongoose.Schema(
  {
    body: { type: String, required: true, maxlength: 2000 },
    respondedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const reviewSchema = new mongoose.Schema(
  {
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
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
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: {
        validator: (v) => Number.isInteger(v),
        message: 'Rating must be an integer 1-5.',
      },
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ['published', 'flagged', 'removed'],
      default: 'published',
    },
    flaggedAt: { type: Date, default: null },
    flaggedReason: { type: String, default: null, maxlength: 500 },
    agentResponse: { type: agentResponseSchema, default: null },
  },
  { timestamps: true },
);

export default mongoose.model('Review', reviewSchema);
