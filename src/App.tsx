/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import { AppProvider, useApp } from './context/AppContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { TransportPage } from './pages/TransportPage';
import { TeachersPage } from './pages/TeachersPage';
import { StaffPage } from './pages/StaffPage';
import { SettingsPage } from './pages/SettingsPage';

function AppContent() {
  const { activePage } = useApp();

  return (
    <Layout>
      {activePage === 'dashboard' && <DashboardPage />}
      {activePage === 'transport' && <TransportPage />}
      {activePage === 'teachers' && <TeachersPage />}
      {activePage === 'staff' && <StaffPage />}
      {activePage === 'settings' && <SettingsPage />}
    </Layout>
  );
}

function AuthGate() {
  const { isAuthenticated, loading } = useAdminAuth();

  if (loading) {
    return (
      <div className="min-h-screen w-full bg-[#001B4E] flex flex-col items-center justify-center text-white gap-3">
        <div
          className="text-4xl font-extrabold tracking-tight"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          NEPS
        </div>
        <div className="flex items-center gap-2 text-sm text-blue-100/80">
          <Loader2 className="w-4 h-4 animate-spin text-[#FDEE00]" />
          <span>Checking admin session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginPage />;
  }

  return (
    <AppProvider>
      <AppContent />
    </AppProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AdminAuthProvider>
        <AuthGate />
      </AdminAuthProvider>
    </ErrorBoundary>
  );
}
