import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    audience: {
      type: String,
      enum: ['all', 'buyers', 'agents', 'admins'],
      default: 'all',
    },
    style: {
      type: String,
      enum: ['info', 'warning', 'success'],
      default: 'info',
    },
    actionLabel: {
      type: String,
      trim: true,
      maxlength: 60,
      default: null,
    },
    actionUrl: {
      type: String,
      trim: true,
      default: null,
      validate: {
        validator(value) {
          if (value == null || value === '') return true;
          return /^(https?:\/\/|\/)/.test(value);
        },
        message: 'actionUrl must be an http/https URL or a relative path.',
      },
    },
    startsAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      required: true,
    },
    active: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true },
);

announcementSchema.pre('validate', function validateDates() {
  if (this.startsAt && this.endsAt && this.endsAt <= this.startsAt) {
    this.invalidate('endsAt', 'endsAt must be after startsAt.');
  }
});

announcementSchema.index({ active: 1, startsAt: 1, endsAt: 1 });
announcementSchema.index({ audience: 1, startsAt: 1, endsAt: 1 });

const Announcement = mongoose.model('Announcement', announcementSchema);
export default Announcement;
