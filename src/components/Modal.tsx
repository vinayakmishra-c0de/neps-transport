import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
  children: React.ReactNode;
}

const MAX_WIDTH_MAP: Record<NonNullable<ModalProps['maxWidth']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '4xl': 'max-w-4xl',
};

// Shared module-level stack so Escape only closes the topmost open modal or drawer
const openOverlayStack: number[] = [];
let nextOverlayToken = 1;

export function useOverlayEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const token = nextOverlayToken++;
    openOverlayStack.push(token);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && openOverlayStack[openOverlayStack.length - 1] === token) {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      const idx = openOverlayStack.indexOf(token);
      if (idx >= 0) openOverlayStack.splice(idx, 1);
    };
  }, [open, onClose]);
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  icon,
  maxWidth = 'lg',
  children,
}: ModalProps) {
  useOverlayEscape(open, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#18181B]/60 backdrop-blur-[1px] no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className={`w-full ${MAX_WIDTH_MAP[maxWidth]} bg-white border border-zinc-200 rounded-xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 bg-[#18181B] text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="w-8 h-8 rounded-lg bg-[#FDEE00] text-[#18181B] flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2 id="modal-title" className="text-base font-semibold text-white truncate">
                {title}
              </h2>
              {subtitle && <p className="text-xs text-zinc-300 mt-0.5 truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#27272A] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto table-scroll bg-white">{children}</div>
      </div>
    </div>
  );
}
