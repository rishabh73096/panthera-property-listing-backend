import mongoose from 'mongoose';
import {
  FURNISHING_TYPES,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  isPositiveNumber,
} from '../utils/validators.js';

const propertySchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Property title is required'],
      trim: true,
      minlength: [5, 'Property title must be at least 5 characters'],
      maxlength: [150, 'Property title cannot exceed 150 characters'],
    },
    city: {
      type: String,
      required: [true, 'City is required'],
      trim: true,
    },
    locality: {
      type: String,
      required: [true, 'Locality is required'],
      trim: true,
    },
    bhk: {
      type: Number,
      required: [true, 'BHK configuration is required'],
      min: [1, 'BHK must be at least 1'],
      max: [10, 'BHK cannot exceed 10'],
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      validate: {
        validator: isPositiveNumber,
        message: 'Price must be greater than zero',
      },
    },
    area: {
      type: Number,
      required: [true, 'Area is required'],
      validate: {
        validator: isPositiveNumber,
        message: 'Area must be greater than zero',
      },
    },
    status: {
      type: String,
      required: [true, 'Property status is required'],
      enum: {
        values: PROPERTY_STATUSES,
        message: `Status must be one of: ${PROPERTY_STATUSES.join(', ')}`,
      },
    },
    description: {
      type: String,
      required: [true, 'Property description is required'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters'],
    },
    image: {
      type: String,
      required: [true, 'Property image URL is required'],
      trim: true,
    },
    propertyType: {
      type: String,
      required: [true, 'Property type is required'],
      enum: {
        values: PROPERTY_TYPES,
        message: `Property type must be one of: ${PROPERTY_TYPES.join(', ')}`,
      },
    },
    furnishing: {
      type: String,
      enum: {
        values: FURNISHING_TYPES,
        message: `Furnishing must be one of: ${FURNISHING_TYPES.join(', ')}`,
      },
    },
    amenities: {
      type: [String],
      default: [],
    },
    isFeatured: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    metaTitle: {
      type: String,
      trim: true,
      maxlength: [160, 'Meta title must not exceed 160 characters'],
      default: '',
    },
    metaDescription: {
      type: String,
      trim: true,
      maxlength: [320, 'Meta description must not exceed 320 characters'],
      default: '',
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: [160, 'Slug must not exceed 160 characters'],
      default: '',
    },
    ogImage: {
      type: String,
      trim: true,
      maxlength: [500, 'OG image URL must not exceed 500 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

// Single-field indexes for common filter criteria
propertySchema.index({ city: 1 });
propertySchema.index({ locality: 1 });
propertySchema.index({ bhk: 1 });
propertySchema.index({ price: 1 });
propertySchema.index({ status: 1 });
propertySchema.index({ propertyType: 1 });
propertySchema.index({ isFeatured: 1 });
propertySchema.index({ isActive: 1 });

// Compound indexes for frequent listing and search queries
propertySchema.index({ city: 1, bhk: 1, price: 1 });
propertySchema.index({ isActive: 1, isFeatured: 1 });

const Property =
  mongoose.models.Property || mongoose.model('Property', propertySchema);

export default Property;
