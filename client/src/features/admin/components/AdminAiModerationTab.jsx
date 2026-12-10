// client/src/features/admin/components/AdminAiModerationTab.jsx
import { useMemo, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Nav, Row, Spinner } from 'react-bootstrap';
import { adminService } from '../../../services/adminService.js';
import { emitSyncEvent } from '../../../utils/syncEvents.js';
import { useAiModeration } from '../hooks/useAiModeration.js';
import AdminAiModerationTable from './AdminAiModerationTable.jsx';
import AdminModerationActionModal from './AdminModerationActionModal.jsx';

export default function AdminAiModerationTab() {
  const [queueMode, setQueueMode] = useState('PENDING_REVIEW');
  const [targetFilter, setTargetFilter] = useState('ALL');
  const [severityFilter, setSeverityFilter] = useState('');
  const [search, setSearch] = useState('');

  const { data, loading, error, refresh } = useAiModeration({
    reviewStatus: queueMode === 'ALL' ? '' : queueMode,
    severity: severityFilter,
    search: search.trim(),
  });

  const [actionItem, setActionItem] = useState(null);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');

  const openAction = (item) => {
    setNotes('');
    setActionError('');
    setActionItem(item);
  };
  const closeAction = () => {
    if (!submitting) {
      setActionItem(null);
      setActionError('');
    }
  };

  const filteredPosts = useMemo(() => {
    if (targetFilter === 'COMMENT') return [];
    if (targetFilter === 'BLOG') return data.posts.filter((p) => (p.post_type || 'BLOG') === 'BLOG');
    if (targetFilter === 'VIDEO') return data.posts.filter((p) => p.post_type === 'VIDEO');
    return data.posts;
  }, [data.posts, targetFilter]);

  const filteredComments = useMemo(() => {
    if (targetFilter === 'BLOG' || targetFilter === 'VIDEO') return [];
    return data.comments;
  }, [data.comments, targetFilter]);

  const highSeverityCount = useMemo(() => {
    const all = [...data.posts, ...data.comments];
    return all.filter((item) => item.moderation?.severity === 'HIGH').length;
  }, [data.posts, data.comments]);

  async function confirmAction() {
    if (!actionItem || submitting) return;
    setSubmitting(true);
    setActionError('');
    try {
      await adminService.resolveAiFlaggedItem({
        jobId: actionItem.jobId,
        entityType: actionItem.type,
        entityId: actionItem.id,
        action: actionItem.action,
        contentVersion: actionItem.contentVersion,
        notes,
      });
      setMessage(
        actionItem.action === 'APPROVE'
          ? 'Đã phê duyệt & khôi phục hiển thị nội dung thành công.'
          : 'Đã xác nhận gỡ bỏ nội dung vi phạm và lưu vào nhật ký kiểm duyệt.',
      );
      setActionItem(null);
      emitSyncEvent('MODERATION_CHANGED');
      emitSyncEvent(actionItem.type === 'POST' ? 'POST_CHANGED' : 'COMMENT_CHANGED');
      refresh();
    } catch (failure) {
      setActionError(failure.message || 'Không thể xử lý nội dung.');
      refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section aria-label="Hàng chờ kiểm duyệt nội dung AI">
      <div className="d-flex justify-content-between align-items-start gap-3 mb-3 flex-wrap">
        <div>
          <h4 className="fw-bold mb-1 text-dark">Hàng Chờ Kiểm Duyệt Nội Dung AI (REQ-ADM-05)</h4>
          <p className="text-secondary small mb-0">
            Rà soát bài viết Blog, Video và Bình luận bị AI tự động gắn cờ trước khi xác nhận gỡ bỏ hoặc khôi phục.
          </p>
        </div>
        <Button variant="outline-success" size="sm" className="rounded-3" onClick={refresh}>
          <i className="bi bi-arrow-clockwise me-1" /> Làm mới
        </Button>
      </div>

      {/* KPI tóm tắt hàng chờ */}
      <Row className="g-3 mb-3">
        <Col xs={6} lg={3}>
          <div className="admin-card p-3 h-100">
            <div className="small text-muted fw-semibold">Tổng mục hiển thị</div>
            <div className="fs-4 fw-bold text-dark">{data.totalFlagged}</div>
          </div>
        </Col>
        <Col xs={6} lg={3}>
          <div className="admin-card p-3 h-100">
            <div className="small text-muted fw-semibold">Blog / Video gắn cờ</div>
            <div className="fs-4 fw-bold text-primary">{data.posts.length}</div>
          </div>
        </Col>
        <Col xs={6} lg={3}>
          <div className="admin-card p-3 h-100">
            <div className="small text-muted fw-semibold">Bình luận gắn cờ</div>
            <div className="fs-4 fw-bold text-warning-emphasis">{data.comments.length}</div>
          </div>
        </Col>
        <Col xs={6} lg={3}>
          <div className="admin-card p-3 h-100">
            <div className="small text-muted fw-semibold">Mức độ cao (HIGH)</div>
            <div className="fs-4 fw-bold text-danger">{highSeverityCount}</div>
          </div>
        </Col>
      </Row>

      {/* Thanh chuyển đổi Hàng chờ / Lịch sử + Bộ lọc */}
      <div className="admin-card p-3 mb-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <Nav variant="pills" activeKey={queueMode} onSelect={(k) => k && setQueueMode(k)}>
            <Nav.Item>
              <Nav.Link eventKey="PENDING_REVIEW" className="py-1 px-3 small fw-semibold">
                Đang chờ duyệt
                {queueMode === 'PENDING_REVIEW' && data.totalFlagged > 0 && (
                  <Badge bg="danger" pill className="ms-2">
                    {data.totalFlagged}
                  </Badge>
                )}
              </Nav.Link>
            </Nav.Item>
            <Nav.Item>
              <Nav.Link eventKey="ALL" className="py-1 px-3 small fw-semibold">
                Tất cả (bao gồm lịch sử)
              </Nav.Link>
            </Nav.Item>
          </Nav>
        </div>

        <Row className="g-2">
          <Col xs={12} md={5}>
            <Form.Control
              size="sm"
              type="search"
              className="rounded-3"
              placeholder="Tìm theo tiêu đề, nội dung hoặc lý do AI gắn cờ..."
              aria-label="Tìm nội dung kiểm duyệt"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </Col>
          <Col xs={6} md={4}>
            <Form.Select
              size="sm"
              className="rounded-3"
              aria-label="Lọc loại nội dung"
              value={targetFilter}
              onChange={(e) => setTargetFilter(e.target.value)}
            >
              <option value="ALL">Tất cả loại (Blog, Video, Bình luận)</option>
              <option value="BLOG">Chỉ bài viết Blog</option>
              <option value="VIDEO">Chỉ Video hướng dẫn</option>
              <option value="COMMENT">Chỉ Bình luận</option>
            </Form.Select>
          </Col>
          <Col xs={6} md={3}>
            <Form.Select
              size="sm"
              className="rounded-3"
              aria-label="Lọc mức độ vi phạm"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="">Tất cả mức độ</option>
              <option value="HIGH">Mức độ cao (HIGH)</option>
              <option value="MEDIUM">Trung bình (MEDIUM)</option>
              <option value="LOW">Thấp (LOW)</option>
            </Form.Select>
          </Col>
        </Row>
      </div>

      {message && (
        <Alert variant="success" dismissible onClose={() => setMessage('')} role="status" className="py-2 small rounded-3">
          <i className="bi bi-check-circle-fill me-2" />
          {message}
        </Alert>
      )}

      {loading ? (
        <p role="status" className="text-center py-4 text-muted small">
          <Spinner as="span" animation="border" variant="success" size="sm" className="me-2" />
          Đang tải hàng chờ kiểm duyệt AI…
        </p>
      ) : error ? (
        <Alert variant="danger" className="d-flex justify-content-between align-items-center rounded-3">
          <span>{error}</span>
          <Button variant="outline-danger" size="sm" onClick={refresh}>
            Thử lại
          </Button>
        </Alert>
      ) : filteredPosts.length === 0 && filteredComments.length === 0 ? (
        <Alert variant="light" className="border rounded-4 text-center py-4">
          <i className="bi bi-shield-check text-success fs-1 d-block mb-2" />
          <h5 className="h6 fw-bold">Không có nội dung nào cần xử lý</h5>
          <p className="mb-0 small text-muted">
            {queueMode === 'PENDING_REVIEW'
              ? 'Hàng chờ AI gắn cờ hiện đang trống. Mọi bài viết, video và bình luận đều đã được xử lý.'
              : 'Không tìm thấy bản ghi kiểm duyệt nào khớp bộ lọc hiện tại.'}
          </p>
        </Alert>
      ) : (
        <>
          {targetFilter !== 'COMMENT' && (
            <AdminAiModerationTable items={filteredPosts} entityType="POST" onAction={openAction} />
          )}
          {(targetFilter === 'ALL' || targetFilter === 'COMMENT') && (
            <AdminAiModerationTable items={filteredComments} entityType="COMMENT" onAction={openAction} />
          )}
        </>
      )}

      <AdminModerationActionModal
        actionItem={actionItem}
        notes={notes}
        setNotes={setNotes}
        onClose={closeAction}
        onConfirm={confirmAction}
        submitting={submitting}
        error={actionError}
      />
    </section>
  );
}
