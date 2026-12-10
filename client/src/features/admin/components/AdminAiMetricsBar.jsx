import { Col, ProgressBar, Row } from 'react-bootstrap';

/**
 * Displays aggregated AI monitoring KPIs (REQ-ADM-04):
 * total requests, success rate, error rate, and average accuracy / latency.
 */
export default function AdminAiMetricsBar({ metrics }) {
  const summary = metrics?.summary;
  if (!summary) return null;

  const total = summary.totalRequests ?? 0;
  const successRate = Number.isFinite(summary.successRate) ? summary.successRate : 0;
  const errorRate = Number.isFinite(summary.errorRate) ? summary.errorRate : 0;
  const avgAccuracy = Number.isFinite(summary.avgAccuracy) ? summary.avgAccuracy : 0;
  const avgLatency = Number.isFinite(summary.avgLatencyMs) ? summary.avgLatencyMs : 0;

  return (
    <Row className="g-3 mb-4" aria-label="Chỉ số hiệu năng AI">
      <Col xs={12} sm={6} xl={3}>
        <div className="admin-card p-3 h-100">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="text-muted small fw-semibold">Tổng truy vấn AI</span>
            <i className="bi bi-activity text-primary fs-5" aria-hidden="true" />
          </div>
          <div className="fs-4 fw-bold text-dark">{total.toLocaleString('vi-VN')}</div>
          <div className="text-muted" style={{ fontSize: '0.78rem' }}>
            {summary.successCount ?? 0} thành công · {summary.warningCount ?? 0} cảnh báo
          </div>
        </div>
      </Col>

      <Col xs={12} sm={6} xl={3}>
        <div className="admin-card p-3 h-100">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="text-muted small fw-semibold">Tỷ lệ thành công</span>
            <i className="bi bi-check-circle-fill text-success fs-5" aria-hidden="true" />
          </div>
          <div className="fs-4 fw-bold text-success">{successRate}%</div>
          <ProgressBar
            now={successRate}
            variant={successRate >= 90 ? 'success' : successRate >= 75 ? 'warning' : 'danger'}
            style={{ height: 6 }}
            className="mt-2"
          />
        </div>
      </Col>

      <Col xs={12} sm={6} xl={3}>
        <div className="admin-card p-3 h-100">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="text-muted small fw-semibold">Tỷ lệ sự cố / Lỗi</span>
            <i className="bi bi-exclamation-octagon-fill text-danger fs-5" aria-hidden="true" />
          </div>
          <div className="fs-4 fw-bold text-danger">{errorRate}%</div>
          <div className="text-muted" style={{ fontSize: '0.78rem' }}>
            {summary.errorCount ?? 0} lỗi cần theo dõi hoặc can thiệp
          </div>
        </div>
      </Col>

      <Col xs={12} sm={6} xl={3}>
        <div className="admin-card p-3 h-100">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="text-muted small fw-semibold">Độ chính xác / Độ trễ</span>
            <i className="bi bi-speedometer2 text-warning fs-5" aria-hidden="true" />
          </div>
          <div className="fs-4 fw-bold text-dark">
            {avgAccuracy > 0 ? `${avgAccuracy}%` : `${avgLatency} ms`}
          </div>
          <div className="text-muted" style={{ fontSize: '0.78rem' }}>
            Độ trễ trung bình: <strong>{avgLatency} ms</strong>
          </div>
        </div>
      </Col>
    </Row>
  );
}
