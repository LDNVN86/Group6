import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import { useDatabase } from '../../hooks/useDatabase.js';
import { adminApi } from '../../services/adminApi.js';

export default function AdminAi() {
  const { refreshTick } = useDatabase();
  const [models, setModels] = useState([]);
  const [generations, setGenerations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    key: '',
    name: '',
    modelName: '',
    provider: 'Google Gemini',
    version: '1.0.0',
    status: 'ACTIVE',
    enabled: true,
    lastInterventionNote: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [m, g] = await Promise.all([
        adminApi.listAiModels(),
        adminApi.listAiGenerations({ limit: 20 }),
      ]);
      setModels(m);
      setGenerations(g.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshTick]);

  const handleToggleEnable = async (model) => {
    try {
      const nextEnabled = !model.enabled;
      await adminApi.updateAiModel(model.id, {
        enabled: nextEnabled,
        status: nextEnabled ? 'ACTIVE' : 'PAUSED',
        lastInterventionNote: nextEnabled ? 'Admin bật lại mô hình' : 'Admin tạm dừng mô hình thủ công',
      });
      setFeedback(`Đã ${nextEnabled ? 'bật' : 'tạm dừng'} ${model.name}`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      key: '',
      name: '',
      modelName: '',
      provider: 'Google Gemini',
      version: '1.0.0',
      status: 'ACTIVE',
      enabled: true,
      lastInterventionNote: '',
    });
    setShowModal(true);
  };

  const openEdit = (m) => {
    setEditing(m);
    setForm({
      key: m.key,
      name: m.name,
      modelName: m.modelName,
      provider: m.provider,
      version: m.version,
      status: m.status,
      enabled: m.enabled,
      lastInterventionNote: m.lastInterventionNote || '',
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await adminApi.updateAiModel(editing.id, {
          name: form.name,
          modelName: form.modelName,
          provider: form.provider,
          version: form.version,
          status: form.status,
          enabled: form.enabled,
          lastInterventionNote: form.lastInterventionNote || null,
        });
        setFeedback(`Đã cập nhật cấu hình ${form.name}`);
      } else {
        await adminApi.createAiModel(form);
        setFeedback(`Đã đăng ký mô hình AI mới: ${form.name}`);
      }
      setShowModal(false);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteModel = async (m) => {
    if (!window.confirm(`Xóa cấu hình mô hình "${m.name}"?`)) return;
    try {
      await adminApi.deleteAiModel(m.id);
      setFeedback(`Đã xóa mô hình ${m.name}`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteGeneration = async (id) => {
    try {
      await adminApi.deleteAiGeneration(id);
      setFeedback(`Đã xóa lịch sử generation ${id}`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h5 className="fw-bold mb-0">Quản trị Cấu hình AI & Can thiệp thủ công</h5>
          <div className="text-muted small">
            Bật/tắt, cấu hình các mô hình AI (Chatbot, Recommendation, Moderation, Meal Planner, Vision) và quản lý lịch sử sinh nội dung.
          </div>
        </div>
        <Button variant="success" size="sm" onClick={openCreate}>
          <i className="bi bi-plus-circle me-1" /> Đăng ký AI Model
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
          <div className="table-responsive mb-4">
            <Table hover className="admin-table">
              <thead>
                <tr>
                  <th>Mô hình</th>
                  <th>Provider / Version</th>
                  <th>Độ chính xác</th>
                  <th>Trạng thái</th>
                  <th>Ghi chú can thiệp</th>
                  <th className="text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {models.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div className="fw-semibold">{m.name}</div>
                      <div className="text-muted small">
                        <code>{m.modelName}</code> ({m.key})
                      </div>
                    </td>
                    <td className="small">
                      <div>{m.provider}</div>
                      <div className="text-muted">v{m.version}</div>
                    </td>
                    <td>
                      <Badge bg="success">{m.accuracy}%</Badge>
                    </td>
                    <td>
                      <Badge bg={m.enabled && m.status === 'ACTIVE' ? 'success' : m.status === 'MAINTENANCE' ? 'warning' : 'secondary'}>
                        {m.status}
                      </Badge>
                    </td>
                    <td className="small text-muted">{m.lastInterventionNote || '—'}</td>
                    <td className="text-end">
                      <div className="d-inline-flex gap-1">
                        <Button
                          size="sm"
                          variant={m.enabled ? 'outline-warning' : 'outline-success'}
                          onClick={() => handleToggleEnable(m)}
                          title={m.enabled ? 'Tạm dừng' : 'Bật lại'}
                        >
                          <i className={`bi ${m.enabled ? 'bi-pause-fill' : 'bi-play-fill'}`} />
                        </Button>
                        <Button size="sm" variant="outline-primary" onClick={() => openEdit(m)} title="Cấu hình">
                          <i className="bi bi-sliders" />
                        </Button>
                        <Button size="sm" variant="outline-danger" onClick={() => handleDeleteModel(m)} title="Xóa">
                          <i className="bi bi-trash" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>

          <h6 className="fw-bold small text-uppercase text-muted mb-2">
            Lịch sử AI Generations gần đây ({generations.length})
          </h6>
          <div className="table-responsive">
            <Table hover size="sm" className="admin-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Loại</th>
                  <th>Người dùng</th>
                  <th>Model</th>
                  <th>Trạng thái</th>
                  <th className="text-end">Xóa</th>
                </tr>
              </thead>
              <tbody>
                {generations.map((g) => (
                  <tr key={g.id}>
                    <td><code>{g.id}</code></td>
                    <td><Badge bg="info">{g.type}</Badge></td>
                    <td>{g.user?.full_name || `#${g.userId}`}</td>
                    <td className="small">{g.modelName}</td>
                    <td>
                      <Badge bg={g.status === 'COMPLETED' ? 'success' : g.status === 'FAILED' ? 'danger' : 'warning'}>
                        {g.status}
                      </Badge>
                    </td>
                    <td className="text-end">
                      <Button size="sm" variant="outline-danger" onClick={() => handleDeleteGeneration(g.id)}>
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

      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">
              {editing ? `Cấu hình ${editing.name}` : 'Đăng ký AI Model mới'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-flex flex-column gap-3">
            {!editing && (
              <Form.Group>
                <Form.Label className="small fw-semibold">Key (duy nhất)</Form.Label>
                <Form.Control
                  required
                  placeholder="vd: video_summarizer"
                  value={form.key}
                  onChange={(e) => setForm({ ...form, key: e.target.value })}
                />
              </Form.Group>
            )}
            <Form.Group>
              <Form.Label className="small fw-semibold">Tên hiển thị</Form.Label>
              <Form.Control required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </Form.Group>
            <Row className="g-2">
              <Col>
                <Form.Label className="small fw-semibold">Model Name</Form.Label>
                <Form.Control
                  required
                  value={form.modelName}
                  onChange={(e) => setForm({ ...form, modelName: e.target.value })}
                />
              </Col>
              <Col>
                <Form.Label className="small fw-semibold">Version</Form.Label>
                <Form.Control
                  required
                  value={form.version}
                  onChange={(e) => setForm({ ...form, version: e.target.value })}
                />
              </Col>
            </Row>
            <Row className="g-2 align-items-center">
              <Col>
                <Form.Label className="small fw-semibold">Trạng thái</Form.Label>
                <Form.Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="PAUSED">PAUSED</option>
                  <option value="MAINTENANCE">MAINTENANCE</option>
                </Form.Select>
              </Col>
              <Col className="pt-3">
                <Form.Check
                  type="switch"
                  label="Kích hoạt (Enabled)"
                  checked={form.enabled}
                  onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                />
              </Col>
            </Row>
            <Form.Group>
              <Form.Label className="small fw-semibold">Ghi chú can thiệp thủ công</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={form.lastInterventionNote}
                onChange={(e) => setForm({ ...form, lastInterventionNote: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setShowModal(false)}>Hủy</Button>
            <Button type="submit" variant="success" size="sm">Lưu cấu hình</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
