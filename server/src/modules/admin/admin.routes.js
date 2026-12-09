import { Router } from 'express';
import { requireAdminAccess } from './admin.auth.middleware.js';
import {
    createAiLogHandler,
    createAiModelHandler,
    createCategoryHandler,
    createCommentHandler,
    createDietTypeHandler,
    createMemberHandler,
    createModerationJobHandler,
    createPostHandler,
    createReportHandler,
    deleteAiGenerationHandler,
    deleteAiLogHandler,
    deleteAiModelHandler,
    deleteCategoryHandler,
    deleteCommentHandler,
    deleteDietTypeHandler,
    deleteMemberHandler,
    deleteModerationJobHandler,
    deletePostHandler,
    deleteReportHandler,
    getAdminSessionHandler,
    getAiLogByIdHandler,
    getAiModelByIdHandler,
    getAiMonitorMetricsHandler,
    getCategoryByIdHandler,
    getCommentByIdHandler,
    getDashboardHandler,
    getDietTypeByIdHandler,
    getMemberByIdHandler,
    getMemberPostsHandler,
    getModerationJobByIdHandler,
    getPostByIdHandler,
    getReportByIdHandler,
    listAiGenerationsHandler,
    listAiLogsHandler,
    listAiModelsHandler,
    listCategoriesHandler,
    listCommentsHandler,
    listDietTypesHandler,
    listMembersHandler,
    listModerationJobsHandler,
    listPostsHandler,
    listReportsHandler,
    listFilteredMembersHandler,
    listFilteredPostsHandler,
    listFilteredCommentsHandler,
    // resetMockDataHandler,
    reviewModerationJobHandler,
    updateAiLogHandler,
    updateAiModelHandler,
    updateCategoryHandler,
    updateCommentHandler,
    updateCommentStatusHandler,
    updateDietTypeHandler,
    updateMemberHandler,
    updateMemberStatusHandler,
    updatePostHandler,
    updatePostStatusHandler,
    updateReportHandler,
    getSystemHealthHandler,
    interveneAiHandler,
    restoreMemberHandler,
} from './admin.controller.js';

const adminRouter = Router();

// All /admin routes require Admin role (Role 1)
adminRouter.use(requireAdminAccess);

// An empty filter (`?status=`) means "all", not an invalid value. Drop empty
// query parameters before the per-route zod schemas run.
adminRouter.use((req, _res, next) => {
    const cleaned = {};
    for (const [key, value] of Object.entries(req.query ?? {})) {
        if (value === '') continue;
        cleaned[key] = value;
    }
    Object.defineProperty(req, 'query', { value: cleaned, writable: true, configurable: true });
    next();
});

// Session & Mock utilities
adminRouter.get('/me', getAdminSessionHandler);
// adminRouter.post('/mock/reset', resetMockDataHandler);

// Tab 1: Dashboard (AdminDashboardTab)
adminRouter.get('/dashboard', getDashboardHandler);
adminRouter.get('/dashboard/stats', getDashboardHandler);
adminRouter.get('/system-health', getSystemHealthHandler);

// Tab 2: Members CRUD (AdminMembersTab)
adminRouter.get('/members', listMembersHandler);
adminRouter.post('/members', createMemberHandler);
adminRouter.get('/members/filter', listFilteredMembersHandler);
adminRouter.get('/members/:id', getMemberByIdHandler);
adminRouter.get('/members/:id/posts', getMemberPostsHandler);
adminRouter.patch('/members/:id', updateMemberHandler);
adminRouter.patch('/members/:id/status', updateMemberStatusHandler);
adminRouter.delete('/members/:id', deleteMemberHandler);
adminRouter.post('/members/:id/restore', restoreMemberHandler);

// Tab 3: Posts (Blogs & Videos) CRUD (AdminPostsTab)
adminRouter.get('/posts', listPostsHandler);
adminRouter.post('/posts', createPostHandler);
adminRouter.get('/posts/filter', listFilteredPostsHandler);
adminRouter.get('/posts/:id', getPostByIdHandler);
adminRouter.patch('/posts/:id', updatePostHandler);
adminRouter.patch('/posts/:id/status', updatePostStatusHandler);
adminRouter.delete('/posts/:id', deletePostHandler);

// Tab 4: Comments CRUD (AdminCommentsTab)
adminRouter.get('/comments', listCommentsHandler);
adminRouter.post('/comments', createCommentHandler);
adminRouter.get('/comments/filter', listFilteredCommentsHandler);
adminRouter.get('/comments/:id', getCommentByIdHandler);
adminRouter.patch('/comments/:id', updateCommentHandler);
adminRouter.patch('/comments/:id/status', updateCommentStatusHandler);
adminRouter.delete('/comments/:id', deleteCommentHandler);

// Tab 5: Categories & Diet Types CRUD (AdminCategoriesTab)
adminRouter.get('/categories', listCategoriesHandler);
adminRouter.post('/categories', createCategoryHandler);
adminRouter.get('/categories/:id', getCategoryByIdHandler);
adminRouter.patch('/categories/:id', updateCategoryHandler);
adminRouter.delete('/categories/:id', deleteCategoryHandler);

adminRouter.get('/diet-types', listDietTypesHandler);
adminRouter.post('/diet-types', createDietTypeHandler);
adminRouter.get('/diet-types/:id', getDietTypeByIdHandler);
adminRouter.patch('/diet-types/:id', updateDietTypeHandler);
adminRouter.delete('/diet-types/:id', deleteDietTypeHandler);

// Tab 6: AI Moderation Queue (AdminAiModerationTab)
adminRouter.get('/ai-moderation', listModerationJobsHandler);
adminRouter.post('/ai-moderation', createModerationJobHandler);
adminRouter.get('/ai-moderation/:id', getModerationJobByIdHandler);
adminRouter.patch('/ai-moderation/:id/review', reviewModerationJobHandler);
adminRouter.delete('/ai-moderation/:id', deleteModerationJobHandler);
adminRouter.post('/ai/intervene', interveneAiHandler);

// Tab 7: AI Monitor - Metrics & Logs (AdminAiMonitorTab)
adminRouter.get('/ai-monitor/metrics', getAiMonitorMetricsHandler);
adminRouter.get('/ai-monitor/logs', listAiLogsHandler);
adminRouter.post('/ai-monitor/logs', createAiLogHandler);
adminRouter.get('/ai-monitor/logs/:id', getAiLogByIdHandler);
adminRouter.patch('/ai-monitor/logs/:id', updateAiLogHandler);
adminRouter.delete('/ai-monitor/logs/:id', deleteAiLogHandler);

// Tab 8: AI Management - Models & Generations (AdminAi)
adminRouter.get('/ai-models', listAiModelsHandler);
adminRouter.post('/ai-models', createAiModelHandler);
adminRouter.get('/ai-models/:id', getAiModelByIdHandler);
adminRouter.patch('/ai-models/:id', updateAiModelHandler);
adminRouter.delete('/ai-models/:id', deleteAiModelHandler);

adminRouter.get('/ai-generations', listAiGenerationsHandler);
adminRouter.delete('/ai-generations/:id', deleteAiGenerationHandler);

// Tab 9: Violation Reports CRUD (AdminReportsTab)
adminRouter.get('/reports', listReportsHandler);
adminRouter.post('/reports', createReportHandler);
adminRouter.get('/reports/:id', getReportByIdHandler);
adminRouter.patch('/reports/:id', updateReportHandler);
adminRouter.delete('/reports/:id', deleteReportHandler);

export default adminRouter;
