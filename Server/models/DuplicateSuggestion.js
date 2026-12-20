import mongoose from 'mongoose';

const duplicateSuggestionSchema = new mongoose.Schema(
  {
    listingIds: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: 'Property',
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2,
        message: 'A suggestion must reference at least two listings.',
      },
    },
    signals: {
      type: [String],
      default: [],
    },
    confidence: {
      type: String,
      enum: ['high', 'medium', 'low'],
      default: 'low',
    },
    status: {
      type: String,
      enum: ['pending', 'merged', 'dismissed'],
      default: 'pending',
      index: true,
    },
    primaryListingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      default: null,
    },
    decidedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    decidedAt: {
      type: Date,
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

duplicateSuggestionSchema.index({ listingIds: 1 });
duplicateSuggestionSchema.index({ status: 1, createdAt: -1 });

const DuplicateSuggestion = mongoose.model('DuplicateSuggestion', duplicateSuggestionSchema);
export default DuplicateSuggestion;