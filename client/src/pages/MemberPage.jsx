import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export function MemberPage({ user, onRefreshUser, onLogout }) {
  const [publicPosts, setPublicPosts] = useState([]);
  const [postTab, setPostTab] = useState('BLOG');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [duration, setDuration] = useState('180');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadPublicPosts() {
    try {
      const data = await api.getPublicPosts({ limit: 50 });
      setPublicPosts(data.items ?? []);
    } catch {
      // Ignore feed load failure if session expired
    }
  }

  useEffect(() => {
    loadPublicPosts();
  }, []);

  async function handleCreatePost(e) {
    e.preventDefault();
    setError('');
    setFeedback('');
    setSubmitting(true);
    try {
      if (postTab === 'BLOG') {
        await api.createBlog({ title, content });
        setFeedback('Blog published successfully.');
      } else {
        await api.createVideo({
          title,
          video_url: videoUrl,
          duration: Number(duration) || 0,
        });
        setFeedback('Video published successfully.');
      }
      setTitle('');
      setContent('');
      setVideoUrl('');
      await Promise.all([onRefreshUser(), loadPublicPosts()]);
    } catch (err) {
      setError(err.message || 'Failed to publish post');
    } finally {
      setSubmitting(false);
    }
  }

  const myPosts = user.posts ?? [];
  const myBlogs = user.blogs ?? [];
  const myVideos = user.videos ?? [];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1 className="topbar-title">Member Portal</h1>
          <span className="muted">Welcome back, {user.fullName}</span>
        </div>
        <div className="topbar-meta">
          <span className="badge badge-role">{user.roleName}</span>
          <span className={`badge ${user.status === 'ACTIVE' ? 'badge-active' : 'badge-suspended'}`}>
            {user.status}
          </span>
          <button type="button" className="btn-secondary" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      <section className="card">
        <h2>Account Information</h2>
        <div className="info-grid">
          <div className="info-item">
            <div className="info-label">User ID</div>
            <div className="info-value">#{user.userId}</div>
          </div>
          <div className="info-item">
            <div className="info-label">Full Name</div>
            <div className="info-value">{user.fullName}</div>
          </div>
          <div className="info-item">
            <div className="info-label">Email</div>
            <div className="info-value">{user.email}</div>
          </div>
          <div className="info-item">
            <div className="info-label">Role</div>
            <div className="info-value">{user.roleName} (role={user.role})</div>
          </div>
          <div className="info-item">
            <div className="info-label">Status</div>
            <div className="info-value">{user.status}</div>
          </div>
          <div className="info-item">
            <div className="info-label">Content Summary</div>
            <div className="info-value">
              {myPosts.length} Posts ({myBlogs.length} Blogs, {myVideos.length} Videos)
            </div>
          </div>
        </div>
      </section>

      <div className="split-grid">
        <section className="card">
          <h2>My Posts, Blogs &amp; Videos</h2>
          {myPosts.length === 0 ? (
            <p className="muted">You have not created any blogs or videos yet.</p>
          ) : (
            <div className="post-list">
              {myPosts.map((post) => (
                <article key={post.post_id} className="post-card">
                  <div className="post-header">
                    <strong>
                      #{post.post_id} · {post.post_type === 'BLOG' ? post.blog?.title : post.video?.title}
                    </strong>
                    <span className="badge badge-role">{post.post_type}</span>
                  </div>
                  {post.post_type === 'BLOG' && post.blog && (
                    <p style={{ margin: '6px 0' }}>{post.blog.content}</p>
                  )}
                  {post.post_type === 'VIDEO' && post.video && (
                    <div className="muted">
                      <div>URL: {post.video.video_url}</div>
                      <div>Duration: {post.video.duration ?? 0}s</div>
                    </div>
                  )}
                  <div className="muted">
                    Status: {post.status} · Created: {new Date(post.created_at).toLocaleDateString()}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <h2>Create New Content</h2>
          <div className="toolbar">
            <button
              type="button"
              className={postTab === 'BLOG' ? 'btn-primary' : 'btn-secondary'}
              onClick={() => setPostTab('BLOG')}
            >
              New Blog
            </button>
            <button
              type="button"
              className={postTab === 'VIDEO' ? 'btn-primary' : 'btn-secondary'}
              onClick={() => setPostTab('VIDEO')}
            >
              New Video
            </button>
          </div>

          {error && <div className="alert-error">{error}</div>}
          {feedback && <div className="alert-success">{feedback}</div>}

          <form className="form-grid" onSubmit={handleCreatePost}>
            <div className="field">
              <label htmlFor="post-title">Title</label>
              <input
                id="post-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={postTab === 'BLOG' ? 'Blog title...' : 'Video title...'}
              />
            </div>

            {postTab === 'BLOG' ? (
              <div className="field">
                <label htmlFor="blog-content">Content</label>
                <textarea
                  id="blog-content"
                  rows={4}
                  required
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your vegan recipe or blog..."
                />
              </div>
            ) : (
              <>
                <div className="field">
                  <label htmlFor="video-url">Video URL</label>
                  <input
                    id="video-url"
                    type="url"
                    required
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                  />
                </div>
                <div className="field">
                  <label htmlFor="video-duration">Duration (seconds)</label>
                  <input
                    id="video-duration"
                    type="number"
                    min="0"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                  />
                </div>
              </>
            )}

            <button type="submit" className="btn-primary" disabled={submitting}>
              {submitting ? 'Publishing...' : `Publish ${postTab === 'BLOG' ? 'Blog' : 'Video'}`}
            </button>
          </form>
        </section>
      </div>

      <section className="card">
        <h2>Public Community Feed (Active Members Only)</h2>
        <div className="post-list">
          {publicPosts.map((post) => (
            <article key={post.post_id} className="post-card">
              <div className="post-header">
                <strong>{post.post_type === 'BLOG' ? post.blog?.title : post.video?.title}</strong>
                <span className="badge badge-role">{post.post_type}</span>
              </div>
              <div className="muted">
                By {post.author?.full_name} ({post.author?.status})
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
