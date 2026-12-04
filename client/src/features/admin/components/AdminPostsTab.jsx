import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import { useDatabase } from '../../../hooks/useDatabase.js';
import { adminApi } from '../../../services/adminApi.js';

const EMPTY_FORM = {
  author_id: 2,
  post_type: 'BLOG',
  status: 'PUBLISHED',
  title: '',
  content: '',
  video_url: '',
  thumbnail_url: '',
  duration: 300,
};

export default function AdminPostsTab() {
  const { refreshTick } = useDatabase();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.listPosts({
        search,
        type: typeFilter,
        status: statusFilter,
        limit: 50,
      });
      setItems(data.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts, refreshTick]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (post) => {
    setEditing(post);
    setForm({
      author_id: post.author_id,
      post_type: post.post_type,
      status: post.status,
      title: post.blog?.title ?? post.video?.title ?? '',
      content: post.blog?.content ?? '',
      video_url: post.video?.video_url ?? '',
      thumbnail_url: post.video?.thumbnail_url ?? '',
      duration: post.video?.duration ?? 0,
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        const payload = {
          title: form.title,
          status: form.status,
          ...(editing.post_type === 'BLOG'
            ? { content: form.content }
            : {
                video_url: form.video_url,
                thumbnail_url: form.thumbnail_url || null,
                duration: Number(form.duration) || 0,
              }),
        };
        await adminApi.updatePost(editing.post_id, payload);
        setFeedback(`Đã cập nhật bài đăng #${editing.post_id}`);
      } else {
        const payload = {
          author_id: Number(form.author_id) || 1,
          post_type: form.post_type,
          status: form.status,
          title: form.title,
          ...(form.post_type === 'BLOG'
            ? { content: form.content }
            : {
                video_url: form.video_url,
                thumbnail_url: form.thumbnail_url || null,
                duration: Number(form.duration) || 0,
              }),
        };
        await adminApi.createPost(payload);
        setFeedback(`Đã tạo ${form.post_type} mới thành công`);
      }
      setShowModal(false);
      await loadPosts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (post, nextStatus) => {
    setError('');
    try {
      await adminApi.updatePostStatus(post.post_id, nextStatus);
      setFeedback(`Bài #${post.post_id} → ${nextStatus}`);
      await loadPosts();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (post) => {
    if (!window.confirm(`Xóa bài "${post.title}"?`)) return;
    setError('');
    try {
      await adminApi.deletePost(post.post_id);
      setFeedback(`Đã xóa bài #${post.post_id}`);
      await loadPosts();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h5 className="fw-bold mb-0">Quản lý Bài viết & Video</h5>
          <div className="text-muted small">
            Tạo mới, chỉnh sửa, duyệt xuất bản, ẩn hoặc xóa Blog & Video hướng dẫn nấu ăn chay.
          </div>
        </div>
        <Button variant="success" size="sm" onClick={openCreate}>
          <i className="bi bi-plus-circle me-1" /> Thêm Blog / Video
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
            placeholder="Tìm theo tiêu đề hoặc nội dung..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Col>
        <Col xs={6} md={3}>
          <Form.Select size="sm" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">Tất cả loại</option>
            <option value="BLOG">BLOG</option>
            <option value="VIDEO">VIDEO</option>
          </Form.Select>
        </Col>
        <Col xs={6} md={3}>
          <Form.Select size="sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="PENDING">PENDING</option>
            <option value="FLAGGED">FLAGGED</option>
            <option value="HIDDEN">HIDDEN</option>
            <option value="REJECTED">REJECTED</option>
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
                <th>Loại</th>
                <th>Tiêu đề & Danh mục</th>
                <th>Tác giả</th>
                <th>Trạng thái</th>
                <th className="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((post) => (
                <tr key={post.post_id}>
                  <td>#{post.post_id}</td>
                  <td>
                    <Badge bg={post.post_type === 'VIDEO' ? 'info' : 'primary'}>
                      {post.post_type}
                    </Badge>
                  </td>
                  <td>
                    <div className="fw-semibold">{post.title}</div>
                    <div className="d-flex flex-wrap gap-1 mt-1">
                      {post.categories?.map((c) => (
                        <Badge key={c.category_id} bg="light" text="dark" className="border">
                          {c.name}
                        </Badge>
                      ))}
                    </div>
                  </td>
                  <td>{post.author?.full_name || `#${post.author_id}`}</td>
                  <td>
                    <Badge
                      bg={
                        post.status === 'PUBLISHED'
                          ? 'success'
                          : post.status === 'FLAGGED'
                            ? 'danger'
                            : post.status === 'PENDING'
                              ? 'warning'
                              : 'secondary'
                      }
                    >
                      {post.status}
                    </Badge>
                  </td>
                  <td className="text-end">
                    <div className="d-inline-flex gap-1">
                      {post.status !== 'PUBLISHED' && (
                        <Button
                          size="sm"
                          variant="outline-success"
                          onClick={() => handleQuickStatus(post, 'PUBLISHED')}
                          title="Duyệt & Xuất bản"
                        >
                          <i className="bi bi-check-lg" />
                        </Button>
                      )}
                      {post.status !== 'HIDDEN' && (
                        <Button
                          size="sm"
                          variant="outline-secondary"
                          onClick={() => handleQuickStatus(post, 'HIDDEN')}
                          title="Ẩn bài"
                        >
                          <i className="bi bi-eye-slash" />
                        </Button>
                      )}
                      <Button size="sm" variant="outline-primary" onClick={() => openEdit(post)} title="Sửa">
                        <i className="bi bi-pencil" />
                      </Button>
                      <Button size="sm" variant="outline-danger" onClick={() => handleDelete(post)} title="Xóa">
                        <i className="bi bi-trash" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-muted py-4">
                    Không có bài viết/video nào khớp bộ lọc.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </div>
      )}

      <Modal show={showModal} onHide={() => setShowModal(false)} size="lg" centered>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">
              {editing ? `Chỉnh sửa bài #${editing.post_id}` : 'Tạo bài viết / video mới'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-flex flex-column gap-3">
            <Row className="g-2">
              <Col md={4}>
                <Form.Label className="small fw-semibold">Loại nội dung</Form.Label>
                <Form.Select
                  disabled={Boolean(editing)}
                  value={form.post_type}
                  onChange={(e) => setForm({ ...form, post_type: e.target.value })}
                >
                  <option value="BLOG">BLOG</option>
                  <option value="VIDEO">VIDEO</option>
                </Form.Select>
              </Col>
              <Col md={4}>
                <Form.Label className="small fw-semibold">Trạng thái</Form.Label>
                <Form.Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="PUBLISHED">PUBLISHED</option>
                  <option value="PENDING">PENDING</option>
                  <option value="HIDDEN">HIDDEN</option>
                  <option value="FLAGGED">FLAGGED</option>
                  <option value="REJECTED">REJECTED</option>
                </Form.Select>
              </Col>
              {!editing && (
                <Col md={4}>
                  <Form.Label className="small fw-semibold">Author ID</Form.Label>
                  <Form.Control
                    type="number"
                    min={1}
                    value={form.author_id}
                    onChange={(e) => setForm({ ...form, author_id: e.target.value })}
                  />
                </Col>
              )}
            </Row>

            <Form.Group>
              <Form.Label className="small fw-semibold">Tiêu đề</Form.Label>
              <Form.Control
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </Form.Group>

            {form.post_type === 'BLOG' ? (
              <Form.Group>
                <Form.Label className="small fw-semibold">Nội dung Blog</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  required
                  value={form.content}
                  onChange={(e) => setForm({ ...form, content: e.target.value })}
                />
              </Form.Group>
            ) : (
              <>
                <Form.Group>
                  <Form.Label className="small fw-semibold">Video URL</Form.Label>
                  <Form.Control
                    type="url"
                    required
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={form.video_url}
                    onChange={(e) => setForm({ ...form, video_url: e.target.value })}
                  />
                </Form.Group>
                <Row className="g-2">
                  <Col md={8}>
                    <Form.Label className="small fw-semibold">Thumbnail URL (tuỳ chọn)</Form.Label>
                    <Form.Control
                      type="url"
                      value={form.thumbnail_url}
                      onChange={(e) => setForm({ ...form, thumbnail_url: e.target.value })}
                    />
                  </Col>
                  <Col md={4}>
                    <Form.Label className="small fw-semibold">Thời lượng (giây)</Form.Label>
                    <Form.Control
                      type="number"
                      min={0}
                      value={form.duration}
                      onChange={(e) => setForm({ ...form, duration: e.target.value })}
                    />
                  </Col>
                </Row>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" size="sm" onClick={() => setShowModal(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="success" size="sm" disabled={saving}>
              {saving ? 'Đang lưu...' : 'Lưu lại'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
