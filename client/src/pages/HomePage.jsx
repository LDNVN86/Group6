import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Col,
  Container,
  Form,
  InputGroup,
  Modal,
  Row,
  Spinner,
} from 'react-bootstrap';
import { Link } from 'react-router';
import Header from '../components/layout/Header.jsx';
import Footer from '../components/layout/Footer.jsx';
import ContentImage from '../components/common/ContentImage.jsx';
import heroPhoto from '../assets/images/chayxanh-bowl.webp';
import { useDatabase } from '../hooks/useDatabase.js';
import { publicApi } from '../services/adminApi.js';

const DIET_OPTIONS = [
  { id: 1, name: 'Thuần chay (Vegan)', desc: '100% thực vật, không trứng sữa' },
  { id: 2, name: 'Chay có sữa (Lacto)', desc: 'Thực vật kết hợp sữa & chế phẩm sữa' },
  { id: 3, name: 'Chay trứng sữa (Lacto-Ovo)', desc: 'Linh hoạt thực vật, trứng và sữa' },
  { id: 4, name: 'Thực dưỡng (Macrobiotic)', desc: 'Ngũ cốc nguyên cám & rau củ theo mùa' },
];

const FEATURED_RECIPES = [
  {
    recipe_id: 1,
    recipe_name: 'Đậu Hũ Non Sốt Nấm Đông Cô',
    prep_time: 20,
    total_calories: 320,
    image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=700&q=80',
    ingredients: ['300g đậu hũ non', '100g nấm đông cô tươi', '2 thìa nước tương thực vật', 'Hành boa-rô, dầu mè'],
    instructions: '1. Chần sơ đậu hũ non với nước ấm có chút muối.\n2. Xào thơm hành boa-rô với nấm đông cô.\n3. Pha sốt nước tương, dầu hào chay, chút bột năng rồi rưới lên đậu hũ hấp nóng.',
  },
  {
    recipe_id: 2,
    recipe_name: 'Phở Chay Nước Dùng Rau Củ Ngọt Thanh',
    prep_time: 45,
    total_calories: 410,
    image: 'https://images.unsplash.com/photo-1582878826629-29b7ad1cdc43?auto=format&fit=crop&w=700&q=80',
    ingredients: ['200g bánh phở tươi', 'Củ cải trắng, cà rốt, mía lau', 'Quế, hồi, thảo quả nướng', 'Nấm đùi gà, tàu hũ ky'],
    instructions: '1. Nướng gừng, hành tây và gia vị phở cho dậy mùi.\n2. Hầm củ cải, cà rốt, mía lau 40 phút lấy nước dùng ngọt tự nhiên.\n3. Trụng bánh phở, xếp nấm áp chảo và chan nước dùng nóng.',
  },
  {
    recipe_id: 3,
    recipe_name: 'Salad Đậu Gà Bơ & Hạt Quinoa',
    prep_time: 15,
    total_calories: 360,
    image: 'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=700&q=80',
    ingredients: ['150g đậu gà luộc', '100g hạt quinoa nấu chín', '1/2 quả bơ chín', 'Rau mầm, cà chua bi, sốt mè rang'],
    instructions: '1. Trộn đều quinoa, đậu gà, cà chua bi và rau mầm.\n2. Xếp bơ cắt lát lên trên và rưới sốt mè rang thuần chay.',
  },
  {
    recipe_id: 4,
    recipe_name: 'Cà Ri Đỏ Nấm & Khoai Lang Chay',
    prep_time: 35,
    total_calories: 450,
    image: 'https://images.unsplash.com/photo-1455619452474-d2be8b1e70cd?auto=format&fit=crop&w=700&q=80',
    ingredients: ['250g khoai lang mật', '200ml nước cốt dừa', 'Sả băm, bột cà ri', 'Đậu hũ chiên, nấm rơm'],
    instructions: '1. Phi thơm sả với bột cà ri.\n2. Cho khoai lang, đậu hũ và nước dùng rau củ vào nấu mềm.\n3. Thêm nước cốt dừa đun lửa nhỏ 5 phút, dùng nóng với bánh mì hoặc cơm lứt.',
  },
];

const FEATURED_RESTAURANTS = [
  {
    id: 1,
    name: 'Bếp Chay An Nhiên',
    address: '124 Nguyễn Đình Chiểu, Quận 3, TP.HCM',
    rating: 4.8,
    image: 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=700&q=80',
    tag: 'Thuần chay 100%',
  },
  {
    id: 2,
    name: 'Nhà Hàng Chay Sen Xanh',
    address: '58 Phan Đình Phùng, Ba Đình, Hà Nội',
    rating: 4.7,
    image: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=700&q=80',
    tag: 'Thực dưỡng',
  },
  {
    id: 3,
    name: 'Tiệm Cơm Chay Bồ Đề',
    address: '210 Lê Lợi, Hải Châu, Đà Nẵng',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=700&q=80',
    tag: 'Cơm chay bình dân',
  },
  {
    id: 4,
    name: 'Vườn Thực Vật Organic Mart',
    address: '89 Thảo Điền, TP. Thủ Đức, TP.HCM',
    rating: 4.9,
    image: 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=700&q=80',
    tag: 'Cửa hàng nguyên liệu',
  },
];

const GUEST_CHAT_LIMIT = 3;
const GUEST_QUOTA_KEY = 'chayxanh_guest_chat_used';
const QUICK_PROMPTS = [
  'Ăn chay trường cần bổ sung B12 thế nào?',
  'Thay trứng khi làm bánh chay bằng gì?',
  'BMI 21 cần bao nhiêu calo mỗi ngày?',
];

function generateNutritionReply(question) {
  const q = question.toLowerCase();
  if (q.includes('b12')) {
    return 'Người ăn chay trường nên bổ sung Vitamin B12 qua men dinh dưỡng tăng cường (nutritional yeast), sữa hạt tăng cường B12 hoặc viên uống B12 theo khuyến nghị dinh dưỡng.';
  }
  if (q.includes('trứng') || q.includes('sữa') || q.includes('thay')) {
    return 'Thay 1 quả trứng làm bánh bằng: 1 thìa hạt lanh xay + 3 thìa nước (ngâm 5 phút), hoặc 1/2 quả chuối chín nghiền, hoặc 60g đậu hũ non xay mịn.';
  }
  if (q.includes('bmi') || q.includes('calo')) {
    return 'BMI = cân nặng (kg) / chiều cao² (m²). Mức lý tưởng từ 18.5–22.9 (chuẩn châu Á). Người có BMI ~21 thường cần khoảng 1.700–2.100 kcal/ngày tùy mức vận động. Hãy đăng nhập để tạo thực đơn tuần tự động theo BMI!';
  }
  return 'Bữa chay cân bằng nên có 1/2 rau củ đa sắc, 1/4 đạm thực vật (đậu hũ, tempeh, đậu gà, nấm) và 1/4 tinh bột nguyên cám. Đăng nhập để AI cá nhân hóa theo hồ sơ sức khỏe của bạn!';
}

export default function HomePage() {
  const { user, refreshTick } = useDatabase();
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState(null);

  const [diet, setDiet] = useState(DIET_OPTIONS[0]);
  const [dietModalOpen, setDietModalOpen] = useState(false);

  // Floating AI Chatbox
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [guestUsed, setGuestUsed] = useState(() => {
    try {
      return Number(sessionStorage.getItem(GUEST_QUOTA_KEY) || 0);
    } catch {
      return 0;
    }
  });
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Xin chào! Mình là Trợ lý Dinh dưỡng ChayXanh AI. Bạn có thể hỏi về vitamin B12, thay thế nguyên liệu chay, đạm thực vật hoặc chỉ số BMI nhé!',
    },
  ]);

  const loadPosts = useCallback(async () => {
    setLoadingPosts(true);
    try {
      const res = await publicApi.listPosts({ search, limit: 20 });
      setPosts(res.items || []);
    } catch {
      setPosts([]);
    } finally {
      setLoadingPosts(false);
    }
  }, [search]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts, refreshTick]);

  const videos = useMemo(() => posts.filter((p) => p.post_type === 'VIDEO'), [posts]);
  const articles = useMemo(() => posts.filter((p) => p.post_type === 'BLOG'), [posts]);

  const isGuest = !user;
  const remainingQuota = Math.max(0, GUEST_CHAT_LIMIT - guestUsed);
  const isQuotaExhausted = isGuest && remainingQuota <= 0;

  const handleSendChat = (promptText) => {
    const text = (promptText ?? chatInput).trim();
    if (!text || isQuotaExhausted) return;
    setMessages((prev) => [
      ...prev,
      { role: 'user', text },
      { role: 'assistant', text: generateNutritionReply(text) },
    ]);
    setChatInput('');
    if (isGuest) {
      const next = guestUsed + 1;
      setGuestUsed(next);
      try {
        sessionStorage.setItem(GUEST_QUOTA_KEY, String(next));
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="home-page min-vh-100 d-flex flex-column" data-bs-theme="light">
      <Header
        dietName={diet.name}
        onChangeDiet={() => setDietModalOpen(true)}
        onOpenChat={() => setChatOpen(true)}
      />

      <div id="main-content" className="cx-main-content flex-grow-1" tabIndex={-1}>
        <main className="home-content cx-home flex-grow-1 pb-5">
          <Container fluid className="cx-home-shell">
            {/* Hero Section — ChayXanh Signature */}
            <section className="cx-hero">
              <div className="cx-hero-copy">
                <p className="cx-eyebrow">CĂN BẾP XANH CỦA BẠN</p>
                <h1>
                  Ăn chay ngon.
                  <br />
                  <span>Sống xanh mỗi ngày.</span>
                </h1>
                <p className="cx-hero-description">
                  Công thức, nguyên liệu, trợ lý dinh dưỡng AI và trải nghiệm từ cộng đồng ChayXanh.
                </p>

                <div className="d-flex flex-wrap gap-2 mt-4">
                  <Button
                    variant="success"
                    className="cx-hero-cta"
                    onClick={() => setChatOpen(true)}
                  >
                    <i className="bi bi-stars me-1" />
                    Hỏi AI Dinh Dưỡng ({isGuest ? `${remainingQuota}/${GUEST_CHAT_LIMIT} lượt thử` : 'Không giới hạn'})
                  </Button>
                  {user?.role === 1 ? (
                    <Button as={Link} to="/admin" variant="light" className="cx-outline-button cx-hero-cta">
                      <i className="bi bi-shield-shaded me-1" /> Vào Admin Portal
                    </Button>
                  ) : (
                    <Button as={Link} to="/dang-nhap" variant="light" className="cx-outline-button cx-hero-cta">
                      <i className="bi bi-box-arrow-in-right me-1" /> Đăng nhập / Đăng ký
                    </Button>
                  )}
                </div>

                <div className="mt-4" style={{ maxWidth: 460 }}>
                  <InputGroup size="sm">
                    <InputGroup.Text className="bg-white border-end-0">
                      <i className="bi bi-search text-muted" />
                    </InputGroup.Text>
                    <Form.Control
                      className="border-start-0"
                      placeholder="Tìm bài viết hoặc video hướng dẫn nấu ăn chay..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    {search && (
                      <Button variant="outline-secondary" onClick={() => setSearch('')}>
                        <i className="bi bi-x" />
                      </Button>
                    )}
                  </InputGroup>
                </div>

                <div className="d-flex flex-wrap gap-4 mt-4 small text-secondary">
                  <span>{FEATURED_RECIPES.length} công thức nổi bật</span>
                  <span>{FEATURED_RESTAURANTS.length} quán chay</span>
                  <span>{articles.length} bài chia sẻ</span>
                  <span>{videos.length} video hướng dẫn</span>
                </div>
              </div>

              <div className="cx-hero-media">
                <ContentImage src={heroPhoto} alt="Bữa ăn thực vật ChayXanh" className="cx-hero-photo" />
              </div>
            </section>

            {/* Section 1: Món Ăn Gợi Ý Cho Bạn */}
            <section className="cx-section" id="cong-thuc">
              <div className="cx-home-section-heading">
                <h2 className="cx-section-title">Món Ăn Gợi Ý Cho Bạn</h2>
                <button
                  type="button"
                  className="cx-home-section-link border-0 bg-transparent p-0"
                  onClick={() => setDietModalOpen(true)}
                >
                  Đổi chế độ ăn <i className="bi bi-arrow-right" aria-hidden="true" />
                </button>
              </div>
              <Row className="g-4">
                {FEATURED_RECIPES.map((recipe) => (
                  <Col md={6} xl={3} key={recipe.recipe_id}>
                    <Card className="cx-home-interactive-card border-0 rounded-4 h-100 overflow-hidden">
                      <Button
                        variant="link"
                        className="cx-home-media p-0 border-0"
                        aria-label={`Xem công thức ${recipe.recipe_name}`}
                        onClick={() => setDetail({ kind: 'recipe', item: recipe })}
                      >
                        <ContentImage src={recipe.image} alt={recipe.recipe_name} className="cx-recipe-image" />
                      </Button>
                      <Card.Body className="p-3">
                        <h3 className="h6 fw-bold">{recipe.recipe_name}</h3>
                        <p className="small text-secondary mb-0">
                          {recipe.prep_time} phút · {recipe.total_calories} kcal
                        </p>
                      </Card.Body>
                    </Card>
                  </Col>
                ))}
              </Row>
            </section>

            {/* Section 2: Video Từ Cộng Đồng (Live từ Mock API /api/v1/posts) */}
            <section className="cx-section cx-home-videos" id="video-cong-dong">
              <div className="cx-home-section-heading">
                <h2 className="cx-section-title mb-0">Video Từ Cộng Đồng</h2>
                <span className="small text-secondary">Đồng bộ live từ Mock API</span>
              </div>
              {loadingPosts ? (
                <div className="py-4 text-center">
                  <Spinner animation="border" variant="success" size="sm" />
                </div>
              ) : (
                <Row className="g-4">
                  {videos.map((video) => {
                    const title = video.video?.title || 'Video hướng dẫn chay';
                    return (
                      <Col xs={12} md={6} xl={3} key={video.post_id}>
                        <Card className="cx-home-interactive-card cx-home-video-card border-0 rounded-4 overflow-hidden h-100">
                          <Button
                            variant="link"
                            className="cx-home-media cx-home-video-preview p-0 border-0"
                            aria-label={`Xem video ${title}`}
                            onClick={() => setDetail({ kind: 'video', item: video })}
                          >
                            <ContentImage src={video.video?.thumbnail_url} alt={title} />
                            <span className="cx-home-play">
                              <i className="bi bi-play-fill" aria-hidden="true" />
                            </span>
                            <span className="cx-home-media-hint">Xem video</span>
                          </Button>
                          <Card.Body className="p-3">
                            <h3 className="h6 fw-bold">{title}</h3>
                            <p className="small text-secondary mb-0">{video.author?.full_name}</p>
                          </Card.Body>
                        </Card>
                      </Col>
                    );
                  })}
                  {videos.length === 0 && (
                    <Col>
                      <p className="text-muted small">Không có video nào khớp từ khóa tìm kiếm.</p>
                    </Col>
                  )}
                </Row>
              )}
            </section>

            {/* Section 3: Góc Chia Sẻ Cộng Đồng (Live từ Mock API /api/v1/posts) */}
            <section className="cx-section" id="goc-chia-se">
              <div className="cx-home-section-heading">
                <h2 className="cx-section-title">Góc Chia Sẻ Cộng Đồng</h2>
                {user?.role === 1 ? (
                  <Link className="cx-home-section-link" to="/admin?tab=posts">
                    Quản lý bài viết <i className="bi bi-arrow-right" aria-hidden="true" />
                  </Link>
                ) : (
                  <Link className="cx-home-section-link" to="/dang-nhap">
                    Đăng nhập để chia sẻ <i className="bi bi-arrow-right" aria-hidden="true" />
                  </Link>
                )}
              </div>
              <Row className="g-4">
                {articles.map((post) => (
                  <Col md={6} key={post.post_id}>
                    <Card className="cx-home-interactive-card border-0 rounded-4 p-4 h-100">
                      <div className="d-flex flex-wrap gap-1 mb-2">
                        {post.categories?.map((cat) => (
                          <Badge key={cat} bg="success" className="bg-opacity-10 text-success fw-normal">
                            {cat}
                          </Badge>
                        ))}
                      </div>
                      <h3 className="h6 fw-bold">{post.blog?.title}</h3>
                      <p className="small text-secondary">{post.blog?.content}</p>
                      <p className="small mt-auto mb-0 text-muted">
                        {post.author?.full_name} · {post.votes_count ?? 0} lượt bình chọn
                      </p>
                      <Button
                        variant="outline-success"
                        size="sm"
                        className="align-self-start mt-3"
                        onClick={() => setDetail({ kind: 'article', item: post })}
                      >
                        Xem chi tiết
                      </Button>
                    </Card>
                  </Col>
                ))}
                {!loadingPosts && articles.length === 0 && (
                  <Col>
                    <p className="text-muted small">Chưa có bài chia sẻ nào phù hợp.</p>
                  </Col>
                )}
              </Row>
            </section>

            {/* Section 4: Quán Chay & Nhà Hàng */}
            <section className="cx-section" id="quan-chay">
              <div className="cx-home-section-heading">
                <h2 className="cx-section-title">Quán Chay &amp; Nhà Hàng</h2>
                <Link className="cx-home-section-link" to="/dang-nhap">
                  Đăng nhập tìm quán gần bạn <i className="bi bi-arrow-right" aria-hidden="true" />
                </Link>
              </div>
              <Row className="g-4">
                {FEATURED_RESTAURANTS.map((place) => (
                  <Col md={6} xl={3} key={place.id}>
                    <Card className="cx-home-interactive-card border-0 rounded-4 overflow-hidden h-100">
                      <div className="cx-home-media">
                        <ContentImage
                          src={place.image}
                          alt={place.name}
                          className="cx-home-restaurant-image"
                        />
                        <span className="cx-home-media-hint">{place.tag}</span>
                      </div>
                      <Card.Body className="p-3">
                        <h3 className="h6 fw-bold">{place.name}</h3>
                        <p className="small text-secondary mb-1">{place.address}</p>
                        <p className="small mb-0">⭐ {place.rating}</p>
                      </Card.Body>
                    </Card>
                  </Col>
                ))}
              </Row>
            </section>
          </Container>
        </main>
      </div>

      <Footer />

      {/* Floating ChayXanh AI Nutrition Chat Widget */}
      <div style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 1050 }}>
        {chatOpen ? (
          <Card className="border-0 shadow-lg rounded-4 overflow-hidden" style={{ width: 360, maxWidth: 'calc(100vw - 32px)' }}>
            <Card.Header className="bg-success bg-gradient text-white d-flex justify-content-between align-items-center py-2.5">
              <div className="d-flex align-items-center gap-2">
                <i className="bi bi-stars" />
                <div>
                  <div className="fw-bold small">Trợ lý ChayXanh AI</div>
                  <div style={{ fontSize: '0.72rem', opacity: 0.85 }}>
                    {isGuest ? `Dùng thử Guest: còn ${remainingQuota}/${GUEST_CHAT_LIMIT} lượt` : 'Thành viên · Không giới hạn'}
                  </div>
                </div>
              </div>
              <Button variant="link" className="text-white p-0" onClick={() => setChatOpen(false)} aria-label="Đóng chat">
                <i className="bi bi-x-lg" />
              </Button>
            </Card.Header>

            <Card.Body className="d-flex flex-column gap-2 bg-light" style={{ height: 320, overflowY: 'auto' }}>
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`p-2 px-3 rounded-3 small ${
                    m.role === 'user'
                      ? 'bg-success text-white align-self-end'
                      : 'bg-white border align-self-start'
                  }`}
                  style={{ maxWidth: '88%' }}
                >
                  {m.text}
                </div>
              ))}

              {isQuotaExhausted && (
                <Alert variant="warning" className="small mb-0 mt-1">
                  <div className="fw-bold mb-1">Đã hết {GUEST_CHAT_LIMIT} lượt dùng thử miễn phí!</div>
                  <div className="mb-2">Đăng nhập để tiếp tục hỏi AI Dinh dưỡng không giới hạn.</div>
                  <Link to="/dang-nhap" className="btn btn-success btn-sm w-100">
                    Đăng nhập / Đăng ký ngay
                  </Link>
                </Alert>
              )}
            </Card.Body>

            <Card.Footer className="bg-white border-top p-2">
              {!isQuotaExhausted && (
                <div className="d-flex flex-wrap gap-1 mb-2">
                  {QUICK_PROMPTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      className="btn btn-outline-success btn-sm py-0 px-2"
                      style={{ fontSize: '0.72rem' }}
                      onClick={() => handleSendChat(p)}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
              <Form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendChat();
                }}
              >
                <InputGroup size="sm">
                  <Form.Control
                    placeholder={isQuotaExhausted ? 'Đăng nhập để chat tiếp...' : 'Hỏi về ăn chay, B12, BMI...'}
                    disabled={isQuotaExhausted}
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                  />
                  <Button type="submit" variant="success" disabled={isQuotaExhausted || !chatInput.trim()}>
                    <i className="bi bi-send-fill" />
                  </Button>
                </InputGroup>
              </Form>
            </Card.Footer>
          </Card>
        ) : (
          <Button
            variant="success"
            className="rounded-pill shadow-lg px-3 py-2 d-flex align-items-center gap-2"
            onClick={() => setChatOpen(true)}
          >
            <i className="bi bi-stars fs-5" />
            <span className="fw-semibold small">AI Dinh Dưỡng</span>
            {isGuest && (
              <Badge bg="warning" text="dark" pill>
                {remainingQuota}/{GUEST_CHAT_LIMIT}
              </Badge>
            )}
          </Button>
        )}
      </div>

      {/* Modal chọn chế độ ăn chay */}
      <Modal show={dietModalOpen} onHide={() => setDietModalOpen(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="fs-6 fw-bold">
            <i className="bi bi-leaf-fill text-success me-2" /> Chọn chế độ ăn chay của bạn
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="d-flex flex-column gap-2">
          {DIET_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                setDiet(opt);
                setDietModalOpen(false);
              }}
              className={`btn text-start p-3 rounded-3 border ${
                diet.id === opt.id ? 'border-success bg-success bg-opacity-10' : 'btn-light'
              }`}
            >
              <div className="fw-semibold text-dark">{opt.name}</div>
              <div className="small text-muted">{opt.desc}</div>
            </button>
          ))}
        </Modal.Body>
      </Modal>

      {/* Modal xem chi tiết Công thức / Video / Bài viết */}
      <Modal show={Boolean(detail)} onHide={() => setDetail(null)} centered scrollable size="lg" className="cx-home-detail">
        {detail && (
          <>
            <Modal.Header closeButton>
              <Modal.Title as="h2" className="fs-5 fw-bold">
                {detail.item.recipe_name || detail.item.blog?.title || detail.item.video?.title}
              </Modal.Title>
            </Modal.Header>
            <Modal.Body>
              {detail.kind === 'recipe' && (
                <>
                  <ContentImage src={detail.item.image} alt={detail.item.recipe_name} className="cx-home-detail-image" />
                  <p className="text-secondary mt-3">
                    {detail.item.prep_time} phút · {detail.item.total_calories} kcal
                  </p>
                  <h3 className="h6 fw-bold">Nguyên liệu</h3>
                  <ul>
                    {detail.item.ingredients.map((ing) => (
                      <li key={ing}>{ing}</li>
                    ))}
                  </ul>
                  <h3 className="h6 fw-bold">Cách nấu</h3>
                  <p style={{ whiteSpace: 'pre-line' }}>{detail.item.instructions}</p>
                </>
              )}
              {detail.kind === 'video' && (
                <>
                  <ContentImage src={detail.item.video?.thumbnail_url} alt={detail.item.video?.title} className="cx-home-detail-image" />
                  <p className="small text-secondary mt-3">
                    Tác giả: <strong>{detail.item.author?.full_name}</strong>
                  </p>
                  <p className="small">
                    Video URL:{' '}
                    <a href={detail.item.video?.video_url} target="_blank" rel="noreferrer">
                      {detail.item.video?.video_url}
                    </a>
                  </p>
                  {detail.item.video?.transcript && (
                    <div className="p-3 bg-light rounded-3 small">
                      <strong>Tóm tắt công thức từ video:</strong>
                      <p className="mb-0 mt-1">{detail.item.video.transcript}</p>
                    </div>
                  )}
                </>
              )}
              {detail.kind === 'article' && (
                <>
                  <p className="small text-secondary">
                    Tác giả: <strong>{detail.item.author?.full_name}</strong>
                  </p>
                  <p className="cx-home-detail-text">{detail.item.blog?.content}</p>
                </>
              )}
            </Modal.Body>
          </>
        )}
      </Modal>
    </div>
  );
}
