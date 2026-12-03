import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { MOCK_POSTS, MOCK_USERS, hydratePost, nextUserId } from '../../data/mockStore.js';
import { AppError } from '../../middleware/error.middleware.js';
import { ROLES } from '../../middleware/rbac.middleware.js';

const ACCESS_TOKEN_EXPIRES_IN = '1h';
const REFRESH_TOKEN_EXPIRES_IN = '7d';
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

const MOCK_RESET_TOKENS = [];

function signTokens(payload) {
  const accessToken = jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRES_IN,
  });
  const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: REFRESH_TOKEN_EXPIRES_IN,
  });
  return { accessToken, refreshToken };
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function formatUser(user) {
  return {
    userId: user.user_id,
    email: user.email,
    fullName: user.full_name,
    role: user.role,
    roleName: user.role === ROLES.ADMIN ? 'ADMIN' : 'MEMBER',
    status: user.status,
    createdAt: user.created_at,
  };
}

export async function register(input) {
  const normalizedEmail = input.email.toLowerCase();
  const existing = MOCK_USERS.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (existing) {
    throw new AppError('Email is already registered', 409);
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  const user = {
    user_id: nextUserId(),
    email: normalizedEmail,
    password_hash: passwordHash,
    tokenVersion: 0,
    full_name: input.fullName,
    role: ROLES.MEMBER,
    status: 'ACTIVE',
    deleted_at: null,
    created_at: new Date().toISOString(),
  };
  MOCK_USERS.push(user);

  const tokens = signTokens({
    userId: user.user_id,
    role: user.role,
    tokenVersion: user.tokenVersion,
  });

  return {
    user: formatUser(user),
    ...tokens,
  };
}

export async function login(input) {
  const normalizedEmail = input.email.toLowerCase();
  const user = MOCK_USERS.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user || user.deleted_at) {
    throw new AppError('Invalid email or password', 401);
  }
  if (user.status !== 'ACTIVE') {
    throw new AppError('Your account has been suspended. Please contact support.', 403);
  }

  const isValid = await bcrypt.compare(input.password, user.password_hash);
  if (!isValid) {
    throw new AppError('Invalid email or password', 401);
  }

  const tokens = signTokens({
    userId: user.user_id,
    role: user.role,
    tokenVersion: user.tokenVersion,
  });

  return {
    user: formatUser(user),
    ...tokens,
  };
}

export async function refresh(input) {
  let decoded;
  try {
    decoded = jwt.verify(input.refreshToken, env.JWT_REFRESH_SECRET);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const user = MOCK_USERS.find((u) => u.user_id === decoded.userId);
  if (!user || user.deleted_at || user.status !== 'ACTIVE') {
    throw new AppError('Account is inactive or not found', 403);
  }
  if (user.tokenVersion !== decoded.tokenVersion) {
    throw new AppError('Refresh token has been revoked', 401);
  }

  const tokens = signTokens({
    userId: user.user_id,
    role: user.role,
    tokenVersion: user.tokenVersion,
  });

  return {
    user: formatUser(user),
    ...tokens,
  };
}

export async function logout(userId) {
  const user = MOCK_USERS.find((u) => u.user_id === userId);
  if (user) {
    user.tokenVersion += 1;
  }
  return { loggedOut: true };
}

export async function getMe(userId) {
  const user = MOCK_USERS.find((u) => u.user_id === userId && !u.deleted_at);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const posts = MOCK_POSTS
    .filter((p) => p.author_id === userId && !p.deleted_at)
    .map(hydratePost);

  return {
    ...formatUser(user),
    posts,
    blogs: posts.filter((p) => p.post_type === 'BLOG').map((p) => ({ ...p.blog, post: p })),
    videos: posts.filter((p) => p.post_type === 'VIDEO').map((p) => ({ ...p.video, post: p })),
  };
}

export async function forgotPassword(input) {
  const normalizedEmail = input.email.toLowerCase();
  const user = MOCK_USERS.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (!user || user.deleted_at || user.status !== 'ACTIVE') {
    return {
      message: 'If the email exists, a password reset token has been generated.',
    };
  }

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

  MOCK_RESET_TOKENS.push({
    id: crypto.randomUUID(),
    userId: user.user_id,
    tokenHash,
    tokenVersion: user.tokenVersion,
    expiresAt,
    consumedAt: null,
  });

  return {
    message: 'If the email exists, a password reset token has been generated.',
    ...(env.NODE_ENV !== 'production' ? { resetToken: rawToken, expiresAt } : {}),
  };
}

export async function resetPassword(input) {
  const tokenHash = hashToken(input.token);
  const record = MOCK_RESET_TOKENS.find((t) => t.tokenHash === tokenHash);
  const user = record ? MOCK_USERS.find((u) => u.user_id === record.userId) : null;

  if (
    !record ||
    !user ||
    record.consumedAt ||
    record.expiresAt < new Date() ||
    user.deleted_at ||
    user.status !== 'ACTIVE' ||
    record.tokenVersion !== user.tokenVersion
  ) {
    throw new AppError('Invalid or expired password reset token', 400);
  }

  user.password_hash = await bcrypt.hash(input.newPassword, 10);
  user.tokenVersion += 1;
  record.consumedAt = new Date();

  return { reset: true };
}
