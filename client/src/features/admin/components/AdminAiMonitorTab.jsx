// client/src/features/admin/components/AdminAiMonitorTab.jsx
import { useEffect, useState, useCallback } from 'react';
import { Table, Button, Form, Spinner, Alert, Nav } from 'react-bootstrap';
import { adminService } from '../../../services/adminService.js';
import AdminAiInterveneModal from './AdminAiInterveneModal.jsx';
import { emitSyncEvent, subscribeSyncEvent } from '../../../utils/syncEvents.js';
import AdminPagination from './AdminPagination.jsx';
import { useAdminPagination } from '../hooks/useAdminPagination.js';
import AdminAiModelCards from './AdminAiModelCards.jsx';
import AdminAiMetricsBar from './AdminAiMetricsBar.jsx';
import AdminAiGenerationsPanel from './AdminAiGenerationsPanel.jsx';

export default function AdminAiMonitorTab() {
  const [activeView, setActiveView] = useState('logs');
  const [statusFilter, setStatusFilter] = useState('');
  const [featureFilter, setFeatureFilter] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [search, setSearch] = useState('');
  const [showInterveneModal, setShowInterveneModal] = useState(false);
  const [selectedLogForIntervene, setSelectedLogForIntervene] = useState(null);
  const [selectedModelForIntervene, setSelectedModelForIntervene] = useState(null);
  const [togglingKey, setTogglingKey] = useState(null);
  const [actionMsg, setActionMsg] = useState('');
  const [actionErr, setActionErr] = useState('');

  const fetchPage = useCallback(
    async (pagination) => {
      const sharedFilters = {
        feature: featureFilter,
        modelName: modelFilter,
        dateFrom,
        dateTo,
      };
      const [modelsRes, metricsRes, logsRes] = await Promise.all([
        adminService.getAiModels(sharedFilters),
        adminService.getAiMetrics(sharedFilters),
        adminService.getAiLogs({
          ...sharedFilters,
          status: statusFilter,
          search: search.trim(),
          ...pagination,
        }),
      ]);
      return {
        ...logsRes,
        models: modelsRes.data,
        metrics: metricsRes.data,
      };
    },
    [statusFilter, featureFilter, modelFilter, dateFrom, dateTo, search],
  );

  const pagination = useAdminPagination({
    fetchPage,
    filterKey: JSON.stringify([statusFilter, featureFilter, modelFilter, dateFrom, dateTo, search.trim()]),
    limit: 30,
    errorMessage: 'Không thể tải dữ liệu giám sát mô hình AI',
  });

  const { data: logs, loading, error, refresh: fetchData } = pagination;
  const models = pagination.response?.models ?? [];
  const metrics = pagination.response?.metrics ?? null;

  useEffect(() => {
    const unsubscribe = subscribeSyncEvent(['AI_CHANGED', 'MODERATION_CHANGED'], () => {
      fetchData();
    });
    return unsubscribe;
  }, [fetchData]);

  const handleOpenIntervene = (log = null, model = null) => {
    setSelectedLogForIntervene(log);
    setSelectedModelForIntervene(model);
    setShowInterveneModal(true);
  };

  const handleToggleModel = async (model, nextEnabled) => {
    const label = nextEnabled ? 'kích hoạt lại' : 'tạm vô hiệu hóa';
    if (!window.confirm(`Xác nhận ${label} mô hình "${model.name}"?`)) return;
    setTogglingKey(model.key || model.id);
    setActionErr('');
    try {
      await adminService.toggleAiModel(model, nextEnabled);
      setActionMsg(`Đã ${label} mô hình "${model.name}" và ghi nhận vào nhật ký AI.`);
      emitSyncEvent('AI_CHANGED');
      fetchData();
    } catch (err) {
      setActionErr(err.message || `Không thể ${label} mô hình AI.`);
    } finally {
      setTogglingKey(null);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-3 gap-2">
        <div>
          <h4 className="fw-bold mb-1 text-dark">Giám Sát Mô Hình AI &amp; Nhật Ký Hoạt Động</h4>
          <p className="text-muted small mb-0">
            Theo dõi hiệu năng mô hình Recommendation, Chatbot, Moderation, bật/tắt mô hình và can thiệp thủ công
          </p>
        </div>
        <div className="d-flex gap-2">
          <Button
            variant="warning"
            size="sm"
            className="text-dark rounded-3 fw-semibold"
            onClick={() => handleOpenIntervene(null, null)}
          >
            <i className="bi bi-tools me-1" /> Can thiệp thủ công
          </Button>
          <Button variant="outline-success" size="sm" className="rounded-3" onClick={fetchData}>
            <i className="bi bi-arrow-clockwise me-1" /> Làm mới
          </Button>
        </div>
      </div>

      {actionMsg && (
        <Alert variant="success" dismissible onClose={() => setActionMsg('')} className="py-2 small rounded-3">
          <i className="bi bi-check-circle-fill me-2" />
          {actionMsg}
        </Alert>
      )}
      {actionErr && (
        <Alert variant="danger" dismissible onClose={() => setActionErr('')} className="py-2 small rounded-3">
          <i className="bi bi-exclamation-triangle me-2" />
          {actionErr}
        </Alert>
      )}

      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="success" />
          <p className="mt-2 text-muted small">Đang nạp số liệu giám sát mô hình AI...</p>
        </div>
      ) : error ? (
        <Alert variant="danger" className="d-flex justify-content-between align-items-center rounded-3">
          <span>
            <i className="bi bi-exclamation-triangle me-2" />
            {error}
          </span>
          <Button variant="outline-danger" size="sm" onClick={fetchData}>
            Thử lại
          </Button>
        </Alert>
      ) : (
        <>
          {/* Chỉ số tổng hợp từ /admin/ai-monitor/metrics */}
          <AdminAiMetricsBar metrics={metrics} />

          {/* Thẻ trạng thái + công tắc Bật/Tắt mô hình AI */}
          <AdminAiModelCards
            models={models}
            togglingKey={togglingKey}
            onToggleModel={handleToggleModel}
            onInterveneModel={(model) => handleOpenIntervene(null, model)}
          />

          {/* Chuyển đổi giữa Nhật ký thực thi (AiLog) và Lịch sử AI Generations (AiGeneration) */}
          <Nav variant="tabs" className="mb-3" activeKey={activeView} onSelect={(k) => k && setActiveView(k)}>
            <Nav.Item>
              <Nav.Link eventKey="logs" className="small fw-semibold">
                <i className="bi bi-journal-code me-1" />
                Nhật ký thực thi AI (ai_logs)
              </Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="generations" className="small fw-semibold">
                <i className="bi bi-stars me-1" />
                Lịch sử AI Generations (ai_generations)
              </Nav.Link>
            </Nav.Item>
          </Nav>

          {activeView === 'logs' ? (
            <>
              <div className="admin-card overflow-hidden">
                <div className="admin-card-header bg-white py-3">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
                    <h6 className="fw-bold mb-0 text-dark">Lịch sử Hoạt động &amp; Nhật ký Phản hồi AI (ai_logs)</h6>
                    <div className="d-flex flex-wrap gap-2">
                      <Form.Control
                        type="search"
                        size="sm"
                        className="rounded-3"
                        style={{ width: 200 }}
                        placeholder="Tìm model, tác vụ, lỗi..."
                        aria-label="Tìm kiếm nhật ký AI"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                      <Form.Select
                        aria-label="Trạng thái"
                        size="sm"
                        className="rounded-3"
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        style={{ width: 165 }}
                      >
                        <option value="">Tất cả trạng thái</option>
                        <option value="SUCCESS">Thành công (SUCCESS)</option>
                        <option value="WARNING">Cảnh báo (WARNING)</option>
                        <option value="ERROR">Gặp lỗi (ERROR)</option>
                        <option value="RESOLVED_BY_ADMIN">Đã can thiệp thủ công</option>
                      </Form.Select>
                      <Form.Select
                        aria-label="Chức năng AI"
                        size="sm"
                        className="rounded-3"
                        value={featureFilter}
                        onChange={(e) => setFeatureFilter(e.target.value)}
                        style={{ width: 185 }}
                      >
                        <option value="">Tất cả chức năng</option>
                        <option value="CHAT">Tư vấn Chatbot</option>
                        <option value="MEAL_PLAN">Lập thực đơn</option>
                        <option value="MODERATE">Kiểm duyệt nội dung</option>
                        <option value="RECOMMEND">Gợi ý món / quán</option>
                        <option value="FOOD_SCAN">Nhận diện nguyên liệu</option>
                        <option value="VIDEO_SUMMARY">Tóm tắt video</option>
                      </Form.Select>
                      <Form.Control
                        type="text"
                        size="sm"
                        className="rounded-3"
                        style={{ width: 165 }}
                        placeholder="Lọc theo model..."
                        aria-label="Lọc theo tên mô hình"
                        value={modelFilter}
                        onChange={(e) => setModelFilter(e.target.value)}
                      />
                      <Form.Control
                        type="date"
                        size="sm"
                        className="rounded-3"
                        style={{ width: 145 }}
                        aria-label="Từ ngày"
                        title="Từ ngày"
                        value={dateFrom}
                        max={dateTo || undefined}
                        onChange={(e) => setDateFrom(e.target.value)}
                      />
                      <Form.Control
                        type="date"
                        size="sm"
                        className="rounded-3"
                        style={{ width: 145 }}
                        aria-label="Đến ngày"
                        title="Đến ngày"
                        value={dateTo}
                        min={dateFrom || undefined}
                        onChange={(e) => setDateTo(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
                <div className="p-0">
                  {logs.length === 0 ? (
                    <div className="text-center py-4 text-muted small">Không tìm thấy bản ghi nhật ký nào</div>
                  ) : (
                    <Table responsive hover className="mb-0 align-middle admin-table">
                      <thead>
                        <tr>
                          <th style={{ width: '70px' }}>Mã</th>
                          <th>Mô hình &amp; Tác vụ</th>
                          <th>Trạng thái</th>
                          <th className="text-end">Độ trễ</th>
                          <th className="text-end">Độ chính xác</th>
                          <th>Phản hồi lỗi / Can thiệp thủ công</th>
                          <th>Thời gian ghi nhận</th>
                          <th className="text-end">Hành động</th>
                        </tr>
                      </thead>
                      <tbody>
                        {logs.map((log) => {
                          const logId = log.logId ?? log.log_id;
                          const modelName = log.modelName ?? log.model_name;
                          const errorFeedback = log.errorFeedback ?? log.error_feedback;
                          const createdAt = log.createdAt ?? log.created_at;
                          const latencyMs = log.latencyMs ?? log.latency_ms;
                          const accuracyScore = log.accuracyScore ?? log.accuracy_score;
                          const isAdminAudit = log.kind === 'ADMIN' || log.action?.startsWith('ADMIN_');
                          const isPlanner = String(modelName || '').toLowerCase().includes('recipe-planner');
                          const actionLabel =
                            log.action === 'SPAM_DETECTION' || log.action?.includes('MODERAT')
                              ? 'Kiểm duyệt nội dung'
                              : log.action?.startsWith('CHAT') || log.action === 'NUTRITION_CHAT'
                                ? 'Chatbot Tư vấn'
                                : log.action?.includes('MEAL_PLAN')
                                  ? 'Lập thực đơn'
                                  : log.action?.includes('SCAN')
                                    ? 'Phân tích Món ăn'
                                    : log.action?.includes('VIDEO_SUMMARY')
                                      ? 'Tóm tắt Video'
                                      : log.action?.includes('ADMIN_') || log.action === 'MODERATION_MANUAL_OVERRIDE'
                                        ? 'Can thiệp thủ công'
                                        : log.action;
                          const statusBadgeClass =
                            log.status === 'SUCCESS'
                              ? 'cx-badge-active'
                              : log.status === 'WARNING'
                                ? 'cx-badge-locked'
                                : log.status === 'RESOLVED_BY_ADMIN'
                                  ? 'cx-badge-info'
                                  : 'cx-badge-danger';
                          const statusLabel =
                            log.status === 'SUCCESS'
                              ? 'Thành công'
                              : log.status === 'WARNING'
                                ? 'Cảnh báo'
                                : log.status === 'RESOLVED_BY_ADMIN'
                                  ? 'Đã can thiệp'
                                  : 'Gặp lỗi';
                          return (
                            <tr key={logId}>
                              <td className="text-muted fw-semibold">#{logId}</td>
                              <td>
                                <span className="badge bg-light text-dark me-2 border">{modelName || 'N/A'}</span>
                                <span className="small fw-semibold">{actionLabel}</span>
                                {isAdminAudit && (
                                  <span className="badge bg-secondary-subtle text-secondary ms-2 border">Audit</span>
                                )}
                              </td>
                              <td>
                                <span className={`cx-badge ${statusBadgeClass}`}>{statusLabel}</span>
                              </td>
                              <td
                                className="text-end small text-nowrap"
                                title={isPlanner ? 'Thời gian tạo thực đơn (deterministic planner)' : 'Độ trễ phản hồi'}
                              >
                                {Number.isFinite(latencyMs) ? `${Math.round(latencyMs).toLocaleString('vi-VN')} ms` : '—'}
                              </td>
                              <td className="text-end small text-nowrap">
                                {Number.isFinite(accuracyScore) ? `${Math.round(accuracyScore * 100)}%` : '—'}
                              </td>
                              <td>
                                <div className="small text-truncate" style={{ maxWidth: 240 }} title={errorFeedback || ''}>
                                  {errorFeedback || <span className="text-muted">Hoạt động chuẩn xác</span>}
                                </div>
                              </td>
                              <td className="small text-muted text-nowrap">
                                {createdAt ? new Date(createdAt).toLocaleString('vi-VN') : '—'}
                              </td>
                              <td className="text-end">
                                <Button
                                  variant="outline-warning"
                                  size="sm"
                                  className="rounded-3"
                                  onClick={() => handleOpenIntervene(log, null)}
                                  title="Can thiệp thủ công kết quả này"
                                >
                                  <i className="bi bi-pencil-square" />
                                </Button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  )}
                </div>
              </div>
              <AdminPagination {...pagination} />
            </>
          ) : (
            <AdminAiGenerationsPanel />
          )}
        </>
      )}

      <AdminAiInterveneModal
        show={showInterveneModal}
        onHide={() => setShowInterveneModal(false)}
        defaultLog={selectedLogForIntervene}
        defaultModel={selectedModelForIntervene}
        onSuccess={(msg) => {
          setActionMsg(msg);
          fetchData();
        }}
      />
    </div>
  );
}
