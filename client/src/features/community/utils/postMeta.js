// client/src/features/community/utils/postMeta.js
// Mã hóa / giải mã metadata gọn nhẹ vào content (BLOG) và transcript (VIDEO)
// để tương thích 100% với backend hiện tại mà không làm lộ thẻ thô ra giao diện.

const VIDEO_META_PREFIX = '[[VIDEO|';
const LEGACY_EXPERT_PREFIX = '[[EXPERT|';
const DISCUSS_PREFIX = '[[DISCUSS|';

export const EXPERT_ROLES = [
  'Chuyên gia Dinh dưỡng',
  'Đầu bếp Chay chuyên nghiệp',
  'Bác sĩ Dinh dưỡng / Thực dưỡng',
  'Học viện / Tổ chức Ẩm thực Chay',
];

export const VIDEO_DIFFICULTIES = [
  { value: 'Cơ bản', label: 'Cơ bản (Ai cũng làm được)' },
  { value: 'Trung bình', label: 'Trung bình' },
  { value: 'Chuyên sâu', label: 'Chuyên sâu / Kiến thức dinh dưỡng' },
];

export const BLOG_TOPIC_TAGS = [
  { value: 'Mâm cơm chay hôm nay', icon: 'bi-egg-fried', prompt: 'Hôm nay gia đình bạn nấu món chay gì? Cùng khoe bên dưới nhé!' },
  { value: 'Hỏi đáp & Xin góp ý', icon: 'bi-question-circle-fill', prompt: 'Mọi người có mẹo hay công thức nào hay hơn không? Góp ý giúp mình nhé!' },
  { value: 'Kinh nghiệm sống xanh', icon: 'bi-stars', prompt: 'Bạn đã duy trì thói quen ăn chay thế nào? Chia sẻ cùng mọi người nhé!' },
  { value: 'Review món & quán ngon', icon: 'bi-geo-alt-fill', prompt: 'Ai từng thử món/quán này chưa? Cho mình xin cảm nhận nhé!' },
];

const sanitizePipe = (value = '') => String(value || '').replace(/\|/g, '/').replace(/\]\]/g, '').trim();

/**
 * Định dạng metadata cho Video:
 * [[VIDEO|<difficulty>|<1|0>|<expertName>|<expertRole>]]
 * - User thường đăng: verified = 0 (Video cộng đồng chờ nhận tương tác & đánh giá).
 * - Admin xét duyệt đưa lên Clip từ Chuyên gia: verified = 1 kèm tên & chức danh chuyên gia.
 */
export function encodeVideoTranscript({
  transcript = '',
  difficulty = '',
  isExpertVerified = false,
  expertName = '',
  expertRole = '',
}) {
  const cleanBody = String(transcript || '').trim();
  const cleanDiff = sanitizePipe(difficulty);
  const verifiedFlag = isExpertVerified ? '1' : '0';
  const cleanName = isExpertVerified ? sanitizePipe(expertName) : '';
  const cleanRole = isExpertVerified ? sanitizePipe(expertRole) : '';

  if (!cleanDiff && !isExpertVerified) return cleanBody;
  const header = `${VIDEO_META_PREFIX}${cleanDiff}|${verifiedFlag}|${cleanName}|${cleanRole}]]`;
  return cleanBody ? `${header}\n${cleanBody}` : header;
}

export function parseVideoTranscript(raw = '') {
  const text = String(raw || '');

  if (text.startsWith(VIDEO_META_PREFIX)) {
    const endIndex = text.indexOf(']]');
    if (endIndex !== -1) {
      const inner = text.slice(VIDEO_META_PREFIX.length, endIndex);
      const [difficulty = '', verifiedFlag = '0', expertName = '', expertRole = ''] = inner.split('|');
      const body = text.slice(endIndex + 2).replace(/^\r?\n/, '');
      const isExpertVerified = verifiedFlag === '1';
      return {
        difficulty: difficulty.trim(),
        isExpertVerified,
        expertName: isExpertVerified ? expertName.trim() : '',
        expertRole: isExpertVerified ? expertRole.trim() : '',
        body,
      };
    }
  }

  // Hỗ trợ đọc ngược định dạng cũ [[EXPERT|name|role|difficulty]]
  if (text.startsWith(LEGACY_EXPERT_PREFIX)) {
    const endIndex = text.indexOf(']]');
    if (endIndex !== -1) {
      const inner = text.slice(LEGACY_EXPERT_PREFIX.length, endIndex);
      const [expertName = '', expertRole = '', difficulty = ''] = inner.split('|');
      const body = text.slice(endIndex + 2).replace(/^\r?\n/, '');
      return {
        difficulty: difficulty.trim(),
        isExpertVerified: Boolean(expertName.trim()),
        expertName: expertName.trim(),
        expertRole: expertRole.trim(),
        body,
      };
    }
  }

  return { difficulty: '', isExpertVerified: false, expertName: '', expertRole: '', body: text };
}

export function isExpertVerifiedVideo(post) {
  if (!post) return false;
  const raw = post.video?.transcript ?? post.transcript ?? post.content ?? '';
  return parseVideoTranscript(raw).isExpertVerified;
}

export function encodeBlogContent({ content = '', topicTag = '', discussionPrompt = '' }) {
  const cleanBody = String(content || '').trim();
  const cleanTopic = sanitizePipe(topicTag);
  const cleanPrompt = sanitizePipe(discussionPrompt);
  if (!cleanTopic && !cleanPrompt) return cleanBody;
  const header = `${DISCUSS_PREFIX}${cleanTopic}|${cleanPrompt}]]`;
  return cleanBody ? `${header}\n${cleanBody}` : header;
}

export function parseBlogContent(raw = '') {
  const text = String(raw || '');
  if (!text.startsWith(DISCUSS_PREFIX)) {
    return { topicTag: '', discussionPrompt: '', body: text };
  }
  const endIndex = text.indexOf(']]');
  if (endIndex === -1) {
    return { topicTag: '', discussionPrompt: '', body: text };
  }
  const inner = text.slice(DISCUSS_PREFIX.length, endIndex);
  const [topicTag = '', discussionPrompt = ''] = inner.split('|');
  const body = text.slice(endIndex + 2).replace(/^\r?\n/, '');
  return {
    topicTag: topicTag.trim(),
    discussionPrompt: discussionPrompt.trim(),
    body,
  };
}
