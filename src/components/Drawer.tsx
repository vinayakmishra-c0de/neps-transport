import React from 'react';
import { X } from 'lucide-react';
import { useOverlayEscape } from './Modal';

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  width?: 'md' | 'lg' | 'xl' | '2xl';
  children: React.ReactNode;
}

const WIDTH_MAP: Record<NonNullable<DrawerProps['width']>, string> = {
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

/**
 * Right-side Slide-Over Drawer for forms so background tables/lists remain visible.
 * Asphalt Charcoal (#18181B) header bar with School Bus Yellow (#FDEE00) icon badge and pure white body.
 */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  icon,
  width = 'lg',
  children,
}: DrawerProps) {
  useOverlayEscape(open, onClose);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#18181B]/45 backdrop-blur-[1px] no-print"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
    >
      <div
        className={`w-full ${WIDTH_MAP[width]} h-full bg-white border-l border-zinc-200 shadow-2xl flex flex-col drawer-enter`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 bg-[#18181B] border-b-2 border-[#FDEE00] text-white shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {icon && (
              <div className="w-9 h-9 rounded-lg bg-[#FDEE00] text-[#18181B] flex items-center justify-center shrink-0">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2 id="drawer-title" className="text-base font-semibold text-white truncate">
                {title}
              </h2>
              {subtitle && <p className="text-xs text-zinc-300 mt-0.5 truncate">{subtitle}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#27272A] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="flex-1 p-6 overflow-y-auto table-scroll bg-white">{children}</div>
      </div>
    </div>
  );
}
