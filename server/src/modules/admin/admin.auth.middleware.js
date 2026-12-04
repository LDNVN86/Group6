import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { AppError } from '../../middleware/error.middleware.js';
import { requireRole, ROLES } from '../../middleware/rbac.middleware.js';

export function isAdminMockMode() {
  return env.ADMIN_MOCK_MODE === 'true' || !env.DATABASE_URL;
}

/**
 * Admin RBAC guard supporting both real DB JWT auth and local Mock API testing.
 *
 * In Mock Mode (when DATABASE_URL is empty or ADMIN_MOCK_MODE=true):
 * - Header `x-mock-role`:
 *     - '1' | 'admin'  -> allowed as mock Admin (role 1)
 *     - '2' | 'member' -> 403 Forbidden (for testing RBAC)
 *     - '0' | 'guest'  -> 401 Unauthorized (for testing unauthenticated access)
 * - Header `Authorization: Bearer <token>`:
 *     - 'mock-admin-token'  -> allowed as mock Admin (role 1)
 *     - 'mock-member-token' -> 403 Forbidden
 *     - valid JWT           -> verifies role === 1
 * - No auth headers in mock mode -> defaults to Mock Admin (userId: 1, role: 1)
 *   for fast Postman/UI testing.
 */
export function requireAdminAccess(req, res, next) {
  if (!isAdminMockMode()) {
    return requireAuth(req, res, (authErr) => {
      if (authErr) return next(authErr);
      return requireRole(ROLES.ADMIN)(req, res, next);
    });
  }

  const mockRoleHeader = req.headers['x-mock-role'];
  if (mockRoleHeader !== undefined) {
    const normalized = String(mockRoleHeader).trim().toLowerCase();
    if (normalized === '0' || normalized === 'guest' || normalized === 'none') {
      return next(new AppError('Authentication required', 401));
    }
    if (normalized === '1' || normalized === 'admin') {
      const mockUserId = Number(req.headers['x-mock-user-id'] ?? 1) || 1;
      req.user = {
        userId: mockUserId,
        role: ROLES.ADMIN,
        fullName: 'Group6 Admin',
        isMock: true,
      };
      return next();
    }
    return next(new AppError('Forbidden: insufficient permissions (Admin role required)', 403));
  }

  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token === 'mock-admin-token') {
      req.user = { userId: 1, role: ROLES.ADMIN, fullName: 'Group6 Admin', isMock: true };
      return next();
    }
    if (token === 'mock-member-token') {
      return next(new AppError('Forbidden: insufficient permissions (Admin role required)', 403));
    }
    try {
      const decoded = jwt.verify(token, env.JWT_SECRET);
      if (decoded.role !== ROLES.ADMIN) {
        return next(new AppError('Forbidden: insufficient permissions (Admin role required)', 403));
      }
      req.user = {
        userId: decoded.userId ?? 1,
        role: decoded.role,
        tokenVersion: decoded.tokenVersion ?? 0,
        isMock: true,
      };
      return next();
    } catch {
      return next(new AppError('Invalid or expired token', 401));
    }
  }

  req.user = {
    userId: 1,
    role: ROLES.ADMIN,
    fullName: 'Group6 Admin',
    isMock: true,
  };
  return next();
}
