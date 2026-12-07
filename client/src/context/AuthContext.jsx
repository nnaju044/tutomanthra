import { useState, useEffect, useCallback, useMemo } from 'react';
import { AuthContext } from './authContextDef.js';
import { authService } from '../services/auth.service.js';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;

    async function initializeAuth() {
      try {
        const res = await authService.getMe();
        if (isMounted) {
          if (res?.success && res?.data?.user) {
            setUser(res.data.user);
          } else {
            setUser(null);
          }
        }
      } catch {
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    initializeAuth();

    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback(async (email, password) => {
    setError(null);
    try {
      const res = await authService.login(email, password);
      if (res?.success && res?.data?.user) {
        setUser(res.data.user);
        return res.data.user;
      }
      throw new Error(res?.error?.message || 'Login failed');
    } catch (err) {
      setError(err.message || 'Login failed');
      throw err;
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      // Log errors silently during logout
    } finally {
      setUser(null);
    }
  }, []);

  const checkAuth = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await authService.getMe();
      if (res?.success && res?.data?.user) {
        setUser(res.data.user);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      error,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'admin',
      isTeacher: user?.role === 'teacher',
      login,
      logout,
      checkAuth,
    }),
    [user, loading, error, login, logout, checkAuth],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
