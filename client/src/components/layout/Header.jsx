import { useState } from 'react';
import { Button, Container, Nav, Navbar } from 'react-bootstrap';
import { Link } from 'react-router';
import { useDatabase } from '../../hooks/useDatabase.js';

const MENU_ITEMS = [
  { name: 'Công Thức', icon: 'bi-book-half', href: '#cong-thuc' },
  { name: 'Video Chay', icon: 'bi-play-circle-fill', href: '#video-cong-dong' },
  { name: 'Cộng Đồng', icon: 'bi-people-fill', href: '#goc-chia-se' },
  { name: 'Quán Chay', icon: 'bi-geo-alt-fill', href: '#quan-chay' },
];

export default function Header({ dietName = 'Thuần chay (Vegan)', onChangeDiet, onOpenChat }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useDatabase();
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="cx-site-header">
      <a className="cx-skip-link" href="#main-content">
        Chuyển đến nội dung chính
      </a>
      <Navbar
        expand="xl"
        expanded={menuOpen}
        onToggle={setMenuOpen}
        className="home-navbar"
        aria-label="Điều hướng chính"
      >
        <Container fluid>
          <Navbar.Brand as={Link} className="home-brand" to="/" onClick={closeMenu}>
            <span className="brand-icon">
              <i className="bi bi-leaf-fill" aria-hidden="true" />
            </span>
            <span>
              <strong>ChayXanh</strong>
              <small>VEGETARIAN SUPPORT</small>
            </span>
          </Navbar.Brand>

          <Navbar.Toggle aria-controls="navbar-menu" label="Mở hoặc đóng menu" />
          <Navbar.Collapse id="navbar-menu">
            <Nav as="ul" className="main-menu">
              {MENU_ITEMS.map((item) => (
                <Nav.Item as="li" key={item.href}>
                  <a href={item.href} onClick={closeMenu} className="nav-link">
                    <i className={`bi ${item.icon}`} aria-hidden="true" />
                    <span>{item.name}</span>
                  </a>
                </Nav.Item>
              ))}
              <Nav.Item as="li">
                <button
                  type="button"
                  onClick={() => {
                    closeMenu();
                    onOpenChat?.();
                  }}
                  className="nav-link border-0 bg-transparent"
                >
                  <i className="bi bi-stars" aria-hidden="true" />
                  <span>AI Dinh Dưỡng</span>
                </button>
              </Nav.Item>
            </Nav>

            <div className="account-menu">
              <Button
                variant="light"
                className="diet-label"
                onClick={onChangeDiet}
                aria-label={`Đổi chế độ ăn: ${dietName}`}
              >
                <i className="bi bi-leaf" aria-hidden="true" />
                <span>{dietName}</span>
                <i className="bi bi-chevron-down" aria-hidden="true" />
              </Button>

              <div className="account-buttons">
                {user ? (
                  <>
                    <Button
                      as={Link}
                      to={user.role === 1 ? '/admin' : '/'}
                      variant={user.role === 1 ? 'success' : 'light'}
                      className={`cx-account-profile ${user.role === 1 ? 'text-white' : ''}`}
                      onClick={closeMenu}
                    >
                      <i
                        className={`bi ${user.role === 1 ? 'bi-shield-shaded' : 'bi-person-circle'}`}
                        aria-hidden="true"
                      />
                      <span className="text-truncate">
                        {user.role === 1 ? 'Quản trị' : user.full_name}
                      </span>
                    </Button>
                    <Button
                      variant="outline-secondary"
                      className="cx-signout-button"
                      onClick={() => {
                        closeMenu();
                        logout();
                      }}
                      aria-label="Đăng xuất"
                      title="Đăng xuất"
                    >
                      <i className="bi bi-box-arrow-right" aria-hidden="true" />
                    </Button>
                  </>
                ) : (
                  <>
                    <Button as={Link} to="/dang-nhap" variant="light" onClick={closeMenu}>
                      Đăng nhập
                    </Button>
                    <Button as={Link} to="/dang-ky" variant="success" onClick={closeMenu}>
                      Đăng ký
                    </Button>
                  </>
                )}
              </div>
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>
    </header>
  );
}

