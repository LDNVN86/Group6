// D:/SWP391/SWP391/client/src/features/community/hooks/usePostComposer.js
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  MAX_POST_ATTACHMENTS,
  validateImageFile,
  validateVideoFile,
} from '../../../utils/postAttachments.js';
import { savePost, uploadPostMedia } from '../../../services/communityService.js';
import {
  EXPERT_ROLES,
  encodeBlogContent,
  encodeVideoTranscript,
  parseBlogContent,
  parseVideoTranscript,
} from '../utils/postMeta.js';

export function extractYouTubeId(url) {
  if (!url || typeof url !== 'string') return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/
  );
  return match ? match[1] : null;
}

const COMPOSER_SCHEMA = z
  .object({
    postType: z.enum(['BLOG', 'VIDEO']).default('BLOG'),
    title: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập tiêu đề.')
      .max(255, 'Tiêu đề tối đa 255 ký tự.'),
    content: z.string().max(48000).optional(),
    topicTag: z.string().max(120).optional(),
    discussionPrompt: z.string().max(300).optional(),
    videoUrl: z.string().max(500).optional(),
    thumbnailUrl: z.string().max(500).optional(),
    transcript: z.string().max(48000).optional(),
    difficulty: z.string().max(60).optional(),
    isExpertVerified: z.boolean().optional(),
    expertName: z.string().max(120).optional(),
    expertRole: z.string().max(120).optional(),
    categoryId: z.preprocess(
      (value) => (value === '' ? null : value),
      z.coerce.number().int().positive().nullable().optional()
    ),
  })
  .superRefine((data, ctx) => {
    if (data.postType === 'BLOG') {
      if (!data.content?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['content'],
          message: 'Vui lòng nhập nội dung chia sẻ.',
        });
      }
    } else if (data.postType === 'VIDEO') {
      if (!data.videoUrl?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['videoUrl'],
          message: 'Vui lòng nhập link video hoặc tải tệp video lên.',
        });
      }
      if (data.isExpertVerified && !data.expertName?.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['expertName'],
          message: 'Vui lòng nhập tên chuyên gia / đơn vị công nhận.',
        });
      }
    }
  });

export function usePostComposer({ post = {}, fixedPostType = null, canVerifyExpert = false, onSaved }) {
  const initialPostType =
    fixedPostType ||
    (post.post_type === 'VIDEO' || post.video_url || post.video ? 'VIDEO' : 'BLOG');
  const [postType, setPostType] = useState(initialPostType);

  const parsedBlog = parseBlogContent(post.content || post.blog?.content || '');
  const parsedVideo = parseVideoTranscript(
    post.transcript || post.video?.transcript || (initialPostType === 'VIDEO' ? post.content : '') || ''
  );

  const initialAttachments = (post.attachments || []).map((a) => ({
    id:
      a.attachment_id ||
      a.id ||
      (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : String(Math.random())),
    url: a.file_url || a.url,
    type: a.file_type || a.type || 'image',
    name: a.file_name || a.name || '',
  }));
  const [attachments, setAttachments] = useState(initialAttachments);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const submitting = useRef(false);

  const form = useForm({
    resolver: zodResolver(COMPOSER_SCHEMA),
    defaultValues: {
      postType: initialPostType,
      title: post.title || post.blog?.title || post.video?.title || '',
      content: parsedBlog.body,
      topicTag: parsedBlog.topicTag,
      discussionPrompt: parsedBlog.discussionPrompt,
      videoUrl: post.videoUrl || post.video_url || post.video?.video_url || '',
      thumbnailUrl: post.thumbnailUrl || post.thumbnail_url || post.video?.thumbnail_url || post.image || '',
      transcript: parsedVideo.body,
      difficulty: parsedVideo.difficulty || 'Cơ bản',
      isExpertVerified: Boolean(parsedVideo.isExpertVerified),
      expertName: parsedVideo.expertName || '',
      expertRole: parsedVideo.expertRole || EXPERT_ROLES[0],
      categoryId: post.categoryId || post.category_id || post.post_categories?.[0]?.category_id || '',
    },
  });

  const changePostType = (type) => {
    setPostType(type);
    form.setValue('postType', type);
    form.clearErrors();
    setError('');
  };

  const handleVideoUrlChange = (e) => {
    const val = e.target.value;
    form.setValue('videoUrl', val, { shouldValidate: true });
    const ytId = extractYouTubeId(val);
    if (ytId && !form.getValues('thumbnailUrl')) {
      const autoThumb = `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`;
      form.setValue('thumbnailUrl', autoThumb);
    }
  };

  async function uploadDirectVideo(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const videoProblem = validateVideoFile(file);
    if (videoProblem) {
      setError(videoProblem);
      return;
    }

    setError('');
    setUploading(true);
    setProgress(0);

    try {
      const uploaded = await uploadPostMedia([file], (progressEvent) => {
        if (progressEvent.total) {
          setProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      });
      if (uploaded[0]?.url) {
        form.setValue('videoUrl', uploaded[0].url, { shouldValidate: true });
      }
    } catch (failure) {
      setError(failure.message || 'Không thể tải video lên máy chủ.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  async function uploadThumbnail(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const imageProblem = validateImageFile(file);
    if (imageProblem) {
      setError(imageProblem);
      return;
    }

    setError('');
    setUploading(true);
    setProgress(0);

    try {
      const uploaded = await uploadPostMedia([file], (progressEvent) => {
        if (progressEvent.total) {
          setProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      });
      if (uploaded[0]?.url) {
        form.setValue('thumbnailUrl', uploaded[0].url);
      }
    } catch (failure) {
      setError(failure.message || 'Không thể tải ảnh bìa lên máy chủ.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  /** Form Bài viết chỉ nhận hình ảnh để tách biệt rõ ràng với form Video. */
  async function selectFiles(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;

    if (attachments.length + files.length > MAX_POST_ATTACHMENTS) {
      setError(`Mỗi bài viết chỉ đính kèm tối đa ${MAX_POST_ATTACHMENTS} hình ảnh.`);
      return;
    }
    for (const file of files) {
      const imageProblem = validateImageFile(file);
      if (imageProblem) {
        setError('Form Bài viết chỉ hỗ trợ hình ảnh (JPG, PNG, WebP). Để đăng video, hãy dùng form Đăng Video Cộng Đồng.');
        return;
      }
    }

    setError('');
    setUploading(true);
    setProgress(0);

    try {
      const uploaded = await uploadPostMedia(files, (progressEvent) => {
        if (progressEvent.total) {
          setProgress(Math.round((progressEvent.loaded * 100) / progressEvent.total));
        }
      });

      const newItems = uploaded.map((file) => ({
        id: crypto.randomUUID(),
        url: file.url,
        type: 'image',
        name: file.name,
      }));

      setAttachments((current) => [...current, ...newItems]);
    } catch (failure) {
      setError(failure.message || 'Không thể tải ảnh lên. Vui lòng thử lại.');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  function removeAttachment(attachment) {
    setAttachments((current) => current.filter((item) => item.id !== attachment.id));
    setError('');
  }

  async function submit(values) {
    if (submitting.current || uploading) return;
    submitting.current = true;
    setError('');

    try {
      // User thường không được tự gắn nhãn chuyên gia; giữ nguyên trạng thái đã duyệt (nếu sửa bài cũ) hoặc false.
      const resolvedVerified = canVerifyExpert
        ? Boolean(values.isExpertVerified)
        : Boolean(parsedVideo.isExpertVerified);
      const resolvedExpertName = canVerifyExpert ? values.expertName : parsedVideo.expertName;
      const resolvedExpertRole = canVerifyExpert ? values.expertRole : parsedVideo.expertRole;

      const preparedValues =
        postType === 'VIDEO'
          ? {
              ...values,
              postType: 'VIDEO',
              transcript: encodeVideoTranscript({
                transcript: values.transcript,
                difficulty: values.difficulty,
                isExpertVerified: resolvedVerified,
                expertName: resolvedExpertName,
                expertRole: resolvedExpertRole,
              }),
            }
          : {
              ...values,
              postType: 'BLOG',
              content: encodeBlogContent({
                content: values.content,
                topicTag: values.topicTag,
                discussionPrompt: values.discussionPrompt,
              }),
            };

      const result = await savePost({
        postId: post.post_id,
        values: preparedValues,
        attachments: postType === 'BLOG' ? attachments : [],
        postType,
      });
      onSaved(result);
    } catch (failure) {
      setError(failure.message || 'Không thể lưu nội dung. Vui lòng thử lại.');
    } finally {
      submitting.current = false;
    }
  }

  return {
    form,
    postType,
    changePostType,
    handleVideoUrlChange,
    uploadDirectVideo,
    uploadThumbnail,
    attachments,
    selectFiles,
    removeAttachment,
    submit: (event) => form.handleSubmit(submit)(event),
    busy: form.formState.isSubmitting || uploading,
    error,
    uploading,
    progress,
  };
}
