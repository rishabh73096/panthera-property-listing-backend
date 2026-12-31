import Enquiry from '../models/enquiry.model.js';
import Property from '../models/property.model.js';
import { AppError } from '../utils/apiResponse.js';
import {
  escapeRegex,
  isNonEmpty,
  parsePaginationParams,
  validateEnumParam,
  validateObjectId,
} from '../utils/queryHelpers.js';
import { ENQUIRY_STATUSES } from '../utils/validators.js';

const SORT_OPTIONS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
};

const POPULATE_PROPERTY_FIELDS = 'title city locality price';

function buildEnquiryFilter(queryParams = {}) {
  const filter = {};

  if (isNonEmpty(queryParams.status)) {
    filter.status = validateEnumParam(
      queryParams.status,
      ENQUIRY_STATUSES,
      'status'
    );
  }

  if (isNonEmpty(queryParams.propertyId)) {
    const propertyId = String(queryParams.propertyId).trim();
    validateObjectId(propertyId, 'property');
    filter.propertyId = propertyId;
  }

  if (isNonEmpty(queryParams.search)) {
    const regex = new RegExp(
      escapeRegex(String(queryParams.search).trim()),
      'i'
    );
    filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
  }

  return filter;
}

/**
 * Create a new enquiry for an active property.
 */
export async function createNewEnquiry(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request body must be a valid JSON object', 400);
  }

  const { propertyId, name, phone, email, message } = payload;

  if (!isNonEmpty(propertyId)) {
    throw new AppError('propertyId is required', 400);
  }

  const normalizedPropertyId = String(propertyId).trim();
  validateObjectId(normalizedPropertyId, 'property');

  const property = await Property.findById(normalizedPropertyId)
    .select('_id isActive')
    .lean();

  if (!property) {
    throw new AppError('Property not found', 404);
  }

  if (!property.isActive) {
    throw new AppError(
      'Cannot submit enquiry for an inactive property',
      400
    );
  }

  const created = await Enquiry.create({
    propertyId: normalizedPropertyId,
    name: typeof name === 'string' ? name.trim() : name,
    phone: typeof phone === 'string' ? phone.trim() : phone,
    email: typeof email === 'string' ? email.trim().toLowerCase() : email,
    message: typeof message === 'string' ? message.trim() : message,
    status: 'New',
  });

  const populated = await Enquiry.findById(created._id)
    .populate('propertyId', POPULATE_PROPERTY_FIELDS)
    .select('-__v')
    .lean();

  return populated;
}

/**
 * Fetch paginated, filtered, and sorted enquiries with populated property details.
 */
export async function listEnquiries(queryParams = {}) {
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

  const filter = buildEnquiryFilter(queryParams);

  const [enquiries, totalRecords] = await Promise.all([
    Enquiry.find(filter)
      .sort(SORT_OPTIONS[sortKey])
      .skip(skip)
      .limit(limit)
      .populate('propertyId', POPULATE_PROPERTY_FIELDS)
      .select('-__v')
      .lean(),
    Enquiry.countDocuments(filter),
  ]);

  const totalPages = totalRecords === 0 ? 0 : Math.ceil(totalRecords / limit);

  return {
    enquiries,
    pagination: {
      currentPage: page,
      totalPages,
      totalRecords,
      limit,
    },
  };
}

/**
 * Fetch a single enquiry by its MongoDB ObjectId with populated property details.
 */
export async function fetchEnquiryById(id) {
  validateObjectId(id, 'enquiry');

  const enquiry = await Enquiry.findById(id)
    .populate('propertyId', POPULATE_PROPERTY_FIELDS)
    .select('-__v')
    .lean();

  if (!enquiry) {
    throw new AppError('Enquiry not found', 404);
  }

  return enquiry;
}

/**
 * Update only the status field of an existing enquiry.
 */
export async function updateEnquiryStatusById(id, payload) {
  validateObjectId(id, 'enquiry');

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request body must be a valid JSON object', 400);
  }

  if (!isNonEmpty(payload.status)) {
    throw new AppError(
      `status is required. Allowed values: ${ENQUIRY_STATUSES.join(', ')}`,
      400
    );
  }

  const nextStatus = validateEnumParam(
    payload.status,
    ENQUIRY_STATUSES,
    'status'
  );

  const updated = await Enquiry.findByIdAndUpdate(
    id,
    { $set: { status: nextStatus } },
    { new: true, runValidators: true }
  )
    .populate('propertyId', POPULATE_PROPERTY_FIELDS)
    .select('-__v')
    .lean();

  if (!updated) {
    throw new AppError('Enquiry not found', 404);
  }

  return updated;
}

/**
 * Permanently delete an enquiry by its MongoDB ObjectId.
 */
export async function deleteEnquiryById(id) {
  validateObjectId(id, 'enquiry');

  const deleted = await Enquiry.findByIdAndDelete(id).select('-__v').lean();

  if (!deleted) {
    throw new AppError('Enquiry not found', 404);
  }

  return deleted;
}
