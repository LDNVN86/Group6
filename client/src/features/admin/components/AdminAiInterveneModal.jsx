// client/src/features/admin/components/AdminAiInterveneModal.jsx
import { useEffect, useState } from 'react';
import { Modal, Button, Form, Alert } from 'react-bootstrap';
import { adminService } from '../../../services/adminService.js';
import { emitSyncEvent } from '../../../utils/syncEvents.js';

const PRESET_MODELS = [
  { value: 'gemini-2.0-flash', label: 'Google Gemini 2.0 Flash (Chatbot & Thực đơn)' },
  { value: 'moderation-guard-v1', label: 'ChayXanh Guard v1 (Kiểm duyệt tự động)' },
  { value: 'deepseek-chat', label: 'DeepSeek Chat (Tư vấn Dinh dưỡng & Kiểm duyệt)' },
  { value: 'recommendation-engine', label: 'Recommendation Engine (Gợi ý món & quán chay)' },
];

export default function AdminAiInterveneModal({
  show,
  onHide,
  onSuccess,
  defaultLog = null,
  defaultModel = null,
}) {
  const [modelName, setModelName] = useState('gemini-2.0-flash');
  const [action, setAction] = useState('SPAM_DETECTION');
  const [correctionType, setCorrectionType] = useState('Phát hiện spam nhầm');
  const [feedback, setFeedback] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!show) return;
    const resolvedModel =
      defaultLog?.modelName || defaultLog?.model_name || defaultModel?.modelName || defaultModel?.name || 'gemini-2.0-flash';
    setModelName(resolvedModel);
    setAction(defaultLog?.action || 'SPAM_DETECTION');
    setFeedback('');
    setError('');
  }, [show, defaultLog, defaultModel]);

  const modelOptions = PRESET_MODELS.some((m) => m.value === modelName)
    ? PRESET_MODELS
    : [{ value: modelName, label: `${modelName} (Đang chọn)` }, ...PRESET_MODELS];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!feedback.trim()) return;

    setSubmitting(true);
    setError('');
    try {
      await adminService.interveneAi({
        logId: defaultLog?.logId || defaultLog?.log_id || null,
        modelName,
        action,
        correctionType,
        feedback: feedback.trim(),
      });
      emitSyncEvent('AI_CHANGED');
      onSuccess?.('Đã lưu thông tin can thiệp thủ công kết quả AI thành công');
      onHide();
    } catch (err) {
      setError(err.message || 'Không thể gửi can thiệp thủ công');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal show={show} onHide={onHide} centered>
      <Form onSubmit={handleSubmit}>
        <Modal.Header closeButton>
          <Modal.Title className="fs-5 fw-bold text-dark">
            <i className="bi bi-tools me-2 text-warning" />
            Can Thiệp Thủ Công Kết Quả AI
          </Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error && <Alert variant="danger" className="py-2 small rounded-3">{error}</Alert>}

          {defaultLog && (
            <div className="p-2 mb-3 rounded-3 bg-light border small">
              Đang can thiệp bản ghi <strong>#{defaultLog.logId ?? defaultLog.log_id}</strong> ({defaultLog.action})
            </div>
          )}

          <Form.Group className="mb-3" controlId="aiInterveneModel">
            <Form.Label className="small fw-semibold">Mô hình AI can thiệp</Form.Label>
            <Form.Select className="rounded-3" value={modelName} onChange={(e) => setModelName(e.target.value)}>
              {modelOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3" controlId="aiInterveneAction">
            <Form.Label className="small fw-semibold">Tác vụ AI cần can thiệp</Form.Label>
            <Form.Select className="rounded-3" value={action} onChange={(e) => setAction(e.target.value)}>
              <option value="SPAM_DETECTION">Kiểm duyệt Spam & Nội dung vi phạm (SPAM_DETECTION)</option>
              <option value="CHAT_NUTRITION">Tư vấn dinh dưỡng Chatbot (CHAT_NUTRITION)</option>
              <option value="MEAL_PLANNER_GENERATE">Lập thực đơn tuần AI (MEAL_PLANNER_GENERATE)</option>
              <option value="RECOMMENDATION">Gợi ý món ăn & quán chay (RECOMMENDATION)</option>
              <option value="MANUAL_OVERRIDE">Ghi đè tham số / Can thiệp thủ công (MANUAL_OVERRIDE)</option>
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3" controlId="aiInterveneType">
            <Form.Label className="small fw-semibold">Phân loại sai lệch phát hiện</Form.Label>
            <Form.Select className="rounded-3" value={correctionType} onChange={(e) => setCorrectionType(e.target.value)}>
              <option value="Phát hiện spam nhầm">Phát hiện spam nhầm (Bình luận bị gắn cờ oan)</option>
              <option value="Bỏ lọt nội dung độc hại">Bỏ lọt nội dung quảng cáo / lừa đảo</option>
              <option value="Sai lệch thông số dinh dưỡng">Sai lệch thông số calo / đạm thực vật</option>
              <option value="Gợi ý món vi phạm chế độ ăn">Gợi ý món không đúng chế độ ăn chay</option>
              <option value="Vô hiệu hóa / Khôi phục mô hình">Vô hiệu hóa / Khôi phục mô hình</option>
              <option value="Khác">Sai lệch khác</option>
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3" controlId="aiInterveneFeedback">
            <Form.Label className="small fw-semibold">Ghi chú điều chỉnh / Hướng dẫn khắc phục</Form.Label>
            <Form.Control
              as="textarea"
              rows={4}
              className="rounded-3"
              placeholder="VD: Cần bỏ gắn cờ cụm từ 'trà thảo mộc', bổ sung kiểm tra dị ứng đậu phộng cho thực đơn..."
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              required
            />
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" size="sm" className="rounded-3" onClick={onHide} disabled={submitting}>
            Hủy bỏ
          </Button>
          <Button variant="warning" size="sm" className="rounded-3 text-dark fw-semibold" type="submit" disabled={submitting}>
            {submitting ? 'Đang lưu...' : 'Lưu can thiệp'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
