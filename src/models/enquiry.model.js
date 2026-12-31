import mongoose from 'mongoose';
import {
  ENQUIRY_STATUSES,
  isValidEmail,
  isValidIndianPhone,
} from '../utils/validators.js';

const enquirySchema = new mongoose.Schema(
  {
    propertyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Property',
      required: [true, 'Property reference (propertyId) is required'],
    },
    name: {
      type: String,
      required: [true, 'Enquirer name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      validate: {
        validator: isValidIndianPhone,
        message:
          'Please provide a valid 10-digit Indian mobile number (optionally prefixed with +91 or 91)',
      },
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      trim: true,
      lowercase: true,
      validate: {
        validator: isValidEmail,
        message: 'Please provide a valid email address',
      },
    },
    message: {
      type: String,
      required: [true, 'Enquiry message is required'],
      trim: true,
      minlength: [10, 'Message must be at least 10 characters'],
      maxlength: [1000, 'Message cannot exceed 1000 characters'],
    },
    status: {
      type: String,
      enum: {
        values: ENQUIRY_STATUSES,
        message: `Enquiry status must be one of: ${ENQUIRY_STATUSES.join(', ')}`,
      },
      default: 'New',
    },
  },
  {
    timestamps: true,
  }
);

// Single-field indexes for enquiry lookup and management
enquirySchema.index({ propertyId: 1 });
enquirySchema.index({ status: 1 });
enquirySchema.index({ createdAt: -1 });

// Compound index for property-level enquiry queues
enquirySchema.index({ propertyId: 1, status: 1, createdAt: -1 });

const Enquiry =
  mongoose.models.Enquiry || mongoose.model('Enquiry', enquirySchema);

export default Enquiry;
