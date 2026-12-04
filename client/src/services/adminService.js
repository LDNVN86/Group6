import { adminApi } from './adminApi.js';

/**
 * Adapter bridging ChayXanh Admin UI components (AdminDashboardTab, AdminSystemHealthBanner, ...)
 * to the live Group6 Mock Backend API (/api/v1/admin/*).
 */
export const adminService = {
  async getDashboardStats() {
    const [dashboard, aiMetrics] = await Promise.all([
      adminApi.getDashboard(),
      adminApi.getAiMetrics(),
    ]);

    const ov = dashboard.overview;
    const summary = aiMetrics.summary;

    return {
      data: {
        members: {
          total: ov.totalMembers,
          active: ov.activeMembers,
          locked: ov.suspendedMembers,
        },
        content: {
          blogs: ov.totalBlogs,
          videos: ov.totalVideos,
          comments: ov.totalComments,
          hiddenByAi: ov.pendingModerationJobs,
        },
        ai: {
          totalRequests: summary.totalRequests,
          successRequests: summary.successCount,
          errorRequests: summary.errorCount,
          accuracyRate: Math.round(summary.avgAccuracy),
          recentLogs: dashboard.recentActivities?.latestAiLogs || [],
        },
        reports: {
          pending: ov.pendingReports,
          recent: dashboard.recentActivities?.pendingReports || [],
        },
      },
    };
  },

  async getSystemHealth(signal) {
    let backendUp = false;
    try {
      const res = await fetch('/api/v1/health', { signal });
      backendUp = res.ok;
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      backendUp = false;
    }

    return {
      data: {
        services: [
          { id: 'database', status: backendUp ? 'UP' : 'DOWN' },
          { id: 'aiService', status: backendUp ? 'UP' : 'DOWN' },
        ],
        checkedAt: new Date().toISOString(),
      },
    };
  },
};

