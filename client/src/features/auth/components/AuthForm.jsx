// D:/SWP391/SWP391/client/src/features/auth/components/AuthForm.jsx
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Card, Col, Container, Form, InputGroup, Row, Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router';
import AuthHeader from './AuthHeader.jsx';
import { useDatabase } from '../../../hooks/useDatabase.js';
import { authService } from '../../../services/authService.js';
import { dietOptions as fallbackDietOptions, saveDiet } from '../../../utils/dietSelection.js';
import { getSessionSnapshot, setSession } from '../../../utils/session.js';
import { emitSyncEvent } from '../../../utils/syncEvents.js';
import { getAuthDestination } from '../utils/authRedirect.js';
import { loginSchema, registrationSchema } from '../utils/authValidation.js';

const DIET_ICONS = {
  1: 'leaf',
  2: 'cup-straw',
  3: 'egg',
  4: 'egg-fried',
  5: 'flower1',
  6: 'compass',
  7: 'heart-pulse',
};

function friendlyError(error) {
  const raw = error?.message || '';
  try {
    const details = JSON.parse(raw);
    if (Array.isArray(details)) {
      const first = details[0];
      if (first?.path?.includes('email')) return 'Email chưa đúng định dạng. Vui lòng kiểm tra lại.';
      if (first?.path?.includes('password')) return 'Vui lòng kiểm tra lại mật khẩu.';
      return first?.message || 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.';
    }
  } catch { /* The service returned a regular user-facing message. */ }
  if (raw.includes('ZodError') || raw.startsWith('[')) return 'Thông tin chưa hợp lệ. Vui lòng kiểm tra lại.';
  return raw || 'Không thể đăng nhập lúc này. Vui lòng thử lại.';
}

export default function AuthForm({ isRegister = false }) {
  const { data } = useDatabase();
  const availableDiets = Array.isArray(data?.diets) && data.diets.length > 0 ? data.diets : fallbackDietOptions;
  const [selectedDietId, setSelectedDietId] = useState('');
  const [dietError, setDietError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState('');
  const inFlight = useRef(false);
  const navigate = useNavigate();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(isRegister ? registrationSchema : loginSchema),
    defaultValues: { email: '', password: '', full_name: '', remember: false, agreement: false },
  });

  async function submit(values) {
    if (inFlight.current) return;
    if (isRegister && !selectedDietId) {
      setDietError('Vui lòng chọn kiểu ăn chay của bạn.');
      return;
    }
    inFlight.current = true;
    setMessage('');
    setDietError('');
    const snapshot = getSessionSnapshot();
    try {
      const payload = {
        email: values.email,
        password: values.password,
        ...(isRegister ? { full_name: values.full_name } : {}),
      };
      const result = isRegister ? await authService.register(payload) : await authService.login(payload);
      let user = result?.user || result?.data?.user;
      const token = result?.token || result?.data?.token;
      if (snapshot.identityRevision !== getSessionSnapshot().identityRevision) return;
      if (!token || !user) throw new Error('Phản hồi đăng nhập không hợp lệ. Vui lòng thử lại.');
      setSession({ token, user }, { remember: Boolean(values.remember) });

      if (isRegister && selectedDietId) {
        const chosenDiet = availableDiets.find((item) => item.diet_type_id === selectedDietId);
        if (chosenDiet) {
          saveDiet(chosenDiet, availableDiets);
          const isStoredInDb = (data?.diets || []).some((item) => item.diet_type_id === chosenDiet.diet_type_id);
          if (isStoredInDb) {
            try {
              const updated = await authService.updateMe({
                health_profile: { diet_type_id: chosenDiet.diet_type_id },
              });
              const nextUser = updated?.data?.user || updated?.user;
              if (nextUser) {
                user = nextUser;
                setSession({ token, user }, { remember: Boolean(values.remember) });
                emitSyncEvent('USER_CHANGED', { userId: user.user_id });
              }
            } catch {
              // Không chặn điều hướng nếu cập nhật hồ sơ chậm; người dùng vẫn có thể chỉnh ở Hồ sơ.
            }
          }
        }
      }

      navigate(getAuthDestination({ user, isRegister }), { replace: true });
    } catch (error) {
      setMessage(friendlyError(error));
    } finally {
      inFlight.current = false;
    }
  }

  async function submitForm(event) {
    setMessage('');
    if (isRegister && !selectedDietId) {
      setDietError('Vui lòng chọn kiểu ăn chay của bạn.');
    }
    try {
      await handleSubmit(
        submit,
        () => setMessage('Vui lòng kiểm tra lại thông tin đăng ký và mật khẩu.'),
      )(event);
    } catch (error) {
      // Keep validation failures visible in the form instead of leaving them in the console.
      setMessage(friendlyError(error));
    }
  }

  return (
    <Container as="main" id="main-content" tabIndex={-1} className="cx-auth-page min-vh-100 d-flex align-items-center py-5">
      <Row className="justify-content-center w-100 g-0">
        <Col xs={12} sm={10} md={isRegister ? 10 : 8} lg={isRegister ? 8 : 6} xl={isRegister ? 6 : 5}>
          <Card as="section" className="border-0 rounded-4 shadow-lg overflow-hidden">
            <AuthHeader isRegister={isRegister} />
            <Card.Body className="p-4">
              <Form onSubmit={submitForm} noValidate aria-busy={isSubmitting} onChange={() => setMessage('')}>
                <fieldset disabled={isSubmitting}>
                  <legend className="visually-hidden">Thông tin tài khoản</legend>
                  {isRegister && (
                    <Form.Group controlId="fullName" className="mb-4">
                      <Form.Label className="small fw-semibold">Họ và tên</Form.Label>
                      <Form.Control
                        type="text"
                        autoComplete="name"
                        maxLength={255}
                        required
                        {...register('full_name')}
                        isInvalid={Boolean(errors.full_name)}
                        aria-invalid={Boolean(errors.full_name)}
                        aria-describedby={errors.full_name ? 'full-name-error' : undefined}
                      />
                      {errors.full_name && (
                        <Form.Control.Feedback type="invalid" id="full-name-error" role="alert">
                          {errors.full_name.message}
                        </Form.Control.Feedback>
                      )}
                    </Form.Group>
                  )}

                  <Form.Group controlId="account" className="mb-4">
                    <Form.Label className="small fw-semibold">Email</Form.Label>
                    <Form.Control
                      type="email"
                      autoComplete={isRegister ? 'email' : 'username'}
                      maxLength={255}
                      required
                      {...register('email')}
                      isInvalid={Boolean(errors.email)}
                      aria-invalid={Boolean(errors.email)}
                      aria-describedby={errors.email ? 'account-error' : undefined}
                    />
                    {errors.email && (
                      <Form.Control.Feedback type="invalid" id="account-error" role="alert">
                        {errors.email.message}
                      </Form.Control.Feedback>
                    )}
                  </Form.Group>

                  <Form.Group controlId="password" className="mb-4">
                    <Form.Label className="small fw-semibold">Mật khẩu</Form.Label>
                    <InputGroup>
                      <Form.Control
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={isRegister ? 'new-password' : 'current-password'}
                        minLength={isRegister ? 8 : undefined}
                        maxLength={128}
                        required
                        {...register('password')}
                        isInvalid={Boolean(errors.password)}
                        aria-invalid={Boolean(errors.password)}
                        aria-describedby={errors.password ? 'password-error' : undefined}
                      />
                      <Button
                        type="button"
                        variant="outline-secondary"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                        aria-pressed={showPassword}
                      >
                        <i className={showPassword ? 'bi bi-eye-slash' : 'bi bi-eye'} aria-hidden="true" />
                      </Button>
                    </InputGroup>
                    {errors.password && (
                      <div className="invalid-feedback d-block" id="password-error" role="alert">
                        {errors.password.message}
                      </div>
                    )}
                    {!isRegister && (
                      <div className="d-flex justify-content-end mt-2">
                        <Link to="/quen-mat-khau" className="small text-success text-decoration-none">
                          Quên mật khẩu?
                        </Link>
                      </div>
                    )}
                  </Form.Group>

                  {isRegister && (
                    <div className="mb-4" role="radiogroup" aria-labelledby="register-diet-heading">
                      <div className="d-flex justify-content-between align-items-baseline mb-2">
                        <Form.Label id="register-diet-heading" className="small fw-semibold mb-0">
                          Chọn kiểu ăn chay của bạn
                        </Form.Label>
                        <span className="text-muted" style={{ fontSize: '0.78rem' }}>
                          Có thể đổi lại sau trong Hồ sơ
                        </span>
                      </div>
                      <div className="row g-2">
                        {availableDiets.map((diet) => {
                          const isSelected = selectedDietId === diet.diet_type_id;
                          return (
                            <div className="col-12 col-sm-6" key={diet.diet_type_id}>
                              <label
                                className={`diet-option d-block p-3 rounded-3 border h-100 ${
                                  isSelected ? 'is-selected border-success bg-success bg-opacity-10' : 'border-light-subtle bg-light bg-opacity-50'
                                }`}
                                style={{ cursor: 'pointer' }}
                              >
                                <div className="d-flex justify-content-between align-items-center mb-1">
                                  <span className="d-inline-flex align-items-center gap-2 fw-bold small text-dark">
                                    <i
                                      className={`bi bi-${DIET_ICONS[diet.diet_type_id] || 'leaf'} text-success`}
                                      aria-hidden="true"
                                    />
                                    {diet.name}
                                  </span>
                                  <input
                                    type="radio"
                                    name="registerDietType"
                                    value={diet.diet_type_id}
                                    checked={isSelected}
                                    onChange={() => {
                                      setSelectedDietId(diet.diet_type_id);
                                      setDietError('');
                                    }}
                                    className="form-check-input mt-0"
                                  />
                                </div>
                                {diet.description && (
                                  <span className="d-block text-secondary" style={{ fontSize: '0.78rem', lineHeight: 1.45 }}>
                                    {diet.description}
                                  </span>
                                )}
                              </label>
                            </div>
                          );
                        })}
                      </div>
                      {dietError && (
                        <div className="invalid-feedback d-block mt-1" role="alert">
                          {dietError}
                        </div>
                      )}
                    </div>
                  )}

                  <Form.Check
                    id="agreement"
                    className="mb-4 small text-secondary"
                    type="checkbox"
                    required={isRegister}
                    {...register(isRegister ? 'agreement' : 'remember')}
                    isInvalid={Boolean(errors.agreement)}
                    label={
                      isRegister ? (
                        <>
                          Tôi đồng ý với <Link to="/dieu-khoan" className="text-success">Điều khoản dịch vụ</Link>
                          {' & '}
                          <Link to="/chinh-sach-bao-mat" className="text-success">Chính sách bảo mật</Link>
                        </>
                      ) : (
                        'Ghi nhớ đăng nhập'
                      )
                    }
                  />
                  {errors.agreement && (
                    <p role="alert" className="small text-danger">
                      {errors.agreement.message}
                    </p>
                  )}
                  {message && <Alert variant="danger" className="small">{message}</Alert>}
                  <Button type="submit" disabled={isSubmitting} variant="success" className="bg-gradient w-100 py-3 rounded-3 fw-semibold shadow-sm">
                    {isSubmitting && <Spinner animation="border" size="sm" className="me-2" aria-hidden="true" />}
                    <span role="status">{isSubmitting ? 'Đang xử lý…' : isRegister ? 'Đăng Ký Tài Khoản' : 'Đăng Nhập Ngay'}</span>
                  </Button>
                </fieldset>
              </Form>
            </Card.Body>
            <Card.Footer className="text-center bg-success bg-opacity-10 p-3 small">
              Trở về <Link to="/" className="text-success fw-semibold text-decoration-none">Trang chủ Cộng Đồng Chay Xanh</Link>
            </Card.Footer>
          </Card>
        </Col>
      </Row>
    </Container>
  );
}
