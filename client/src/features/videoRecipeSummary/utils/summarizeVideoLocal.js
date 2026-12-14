const COMMON_INGREDIENTS = [
  'đậu hũ',
  'đậu hũ non',
  'nấm hương',
  'nấm đùi gà',
  'nấm rơm',
  'cà chua',
  'cà rốt',
  'củ cải trắng',
  'mía lau',
  'hoa hồi',
  'quế',
  'hành tây',
  'gừng',
  'rong biển',
  'bơ',
  'hạt chia',
  'đậu gà',
  'khoai lang',
  'nước cốt dừa',
  'xà lách',
  'bánh phở',
  'bún',
  'nước tương',
  'dầu mè',
  'rau củ',
  'hành boa-rô',
  'sả',
  'tiêu',
  'bột cà ri',
];

/**
 * Extracts structured ingredients, step-by-step instructions, and cooking tips
 * from a video post's transcript / content / title (fallback when Speech-to-Text API
 * is unavailable or video is a non-YouTube upload).
 */
export function buildStructuredVideoSummary(post = {}) {
  const title = post.title || post.video?.title || 'Công thức nấu ăn chay';
  const rawSource = [post.transcript, post.video?.transcript, post.content]
    .filter(Boolean)
    .join('\n')
    .trim();

  const lower = `${title} ${rawSource}`.toLowerCase();
  const detectedIngredients = COMMON_INGREDIENTS.filter((ing) => lower.includes(ing));
  const ingredients =
    detectedIngredients.length > 0
      ? detectedIngredients.map((item) => item.charAt(0).toUpperCase() + item.slice(1))
      : ['Nguyên liệu chính theo video hướng dẫn', 'Gia vị thuần chay cơ bản (muối, nước tương, hạt nêm nấm)'];

  // Split transcript/content into concise numbered steps
  let steps = [];
  if (rawSource) {
    steps = rawSource
      .split(/(?:Bước\s*\d+\s*[:.-]?|\n+|(?<=[.!?;])\s+)/i)
      .map((s) => s.trim())
      .filter((s) => s.length >= 12);
  }

  if (steps.length < 2) {
    steps = [
      `Sơ chế sạch các nguyên liệu (${ingredients.slice(0, 3).join(', ')}) và để ráo nước.`,
      `Chế biến theo đúng trình tự trong video "${title}", nêm nếm gia vị chay vừa ăn.`,
      'Trình bày ra đĩa/tô và thưởng thức khi còn nóng để giữ trọn hương vị tự nhiên.',
    ];
  }

  const durationSec = Number(post.duration || post.video?.duration || 0);
  const estimatedMinutes = durationSec > 0 ? Math.max(10, Math.round(durationSec / 60) * 3) : 20;

  return {
    title,
    estimatedMinutes,
    ingredients,
    steps: steps.slice(0, 6),
    tip: 'Có thể điều chỉnh gia vị chay (nước tương, dầu mè, hạt nêm nấm) theo chế độ ăn của riêng bạn.',
  };
}
