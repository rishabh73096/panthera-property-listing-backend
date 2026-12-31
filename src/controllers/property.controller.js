import {
  createNewProperty,
  fetchPropertyById,
  listProperties,
  softDeleteProperty,
  updateExistingProperty,
} from '../services/property.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

/**
 * GET /api/properties
 */
export async function getAllProperties(req, res, next) {
  try {
    const { properties, pagination } = await listProperties(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Properties fetched successfully',
      data: properties,
      pagination,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/properties/:id
 */
export async function getPropertyById(req, res, next) {
  try {
    const property = await fetchPropertyById(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Property fetched successfully',
      data: property,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/properties
 * TODO(Module 06): Protect this endpoint with admin authentication middleware.
 */
export async function createProperty(req, res, next) {
  try {
    const property = await createNewProperty(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Property created successfully',
      data: property,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/properties/:id
 * TODO(Module 06): Protect this endpoint with admin authentication middleware.
 */
export async function updateProperty(req, res, next) {
  try {
    const property = await updateExistingProperty(req.params.id, req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Property updated successfully',
      data: property,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/properties/:id
 * Uses soft deletion (isActive=false) to preserve linked enquiry records.
 * TODO(Module 06): Protect this endpoint with admin authentication middleware.
 */
export async function deleteProperty(req, res, next) {
  try {
    const property = await softDeleteProperty(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Property deleted successfully',
      data: property,
    });
  } catch (error) {
    return next(error);
  }
}
