import { useState } from 'react';
import { Alert, Badge, Button, Card, Col, Container, Form, InputGroup, Row } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router';
import AuthHeader from '../features/auth/components/AuthHeader.jsx';
import { DEMO_ACCOUNTS, useDatabase } from '../hooks/useDatabase.js';

export default function LoginPage({ isRegister = false }) {
  const { user, loginWithCredentials, registerMockMember, logout } = useDatabase();
  const navigate = useNavigate();

  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(isRegister ? '' : 'admin@group6vegan.vn');
  const [password, setPassword] = useState(isRegister ? '' : 'admin123');
  const [message, setMessage] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setMessage('');
    try {
      if (isRegister) {
        if (!fullName.trim() || !email.trim() || password.length < 6) {
          setMessage('Vui lòng nhập đầy đủ họ tên, email và mật khẩu (tối thiểu 6 ký tự).');
          return;
        }
        registerMockMember({ full_name: fullName, email });
        navigate('/', { replace: true });
      } else {
        const loggedIn = loginWithCredentials(email, password);
        navigate(loggedIn.role === 1 ? '/admin' : '/', { replace: true });
      }
    } catch (err) {
      setMessage(err.message);
    }
  };

  const handleQuickLogin = (acc) => {
    setMessage('');
    const loggedIn = loginWithCredentials(acc.email, acc.password);
    navigate(loggedIn.role === 1 ? '/admin' : '/', { replace: true });
  };

  return (
    <Container as="main" id="main-content" tabIndex={-1} className="cx-auth-page min-vh-100 d-flex align-items-center py-5">
      <Row className="justify-content-center w-100 g-0">
        <Col xs={12} sm={10} md={8} lg={6} xl={5}>
          <Card as="section" className="border-0 rounded-4 shadow-lg overflow-hidden">
            <AuthHeader isRegister={isRegister} />
            <Card.Body className="p-4">
              {user && (
                <Alert variant="success" className="small d-flex justify-content-between align-items-center mb-3">
                  <span>
                    Đang đăng nhập: <strong>{user.full_name}</strong> ({user.roleName})
                  </span>
                  <Button size="sm" variant="outline-danger" onClick={logout}>
                    Đăng xuất
                  </Button>
                </Alert>
              )}

              <Form onSubmit={handleSubmit} noValidate>
                {isRegister && (
                  <Form.Group controlId="fullName" className="mb-3">
                    <Form.Label className="small fw-semibold">Họ và tên</Form.Label>
                    <Form.Control
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nguyễn Văn An"
                    />
                  </Form.Group>
                )}

                <Form.Group controlId="account" className="mb-3">
                  <Form.Label className="small fw-semibold">Email</Form.Label>
                  <Form.Control
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@group6vegan.vn"
                  />
                </Form.Group>

                <Form.Group controlId="password" className="mb-4">
                  <Form.Label className="small fw-semibold">Mật khẩu</Form.Label>
                  <InputGroup>
                    <Form.Control
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                    />
                    <Button
                      type="button"
                      variant="outline-secondary"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    >
                      <i className={showPassword ? 'bi bi-eye-slash' : 'bi bi-eye'} aria-hidden="true" />
                    </Button>
                  </InputGroup>
                </Form.Group>

                {message && (
                  <Alert variant="danger" className="small py-2">
                    {message}
                  </Alert>
                )}

                <Button type="submit" variant="success" className="bg-gradient w-100 py-3 rounded-3 fw-semibold shadow-sm">
                  {isRegister ? 'Đăng Ký Tài Khoản' : 'Đăng Nhập Ngay'}
                </Button>
              </Form>

              {!isRegister && (
                <div className="border-top mt-4 pt-3">
                  <div className="small text-muted fw-semibold mb-2">
                    Đăng nhập nhanh tài khoản Demo (Mock API):
                  </div>
                  <div className="d-grid gap-2">
                    {DEMO_ACCOUNTS.map((acc) => (
                      <Button
                        key={acc.email}
                        variant={acc.role === 1 ? 'outline-success' : 'outline-primary'}
                        size="sm"
                        className="text-start d-flex justify-content-between align-items-center"
                        onClick={() => handleQuickLogin(acc)}
                      >
                        <span className="text-truncate me-2">
                          <strong>{acc.full_name}</strong> ({acc.email} / {acc.password})
                        </span>
                        <Badge bg={acc.role === 1 ? 'success' : 'primary'}>{acc.roleName}</Badge>
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </Card.Body>

            <Card.Footer className="text-center bg-success bg-opacity-10 p-3 small">
              Trở về{' '}
              <Link to="/" className="text-success fw-semibold text-decoration-none">
                Trang chủ Cộng Đồng Chay Xanh
              </Link>
            </Card.Footer>
          </Card>
        </Col>
      </Row>
    </Container>
  );
}
