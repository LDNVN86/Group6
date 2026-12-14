// client/src/features/admin/components/AdminAiModerationTable.jsx
import { Badge, Button, Table } from 'react-bootstrap';

const SEVERITY_BADGE = {
  HIGH: { bg: 'danger', label: 'Mức cao (HIGH)' },
  MEDIUM: { bg: 'warning', text: 'dark', label: 'Trung bình (MEDIUM)' },
  LOW: { bg: 'info', text: 'dark', label: 'Thấp (LOW)' },
};

const REVIEW_STATUS_BADGE = {
  PENDING_REVIEW: { bg: 'warning', text: 'dark', label: 'Chờ Admin duyệt' },
  APPROVED: { bg: 'success', label: 'Đã khôi phục' },
  REMOVED: { bg: 'danger', label: 'Đã gỡ bỏ' },
  ESCALATED: { bg: 'secondary', label: 'Chuyển xử lý' },
};

function statusLabel(item) {
  const job = item.moderation;
  if (job?.status === 'FAILED') return 'Kiểm tra gặp lỗi';
  if (job?.status === 'PENDING' || job?.status === 'PROCESSING') return 'Đang kiểm duyệt';
  if (job?.result?.decision === 'REVIEW' && job.applied) return 'AI đề nghị xem xét';
  return 'AI gắn cờ vi phạm';
}

export default function AdminAiModerationTable({ items, entityType, onAction }) {
  const isPost = entityType === 'POST';

  const triggerAction = (item, action) => {
    const title = isPost ? item.blog?.title || item.video?.title || `Bài #${item.post_id}` : item.content;
    const reasons = item.moderation?.reasons || (item.moderation?.result?.reason ? [item.moderation.result.reason] : []);
    onAction({
      jobId: item.jobId || item.moderation?.jobId,
      type: entityType,
      id: isPost ? item.post_id : item.comment_id,
      postType: isPost ? item.post_type : 'COMMENT',
      action,
      title,
      content: isPost ? item.blog?.content || item.video?.transcript || '' : item.content,
      reasons,
      severity: item.moderation?.severity,
      confidence: item.moderation?.confidence,
      contentVersion: item.moderationVersion,
    });
  };

  return (
    <section className="admin-card mb-4 overflow-hidden">
      <div className="admin-card-header bg-white py-3 d-flex justify-content-between align-items-center">
        <h5 className="h6 fw-bold mb-0">
          <i className={`bi ${isPost ? 'bi-journal-richtext' : 'bi-chat-left-text'} text-success me-2`} />
          {isPost ? 'Bài viết Blog & Video' : 'Bình luận'} bị AI gắn cờ ({items.length})
        </h5>
      </div>

      {!items.length ? (
        <p className="p-3 text-secondary small mb-0">
          Không có {isPost ? 'bài viết/video' : 'bình luận'} nào khớp bộ lọc hiện tại.
        </p>
      ) : (
        <Table responsive hover className="mb-0 align-middle admin-table">
          <thead>
            <tr>
              <th>Nội dung &amp; Phân loại</th>
              <th>Tác giả</th>
              <th>Cảnh báo từ AI</th>
              <th>Trạng thái</th>
              <th className="text-end">Quyết định Admin</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => {
              const title = isPost ? item.blog?.title || item.video?.title : null;
              const bodyText = isPost ? item.blog?.content || item.video?.transcript : item.content;
              const mod = item.moderation || {};
              const sev = SEVERITY_BADGE[mod.severity] || null;
              const reviewMeta = REVIEW_STATUS_BADGE[mod.reviewStatus] || REVIEW_STATUS_BADGE.PENDING_REVIEW;
              const isPending = !mod.reviewStatus || mod.reviewStatus === 'PENDING_REVIEW';
              const reasons = mod.reasons?.length
                ? mod.reasons
                : mod.result?.reason
                  ? [mod.result.reason]
                  : [];

              return (
                <tr key={item.jobId || (isPost ? item.post_id : item.comment_id)}>
                  <td className="text-break" style={{ maxWidth: 320 }}>
                    <div className="d-flex align-items-center gap-1 mb-1 flex-wrap">
                      <Badge bg={isPost ? (item.post_type === 'VIDEO' ? 'info' : 'primary') : 'dark'}>
                        {isPost ? item.post_type || 'BLOG' : 'COMMENT'}
                      </Badge>
                      <span className="text-muted" style={{ fontSize: '0.75rem' }}>
                        #{isPost ? item.post_id : item.comment_id}
                      </span>
                    </div>
                    {title && <strong className="d-block mb-1 small text-dark">{title}</strong>}
                    <p className="small mb-1 text-secondary">{bodyText}</p>
                    {!isPost && (item.post?.blog?.title || item.post?.video?.title) && (
                      <p className="text-muted mb-0" style={{ fontSize: '0.75rem' }}>
                        Thuộc bài: {item.post?.blog?.title || item.post?.video?.title}
                      </p>
                    )}
                  </td>

                  <td className="small">
                    <div className="fw-semibold text-dark">
                      {(isPost ? item.author : item.user)?.full_name || 'Chưa có tên hiển thị'}
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                      {(isPost ? item.author : item.user)?.email || ''}
                    </div>
                  </td>

                  <td className="text-break" style={{ maxWidth: 300 }}>
                    <div className="d-flex flex-wrap align-items-center gap-1 mb-1">
                      {sev ? (
                        <Badge bg={sev.bg} text={sev.text}>
                          {sev.label}
                        </Badge>
                      ) : (
                        <Badge bg={mod.status === 'FAILED' ? 'warning' : 'secondary'} text={mod.status === 'FAILED' ? 'dark' : undefined}>
                          {statusLabel(item)}
                        </Badge>
                      )}
                      {typeof mod.confidence === 'number' && (
                        <Badge bg="light" text="dark" className="border">
                          Độ tin cậy: {Math.round(mod.confidence * 100)}%
                        </Badge>
                      )}
                    </div>

                    {!!mod.categories?.length && (
                      <div className="d-flex flex-wrap gap-1 mb-1">
                        {mod.categories.map((cat) => (
                          <span key={cat} className="badge bg-danger bg-opacity-10 text-danger border border-danger-subtle fw-normal">
                            {cat}
                          </span>
                        ))}
                      </div>
                    )}

                    {reasons.length > 0 ? (
                      <ul className="small ps-3 mb-0 text-danger">
                        {reasons.map((reason, idx) => (
                          <li key={idx}>{reason}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="small text-muted mb-0">
                        {mod.errorMessage || 'Nội dung đang chờ quản trị viên xác minh.'}
                      </p>
                    )}

                    {!!mod.result?.evidence?.length && (
                      <ul className="small ps-3 mb-0 mt-1 text-muted" aria-label="Bằng chứng trong nội dung">
                        {mod.result.evidence.map((quote, index) => (
                          <li key={index} className="text-break">
                            “{quote}”
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>

                  <td>
                    <Badge bg={reviewMeta.bg} text={reviewMeta.text}>
                      {reviewMeta.label}
                    </Badge>
                    {mod.reviewedNote && (
                      <div className="text-muted fst-italic mt-1" style={{ fontSize: '0.75rem' }}>
                        Ghi chú: {mod.reviewedNote}
                      </div>
                    )}
                  </td>

                  <td className="text-end">
                    <div className="d-inline-flex gap-1 flex-wrap justify-content-end">
                      <Button
                        size="sm"
                        variant="outline-success"
                        className="rounded-3"
                        disabled={!isPending && mod.reviewStatus === 'APPROVED'}
                        onClick={() => triggerAction(item, 'APPROVE')}
                      >
                        <i className="bi bi-check2-circle me-1" />
                        Phê duyệt (Khôi phục)
                      </Button>
                      <Button
                        size="sm"
                        variant="outline-danger"
                        className="rounded-3"
                        disabled={!isPending && mod.reviewStatus === 'REMOVED'}
                        onClick={() => triggerAction(item, 'REJECT')}
                      >
                        <i className="bi bi-trash me-1" />
                        Xác nhận gỡ bỏ
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </section>
  );
}
