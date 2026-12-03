import { AppError } from './error.middleware.js';

/**
 * Role constants matching User.role in schema.prisma:
 * 1 = Administrator, 2 = Authorized User (Member)
 */
export const ROLES = {
  ADMIN: 1,
  MEMBER: 2,
};

/**
 * Restricts route access to users having one of the allowed role IDs.
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError('Forbidden: insufficient permissions', 403));
    }
    return next();
  };
}
