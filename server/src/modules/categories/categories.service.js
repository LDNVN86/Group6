import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
// --- Recipe / Post Categories ---
export async function listCategories() {
    return prisma.category.findMany({
        orderBy: { name: 'asc' },
        include: {
            _count: {
                select: { post_categories: true, recipes: true },
            },
        },
    });
}
export async function createCategory(input) {
    const existing = await prisma.category.findUnique({
        where: { name: input.name },
    });
    if (existing) {
        throw new AppError('Category name already exists', 409);
    }
    return prisma.category.create({
        data: { name: input.name },
    });
}
export async function updateCategory(categoryId, input) {
    const existing = await prisma.category.findUnique({
        where: { category_id: categoryId },
    });
    if (!existing) {
        throw new AppError('Category not found', 404);
    }
    const duplicate = await prisma.category.findFirst({
        where: { name: input.name, NOT: { category_id: categoryId } },
    });
    if (duplicate) {
        throw new AppError('Category name already exists', 409);
    }
    return prisma.category.update({
        where: { category_id: categoryId },
        data: { name: input.name },
    });
}
export async function deleteCategory(categoryId) {
    const existing = await prisma.category.findUnique({
        where: { category_id: categoryId },
    });
    if (!existing) {
        throw new AppError('Category not found', 404);
    }
    await prisma.category.delete({
        where: { category_id: categoryId },
    });
    return { deletedId: categoryId };
}
// --- Food / Diet Types ---
export async function listDietTypes() {
    return prisma.dietType.findMany({
        orderBy: { name: 'asc' },
        include: {
            _count: {
                select: { recipes: true, restaurants: true },
            },
        },
    });
}
export async function createDietType(input) {
    const existing = await prisma.dietType.findUnique({
        where: { name: input.name },
    });
    if (existing) {
        throw new AppError('Diet type name already exists', 409);
    }
    return prisma.dietType.create({
        data: {
            name: input.name,
            description: input.description ?? null,
        },
    });
}
export async function updateDietType(dietTypeId, input) {
    const existing = await prisma.dietType.findUnique({
        where: { diet_type_id: dietTypeId },
    });
    if (!existing) {
        throw new AppError('Diet type not found', 404);
    }
    if (input.name) {
        const duplicate = await prisma.dietType.findFirst({
            where: { name: input.name, NOT: { diet_type_id: dietTypeId } },
        });
        if (duplicate) {
            throw new AppError('Diet type name already exists', 409);
        }
    }
    return prisma.dietType.update({
        where: { diet_type_id: dietTypeId },
        data: {
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
        },
    });
}
export async function deleteDietType(dietTypeId) {
    const existing = await prisma.dietType.findUnique({
        where: { diet_type_id: dietTypeId },
    });
    if (!existing) {
        throw new AppError('Diet type not found', 404);
    }
    await prisma.dietType.delete({
        where: { diet_type_id: dietTypeId },
    });
    return { deletedId: dietTypeId };
}
