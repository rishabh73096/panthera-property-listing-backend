import { AppError, sendError } from '../utils/apiResponse.js';

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
    });
  }

  // Mongoose schema validation error
  if (err?.name === 'ValidationError' && err.errors) {
    const messages = Object.values(err.errors).map((e) => e.message);
    return sendError(res, {
      statusCode: 400,
      message: messages.join('; '),
    });
  }

  // Mongoose invalid ObjectId / type cast error
  if (err?.name === 'CastError') {
    return sendError(res, {
      statusCode: 400,
      message: `Invalid ${err.path || 'identifier'} format`,
    });
  }

  // MongoDB duplicate key error
  if (err?.code === 11000) {
    const duplicateFields = err.keyValue ? Object.keys(err.keyValue).join(', ') : 'field';
    return sendError(res, {
      statusCode: 409,
      message: `Duplicate value for ${duplicateFields}`,
    });
  }

  // Oversized request payload
  if (err?.type === 'entity.too.large') {
    return sendError(res, {
      statusCode: 413,
      message: 'Request payload exceeds maximum allowed size',
    });
  }

  // Malformed JSON request body
  if (err?.type === 'entity.parse.failed') {
    return sendError(res, {
      statusCode: 400,
      message: 'Invalid JSON request body',
    });
  }

  console.error('Unhandled server error:', err?.message || 'Unknown error');

  return sendError(res, {
    statusCode: 500,
    message: 'Internal server error',
  });
}
