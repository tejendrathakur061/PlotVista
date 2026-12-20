import mongoose from 'mongoose';

const agentAvailabilitySchema = new mongoose.Schema(
  {
    agentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['recurring', 'specific', 'blackout'],
      required: true,
    },
    dayOfWeek: {
      type: Number,
      min: 0,
      max: 6,
      default: null,
    },
    date: {
      type: Date,
      default: null,
    },
    startTime: {
      type: String,
      default: null,
    },
    endTime: {
      type: String,
      default: null,
    },
    timezone: {
      type: String,
      default: null,
    },
    allDay: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true },
);

agentAvailabilitySchema.index({ agentId: 1, type: 1 });

export default mongoose.model('AgentAvailability', agentAvailabilitySchema);
