import { useState } from 'react';
import { Alert, Badge, Button, Card, Spinner } from 'react-bootstrap';
import apiClient from '../../../services/apiClient.js';

/**
 * REQ-USR-11: Auto-Summarized Recipes from Video UI
 * Lets members click "Tóm tắt công thức từ Video (AI)" directly on any community cooking video
 * to view concise structured ingredients and step-by-step text instructions.
 */
export default function VideoSummaryCard({ post }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState(null);
  const [sourceNote, setSourceNote] = useState('');
  const [copied, setCopied] = useState(false);

  async function handleSummarize() {
    if (summary) {
      setOpen((prev) => !prev);
      return;
    }

    setOpen(true);
    setLoading(true);
    setSourceNote('');

    try {
      const result = await apiClient.post('/ai/video-summary', { postId: post.post_id }, { timeout: 95000 });
      setSummary(result.data);
      setSourceNote('Đã trích công thức từ lời hướng dẫn trong video.');
    } catch (failure) {
      setSourceNote(failure.message);
    }
    setLoading(false);
  }

  async function handleCopy() {
    if (!summary) return;
    const text = [
      `Công thức: ${summary.title}`,
      `Nguyên liệu: ${summary.ingredients.join(', ')}`,
      'Các bước thực hiện:',
      ...summary.steps.map((s, i) => `${i + 1}. ${s}`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  return (
    <div className="mb-3">
      <div className="d-flex flex-wrap align-items-center gap-2">
        <Button
          type="button"
          size="sm"
          variant={open ? 'success' : 'outline-success'}
          className="rounded-pill px-3 fw-semibold"
          onClick={handleSummarize}
          disabled={loading}
        >
          {loading ? (
            <>
              <Spinner as="span" animation="border" size="sm" className="me-1" aria-hidden="true" />
              AI đang tách công thức từ video...
            </>
          ) : (
            <>
              <i className="bi bi-stars me-1" aria-hidden="true" />
              {open ? 'Ẩn tóm tắt công thức AI' : 'Tóm tắt công thức từ Video (AI)'}
            </>
          )}
        </Button>
      </div>

      {open && !summary && !loading && <Alert variant="warning">{sourceNote}</Alert>}
      {open && summary && !loading && (
        <Card className="mt-2 border-success-subtle bg-success bg-opacity-10 rounded-4">
          <Card.Body className="p-3 small">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <Badge bg="success">
                  <i className="bi bi-file-earmark-text me-1" />
                  Tóm tắt AI
                </Badge>
                <strong className="text-dark">{summary.title}</strong>

              </div>
              <Button
                type="button"
                size="sm"
                variant="light"
                className="border py-0 px-2"
                onClick={handleCopy}
              >
                <i className={`bi ${copied ? 'bi-check2' : 'bi-clipboard'} me-1`} />
                {copied ? 'Đã sao chép' : 'Sao chép'}
              </Button>
            </div>

            {sourceNote && (
              <div className="text-muted mb-2" style={{ fontSize: '0.76rem' }}>
                <i className="bi bi-soundwave me-1" />
                {sourceNote}
              </div>
            )}

            <div className="mb-2">
              <div className="fw-semibold text-dark mb-1">Nguyên liệu chính:</div>
              <div className="d-flex flex-wrap gap-1">
                {summary.ingredients.map((ing, idx) => (
                  <Badge key={idx} bg="white" text="dark" className="border fw-normal">
                    • {typeof ing === 'string' ? ing : ing.name || JSON.stringify(ing)}
                  </Badge>
                ))}
              </div>
            </div>

            <div>
              <div className="fw-semibold text-dark mb-1">Các bước thực hiện:</div>
              <ol className="mb-2 ps-3">
                {summary.steps.map((step, idx) => (
                  <li key={idx} className="mb-1 text-dark">
                    {step}
                  </li>
                ))}
              </ol>
            </div>

            {summary.tip && (
              <Alert variant="light" className="py-1.5 px-2 mb-0 border small text-secondary">
                <i className="bi bi-lightbulb-fill text-warning me-1" />
                <strong>Mẹo:</strong> {summary.tip}
              </Alert>
            )}
          </Card.Body>
        </Card>
      )}
    </div>
  );
}
