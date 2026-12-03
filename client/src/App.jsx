import { useEffect, useState } from 'react';
import { AdminDashboard } from './pages/AdminDashboard.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { MemberPage } from './pages/MemberPage.jsx';
import { api, getStoredToken, setStoredToken } from './services/api.js';

export function App() {
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);

  async function refreshUser() {
    const me = await api.getMe();
    setUser(me);
  }

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setCheckingSession(false);
      return;
    }
    api
      .getMe()
      .then((me) => setUser(me))
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setCheckingSession(false));
  }, []);

  async function handleLogout() {
    try {
      await api.logout();
    } catch {
      // Clear local session even if token already expired or revoked
    } finally {
      setStoredToken(null);
      setUser(null);
    }
  }

  if (checkingSession) {
    return (
      <div className="app-shell">
        <div className="card">Checking session...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={setUser} />;
  }

  if (user.role === 1) {
    return <AdminDashboard user={user} onLogout={handleLogout} />;
  }

  return <MemberPage user={user} onRefreshUser={refreshUser} onLogout={handleLogout} />;
}

export default App;
