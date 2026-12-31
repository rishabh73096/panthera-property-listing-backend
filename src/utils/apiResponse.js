/**
 * Operational error class for expected HTTP/business errors.
 */
export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Send a standardized success JSON response.
 */
export function sendSuccess(
  res,
  { statusCode = 200, message, data, pagination } = {}
) {
  const payload = {
    success: true,
    message,
  };

  if (data !== undefined) {
    payload.data = data;
  }

  if (pagination) {
    payload.pagination = pagination;
  }

  return res.status(statusCode).json(payload);
}

/**
 * Send a standardized error JSON response.
 */
export function sendError(res, { statusCode = 500, message }) {
  return res.status(statusCode).json({
    success: false,
    message,
  });
}
