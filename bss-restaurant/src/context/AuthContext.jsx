import { useState, useEffect, useCallback } from 'react';
import { api, getAuthToken, setAuthToken } from '../api/client';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(() => Boolean(getAuthToken()));

  useEffect(() => {
    const token = getAuthToken();
    if (!token) return;

    let active = true;
    Promise.all([
      api.get('/auth/me'),
      api.get('/admin/settings').catch(() => ({ settings: null })),
    ])
      .then(([meRes, settingsRes]) => {
        if (!active) return;
        setUser(meRes.user);
        if (settingsRes.settings) setSettings(settingsRes.settings);
      })
      .catch(() => {
        if (!active) return;
        setAuthToken('');
        setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    setAuthToken(res.token);
    setUser(res.user);
    const settingsRes = await api.get('/admin/settings').catch(() => ({ settings: null }));
    if (settingsRes.settings) setSettings(settingsRes.settings);
    return res.user;
  };

  const logout = () => {
    setAuthToken('');
    setUser(null);
  };

  const updateUser = (nextUser) => {
    setUser((prev) => (prev ? { ...prev, ...nextUser } : nextUser));
  };

  const refreshSettings = async () => {
    const res = await api.get('/admin/settings');
    setSettings(res.settings);
    return res.settings;
  };

  const hasPermission = useCallback(
    (...required) => {
      if (!user) return false;
      if (user.role === 'superadmin') return true;
      const set = new Set(user.permissions || []);
      return required.some((perm) => set.has(perm));
    },
    [user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        settings,
        loading,
        login,
        logout,
        updateUser,
        refreshSettings,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
