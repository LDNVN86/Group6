import { Navigate, Route, Routes } from 'react-router';
import { DatabaseProvider } from './hooks/useDatabase.js';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import AdminPortal from './pages/admin/AdminPortal.jsx';

export default function App() {
  return (
    <DatabaseProvider>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/dang-nhap" element={<LoginPage isRegister={false} />} />
        <Route path="/dang-ky" element={<LoginPage isRegister={true} />} />
        <Route path="/admin" element={<AdminPortal />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </DatabaseProvider>
  );
}
