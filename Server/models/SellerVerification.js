import mongoose from 'mongoose';

const DOCUMENT_TYPES = ['license', 'agency_registration', 'id_proof', 'other'];
const STAGES_TYPES = ['pending', 'approved', 'rejected'];

const sellerVerificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    license: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    agencyName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    documentType: {
      type: String,
      required: true,
      enum: DOCUMENT_TYPES,
    },
    documentUrl: {
      type: String,
      required: true,
    },
    documentPublicId: {
      type: String,
      required: true,
    },
    documentResourceType: {
      type: String,
      enum: ['image', 'raw'],
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    status: {
      type: String,
      required: true,
      enum: STAGES_TYPES,
      default: 'pending',
      index: true,
    },
    rejectionReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    verifiedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true },
);

const SellerVerification = mongoose.model(
  'SellerVerification',
  sellerVerificationSchema,
);

export default SellerVerification;
