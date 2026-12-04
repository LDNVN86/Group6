import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import { useDatabase } from '../../../hooks/useDatabase.js';
import { adminApi } from '../../../services/adminApi.js';

const EMPTY_FORM = {
  full_name: '',
  email: '',
  role: 2,
  status: 'ACTIVE',
};

export default function AdminMembersTab() {
  const { refreshTick } = useDatabase();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [detailMember, setDetailMember] = useState(null);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await adminApi.listMembers({
        search,
        status: statusFilter,
        role: roleFilter,
        limit: 50,
      });
      setItems(data.items);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, roleFilter]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers, refreshTick]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setShowModal(true);
  };

  const openEdit = (member) => {
    setEditing(member);
    setForm({
      full_name: member.full_name,
      email: member.email,
      role: member.role,
      status: member.status,
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await adminApi.updateMember(editing.user_id, {
          full_name: form.full_name,
          email: form.email,
          role: Number(form.role),
          status: form.status,
        });
        setFeedback(`Đã cập nhật thành viên #${editing.user_id}`);
      } else {
        await adminApi.createMember({
          full_name: form.full_name,
          email: form.email,
          role: Number(form.role),
          status: form.status,
        });
        setFeedback('Đã thêm thành viên mới thành công');
      }
      setShowModal(false);
      await loadMembers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (member) => {
    setError('');
    const nextStatus = member.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    try {
      await adminApi.updateMemberStatus(member.user_id, nextStatus);
      setFeedback(`Đã chuyển trạng thái ${member.full_name} → ${nextStatus}`);
      await loadMembers();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (member) => {
    if (!window.confirm(`Xóa thành viên "${member.full_name}"?`)) return;
    setError('');
    try {
      await adminApi.deleteMember(member.user_id);
      setFeedback(`Đã xóa thành viên ${member.full_name}`);
      await loadMembers();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleInspect = async (member) => {
    try {
      const detail = await adminApi.getMember(member.user_id);
      setDetailMember(detail);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h5 className="fw-bold mb-0">Quản lý thành viên</h5>
          <div className="text-muted small">
            CRUD thành viên, khóa/mở tài khoản và xem danh sách blog/video của từng người dùng.
          </div>
        </div>
        <Button variant="success" size="sm" onClick={openCreate}>
          <i className="bi bi-person-plus me-1" /> Thêm thành viên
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
            placeholder="Tìm theo tên hoặc email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </Col>
        <Col xs={6} md={3}>
          <Form.Select size="sm" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="">Tất cả vai trò</option>
            <option value="1">ADMIN (Role 1)</option>
            <option value="2">MEMBER (Role 2)</option>
          </Form.Select>
        </Col>
        <Col xs={6} md={3}>
          <Form.Select size="sm" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Tất cả trạng thái</option>
            <option value="ACTIVE">ACTIVE</option>
            <option value="SUSPENDED">SUSPENDED</option>
            <option value="BANNED">BANNED</option>
            <option value="INACTIVE">INACTIVE</option>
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
                <th>Họ tên & Email</th>
                <th>Vai trò</th>
                <th>Trạng thái</th>
                <th>Blog / Video</th>
                <th className="text-end">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {items.map((m) => (
                <tr key={m.user_id}>
                  <td>#{m.user_id}</td>
                  <td>
                    <div className="fw-semibold">{m.full_name}</div>
                    <div className="text-muted small">{m.email}</div>
                  </td>
                  <td>
                    <Badge bg={m.role === 1 ? 'dark' : 'light'} text={m.role === 1 ? undefined : 'dark'}>
                      {m.roleName}
                    </Badge>
                  </td>
                  <td>
                    <Badge bg={m.status === 'ACTIVE' ? 'success' : m.status === 'SUSPENDED' ? 'warning' : 'danger'}>
                      {m.status}
                    </Badge>
                  </td>
                  <td>
                    <span className="small">
                      {m._count?.blogs ?? 0} blog • {m._count?.videos ?? 0} video
                    </span>
                  </td>
                  <td className="text-end">
                    <div className="d-inline-flex gap-1">
                      <Button size="sm" variant="outline-info" onClick={() => handleInspect(m)} title="Xem bài viết & video">
                        <i className="bi bi-eye" />
                      </Button>
                      <Button size="sm" variant="outline-primary" onClick={() => openEdit(m)} title="Chỉnh sửa">
                        <i className="bi bi-pencil" />
                      </Button>
                      <Button
                        size="sm"
                        variant={m.status === 'ACTIVE' ? 'outline-warning' : 'outline-success'}
                        onClick={() => handleToggleStatus(m)}
                        disabled={m.user_id === 1}
                        title={m.status === 'ACTIVE' ? 'Tạm khóa' : 'Mở khóa'}
                      >
                        <i className={`bi ${m.status === 'ACTIVE' ? 'bi-lock' : 'bi-unlock'}`} />
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        onClick={() => handleDelete(m)}
                        disabled={m.user_id === 1}
                        title="Xóa"
                      >
                        <i className="bi bi-trash" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-muted py-4">
                    Không tìm thấy thành viên phù hợp.
                  </td>
                </tr>
              )}
            </tbody>
          </Table>
        </div>
      )}

      {/* Modal Create / Edit */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton>
            <Modal.Title className="fs-6 fw-bold">
              {editing ? `Chỉnh sửa thành viên #${editing.user_id}` : 'Thêm thành viên mới'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="d-flex flex-column gap-3">
            <Form.Group>
              <Form.Label className="small fw-semibold">Họ và tên</Form.Label>
              <Form.Control
                required
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
              />
            </Form.Group>
            <Form.Group>
              <Form.Label className="small fw-semibold">Email</Form.Label>
              <Form.Control
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Form.Group>
            <Row className="g-2">
              <Col>
                <Form.Label className="small fw-semibold">Vai trò</Form.Label>
                <Form.Select value={form.role} onChange={(e) => setForm({ ...form, role: Number(e.target.value) })}>
                  <option value={2}>MEMBER (Role 2)</option>
                  <option value={1}>ADMIN (Role 1)</option>
                </Form.Select>
              </Col>
              <Col>
                <Form.Label className="small fw-semibold">Trạng thái</Form.Label>
                <Form.Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="SUSPENDED">SUSPENDED</option>
                  <option value="BANNED">BANNED</option>
                  <option value="INACTIVE">INACTIVE</option>
                </Form.Select>
              </Col>
            </Row>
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

      {/* Modal Inspect Member Posts & Videos */}
      <Modal show={Boolean(detailMember)} onHide={() => setDetailMember(null)} size="lg" centered>
        <Modal.Header closeButton>
          <Modal.Title className="fs-6 fw-bold">
            Hồ sơ & Nội dung của {detailMember?.full_name}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {detailMember && (
            <>
              <div className="mb-3 small text-muted">
                Email: <strong>{detailMember.email}</strong> • Vai trò: <strong>{detailMember.roleName}</strong> •
                Trạng thái: <strong>{detailMember.status}</strong>
              </div>
              <h6 className="fw-bold small text-uppercase text-muted">
                Blogs & Videos ({detailMember.posts?.length || 0})
              </h6>
              {detailMember.posts?.length ? (
                <Table size="sm" bordered className="small">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Loại</th>
                      <th>Tiêu đề</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailMember.posts.map((p) => (
                      <tr key={p.post_id}>
                        <td>#{p.post_id}</td>
                        <td><Badge bg={p.post_type === 'VIDEO' ? 'info' : 'primary'}>{p.post_type}</Badge></td>
                        <td>{p.title}</td>
                        <td><Badge bg="secondary">{p.status}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <p className="text-muted small">Thành viên chưa đăng bài viết hoặc video nào.</p>
              )}
            </>
          )}
        </Modal.Body>
      </Modal>
    </div>
  );
}
