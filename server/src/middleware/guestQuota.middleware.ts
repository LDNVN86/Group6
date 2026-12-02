import type { NextFunction, Request, Response } from 'express';

/**
 * Starter middleware for Guest AI trial quota (REQ-GST-02).
 * BE Cluster 3 will connect this to GuestQuota in Prisma using X-Guest-Id / IP.
 */
export function checkGuestQuota(req: Request, res: Response, next: NextFunction) {
  const guestId = req.headers['x-guest-id'];
  if (!req.user && typeof guestId === 'string') {
    // Placeholder: enforce 3-query daily trial limit for unauthenticated guests.
    res.locals.guestId = guestId;
  }
  next();
}
