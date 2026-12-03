import { AppError } from '../../middleware/error.middleware.js';
import { sendSuccess } from '../../utils/response.js';
import * as authService from './auth.service.js';
import { forgotPasswordSchema, loginSchema, refreshTokenSchema, registerSchema, resetPasswordSchema, } from './auth.validation.js';
export async function registerHandler(req, res, next) {
    try {
        const input = registerSchema.parse(req.body);
        const result = await authService.register(input);
        return sendSuccess(res, result, 'User registered successfully', 201);
    }
    catch (err) {
        return next(err);
    }
}
export async function loginHandler(req, res, next) {
    try {
        const input = loginSchema.parse(req.body);
        const result = await authService.login(input);
        return sendSuccess(res, result, 'Logged in successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function refreshHandler(req, res, next) {
    try {
        const input = refreshTokenSchema.parse(req.body);
        const result = await authService.refresh(input);
        return sendSuccess(res, result, 'Token refreshed successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function logoutHandler(req, res, next) {
    try {
        if (!req.user)
            throw new AppError('Authentication required', 401);
        const result = await authService.logout(req.user.userId);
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
        return sendSuccess(res, result, 'Password reset successfully');
    }
    catch (err) {
        return next(err);
    }
}
