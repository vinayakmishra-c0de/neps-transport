import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { formatErrorMessage } from '../utils/errors';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): State {
    return { hasError: true, message: formatErrorMessage(error, 'Unexpected rendering error.') };
  }

  componentDidCatch(error: Error) {
    console.error('CampusFleet ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FA] p-6">
        <div className="max-w-md w-full bg-white border border-zinc-200 rounded-xl overflow-hidden text-center">
          <div className="h-1 bg-[#FDEE00]" />
          <div className="p-6">
            <div className="w-12 h-12 rounded-lg bg-[#18181B] text-[#FDEE00] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="font-display text-lg font-bold text-[#18181B]">Something went wrong</h1>
            <p className="text-sm text-zinc-600 mt-2 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4 text-[#18181B]" />
              Reload Application
            </button>
          </div>
        </div>
      </div>
    );
  }
}
