import mongoose from 'mongoose';
import { AppError } from './apiResponse.js';

export function isNonEmpty(value) {
  return value !== undefined && value !== null && String(value).trim() !== '';
}

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parsePositiveInt(rawValue, fieldName) {
  const num = Number(rawValue);
  if (!Number.isInteger(num) || num < 1) {
    throw new AppError(`${fieldName} must be a positive integer`, 400);
  }
  return num;
}

export function validateEnumParam(rawValue, allowedValues, fieldName) {
  const trimmed = String(rawValue).trim();
  if (!allowedValues.includes(trimmed)) {
    throw new AppError(
      `Invalid ${fieldName}. Allowed values: ${allowedValues.join(', ')}`,
      400
    );
  }
  return trimmed;
}

export function validateObjectId(id, label = 'resource') {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label} ID format`, 400);
  }
}

export function parsePaginationParams(queryParams = {}) {
  const page = isNonEmpty(queryParams.page)
    ? parsePositiveInt(queryParams.page, 'page')
    : 1;

  const limit = isNonEmpty(queryParams.limit)
    ? parsePositiveInt(queryParams.limit, 'limit')
    : 10;

  if (limit > 100) {
    throw new AppError('limit cannot exceed 100', 400);
  }

  return { page, limit, skip: (page - 1) * limit };
}
