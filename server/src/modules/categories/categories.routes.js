import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { requireRole, ROLES } from '../../middleware/rbac.middleware.js';
import { createCategoryHandler, createDietTypeHandler, deleteCategoryHandler, deleteDietTypeHandler, listCategoriesHandler, listDietTypesHandler, updateCategoryHandler, updateDietTypeHandler, } from './categories.controller.js';
const categoriesRouter = Router();
// Diet types (Food types: Vegan, Lacto-Vegetarian, etc.) - REQ-ADM-03
categoriesRouter.get('/diet-types', listDietTypesHandler);
categoriesRouter.post('/diet-types', requireAuth, requireRole(ROLES.ADMIN), createDietTypeHandler);
categoriesRouter.patch('/diet-types/:id', requireAuth, requireRole(ROLES.ADMIN), updateDietTypeHandler);
categoriesRouter.delete('/diet-types/:id', requireAuth, requireRole(ROLES.ADMIN), deleteDietTypeHandler);
// Recipe / Post categories (Breakfast, Main Course, Dessert, etc.) - REQ-ADM-03
categoriesRouter.get('/', listCategoriesHandler);
categoriesRouter.post('/', requireAuth, requireRole(ROLES.ADMIN), createCategoryHandler);
categoriesRouter.patch('/:id', requireAuth, requireRole(ROLES.ADMIN), updateCategoryHandler);
categoriesRouter.delete('/:id', requireAuth, requireRole(ROLES.ADMIN), deleteCategoryHandler);
export default categoriesRouter;
