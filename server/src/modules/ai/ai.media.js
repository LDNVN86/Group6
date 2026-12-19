import { Router } from 'express';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../middleware/error.middleware.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import { UPLOAD_ROOT } from '../../middleware/upload.middleware.js';
import { sendSuccess } from '../../utils/response.js';

const router = Router();
const recipeSchema = z.object({
  title: z.string().min(1), transcript: z.string().trim().min(1),
  ingredients: z.array(z.string()).min(1), steps: z.array(z.string()).min(1),
});

async function analyze(part, prompt, schema) {
  if (!env.GEMINI_API_KEY) throw new AppError('Chưa cấu hình Gemini cho phân tích ảnh và video.', 503);
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(env.GEMINI_MODEL) + ':generateContent';
  const response = await fetch(url, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    signal: AbortSignal.timeout(90000),
    body: JSON.stringify({ contents: [{ parts: [part, { text: prompt }] }], generationConfig: { responseMimeType: 'application/json' } }),
  });
  if (!response.ok) throw new AppError('Dịch vụ phân tích media chưa phản hồi thành công.', 502);
  const body = await response.json();
  try {
    return schema.parse(JSON.parse(body.candidates[0].content.parts.map((p) => p.text || '').join('')));
  } catch {
    throw new AppError('Không đủ thông tin trong media để trả về kết quả đáng tin cậy.', 422);
  }
}

router.post('/video-summary', requireAuth, async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.body.postId);
  const post = await prisma.post.findFirst({ where: { post_id: id, deleted_at: null,
    OR: [{ status: 'PUBLISHED' }, { author_id: req.user.userId }] }, include: { video: true } });
  if (!post?.video?.video_url) throw new AppError('Không tìm thấy video.', 404);
  const source = new URL(post.video.video_url, 'http://localhost');
  let part;
  if (source.protocol === 'https:' && ['www.youtube.com','youtube.com','youtu.be','m.youtube.com'].includes(source.hostname)) {
    part = { fileData: { fileUri: source.href } };
  } else {
    const local = /^\/api\/(?:v1\/)?uploads\/videos\/([\w-]+\.(mp4|webm))$/i.exec(source.pathname);
    if (!local) throw new AppError('Hỗ trợ video YouTube công khai hoặc video đã tải lên ứng dụng.', 422);
    const file = path.join(UPLOAD_ROOT, 'videos', local[1]);
    if ((await stat(file)).size > 50 * 1024 * 1024) {
      throw new AppError('Chỉ hỗ trợ tóm tắt AI cho video cục bộ tối đa 50 MB.', 413);
    }
    const bytes = await readFile(file);
    part = { inlineData: { mimeType: 'video/' + local[2].toLowerCase(), data: bytes.toString('base64') } };
  }
  const recipe = await analyze(part,'Nghe lời nói trong video nấu ăn. Chép lại lời hướng dẫn, trích nguyên liệu và tóm tắt các bước bằng tiếng Việt. Trả JSON {title,transcript,ingredients:[],steps:[]}. Không có lời hướng dẫn thì trả transcript rỗng. Không tự đặt công thức.',recipeSchema);
  return sendSuccess(res, recipe);
});
export default router;
