import mongoose from 'mongoose';

/**
 * Stage 8 analytics: daily view counter per listing.
 *
 * One row per listing and UTC day. Each public listing detail open increments
 * count. The unique index makes the upsert safe under concurrent requests.
 */
const viewEventSchema = new mongoose.Schema(
  {
    listingId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: true,
    },
    dateBucket: {
      type: String,
      required: true,
    },
    count: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: false },
);

viewEventSchema.index({ listingId: 1, dateBucket: 1 }, { unique: true });

export default mongoose.model('ViewEvent', viewEventSchema);
