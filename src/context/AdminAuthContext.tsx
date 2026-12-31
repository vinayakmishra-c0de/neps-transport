import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import {
  getFirebaseAuth,
  isFirebaseConfigured,
  isFirebaseReady,
  missingFirebaseEnvVars,
} from '../utils/firebase';
import { formatErrorMessage } from '../utils/errors';

interface AdminAuthContextValue {
  user: User | null;
  email: string | null;
  loading: boolean;
  isAuthenticated: boolean;
  isConfigured: boolean;
  missingEnvVars: string[];
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
}

const AdminAuthContext = createContext<AdminAuthContextValue | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseReady());

  useEffect(() => {
    if (!isFirebaseReady()) {
      setLoading(false);
      setUser(null);
      return;
    }

    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(
      auth,
      (nextUser) => {
        setUser(nextUser);
        setLoading(false);
      },
      (err) => {
        console.error('Firebase Auth state error:', err);
        setUser(null);
        setLoading(false);
      },
    );

    return unsubscribe;
  }, []);

  const login = useCallback(async (inputEmail: string, inputPassword: string) => {
    if (!isFirebaseReady()) {
      return {
        ok: false,
        error: 'Firebase is not configured yet. Please set the VITE_FIREBASE_* environment variables.',
      };
    }

    const cleanEmail = inputEmail.trim();
    if (!cleanEmail || !inputPassword) {
      return {
        ok: false,
        error: 'Please enter both email and password.',
      };
    }

    try {
      const cred = await signInWithEmailAndPassword(getFirebaseAuth(), cleanEmail, inputPassword);
      setUser(cred.user);
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: formatErrorMessage(err, 'Unable to sign in. Please check your email and password.'),
      };
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      if (isFirebaseReady()) {
        await signOut(getFirebaseAuth());
      }
      setUser(null);
    } catch (err) {
      console.error('Sign out error:', formatErrorMessage(err, 'Could not sign out.'));
    }
  }, []);

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        email: user?.email ?? null,
        loading,
        isAuthenticated: Boolean(user),
        isConfigured: isFirebaseConfigured,
        missingEnvVars: missingFirebaseEnvVars,
        login,
        logout,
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
