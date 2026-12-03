import { sendSuccess } from '../../utils/response.js';
import * as categoriesService from './categories.service.js';
import { createCategorySchema, createDietTypeSchema, idParamSchema, updateCategorySchema, updateDietTypeSchema, } from './categories.validation.js';
export async function listCategoriesHandler(_req, res, next) {
    try {
        const data = await categoriesService.listCategories();
        return sendSuccess(res, data, 'Fetched categories successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function createCategoryHandler(req, res, next) {
    try {
        const input = createCategorySchema.parse(req.body);
        const data = await categoriesService.createCategory(input);
        return sendSuccess(res, data, 'Category created successfully', 201);
    }
    catch (err) {
        return next(err);
    }
}
export async function updateCategoryHandler(req, res, next) {
    try {
        const { id } = idParamSchema.parse(req.params);
        const input = updateCategorySchema.parse(req.body);
        const data = await categoriesService.updateCategory(id, input);
        return sendSuccess(res, data, 'Category updated successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function deleteCategoryHandler(req, res, next) {
    try {
        const { id } = idParamSchema.parse(req.params);
        const data = await categoriesService.deleteCategory(id);
        return sendSuccess(res, data, 'Category deleted successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function listDietTypesHandler(_req, res, next) {
    try {
        const data = await categoriesService.listDietTypes();
        return sendSuccess(res, data, 'Fetched diet types successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function createDietTypeHandler(req, res, next) {
    try {
        const input = createDietTypeSchema.parse(req.body);
        const data = await categoriesService.createDietType(input);
        return sendSuccess(res, data, 'Diet type created successfully', 201);
    }
    catch (err) {
        return next(err);
    }
}
export async function updateDietTypeHandler(req, res, next) {
    try {
        const { id } = idParamSchema.parse(req.params);
        const input = updateDietTypeSchema.parse(req.body);
        const data = await categoriesService.updateDietType(id, input);
        return sendSuccess(res, data, 'Diet type updated successfully');
    }
    catch (err) {
        return next(err);
    }
}
export async function deleteDietTypeHandler(req, res, next) {
    try {
        const { id } = idParamSchema.parse(req.params);
        const data = await categoriesService.deleteDietType(id);
        return sendSuccess(res, data, 'Diet type deleted successfully');
    }
    catch (err) {
        return next(err);
    }
}
