import mongoose from 'mongoose';
import { isValidEmail } from '../utils/validators.js';

const subscriberSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      validate: {
        validator: isValidEmail,
        message: 'Please provide a valid email address',
      },
    },
    status: {
      type: String,
      enum: ['Active', 'Unsubscribed'],
      default: 'Active',
    },
    emailsSentCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    lastEmailedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

subscriberSchema.index({ status: 1, createdAt: -1 });

const Subscriber =
  mongoose.models.Subscriber || mongoose.model('Subscriber', subscriberSchema);

export default Subscriber;
