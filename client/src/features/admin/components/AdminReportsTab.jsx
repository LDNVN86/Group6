import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import { useDatabase } from '../../../hooks/useDatabase.js';
import { adminApi } from '../../../services/adminApi.js';

export default function AdminReportsTab() {
  const { refreshTick } = useDatabase();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [resolving, setResolving] = useState(null);
  const [resolveForm, setResolveForm] = useState({
    status: 'RESOLVED',
    resolution_note: '',
    actionOnTarget: 'HIDE_CONTENT',
  });

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    reporter_id: 2,
    post_id: 1,
    comment_id: '',
    reason: 'Nội dung quảng cáo không đúng chủ đề ăn chay.',
  });

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.listReports({ status: statusFilter, limit: 50 });
      setItems(data.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadReports();
  }, [loadReports, refreshTick]);

  const handleResolveSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await adminApi.updateReport(resolving.report_id, resolveForm);
      setFeedback(`Đã xử lý báo cáo #${resolving.report_id} (${resolveForm.status})`);
      setResolving(null);
      await loadReports();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await adminApi.createReport({
        reporter_id: Number(createForm.reporter_id),
        post_id: createForm.post_id ? Number(createForm.post_id) : null,
        comment_id: createForm.comment_id ? Number(createForm.comment_id) : null,
        reason: createForm.reason,
      });
      setFeedback('Đã tạo báo cáo vi phạm mẫu');
      setShowCreate(false);
      await loadReports();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (r) => {
    if (!window.confirm(`Xóa báo cáo #${r.report_id}?`)) return;
    try {
      await adminApi.deleteReport(r.report_id);
      setFeedback(`Đã xóa báo cáo #${r.report_id}`);
      await loadReports();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h5 className="fw-bold mb-0">Báo cáo vi phạm từ cộng đồng</h5>
          <div className="text-muted small">
            Xử lý tố cáo bài viết/bình luận và áp dụng hành động trực tiếp (ẩn nội dung, xóa hoặc khóa tác giả).
          </div>
        </div>
        <Button variant="success" size="sm" onClick={() => setShowCreate(true)}>
          <i className="bi bi-flag me-1" /> Tạo báo cáo (test)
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

      <Row className="g-2 mb-3">
        <Col xs={12} md={4}>
          <Form.Select size="sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            <option value="PENDING">PENDING</option>
            <option value="REVIEWING">REVIEWING</option>
            <option value="RESOLVED">RESOLVED</option>
            <option value="DISMISSED">DISMISSED</option>
          </Form.Select>
        </Col>
      </Row>

      {loading ? (
        <div className="text-center py-4">
          <Spinner animation="border" variant="success" size="sm" />
        </div>
      ) : (
        <div className="table-responsive">
          <Table hover className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Người báo cáo</th>
                <th>Đối tượng & Lý do</th>
                <th>Trạng thái</th>
                <th className="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.report_id}>
                  <td>#{r.report_id}</td>
                  <td className="fw-medium">{r.reporter?.full_name || `#${r.reporter_id}`}</td>
                  <td>
                    <div className="mb-1">
                      <Badge bg="dark" className="me-1">{r.targetType}</Badge>
                      <span className="small fw-semibold">
                        {r.post ? `Post #${r.post.post_id}: ${r.post.title}` : `Comment #${r.comment?.comment_id}: ${r.comment?.content}`}
                      </span>
                    </div>
                    <div className="small text-danger">Lý do: {r.reason}</div>
                    {r.resolution_note && (
                      <div className="small text-muted fst-italic">Ghi chú xử lý: {r.resolution_note}</div>
                    )}
                  </td>
                  <td>
                    <Badge
                      bg={
                        r.status === 'PENDING'
                          ? 'warning'
                          : r.status === 'REVIEWING'
                            ? 'info'
                            : r.status === 'RESOLVED'
                              ? 'success'
                              : 'secondary'
                      }
                      text={r.status === 'PENDING' ? 'dark' : undefined}
                    >
                      {r.status}
                    </Badge>
                  </td>
                  <td className="text-end">
                    <div className="d-inline-flex gap-1">
                      <Button
                        size="sm"
                        variant="outline-success"
                        onClick={() => {
                          setResolving(r);
                          setResolveForm({
                            status: 'RESOLVED',
                            resolution_note: r.resolution_note || '',
                            actionOnTarget: 'HIDE_CONTENT',
                          });
                        }}
                      >
                        <i className="bi bi-check2-circle me-1" /> Xử lý
                      </Button>
                      <Button size="sm" variant="outline-danger" onClick={() => handleDelete(r)}>
                        <i className="bi bi-trash" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-muted py-4">
                    Không có báo cáo vi phạm nào.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </div>
      )}

      <Modal show={Boolean(resolving)} onHide={() => setResolving(null)} centered>
        <Form onSubmit={handleResolveSubmit}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">Xử lý báo cáo #{resolving?.report_id}</Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-flex flex-column gap-3">
            <div className="p-2 rounded bg-light small">
              <strong>Lý do tố cáo:</strong> {resolving?.reason}
            </div>
            <Form.Group>
              <Form.Label className="small fw-semibold">Trạng thái báo cáo</Form.Label>
              <Form.Select
                value={resolveForm.status}
                onChange={(e) => setResolveForm({ ...resolveForm, status: e.target.value })}
              >
                <option value="REVIEWING">REVIEWING</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="DISMISSED">DISMISSED (Bỏ qua)</option>
              </Form.Select>
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-semibold">Hành động lên nội dung / tác giả</Form.Label>
              <Form.Select
                value={resolveForm.actionOnTarget}
                onChange={(e) => setResolveForm({ ...resolveForm, actionOnTarget: e.target.value })}
              >
                <option value="NONE">Không tác động thêm</option>
                <option value="HIDE_CONTENT">Ẩn bài viết / bình luận</option>
                <option value="DELETE_CONTENT">Xóa mềm bài viết / bình luận</option>
                <option value="SUSPEND_AUTHOR">Tạm khóa tài khoản tác giả</option>
              </Form.Select>
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-semibold">Ghi chú xử lý</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={resolveForm.resolution_note}
                onChange={(e) => setResolveForm({ ...resolveForm, resolution_note: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setResolving(null)}>Hủy</Button>
            <Button type="submit" variant="success" size="sm">Lưu kết quả</Button>
          </Modal.Footer>
        </Form>
      </Modal>

      <Modal show={showCreate} onHide={() => setShowCreate(false)} centered>
        <Form onSubmit={handleCreateSubmit}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">Tạo báo cáo vi phạm (test)</Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-flex flex-column gap-3">
            <Row className="g-2">
              <Col>
                <Form.Label className="small fw-semibold">Reporter User ID</Form.Label>
                <Form.Control
                  type="number"
                  min={1}
                  value={createForm.reporter_id}
                  onChange={(e) => setCreateForm({ ...createForm, reporter_id: e.target.value })}
                />
              </Col>
              <Col>
                <Form.Label className="small fw-semibold">Post ID</Form.Label>
                <Form.Control
                  type="number"
                  value={createForm.post_id}
                  onChange={(e) => setCreateForm({ ...createForm, post_id: e.target.value, comment_id: '' })}
                />
              </Col>
              <Col>
                <Form.Label className="small fw-semibold">Comment ID</Form.Label>
                <Form.Control
                  type="number"
                  value={createForm.comment_id}
                  onChange={(e) => setCreateForm({ ...createForm, comment_id: e.target.value, post_id: '' })}
                />
              </Col>
            </Row>
            <Form.Group>
              <Form.Label className="small fw-semibold">Lý do báo cáo</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                required
                value={createForm.reason}
                onChange={(e) => setCreateForm({ ...createForm, reason: e.target.value })}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setShowCreate(false)}>Hủy</Button>
            <Button type="submit" variant="success" size="sm">Tạo báo cáo</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
