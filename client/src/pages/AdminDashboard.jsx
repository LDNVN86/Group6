import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export function AdminDashboard({ user, onLogout }) {
  const [members, setMembers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedMember, setSelectedMember] = useState(null);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [error, setError] = useState('');

  async function fetchMembers(q = searchQuery, status = statusFilter) {
    setLoadingList(true);
    setError('');
    try {
      const data = await api.adminListMembers({ q, status });
      setMembers(data.items ?? []);
    } catch (err) {
      setError(err.message || 'Failed to load members');
    } finally {
      setLoadingList(false);
    }
  }

  async function inspectMember(userId) {
    setLoadingDetail(true);
    setError('');
    try {
      const detail = await api.adminGetMember(userId);
      setSelectedMember(detail);
    } catch (err) {
      setError(err.message || 'Failed to load member details');
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleToggleStatus(member) {
    const nextStatus = member.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setTogglingId(member.userId);
    setError('');
    try {
      await api.adminToggleMemberStatus(member.userId, nextStatus);
      await fetchMembers();
      if (selectedMember && selectedMember.userId === member.userId) {
        await inspectMember(member.userId);
      }
    } catch (err) {
      setError(err.message || 'Failed to update member status');
    } finally {
      setTogglingId(null);
    }
  }

  useEffect(() => {
    fetchMembers('', '');
  }, []);

  function handleFilterSubmit(e) {
    e.preventDefault();
    fetchMembers(searchQuery, statusFilter);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <h1 className="topbar-title">Admin Dashboard</h1>
          <span className="muted">Signed in as {user.fullName} ({user.email})</span>
        </div>
        <div className="topbar-meta">
          <span className="badge badge-role">ADMIN</span>
          <button type="button" className="btn-secondary" onClick={onLogout}>
            Logout
          </button>
        </div>
      </header>

      {error && <div className="alert-error" role="alert">{error}</div>}

      <div className="split-grid">
        <section className="card">
          <h2>Registered Members</h2>

          <form className="toolbar" onSubmit={handleFilterSubmit}>
            <input
              type="search"
              aria-label="Search members"
              placeholder="Search by name, email, or ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => {
                const next = e.target.value;
                setStatusFilter(next);
                fetchMembers(searchQuery, next);
              }}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
            <button type="submit" className="btn-primary" disabled={loadingList}>
              Search
            </button>
          </form>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Member</th>
                  <th>Status</th>
                  <th>Content</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="muted">
                      {loadingList ? 'Loading members...' : 'No members match your filter.'}
                    </td>
                  </tr>
                ) : (
                  members.map((m) => (
                    <tr
                      key={m.userId}
                      className={selectedMember?.userId === m.userId ? 'row-selected' : ''}
                    >
                      <td>#{m.userId}</td>
                      <td>
                        <div><strong>{m.fullName}</strong></div>
                        <div className="muted">{m.email}</div>
                      </td>
                      <td>
                        <span className={`badge ${m.status === 'ACTIVE' ? 'badge-active' : 'badge-suspended'}`}>
                          {m.status}
                        </span>
                      </td>
                      <td className="muted">
                        {m.blogCount} blogs · {m.videoCount} videos
                      </td>
                      <td>
                        <div className="actions-cell">
                          <button
                            type="button"
                            className="btn-secondary"
                            onClick={() => inspectMember(m.userId)}
                          >
                            Inspect
                          </button>
                          <button
                            type="button"
                            className={m.status === 'ACTIVE' ? 'btn-danger' : 'btn-success'}
                            disabled={togglingId === m.userId}
                            onClick={() => handleToggleStatus(m)}
                          >
                            {togglingId === m.userId
                              ? 'Updating...'
                              : m.status === 'ACTIVE'
                                ? 'Suspend'
                                : 'Reactivate'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h2>Member Inspector</h2>
          {loadingDetail ? (
            <p className="muted">Loading member details...</p>
          ) : !selectedMember ? (
            <p className="muted">Select a member and click Inspect to view their profile, blogs, and videos.</p>
          ) : (
            <div>
              <div className="info-grid" style={{ marginBottom: 16 }}>
                <div className="info-item">
                  <div className="info-label">Full Name</div>
                  <div className="info-value">{selectedMember.fullName}</div>
                </div>
                <div className="info-item">
                  <div className="info-label">Email</div>
                  <div className="info-value">{selectedMember.email}</div>
                </div>
                <div className="info-item">
                  <div className="info-label">Status</div>
                  <div className="info-value">
                    <span
                      className={`badge ${
                        selectedMember.status === 'ACTIVE' ? 'badge-active' : 'badge-suspended'
                      }`}
                    >
                      {selectedMember.status}
                    </span>
                  </div>
                </div>
              </div>

              <h3>Blogs ({selectedMember.blogs?.length ?? 0})</h3>
              {selectedMember.blogs?.length ? (
                <div className="post-list" style={{ marginBottom: 16 }}>
                  {selectedMember.blogs.map((blog) => (
                    <div key={blog.post_id} className="post-card">
                      <strong>{blog.title}</strong>
                      <p className="muted" style={{ margin: '6px 0 0' }}>{blog.content}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted">No blogs published.</p>
              )}

              <h3>Videos ({selectedMember.videos?.length ?? 0})</h3>
              {selectedMember.videos?.length ? (
                <div className="post-list">
                  {selectedMember.videos.map((video) => (
                    <div key={video.post_id} className="post-card">
                      <strong>{video.title}</strong>
                      <div className="muted">URL: {video.video_url}</div>
                      <div className="muted">Duration: {video.duration ?? 0}s</div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="muted">No videos uploaded.</p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
