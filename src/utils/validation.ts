// Validation constants & patterns mirrored directly from firebase-blueprint.json

export const VALIDATION_PATTERNS = {
  id: /^[a-zA-Z0-9_-]+$/,
  isoDate: /^\d{4}-\d{2}-\d{2}$/,
  monthKey: /^\d{4}-\d{2}$/,
  phone: /^[0-9]{10,12}$/,
  schoolPhone: /^[0-9+\-\s]{6,20}$/,
};

export const VALIDATION_LIMITS = {
  schoolName: { min: 2, max: 120 },
  schoolAddress: { max: 240 },
  academicYear: { min: 4, max: 20 },
  vehicleNumber: { min: 4, max: 24 },
  vehicleType: { min: 1, max: 40 },
  vehicleCapacity: { min: 1, max: 100 },
  vehicleDocsMax: 20,
  docName: { min: 1, max: 60 },
  staffRole: { min: 2, max: 40 },
  routeName: { min: 2, max: 80 },
  routeCode: { min: 1, max: 20 },
  routeArea: { max: 120 },
  routeStopsMax: 40,
  personName: { min: 2, max: 80 },
  className: { max: 20 },
  address: { max: 200 },
  stopName: { max: 80 },
  timing: { max: 20 },
  monthlyFee: { min: 0, max: 100000 },
  kycId: { max: 40 },
  monthlySalary: { min: 0, max: 500000 },
  allowedPaidLeaves: { min: 0, max: 31 },
  bankUpi: { max: 100 },
  note: { max: 160 },
  expenseAmount: { min: 1, max: 1000000 },
  advanceAmount: { min: 1, max: 500000 },
  classTeacherOf: { max: 40 },
  subjects: { max: 120 },
  qualification: { max: 80 },
  roomNumber: { max: 30 },
};

export function clampStr(val: string | undefined | null, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export function normalizeIndianPhone(val: string): string {
  const digits = (val || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  return digits.slice(-10);
}

export function isValidIndianMobile(val: string): boolean {
  const normalized = normalizeIndianPhone(val);
  return VALIDATION_PATTERNS.phone.test(normalized) && normalized.length === 10;
}

export function isValidIsoDate(val: string): boolean {
  if (!VALIDATION_PATTERNS.isoDate.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
