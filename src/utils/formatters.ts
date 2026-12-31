import { ExpiryAlertItem, StaffMember, Vehicle, VehicleDocument } from './types';

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

export function formatDateDDMMYYYY(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '—';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function formatPhoneIN(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '').slice(-10);
  if (digits.length !== 10) return phone || '—';
  return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
}

export function cleanPhone10(phone: string): string {
  return (phone || '').replace(/\D/g, '').slice(-10);
}

export function getMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDaysInMonth(monthKey: string): number {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return 30;
  return new Date(y, m, 0).getDate();
}

export function formatMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function daysUntilDate(isoDate: string): number {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return 9999;
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function getVehicleDocuments(v: Vehicle): VehicleDocument[] {
  if (Array.isArray(v.documents)) {
    return v.documents;
  }
  const legacy: VehicleDocument[] = [];
  if (v.insuranceExpiry) legacy.push({ id: `${v.id}_ins`, name: 'Insurance', expiryDate: v.insuranceExpiry });
  if (v.fitnessExpiry) legacy.push({ id: `${v.id}_fit`, name: 'Fitness Certificate', expiryDate: v.fitnessExpiry });
  if (v.pucExpiry) legacy.push({ id: `${v.id}_puc`, name: 'PUC', expiryDate: v.pucExpiry });
  if (v.permitExpiry) legacy.push({ id: `${v.id}_prm`, name: 'Road Permit', expiryDate: v.permitExpiry });
  return legacy;
}

export function computeExpiryAlerts(
  vehicles: Vehicle[],
  staff: StaffMember[],
  thresholdDays = 30
): ExpiryAlertItem[] {
  const alerts: ExpiryAlertItem[] = [];

  for (const v of vehicles) {
    if (v.status !== 'Active') continue;
    const docs = getVehicleDocuments(v);
    for (const d of docs) {
      if (!d.expiryDate) continue;
      const diff = daysUntilDate(d.expiryDate);
      if (diff <= thresholdDays) {
        alerts.push({
          id: `${v.id}_${d.id || d.name}`,
          entityType: 'Vehicle',
          entityId: v.id,
          entityName: v.vehicleNumber,
          documentName: d.name || 'Document',
          expiryDate: d.expiryDate,
          daysRemaining: diff,
          severity: diff < 0 ? 'expired' : 'warning',
        });
      }
    }
  }

  for (const s of staff) {
    if (s.status !== 'Active') continue;
    if ((s.role === 'Driver' || s.role === 'Co-pilot') && s.licenseExpiry) {
      const diff = daysUntilDate(s.licenseExpiry);
      if (diff <= thresholdDays) {
        alerts.push({
          id: `${s.id}_License`,
          entityType: 'Staff',
          entityId: s.id,
          entityName: s.name,
          documentName: 'Driving License',
          expiryDate: s.licenseExpiry,
          daysRemaining: diff,
          severity: diff < 0 ? 'expired' : 'warning',
        });
      }
    }
  }

  return alerts.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function generateId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${random}`;
}

export function offsetIsoDateFromToday(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea fallback (works inside sandboxed iframes)
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
