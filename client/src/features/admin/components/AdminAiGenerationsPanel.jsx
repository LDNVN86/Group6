import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import { adminService } from '../../../services/adminService.js';
import { emitSyncEvent, subscribeSyncEvent } from '../../../utils/syncEvents.js';

const TYPE_BADGES = {
  CHAT: { label: 'Chatbot', bg: 'primary' },
  MEAL_PLAN: { label: 'Thực đơn AI', bg: 'success' },
  FOOD_SCAN: { label: 'Quét nguyên liệu', bg: 'info' },
};

const STATUS_BADGES = {
  COMPLETED: { label: 'Hoàn tất', bg: 'success' },
  PROCESSING: { label: 'Đang xử lý', bg: 'warning', text: 'dark' },
  FAILED: { label: 'Thất bại', bg: 'danger' },
};

/**
 * Displays AiGeneration execution records (REQ-ADM-04) with type/status filters,
 * request/response inspection modal, and delete action.
 */
export default function AdminAiGenerationsPanel() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const loadGenerations = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getAiGenerations({
        type: typeFilter,
        status: statusFilter,
        search,
        limit: 30,
      });
      setItems(res.data || []);
    } catch (err) {
      setError(err.message || 'Không thể tải lịch sử AI Generations');
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter, search]);

  useEffect(() => {
    loadGenerations();
  }, [loadGenerations]);

  useEffect(() => {
    return subscribeSyncEvent(['AI_CHANGED'], loadGenerations);
  }, [loadGenerations]);

  const handleDelete = async (item) => {
    if (!window.confirm(`Xóa bản ghi AI Generation (${item.type}) này?`)) return;
    setDeletingId(item.id);
    setError('');
    try {
      await adminService.deleteAiGeneration(item.id);
      setNotice('Đã xóa bản ghi AI Generation thành công.');
      emitSyncEvent('AI_CHANGED');
      loadGenerations();
    } catch (err) {
      setError(err.message || 'Không thể xóa bản ghi AI Generation');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="admin-card overflow-hidden">
      <div className="admin-card-header bg-white py-3">
        <Row className="g-2 align-items-center">
          <Col xs={12} lg={4}>
            <h6 className="fw-bold mb-0 text-dark">
              <i className="bi bi-stars text-success me-2" />
              Lịch sử AI Generations (ai_generations)
            </h6>
          </Col>
          <Col xs={12} lg={8}>
            <div className="d-flex flex-wrap justify-content-lg-end gap-2">
              <Form.Control
                size="sm"
                type="search"
                className="rounded-3"
                style={{ maxWidth: 220 }}
                placeholder="Tìm model hoặc payload..."
                aria-label="Tìm kiếm AI generation"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Form.Select
                size="sm"
                className="rounded-3"
                style={{ width: 155 }}
                aria-label="Lọc loại AI generation"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
              >
                <option value="">Tất cả loại</option>
                <option value="CHAT">Chatbot (CHAT)</option>
                <option value="MEAL_PLAN">Thực đơn (MEAL_PLAN)</option>
                <option value="FOOD_SCAN">Quét món (FOOD_SCAN)</option>
              </Form.Select>
              <Form.Select
                size="sm"
                className="rounded-3"
                style={{ width: 155 }}
                aria-label="Lọc trạng thái AI generation"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">Tất cả trạng thái</option>
                <option value="COMPLETED">Hoàn tất</option>
                <option value="PROCESSING">Đang xử lý</option>
                <option value="FAILED">Thất bại</option>
              </Form.Select>
            </div>
          </Col>
        </Row>
      </div>

      <div className="p-3 pt-2">
        {notice && (
          <Alert variant="success" dismissible onClose={() => setNotice('')} className="py-2 small rounded-3">
            {notice}
          </Alert>
        )}
        {error && (
          <Alert variant="danger" className="py-2 small rounded-3 d-flex justify-content-between align-items-center">
            <span>{error}</span>
            <Button variant="outline-danger" size="sm" onClick={loadGenerations}>
              Thử lại
            </Button>
          </Alert>
        )}
      </div>

      {loading ? (
        <div className="text-center py-4">
          <Spinner animation="border" variant="success" size="sm" />
          <p className="mt-2 text-muted small mb-0">Đang tải danh sách AI Generations...</p>
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-4 text-muted small">Chưa có bản ghi AI Generation nào phù hợp.</div>
      ) : (
        <Table responsive hover className="mb-0 align-middle admin-table">
          <thead>
            <tr>
              <th>Loại</th>
              <th>Người dùng</th>
              <th>Model</th>
              <th>Trạng thái</th>
              <th>Thời gian</th>
              <th className="text-end">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const typeMeta = TYPE_BADGES[item.type] || { label: item.type, bg: 'secondary' };
              const statusMeta = STATUS_BADGES[item.status] || { label: item.status, bg: 'secondary' };
              return (
                <tr key={item.id}>
                  <td>
                    <Badge bg={typeMeta.bg}>{typeMeta.label}</Badge>
                  </td>
                  <td>
                    <div className="small fw-semibold text-dark">{item.user?.full_name || `User #${item.userId}`}</div>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                      {item.user?.email || ''}
                    </div>
                  </td>
                  <td>
                    <span className="badge bg-light text-dark border">{item.modelName}</span>
                  </td>
                  <td>
                    <Badge bg={statusMeta.bg} text={statusMeta.text}>
                      {statusMeta.label}
                    </Badge>
                    {item.errorMessage && (
                      <div className="text-danger text-truncate" style={{ fontSize: '0.74rem', maxWidth: 200 }} title={item.errorMessage}>
                        {item.errorMessage}
                      </div>
                    )}
                  </td>
                  <td className="small text-muted">
                    {item.createdAt ? new Date(item.createdAt).toLocaleString('vi-VN') : '—'}
                  </td>
                  <td className="text-end text-nowrap">
                    <Button
                      variant="outline-primary"
                      size="sm"
                      className="rounded-3 me-1"
                      onClick={() => setSelected(item)}
                      title="Xem chi tiết payload"
                    >
                      <i className="bi bi-eye" />
                    </Button>
                    <Button
                      variant="outline-danger"
                      size="sm"
                      className="rounded-3"
                      disabled={deletingId === item.id}
                      onClick={() => handleDelete(item)}
                      title="Xóa bản ghi"
                    >
                      <i className="bi bi-trash" />
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}

      <Modal show={Boolean(selected)} onHide={() => setSelected(null)} size="lg" centered scrollable>
        {selected && (
          <>
            <Modal.Header closeButton>
              <Modal.Title className="fs-6 fw-bold">
                Chi tiết AI Generation · <span className="text-success">{selected.type}</span>
              </Modal.Title>
            </Modal.Header>
            <Modal.Body className="small">
              <div className="mb-3 text-muted">
                Model: <strong>{selected.modelName}</strong> · Trạng thái: <strong>{selected.status}</strong> · ID:{' '}
                <code>{selected.id}</code>
              </div>
              <h6 className="fw-bold small text-uppercase text-muted">Request Payload</h6>
              <pre className="p-2 rounded-3 bg-light border small" style={{ maxHeight: 200, overflow: 'auto' }}>
                {JSON.stringify(selected.requestPayload ?? {}, null, 2)}
              </pre>
              <h6 className="fw-bold small text-uppercase text-muted mt-3">Response Payload</h6>
              <pre className="p-2 rounded-3 bg-light border small mb-0" style={{ maxHeight: 240, overflow: 'auto' }}>
                {JSON.stringify(selected.responsePayload ?? { error: selected.errorMessage || null }, null, 2)}
              </pre>
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" size="sm" onClick={() => setSelected(null)}>
                Đóng
              </Button>
            </Modal.Footer>
          </>
        )}
      </Modal>
    </div>
  );
}
