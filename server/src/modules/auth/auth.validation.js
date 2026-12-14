import { z } from 'zod';

export const registerSchema = z
  .object({
    email: z.string().trim().email('Invalid email address').max(255),
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
    fullName: z.string().trim().min(2).max(255).optional(),
    full_name: z.string().trim().min(2).max(255).optional(),
  })
  .refine((data) => Boolean(data.fullName || data.full_name), {
    message: 'Full name (full_name or fullName) is required',
    path: ['full_name'],
  })
  .transform((data) => ({
    email: data.email,
    password: data.password,
    fullName: data.full_name ?? data.fullName,
  }));

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
});

export const verifyPasswordResetOtpSchema = z.object({
  email: z.string().trim().email('Invalid email address'),
  otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128).optional(),
    oldPassword: z.string().min(1).max(128).optional(),
    newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
  })
  .refine((data) => Boolean(data.currentPassword || data.oldPassword), {
    message: 'Current password is required',
    path: ['currentPassword'],
  })
  .transform((data) => ({
    currentPassword: data.currentPassword ?? data.oldPassword,
    newPassword: data.newPassword,
  }));

export const recordWeightSchema = z.object({
  weight: z.coerce.number().min(20, 'Weight must be 20 - 350 kg').max(350, 'Weight must be 20 - 350 kg'),
  recordedDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).optional(),
});

export const healthHistoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
});
