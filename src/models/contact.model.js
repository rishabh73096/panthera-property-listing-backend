import mongoose from 'mongoose';
import { isValidEmail, isValidIndianPhone } from '../utils/validators.js';

export const CONTACT_STATUSES = ['New', 'Reviewed', 'Resolved'];

const contactSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name must not exceed 100 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      lowercase: true,
      trim: true,
      validate: {
        validator: isValidEmail,
        message: 'Please provide a valid email address',
      },
    },
    phone: {
      type: String,
      required: [true, 'Mobile number is required'],
      trim: true,
      validate: {
        validator: isValidIndianPhone,
        message: 'Please enter a valid 10-digit Indian mobile number',
      },
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
      minlength: [3, 'Subject must be at least 3 characters'],
      maxlength: [150, 'Subject must not exceed 150 characters'],
    },
    message: {
      type: String,
      required: [true, 'Message is required'],
      trim: true,
      minlength: [10, 'Message must be at least 10 characters'],
      maxlength: [2000, 'Message must not exceed 2000 characters'],
    },
    status: {
      type: String,
      enum: CONTACT_STATUSES,
      default: 'New',
    },
  },
  {
    timestamps: true,
  }
);

contactSchema.index({ status: 1, createdAt: -1 });
contactSchema.index({ createdAt: -1 });

const Contact =
  mongoose.models.Contact || mongoose.model('Contact', contactSchema);

export default Contact;
