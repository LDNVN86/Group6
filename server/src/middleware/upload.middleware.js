import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import { open, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from './error.middleware.js';

/**
 * Media upload validation (REQ-NFR-04).
 * - Videos: MP4 / WebM only, up to 10 GB.
 * - Images: JPEG / PNG / WebP / GIF, up to 10 GB.
 * The declared MIME type, the file extension and the real file signature
 * (magic bytes) must all agree, so a renamed executable is rejected.
 */
const MAX_BYTES = 10 * 1024 ** 3;

export const MEDIA_RULES = {
  video: {
    maxBytes: MAX_BYTES,
    folder: 'videos',
    types: {
      'video/mp4': ['.mp4', '.m4v'],
      'video/webm': ['.webm'],
    },
  },
  image: {
    maxBytes: MAX_BYTES,
    folder: 'images',
    types: {
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png'],
      'image/webp': ['.webp'],
      'image/gif': ['.gif'],
    },
  },
};

export const MAX_FILES_PER_UPLOAD = 6;

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const UPLOAD_ROOT = path.resolve(serverRoot, env.UPLOAD_DIR || 'uploads');

/** Returns 'video' | 'image' for an allowed MIME type, otherwise null. */
export function mediaKindOf(mimeType) {
  const mime = String(mimeType || '').toLowerCase();
  for (const [kind, rule] of Object.entries(MEDIA_RULES)) {
    if (Object.hasOwn(rule.types, mime)) return kind;
  }
  return null;
}

/** True when the extension of fileName is one accepted for mimeType. */
export function extensionMatches(mimeType, fileName) {
  const kind = mediaKindOf(mimeType);
  if (!kind) return false;
  const extension = path.extname(String(fileName || '')).toLowerCase();
  return MEDIA_RULES[kind].types[String(mimeType).toLowerCase()].includes(extension);
}

/** Detects the real media type from the first bytes of a file. */
export function sniffMediaType(header) {
  if (!header || header.length < 12) return null;
  const ascii = (start, end) => header.subarray(start, end).toString('latin1');
  if (ascii(4, 8) === 'ftyp') return 'video/mp4';
  if (header[0] === 0x1a && header[1] === 0x45 && header[2] === 0xdf && header[3] === 0xa3) return 'video/webm';
  if (header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff) return 'image/jpeg';
  if (header[0] === 0x89 && ascii(1, 4) === 'PNG') return 'image/png';
  if (ascii(0, 4) === 'GIF8') return 'image/gif';
  if (ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

async function readHeader(filePath) {
  const handle = await open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(16);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

export async function removeUploadedFiles(files = []) {
  await Promise.allSettled(files.map((file) => unlink(file.path)));
}

const storage = multer.diskStorage({
  destination(_req, file, callback) {
    const kind = mediaKindOf(file.mimetype);
    const directory = path.join(UPLOAD_ROOT, MEDIA_RULES[kind].folder);
    fs.mkdir(directory, { recursive: true }, (error) => callback(error, directory));
  },
  filename(_req, file, callback) {
    // Never trust the client file name for the stored path.
    const extension = MEDIA_RULES[mediaKindOf(file.mimetype)].types[file.mimetype.toLowerCase()][0];
    callback(null, `${Date.now()}-${randomUUID()}${extension}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_BYTES + 1, // Busboy signals the limit at equality.
    files: MAX_FILES_PER_UPLOAD,
  },
  fileFilter(_req, file, callback) {
    if (!mediaKindOf(file.mimetype) || !extensionMatches(file.mimetype, file.originalname)) {
      return callback(
        new AppError(
          `Tệp "${file.originalname}" không được hỗ trợ. Chỉ nhận video MP4, WebM hoặc ảnh JPG, PNG, WebP, GIF.`,
          415,
          { code: 'UNSUPPORTED_MEDIA_TYPE' },
        ),
      );
    }
    return callback(null, true);
  },
});

function translateMulterError(error) {
  if (!(error instanceof multer.MulterError)) return error;
  if (error.code === 'LIMIT_FILE_SIZE') {
    return new AppError('Tệp quá lớn. Video tối đa 10 GB, ảnh tối đa 10 GB.', 413, { code: 'FILE_TOO_LARGE' });
  }
  if (error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE') {
    return new AppError(`Mỗi lần chỉ được tải lên tối đa ${MAX_FILES_PER_UPLOAD} tệp trong trường "files".`, 400, {
      code: 'TOO_MANY_FILES',
    });
  }
  return new AppError('Không thể xử lý tệp tải lên.', 400, { code: error.code });
}

/**
 * Parses multipart field "files", then verifies per-type size limits and
 * file signatures. Rejected uploads are deleted from disk.
 */
export function uploadPostMedia(req, res, next) {
  upload.array('files', MAX_FILES_PER_UPLOAD)(req, res, async (error) => {
    const files = req.files || [];
    try {
      if (error) throw translateMulterError(error);
      if (!files.length) {
        throw new AppError('Vui lòng chọn ít nhất một tệp để tải lên.', 400, { code: 'NO_FILE' });
      }
      for (const file of files) {
        const kind = mediaKindOf(file.mimetype);
        if (file.size > MEDIA_RULES[kind].maxBytes) {
          throw new AppError(
            `Tệp "${file.originalname}" quá lớn. Video tối đa 10 GB, ảnh tối đa 10 GB.`,
            413,
            { code: 'FILE_TOO_LARGE' },
          );
        }
        const actualType = sniffMediaType(await readHeader(file.path));
        if (actualType !== file.mimetype.toLowerCase()) {
          throw new AppError(
            `Nội dung tệp "${file.originalname}" không đúng định dạng ${kind === 'video' ? 'MP4/WebM' : 'ảnh'} hợp lệ.`,
            415,
            { code: 'INVALID_FILE_SIGNATURE' },
          );
        }
        file.mediaKind = kind;
      }
      return next();
    } catch (failure) {
      await removeUploadedFiles(files);
      return next(failure);
    }
  });
}
