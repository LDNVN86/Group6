// D:/SWP391/SWP391/client/src/features/community/components/CommunityPost.jsx
import { Button, Card, Spinner, Badge } from 'react-bootstrap';
import { formatCreatedAt } from '../../../utils/formatters.js';
import PostMedia from './PostMedia.jsx';
import ContentVideo from '../../../components/common/ContentVideo.jsx';
import VideoSummaryCard from '../../videoRecipeSummary/components/VideoSummaryCard.jsx';
import { parseBlogContent, parseVideoTranscript } from '../utils/postMeta.js';

const POST_STATUS_LABELS = {
  PUBLISHED: 'Công khai',
  DRAFT: 'Bản nháp',
  PENDING: 'Chờ duyệt',
  PENDING_MODERATION: 'Đang kiểm duyệt',
  HIDDEN_BY_AI: 'Chờ Admin xem xét',
  HIDDEN: 'Đã ẩn',
};

export default function CommunityPost({
  post,
  user,
  voting,
  onEdit,
  onDelete,
  onVote,
  onComment,
  onReport,
}) {
  const liked = post.post_votes?.some((vote) => vote.user_id === user?.user_id);
  const isAuthor = user && post.author_id === user.user_id;
  const isVideo = post.post_type === 'VIDEO' || Boolean(post.video_url);
  const isPublic = post.status === 'PUBLISHED';

  const parsedVideo = isVideo ? parseVideoTranscript(post.transcript || post.content) : null;
  const parsedBlog = !isVideo ? parseBlogContent(post.content) : null;
  const displayBody = isVideo ? parsedVideo.body : parsedBlog.body;

  const isExpertClip = Boolean(isVideo && parsedVideo?.isExpertVerified);
  const expertName = parsedVideo?.expertName || 'Đội ngũ Chuyên gia Dinh dưỡng ChayXanh';
  const expertRole = parsedVideo?.expertRole || 'Được Quản trị viên & Chuyên gia công nhận';
  const videoDifficulty = parsedVideo?.difficulty || '';
  const blogTopicTag = parsedBlog?.topicTag || '';
  const discussionPrompt = parsedBlog?.discussionPrompt || '';

  const handleDelete = () => {
    const itemLabel = isVideo ? 'video' : 'bài viết';
    if (
      window.confirm(
        `Bạn có chắc chắn muốn xóa vĩnh viễn ${itemLabel} "${post.title}"? Hành động này không thể hoàn tác.`
      )
    ) {
      onDelete?.(post);
    }
  };

  const cardVariantClass = isExpertClip
    ? 'is-video-card is-expert-verified'
    : isVideo
      ? 'is-video-card is-community-video'
      : 'is-blog-card';

  return (
    <Card as="article" className={`cx-post-card ${cardVariantClass}`}>
      <Card.Body className="cx-post-body">
        <div className="cx-post-author-row">
          <span className={`cx-post-avatar ${isExpertClip ? 'is-video' : ''}`} aria-hidden="true">
            {post.initials || <i className="bi bi-person" />}
          </span>
          <div className="flex-grow-1">
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <strong>{post.author_full_name}</strong>
              {isExpertClip ? (
                <Badge bg="warning-subtle" className="text-warning-emphasis border border-warning">
                  <i className="bi bi-patch-check-fill me-1" /> Clip từ Chuyên Gia
                </Badge>
              ) : isVideo ? (
                <Badge bg="primary-subtle" className="text-primary-emphasis border border-primary-subtle">
                  <i className="bi bi-play-circle-fill me-1" /> Video Cộng Đồng
                </Badge>
              ) : (
                <Badge bg="success-subtle" className="text-success border border-success-subtle">
                  <i className="bi bi-chat-square-heart-fill me-1" /> Chia sẻ &amp; Thảo luận
                </Badge>
              )}
              {blogTopicTag && (
                <Badge bg="light" className="text-dark border">
                  {blogTopicTag}
                </Badge>
              )}
              {post.category?.name && (
                <Badge bg="success-subtle" className="text-success-emphasis border border-success-subtle">
                  {post.category.name}
                </Badge>
              )}
            </div>
            <span className="cx-post-metadata">
              {formatCreatedAt(post.created_at)} · {POST_STATUS_LABELS[post.status] || post.status}
            </span>
          </div>
          {isAuthor && (
            <div className="d-flex gap-2">
              <Button
                size="sm"
                variant="outline-success"
                onClick={() => onEdit(post)}
                aria-label={`Sửa ${isVideo ? 'video' : 'bài viết'} ${post.title}`}
              >
                <i className="bi bi-pencil me-1" aria-hidden="true" />
                Sửa
              </Button>
              <Button
                size="sm"
                variant="outline-danger"
                onClick={handleDelete}
                aria-label={`Xóa ${isVideo ? 'video' : 'bài viết'} ${post.title}`}
              >
                <i className="bi bi-trash me-1" aria-hidden="true" />
                Xóa
              </Button>
            </div>
          )}
        </div>

        <h2>{post.title}</h2>

        {/* Phân biệt rõ: Clip đã được Admin công nhận vs Video cộng đồng đang nhận đánh giá */}
        {isExpertClip && (
          <div className="cx-expert-banner mb-3">
            <div className="cx-expert-banner-icon" aria-hidden="true">
              <i className="bi bi-award-fill" />
            </div>
            <div className="cx-expert-banner-text">
              <div className="d-flex flex-wrap align-items-center gap-2">
                <strong>Clip từ Chuyên gia · {expertName}</strong>
                {videoDifficulty && <span className="cx-expert-difficulty-pill">{videoDifficulty}</span>}
              </div>
              <span>{expertRole}</span>
            </div>
          </div>
        )}

        {isVideo && !isExpertClip && (
          <div className="cx-community-video-banner mb-3">
            <i className="bi bi-hand-thumbs-up-fill" aria-hidden="true" />
            <div>
              <strong>Video cộng đồng đang nhận tương tác &amp; đánh giá</strong>
              {videoDifficulty && <span className="ms-2 badge bg-white text-primary border">{videoDifficulty}</span>}
              <p className="mb-0">
                Hãy thả tim hoặc để lại bình luận đánh giá — Admin sẽ xem xét những video chất lượng cao để đưa lên mục <strong>Clip từ Chuyên gia</strong>.
              </p>
            </div>
          </div>
        )}

        {/* Phát video trực tiếp nếu bài đăng là video */}
        {post.video_url && (
          <>
            <div className="mb-3 rounded-4 overflow-hidden border">
              <ContentVideo
                src={post.video_url}
                poster={post.thumbnail_url || post.image}
                title={post.title}
              />
            </div>
            <VideoSummaryCard post={{ ...post, content: displayBody, transcript: displayBody }} />
          </>
        )}

        {displayBody && <p className="cx-post-text">{displayBody}</p>}
        {post.attachments?.length > 0 && <PostMedia attachments={post.attachments} />}

        {/* Hộp gợi mở bình luận nổi bật cho Bài viết cộng đồng */}
        {!isVideo && discussionPrompt && (
          <div className="cx-discussion-prompt-box mt-3">
            <div className="d-flex align-items-start gap-2">
              <i className="bi bi-chat-quote-fill text-success fs-5 flex-shrink-0" aria-hidden="true" />
              <div className="flex-grow-1">
                <span className="cx-discussion-prompt-label">Gợi mở thảo luận</span>
                <p className="mb-0">{discussionPrompt}</p>
              </div>
              {isPublic && (
                <Button
                  size="sm"
                  variant="outline-success"
                  className="rounded-pill flex-shrink-0"
                  onClick={() => onComment(post.post_id)}
                >
                  Bình luận ngay
                </Button>
              )}
            </div>
          </div>
        )}
      </Card.Body>

      <Card.Footer className="cx-post-actions">
        <Button
          variant="link"
          className={liked ? 'is-liked' : ''}
          disabled={!user || voting || !isPublic}
          aria-pressed={Boolean(liked)}
          onClick={() => onVote(post)}
        >
          {voting ? (
            <Spinner size="sm" animation="border" className="me-2" />
          ) : (
            <i className={`bi bi-heart${liked ? '-fill' : ''}`} aria-hidden="true" />
          )}
          {post.vote_count || 0} Thích
        </Button>
        <Button
          variant="link"
          className={!isVideo ? 'cx-comment-cta-btn' : ''}
          disabled={!isPublic}
          onClick={() => onComment(post.post_id)}
        >
          <i className="bi bi-chat-left-text" aria-hidden="true" />
          {post.comments?.length || 0}{' '}
          {!isVideo ? 'Bình luận & Chia sẻ' : isExpertClip ? 'Bình luận' : 'Đánh giá & Bình luận'}
        </Button>
        <Button
          variant="link"
          className="cx-report-button"
          disabled={!isPublic || isAuthor}
          onClick={() =>
            onReport({
              type: 'post',
              postId: post.post_id,
              authorName: post.author_full_name,
              title: post.title,
              content: displayBody,
            })
          }
          aria-label={`Báo cáo: ${post.title}`}
        >
          <i className="bi bi-flag" aria-hidden="true" />
          Báo cáo
        </Button>
      </Card.Footer>
    </Card>
  );
}
