import type { NextFunction, Request, Response } from 'express';

/**
 * Starter placeholder for file upload validation (images/videos).
 * Will be configured with multer + file type/size checks when media upload is added.
 */
export function validateUploadPlaceholder(_req: Request, _res: Response, next: NextFunction) {
  next();
}
