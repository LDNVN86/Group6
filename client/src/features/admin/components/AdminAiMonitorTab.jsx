import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import { useDatabase } from '../../../hooks/useDatabase.js';
import { adminApi } from '../../../services/adminApi.js';

export default function AdminAiMonitorTab() {
  const { refreshTick } = useDatabase();
  const [metrics, setMetrics] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [showLogModal, setShowLogModal] = useState(false);
  const [logForm, setLogForm] = useState({
    modelName: 'gemini-2.0-flash',
    action: 'CHAT_NUTRITION',
    status: 'SUCCESS',
    latencyMs: 420,
    accuracyScore: 0.94,
    errorFeedback: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [m, l] = await Promise.all([
        adminApi.getAiMetrics(),
        adminApi.listAiLogs({ status: statusFilter, limit: 50 }),
      ]);
      setMetrics(m);
      setLogs(l.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshTick]);

  const handleCreateLog = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await adminApi.createAiLog({
        ...logForm,
        latencyMs: Number(logForm.latencyMs),
        accuracyScore: Number(logForm.accuracyScore),
        errorFeedback: logForm.errorFeedback || null,
      });
      setFeedback('Đã ghi thêm 1 AI log mới');
      setShowLogModal(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteLog = async (logId) => {
    try {
      await adminApi.deleteAiLog(logId);
      setFeedback(`Đã xóa AI log #${logId}`);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h5 className="fw-bold mb-0">Giám sát mô hình AI & Logs</h5>
          <div className="text-muted small">
            Theo dõi tỷ lệ thành công, độ chính xác, độ trễ và lịch sử lỗi của các mô hình AI.
          </div>
        </div>
        <Button variant="success" size="sm" onClick={() => setShowLogModal(true)}>
          <i className="bi bi-plus-circle me-1" /> Thêm AI Log (test)
        </Button>
      </div>

      {feedback && (
        <Alert variant="success" dismissible onClose={() => setFeedback('')} className="py-2 small">
          {feedback}
        </Alert>
      )}
      {error && (
        <Alert variant="danger" dismissible onClose={() => setError('')} className="py-2 small">
          {error}
        </Alert>
      )}

      {loading ? (
        <div className="text-center py-4">
          <Spinner animation="border" variant="success" size="sm" />
        </div>
      ) : (
        <>
          {metrics && (
            <>
              <Row className="g-2 mb-3">
                <Col xs={6} md={3}>
                  <div className="p-3 rounded-3 border bg-light-subtle">
                    <div className="small text-muted">Tổng lượt gọi</div>
                    <div className="fs-4 fw-bold">{metrics.summary.totalRequests}</div>
                  </div>
                </Col>
                <Col xs={6} md={3}>
                  <div className="p-3 rounded-3 border bg-light-subtle">
                    <div className="small text-muted">Tỷ lệ thành công</div>
                    <div className="fs-4 fw-bold text-success">{metrics.summary.successRate}%</div>
                  </div>
                </Col>
                <Col xs={6} md={3}>
                  <div className="p-3 rounded-3 border bg-light-subtle">
                    <div className="small text-muted">Độ chính xác TB</div>
                    <div className="fs-4 fw-bold text-primary">{metrics.summary.avgAccuracy}%</div>
                  </div>
                </Col>
                <Col xs={6} md={3}>
                  <div className="p-3 rounded-3 border bg-light-subtle">
                    <div className="small text-muted">Độ trễ TB</div>
                    <div className="fs-4 fw-bold">{metrics.summary.avgLatencyMs} ms</div>
                  </div>
                </Col>
              </Row>

              <h6 className="fw-bold small text-uppercase text-muted mb-2">Chỉ số theo từng model</h6>
              <div className="table-responsive mb-4">
                <Table size="sm" bordered className="admin-table">
                  <thead>
                    <tr>
                      <th>Model</th>
                      <th>Tổng gọi</th>
                      <th>Success / Warn / Error</th>
                      <th>Độ chính xác TB</th>
                      <th>Độ trễ TB</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.byModel.map((m) => (
                      <tr key={m.modelName}>
                        <td className="fw-semibold">{m.modelName}</td>
                        <td>{m.totalRequests}</td>
                        <td>
                          <Badge bg="success" className="me-1">{m.successCount}</Badge>
                          <Badge bg="warning" text="dark" className="me-1">{m.warningCount}</Badge>
                          <Badge bg="danger">{m.errorCount}</Badge>
                        </td>
                        <td>{m.avgAccuracy}%</td>
                        <td>{m.avgLatencyMs} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </div>
            </>
          )}

          <div className="d-flex justify-content-between align-items-center mb-2">
            <h6 className="fw-bold small text-uppercase text-muted mb-0">Nhật ký AI Logs ({logs.length})</h6>
            <Form.Select
              size="sm"
              style={{ width: 170 }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="WARNING">WARNING</option>
              <option value="ERROR">ERROR</option>
            </Form.Select>
          </div>

          <div className="table-responsive">
            <Table hover size="sm" className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Model</th>
                  <th>Action</th>
                  <th>Trạng thái</th>
                  <th>Latency / Acc</th>
                  <th>Phản hồi / Lỗi</th>
                  <th className="text-end">Xóa</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.logId}>
                    <td>#{log.logId}</td>
                    <td className="fw-medium">{log.modelName}</td>
                    <td><code>{log.action}</code></td>
                    <td>
                      <Badge bg={log.status === 'SUCCESS' ? 'success' : log.status === 'WARNING' ? 'warning' : 'danger'}>
                        {log.status}
                      </Badge>
                    </td>
                    <td className="small">
                      {log.latencyMs}ms • {Math.round((log.accuracyScore ?? 0) * 100)}%
                    </td>
                    <td className="small text-muted">{log.errorFeedback || '—'}</td>
                    <td className="text-end">
                      <Button size="sm" variant="outline-danger" onClick={() => handleDeleteLog(log.logId)}>
                        <i className="bi bi-trash" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </>
      )}

      <Modal show={showLogModal} onHide={() => setShowLogModal(false)} centered>
        <Form onSubmit={handleCreateLog}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">Ghi AI Log kiểm thử</Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-flex flex-column gap-3">
            <Form.Group>
              <Form.Label className="small fw-semibold">Model Name</Form.Label>
              <Form.Control
                required
                value={logForm.modelName}
                onChange={(e) => setLogForm({ ...logForm, modelName: e.target.value })}
              />
            </Form.Group>
            <Row className="g-2">
              <Col>
                <Form.Label className="small fw-semibold">Action</Form.Label>
                <Form.Control
                  required
                  value={logForm.action}
                  onChange={(e) => setLogForm({ ...logForm, action: e.target.value })}
                />
              </Col>
              <Col>
                <Form.Label className="small fw-semibold">Trạng thái</Form.Label>
                <Form.Select value={logForm.status} onChange={(e) => setLogForm({ ...logForm, status: e.target.value })}>
                  <option value="SUCCESS">SUCCESS</option>
                  <option value="WARNING">WARNING</option>
                  <option value="ERROR">ERROR</option>
                </Form.Select>
              </Col>
            </Row>
            <Row className="g-2">
              <Col>
                <Form.Label className="small fw-semibold">Latency (ms)</Form.Label>
                <Form.Control
                  type="number"
                  value={logForm.latencyMs}
                  onChange={(e) => setLogForm({ ...logForm, latencyMs: e.target.value })}
                />
              </Col>
              <Col>
                <Form.Label className="small fw-semibold">Accuracy (0-1)</Form.Label>
                <Form.Control
                  type="number"
                  step="0.01"
                  min={0}
                  max={1}
                  value={logForm.accuracyScore}
                  onChange={(e) => setLogForm({ ...logForm, accuracyScore: e.target.value })}
                />
              </Col>
            </Row>
            <Form.Group>
              <Form.Label className="small fw-semibold">Error / Feedback Note</Form.Label>
              <Form.Control
                value={logForm.errorFeedback}
                onChange={(e) => setLogForm({ ...logForm, errorFeedback: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setShowLogModal(false)}>Hủy</Button>
            <Button type="submit" variant="success" size="sm">Lưu Log</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
