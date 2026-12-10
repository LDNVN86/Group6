import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { AppError } from '../../middleware/error.middleware.js';
import { readCookie } from '../../utils/cookies.js';
import { sendSuccess } from '../../utils/response.js';
import * as authService from './auth.service.js';
import { changePasswordSchema, forgotPasswordSchema, healthHistoryQuerySchema, loginSchema, recordWeightSchema, refreshTokenSchema, registerSchema, resetPasswordSchema, verifyPasswordResetOtpSchema, } from './auth.validation.js';

const REFRESH_COOKIE = 'refreshToken';
const REFRESH_COOKIE_OPTIONS = {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/api',
    maxAge: 7 * 24 * 60 * 60 * 1000,
};

function setRefreshCookie(res, token) {
    if (token)
        res.cookie(REFRESH_COOKIE, token, REFRESH_COOKIE_OPTIONS);
}

/** The refresh token is delivered only as an httpOnly cookie, never in the JSON body. */
function withoutRefreshToken(result) {
    const { refreshToken, ...payload } = result;
    return { payload, refreshToken };
}

function clearRefreshCookie(res) {
    res.clearCookie(REFRESH_COOKIE, {
        httpOnly: true,
        sameSite: 'lax',
        secure: env.NODE_ENV === 'production',
        path: '/api',
    });
}

/**
 * The browser clears its session before calling logout, so no Authorization
 * header is available. Fall back to the refresh cookie to revoke the session.
 */
function refreshCookieUserId(req) {
    const token = readCookie(req, REFRESH_COOKIE);
    if (!token)
        return null;
    try {
        return jwt.verify(token, env.JWT_REFRESH_SECRET).userId;
    }
    catch {
        return null;
    }
}

export async function registerHandler(req, res, next) {
    try {
        const input = registerSchema.parse(req.body);
        const result = await authService.register(input);
        const { payload, refreshToken } = withoutRefreshToken(result);
        setRefreshCookie(res, refreshToken);
        return sendSuccess(res, payload, 'User registered successfully', 201);
    }
    catch (err) {
        return next(err);
    }
}
export async function loginHandler(req, res, next) {
    try {
        const input = loginSchema.parse(req.body);
        const result = await authService.login(input);
        const { payload, refreshToken } = withoutRefreshToken(result);
        setRefreshCookie(res, refreshToken);
        return sendSuccess(res, payload, 'Logged in successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function refreshHandler(req, res, next) {
    try {
        // The client keeps the refresh token in an httpOnly cookie and posts no body.
        const refreshToken = req.body?.refreshToken || readCookie(req, REFRESH_COOKIE);
        const input = refreshTokenSchema.parse({ refreshToken });
        const result = await authService.refresh(input);
        const { payload, refreshToken: rotated } = withoutRefreshToken(result);
        setRefreshCookie(res, rotated);
        return sendSuccess(res, payload, 'Token refreshed successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function logoutHandler(req, res, next) {
    try {
        clearRefreshCookie(res);
        const userId = req.user?.userId ?? refreshCookieUserId(req);
        if (!userId)
            return sendSuccess(res, { loggedOut: true }, 'Logged out successfully');
        const result = await authService.logout(userId);
        return sendSuccess(res, result, 'Logged out successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function meHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const result = await authService.getMe(req.user.userId);
        return sendSuccess(res, result, 'Fetched current user successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function updateMeHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const result = await authService.updateMe(req.user.userId, req.body);
        return sendSuccess(res, result, 'Updated current user successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function forgotPasswordHandler(req, res, next) {
    try {
        const input = forgotPasswordSchema.parse(req.body);
        const result = await authService.forgotPassword(input);
        return sendSuccess(res, result, result.message);
    }
    catch (err) {
        return next(err);
    }
}
export async function resetPasswordHandler(req, res, next) {
    try {
        const input = resetPasswordSchema.parse(req.body);
        const result = await authService.resetPassword(input);
        return sendSuccess(res, result, 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.');
    }
    catch (err) {
        return next(err);
    }
}
export async function verifyPasswordResetOtpHandler(req, res, next) {
    try {
        const input = verifyPasswordResetOtpSchema.parse(req.body);
        const result = await authService.verifyPasswordResetOtp(input);
        return sendSuccess(res, result, 'Xác minh OTP thành công. Vui lòng đặt mật khẩu mới.');
    }
    catch (err) {
        return next(err);
    }
}
export async function changePasswordHandler(req, res, next) {
    try {
        const input = changePasswordSchema.parse(req.body);
        const result = await authService.changePassword(req.user.userId, input);
        const { payload, refreshToken } = withoutRefreshToken(result);
        setRefreshCookie(res, refreshToken);
        return sendSuccess(res, payload, 'Đổi mật khẩu thành công!');
    }
    catch (err) {
        return next(err);
    }
}
export async function recordWeightHandler(req, res, next) {
    try {
        const input = recordWeightSchema.parse(req.body);
        const result = await authService.recordWeight(req.user.userId, input);
        return sendSuccess(res, result, 'Recorded weight successfully', 201);
    }
    catch (err) {
        return next(err);
    }
}
export async function healthHistoryHandler(req, res, next) {
    try {
        const query = healthHistoryQuerySchema.parse(req.query);
        const result = await authService.getHealthHistory(req.user.userId, query);
        return sendSuccess(res, result, 'Fetched health history successfully');
    }
    catch (err) {
        return next(err);
    }
}
