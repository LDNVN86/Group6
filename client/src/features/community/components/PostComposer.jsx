// D:/SWP391/SWP391/client/src/features/community/components/PostComposer.jsx
import BlogPostComposer from './BlogPostComposer.jsx';
import VideoPostComposer from './VideoPostComposer.jsx';

/**
 * Tách riêng 2 form độc lập cho 2 loại nội dung:
 * - BlogPostComposer: Bài viết & hình ảnh chia sẻ để cộng đồng bình luận, thảo luận.
 * - VideoPostComposer: Video hướng dẫn / kiến thức được chuyên gia công nhận.
 */
export default function PostComposer({ post = {}, user, categories = [], onClose, onSaved }) {
  const isVideo = post?.post_type === 'VIDEO' || Boolean(post?.video_url || post?.video);

  if (isVideo) {
    return (
      <VideoPostComposer
        post={post}
        user={user}
        categories={categories}
        onClose={onClose}
        onSaved={onSaved}
      />
    );
  }

  return (
    <BlogPostComposer
      post={post}
      user={user}
      categories={categories}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}
