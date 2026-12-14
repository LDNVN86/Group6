// client/src/features/admin/components/AdminAiModelCards.jsx
import { Alert, Badge, Button, Col, Form, ProgressBar, Row, Spinner } from 'react-bootstrap';

const STATUS_PRESENTATION = {
  HEALTHY: { label: 'Hoạt động tốt', background: 'success' },
  DEGRADED: { label: 'Cảnh báo sự cố', background: 'warning' },
  DISABLED: { label: 'Đã tạm vô hiệu hóa', background: 'secondary' },
  UNKNOWN: { label: 'Chưa có dữ liệu', background: 'secondary' },
};

function ModelCard({ model, onToggleModel, onInterveneModel, togglingKey }) {
  const isDisabled = model.enabled === false || model.status === 'DISABLED';
  const observed = Number.isFinite(model.totalCalls) && model.totalCalls > 0;
  const statusKey = isDisabled ? 'DISABLED' : observed ? model.status : 'UNKNOWN';
  const status = STATUS_PRESENTATION[statusKey] || STATUS_PRESENTATION.UNKNOWN;
  const hasRate = observed && Number.isFinite(model.successRate) && model.successRate >= 0 && model.successRate <= 100;
  const isBusy = togglingKey === (model.key || model.id);

  return (
    <Col xs={12} md={6} xl={4}>
      <div className={`admin-card p-3 h-100 d-flex flex-column ${isDisabled ? 'opacity-75 bg-light' : ''}`}>
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-1">
          <div className="overflow-hidden">
            <h3 className="h6 fw-bold mb-0 text-dark text-truncate" title={model.name}>
              {model.name}
            </h3>
            <div className="text-muted small text-truncate" title={`${model.type} · ${model.provider}`}>
              {model.type} · {model.provider}
            </div>
          </div>
          <Badge bg={status.background} text={status.background === 'warning' ? 'dark' : undefined}>
            {status.label}
          </Badge>
        </div>

        <div className="my-2">
          <div className="d-flex justify-content-between small text-muted mb-1">
            <span>Tỷ lệ thành công</span>
            <strong className="text-dark">{hasRate ? `${model.successRate}%` : 'Chưa có dữ liệu'}</strong>
          </div>
          <ProgressBar
            now={hasRate ? model.successRate : 0}
            variant={isDisabled ? 'secondary' : model.successRate >= 85 ? 'success' : model.successRate >= 70 ? 'warning' : 'danger'}
            style={{ height: 6 }}
          />
        </div>

        <div className="d-flex flex-wrap justify-content-between gap-2 small text-muted mb-2">
          <span>
            Tổng lượt gọi: <strong className="text-dark">{model.totalCalls ?? 0}</strong>
          </span>
          {model.warningCount > 0 && (
            <span>
              Cảnh báo: <strong className="text-warning">{model.warningCount}</strong>
            </span>
          )}
          <span>
            Sự cố: <strong className={model.errorCount > 0 ? 'text-danger' : 'text-dark'}>{model.errorCount ?? 0}</strong>
          </span>
        </div>

        <div className="d-flex flex-wrap justify-content-between gap-2 small text-muted mb-3">
          <span>
            {model.latencyLabel || 'Độ trễ'}:{' '}
            <strong className="text-dark">
              {Number.isFinite(model.avgLatencyMs) ? `${Math.round(model.avgLatencyMs).toLocaleString('vi-VN')} ms` : '—'}
            </strong>
            {Number.isFinite(model.p95LatencyMs) && (
              <span className="ms-1">(p95: {Math.round(model.p95LatencyMs).toLocaleString('vi-VN')} ms)</span>
            )}
          </span>
          <span>
            Chính xác:{' '}
            <strong className="text-dark">
              {Number.isFinite(model.avgAccuracy) ? `${model.avgAccuracy}%` : '—'}
            </strong>
          </span>
        </div>

        <div className="mt-auto pt-2 border-top d-flex align-items-center justify-content-between gap-2">
          {typeof onToggleModel === 'function' ? (
            <div className="d-flex align-items-center gap-2">
              <Form.Check
                type="switch"
                id={`ai-model-switch-${model.key || model.id}`}
                checked={!isDisabled}
                disabled={isBusy}
                onChange={() => onToggleModel(model, isDisabled)}
                label={
                  <span className="small fw-semibold text-dark">
                    {isBusy ? (
                      <>
                        <Spinner as="span" animation="border" size="sm" className="me-1" />
                        Đang cập nhật...
                      </>
                    ) : isDisabled ? (
                      'Đang tắt'
                    ) : (
                      'Đang bật'
                    )}
                  </span>
                }
              />
            </div>
          ) : (
            <span className="small text-muted">{isDisabled ? 'Đã tắt' : 'Đang hoạt động'}</span>
          )}

          {typeof onInterveneModel === 'function' && (
            <Button
              variant="outline-warning"
              size="sm"
              className="rounded-3 text-dark py-0 px-2"
              onClick={() => onInterveneModel(model)}
              title="Can thiệp thủ công mô hình này"
            >
              <i className="bi bi-sliders me-1" />
              Can thiệp
            </Button>
          )}
        </div>
      </div>
    </Col>
  );
}

export default function AdminAiModelCards({
  models = [],
  onToggleModel,
  onInterveneModel,
  togglingKey = null,
}) {
  if (!models.length) {
    return <Alert variant="secondary">Chưa có dữ liệu giám sát mô hình AI.</Alert>;
  }
  return (
    <Row className="g-3 mb-4">
      {models.map((model) => (
        <ModelCard
          key={model.id || model.key}
          model={model}
          onToggleModel={onToggleModel}
          onInterveneModel={onInterveneModel}
          togglingKey={togglingKey}
        />
      ))}
    </Row>
  );
}
