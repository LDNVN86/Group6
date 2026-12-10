// client/src/features/recipes/components/RelatedContent.jsx
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { recipeService } from '../../../services/recipeService.js';

const DEBOUNCE_MS = 350;
const MIN_KEYWORD_LENGTH = 2;

/** Từ khóa tìm nội dung liên quan cho một công thức: hai từ đầu của tên món ("Phở Chay ..."). */
export function recipeKeyword(recipeName = '') {
  return recipeName.trim().split(/\s+/).slice(0, 2).join(' ');
}

/** Gợi ý video hướng dẫn và bài viết cộng đồng theo công thức đang xem / đang tìm (REQ-USR-07). */
export default function RelatedContent({ keyword, title = 'Video & bài viết liên quan' }) {
  const term = (keyword || '').trim();
  const [result, setResult] = useState({ term: '', videos: [], blogs: [] });

  useEffect(() => {
    if (term.length < MIN_KEYWORD_LENGTH) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      recipeService
        .getContentSuggestions(term, { signal: controller.signal })
        .then((data) => setResult({ term, ...data }))
        // Gợi ý chỉ là phần bổ sung: lỗi mạng không được chặn việc xem công thức.
        .catch(() => { if (!controller.signal.aborted) setResult({ term, videos: [], blogs: [] }); });
    }, DEBOUNCE_MS);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [term]);

  const items = result.term === term ? [...result.videos, ...result.blogs] : [];
  if (!items.length) return null;
  return (
    <section className="mt-4 mb-4" aria-label={title}>
      <h3 className="h6 fw-bold">{title}</h3>
      <ul className="list-unstyled d-grid gap-2 mb-0">
        {items.map((item) => (
          <li key={item.id} className="d-flex align-items-center gap-2">
            <i className={`bi ${item.type === 'VIDEO' ? 'bi-play-circle-fill text-danger' : 'bi-journal-text text-success'}`} aria-hidden="true" />
            <span className="text-break">
              {item.type === 'VIDEO' && item.url ? (
                <a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a>
              ) : (
                <Link to="/cong-dong">{item.title}</Link>
              )}
              <small className="text-secondary d-block">
                {item.type === 'VIDEO' ? 'Video hướng dẫn' : 'Bài viết cộng đồng'}{item.author ? ` · ${item.author}` : ''}
              </small>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
