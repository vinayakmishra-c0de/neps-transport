export type EntityStatus = 'Active' | 'Archived';

export const DEFAULT_VEHICLE_TYPES = ['Bus', 'Van', 'Auto'] as const;
export type VehicleType = string;

export const DEFAULT_STAFF_ROLES = [
  'Driver',
  'Co-pilot',
  'Teacher',
  'Peon',
  'Guard',
  'Accountant',
] as const;
export type StaffRole = string;

export type FeeStatus = 'Paid' | 'Pending';

export type ExpenseCategory =
  | 'Diesel'
  | 'Repair/Maintenance'
  | 'Driver/Co-pilot Salary'
  | 'Other';

export type AttendanceCode = 'P' | 'A' | 'HD' | 'HL';

export interface SchoolProfile {
  ownerId: string;
  name: string;
  address: string;
  phone: string;
  academicYear: string;
}

export interface RouteStop {
  id: string;
  name: string;
  pickupTime: string;
  dropTime: string;
  monthlyFee: number;
}

export interface TransportRoute {
  id: string;
  ownerId: string;
  name: string;
  code: string;
  area: string;
  stops: RouteStop[];
  status: EntityStatus;
}

export interface VehicleDocument {
  id: string;
  name: string;
  expiryDate: string; // YYYY-MM-DD or '' (optional)
}

export interface Vehicle {
  id: string;
  ownerId: string;
  vehicleNumber: string;
  type: VehicleType;
  capacity: number;
  routeId: string;
  driverId: string;
  copilotId: string;
  documents?: VehicleDocument[];
  // Legacy optional fields kept for backward compatibility with existing records
  insuranceExpiry?: string;
  fitnessExpiry?: string;
  pucExpiry?: string;
  permitExpiry?: string;
  status: EntityStatus;
}

export interface Student {
  id: string;
  ownerId: string;
  name: string;
  className: string;
  fatherName: string;
  phone: string; // 10-digit Indian mobile without +91
  address: string;
  vehicleId: string;
  routeId: string;
  stopName: string;
  timing: string;
  monthlyFee: number;
  feeStatus: FeeStatus;
  status: EntityStatus;
}

export interface StaffMember {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  emergencyContact: string;
  address: string;
  role: StaffRole;
  joiningDate: string; // YYYY-MM-DD
  kycId: string;       // Aadhaar / License No.
  licenseExpiry: string; // YYYY-MM-DD or ''
  monthlySalary: number;
  allowedPaidLeaves: number;
  bankUpi: string;
  status: EntityStatus;
}

export interface VehicleExpense {
  id: string;
  ownerId: string;
  vehicleId: string;
  monthKey: string; // YYYY-MM
  date: string;     // YYYY-MM-DD
  category: ExpenseCategory;
  amount: number;
  note: string;
}

export interface AttendanceRecord {
  id: string; // `${staffId}_${monthKey}`
  ownerId: string;
  staffId: string;
  monthKey: string; // YYYY-MM
  days: Record<string, AttendanceCode>; // "01".."31"
}

export interface StaffAdvance {
  id: string;
  ownerId: string;
  staffId: string;
  monthKey: string; // YYYY-MM
  date: string;     // YYYY-MM-DD
  amount: number;
  note: string;
}

export interface ExpiryAlertItem {
  id: string;
  entityType: 'Vehicle' | 'Staff';
  entityId: string;
  entityName: string;
  documentName: string;
  expiryDate: string;
  daysRemaining: number;
  severity: 'expired' | 'warning';
}

export type AppPage = 'dashboard' | 'transport' | 'teachers' | 'staff' | 'settings';

export type TransportTab = 'vehicles' | 'routes' | 'students' | 'pnl' | 'archived';

export type StaffTab = 'directory' | 'attendance' | 'payroll' | 'archived';

export type TeachersTab = 'directory' | 'timetable' | 'finder' | 'archived';

export type WeekDay = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat';

export interface PeriodSlot {
  className: string;
  subject: string;
  room: string;
}

export interface TeacherRoutine {
  id: string; // matches staffId
  ownerId: string;
  staffId: string;
  classTeacherOf: string; // e.g. '5-A' or ''
  subjects: string;       // e.g. 'Mathematics, Science'
  qualification: string;  // e.g. 'M.Sc., B.Ed.'
  roomNumber: string;     // homeroom e.g. 'Room 204'
  schedule: Partial<Record<WeekDay, Record<string, PeriodSlot>>>; // day -> period '1'..'8' -> slot
}

export type StorageMode = 'local' | 'firebase';

export interface SearchResultItem {
  type: 'vehicle' | 'staff' | 'student';
  id: string;
  title: string;
  subtitle: string;
  meta: string;
}
