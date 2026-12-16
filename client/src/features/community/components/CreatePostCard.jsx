// client/src/features/community/components/CreatePostCard.jsx
import { Button, Card } from 'react-bootstrap';
import { Link } from 'react-router';

export default function CreatePostCard({ user, onCreate }) {
  return (
    <Card className="cx-create-post mb-4">
      <Card.Body>
        <div className="cx-create-post-prompt mb-3">
          <span className="cx-post-avatar" aria-hidden="true">
            {user?.full_name?.slice(0, 1) || <i className="bi bi-person" />}
          </span>
          <div className="flex-grow-1">
            <strong>
              {user ? `Chào ${user.full_name}, bạn muốn đóng góp nội dung nào hôm nay?` : 'Cùng đóng góp cho cộng đồng ChayXanh'}
            </strong>
            <p className="mb-0 text-secondary">
              {user
                ? 'Bài viết & ảnh để thảo luận tự do; Video đăng lên nhận đánh giá cộng đồng để Admin xét đưa lên Clip từ Chuyên gia.'
                : 'Đăng nhập để chia sẻ bài viết, đăng video nấu ăn, thả tim và bình luận đánh giá.'}
            </p>
          </div>
          {!user && (
            <Button as={Link} to="/dang-nhap" variant="success" className="rounded-3 px-3 flex-shrink-0">
              Đăng nhập
            </Button>
          )}
        </div>

        <div className="cx-create-post-split">
          <button
            type="button"
            className="cx-create-option-card is-blog"
            onClick={() => (user ? onCreate('BLOG') : null)}
            disabled={!user}
          >
            <div className="cx-create-option-top">
              <span className="cx-create-option-icon is-blog">
                <i className="bi bi-images" aria-hidden="true" />
              </span>
              <span className="cx-create-option-badge is-blog">
                <i className="bi bi-chat-dots-fill" aria-hidden="true" /> Thảo luận cộng đồng
              </span>
            </div>
            <h3>Đăng Bài Viết &amp; Hình Ảnh</h3>
            <p>Chia sẻ bữa cơm chay, ảnh thực tế, kinh nghiệm và mở câu hỏi để mọi người cùng bình luận.</p>
            <span className="cx-create-option-cta is-blog">
              Mở form Bài viết &amp; Ảnh <i className="bi bi-arrow-right" aria-hidden="true" />
            </span>
          </button>

          <button
            type="button"
            className="cx-create-option-card is-video"
            onClick={() => (user ? onCreate('VIDEO') : null)}
            disabled={!user}
          >
            <div className="cx-create-option-top">
              <span className="cx-create-option-icon is-video">
                <i className="bi bi-camera-reels-fill" aria-hidden="true" />
              </span>
              <span className="cx-create-option-badge is-video">
                <i className="bi bi-award-fill" aria-hidden="true" /> Nhận đánh giá · Lên Clip Chuyên gia
              </span>
            </div>
            <h3>Đăng Video Nấu Ăn</h3>
            <p>Đăng video để nhận lượt thích &amp; đánh giá từ cộng đồng; Admin sẽ xét duyệt đưa video xuất sắc lên Clip từ Chuyên gia.</p>
            <span className="cx-create-option-cta is-video">
              Mở form Đăng Video <i className="bi bi-arrow-right" aria-hidden="true" />
            </span>
          </button>
        </div>
      </Card.Body>
    </Card>
  );
}
