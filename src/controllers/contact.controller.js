import {
  createContactMessage,
  deleteContactById,
  getAllContactMessages,
  updateContactStatusById,
} from '../services/contact.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export const submitContact = async (req, res, next) => {
  try {
    const contact = await createContactMessage(req.body);
    return sendSuccess(res, {
      statusCode: 201,
      message: 'Your message has been sent. Our team will get back to you soon.',
      data: contact,
    });
  } catch (error) {
    return next(error);
  }
};

export const listContacts = async (req, res, next) => {
  try {
    const { contacts, pagination } = await getAllContactMessages(req.query);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Contact messages fetched successfully',
      data: contacts,
      pagination,
    });
  } catch (error) {
    return next(error);
  }
};

export const updateContactStatus = async (req, res, next) => {
  try {
    const updated = await updateContactStatusById(
      req.params.id,
      req.body?.status
    );
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Contact status updated successfully',
      data: updated,
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteContact = async (req, res, next) => {
  try {
    await deleteContactById(req.params.id);
    return sendSuccess(res, {
      statusCode: 200,
      message: 'Contact message deleted successfully',
    });
  } catch (error) {
    return next(error);
  }
};
