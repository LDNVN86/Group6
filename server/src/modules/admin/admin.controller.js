import { sendSuccess } from '../../utils/response.js';
import { isAdminMockMode } from './admin.auth.middleware.js';
import * as adminService from './admin.service.js';
import {
    aiMetricsQuerySchema,
    createAdminCategorySchema,
    createAdminCommentSchema,
    createAdminDietTypeSchema,
    createAdminPostSchema,
    createAiLogSchema,
    createAiModelSchema,
    createMemberSchema,
    createModerationJobSchema,
    createReportSchema,
    deleteQuerySchema,
    intIdParamSchema,
    listAdminCommentsQuerySchema,
    listAdminPostsQuerySchema,
    listAiGenerationsQuerySchema,
    listAiLogsQuerySchema,
    listCategoriesQuerySchema,
    listFilteredCommentsQuerySchema,
    listFilteredMembersQuerySchema,
    listFilteredPostsQuerySchema,
    listMembersQuerySchema,
    listModerationQuerySchema,
    listReportsQuerySchema,
    reviewModerationJobSchema,
    stringIdParamSchema,
    updateAdminCategorySchema,
    updateAdminCommentSchema,
    updateAdminCommentStatusSchema,
    updateAdminDietTypeSchema,
    updateAdminPostSchema,
    updateAdminPostStatusSchema,
    updateAiLogSchema,
    updateAiModelSchema,
    updateMemberSchema,
    updateMemberStatusSchema,
    updateReportSchema,
} from './admin.validation.js';

// --- Session / Dashboard / Mock Reset ---
export async function getAdminSessionHandler(req, res) {
    return sendSuccess(
        res,
        {
            user: req.user,
            mockMode: isAdminMockMode(),
        },
        'Fetched admin session successfully',
    );
}

export async function getDashboardHandler(_req, res, next) {
    try {
        const data = await adminService.getDashboardOverview();
        return sendSuccess(res, data, 'Fetched admin dashboard overview successfully');
    } catch (err) {
        return next(err);
    }
}

export async function getSystemHealthHandler(_req, res, next) {
    try {
        const data = await adminService.getSystemHealth();
        return sendSuccess(res, data, 'Fetched system health successfully');
    } catch (err) {
        return next(err);
    }
}

// export async function resetMockDataHandler(_req, res, next) {
//     try {
//         const data = await adminService.resetAllMockData();
//         return sendSuccess(res, data, 'Admin mock store reset to initial seed data');
//     } catch (err) {
//         return next(err);
//     }
// }

// --- 1. Members CRUD ---
export async function listMembersHandler(req, res, next) {
    try {
        const query = listMembersQuerySchema.parse(req.query);
        const data = await adminService.listMembers(query);
        return sendSuccess(res, data, 'Fetched members successfully');
    } catch (err) {
        return next(err);
    }
}

export async function listFilteredMembersHandler(req, res, next) {
    try {
        const query = listFilteredMembersQuerySchema.parse(req.query);
        const data = await adminService.listFilteredMembers(query);
        return sendSuccess(res, data, 'Fetched filtered members successfully');
    } catch (err) {
        return next(err);
    }
}

export async function getMemberByIdHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.getMemberById(id);
        return sendSuccess(res, data, 'Fetched member detail successfully');
    } catch (err) {
        return next(err);
    }
}

export async function getMemberPostsHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const query = listAdminPostsQuerySchema.parse(req.query);
        const data = await adminService.getMemberPosts(id, query);
        return sendSuccess(res, data, 'Fetched member posts successfully');
    } catch (err) {
        return next(err);
    }
}

export async function createMemberHandler(req, res, next) {
    try {
        const input = createMemberSchema.parse(req.body);
        const data = await adminService.createMember(input);
        return sendSuccess(res, data, 'Member created successfully', 201);
    } catch (err) {
        return next(err);
    }
}

export async function updateMemberHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const input = updateMemberSchema.parse(req.body);
        const data = await adminService.updateMember(id, input, req.user?.userId);
        return sendSuccess(res, data, 'Member updated successfully');
    } catch (err) {
        return next(err);
    }
}

export async function updateMemberStatusHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const { status } = updateMemberStatusSchema.parse(req.body);
        const data = await adminService.updateMember(id, { status }, req.user?.userId);
        return sendSuccess(res, data, 'Member status updated successfully');
    } catch (err) {
        return next(err);
    }
}

export async function deleteMemberHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const { hard } = deleteQuerySchema.parse(req.query);
        const data = await adminService.deleteMember(id, hard, req.user?.userId);
        return sendSuccess(res, data, 'Member deleted successfully');
    } catch (err) {
        return next(err);
    }
}

export async function restoreMemberHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.restoreMember(id);
        return sendSuccess(res, data, 'Member restored successfully');
    } catch (err) {
        return next(err);
    }
}

// --- 2. Posts (Blogs & Videos) CRUD ---
export async function listPostsHandler(req, res, next) {
    try {
        const query = listAdminPostsQuerySchema.parse(req.query);
        const data = await adminService.listPosts(query);
        return sendSuccess(res, data, 'Fetched posts successfully');
    } catch (err) {
        return next(err);
    }
}

export async function listFilteredPostsHandler(req, res, next) {
    try {
        const query = listFilteredPostsQuerySchema.parse(req.query);
        const data = await adminService.listFilteredPosts(query);
        return sendSuccess(res, data, 'Fetched filtered posts successfully');
    } catch (err) {
        return next(err);
    }
}

export async function getPostByIdHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.getPostById(id);
        return sendSuccess(res, data, 'Fetched post detail successfully');
    } catch (err) {
        return next(err);
    }
}

export async function createPostHandler(req, res, next) {
    try {
        const input = createAdminPostSchema.parse(req.body);
        const data = await adminService.createPost(input);
        return sendSuccess(res, data, 'Post created successfully', 201);
    } catch (err) {
        return next(err);
    }
}

export async function updatePostHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const input = updateAdminPostSchema.parse(req.body);
        const data = await adminService.updatePost(id, input);
        return sendSuccess(res, data, 'Post updated successfully');
    } catch (err) {
        return next(err);
    }
}

export async function updatePostStatusHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const { status } = updateAdminPostStatusSchema.parse(req.body);
        const data = await adminService.updatePost(id, { status });
        return sendSuccess(res, data, 'Post status updated successfully');
    } catch (err) {
        return next(err);
    }
}

export async function deletePostHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const { hard } = deleteQuerySchema.parse(req.query);
        const data = await adminService.deletePost(id, hard);
        return sendSuccess(res, data, 'Post deleted successfully');
    } catch (err) {
        return next(err);
    }
}

// --- 3. Comments CRUD ---
export async function listCommentsHandler(req, res, next) {
    try {
        const query = listAdminCommentsQuerySchema.parse(req.query);
        const data = await adminService.listComments(query);
        return sendSuccess(res, data, 'Fetched comments successfully');
    } catch (err) {
        return next(err);
    }
}

export async function listFilteredCommentsHandler(req, res, next) {
    try {
        const query = listFilteredCommentsQuerySchema.parse(req.query);
        const data = await adminService.listFilteredComments(query);
        return sendSuccess(res, data, 'Fetched filtered comments successfully');
    } catch (err) {
        return next(err);
    }
}

export async function getCommentByIdHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.getCommentById(id);
        return sendSuccess(res, data, 'Fetched comment detail successfully');
    } catch (err) {
        return next(err);
    }
}

export async function createCommentHandler(req, res, next) {
    try {
        const input = createAdminCommentSchema.parse(req.body);
        const data = await adminService.createComment(input);
        return sendSuccess(res, data, 'Comment created successfully', 201);
    } catch (err) {
        return next(err);
    }
}

export async function updateCommentHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const input = updateAdminCommentSchema.parse(req.body);
        const data = await adminService.updateComment(id, input);
        return sendSuccess(res, data, 'Comment updated successfully');
    } catch (err) {
        return next(err);
    }
}

export async function updateCommentStatusHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const { status } = updateAdminCommentStatusSchema.parse(req.body);
        const data = await adminService.updateComment(id, { status });
        return sendSuccess(res, data, 'Comment status updated successfully');
    } catch (err) {
        return next(err);
    }
}

export async function deleteCommentHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const { hard } = deleteQuerySchema.parse(req.query);
        const data = await adminService.deleteComment(id, hard);
        return sendSuccess(res, data, 'Comment deleted successfully');
    } catch (err) {
        return next(err);
    }
}

// --- 4. Categories & Diet Types CRUD ---
export async function listCategoriesHandler(req, res, next) {
    try {
        const query = listCategoriesQuerySchema.parse(req.query);
        const data = await adminService.listCategories(query);
        return sendSuccess(res, data, 'Fetched categories successfully');
    } catch (err) {
        return next(err);
    }
}

export async function getCategoryByIdHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.getCategoryById(id);
        return sendSuccess(res, data, 'Fetched category detail successfully');
    } catch (err) {
        return next(err);
    }
}

export async function createCategoryHandler(req, res, next) {
    try {
        const input = createAdminCategorySchema.parse(req.body);
        const data = await adminService.createCategory(input);
        return sendSuccess(res, data, 'Category created successfully', 201);
    } catch (err) {
        return next(err);
    }
}

export async function updateCategoryHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const input = updateAdminCategorySchema.parse(req.body);
        const data = await adminService.updateCategory(id, input);
        return sendSuccess(res, data, 'Category updated successfully');
    } catch (err) {
        return next(err);
    }
}

export async function deleteCategoryHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.deleteCategory(id);
        return sendSuccess(res, data, 'Category deleted successfully');
    } catch (err) {
        return next(err);
    }
}

export async function listDietTypesHandler(req, res, next) {
    try {
        const query = listCategoriesQuerySchema.parse(req.query);
        const data = await adminService.listDietTypes(query);
        return sendSuccess(res, data, 'Fetched diet types successfully');
    } catch (err) {
        return next(err);
    }
}

export async function getDietTypeByIdHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.getDietTypeById(id);
        return sendSuccess(res, data, 'Fetched diet type detail successfully');
    } catch (err) {
        return next(err);
    }
}

export async function createDietTypeHandler(req, res, next) {
    try {
        const input = createAdminDietTypeSchema.parse(req.body);
        const data = await adminService.createDietType(input);
        return sendSuccess(res, data, 'Diet type created successfully', 201);
    } catch (err) {
        return next(err);
    }
}

export async function updateDietTypeHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const input = updateAdminDietTypeSchema.parse(req.body);
        const data = await adminService.updateDietType(id, input);
        return sendSuccess(res, data, 'Diet type updated successfully');
    } catch (err) {
        return next(err);
    }
}

export async function deleteDietTypeHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.deleteDietType(id);
        return sendSuccess(res, data, 'Diet type deleted successfully');
    } catch (err) {
        return next(err);
    }
}

// --- 5. AI Moderation Queue ---
export async function listModerationJobsHandler(req, res, next) {
    try {
        const query = listModerationQuerySchema.parse(req.query);
        const data = await adminService.listModerationJobs(query);
        return sendSuccess(res, data, 'Fetched AI moderation queue successfully');
    } catch (err) {
        return next(err);
    }
}

export async function getModerationJobByIdHandler(req, res, next) {
    try {
        const { id } = stringIdParamSchema.parse(req.params);
        const data = await adminService.getModerationJobById(id);
        return sendSuccess(res, data, 'Fetched AI moderation job detail successfully');
    } catch (err) {
        return next(err);
    }
}

export async function createModerationJobHandler(req, res, next) {
    try {
        const input = createModerationJobSchema.parse(req.body);
        const data = await adminService.createModerationJob(input);
        return sendSuccess(res, data, 'AI moderation job created successfully', 201);
    } catch (err) {
        return next(err);
    }
}

export async function reviewModerationJobHandler(req, res, next) {
    try {
        const { id } = stringIdParamSchema.parse(req.params);
        const input = reviewModerationJobSchema.parse(req.body);
        const data = await adminService.reviewModerationJob(id, input, req.user?.userId ?? 1);
        return sendSuccess(res, data, 'AI moderation job reviewed successfully');
    } catch (err) {
        return next(err);
    }
}

export async function deleteModerationJobHandler(req, res, next) {
    try {
        const { id } = stringIdParamSchema.parse(req.params);
        const data = await adminService.deleteModerationJob(id);
        return sendSuccess(res, data, 'AI moderation job deleted successfully');
    } catch (err) {
        return next(err);
    }
}

export async function interveneAiHandler(req, res, next) {
    try {
        const data = await adminService.interveneAi(req.body ?? {});
        return sendSuccess(res, data, 'AI intervention recorded successfully');
    } catch (err) {
        return next(err);
    }
}

// --- 6. AI Monitor (Metrics & Logs) ---
export async function getAiMonitorMetricsHandler(req, res, next) {
    try {
        const query = aiMetricsQuerySchema.parse(req.query);
        const data = await adminService.getAiMonitorMetrics(query);
        return sendSuccess(res, data, 'Fetched AI monitor metrics successfully');
    } catch (err) {
        return next(err);
    }
}

export async function listAiLogsHandler(req, res, next) {
    try {
        const query = listAiLogsQuerySchema.parse(req.query);
        const data = await adminService.listAiLogs(query);
        return sendSuccess(res, data, 'Fetched AI logs successfully');
    } catch (err) {
        return next(err);
    }
}

export async function getAiLogByIdHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.getAiLogById(id);
        return sendSuccess(res, data, 'Fetched AI log detail successfully');
    } catch (err) {
        return next(err);
    }
}

export async function createAiLogHandler(req, res, next) {
    try {
        const input = createAiLogSchema.parse(req.body);
        const data = await adminService.createAiLog(input);
        return sendSuccess(res, data, 'AI log created successfully', 201);
    } catch (err) {
        return next(err);
    }
}

export async function updateAiLogHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const input = updateAiLogSchema.parse(req.body);
        const data = await adminService.updateAiLog(id, input);
        return sendSuccess(res, data, 'AI log updated successfully');
    } catch (err) {
        return next(err);
    }
}

export async function deleteAiLogHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.deleteAiLog(id);
        return sendSuccess(res, data, 'AI log deleted successfully');
    } catch (err) {
        return next(err);
    }
}

// --- 7. AI Management (Models & Generations) ---
export async function listAiModelsHandler(req, res, next) {
    try {
        const query = aiMetricsQuerySchema.parse(req.query);
        const data = await adminService.listAiModels(query);
        return sendSuccess(res, data, 'Fetched AI models successfully');
    } catch (err) {
        return next(err);
    }
}

export async function getAiModelByIdHandler(req, res, next) {
    try {
        const { id } = stringIdParamSchema.parse(req.params);
        const data = await adminService.getAiModelById(id);
        return sendSuccess(res, data, 'Fetched AI model detail successfully');
    } catch (err) {
        return next(err);
    }
}

export async function createAiModelHandler(req, res, next) {
    try {
        const input = createAiModelSchema.parse(req.body);
        const data = await adminService.createAiModel(input);
        return sendSuccess(res, data, 'AI model created successfully', 201);
    } catch (err) {
        return next(err);
    }
}

export async function updateAiModelHandler(req, res, next) {
    try {
        const { id } = stringIdParamSchema.parse(req.params);
        const input = updateAiModelSchema.parse(req.body);
        const data = await adminService.updateAiModel(id, input);
        return sendSuccess(res, data, 'AI model updated successfully');
    } catch (err) {
        return next(err);
    }
}

export async function deleteAiModelHandler(req, res, next) {
    try {
        const { id } = stringIdParamSchema.parse(req.params);
        const data = await adminService.deleteAiModel(id);
        return sendSuccess(res, data, 'AI model deleted successfully');
    } catch (err) {
        return next(err);
    }
}

export async function listAiGenerationsHandler(req, res, next) {
    try {
        const query = listAiGenerationsQuerySchema.parse(req.query);
        const data = await adminService.listAiGenerations(query);
        return sendSuccess(res, data, 'Fetched AI generations successfully');
    } catch (err) {
        return next(err);
    }
}

export async function deleteAiGenerationHandler(req, res, next) {
    try {
        const { id } = stringIdParamSchema.parse(req.params);
        const data = await adminService.deleteAiGeneration(id);
        return sendSuccess(res, data, 'AI generation deleted successfully');
    } catch (err) {
        return next(err);
    }
}

// --- 8. Reports CRUD ---
export async function listReportsHandler(req, res, next) {
    try {
        const query = listReportsQuerySchema.parse(req.query);
        const data = await adminService.listReports(query);
        return sendSuccess(res, data, 'Fetched reports successfully');
    } catch (err) {
        return next(err);
    }
}

export async function getReportByIdHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.getReportById(id);
        return sendSuccess(res, data, 'Fetched report detail successfully');
    } catch (err) {
        return next(err);
    }
}

export async function createReportHandler(req, res, next) {
    try {
        const input = createReportSchema.parse(req.body);
        const data = await adminService.createReport(input);
        return sendSuccess(res, data, 'Report created successfully', 201);
    } catch (err) {
        return next(err);
    }
}

export async function updateReportHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const input = updateReportSchema.parse(req.body);
        const data = await adminService.updateReport(id, input);
        return sendSuccess(res, data, 'Report updated successfully');
    } catch (err) {
        return next(err);
    }
}

export async function deleteReportHandler(req, res, next) {
    try {
        const { id } = intIdParamSchema.parse(req.params);
        const data = await adminService.deleteReport(id);
        return sendSuccess(res, data, 'Report deleted successfully');
    } catch (err) {
        return next(err);
    }
}


