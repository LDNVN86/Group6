import type { Response } from 'express';

/**
 * Send a standardized JSON success response.
 */
export function sendSuccess<T>(
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200,
) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

/**
 * Send a standardized JSON error response.
 */
export function sendError(
  res: Response,
  message = 'Internal Server Error',
  statusCode = 500,
  details?: unknown,
) {
  return res.status(statusCode).json({
    success: false,
    message,
    ...(details !== undefined ? { details } : {}),
  });
}
