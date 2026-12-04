import { createContext, createElement, useContext, useState, useCallback, useEffect } from 'react';
import { adminApi, setApiMockRole } from '../services/adminApi.js';

const STORAGE_KEY = 'vegan_mock_user';

export const DEMO_ACCOUNTS = [
  {
    user_id: 1,
    email: 'admin@group6vegan.vn',
    password: 'admin123',
    full_name: 'Group6 Admin',
    role: 1,
    roleName: 'ADMIN',
  },
  {
    user_id: 2,
    email: 'lan.nguyen@example.com',
    password: 'member123',
    full_name: 'Nguyễn Thị Lan',
    role: 2,
    roleName: 'MEMBER',
  },
];

function loadSavedUser() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.email ? parsed : null;
  } catch {
    return null;
  }
}

function saveUser(user) {
  try {
    if (user) {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

const DatabaseContext = createContext(null);

export function DatabaseProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = loadSavedUser();
    setApiMockRole(saved ? String(saved.role) : 'guest');
    return saved;
  });
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    setApiMockRole(user ? String(user.role) : 'guest');
    saveUser(user);
  }, [user]);

  const roleKey = user ? String(user.role) : 'guest';

  const switchRole = useCallback((nextRole) => {
    const key = String(nextRole);
    if (key === '1') {
      const admin = DEMO_ACCOUNTS[0];
      const next = { user_id: admin.user_id, email: admin.email, full_name: admin.full_name, role: 1, roleName: 'ADMIN' };
      setApiMockRole('1');
      setUser(next);
    } else if (key === '2') {
      const member = DEMO_ACCOUNTS[1];
      const next = { user_id: member.user_id, email: member.email, full_name: member.full_name, role: 2, roleName: 'MEMBER' };
      setApiMockRole('2');
      setUser(next);
    } else {
      setApiMockRole('guest');
      setUser(null);
    }
  }, []);

  const loginWithCredentials = useCallback((email, password) => {
    const normalized = String(email || '').trim().toLowerCase();
    const matched = DEMO_ACCOUNTS.find((acc) => acc.email.toLowerCase() === normalized);
    if (!matched) {
      throw new Error('Email chưa tồn tại trong tài khoản demo (thử admin@group6vegan.vn hoặc lan.nguyen@example.com)');
    }
    if (matched.password !== password) {
      throw new Error('Mật khẩu không chính xác');
    }
    const loggedIn = {
      user_id: matched.user_id,
      email: matched.email,
      full_name: matched.full_name,
      role: matched.role,
      roleName: matched.roleName,
    };
    setApiMockRole(String(loggedIn.role));
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const registerMockMember = useCallback(({ full_name, email }) => {
    const loggedIn = {
      user_id: Date.now() % 100000,
      email: String(email).trim().toLowerCase(),
      full_name: String(full_name).trim(),
      role: 2,
      roleName: 'MEMBER',
    };
    setApiMockRole('2');
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const logout = useCallback(() => {
    setApiMockRole('guest');
    setUser(null);
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  const resetMockDatabase = useCallback(async () => {
    await adminApi.resetMock();
    setRefreshTick((t) => t + 1);
  }, []);

  return createElement(
    DatabaseContext.Provider,
    {
      value: {
        user,
        roleKey,
        switchRole,
        loginWithCredentials,
        registerMockMember,
        logout,
        refreshTick,
        triggerRefresh,
        resetMockDatabase,
      },
    },
    children,
  );
}

export function useDatabase() {
  const ctx = useContext(DatabaseContext);
  if (!ctx) {
    throw new Error('useDatabase must be used inside DatabaseProvider');
  }
  return ctx;
}
