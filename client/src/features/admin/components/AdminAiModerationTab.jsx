import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import { useDatabase } from '../../../hooks/useDatabase.js';
import { adminApi } from '../../../services/adminApi.js';

export default function AdminAiModerationTab() {
  const { refreshTick } = useDatabase();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [reviewFilter, setReviewFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');

  const [reviewJob, setReviewJob] = useState(null);
  const [decision, setDecision] = useState('REMOVE');
  const [note, setNote] = useState('');

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    userId: 5,
    postId: '',
    commentId: 1,
    content: 'Nội dung mẫu bị AI tự động gắn cờ để kiểm thử',
    severity: 'MEDIUM',
    confidence: 0.89,
  });

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.listModerationJobs({
        reviewStatus: reviewFilter,
        severity: severityFilter,
        limit: 50,
      });
      setItems(data.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [reviewFilter, severityFilter]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs, refreshTick]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await adminApi.reviewModerationJob(reviewJob.id, { decision, note });
      setFeedback(`Đã xử lý mục ${reviewJob.id} với quyết định ${decision}`);
      setReviewJob(null);
      setNote('');
      await loadJobs();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await adminApi.createModerationJob({
        userId: Number(createForm.userId),
        postId: createForm.postId ? Number(createForm.postId) : null,
        commentId: createForm.commentId ? Number(createForm.commentId) : null,
        content: createForm.content,
        severity: createForm.severity,
        confidence: Number(createForm.confidence),
      });
      setFeedback('Đã giả lập 1 mục nội dung bị AI gắn cờ');
      setShowCreate(false);
      await loadJobs();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (job) => {
    if (!window.confirm(`Xóa bản ghi kiểm duyệt ${job.id}?`)) return;
    try {
      await adminApi.deleteModerationJob(job.id);
      setFeedback(`Đã xóa ${job.id}`);
      await loadJobs();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h5 className="fw-bold mb-0">Kiểm duyệt nội dung AI gắn cờ</h5>
          <div className="text-muted small">
            Xem xét nội dung bị AI tự động gắn cờ trước khi gỡ bỏ hoặc giữ lại (tự đồng bộ sang Post/Comment).
          </div>
        </div>
        <Button variant="success" size="sm" onClick={() => setShowCreate(true)}>
          <i className="bi bi-robot me-1" /> Giả lập AI gắn cờ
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
        <Col xs={6} md={4}>
          <Form.Select size="sm" value={reviewFilter} onChange={(e) => setReviewFilter(e.target.value)}>
            <option value="">Tất cả trạng thái duyệt</option>
            <option value="PENDING_REVIEW">PENDING_REVIEW</option>
            <option value="APPROVED">APPROVED (Giữ lại)</option>
            <option value="REMOVED">REMOVED (Đã gỡ/ẩn)</option>
            <option value="ESCALATED">ESCALATED</option>
          </Form.Select>
        </Col>
        <Col xs={6} md={4}>
          <Form.Select size="sm" value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
            <option value="">Tất cả mức độ</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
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
                <th>Đối tượng</th>
                <th>Nội dung & Lý do AI</th>
                <th>Mức độ / Độ tin cậy</th>
                <th>Trạng thái duyệt</th>
                <th className="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((job) => (
                <tr key={job.id}>
                  <td>
                    <Badge bg="dark">{job.targetType}</Badge>
                    <div className="small text-muted mt-1">
                      {job.postId ? `Post #${job.postId}` : `Comment #${job.commentId}`}
                    </div>
                  </td>
                  <td>
                    {job.title && <div className="fw-semibold">{job.title}</div>}
                    <div className="small">{job.content}</div>
                    <div className="text-danger small mt-1">
                      <i className="bi bi-exclamation-triangle me-1" />
                      {job.result?.reasons?.join(' • ')}
                    </div>
                    {job.reviewedNote && (
                      <div className="text-muted small fst-italic">Ghi chú Admin: {job.reviewedNote}</div>
                    )}
                  </td>
                  <td>
                    <Badge bg={job.result?.severity === 'HIGH' ? 'danger' : job.result?.severity === 'MEDIUM' ? 'warning' : 'info'}>
                      {job.result?.severity}
                    </Badge>
                    <div className="small text-muted mt-1">
                      {Math.round((job.result?.confidence ?? 0) * 100)}%
                    </div>
                  </td>
                  <td>
                    <Badge
                      bg={
                        job.reviewStatus === 'PENDING_REVIEW'
                          ? 'warning'
                          : job.reviewStatus === 'APPROVED'
                            ? 'success'
                            : job.reviewStatus === 'REMOVED'
                              ? 'danger'
                              : 'secondary'
                      }
                      text={job.reviewStatus === 'PENDING_REVIEW' ? 'dark' : undefined}
                    >
                      {job.reviewStatus}
                    </Badge>
                  </td>
                  <td className="text-end">
                    <div className="d-inline-flex gap-1">
                      <Button
                        size="sm"
                        variant="outline-success"
                        onClick={() => {
                          setReviewJob(job);
                          setDecision('REMOVE');
                          setNote(job.reviewedNote || '');
                        }}
                      >
                        <i className="bi bi-gavel me-1" /> Duyệt
                      </Button>
                      <Button size="sm" variant="outline-danger" onClick={() => handleDelete(job)}>
                        <i className="bi bi-trash" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-muted py-4">
                    Hàng đợi kiểm duyệt AI đang trống.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </div>
      )}

      {/* Review Decision Modal */}
      <Modal show={Boolean(reviewJob)} onHide={() => setReviewJob(null)} centered>
        <Form onSubmit={handleReviewSubmit}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">Phê duyệt thủ công ({reviewJob?.id})</Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-flex flex-column gap-3">
            <div className="p-2 rounded bg-light small">
              <strong>Nội dung:</strong> {reviewJob?.content}
            </div>
            <Form.Group>
              <Form.Label className="small fw-semibold">Quyết định của Admin</Form.Label>
              <Form.Select value={decision} onChange={(e) => setDecision(e.target.value)}>
                <option value="REMOVE">REMOVE — Gỡ/ẩn nội dung vi phạm</option>
                <option value="APPROVE">APPROVE — Giữ lại & bỏ gắn cờ AI</option>
                <option value="ESCALATE">ESCALATE — Chuyển xử lý nâng cao</option>
              </Form.Select>
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-semibold">Ghi chú can thiệp</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Nhập lý do duyệt / gỡ bỏ..."
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setReviewJob(null)}>Hủy</Button>
            <Button type="submit" variant="success" size="sm">Xác nhận</Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Simulate Flag Modal */}
      <Modal show={showCreate} onHide={() => setShowCreate(false)} centered>
        <Form onSubmit={handleCreateSubmit}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">Giả lập AI gắn cờ nội dung</Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-flex flex-column gap-3">
            <Row className="g-2">
              <Col>
                <Form.Label className="small fw-semibold">Post ID (nếu là bài viết)</Form.Label>
                <Form.Control
                  type="number"
                  value={createForm.postId}
                  onChange={(e) => setCreateForm({ ...createForm, postId: e.target.value, commentId: '' })}
                />
              </Col>
              <Col>
                <Form.Label className="small fw-semibold">Comment ID (nếu là bình luận)</Form.Label>
                <Form.Control
                  type="number"
                  value={createForm.commentId}
                  onChange={(e) => setCreateForm({ ...createForm, commentId: e.target.value, postId: '' })}
                />
              </Col>
            </Row>
            <Form.Group>
              <Form.Label className="small fw-semibold">Nội dung bị gắn cờ</Form.Label>
              <Form.Control
                as="textarea"
                rows={2}
                required
                value={createForm.content}
                onChange={(e) => setCreateForm({ ...createForm, content: e.target.value })}
              />
            </Form.Group>
            <Row className="g-2">
              <Col>
                <Form.Label className="small fw-semibold">Mức độ</Form.Label>
                <Form.Select
                  value={createForm.severity}
                  onChange={(e) => setCreateForm({ ...createForm, severity: e.target.value })}
                >
                  <option value="HIGH">HIGH</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="LOW">LOW</option>
                </Form.Select>
              </Col>
              <Col>
                <Form.Label className="small fw-semibold">Độ tin cậy (0-1)</Form.Label>
                <Form.Control
                  type="number"
                  step="0.01"
                  min={0}
                  max={1}
                  value={createForm.confidence}
                  onChange={(e) => setCreateForm({ ...createForm, confidence: e.target.value })}
                />
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setShowCreate(false)}>Hủy</Button>
            <Button type="submit" variant="success" size="sm">Tạo mục gắn cờ</Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
