import mongoose from 'mongoose';

const adminDecisionSchema = new mongoose.Schema(
  {
    actorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
    },
    targetType: {
      type: String,
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    note: {
      type: String,
      default: null,
    },
    bulkId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },
    meta: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { versionKey: false },
);

adminDecisionSchema.index({ actorId: 1, createdAt: -1 });
adminDecisionSchema.index({ targetType: 1, targetId: 1 });
adminDecisionSchema.index({ action: 1, createdAt: -1 });

const AdminDecision = mongoose.model('AdminDecision', adminDecisionSchema);
export default AdminDecision;