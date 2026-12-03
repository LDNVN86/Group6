import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { requireRole, ROLES } from '../../middleware/rbac.middleware.js';
import {
  getMemberDetailHandler,
  listMembersHandler,
  updateMemberStatusHandler,
} from './admin.controller.js';

const adminRouter = Router();

adminRouter.use(requireAuth, requireRole(ROLES.ADMIN));

adminRouter.get('/users', listMembersHandler);
adminRouter.get('/users/:userId', getMemberDetailHandler);
adminRouter.patch('/users/:userId/status', updateMemberStatusHandler);

export default adminRouter;
