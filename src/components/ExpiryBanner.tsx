import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, ChevronDown, ChevronUp } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatDateDDMMYYYY } from '../utils/formatters';

export function ExpiryBanner() {
  const { expiryAlerts, setActivePage, setTransportTab, setStaffTab } = useApp();
  const [expanded, setExpanded] = useState(false);

  if (expiryAlerts.length === 0) return null;

  const expiredCount = expiryAlerts.filter((a) => a.severity === 'expired').length;
  const warningCount = expiryAlerts.length - expiredCount;
  const hasExpired = expiredCount > 0;

  return (
    <div
      className={`rounded-xl border px-4 py-3 no-print ${
        hasExpired
          ? 'bg-red-50 border-red-200 text-[#18181B]'
          : 'bg-[#FEFCE8] border-[#FDE047] text-[#18181B]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {hasExpired ? (
            <AlertCircle className="w-4 h-4 text-[#DC2626] shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0" />
          )}
          <div className="text-sm leading-snug">
            <span className="font-semibold text-[#18181B]">Document Expiry Alert: </span>
            {expiredCount > 0 && (
              <span className="font-semibold text-[#DC2626]">
                {expiredCount} expired
              </span>
            )}
            {expiredCount > 0 && warningCount > 0 && <span className="mx-1.5 text-zinc-400">·</span>}
            {warningCount > 0 && (
              <span className="font-semibold text-[#D97706]">
                {warningCount} expiring within 30 days
              </span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md bg-white border border-zinc-200 text-[#18181B] hover:bg-[#FEFCE8] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {expanded ? 'Hide Details' : 'View Details'}
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="mt-3 pt-3 border-t border-black/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {expiryAlerts.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.entityType === 'Vehicle') {
                  setActivePage('transport');
                  setTransportTab('vehicles');
                } else {
                  setActivePage('staff');
                  setStaffTab('directory');
                }
              }}
              className="text-left p-2.5 rounded-lg bg-white border border-zinc-200 hover:bg-[#FEFCE8] hover:border-[#FDE047] transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                <span className="font-mono text-[#18181B] truncate">{item.entityName}</span>
                <span className={item.severity === 'expired' ? 'text-[#DC2626]' : 'text-[#D97706]'}>
                  {item.severity === 'expired'
                    ? `${Math.abs(item.daysRemaining)}d overdue`
                    : `${item.daysRemaining}d left`}
                </span>
              </div>
              <div className="text-xs text-zinc-600 mt-1">
                {item.documentName} · Exp:{' '}
                <span className="font-mono tabular-nums text-[#18181B]">
                  {formatDateDDMMYYYY(item.expiryDate)}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
