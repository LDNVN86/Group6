import { z } from 'zod';
export const idParamSchema = z.object({
    id: z.coerce.number().int().positive('Invalid ID'),
});
export const createCategorySchema = z.object({
    name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(100),
});
export const updateCategorySchema = z.object({
    name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(100),
});
export const createDietTypeSchema = z.object({
    name: z.string().trim().min(2, 'Diet type name must be at least 2 characters').max(100),
    description: z.string().trim().max(500).optional(),
});
export const updateDietTypeSchema = z.object({
    name: z.string().trim().min(2).max(100).optional(),
    description: z.string().trim().max(500).nullable().optional(),
});
