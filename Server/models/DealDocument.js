import mongoose from 'mongoose';
import { DEAL_DOCUMENT_TYPES } from '../config/dealDocuments.js';

const dealDocumentSchema = new mongoose.Schema(
  {
    dealId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Deal',
      required: true,
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    uploaderRole: {
      type: String,
      enum: ['buyer', 'agent'],
      required: true,
    },
    type: {
      type: String,
      enum: DEAL_DOCUMENT_TYPES,
      required: true,
    },
    filename: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    url: {
      type: String,
      required: true,
      trim: true,
    },
    publicId: {
      type: String,
      default: null,
      trim: true,
    },
    mimeType: {
      type: String,
      required: true,
      trim: true,
    },
    size: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['uploaded', 'verified', 'rejected'],
      default: 'uploaded',
    },
  },
  { timestamps: true },
);

dealDocumentSchema.index({ dealId: 1, type: 1 });

const DealDocument = mongoose.model('DealDocument', dealDocumentSchema);
export default DealDocument;
