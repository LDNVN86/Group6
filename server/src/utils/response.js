/**
 * Send a standardized JSON success response.
 */
export function sendSuccess(res, data, message = 'Success', statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
  });
}

/**
 * Send a standardized JSON error response.
 */
export function sendError(res, message = 'Internal Server Error', statusCode = 500, details) {
  return res.status(statusCode).json({
    success: false,
    message,
    ...(details !== undefined ? { details } : {}),
  });
}
