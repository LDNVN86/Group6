import { sendSuccess } from '../../utils/response.js';
import * as adminService from './admin.service.js';
import {
  listUsersQuerySchema,
  updateUserStatusSchema,
  userIdParamSchema,
} from './admin.validation.js';

export async function listMembersHandler(req, res, next) {
  try {
    const query = listUsersQuerySchema.parse(req.query);
    const result = await adminService.listMembers(query);
    return sendSuccess(res, result, 'Fetched members successfully');
  } catch (err) {
    return next(err);
  }
}

export async function getMemberDetailHandler(req, res, next) {
  try {
    const { userId } = userIdParamSchema.parse(req.params);
    const member = await adminService.getMemberDetail(userId);
    return sendSuccess(res, member, 'Fetched member details successfully');
  } catch (err) {
    return next(err);
  }
}

export async function updateMemberStatusHandler(req, res, next) {
  try {
    const { userId } = userIdParamSchema.parse(req.params);
    const { status } = updateUserStatusSchema.parse(req.body ?? {});
    const updated = await adminService.updateMemberStatus(userId, status);
    return sendSuccess(res, updated, `Member status updated to ${updated.status}`);
  } catch (err) {
    return next(err);
  }
}
