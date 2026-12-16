// client/src/features/community/components/VideoPostComposer.jsx
import { Alert, Button, Col, Form, Modal, ProgressBar, Row, Spinner } from 'react-bootstrap';
import { usePostComposer } from '../hooks/usePostComposer.js';
import { EXPERT_ROLES, VIDEO_DIFFICULTIES } from '../utils/postMeta.js';
import PostVideoFields from './PostVideoFields.jsx';
import '../styles/community.css';

export default function VideoPostComposer({ post = {}, user, categories = [], onClose, onSaved }) {
  const isAdmin = user?.role === 1;
  const composer = usePostComposer({
    post,
    fixedPostType: 'VIDEO',
    canVerifyExpert: isAdmin,
    onSaved,
  });
  const {
    register,
    formState: { errors },
    watch,
  } = composer.form;

  const currentVideoUrl = watch('videoUrl');
  const currentThumbnailUrl = watch('thumbnailUrl');
  const isExpertVerified = watch('isExpertVerified');

  return (
    <Modal
      show
      onHide={onClose}
      backdrop="static"
      keyboard={!composer.busy}
      centered
      scrollable
      size="lg"
      className="cx-post-composer cx-composer-video"
    >
      <Modal.Header closeButton={!composer.busy} className="cx-composer-video-header">
        <div>
          <span className="cx-composer-eyebrow is-video">
            <i className={`bi ${isAdmin ? 'bi-patch-check-fill' : 'bi-camera-reels-fill'} me-1`} aria-hidden="true" />
            {isAdmin ? 'Quản trị Video · Xét duyệt Clip Chuyên Gia' : 'Video Cộng Đồng · Nhận Tương Tác & Đánh Giá'}
          </span>
          <Modal.Title className="fs-5 fw-bold mt-1">
            {post?.post_id
              ? 'Chỉnh sửa Video hướng dẫn'
              : isAdmin
                ? 'Đăng Video / Clip từ Chuyên Gia'
                : 'Đăng Video Hướng Dẫn Nấu Ăn Chay'}
          </Modal.Title>
        </div>
      </Modal.Header>

      <Modal.Body>
        <div className="cx-composer-callout is-video mb-3">
          <i className={`bi ${isAdmin ? 'bi-award-fill' : 'bi-stars'}`} aria-hidden="true" />
          <div>
            {isAdmin ? (
              <>
                <strong>Quyền xét duyệt Clip từ Chuyên gia (Admin)</strong>
                <p className="mb-0">
                  Bạn có thể xét duyệt công nhận video chất lượng cao từ cộng đồng để đưa lên mục <strong>Clip từ Chuyên gia</strong> kèm thông tin kiểm chứng.
                </p>
              </>
            ) : (
              <>
                <strong>Quy trình lên mục Clip từ Chuyên gia</strong>
                <p className="mb-0">
                  Video bạn đăng sẽ hiển thị trên Cộng đồng để nhận lượt thích, bình luận và đánh giá thực tế. Sau khi xem xét mức độ tương tác &amp; chất lượng, <strong>Admin sẽ tuyển chọn đưa lên mục Clip từ Chuyên gia</strong>.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="cx-post-author-row mb-3">
          <span className="cx-post-avatar is-video" aria-hidden="true">
            {(post?.author?.full_name || user?.full_name)?.slice(0, 1) || <i className="bi bi-person" />}
          </span>
          <div>
            <strong>{post?.author?.full_name || user?.full_name}</strong>
            <span className="cx-post-metadata">
              <i className="bi bi-play-circle me-1" aria-hidden="true" />
              {isAdmin
                ? 'Chỉnh sửa / xét duyệt bởi Quản trị viên'
                : 'Đăng video để nhận lượt thích & đánh giá từ cộng đồng'}
            </span>
          </div>
        </div>

        <Form id="community-video-form" onSubmit={composer.submit} noValidate>
          <fieldset disabled={composer.busy}>
            <Row className="g-2 mb-3">
              <Col xs={12} md={8}>
                <Form.Group controlId="video-post-title">
                  <Form.Label>
                    Tiêu đề video hướng dẫn <span className="text-danger">*</span>
                  </Form.Label>
                  <Form.Control
                    {...register('title')}
                    maxLength={255}
                    autoFocus
                    placeholder="VD: Hướng dẫn nấu phở chay nước dùng rau củ ngọt thanh tại nhà"
                    isInvalid={Boolean(errors.title)}
                    aria-required="true"
                  />
                  <Form.Control.Feedback type="invalid">{errors.title?.message}</Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col xs={12} md={4}>
                <Form.Group controlId="video-post-difficulty">
                  <Form.Label>Mức độ thực hành</Form.Label>
                  <Form.Select {...register('difficulty')}>
                    {VIDEO_DIFFICULTIES.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>

            <Form.Group controlId="video-post-category" className="mb-3">
              <Form.Label>Chuyên mục</Form.Label>
              <Form.Select {...register('categoryId')} isInvalid={Boolean(errors.categoryId)}>
                <option value="">Chọn chủ đề phù hợp (Tùy chọn)</option>
                {categories.map((c) => (
                  <option key={c.category_id} value={c.category_id}>
                    {c.name}
                  </option>
                ))}
              </Form.Select>
            </Form.Group>

            <PostVideoFields
              composer={composer}
              register={register}
              errors={errors}
              currentVideoUrl={currentVideoUrl}
              currentThumbnailUrl={currentThumbnailUrl}
            />

            {/* Khung xét duyệt Clip từ Chuyên gia — CHỈ hiển thị cho Admin */}
            {isAdmin && (
              <div className="cx-expert-credential-box mt-3">
                <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                  <div className="cx-expert-credential-title mb-0">
                    <i className="bi bi-patch-check-fill" aria-hidden="true" />
                    Xét duyệt đưa lên Clip từ Chuyên gia (Admin)
                  </div>
                  <Form.Check
                    type="switch"
                    id="admin-expert-verify-switch"
                    label="Công nhận Clip Chuyên gia"
                    {...register('isExpertVerified')}
                  />
                </div>
                {isExpertVerified && (
                  <Row className="g-2 mt-1">
                    <Col xs={12} md={6}>
                      <Form.Group controlId="video-expert-name">
                        <Form.Label className="small">
                          Chuyên gia / Đơn vị công nhận <span className="text-danger">*</span>
                        </Form.Label>
                        <Form.Control
                          {...register('expertName')}
                          maxLength={120}
                          placeholder="VD: BS. Nguyễn Minh An · Viện Dinh Dưỡng"
                          isInvalid={Boolean(errors.expertName)}
                        />
                        <Form.Control.Feedback type="invalid">{errors.expertName?.message}</Form.Control.Feedback>
                      </Form.Group>
                    </Col>
                    <Col xs={12} md={6}>
                      <Form.Group controlId="video-expert-role">
                        <Form.Label className="small">Chức danh / Chứng nhận</Form.Label>
                        <Form.Select {...register('expertRole')}>
                          {EXPERT_ROLES.map((role) => (
                            <option key={role} value={role}>
                              {role}
                            </option>
                          ))}
                        </Form.Select>
                      </Form.Group>
                    </Col>
                  </Row>
                )}
              </div>
            )}
          </fieldset>
        </Form>

        {composer.error && (
          <Alert variant="danger" className="mt-3" role="alert">
            {composer.error}
          </Alert>
        )}

        {composer.uploading && (
          <div className="mt-3" role="status">
            <p className="small mb-2">Đang tải video / ảnh bìa lên máy chủ ({composer.progress}%)...</p>
            <ProgressBar now={composer.progress} label={`${composer.progress}%`} variant="warning" animated />
          </div>
        )}
      </Modal.Body>

      <Modal.Footer className="justify-content-between">
        <span className="small text-muted d-none d-sm-inline">
          <i className="bi bi-heart-pulse text-warning me-1" aria-hidden="true" />
          {isAdmin
            ? 'Lưu thay đổi & cập nhật trạng thái Clip từ Chuyên gia'
            : 'Nhận tương tác từ cộng đồng · Admin xem xét đưa lên Clip Chuyên gia'}
        </span>
        <div className="d-flex gap-2 ms-auto">
          <Button variant="light" onClick={onClose} disabled={composer.busy}>
            Hủy
          </Button>
          <Button variant="warning" className="text-dark fw-bold" type="submit" form="community-video-form" disabled={composer.busy}>
            {composer.busy && <Spinner size="sm" className="me-2" animation="border" aria-hidden="true" />}
            {post?.post_id ? 'Lưu thay đổi Video' : 'Đăng Video Cộng Đồng'}
          </Button>
        </div>
      </Modal.Footer>
    </Modal>
  );
}
