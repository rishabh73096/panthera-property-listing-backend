/**
 * Reusable schema validation helpers and constants.
 */

export const PROPERTY_STATUSES = ['Ready', 'Under Construction'];
export const PROPERTY_TYPES = ['Apartment', 'Villa', 'Independent House', 'Plot'];
export const FURNISHING_TYPES = ['Furnished', 'Semi-Furnished', 'Unfurnished'];
export const ENQUIRY_STATUSES = ['New', 'Contacted', 'Closed'];

// Indian mobile number: 10 digits starting with 6-9, optionally prefixed with +91 or 91.
const INDIAN_PHONE_REGEX = /^(?:\+91[\s-]?|91[\s-]?)?[6-9]\d{9}$/;

// Standard email format check.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isPositiveNumber(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export function isValidIndianPhone(value) {
  return typeof value === 'string' && INDIAN_PHONE_REGEX.test(value.trim());
}

export function isValidEmail(value) {
  return typeof value === 'string' && EMAIL_REGEX.test(value.trim());
}
