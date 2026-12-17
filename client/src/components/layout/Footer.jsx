// client/src/components/layout/Footer.jsx
import { Container, Nav } from 'react-bootstrap';
import { Link } from 'react-router';
import { useDatabase } from '../../hooks/useDatabase.js';

export default function Footer() {
  const { user } = useDatabase();
  const year = new Date().getFullYear();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="cx-site-footer" aria-label="Thông tin cuối trang ChayXanh">
      <Container fluid className="cx-footer-shell">
        <div className="cx-footer-grid">
          <div className="cx-footer-brand">
            <Link to="/" className="cx-footer-logo">
              <i className="bi bi-leaf-fill" aria-hidden="true" /> ChayXanh
            </Link>
            <p className="cx-footer-desc">
              Nền tảng đồng hành cùng người ăn chay Việt Nam: công thức dinh dưỡng, bản đồ quán chay minh bạch và trợ lý AI cá nhân hóa.
            </p>
            <div className="cx-footer-badges" aria-label="Điểm nổi bật">
              <span><i className="bi bi-check-circle-fill" aria-hidden="true" /> 100% Minh bạch</span>
              <span><i className="bi bi-stars" aria-hidden="true" /> Trợ lý AI</span>
              <span><i className="bi bi-geo-alt-fill" aria-hidden="true" /> Bản đồ quán chay</span>
            </div>
          </div>

          <div className="cx-footer-col">
            <h2 className="cx-footer-heading">Khám phá</h2>
            <Nav aria-label="Khám phá ChayXanh" className="cx-footer-col-links flex-column">
              <Nav.Link as={Link} to="/">Trang chủ</Nav.Link>
              <Nav.Link as={Link} to="/cong-thuc">Công thức chay</Nav.Link>
              <Nav.Link as={Link} to="/quan-chay">Bản đồ quán chay</Nav.Link>
              <Nav.Link as={Link} to="/cong-dong">Cộng đồng chia sẻ</Nav.Link>
            </Nav>
          </div>

          <div className="cx-footer-col">
            <h2 className="cx-footer-heading">Công cụ ăn chay</h2>
            <Nav aria-label="Công cụ ăn chay" className="cx-footer-col-links flex-column">
              <Nav.Link as={Link} to="/kiem-tra-mon">Kiểm tra món &amp; nguyên liệu</Nav.Link>
              <Nav.Link as={Link} to="/doi-mon-chay">Đổi món chay</Nav.Link>
              <Nav.Link as={Link} to="/tu-dien-chay">Từ điển nguyên liệu chay</Nav.Link>
              <Nav.Link as={Link} to="/nhat-ky">Nhật ký dinh dưỡng</Nav.Link>
            </Nav>
          </div>

          <div className="cx-footer-col">
            <h2 className="cx-footer-heading">Hỗ trợ &amp; Tài khoản</h2>
            <ul className="cx-footer-contact">
              <li>
                <i className="bi bi-envelope-fill" aria-hidden="true" />
                <span>support@chayxanh.vn</span>
              </li>
              <li>
                <i className="bi bi-geo-alt-fill" aria-hidden="true" />
                <span>TP. Hồ Chí Minh, Việt Nam</span>
              </li>
              <li>
                <i className="bi bi-clock-fill" aria-hidden="true" />
                <span>Hỗ trợ cộng đồng 08:00 – 21:00</span>
              </li>
            </ul>
            <div className="cx-footer-account-links">
              {user ? (
                <Link to="/ho-so" className="cx-footer-pill-link">
                  <i className="bi bi-person-circle" aria-hidden="true" /> Hồ sơ cá nhân
                </Link>
              ) : (
                <>
                  <Link to="/dang-nhap" className="cx-footer-pill-link">Đăng nhập</Link>
                  <Link to="/dang-ky" className="cx-footer-pill-link is-primary">Đăng ký miễn phí</Link>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="cx-footer-bottom">
          <div className="cx-footer-copyright">
            <span>© {year} ChayXanh · Cộng Đồng Chay Xanh (SWP391 — Group 6)</span>
            <span className="cx-footer-disclaimer">
              Thông tin dinh dưỡng chỉ mang tính tham khảo, không thay thế tư vấn y tế.
            </span>
          </div>
          <button type="button" className="cx-footer-top-btn" onClick={scrollToTop}>
            <i className="bi bi-arrow-up" aria-hidden="true" /> Lên đầu trang
          </button>
        </div>
      </Container>
    </footer>
  );
}
