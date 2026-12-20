import mongoose from 'mongoose';

const siteContentSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 120,
    },
    value: {
      type: String,
      required: true,
      maxlength: 1000,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true },
);

siteContentSchema.index({ key: 1 }, { unique: true });

const SiteContent = mongoose.model('SiteContent', siteContentSchema);
export default SiteContent;
