import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
import { ROLES } from '../../middleware/rbac.middleware.js';
const ACCESS_TOKEN_EXPIRES_IN = '1h';
const REFRESH_TOKEN_EXPIRES_IN = '7d';
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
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
/**
 * Shape consumed by the web client. It keeps the snake_case contract the client
 * was written against (user_id, full_name, health_profile) and also exposes the
 * camelCase aliases already used by the admin/member views.
 */
function formatUser(user) {
    return {
        user_id: user.user_id,
        email: user.email,
        full_name: user.full_name,
        role: user.role,
        roleName: user.role === ROLES.ADMIN ? 'ADMIN' : 'MEMBER',
        status: user.status,
        created_at: user.created_at,
        health_profile: user.health_profile ?? null,
        // camelCase aliases (admin dashboard, member page)
        userId: user.user_id,
        fullName: user.full_name,
        createdAt: user.created_at,
        healthProfile: user.health_profile ?? null,
    };
}
/** Auth payload expected by the client: `data.token` plus the user profile. */
function authResult(user, tokens) {
    return {
        user: formatUser(user),
        token: tokens.accessToken,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        userId: user.user_id,
    };
}
export async function register(input) {
    const normalizedEmail = input.email.toLowerCase();
    const existing = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { user_id: true },
    });
    if (existing) {
        throw new AppError('Email is already registered', 409);
    }
    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await prisma.user.create({
        data: {
            email: normalizedEmail,
            password_hash: passwordHash,
            full_name: input.fullName,
            role: ROLES.MEMBER,
            status: 'ACTIVE',
        },
        select: {
            user_id: true,
            email: true,
            full_name: true,
            role: true,
            status: true,
            tokenVersion: true,
            health_profile: { include: { diet_type: true } },
            created_at: true,
        },
    });
    const tokens = signTokens({
        userId: user.user_id,
        role: user.role,
        tokenVersion: user.tokenVersion,
    });
    return authResult(user, tokens);
}
export async function login(input) {
    const normalizedEmail = input.email.toLowerCase();
    const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: {
            user_id: true,
            email: true,
            password_hash: true,
            full_name: true,
            role: true,
            status: true,
            tokenVersion: true,
            deleted_at: true,
            health_profile: { include: { diet_type: true } },
            created_at: true,
        },
    });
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
    return authResult(user, tokens);
}
export async function refresh(input) {
    let decoded;
    try {
        decoded = jwt.verify(input.refreshToken, env.JWT_REFRESH_SECRET);
    }
    catch {
        throw new AppError('Invalid or expired refresh token', 401);
    }
    const user = await prisma.user.findUnique({
        where: { user_id: decoded.userId },
        select: {
            user_id: true,
            email: true,
            full_name: true,
            role: true,
            status: true,
            tokenVersion: true,
            deleted_at: true,
            health_profile: { include: { diet_type: true } },
            created_at: true,
        },
    });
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
    return authResult(user, tokens);
}
export async function logout(userId) {
    await prisma.user.update({
        where: { user_id: userId },
        data: { tokenVersion: { increment: 1 } },
    });
    return { loggedOut: true };
}
export async function getMe(userId) {
    const user = await prisma.user.findUnique({
        where: { user_id: userId },
        select: {
            user_id: true,
            email: true,
            full_name: true,
            role: true,
            status: true,
            created_at: true,
            health_profile: {
                include: { diet_type: true },
            },
            preferences: true,
            allergies: true,
        },
    });
    if (!user) {
        throw new AppError('User not found', 404);
    }
    return {
        user: {
            ...formatUser(user),
            preferences: user.preferences,
            allergies: user.allergies,
        },
    };
}
export async function updateMe(userId, input = {}) {
    const hp = input.health_profile ?? input.healthProfile ?? input;
    const fullName = input.full_name ?? input.fullName;
    const dietTypeId = hp.diet_type_id !== undefined ? hp.diet_type_id : hp.dietTypeId;
    const healthGoal = hp.health_goal !== undefined ? hp.health_goal : hp.healthGoal;
    const height = hp.height !== undefined ? Number(hp.height) : undefined;
    const weight = hp.weight !== undefined ? Number(hp.weight) : undefined;
    const dob = hp.dob !== undefined ? (hp.dob ? new Date(hp.dob) : null) : undefined;
    const gender = hp.gender;

    if (typeof fullName === 'string' && fullName.trim()) {
        await prisma.user.update({
            where: { user_id: userId },
            data: { full_name: fullName.trim() },
        });
    }

    const hasProfileFields = [dietTypeId, healthGoal, height, weight, dob, gender].some(
        (v) => v !== undefined,
    );

    if (hasProfileFields) {
        const updateData = {
            ...(dietTypeId !== undefined ? { diet_type_id: dietTypeId === null ? null : Number(dietTypeId) } : {}),
            ...(healthGoal !== undefined ? { health_goal: healthGoal } : {}),
            ...(height !== undefined && !Number.isNaN(height) ? { height } : {}),
            ...(weight !== undefined && !Number.isNaN(weight) ? { weight } : {}),
            ...(dob !== undefined ? { dob } : {}),
            ...(gender !== undefined ? { gender } : {}),
        };
        await prisma.healthProfile.upsert({
            where: { user_id: userId },
            create: {
                user_id: userId,
                ...updateData,
            },
            update: updateData,
        });
    }

    return getMe(userId);
}
export async function forgotPassword(input) {
    const normalizedEmail = input.email.toLowerCase();
    const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { user_id: true, tokenVersion: true, status: true, deleted_at: true },
    });
    // Always return a generic message to avoid user enumeration
    if (!user || user.deleted_at || user.status !== 'ACTIVE') {
        return {
            message: 'If the email exists, a password reset token has been generated.',
        };
    }
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await prisma.passwordResetToken.create({
        data: {
            userId: user.user_id,
            tokenHash,
            tokenVersion: user.tokenVersion,
            expiresAt,
        },
    });
    return {
        message: 'If the email exists, a password reset token has been generated.',
        // Returned in non-production for local testing/demo without SMTP
        ...(env.NODE_ENV !== 'production' ? { resetToken: rawToken, expiresAt } : {}),
    };
}
export async function resetPassword(input) {
    const tokenHash = hashToken(input.token);
    const record = await prisma.passwordResetToken.findUnique({
        where: { tokenHash },
        include: {
            user: {
                select: { user_id: true, tokenVersion: true, status: true, deleted_at: true },
            },
        },
    });
    if (!record ||
        record.consumedAt ||
        record.expiresAt < new Date() ||
        record.user.deleted_at ||
        record.user.status !== 'ACTIVE' ||
        record.tokenVersion !== record.user.tokenVersion) {
        throw new AppError('Invalid or expired password reset token', 400);
    }
    const newHash = await bcrypt.hash(input.newPassword, 10);
    await prisma.$transaction([
        prisma.user.update({
            where: { user_id: record.userId },
            data: {
                password_hash: newHash,
                tokenVersion: { increment: 1 },
            },
        }),
        prisma.passwordResetToken.update({
            where: { id: record.id },
            data: { consumedAt: new Date() },
        }),
    ]);
    return { reset: true };
}
