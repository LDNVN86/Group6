import { Col, ProgressBar, Row } from 'react-bootstrap';

const formatPercent = (value) => (Number.isFinite(value) ? `${value}%` : '—');
const formatMs = (value) => (Number.isFinite(value) ? `${Math.round(value).toLocaleString('vi-VN')} ms` : '—');

/**
 * Displays aggregated AI monitoring KPIs (REQ-ADM-04):
 * total requests, success rate, error rate, average + p95 latency, and accuracy.
 * Nullable metrics render "—" rather than a misleading 0.
 */
export default function AdminAiMetricsBar({ metrics }) {
  const summary = metrics?.summary;
  if (!summary) return null;

  const total = summary.totalRequests ?? 0;
  const successRate = Number.isFinite(summary.successRate) ? summary.successRate : null;
  const errorRate = Number.isFinite(summary.errorRate) ? summary.errorRate : null;
  const avgLatency = Number.isFinite(summary.avgLatencyMs) ? summary.avgLatencyMs : null;
  const p95Latency = Number.isFinite(summary.p95LatencyMs) ? summary.p95LatencyMs : null;
  const avgAccuracy = Number.isFinite(summary.avgAccuracy) ? summary.avgAccuracy : null;
  const accuracySamples = summary.accuracySampleCount ?? 0;

  return (
    <Row className="g-3 mb-4" aria-label="Chỉ số hiệu năng AI">
      <Col xs={12} sm={6} lg={4} xl>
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

      <Col xs={12} sm={6} lg={4} xl>
        <div className="admin-card p-3 h-100">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="text-muted small fw-semibold">Tỷ lệ thành công</span>
            <i className="bi bi-check-circle-fill text-success fs-5" aria-hidden="true" />
          </div>
          <div className="fs-4 fw-bold text-success">{formatPercent(successRate)}</div>
          <ProgressBar
            now={successRate ?? 0}
            variant={
              successRate === null
                ? 'secondary'
                : successRate >= 90
                  ? 'success'
                  : successRate >= 75
                    ? 'warning'
                    : 'danger'
            }
            style={{ height: 6 }}
            className="mt-2"
          />
        </div>
      </Col>

      <Col xs={12} sm={6} lg={4} xl>
        <div className="admin-card p-3 h-100">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="text-muted small fw-semibold">Tỷ lệ sự cố / Lỗi</span>
            <i className="bi bi-exclamation-octagon-fill text-danger fs-5" aria-hidden="true" />
          </div>
          <div className="fs-4 fw-bold text-danger">{formatPercent(errorRate)}</div>
          <div className="text-muted" style={{ fontSize: '0.78rem' }}>
            {summary.errorCount ?? 0} lỗi cần theo dõi hoặc can thiệp
          </div>
        </div>
      </Col>

      <Col xs={12} sm={6} lg={6} xl>
        <div className="admin-card p-3 h-100">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="text-muted small fw-semibold">Độ trễ trung bình</span>
            <i className="bi bi-stopwatch text-warning fs-5" aria-hidden="true" />
          </div>
          <div className="fs-4 fw-bold text-dark">{formatMs(avgLatency)}</div>
          <div className="text-muted" style={{ fontSize: '0.78rem' }}>
            p95: <strong>{formatMs(p95Latency)}</strong>
          </div>
        </div>
      </Col>

      <Col xs={12} sm={6} lg={6} xl>
        <div className="admin-card p-3 h-100">
          <div className="d-flex justify-content-between align-items-center mb-1">
            <span className="text-muted small fw-semibold">Độ chính xác</span>
            <i className="bi bi-bullseye text-info fs-5" aria-hidden="true" />
          </div>
          <div className="fs-4 fw-bold text-dark">{formatPercent(avgAccuracy)}</div>
          <div className="text-muted" style={{ fontSize: '0.78rem' }}>
            {accuracySamples > 0
              ? `Trên ${accuracySamples.toLocaleString('vi-VN')} lượt đã đánh giá`
              : 'Chưa có dữ liệu đánh giá'}
          </div>
        </div>
      </Col>
    </Row>
  );
}
