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
        avatar: user.avatar ?? null,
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
        throw new AppError('Email này đã được đăng ký.', 409);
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
            avatar: true,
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
            avatar: true,
            role: true,
            status: true,
            tokenVersion: true,
            deleted_at: true,
            health_profile: { include: { diet_type: true } },
            created_at: true,
        },
    });
    if (!user || user.deleted_at) {
        throw new AppError('Email hoặc mật khẩu không chính xác.', 401);
    }
    if (user.status !== 'ACTIVE') {
        throw new AppError('Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ quản trị viên.', 403);
    }
    const isValid = await bcrypt.compare(input.password, user.password_hash);
    if (!isValid) {
        throw new AppError('Email hoặc mật khẩu không chính xác.', 401);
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
            avatar: true,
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
            avatar: true,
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
function optionalNumber(value, label, { min, max }) {
    if (value === undefined)
        return undefined;
    if (value === null || value === '')
        return null;
    const number = Number(value);
    if (!Number.isFinite(number) || number < min || number > max) {
        throw new AppError(`${label} phải nằm trong khoảng ${min} - ${max}.`, 400);
    }
    return number;
}
function optionalText(value, maxLength) {
    if (value === undefined)
        return undefined;
    if (value === null)
        return null;
    const text = String(value).trim();
    return text ? text.slice(0, maxLength) : null;
}
/**
 * Updates the account name, HealthProfile and declared allergies (UserAllergy, REQ-NFR-03).
 * Empty form fields arrive as null and clear the stored value instead of becoming 0.
 */
export async function updateMe(userId, input = {}) {
    if (input.avatar !== undefined) {
        const avatar = input.avatar;
        if (avatar !== null && (typeof avatar !== 'string' || avatar.length > 400000 ||
            !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(avatar))) {
            throw new AppError('Ảnh đại diện JPEG không hợp lệ.', 400);
        }
        await prisma.user.update({ where: { user_id: userId }, data: { avatar } });
    }
    const hp = input.health_profile ?? input.healthProfile ?? input;
    const fullName = input.full_name ?? input.fullName;
    const rawDietTypeId = hp.diet_type_id !== undefined ? hp.diet_type_id : hp.dietTypeId;
    const dietTypeId = optionalNumber(rawDietTypeId, 'Kiểu ăn chay', { min: 1, max: 32767 });
    const healthGoal = optionalText(hp.health_goal !== undefined ? hp.health_goal : hp.healthGoal, 255);
    const height = optionalNumber(hp.height, 'Chiều cao (cm)', { min: 50, max: 300 });
    const weight = optionalNumber(hp.weight, 'Cân nặng (kg)', { min: 20, max: 500 });
    const gender = optionalText(hp.gender, 20);
    let dob;
    if (hp.dob !== undefined) {
        dob = hp.dob ? new Date(hp.dob) : null;
        if (dob && (Number.isNaN(dob.getTime()) || dob > new Date())) {
            throw new AppError('Ngày sinh không hợp lệ.', 400);
        }
    }
    const allergyInput = input.allergy_ids ?? input.allergyIds;
    let allergyIds;
    if (allergyInput !== undefined) {
        if (!Array.isArray(allergyInput)) {
            throw new AppError('Danh sách dị ứng không hợp lệ.', 400);
        }
        allergyIds = [...new Set(allergyInput.map(Number))];
        if (allergyIds.some((id) => !Number.isInteger(id) || id <= 0)) {
            throw new AppError('Danh sách dị ứng không hợp lệ.', 400);
        }
    }
    if (dietTypeId) {
        const dietType = await prisma.dietType.findUnique({
            where: { diet_type_id: dietTypeId },
            select: { diet_type_id: true },
        });
        if (!dietType)
            throw new AppError('Kiểu ăn chay không tồn tại.', 400);
    }

    if (typeof fullName === 'string' && fullName.trim()) {
        await prisma.user.update({
            where: { user_id: userId },
            data: { full_name: fullName.trim().slice(0, 255) },
        });
    }

    const updateData = {
        ...(dietTypeId !== undefined ? { diet_type_id: dietTypeId } : {}),
        ...(healthGoal !== undefined ? { health_goal: healthGoal } : {}),
        ...(height !== undefined ? { height } : {}),
        ...(weight !== undefined ? { weight } : {}),
        ...(dob !== undefined ? { dob } : {}),
        ...(gender !== undefined ? { gender } : {}),
    };

    if (Object.keys(updateData).length > 0) {
        const previous = await prisma.healthProfile.findUnique({
            where: { user_id: userId },
            select: { weight: true },
        });
        const profile = await prisma.healthProfile.upsert({
            where: { user_id: userId },
            create: { user_id: userId, ...updateData },
            update: updateData,
        });
        // Keep the weight / BMI timeline in sync when the profile weight changes.
        if (weight && weight !== previous?.weight) {
            await prisma.healthHistory.create({
                data: { user_id: userId, weight, bmi: bmiOf(profile.height, weight) },
            });
        }
    }

    if (allergyIds !== undefined) {
        const known = await prisma.ingredient.findMany({
            where: { ingredient_id: { in: allergyIds } },
            select: { ingredient_id: true },
        });
        await prisma.$transaction([
            prisma.userAllergy.deleteMany({ where: { user_id: userId } }),
            prisma.userAllergy.createMany({
                data: known.map(({ ingredient_id }) => ({ user_id: userId, ingredient_id })),
                skipDuplicates: true,
            }),
        ]);
    }

    return getMe(userId);
}
function bmiOf(heightCm, weightKg) {
    if (!heightCm || !weightKg)
        return null;
    const heightM = heightCm / 100;
    return Number((weightKg / (heightM * heightM)).toFixed(1));
}
/** Records today's weight, updates the HealthProfile and returns the new BMI (REQ-USR-04). */
export async function recordWeight(userId, input) {
    const profile = await prisma.healthProfile.upsert({
        where: { user_id: userId },
        create: { user_id: userId, weight: input.weight },
        update: { weight: input.weight },
    });
    const bmi = bmiOf(profile.height, input.weight);
    const record = await prisma.healthHistory.create({
        data: {
            user_id: userId,
            weight: input.weight,
            bmi,
            ...(input.recordedDate ? { recorded_date: new Date(input.recordedDate) } : {}),
        },
    });
    return { record, bmi, profile };
}
export async function getHealthHistory(userId, { limit }) {
    const histories = await prisma.healthHistory.findMany({
        where: { user_id: userId },
        orderBy: [{ recorded_date: 'desc' }, { history_id: 'desc' }],
        take: limit,
    });
    return { histories };
}
/** Changes the password of a signed-in user and rotates the session tokens. */
export async function changePassword(userId, input) {
    const user = await prisma.user.findUnique({
        where: { user_id: userId },
        select: { user_id: true, password_hash: true },
    });
    if (!user)
        throw new AppError('User not found', 404);
    if (!(await bcrypt.compare(input.currentPassword, user.password_hash))) {
        throw new AppError('Mật khẩu hiện tại không chính xác.', 400, { code: 'CURRENT_PASSWORD_INVALID' });
    }
    if (input.currentPassword === input.newPassword) {
        throw new AppError('Mật khẩu mới phải khác mật khẩu hiện tại.', 400);
    }
    // Bumping tokenVersion signs out every other device; this one gets fresh tokens.
    const updated = await prisma.user.update({
        where: { user_id: userId },
        data: {
            password_hash: await bcrypt.hash(input.newPassword, 10),
            tokenVersion: { increment: 1 },
        },
        select: { user_id: true, role: true, tokenVersion: true },
    });
    const tokens = signTokens({
        userId: updated.user_id,
        role: updated.role,
        tokenVersion: updated.tokenVersion,
    });
    return { token: tokens.accessToken, accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
}
const OTP_TTL_SECONDS = 10 * 60;
const OTP_RESEND_SECONDS = 60;
const OTP_MAX_ATTEMPTS = 5;
const FORGOT_PASSWORD_MESSAGE = 'Nếu email đã đăng ký, mã OTP đặt lại mật khẩu đã được gửi.';
/**
 * Step 1 of password recovery: issue a 6-digit OTP (stored hashed).
 * The answer is the same whether or not the email exists, to avoid user enumeration.
 * No mail service is configured yet, so outside production the OTP is logged
 * and returned as `devOtp` for local testing / demo.
 */
export async function forgotPassword(input) {
    const normalizedEmail = input.email.toLowerCase();
    const response = {
        message: FORGOT_PASSWORD_MESSAGE,
        expiresInSeconds: OTP_TTL_SECONDS,
        resendAfterSeconds: OTP_RESEND_SECONDS,
    };
    const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { user_id: true, tokenVersion: true, status: true, deleted_at: true, passwordResetOtp: true },
    });
    if (!user || user.deleted_at || user.status !== 'ACTIVE') {
        return response;
    }
    const now = Date.now();
    const last = user.passwordResetOtp;
    if (last && !last.consumedAt && now - last.lastSentAt.getTime() < OTP_RESEND_SECONDS * 1000) {
        // Too soon to resend: keep the previous OTP valid and answer generically.
        return response;
    }
    const otp = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    const otpData = {
        otpHash: hashToken(`${user.user_id}:${otp}`),
        tokenVersion: user.tokenVersion,
        attempts: 0,
        expiresAt: new Date(now + OTP_TTL_SECONDS * 1000),
        lastSentAt: new Date(now),
        consumedAt: null,
    };
    await prisma.passwordResetOtp.upsert({
        where: { userId: user.user_id },
        create: { userId: user.user_id, ...otpData },
        update: otpData,
    });
    if (env.NODE_ENV !== 'production') {
        console.log(`[Auth] Password reset OTP for ${normalizedEmail}: ${otp}`);
        return { ...response, message: `${FORGOT_PASSWORD_MESSAGE} (Môi trường thử nghiệm: mã OTP là ${otp})`, devOtp: otp };
    }
    return response;
}
/** Step 2 of password recovery: exchange a valid OTP for a one-time reset token. */
export async function verifyPasswordResetOtp(input) {
    const invalid = () => new AppError('Mã OTP không đúng hoặc đã hết hạn.', 400, { code: 'PASSWORD_RESET_OTP_INVALID' });
    const user = await prisma.user.findUnique({
        where: { email: input.email.toLowerCase() },
        select: { user_id: true, tokenVersion: true, status: true, deleted_at: true, passwordResetOtp: true },
    });
    const record = user?.passwordResetOtp;
    if (!user || user.deleted_at || user.status !== 'ACTIVE' || !record || record.consumedAt ||
        record.expiresAt < new Date() || record.tokenVersion !== user.tokenVersion) {
        throw invalid();
    }
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
        throw new AppError('Bạn đã nhập sai quá nhiều lần. Vui lòng yêu cầu mã OTP mới.', 429, { code: 'PASSWORD_RESET_OTP_LOCKED' });
    }
    if (record.otpHash !== hashToken(`${user.user_id}:${input.otp}`)) {
        await prisma.passwordResetOtp.update({
            where: { id: record.id },
            data: { attempts: { increment: 1 } },
        });
        throw invalid();
    }
    const rawToken = crypto.randomBytes(32).toString('hex');
    await prisma.$transaction([
        prisma.passwordResetOtp.update({ where: { id: record.id }, data: { consumedAt: new Date() } }),
        prisma.passwordResetToken.create({
            data: {
                userId: user.user_id,
                tokenHash: hashToken(rawToken),
                tokenVersion: user.tokenVersion,
                expiresAt: new Date(Date.now() + RESET_TOKEN_TTL_MS),
            },
        }),
    ]);
    return { token: rawToken, expiresInSeconds: RESET_TOKEN_TTL_MS / 1000 };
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
        throw new AppError('Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn.', 400, { code: 'PASSWORD_RESET_TOKEN_INVALID' });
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
