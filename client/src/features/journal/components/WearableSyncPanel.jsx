import { useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Col, Form, ProgressBar, Row, Spinner } from 'react-bootstrap';
import {
  WEARABLE_PROVIDERS,
  buildSyncedSnapshot,
  evaluateCalorieAdjustment,
  loadWearableState,
  saveWearableState,
} from '../utils/wearableSync.js';

/**
 * REQ-USR-12 (Optional): Wearable / Health App Integration UI
 * Syncs Apple Health / Google Fit / Wearable activity metrics, compares actual FoodDiary
 * intake against AI calorie targets, and provides real-time meal adjustment recommendations.
 */
export default function WearableSyncPanel({
  userId,
  date,
  actualIntake = 0,
  targetCalories = 1800,
  onAcceptAdjustment,
}) {
  const [state, setState] = useState(() => loadWearableState(userId));
  const [syncing, setSyncing] = useState(false);
  const [activityLevel, setActivityLevel] = useState('1');
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    setState(loadWearableState(userId));
  }, [userId]);

  const activeProvider = useMemo(
    () => WEARABLE_PROVIDERS.find((p) => p.id === state?.providerId) || null,
    [state?.providerId],
  );

  const evaluation = useMemo(() => {
    if (!state?.connected) return null;
    return evaluateCalorieAdjustment({
      actualIntake,
      targetCalories,
      activeBurn: state.activeCaloriesBurned || 0,
    });
  }, [state, actualIntake, targetCalories]);

  function handleConnect(providerId) {
    setSyncing(true);
    setStatusMsg('');
    setTimeout(() => {
      const snapshot = buildSyncedSnapshot(providerId, date, Number(activityLevel) || 1);
      saveWearableState(userId, snapshot);
      setState(snapshot);
      setSyncing(false);
      const name = WEARABLE_PROVIDERS.find((p) => p.id === providerId)?.name || providerId;
      setStatusMsg(`Đã kết nối & đồng bộ dữ liệu sức khỏe từ ${name}.`);
    }, 350);
  }

  function handleSyncNow() {
    if (!state?.providerId) return;
    handleConnect(state.providerId);
  }

  function handleDisconnect() {
    saveWearableState(userId, null);
    setState(null);
    setStatusMsg('Đã ngắt kết nối ứng dụng sức khỏe / thiết bị đeo.');
  }

  return (
    <section
      className="bg-white border rounded-4 p-3 p-md-4 mb-4 shadow-sm"
      aria-labelledby="wearable-sync-title"
    >
      <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3">
        <div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <h2 id="wearable-sync-title" className="h6 fw-bold mb-0 text-dark">
              <i className="bi bi-smartwatch text-success me-2" aria-hidden="true" />
              Đồng Bộ Thiết Bị Đeo &amp; Ứng Dụng Sức Khỏe
            </h2>
            <Badge bg={state?.connected ? 'success' : 'secondary'} pill>
              {state?.connected ? `Đã kết nối · ${activeProvider?.name}` : 'Chưa kết nối'}
            </Badge>
          </div>
          <p className="text-muted small mb-0 mt-1">
            Kết nối Apple Health, Google Fit hoặc đồng hồ thông minh để so sánh calo thực tế với thực đơn AI và điều chỉnh bữa ăn theo thời gian thực.
          </p>
        </div>

        {state?.connected && (
          <div className="d-flex align-items-center gap-2 flex-wrap">
            <Form.Select
              size="sm"
              style={{ width: 175 }}
              aria-label="Cường độ vận động đồng bộ"
              value={activityLevel}
              onChange={(e) => setActivityLevel(e.target.value)}
              disabled={syncing}
            >
              <option value="0.75">Ngày vận động nhẹ</option>
              <option value="1">Ngày vận động chuẩn</option>
              <option value="1.4">Ngày tập luyện cường độ cao</option>
            </Form.Select>
            <Button size="sm" variant="success" onClick={handleSyncNow} disabled={syncing}>
              {syncing ? (
                <>
                  <Spinner as="span" animation="border" size="sm" className="me-1" />
                  Đang đồng bộ...
                </>
              ) : (
                <>
                  <i className="bi bi-arrow-repeat me-1" /> Đồng bộ ngay
                </>
              )}
            </Button>
            <Button size="sm" variant="outline-secondary" onClick={handleDisconnect} disabled={syncing}>
              Ngắt kết nối
            </Button>
          </div>
        )}
      </div>

      {statusMsg && (
        <Alert variant="success" dismissible onClose={() => setStatusMsg('')} className="py-2 small mb-3">
          <i className="bi bi-check-circle-fill me-2" />
          {statusMsg}
        </Alert>
      )}

      {!state?.connected ? (
        <Row className="g-2">
          {WEARABLE_PROVIDERS.map((provider) => (
            <Col xs={12} md={4} key={provider.id}>
              <div className="border rounded-3 p-3 h-100 d-flex flex-column justify-content-between bg-light-subtle">
                <div className="d-flex align-items-center gap-2 mb-2">
                  <i className={`bi ${provider.icon} fs-4 text-${provider.accent}`} aria-hidden="true" />
                  <div>
                    <div className="fw-bold small text-dark">{provider.name}</div>
                    <div className="text-muted" style={{ fontSize: '0.76rem' }}>
                      {provider.desc}
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline-success"
                  className="w-100 mt-2 fw-semibold"
                  disabled={syncing}
                  onClick={() => handleConnect(provider.id)}
                >
                  <i className="bi bi-link-45deg me-1" /> Kết nối {provider.name}
                </Button>
              </div>
            </Col>
          ))}
        </Row>
      ) : (
        <>
          <Row className="g-2 mb-3">
            <Col xs={6} lg={3}>
              <div className="p-2.5 rounded-3 bg-light border h-100">
                <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                  Số bước chân
                </div>
                <div className="fs-5 fw-bold text-dark">{state.steps.toLocaleString('vi-VN')}</div>
                <div className="text-muted" style={{ fontSize: '0.74rem' }}>
                  {state.activeMinutes} phút vận động
                </div>
              </div>
            </Col>
            <Col xs={6} lg={3}>
              <div className="p-2.5 rounded-3 bg-light border h-100">
                <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                  Calo đốt vận động
                </div>
                <div className="fs-5 fw-bold text-danger">+{state.activeCaloriesBurned} kcal</div>
                <div className="text-muted" style={{ fontSize: '0.74rem' }}>
                  Nhịp tim nghỉ: {state.restingHeartRate} bpm
                </div>
              </div>
            </Col>
            <Col xs={6} lg={3}>
              <div className="p-2.5 rounded-3 bg-light border h-100">
                <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                  Mục tiêu sau hiệu chỉnh
                </div>
                <div className="fs-5 fw-bold text-success">{evaluation.adjustedTarget.toLocaleString('vi-VN')} kcal</div>
                <div className="text-muted" style={{ fontSize: '0.74rem' }}>
                  Gốc {targetCalories || 1800} + {state.activeCaloriesBurned} vận động
                </div>
              </div>
            </Col>
            <Col xs={6} lg={3}>
              <div className="p-2.5 rounded-3 bg-light border h-100">
                <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                  So sánh thực tế nạp
                </div>
                <div className="fs-5 fw-bold text-primary">
                  {Math.round((actualIntake / Math.max(1, evaluation.adjustedTarget)) * 100)}%
                </div>
                <ProgressBar
                  now={Math.min(100, Math.round((actualIntake / Math.max(1, evaluation.adjustedTarget)) * 100))}
                  variant={evaluation.variant === 'warning' ? 'warning' : 'success'}
                  style={{ height: 6 }}
                  className="mt-1"
                />
              </div>
            </Col>
          </Row>

          <Alert variant={evaluation.variant} className="mb-0 rounded-3 small">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-2">
              <div>
                <div className="fw-bold mb-1">
                  <i className="bi bi-stars me-1" />
                  Đề xuất điều chỉnh thực đơn theo thời gian thực · <Badge bg={evaluation.variant} text={evaluation.variant === 'warning' ? 'dark' : undefined}>{evaluation.badge}</Badge>
                </div>
                <div>{evaluation.summary}</div>
                {evaluation.suggestedMeal && (
                  <div className="mt-1 fw-semibold">
                    Gợi ý: {evaluation.suggestedMeal.name} (~{evaluation.suggestedMeal.calories} kcal)
                  </div>
                )}
              </div>
              {evaluation.suggestedMeal && typeof onAcceptAdjustment === 'function' && (
                <Button
                  size="sm"
                  variant="success"
                  className="flex-shrink-0"
                  onClick={() => onAcceptAdjustment('snack', evaluation.suggestedMeal)}
                >
                  <i className="bi bi-plus-circle me-1" /> Ghi vào Nhật ký
                </Button>
              )}
            </div>
            <div className="text-muted mt-2" style={{ fontSize: '0.74rem' }}>
              Đồng bộ lần cuối lúc {new Date(state.lastSyncedAt).toLocaleTimeString('vi-VN')} (Ngày {state.syncedDate})
            </div>
          </Alert>
        </>
      )}
    </section>
  );
}
