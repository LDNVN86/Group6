import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(5000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().optional().default(''),
  JWT_SECRET: z.string().min(1).default('dev-access-secret-change-me'),
  JWT_REFRESH_SECRET: z.string().min(1).default('dev-refresh-secret-change-me'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.5-flash-lite'),
  ADMIN_MOCK_MODE: z.string().optional().default(''),
  // Media uploads (REQ-NFR-04): storage folder (relative to server/) and public URL prefix
  UPLOAD_DIR: z.string().optional().default('uploads'),
  PUBLIC_BASE_URL: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;

if (!env.DATABASE_URL) {
  console.warn(
    '[WARN] DATABASE_URL is not set in server/.env. Prototype mock endpoints still work, but Prisma DB queries will fail until Supabase is connected.',
  );
}
