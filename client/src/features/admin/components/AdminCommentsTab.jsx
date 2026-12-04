import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import { useDatabase } from '../../../hooks/useDatabase.js';
import { adminApi } from '../../../services/adminApi.js';

export default function AdminCommentsTab() {
  const { refreshTick } = useDatabase();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [aiFlagFilter, setAiFlagFilter] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ post_id: 1, user_id: 2, content: '', status: 'ACTIVE', is_flagged_by_ai: false });

  const loadComments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.listComments({
        search,
        status: statusFilter,
        is_flagged_by_ai: aiFlagFilter,
        limit: 50,
      });
      setItems(data.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, aiFlagFilter]);

  useEffect(() => {
    loadComments();
  }, [loadComments, refreshTick]);

  const openCreate = () => {
    setEditing(null);
    setForm({ post_id: 1, user_id: 2, content: '', status: 'ACTIVE', is_flagged_by_ai: false });
    setShowModal(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      post_id: c.post_id,
      user_id: c.user_id,
      content: c.content,
      status: c.status,
      is_flagged_by_ai: Boolean(c.is_flagged_by_ai),
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editing) {
        await adminApi.updateComment(editing.comment_id, {
          content: form.content,
          status: form.status,
          is_flagged_by_ai: form.is_flagged_by_ai,
        });
        setFeedback(`Đã cập nhật bình luận #${editing.comment_id}`);
      } else {
        await adminApi.createComment({
          post_id: Number(form.post_id),
          user_id: Number(form.user_id),
          content: form.content,
          status: form.status,
          is_flagged_by_ai: form.is_flagged_by_ai,
        });
        setFeedback('Đã thêm bình luận test mới');
      }
      setShowModal(false);
      await loadComments();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleStatus = async (c) => {
    const nextStatus = c.status === 'ACTIVE' ? 'HIDDEN' : 'ACTIVE';
    try {
      await adminApi.updateCommentStatus(c.comment_id, nextStatus);
      setFeedback(`Bình luận #${c.comment_id} → ${nextStatus}`);
      await loadComments();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (c) => {
    if (!window.confirm(`Xóa bình luận #${c.comment_id}?`)) return;
    try {
      await adminApi.deleteComment(c.comment_id);
      setFeedback(`Đã xóa bình luận #${c.comment_id}`);
      await loadComments();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h5 className="fw-bold mb-0">Quản lý Bình luận</h5>
          <div className="text-muted small">Kiểm duyệt, ẩn/khôi phục hoặc xóa bình luận vi phạm.</div>
        </div>
        <Button variant="success" size="sm" onClick={openCreate}>
          <i className="bi bi-chat-dots me-1" /> Thêm bình luận (test)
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
        <Col xs={12} md={5}>
          <Form.Control
            size="sm"
            placeholder="Tìm nội dung bình luận..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Col>
        <Col xs={6} md={3}>
          <Form.Select size="sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="FLAGGED">FLAGGED</option>
            <option value="HIDDEN">HIDDEN</option>
          </Form.Select>
        </Col>
        <Col xs={6} md={3}>
          <Form.Select size="sm" value={aiFlagFilter} onChange={(e) => setAiFlagFilter(e.target.value)}>
            <option value="">Tất cả (AI flag)</option>
            <option value="true">Bị AI gắn cờ</option>
            <option value="false">Bình thường</option>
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
                <th>Người bình luận</th>
                <th>Nội dung & Bài viết</th>
                <th>AI Flag</th>
                <th>Trạng thái</th>
                <th className="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => (
                <tr key={c.comment_id}>
                  <td>#{c.comment_id}</td>
                  <td className="fw-medium">{c.user?.full_name || `User #${c.user_id}`}</td>
                  <td>
                    <div>{c.content}</div>
                    <div className="text-muted small">
                      Bài #{c.post_id}: {c.post?.title || '—'}
                    </div>
                  </td>
                  <td>
                    {c.is_flagged_by_ai ? (
                      <Badge bg="danger">AI Flagged</Badge>
                    ) : (
                      <Badge bg="light" text="dark" className="border">
                        Clean
                      </Badge>
                    )}
                  </td>
                  <td>
                    <Badge bg={c.status === 'ACTIVE' ? 'success' : c.status === 'FLAGGED' ? 'danger' : 'secondary'}>
                      {c.status}
                    </Badge>
                  </td>
                  <td className="text-end">
                    <div className="d-inline-flex gap-1">
                      <Button size="sm" variant="outline-primary" onClick={() => openEdit(c)} title="Sửa">
                        <i className="bi bi-pencil" />
                      </Button>
                      <Button
                        size="sm"
                        variant={c.status === 'ACTIVE' ? 'outline-warning' : 'outline-success'}
                        onClick={() => handleToggleStatus(c)}
                        title={c.status === 'ACTIVE' ? 'Ẩn' : 'Khôi phục'}
                      >
                        <i className={`bi ${c.status === 'ACTIVE' ? 'bi-eye-slash' : 'bi-check-lg'}`} />
                      </Button>
                      <Button size="sm" variant="outline-danger" onClick={() => handleDelete(c)} title="Xóa">
                        <i className="bi bi-trash" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-muted py-4">
                    Không có bình luận nào.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </div>
      )}

      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">
              {editing ? `Sửa bình luận #${editing.comment_id}` : 'Thêm bình luận test'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-flex flex-column gap-3">
            {!editing && (
              <Row className="g-2">
                <Col>
                  <Form.Label className="small fw-semibold">Post ID</Form.Label>
                  <Form.Control
                    type="number"
                    min={1}
                    value={form.post_id}
                    onChange={(e) => setForm({ ...form, post_id: e.target.value })}
                  />
                </Col>
                <Col>
                  <Form.Label className="small fw-semibold">User ID</Form.Label>
                  <Form.Control
                    type="number"
                    min={1}
                    value={form.user_id}
                    onChange={(e) => setForm({ ...form, user_id: e.target.value })}
                  />
                </Col>
              </Row>
            )}
            <Form.Group>
              <Form.Label className="small fw-semibold">Nội dung</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                required
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
              />
            </Form.Group>
            <Row className="g-2 align-items-center">
              <Col>
                <Form.Label className="small fw-semibold">Trạng thái</Form.Label>
                <Form.Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="FLAGGED">FLAGGED</option>
                  <option value="HIDDEN">HIDDEN</option>
                </Form.Select>
              </Col>
              <Col className="pt-3">
                <Form.Check
                  type="switch"
                  label="Gắn cờ AI"
                  checked={form.is_flagged_by_ai}
                  onChange={(e) => setForm({ ...form, is_flagged_by_ai: e.target.checked })}
                />
              </Col>
            </Row>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setShowModal(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="success" size="sm">
              Lưu lại
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
