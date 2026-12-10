import express, { Router } from 'express';
import path from 'node:path';
import { env } from '../../config/env.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { MEDIA_RULES, UPLOAD_ROOT, uploadPostMedia } from '../../middleware/upload.middleware.js';
import { sendSuccess } from '../../utils/response.js';

function publicBaseUrl(req) {
  if (env.PUBLIC_BASE_URL) return env.PUBLIC_BASE_URL.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

function uploadPostMediaHandler(req, res) {
  const base = publicBaseUrl(req);
  const files = req.files.map((file) => ({
    url: `${base}/api/uploads/${MEDIA_RULES[file.mediaKind].folder}/${path.basename(file.path)}`,
    type: file.mediaKind,
    name: Buffer.from(file.originalname, 'latin1').toString('utf8'),
    mimeType: file.mimetype,
    size: file.size,
  }));
  return sendSuccess(res, { files }, 'Uploaded media successfully', 201);
}

/**
 * POST /upload/post-media — members upload images / videos for posts (REQ-NFR-04).
 * `authenticate` is injectable so the validation rules can be tested without a database.
 */
export function createUploadRouter({ authenticate = requireAuth } = {}) {
  const router = Router();
  router.post('/post-media', authenticate, uploadPostMedia, uploadPostMediaHandler);
  return router;
}

/**
 * Serves uploaded media. express.static answers HTTP Range requests with
 * 206 Partial Content, so the browser streams and seeks videos progressively
 * instead of downloading the whole file before rendering.
 */
export function createUploadsStatic() {
  const router = Router();
  router.use((_req, res, next) => {
    // The Vite dev client runs on another origin; allow it to embed the media.
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    next();
  });
  router.use(
    express.static(UPLOAD_ROOT, {
      acceptRanges: true,
      index: false,
      dotfiles: 'deny',
      fallthrough: true,
      maxAge: '7d',
      immutable: true,
    }),
  );
  return router;
}
