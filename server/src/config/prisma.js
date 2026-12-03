import { PrismaClient } from '@prisma/client';

/**
 * Singleton PrismaClient instance shared across backend modules.
 */
export const prisma = new PrismaClient();
