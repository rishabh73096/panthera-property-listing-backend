import mongoose from 'mongoose';

const visitSchema = new mongoose.Schema(
  {
    visitorId: {
      type: String,
      required: true,
      trim: true,
      minlength: 8,
      maxlength: 100,
    },
    type: {
      type: String,
      required: true,
      enum: ['site', 'property'],
    },
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      default: null,
    },
    path: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '/',
    },
    viewCount: {
      type: Number,
      default: 1,
      min: 1,
    },
    lastVisitedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

visitSchema.index(
  { type: 1, propertyId: 1, visitorId: 1 },
  { unique: true }
);
visitSchema.index({ type: 1, lastVisitedAt: -1 });
visitSchema.index({ propertyId: 1, lastVisitedAt: -1 });

const Visit = mongoose.models.Visit || mongoose.model('Visit', visitSchema);

export default Visit;
