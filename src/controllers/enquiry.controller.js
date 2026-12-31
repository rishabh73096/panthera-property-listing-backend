import {
  createNewEnquiry,
  deleteEnquiryById,
  fetchEnquiryById,
  listEnquiries,
  updateEnquiryStatusById,
} from '../services/enquiry.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

/**
 * POST /api/enquiries
 * Public endpoint for submitting a property enquiry.
 */
export async function createEnquiry(req, res, next) {
  try {
    const enquiry = await createNewEnquiry(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Enquiry created successfully',
      data: enquiry,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/enquiries
 * TODO(Module 06): Restrict to authenticated admin users only.
 */
export async function getAllEnquiries(req, res, next) {
  try {
    const { enquiries, pagination } = await listEnquiries(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Enquiries fetched successfully',
      data: enquiries,
      pagination,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/enquiries/:id
 * TODO(Module 06): Restrict to authenticated admin users only.
 */
export async function getEnquiryById(req, res, next) {
  try {
    const enquiry = await fetchEnquiryById(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Enquiry fetched successfully',
      data: enquiry,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PATCH /api/enquiries/:id/status
 * TODO(Module 06): Restrict to authenticated admin users only.
 */
export async function updateEnquiryStatus(req, res, next) {
  try {
    const enquiry = await updateEnquiryStatusById(req.params.id, req.body);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Enquiry status updated successfully',
      data: enquiry,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/enquiries/:id
 * TODO(Module 06): Restrict to authenticated admin users only.
 */
export async function deleteEnquiry(req, res, next) {
  try {
    const enquiry = await deleteEnquiryById(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Enquiry deleted successfully',
      data: enquiry,
    });
  } catch (error) {
    return next(error);
  }
}
