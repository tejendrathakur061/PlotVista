import mongoose from 'mongoose';

const announcementDismissalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    announcementId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Announcement',
      required: true,
    },
    dismissedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { versionKey: false },
);

announcementDismissalSchema.index(
  { userId: 1, announcementId: 1 },
  { unique: true },
);

const AnnouncementDismissal = mongoose.model(
  'AnnouncementDismissal',
  announcementDismissalSchema,
);
export default AnnouncementDismissal;
