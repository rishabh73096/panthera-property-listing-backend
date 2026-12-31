import Property from '../models/property.model.js';
import { AppError } from '../utils/apiResponse.js';
import {
  escapeRegex,
  isNonEmpty,
  parsePaginationParams,
  parsePositiveInt,
  validateEnumParam,
  validateObjectId,
} from '../utils/queryHelpers.js';
import {
  FURNISHING_TYPES,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
} from '../utils/validators.js';

const SORT_OPTIONS = {
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 },
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
};

const CREATABLE_FIELDS = [
  'title',
  'city',
  'locality',
  'bhk',
  'price',
  'area',
  'status',
  'description',
  'image',
  'propertyType',
  'furnishing',
  'amenities',
  'isFeatured',
];

const UPDATABLE_FIELDS = [...CREATABLE_FIELDS, 'isActive'];

function parseNonNegativeNumber(rawValue, fieldName) {
  const num = Number(rawValue);
  if (!Number.isFinite(num) || num < 0) {
    throw new AppError(`${fieldName} must be a non-negative number`, 400);
  }
  return num;
}

function pickAllowedFields(payload, allowedFields) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request body must be a valid JSON object', 400);
  }

  const sanitized = {};
  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(payload, field)) {
      sanitized[field] = payload[field];
    }
  }
  return sanitized;
}

function buildPropertyFilter(queryParams = {}) {
  const filter = { isActive: true };

  if (isNonEmpty(queryParams.search)) {
    const regex = new RegExp(escapeRegex(String(queryParams.search).trim()), 'i');
    filter.$or = [{ title: regex }, { city: regex }, { locality: regex }];
  }

  if (isNonEmpty(queryParams.city)) {
    filter.city = new RegExp(
      `^${escapeRegex(String(queryParams.city).trim())}$`,
      'i'
    );
  }

  if (isNonEmpty(queryParams.locality)) {
    filter.locality = new RegExp(
      escapeRegex(String(queryParams.locality).trim()),
      'i'
    );
  }

  if (isNonEmpty(queryParams.bhk)) {
    const bhk = parsePositiveInt(queryParams.bhk, 'bhk');
    if (bhk > 10) {
      throw new AppError('bhk must be between 1 and 10', 400);
    }
    filter.bhk = bhk;
  }

  const hasMinPrice = isNonEmpty(queryParams.minPrice);
  const hasMaxPrice = isNonEmpty(queryParams.maxPrice);

  if (hasMinPrice || hasMaxPrice) {
    filter.price = {};
    if (hasMinPrice) {
      filter.price.$gte = parseNonNegativeNumber(queryParams.minPrice, 'minPrice');
    }
    if (hasMaxPrice) {
      filter.price.$lte = parseNonNegativeNumber(queryParams.maxPrice, 'maxPrice');
    }
    if (
      hasMinPrice &&
      hasMaxPrice &&
      filter.price.$gte > filter.price.$lte
    ) {
      throw new AppError('minPrice cannot be greater than maxPrice', 400);
    }
  }

  if (isNonEmpty(queryParams.status)) {
    filter.status = validateEnumParam(
      queryParams.status,
      PROPERTY_STATUSES,
      'status'
    );
  }

  if (isNonEmpty(queryParams.propertyType)) {
    filter.propertyType = validateEnumParam(
      queryParams.propertyType,
      PROPERTY_TYPES,
      'propertyType'
    );
  }

  if (isNonEmpty(queryParams.furnishing)) {
    filter.furnishing = validateEnumParam(
      queryParams.furnishing,
      FURNISHING_TYPES,
      'furnishing'
    );
  }

  if (isNonEmpty(queryParams.isFeatured)) {
    const normalized = String(queryParams.isFeatured).trim().toLowerCase();
    if (normalized === 'true') {
      filter.isFeatured = true;
    } else if (normalized === 'false') {
      filter.isFeatured = false;
    } else {
      throw new AppError('isFeatured must be true or false', 400);
    }
  }

  return filter;
}

/**
 * Fetch paginated, filtered, and sorted active properties.
 */
export async function listProperties(queryParams = {}) {
  const { page, limit, skip } = parsePaginationParams(queryParams);

  const sortKey = isNonEmpty(queryParams.sort)
    ? String(queryParams.sort).trim()
    : 'newest';

  if (!Object.prototype.hasOwnProperty.call(SORT_OPTIONS, sortKey)) {
    throw new AppError(
      `Invalid sort option. Allowed values: ${Object.keys(SORT_OPTIONS).join(', ')}`,
      400
    );
  }

  const filter = buildPropertyFilter(queryParams);

  const [properties, totalRecords] = await Promise.all([
    Property.find(filter)
      .sort(SORT_OPTIONS[sortKey])
      .skip(skip)
      .limit(limit)
      .select('-__v')
      .lean(),
    Property.countDocuments(filter),
  ]);

  const totalPages = totalRecords === 0 ? 0 : Math.ceil(totalRecords / limit);

  return {
    properties,
    pagination: {
      currentPage: page,
      totalPages,
      totalRecords,
      limit,
    },
  };
}

/**
 * Fetch a single active property by its MongoDB ObjectId.
 */
export async function fetchPropertyById(id) {
  validateObjectId(id);

  const property = await Property.findOne({ _id: id, isActive: true })
    .select('-__v')
    .lean();

  if (!property) {
    throw new AppError('Property not found', 404);
  }

  return property;
}

/**
 * Create a new property listing.
 */
export async function createNewProperty(payload) {
  const sanitized = pickAllowedFields(payload, CREATABLE_FIELDS);
  const created = await Property.create(sanitized);
  const propertyObject = created.toObject();
  delete propertyObject.__v;
  return propertyObject;
}

/**
 * Update an existing active property with supplied fields only.
 */
export async function updateExistingProperty(id, payload) {
  validateObjectId(id);

  const updates = pickAllowedFields(payload, UPDATABLE_FIELDS);
  if (Object.keys(updates).length === 0) {
    throw new AppError('No valid fields provided for update', 400);
  }

  const updated = await Property.findOneAndUpdate(
    { _id: id, isActive: true },
    { $set: updates },
    { new: true, runValidators: true }
  )
    .select('-__v')
    .lean();

  if (!updated) {
    throw new AppError('Property not found', 404);
  }

  return updated;
}

/**
 * Soft-delete an active property by setting isActive=false.
 * Preserves historical Enquiry references without breaking referential integrity.
 */
export async function softDeleteProperty(id) {
  validateObjectId(id);

  const deleted = await Property.findOneAndUpdate(
    { _id: id, isActive: true },
    { $set: { isActive: false } },
    { new: true }
  )
    .select('-__v')
    .lean();

  if (!deleted) {
    throw new AppError('Property not found', 404);
  }

  return deleted;
}
