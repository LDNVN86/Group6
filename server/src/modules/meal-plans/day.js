import { AppError } from '../../middleware/error.middleware.js';

export function todayVN(now = new Date()) {
  return new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10);
}

export function requireToday(date) {
  if (date !== todayVN()) throw new AppError('Chỉ được thay đổi nhật ký hôm nay.', 409);
}

export function requireFuture(date) {
  if (!(new Date(date) > new Date(todayVN()))) throw new AppError('Chỉ có thể thay đổi kế hoạch từ ngày mai.', 409);
}

// Serialize snapshots and edits to one member's menu across API instances.
export async function lockMenu(tx, userId) {
  await tx.$queryRaw`SELECT user_id FROM users WHERE user_id = ${userId} FOR UPDATE`;
}
