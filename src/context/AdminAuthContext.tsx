import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

interface AdminAuthContextValue {
  token: string | null;
  username: string | null;
  configured: boolean | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  setupAdmin: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  refreshStatus: () => Promise<void>;
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  // Keep admin session token strictly in React memory (never localStorage/sessionStorage).
  const [token, setToken] = useState<string | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', {
        method: 'GET',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) {
        setConfigured(true);
        return;
      }
      const data = (await res.json()) as { configured?: unknown };
      setConfigured(Boolean(data.configured));
    } catch {
      setConfigured(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const login = useCallback(async (inputUsername: string, inputPassword: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          username: inputUsername.trim(),
          password: inputPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        username?: string;
        error?: string;
      };
      if (!res.ok || !data.token || !data.username) {
        return {
          ok: false,
          error: data.error || 'Invalid username or password.',
        };
      }
      setToken(data.token);
      setUsername(data.username);
      setConfigured(true);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Unable to reach the login server. Please try again.',
      };
    }
  }, []);

  const setupAdmin = useCallback(async (inputUsername: string, inputPassword: string) => {
    try {
      const res = await fetch('/api/auth/setup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          username: inputUsername.trim(),
          password: inputPassword,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        token?: string;
        username?: string;
        error?: string;
      };
      if (!res.ok || !data.token || !data.username) {
        if (res.status === 409) {
          setConfigured(true);
        }
        return {
          ok: false,
          error: data.error || 'Could not save admin credentials.',
        };
      }
      setToken(data.token);
      setUsername(data.username);
      setConfigured(true);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Unable to reach the setup server. Please try again.',
      };
    }
  }, []);

  const logout = useCallback(async () => {
    const activeToken = token;
    setToken(null);
    setUsername(null);
    if (!activeToken) return;
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${activeToken}`,
        },
      });
    } catch {
      // Token is already cleared from memory.
    }
  }, [token]);

  const authFetch = useCallback(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      const res = await fetch(input, { ...init, headers });
      if (res.status === 401 && token) {
        setToken(null);
        setUsername(null);
      }
      return res;
    },
    [token],
  );

  return (
    <AdminAuthContext.Provider
      value={{
        token,
        username,
        configured,
        loading,
        isAuthenticated: Boolean(token),
        login,
        setupAdmin,
        logout,
        refreshStatus,
        authFetch,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}
