/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AlertCircle, Loader2, RotateCcw } from 'lucide-react';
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
  const { activePage, cloudLoading, cloudError, retryLoadWorkspace } = useApp();

  if (cloudLoading) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center py-24 text-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#18181B]" />
          <p className="text-sm font-medium text-zinc-600">Loading live school records from Firebase...</p>
        </div>
      </Layout>
    );
  }

  if (cloudError && activePage !== 'settings') {
    return (
      <Layout>
        <div className="max-w-lg mx-auto my-12 bg-white border border-red-200 rounded-xl p-6 text-center space-y-3">
          <div className="w-11 h-11 rounded-lg bg-red-50 border border-red-200 text-[#DC2626] flex items-center justify-center mx-auto">
            <AlertCircle className="w-5 h-5" />
          </div>
          <h2 className="font-display text-base font-bold text-[#18181B]">Unable to load Firebase data</h2>
          <p className="text-sm text-zinc-600 leading-relaxed">{cloudError}</p>
          <button
            type="button"
            onClick={() => void retryLoadWorkspace()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Retry Connection
          </button>
        </div>
      </Layout>
    );
  }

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
