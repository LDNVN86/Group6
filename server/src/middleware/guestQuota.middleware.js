import { prisma } from '../config/prisma.js';
import { sendError } from '../utils/response.js';
export const GUEST_DAILY_CHAT_LIMIT = 3;
/**
 * Returns today's date (00:00:00Z representing YYYY-MM-DD in Vietnam +07:00) for GuestQuota.quotaDate.
 */
export function getVietnamQuotaDate() {
    const now = new Date();
    const vnTime = new Date(now.getTime() + 7 * 60 * 60 * 1000);
    const yyyy = vnTime.getUTCFullYear();
    const mm = String(vnTime.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(vnTime.getUTCDate()).padStart(2, '0');
    return new Date(`${yyyy}-${mm}-${dd}T00:00:00.000Z`);
}
/** When today's guest quota resets: the next midnight in Vietnam (+07:00). */
export function nextQuotaReset() {
    return new Date(getVietnamQuotaDate().getTime() + (24 - 7) * 60 * 60 * 1000).toISOString();
}
export function resolveGuestId(req) {
    const headerId = req.headers['x-guest-id'];
    if (typeof headerId === 'string' && headerId.trim().length > 0) {
        return headerId.trim().slice(0, 100);
    }
    const forwarded = req.headers['x-forwarded-for'];
    const ip = typeof forwarded === 'string'
        ? forwarded.split(',')[0].trim()
        : req.ip || req.socket.remoteAddress || 'unknown';
    return `ip:${ip}`.slice(0, 100);
}
/**
 * Enforces server-side daily trial quota for unauthenticated Guests (REQ-GST-02, REQ-NFR-02).
 * Authenticated members bypass this limit.
 */
export async function checkGuestQuota(req, res, next) {
    if (req.user) {
        return next();
    }
    try {
        const guestId = resolveGuestId(req);
        const quotaDate = getVietnamQuotaDate();
        const existing = await prisma.guestQuota.findUnique({
            where: {
                guestId_quotaDate: { guestId, quotaDate },
            },
        });
        if (existing && existing.usedCount >= GUEST_DAILY_CHAT_LIMIT) {
            return sendError(res, 'Guest trial limit reached. Please register to continue chatting with the AI Nutrition Chatbot.', 429, {
                code: 'GUEST_QUOTA_EXCEEDED',
                registerRequired: true,
                limit: GUEST_DAILY_CHAT_LIMIT,
                used: existing.usedCount,
                remaining: 0,
                resetAt: nextQuotaReset(),
            });
        }
        const updated = await prisma.guestQuota.upsert({
            where: {
                guestId_quotaDate: { guestId, quotaDate },
            },
            create: {
                guestId,
                quotaDate,
                usedCount: 1,
                updatedAt: new Date(),
            },
            update: {
                usedCount: { increment: 1 },
                updatedAt: new Date(),
            },
        });
        res.locals.guestQuota = {
            guestId,
            limit: GUEST_DAILY_CHAT_LIMIT,
            used: updated.usedCount,
            remaining: Math.max(0, GUEST_DAILY_CHAT_LIMIT - updated.usedCount),
        };
        return next();
    }
    catch (err) {
        return next(err);
    }
}
