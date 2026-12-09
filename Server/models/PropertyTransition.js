import mongoose from 'mongoose';
import { PROPERTY_STAGES } from '../config/propertyLifecycle.js';

/**
 * Immutable audit record written for every listing stage change.
 *
 * `actor` is a user id string, or the literal "system" for automated changes.
 * `from` is null when the record marks the creation of a listing.
 */
const propertyTransitionSchema = new mongoose.Schema(
  {
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
      index: true,
    },
    from: {
      type: String,
      enum: [...PROPERTY_STAGES, null],
      default: null,
    },
    to: {
      type: String,
      enum: PROPERTY_STAGES,
      required: true,
    },
    actor: {
      type: String,
      required: true,
      trim: true,
    },
    at: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  { versionKey: false },
);

propertyTransitionSchema.index({ propertyId: 1, at: 1 });

const PropertyTransition = mongoose.model(
  'PropertyTransition',
  propertyTransitionSchema,
);

export default PropertyTransition;
