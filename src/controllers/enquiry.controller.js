import {
  createNewEnquiry,
  deleteEnquiryById,
  fetchEnquiryById,
  listEnquiries,
  updateEnquiryStatusById,
} from '../services/enquiry.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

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
