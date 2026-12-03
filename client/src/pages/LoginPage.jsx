import { useState } from 'react';
import { api, setStoredToken } from '../services/api.js';

export function LoginPage({ onLoginSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.login(email.trim(), password);
      setStoredToken(data.accessToken);
      const me = await api.getMe();
      onLoginSuccess(me);
    } catch (err) {
      setStoredToken(null);
      setError(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail, demoPassword) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  }

  return (
    <div className="login-wrapper">
      <div className="card">
        <h2>SWP391_3W Login</h2>
        <p className="muted">Sign in as a Member or Administrator.</p>

        {error && <div className="alert-error" role="alert">{error}</div>}

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>

          <div className="field">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
          </div>

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="quick-demos">
          <span className="muted" style={{ width: '100%' }}>Quick fill demo accounts:</span>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fillDemo('admin@veganplatform.com', 'Admin123!')}
          >
            Admin
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fillDemo('linh.nguyen@example.com', 'Member123!')}
          >
            Active Member (Linh)
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fillDemo('hoa.le@example.com', 'Member123!')}
          >
            Suspended Member (Hoa)
          </button>
        </div>
      </div>
    </div>
  );
}
