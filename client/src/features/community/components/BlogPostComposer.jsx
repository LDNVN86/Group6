// client/src/features/community/components/BlogPostComposer.jsx
import { Alert, Button, Form, Modal, ProgressBar, Spinner } from 'react-bootstrap';
import { usePostComposer } from '../hooks/usePostComposer.js';
import { IMAGE_ACCEPT, MAX_POST_ATTACHMENTS } from '../../../utils/postAttachments.js';
import { BLOG_TOPIC_TAGS } from '../utils/postMeta.js';
import PostMedia from './PostMedia.jsx';
import '../styles/community.css';

export default function BlogPostComposer({ post = {}, user, categories = [], onClose, onSaved }) {
  const composer = usePostComposer({ post, fixedPostType: 'BLOG', onSaved });
  const {
    register,
    formState: { errors },
    watch,
    setValue,
  } = composer.form;

  const selectedTopic = watch('topicTag');

  const handleSelectTopic = (tag) => {
    const nextTopic = selectedTopic === tag.value ? '' : tag.value;
    setValue('topicTag', nextTopic);
    if (nextTopic && !watch('discussionPrompt')) {
      setValue('discussionPrompt', tag.prompt);
    }
  };

  return (
    <Modal
      show
      onHide={onClose}
      backdrop="static"
      keyboard={!composer.busy}
      centered
      scrollable
      size="lg"
      className="cx-post-composer cx-composer-blog"
    >
      <Modal.Header closeButton={!composer.busy} className="cx-composer-blog-header">
        <div>
          <span className="cx-composer-eyebrow is-blog">
            <i className="bi bi-chat-square-heart-fill me-1" aria-hidden="true" />
            Góc chia sẻ &amp; thảo luận cộng đồng
          </span>
          <Modal.Title className="fs-5 fw-bold mt-1">
            {post?.post_id ? 'Chỉnh sửa bài viết & hình ảnh' : 'Đăng Bài Viết & Hình Ảnh Chia Sẻ'}
          </Modal.Title>
        </div>
      </Modal.Header>

      <Modal.Body>
        <div className="cx-composer-callout is-blog mb-3">
          <i className="bi bi-people-fill" aria-hidden="true" />
          <div>
            <strong>Không gian trò chuyện &amp; bình luận cởi mở</strong>
            <p className="mb-0">
              Đăng ảnh bữa cơm chay, review quán ngon hoặc đặt câu hỏi để các thành viên khác cùng thả tim và bình luận chia sẻ kinh nghiệm.
            </p>
          </div>
        </div>

        <div className="cx-post-author-row mb-3">
          <span className="cx-post-avatar" aria-hidden="true">
            {(post?.author?.full_name || user?.full_name)?.slice(0, 1) || <i className="bi bi-person" />}
          </span>
          <div>
            <strong>{post?.author?.full_name || user?.full_name}</strong>
            <span className="cx-post-metadata">
              <i className="bi bi-chat-dots me-1" aria-hidden="true" />
              Mở bình luận cho cộng đồng ChayXanh
            </span>
          </div>
        </div>

        <Form id="community-blog-form" onSubmit={composer.submit} noValidate>
          <fieldset disabled={composer.busy}>
            {/* Gợi ý chủ đề thảo luận */}
            <div className="mb-3">
              <Form.Label className="mb-2">Chủ đề thảo luận (tùy chọn)</Form.Label>
              <div className="d-flex flex-wrap gap-2">
                {BLOG_TOPIC_TAGS.map((tag) => {
                  const active = selectedTopic === tag.value;
                  return (
                    <button
                      key={tag.value}
                      type="button"
                      className={`cx-topic-chip ${active ? 'is-active' : ''}`}
                      onClick={() => handleSelectTopic(tag)}
                    >
                      <i className={`bi ${tag.icon}`} aria-hidden="true" />
                      <span>{tag.value}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <Form.Group controlId="blog-post-title" className="mb-3">
              <Form.Label>
                Tiêu đề bài chia sẻ <span className="text-danger">*</span>
              </Form.Label>
              <Form.Control
                {...register('title')}
                maxLength={255}
                autoFocus
                placeholder="VD: Mâm cơm chay 3 món nhanh gọn trong 20 phút, mọi người thấy sao?"
                isInvalid={Boolean(errors.title)}
                aria-required="true"
              />
              <Form.Control.Feedback type="invalid">{errors.title?.message}</Form.Control.Feedback>
            </Form.Group>

            <Form.Group controlId="blog-post-category" className="mb-3">
              <Form.Label>Chuyên mục</Form.Label>
              <Form.Select {...register('categoryId')} isInvalid={Boolean(errors.categoryId)}>
                <option value="">Chọn chuyên mục món chay (Tùy chọn)</option>
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <Form.Group controlId="blog-post-content" className="mb-3">
              <Form.Label>
                Nội dung chia sẻ <span className="text-danger">*</span>
              </Form.Label>
              <Form.Control
                as="textarea"
                {...register('content')}
                rows={5}
                maxLength={48000}
                placeholder="Kể câu chuyện bữa ăn chay, bí quyết nêm nếm hoặc trải nghiệm ăn chay thực tế của bạn..."
                isInvalid={Boolean(errors.content)}
                aria-required="true"
              />
              <Form.Control.Feedback type="invalid">{errors.content?.message}</Form.Control.Feedback>
            </Form.Group>

            <Form.Group controlId="blog-post-prompt" className="mb-3">
              <Form.Label>
                <i className="bi bi-chat-quote-fill text-success me-1" aria-hidden="true" />
                Câu hỏi gợi mở bình luận (tùy chọn)
              </Form.Label>
              <Form.Control
                {...register('discussionPrompt')}
                maxLength={300}
                placeholder="VD: Bạn thường thay thế nước mắm bằng gia vị chay nào cho đậm đà?"
              />
              <Form.Text className="text-muted">
                Hiển thị nổi bật ngay trong bài viết để mời mọi người cùng vào bình luận.
              </Form.Text>
            </Form.Group>

            <Form.Group controlId="blog-post-images" className="cx-post-upload mb-3">
              <Form.Label>
                <i className="bi bi-images me-2" aria-hidden="true" />
                Đính kèm hình ảnh thực tế <span>({composer.attachments.length}/{MAX_POST_ATTACHMENTS} ảnh)</span>
              </Form.Label>
              <Form.Control
                type="file"
                accept={IMAGE_ACCEPT}
                multiple
                onChange={composer.selectFiles}
                disabled={composer.busy || composer.attachments.length >= MAX_POST_ATTACHMENTS}
              />
              <Form.Text>
                Chỉ hỗ trợ hình ảnh (JPG, PNG, WebP · tối đa {MAX_POST_ATTACHMENTS} ảnh). Để đăng video hướng dẫn, hãy dùng form <strong>Đăng Video Nấu Ăn</strong>.
              </Form.Text>
            </Form.Group>

            <PostMedia attachments={composer.attachments} preview onRemove={composer.removeAttachment} />
          </fieldset>
        </Form>

        {composer.error && (
          <Alert variant="danger" className="mt-3" role="alert">
            {composer.error}
          </Alert>
        )}

        {composer.uploading && (
          <div className="mt-3" role="status">
            <p className="small mb-2">Đang tải hình ảnh lên máy chủ ({composer.progress}%)...</p>
            <ProgressBar now={composer.progress} label={`${composer.progress}%`} variant="success" animated />
          </div>
        )}
      </Modal.Body>

      <Modal.Footer className="justify-content-between">
        <span className="small text-muted d-none d-sm-inline">
          <i className="bi bi-chat-heart text-success me-1" aria-hidden="true" />
          Cho phép cộng đồng thả tim &amp; bình luận chia sẻ
        </span>
        <div className="d-flex gap-2 ms-auto">
          <Button variant="light" onClick={onClose} disabled={composer.busy}>
            Hủy
          </Button>
          <Button variant="success" type="submit" form="community-blog-form" disabled={composer.busy}>
            {composer.busy && <Spinner size="sm" className="me-2" animation="border" aria-hidden="true" />}
            {post?.post_id ? 'Lưu bài viết' : 'Đăng Bài Chia Sẻ'}
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  );
}
