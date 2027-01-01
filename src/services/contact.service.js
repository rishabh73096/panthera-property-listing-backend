import mongoose from 'mongoose';
import Contact, { CONTACT_STATUSES } from '../models/contact.model.js';
import { AppError } from '../utils/apiResponse.js';
import {
  escapeRegex,
  isNonEmpty,
  parsePaginationParams,
} from '../utils/queryHelpers.js';

export async function createContactMessage(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new AppError('Request body must be a valid JSON object', 400);
  }

  const { name, email, phone, subject, message } = payload;

  const contact = await Contact.create({
    name: typeof name === 'string' ? name.trim() : name,
    email: typeof email === 'string' ? email.trim().toLowerCase() : email,
    phone: typeof phone === 'string' ? phone.trim() : phone,
    subject: typeof subject === 'string' ? subject.trim() : subject,
    message: typeof message === 'string' ? message.trim() : message,
    status: 'New',
  });

  return contact;
}

export async function getAllContactMessages(query = {}) {
  const { page, limit, skip } = parsePaginationParams(query);
  const filter = {};

  if (isNonEmpty(query.status) && CONTACT_STATUSES.includes(query.status)) {
    filter.status = query.status;
  }

  if (isNonEmpty(query.search)) {
    const safeRegex = new RegExp(escapeRegex(query.search.trim()), 'i');
    filter.$or = [
      { name: safeRegex },
      { email: safeRegex },
      { phone: safeRegex },
      { subject: safeRegex },
    ];
  }

  const [contacts, totalRecords] = await Promise.all([
    Contact.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Contact.countDocuments(filter),
  ]);

  return {
    contacts,
    pagination: {
      currentPage: page,
      totalPages: Math.max(1, Math.ceil(totalRecords / limit)),
      totalRecords,
      limit,
    },
  };
}

export async function updateContactStatusById(id, status) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid contact ID', 400);
  }

  if (!CONTACT_STATUSES.includes(status)) {
    throw new AppError(
      `Status must be one of: ${CONTACT_STATUSES.join(', ')}`,
      400
    );
  }

  const updated = await Contact.findByIdAndUpdate(
    id,
    { status },
    { new: true, runValidators: true }
  );

  if (!updated) {
    throw new AppError('Contact message not found', 404);
  }

  return updated;
}

export async function deleteContactById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError('Invalid contact ID', 400);
  }

  const deleted = await Contact.findByIdAndDelete(id);
  if (!deleted) {
    throw new AppError('Contact message not found', 404);
  }

  return deleted;
}
