// D:/SWP391/SWP391/client/src/features/admin/components/AdminPostsTab.jsx
import { useEffect, useState, useCallback } from 'react';
import { Table, Button, Form, Row, Col, Spinner, Alert, Modal, Badge } from 'react-bootstrap';
import { adminService } from '../../../services/adminService.js';
import AdminPagination from './AdminPagination.jsx';
import { useAdminPagination } from '../hooks/useAdminPagination.js';
import { emitSyncEvent, subscribeSyncEvent } from '../../../utils/syncEvents.js';
import { useDatabase } from '../../../hooks/useDatabase.js';
import PostComposer from '../../community/components/PostComposer.jsx';
import {
  EXPERT_ROLES,
  encodeVideoTranscript,
  parseVideoTranscript,
} from '../../community/utils/postMeta.js';

export default function AdminPostsTab() {
  const { user, reload } = useDatabase();
  const [categories, setCategories] = useState([]);
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [editingPost, setEditingPost] = useState(null);
  const [promoteTarget, setPromoteTarget] = useState(null);
  const [expertName, setExpertName] = useState('');
  const [expertRole, setExpertRole] = useState(EXPERT_ROLES[0]);
  const [promoting, setPromoting] = useState(false);
  const [actionMsg, setActionMsg] = useState('');

  const fetchPage = useCallback(
    (pagination) =>
      adminService.getPosts({
        postType: typeFilter,
        status: statusFilter,
        search,
        ...pagination,
      }),
    [typeFilter, statusFilter, search]
  );

  const pagination = useAdminPagination({
    fetchPage,
    filterKey: JSON.stringify([typeFilter, statusFilter, search]),
    limit: 50,
    errorMessage: 'Không thể tải danh sách bài viết',
  });

  const { data: posts, loading, error, setError, refresh: fetchPosts } = pagination;

  useEffect(() => {
    adminService
      .getCategories()
      .then((res) => setCategories(res.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeSyncEvent(
      ['POST_CHANGED', 'MODERATION_CHANGED', 'REPORT_CHANGED', 'CATEGORY_CHANGED', 'USER_CHANGED'],
      () => {
        fetchPosts();
      }
    );
    return unsubscribe;
  }, [fetchPosts]);

  const handleUpdateStatus = async (postId, status) => {
    try {
      await adminService.updatePostStatus(postId, status);
      setActionMsg('Đã cập nhật trạng thái bài viết thành công');
      emitSyncEvent('POST_CHANGED', { postId, status });
      fetchPosts();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeletePost = async (post) => {
    const postId = typeof post === 'object' ? post.post_id : post;
    const currentPost = typeof post === 'object' ? post : posts.find((item) => item.post_id === postId);
    const postTitle = currentPost?.blog?.title || currentPost?.video?.title || `bài đăng #${postId}`;
    const contentType = currentPost?.post_type === 'BLOG' ? 'bài viết' : 'video';

    if (
      !window.confirm(
        `Bạn có chắc chắn muốn xóa vĩnh viễn ${contentType} "${postTitle}"? Hành động này không thể hoàn tác.`
      )
    ) {
      return;
    }
    try {
      await adminService.deletePost(postId, { permanent: true });
      setActionMsg(`Đã xóa vĩnh viễn ${contentType} thành công`);
      emitSyncEvent('POST_CHANGED', { postId });
      emitSyncEvent('COMMENT_CHANGED');
      fetchPosts();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleStartEdit = (post) => {
    setEditingPost(post);
  };

  const handleOpenPromote = (post) => {
    const meta = parseVideoTranscript(post.video?.transcript || '');
    setPromoteTarget(post);
    setExpertName(meta.expertName || 'Đội ngũ Chuyên gia Dinh dưỡng ChayXanh');
    setExpertRole(meta.expertRole || EXPERT_ROLES[0]);
  };

  const handleSaveExpertStatus = async (approve) => {
    if (!promoteTarget) return;
    if (approve && !expertName.trim()) return;
    setPromoting(true);
    try {
      const currentMeta = parseVideoTranscript(promoteTarget.video?.transcript || '');
      const nextTranscript = encodeVideoTranscript({
        transcript: currentMeta.body,
        difficulty: currentMeta.difficulty,
        isExpertVerified: approve,
        expertName: approve ? expertName.trim() : '',
        expertRole: approve ? expertRole : '',
      });
      await adminService.updatePost(promoteTarget.post_id, {
        ...(approve ? { status: 'PUBLISHED' } : {}),
        transcript: nextTranscript,
      });
      const title = promoteTarget.video?.title || `Video #${promoteTarget.post_id}`;
      setActionMsg(
        approve
          ? `Đã đưa "${title}" lên mục Clip từ Chuyên gia thành công.`
          : `Đã gỡ nhãn Clip từ Chuyên gia của "${title}".`
      );
      emitSyncEvent('POST_CHANGED', { postId: promoteTarget.post_id });
      setPromoteTarget(null);
      fetchPosts();
      reload?.().catch(() => {});
    } catch (err) {
      setError(err.message || 'Không thể cập nhật trạng thái Clip từ Chuyên gia.');
    } finally {
      setPromoting(false);
    }
  };

  const promoteMeta = promoteTarget ? parseVideoTranscript(promoteTarget.video?.transcript || '') : null;

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <div>
          <h4 className="fw-bold mb-1 text-dark">Quản Lý Bài Viết &amp; Video Nấu Ăn</h4>
          <p className="text-muted small mb-0">
            Xem xét bài đăng cộng đồng, phê duyệt và tuyển chọn video có tương tác tốt lên mục <strong>Clip từ Chuyên gia</strong>
          </p>
        </div>
      </div>

      {actionMsg && (
        <Alert variant="success" dismissible onClose={() => setActionMsg('')} className="py-2 small rounded-3">
          <i className="bi bi-check-circle-fill me-2" />
          {actionMsg}
        </Alert>
      )}

      {/* Bộ lọc */}
      <div className="admin-card mb-3 p-3">
        <Row className="g-2">
          <Col xs={12} md={5}>
            <Form.Control
              size="sm"
              className="rounded-3"
              aria-label="Tìm theo tiêu đề hoặc tác giả..."
              placeholder="Tìm theo tiêu đề hoặc tác giả..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchPosts()}
            />
          </Col>
          <Col xs={6} md={3}>
            <Form.Select
              aria-label="Loại bài đăng"
              size="sm"
              className="rounded-3"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">Tất cả bài viết &amp; video nấu ăn</option>
              <option value="BLOG">Bài viết Blog chia sẻ</option>
              <option value="VIDEO">Video nấu ăn chay</option>
            </Form.Select>
          </Col>
          <Col xs={6} md={3}>
            <Form.Select
              aria-label="Trạng thái"
              size="sm"
              className="rounded-3"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">Tất cả trạng thái</option>
              <option value="PUBLISHED">Đã phê duyệt / Xuất bản</option>
              <option value="PENDING_MODERATION">Chờ kiểm duyệt AI</option>
              <option value="HIDDEN_BY_AI">AI gắn cờ vi phạm (Chờ Admin duyệt)</option>
              <option value="DELETED">Đã xóa</option>
            </Form.Select>
          </Col>
          <Col xs={12} md={1}>
            <Button variant="success" size="sm" className="w-100 rounded-3" onClick={fetchPosts}>
              Lọc
            </Button>
          </Col>
        </Row>
      </div>

      {/* Danh sách */}
      {loading ? (
        <div className="text-center py-5">
          <Spinner animation="border" variant="success" />
          <p className="mt-2 text-muted small">Đang nạp bài viết &amp; video...</p>
        </div>
      ) : error ? (
        <Alert variant="danger" className="d-flex justify-content-between align-items-center rounded-3">
          <span>
            <i className="bi bi-exclamation-triangle me-2" />
            {error}
          </span>
          <Button variant="outline-danger" size="sm" onClick={fetchPosts}>
            Thử lại
          </Button>
        </Alert>
      ) : posts.length === 0 ? (
        <div className="text-center py-5 border rounded-4 bg-light">
          <i className="bi bi-file-earmark-x text-muted display-4" />
          <p className="mt-2 text-muted">Không có bài viết nào phù hợp điều kiện lọc</p>
        </div>
      ) : (
        <div className="admin-card overflow-hidden">
          <Table responsive hover className="mb-0 align-middle admin-table">
            <thead>
              <tr>
                <th className="stt-col">STT</th>
                <th>Tiêu đề &amp; Tác giả</th>
                <th>Phân loại</th>
                <th>Trạng thái</th>
                <th>Tương tác &amp; Đánh giá</th>
                <th className="text-end text-nowrap" style={{ width: 185, minWidth: 170 }}>
                  Hành động
                </th>
              </tr>
            </thead>
            <tbody>
              {posts.map((p, index) => {
                const title = p.blog?.title || p.video?.title || 'Không có tiêu đề';
                const isVideo = p.post_type === 'VIDEO';
                const videoMeta = isVideo ? parseVideoTranscript(p.video?.transcript || '') : null;
                const isExpert = Boolean(videoMeta?.isExpertVerified);
                return (
                  <tr key={p.post_id}>
                    <td className="stt-col">{(pagination.page - 1) * pagination.limit + index + 1}</td>
                    <td>
                      <div className="fw-semibold text-dark text-truncate" style={{ maxWidth: 300 }}>
                        {title}
                      </div>
                      <div className="text-muted small">Tác giả: {p.author?.full_name}</div>
                    </td>
                    <td>
                      {isVideo ? (
                        <div className="d-flex flex-column gap-1 align-items-start">
                          {isExpert ? (
                            <Badge bg="warning" text="dark" className="rounded-pill px-2 py-1">
                              <i className="bi bi-patch-check-fill me-1" /> Clip từ Chuyên gia
                            </Badge>
                          ) : (
                            <span className="cx-badge cx-badge-active">Video cộng đồng</span>
                          )}
                          {isExpert && videoMeta?.expertName && (
                            <small className="text-muted" style={{ fontSize: '0.72rem' }}>
                              {videoMeta.expertName}
                            </small>
                          )}
                        </div>
                      ) : (
                        <span className="cx-badge cx-badge-info">Blog chia sẻ</span>
                      )}
                    </td>
                    <td>
                      <span
                        className={`cx-badge ${
                          p.status === 'PUBLISHED'
                            ? 'cx-badge-active'
                            : p.status === 'HIDDEN_BY_AI'
                              ? 'cx-badge-locked'
                              : p.status === 'PENDING_MODERATION'
                                ? 'cx-badge-info'
                                : 'cx-badge-neutral'
                        }`}
                      >
                        {p.status === 'PUBLISHED'
                          ? 'Đã phê duyệt'
                          : p.status === 'HIDDEN_BY_AI'
                            ? 'AI gắn cờ'
                            : p.status === 'PENDING_MODERATION'
                              ? 'Chờ kiểm duyệt AI'
                              : p.status === 'DELETED'
                                ? 'Đã xóa'
                                : p.status}
                      </span>
                    </td>
                    <td className="small text-muted text-nowrap">
                      <span className="me-2" title="Lượt thích">
                        <i className="bi bi-heart-fill text-danger me-1" />
                        {p._count?.votes ?? 0}
                      </span>
                      <span className="me-2" title="Bình luận đánh giá">
                        <i className="bi bi-chat-left-text me-1" />
                        {p._count?.comments ?? 0}
                      </span>
                      <span title="Báo cáo vi phạm">
                        <i className="bi bi-flag me-1" />
                        {p._count?.reports ?? 0}
                      </span>
                    </td>
                    <td className="text-end text-nowrap">
                      <div className="d-inline-flex gap-1 justify-content-end align-items-center">
                        {isVideo && (
                          <Button
                            variant={isExpert ? 'warning' : 'outline-warning'}
                            size="sm"
                            className="rounded-3 text-dark"
                            onClick={() => handleOpenPromote(p)}
                            title={
                              isExpert
                                ? 'Quản lý / Gỡ Clip từ Chuyên gia'
                                : 'Xét duyệt đưa lên Clip từ Chuyên gia'
                            }
                          >
                            <i className="bi bi-award-fill" />
                          </Button>
                        )}
                        {p.status !== 'PUBLISHED' && (
                          <Button
                            variant="outline-success"
                            size="sm"
                            className="rounded-3"
                            onClick={() => handleUpdateStatus(p.post_id, 'PUBLISHED')}
                            title="Duyệt xuất bản"
                          >
                            <i className="bi bi-check-lg" />
                          </Button>
                        )}
                        <Button
                          variant="outline-primary"
                          size="sm"
                          className="rounded-3"
                          onClick={() => handleStartEdit(p)}
                          title="Chỉnh sửa nội dung"
                        >
                          <i className="bi bi-pencil" />
                        </Button>
                        <Button
                          variant="outline-danger"
                          size="sm"
                          className="rounded-3"
                          onClick={() => handleDeletePost(p)}
                          title={`Xóa vĩnh viễn ${p.post_type === 'BLOG' ? 'bài viết' : 'video'}`}
                          aria-label={`Xóa vĩnh viễn ${p.post_type === 'BLOG' ? 'bài viết' : 'video'}: ${title}`}
                        >
                          <i className="bi bi-trash" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </div>
      )}

      {/* Modal Admin xét duyệt đưa Video cộng đồng lên Clip từ Chuyên gia */}
      <Modal show={Boolean(promoteTarget)} onHide={() => !promoting && setPromoteTarget(null)} centered>
        <Modal.Header closeButton={!promoting} className="bg-warning-subtle border-warning-subtle">
          <Modal.Title className="fs-6 fw-bold text-dark">
            <i className="bi bi-award-fill text-warning me-2" />
            {promoteMeta?.isExpertVerified
              ? 'Quản Lý Clip Từ Chuyên Gia'
              : 'Xét Duyệt Đưa Video Lên Clip Từ Chuyên Gia'}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {promoteTarget && (
            <>
              <div className="p-3 mb-3 rounded-3 bg-light border">
                <div className="fw-bold text-dark mb-1">
                  {promoteTarget.video?.title || `Video #${promoteTarget.post_id}`}
                </div>
                <div className="small text-muted mb-2">
                  Tác giả: <strong>{promoteTarget.author?.full_name}</strong>
                </div>
                <div className="d-flex flex-wrap gap-3 small">
                  <span>
                    <i className="bi bi-heart-fill text-danger me-1" />
                    <strong>{promoteTarget._count?.votes ?? 0}</strong> lượt thích
                  </span>
                  <span>
                    <i className="bi bi-chat-left-text-fill text-success me-1" />
                    <strong>{promoteTarget._count?.comments ?? 0}</strong> bình luận đánh giá
                  </span>
                  <span>
                    <i className="bi bi-flag-fill text-secondary me-1" />
                    <strong>{promoteTarget._count?.reports ?? 0}</strong> báo cáo
                  </span>
                </div>
              </div>

              <Form.Group controlId="promote-expert-name" className="mb-3">
                <Form.Label className="small fw-semibold">
                  Chuyên gia / Đơn vị công nhận <span className="text-danger">*</span>
                </Form.Label>
                <Form.Control
                  value={expertName}
                  onChange={(e) => setExpertName(e.target.value)}
                  maxLength={120}
                  placeholder="VD: BS. Nguyễn Minh An · Viện Dinh Dưỡng"
                  disabled={promoting}
                />
              </Form.Group>

              <Form.Group controlId="promote-expert-role" className="mb-2">
                <Form.Label className="small fw-semibold">Chức danh / Chứng nhận</Form.Label>
                <Form.Select
                  value={expertRole}
                  onChange={(e) => setExpertRole(e.target.value)}
                  disabled={promoting}
                >
                  {EXPERT_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </Form.Select>
              </Form.Group>
            </>
          )}
        </Modal.Body>
        <Modal.Footer className="justify-content-between">
          {promoteMeta?.isExpertVerified ? (
            <Button
              variant="outline-danger"
              size="sm"
              className="rounded-3"
              disabled={promoting}
              onClick={() => handleSaveExpertStatus(false)}
            >
              Gỡ khỏi Clip Chuyên gia
            </Button>
          ) : (
            <span />
          )}
          <div className="d-flex gap-2">
            <Button
              variant="light"
              size="sm"
              className="rounded-3"
              disabled={promoting}
              onClick={() => setPromoteTarget(null)}
            >
              Hủy
            </Button>
            <Button
              variant="warning"
              size="sm"
              className="rounded-3 text-dark fw-semibold"
              disabled={promoting || !expertName.trim()}
              onClick={() => handleSaveExpertStatus(true)}
            >
              {promoting ? 'Đang lưu...' : promoteMeta?.isExpertVerified ? 'Lưu thay đổi' : 'Đưa lên Clip Chuyên gia'}
            </Button>
          </div>
        </Modal.Footer>
      </Modal>

      {/* Modal Chỉnh sửa bài viết / video */}
      {editingPost && (
        <PostComposer
          post={editingPost}
          user={user}
          categories={categories}
          onClose={() => setEditingPost(null)}
          onSaved={() => {
            setActionMsg(`Đã chỉnh sửa nội dung ${editingPost.post_type === 'BLOG' ? 'bài viết' : 'video'} thành công`);
            emitSyncEvent('POST_CHANGED', { postId: editingPost.post_id });
            setEditingPost(null);
            fetchPosts();
            reload?.().catch(() => {});
          }}
        />
      )}

      <AdminPagination {...pagination} />
    </div>
  );
}
