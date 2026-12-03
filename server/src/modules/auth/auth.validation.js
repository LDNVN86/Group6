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

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
});
