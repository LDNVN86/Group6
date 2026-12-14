// client/src/features/admin/components/AdminModerationActionModal.jsx
import { Modal, Button, Form, Spinner, Alert, Badge } from 'react-bootstrap';

export default function AdminModerationActionModal({
  actionItem,
  notes,
  setNotes,
  onClose,
  onConfirm,
  submitting = false,
  error = '',
}) {
  if (!actionItem) return null;
  const isApprove = actionItem.action === 'APPROVE';

  return (
    <Modal show={!!actionItem} onHide={submitting ? undefined : onClose} centered>
      <Modal.Header closeButton={!submitting}>
        <Modal.Title className="fs-5 fw-bold d-flex align-items-center gap-2">
          <i className={`bi ${isApprove ? 'bi-check-circle-fill text-success' : 'bi-shield-x text-danger'}`} />
          <span>{isApprove ? 'Phê duyệt & Khôi phục nội dung' : 'Xác nhận gỡ bỏ nội dung vi phạm'}</span>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {error && (
          <Alert variant="danger" className="py-2 small rounded-3 mb-3">
            <i className="bi bi-exclamation-triangle me-2" />
            {error}
          </Alert>
        )}

        <div className="d-flex align-items-center gap-2 mb-2 small">
          <Badge bg="dark">{actionItem.postType || actionItem.type}</Badge>
          <span>
            Quyết định:{' '}
            <strong className={isApprove ? 'text-success' : 'text-danger'}>
              {isApprove ? 'PHÊ DUYỆT (KHÔI PHỤC HIỂN THỊ)' : 'XÁC NHẬN GỠ BỎ (ẨN KHỎI CỘNG ĐỒNG)'}
            </strong>
          </span>
        </div>

        <div className="p-2.5 border rounded-3 bg-light small mb-3">
          <div className="fw-semibold text-dark mb-1">{actionItem.title}</div>
          {actionItem.content && actionItem.content !== actionItem.title && (
            <div className="text-secondary text-break">{actionItem.content}</div>
          )}
        </div>

        {!!actionItem.reasons?.length && (
          <div className="p-2 rounded-3 bg-danger bg-opacity-10 border border-danger-subtle small mb-3">
            <div className="fw-semibold text-danger mb-1">
              <i className="bi bi-robot me-1" />
              Lý do AI gắn cờ
              {typeof actionItem.confidence === 'number' && ` (${Math.round(actionItem.confidence * 100)}%)`}:
            </div>
            <ul className="mb-0 ps-3 text-danger">
              {actionItem.reasons.map((reason, idx) => (
                <li key={idx}>{reason}</li>
              ))}
            </ul>
          </div>
        )}

        <Form.Group controlId="moderationNotesInput">
          <Form.Label className="small fw-semibold">
            Ghi chú xử lý của Quản trị viên (lưu vào nhật ký kiểm duyệt):
          </Form.Label>
          <Form.Control
            as="textarea"
            rows={3}
            maxLength={500}
            className="rounded-3"
            placeholder={
              isApprove
                ? 'VD: Đã kiểm tra thực tế, nội dung chia sẻ công thức chay hợp lệ, không vi phạm...'
                : 'VD: Xác nhận nội dung quảng cáo spam / ngôn từ công kích, tiến hành gỡ bỏ...'
            }
            value={notes}
            disabled={submitting}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Form.Group>
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" size="sm" className="rounded-3" onClick={onClose} disabled={submitting}>
          Hủy bỏ
        </Button>
        <Button
          variant={isApprove ? 'success' : 'danger'}
          size="sm"
          className="rounded-3 fw-semibold"
          onClick={onConfirm}
          disabled={submitting}
        >
          {submitting ? (
            <>
              <Spinner as="span" animation="border" size="sm" role="status" aria-hidden="true" className="me-1" />
              Đang xử lý...
            </>
          ) : isApprove ? (
            'Phê duyệt & Khôi phục'
          ) : (
            'Xác nhận gỡ bỏ'
          )}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
