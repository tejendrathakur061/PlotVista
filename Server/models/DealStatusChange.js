import mongoose from 'mongoose';

const dealStatusChangeSchema = new mongoose.Schema(
  {
    dealId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deal',
      required: true,
      index: true,
    },
    fromStatus: {
      type: String,
      default: null,
    },
    toStatus: {
      type: String,
      required: true,
    },
    actorRole: {
      type: String,
      default: null,
    },
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 1000,
    },
  },
  { timestamps: true },
);

const DealStatusChange = mongoose.model('DealStatusChange', dealStatusChangeSchema);
export default DealStatusChange;
