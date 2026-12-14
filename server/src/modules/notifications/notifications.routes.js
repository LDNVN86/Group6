import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { AppError } from '../../middleware/error.middleware.js';
import { sendSuccess } from '../../utils/response.js';

const listQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});
const idParamSchema = z.object({ id: z.coerce.number().int().positive() });

/** In-app notifications of the signed-in member (new comments, moderation results...). */
const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const { page, limit } = listQuerySchema.parse(req.query);
    const where = { user_id: req.user.userId };
    const [notifications, total, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { notification_id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.notification.count({ where }),
      prisma.notification.count({ where: { ...where, is_read: false } }),
    ]);
    return sendSuccess(res, { notifications, unreadCount, page, limit, total }, 'Fetched notifications successfully');
  } catch (err) {
    return next(err);
  }
});

// Static path must stay above /:id
notificationsRouter.patch('/read-all', async (req, res, next) => {
  try {
    const result = await prisma.notification.updateMany({
      where: { user_id: req.user.userId, is_read: false },
      data: { is_read: true },
    });
    return sendSuccess(res, { updated: result.count }, 'Marked all notifications as read');
  } catch (err) {
    return next(err);
  }
});

notificationsRouter.patch('/:id/read', async (req, res, next) => {
  try {
    const { id } = idParamSchema.parse(req.params);
    const result = await prisma.notification.updateMany({
      where: { notification_id: id, user_id: req.user.userId },
      data: { is_read: true },
    });
    if (!result.count) throw new AppError('Notification not found', 404);
    return sendSuccess(res, { notification_id: id, is_read: true }, 'Marked notification as read');
  } catch (err) {
    return next(err);
  }
});

notificationsRouter.delete('/:id', async (req, res, next) => {
  try {
    const { id } = idParamSchema.parse(req.params);
    const result = await prisma.notification.deleteMany({
      where: { notification_id: id, user_id: req.user.userId },
    });
    if (!result.count) throw new AppError('Notification not found', 404);
    return sendSuccess(res, { deletedId: id }, 'Deleted notification successfully');
  } catch (err) {
    return next(err);
  }
});

export default notificationsRouter;
