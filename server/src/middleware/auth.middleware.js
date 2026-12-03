import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { MOCK_USERS } from '../data/mockStore.js';
import { AppError } from './error.middleware.js';

async function verifyAndLoadUser(token) {
  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET);
  } catch {
    throw new AppError('Invalid or expired token', 401);
  }

  const user = MOCK_USERS.find((u) => u.user_id === decoded.userId);
  if (!user || user.deleted_at) {
    throw new AppError('User account not found', 401);
  }
  if (user.status !== 'ACTIVE') {
    throw new AppError('Account is suspended or inactive', 403);
  }
  if (user.tokenVersion !== decoded.tokenVersion) {
    throw new AppError('Token has been revoked. Please log in again', 401);
  }

  return {
    userId: user.user_id,
    role: user.role,
    tokenVersion: user.tokenVersion,
  };
}

/**
 * Verifies Bearer JWT token, checks mock user status === 'ACTIVE' and tokenVersion,
 * and attaches user payload to req.user.
 */
export async function requireAuth(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return next(new AppError('Authentication required', 401));
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    req.user = await verifyAndLoadUser(token);
    return next();
  } catch (err) {
    return next(err);
  }
}

/**
 * Optionally verifies Bearer JWT if present.
 * Allows unauthenticated Guests to proceed with req.user === undefined.
 */
export async function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.slice('Bearer '.length).trim();
  try {
    req.user = await verifyAndLoadUser(token);
    return next();
  } catch (err) {
    return next(err);
  }
}
