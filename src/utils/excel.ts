import * as XLSX from 'xlsx';
import {
  AttendanceRecord,
  StaffAdvance,
  StaffMember,
  Student,
  TeacherRoutine,
  TransportRoute,
  Vehicle,
  VehicleDocument,
  VehicleExpense,
  WeekDay,
} from './types';
import { formatDateDDMMYYYY, formatMonthLabel, generateId, getDaysInMonth, getVehicleDocuments } from './formatters';
import { calculateStaffPayroll } from './payroll';
import { PERIODS, WEEK_DAYS, countWeeklyPeriods, getSlot } from './timetable';
import { clampStr, normalizeIndianPhone, VALIDATION_LIMITS } from './validation';

function sanitizeFilenamePart(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Data';
}

function autoFitColumns(ws: XLSX.WorkSheet, rows: Record<string, unknown>[], headers?: string[]) {
  const keys = headers && headers.length > 0 ? headers : rows.length > 0 ? Object.keys(rows[0]) : [];
  if (keys.length === 0) return;
  ws['!cols'] = keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const val = row[key];
      const len = val == null ? 0 : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(48, Math.max(10, maxLen + 2)) };
  });
}

function makeSheet(rows: Record<string, unknown>[], headers?: string[]): XLSX.WorkSheet {
  const ws = XLSX.utils.json_to_sheet(rows, headers ? { header: headers } : undefined);
  autoFitColumns(ws, rows, headers);
  return ws;
}

/**
 * Reliable browser Excel download using ArrayBuffer -> Blob -> DOM-attached anchor.
 * Works cleanly inside sandboxed iframes where XLSX.writeFile can silently fail.
 */
function downloadWorkbook(wb: XLSX.WorkBook, filename: string): boolean {
  try {
    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    const blob = new Blob([out], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      try {
        document.body.removeChild(link);
      } catch {
        // already removed
      }
      URL.revokeObjectURL(url);
    }, 1500);
    return true;
  } catch (err) {
    console.error('Excel export failed:', err);
    return false;
  }
}

// --- Sample Templates ---
export function downloadVehicleTemplate(): boolean {
  const rows = [
    {
      VehicleNumber: 'DL 1P C 9901',
      Type: 'Bus',
      Capacity: 36,
      Documents: 'Insurance:2027-06-30; Fitness:2027-08-15; PUC:2027-02-28',
    },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows), 'Vehicles_Template');
  return downloadWorkbook(wb, 'CampusFleet_Vehicles_Sample.xlsx');
}

export function downloadStudentTemplate(): boolean {
  const rows = [
    {
      StudentName: 'Aarav Sharma',
      Class: '5-A',
      FatherName: 'Rajesh Sharma',
      Phone: '9810123401',
      Address: 'B-12, Sector 11, Rohini',
      VehicleNumber: 'DL 1P C 4521',
      StopName: 'Sector 11 Mother Dairy',
      Timing: '07:15 AM',
      MonthlyFee: 1500,
      FeeStatus: 'Pending',
    },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows), 'Students_Template');
  return downloadWorkbook(wb, 'CampusFleet_Students_Sample.xlsx');
}

export function downloadStaffTemplate(): boolean {
  const rows = [
    {
      Name: 'Rajeev Kumar',
      Phone: '9811445566',
      EmergencyContact: '9811445500',
      Address: 'Sector 14, Rohini, New Delhi',
      Role: 'Driver',
      JoiningDate: '2025-04-01',
      KYC_ID: 'DL04 20210011223',
      LicenseExpiry: '2028-05-20',
      MonthlySalary: 18000,
      AllowedPaidLeaves: 2,
      BankUPI: 'rajeev@okaxis',
    },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows), 'Staff_Template');
  return downloadWorkbook(wb, 'CampusFleet_Staff_Sample.xlsx');
}

// --- Row Builders ---
function buildVehicleRows(
  targetVehicles: Vehicle[],
  routes: TransportRoute[],
  students: Student[],
  staff: StaffMember[]
) {
  const routeMap = new Map(routes.map((r) => [r.id, r]));
  const staffMap = new Map(staff.map((s) => [s.id, s]));
  return targetVehicles.map((v) => {
    const r = routeMap.get(v.routeId);
    const d = staffMap.get(v.driverId);
    const c = staffMap.get(v.copilotId);
    const filled = students.filter((st) => st.status === 'Active' && st.vehicleId === v.id).length;
    const docsText = getVehicleDocuments(v)
      .map((doc) => (doc.expiryDate ? `${doc.name} (${formatDateDDMMYYYY(doc.expiryDate)})` : doc.name))
      .join('; ');
    return {
      'Vehicle Number': v.vehicleNumber,
      Type: v.type,
      Capacity: v.capacity,
      Filled: filled,
      Route: r ? `${r.code} - ${r.name}` : 'Unassigned',
      Driver: d ? `${d.name} (${d.phone})` : 'Unassigned',
      'Co-pilot': c ? `${c.name} (${c.phone})` : 'Unassigned',
      Documents: docsText || 'None',
      Status: v.status,
    };
  });
}

function buildStudentRows(
  targetStudents: Student[],
  vehicles: Vehicle[],
  routes: TransportRoute[]
) {
  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const routeMap = new Map(routes.map((r) => [r.id, r]));
  return targetStudents.map((s) => {
    const v = vehicleMap.get(s.vehicleId);
    const r = routeMap.get(s.routeId || v?.routeId || '');
    return {
      'Student Name': s.name,
      Class: s.className,
      "Father's Name": s.fatherName,
      Phone: `+91 ${s.phone}`,
      Address: s.address,
      Vehicle: v ? v.vehicleNumber : 'Unassigned',
      Route: r ? `${r.code} - ${r.name}` : 'Unassigned',
      Stop: s.stopName,
      Timing: s.timing,
      'Monthly Fee (INR)': s.monthlyFee,
      'Fee Status': s.feeStatus,
      Status: s.status,
    };
  });
}

function buildAttendanceRows(
  targetStaff: StaffMember[],
  monthKey: string,
  attendance: AttendanceRecord[]
) {
  const daysInMonth = getDaysInMonth(monthKey);
  const attMap = new Map(attendance.filter((a) => a.monthKey === monthKey).map((a) => [a.staffId, a]));

  return targetStaff.map((s) => {
    const rec = attMap.get(s.id);
    const row: Record<string, string | number> = {
      Name: s.name,
      Role: s.role,
      Phone: `+91 ${s.phone}`,
    };
    let p = 0;
    let a = 0;
    let hd = 0;
    let hl = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const k = String(d).padStart(2, '0');
      const code = rec?.days[k] || '';
      row[String(d)] = code;
      if (code === 'P') p++;
      if (code === 'A') a++;
      if (code === 'HD') hd++;
      if (code === 'HL') hl++;
    }
    row['Total P'] = p;
    row['Total A'] = a;
    row['Total HD'] = hd;
    row['Total H/L'] = hl;
    return row;
  });
}

function buildPayrollRows(
  targetStaff: StaffMember[],
  monthKey: string,
  attendance: AttendanceRecord[],
  advances: StaffAdvance[]
) {
  const attMap = new Map(attendance.filter((a) => a.monthKey === monthKey).map((a) => [a.staffId, a]));
  return targetStaff.map((s) => {
    const summary = calculateStaffPayroll(s, monthKey, attMap.get(s.id), advances);
    return {
      Name: s.name,
      Role: s.role,
      'Monthly Salary (INR)': s.monthlySalary,
      'Days in Month': summary.daysInMonth,
      'Per Day Rate (INR)': Math.round(summary.perDayRate),
      'Total P': summary.presentDays,
      'Total A': summary.absentDays,
      'Total HD': summary.halfDays,
      'Allowed Paid Leaves': s.allowedPaidLeaves,
      'Unpaid Deduction Days': summary.unpaidDeductionDays,
      'Absence Deduction (INR)': summary.absenceDeduction,
      'Total Advances (INR)': summary.totalAdvances,
      'Net Payable (INR)': summary.netPayable,
      'Bank / UPI': s.bankUpi || '',
    };
  });
}

// --- Section-Specific Single-Sheet Exports ---
export function exportVehiclesExcel(
  targetVehicles: Vehicle[],
  routes: TransportRoute[],
  students: Student[],
  staff: StaffMember[]
): boolean {
  const headers = [
    'Vehicle Number',
    'Type',
    'Capacity',
    'Filled',
    'Route',
    'Driver',
    'Co-pilot',
    'Documents',
    'Status',
  ];
  const rows = buildVehicleRows(targetVehicles, routes, students, staff);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), 'Vehicles');
  return downloadWorkbook(wb, 'CampusFleet_Vehicles.xlsx');
}

export function exportRoutesExcel(
  targetRoutes: TransportRoute[],
  vehicles: Vehicle[]
): boolean {
  const headers = [
    'Route Code',
    'Route Name',
    'Area',
    'Linked Vehicles',
    'Stop Name',
    'Pickup Time',
    'Drop Time',
    'Monthly Fee (INR)',
  ];
  const rows: Record<string, string | number>[] = [];
  for (const r of targetRoutes) {
    const linked = vehicles
      .filter((v) => v.status === 'Active' && v.routeId === r.id)
      .map((v) => v.vehicleNumber)
      .join(', ');
    if (r.stops.length === 0) {
      rows.push({
        'Route Code': r.code,
        'Route Name': r.name,
        Area: r.area || '',
        'Linked Vehicles': linked || 'None',
        'Stop Name': '',
        'Pickup Time': '',
        'Drop Time': '',
        'Monthly Fee (INR)': '',
      });
    } else {
      for (const st of r.stops) {
        rows.push({
          'Route Code': r.code,
          'Route Name': r.name,
          Area: r.area || '',
          'Linked Vehicles': linked || 'None',
          'Stop Name': st.name,
          'Pickup Time': st.pickupTime,
          'Drop Time': st.dropTime,
          'Monthly Fee (INR)': st.monthlyFee,
        });
      }
    }
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), 'Routes_Stops');
  return downloadWorkbook(wb, 'CampusFleet_Routes_Stops.xlsx');
}

export function exportStudentsExcel(
  targetStudents: Student[],
  vehicles: Vehicle[],
  routes: TransportRoute[],
  label = 'All_Students'
): boolean {
  const headers = [
    'Student Name',
    'Class',
    "Father's Name",
    'Phone',
    'Address',
    'Vehicle',
    'Route',
    'Stop',
    'Timing',
    'Monthly Fee (INR)',
    'Fee Status',
    'Status',
  ];
  const rows = buildStudentRows(targetStudents, vehicles, routes);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), 'Students');
  return downloadWorkbook(wb, `CampusFleet_${sanitizeFilenamePart(label)}.xlsx`);
}

export function exportVehiclePnLExcel(
  targetVehicles: Vehicle[],
  students: Student[],
  expenses: VehicleExpense[],
  monthKey: string
): boolean {
  const headers = [
    'Vehicle Number',
    'Type',
    'Active Students',
    'Collected Fees (INR)',
    'Pending Fees (INR)',
    'Total Expenses (INR)',
    'Net P&L (INR)',
  ];
  const rows = targetVehicles.map((v) => {
    const vStudents = students.filter((s) => s.status === 'Active' && s.vehicleId === v.id);
    const collected = vStudents
      .filter((s) => s.feeStatus === 'Paid')
      .reduce((sum, s) => sum + s.monthlyFee, 0);
    const pending = vStudents
      .filter((s) => s.feeStatus === 'Pending')
      .reduce((sum, s) => sum + s.monthlyFee, 0);
    const vExpenses = expenses
      .filter((e) => e.vehicleId === v.id && e.monthKey === monthKey)
      .reduce((sum, e) => sum + e.amount, 0);
    return {
      'Vehicle Number': v.vehicleNumber,
      Type: v.type,
      'Active Students': vStudents.length,
      'Collected Fees (INR)': collected,
      'Pending Fees (INR)': pending,
      'Total Expenses (INR)': vExpenses,
      'Net P&L (INR)': collected - vExpenses,
    };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), 'Vehicle_PnL');
  const monthLabel = sanitizeFilenamePart(formatMonthLabel(monthKey));
  return downloadWorkbook(wb, `CampusFleet_Vehicle_PnL_${monthLabel}.xlsx`);
}

export function exportVehicleExpensesExcel(
  expenses: VehicleExpense[],
  vehicles: Vehicle[],
  monthKey: string
): boolean {
  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const headers = ['Date', 'Vehicle', 'Category', 'Note', 'Amount (INR)'];
  const rows = expenses
    .filter((e) => e.monthKey === monthKey)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => ({
      Date: formatDateDDMMYYYY(e.date),
      Vehicle: vehicleMap.get(e.vehicleId)?.vehicleNumber || 'Unknown',
      Category: e.category,
      Note: e.note || '',
      'Amount (INR)': e.amount,
    }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), 'Expenses');
  const monthLabel = sanitizeFilenamePart(formatMonthLabel(monthKey));
  return downloadWorkbook(wb, `CampusFleet_Vehicle_Expenses_${monthLabel}.xlsx`);
}

export function exportStaffDirectoryExcel(
  targetStaff: StaffMember[],
  label = 'Staff'
): boolean {
  const headers = [
    'Name',
    'Role',
    'Phone',
    'Emergency Contact',
    'Address',
    'Joining Date',
    'KYC / ID No.',
    'License Expiry',
    'Monthly Salary (INR)',
    'Allowed Paid Leaves',
    'Bank / UPI',
    'Status',
  ];
  const rows = targetStaff.map((s) => ({
    Name: s.name,
    Role: s.role,
    Phone: `+91 ${s.phone}`,
    'Emergency Contact': s.emergencyContact ? `+91 ${s.emergencyContact}` : '',
    Address: s.address,
    'Joining Date': formatDateDDMMYYYY(s.joiningDate),
    'KYC / ID No.': s.kycId,
    'License Expiry': s.licenseExpiry ? formatDateDDMMYYYY(s.licenseExpiry) : '',
    'Monthly Salary (INR)': s.monthlySalary,
    'Allowed Paid Leaves': s.allowedPaidLeaves,
    'Bank / UPI': s.bankUpi || '',
    Status: s.status,
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), 'Staff');
  return downloadWorkbook(wb, `CampusFleet_${sanitizeFilenamePart(label)}.xlsx`);
}

export function exportStaffAttendanceExcel(
  targetStaff: StaffMember[],
  monthKey: string,
  attendance: AttendanceRecord[]
): boolean {
  const daysInMonth = getDaysInMonth(monthKey);
  const headers = [
    'Name',
    'Role',
    'Phone',
    ...Array.from({ length: daysInMonth }, (_, i) => String(i + 1)),
    'Total P',
    'Total A',
    'Total HD',
    'Total H/L',
  ];
  const rows = buildAttendanceRows(targetStaff, monthKey, attendance);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), 'Attendance');
  const monthLabel = sanitizeFilenamePart(formatMonthLabel(monthKey));
  return downloadWorkbook(wb, `CampusFleet_Attendance_${monthLabel}.xlsx`);
}

export function exportStaffPayrollOnlyExcel(
  targetStaff: StaffMember[],
  monthKey: string,
  attendance: AttendanceRecord[],
  advances: StaffAdvance[]
): boolean {
  const headers = [
    'Name',
    'Role',
    'Monthly Salary (INR)',
    'Days in Month',
    'Per Day Rate (INR)',
    'Total P',
    'Total A',
    'Total HD',
    'Allowed Paid Leaves',
    'Unpaid Deduction Days',
    'Absence Deduction (INR)',
    'Total Advances (INR)',
    'Net Payable (INR)',
    'Bank / UPI',
  ];
  const rows = buildPayrollRows(targetStaff, monthKey, attendance, advances);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), 'Payroll');
  const monthLabel = sanitizeFilenamePart(formatMonthLabel(monthKey));
  return downloadWorkbook(wb, `CampusFleet_Payroll_${monthLabel}.xlsx`);
}

export function exportStaffAdvancesExcel(
  advances: StaffAdvance[],
  allStaff: StaffMember[],
  monthKey: string
): boolean {
  const staffMap = new Map(allStaff.map((s) => [s.id, s]));
  const headers = ['Date', 'Staff Name', 'Role', 'Note', 'Amount (INR)'];
  const rows = advances
    .filter((a) => a.monthKey === monthKey)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((a) => {
      const m = staffMap.get(a.staffId);
      return {
        Date: formatDateDDMMYYYY(a.date),
        'Staff Name': m?.name || 'Archived Staff',
        Role: m?.role || '',
        Note: a.note || '',
        'Amount (INR)': a.amount,
      };
    });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), 'Advances');
  const monthLabel = sanitizeFilenamePart(formatMonthLabel(monthKey));
  return downloadWorkbook(wb, `CampusFleet_Advances_${monthLabel}.xlsx`);
}

export function exportTeachersDirectoryExcel(
  teachers: StaffMember[],
  routines: TeacherRoutine[]
): boolean {
  const routineMap = new Map(routines.map((r) => [r.staffId, r]));
  const headers = [
    'Teacher Name',
    'Qualification',
    'Class Teacher Of',
    'Room No.',
    'Subjects',
    'Phone',
    'Periods / Week',
    'Monthly Salary (INR)',
  ];
  const rows = teachers.map((t) => {
    const rt = routineMap.get(t.id);
    return {
      'Teacher Name': t.name,
      Qualification: rt?.qualification || '',
      'Class Teacher Of': rt?.classTeacherOf || 'Subject Teacher',
      'Room No.': rt?.roomNumber || '',
      Subjects: rt?.subjects || '',
      Phone: `+91 ${t.phone}`,
      'Periods / Week': countWeeklyPeriods(rt),
      'Monthly Salary (INR)': t.monthlySalary,
    };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), 'Teachers');
  return downloadWorkbook(wb, 'CampusFleet_Teachers.xlsx');
}

export function exportTeacherTimetableExcel(
  teacher: StaffMember,
  routine?: TeacherRoutine
): boolean {
  const headers = ['Day', ...PERIODS.map((p) => `${p.label} (${p.time})`)];
  const rows = WEEK_DAYS.map((day) => {
    const row: Record<string, string> = { Day: day };
    for (const p of PERIODS) {
      const slot = getSlot(routine, day, p.num);
      const header = `${p.label} (${p.time})`;
      row[header] = slot?.className
        ? `Class ${slot.className}${slot.subject ? ` - ${slot.subject}` : ''}${slot.room ? ` (${slot.room})` : ''}`
        : 'Free';
    }
    return row;
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), 'Timetable');
  return downloadWorkbook(wb, `CampusFleet_${sanitizeFilenamePart(teacher.name)}_Timetable.xlsx`);
}

export function exportDailyPeriodScheduleExcel(
  teachers: StaffMember[],
  routines: TeacherRoutine[],
  day: WeekDay,
  periodFilter: string
): boolean {
  const routineMap = new Map(routines.map((r) => [r.staffId, r]));
  const selectedPeriods = PERIODS.filter((p) => periodFilter === 'all' || p.num === periodFilter);
  const headers = ['Teacher', 'Class Teacher Of', ...selectedPeriods.map((p) => `${p.label} (${p.time})`)];
  const rows = teachers.map((t) => {
    const rt = routineMap.get(t.id);
    const row: Record<string, string> = {
      Teacher: t.name,
      'Class Teacher Of': rt?.classTeacherOf || '—',
    };
    for (const p of selectedPeriods) {
      const slot = getSlot(rt, day, p.num);
      const header = `${p.label} (${p.time})`;
      row[header] = slot?.className
        ? `Class ${slot.className}${slot.subject ? ` - ${slot.subject}` : ''}${slot.room ? ` (${slot.room})` : ''}`
        : 'Free';
    }
    return row;
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(rows, headers), `${day}_Schedule`);
  const suffix = periodFilter === 'all' ? day : `${day}_P${periodFilter}`;
  return downloadWorkbook(wb, `CampusFleet_Schedule_${suffix}.xlsx`);
}

// --- Combined Multi-Sheet Full Backups (for Settings Backup only) ---
export function exportTransportFullExcel(
  vehicles: Vehicle[],
  routes: TransportRoute[],
  students: Student[],
  staff: StaffMember[],
  filterVehicleId?: string
): boolean {
  if (filterVehicleId) {
    const targetStudents = students.filter(
      (s) => s.status === 'Active' && s.vehicleId === filterVehicleId
    );
    const vehNo = vehicles.find((v) => v.id === filterVehicleId)?.vehicleNumber || 'Vehicle';
    return exportStudentsExcel(targetStudents, vehicles, routes, `${vehNo}_Students`);
  }

  const activeVehicles = vehicles.filter((v) => v.status === 'Active');
  const activeStudents = students.filter((s) => s.status === 'Active');

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    makeSheet(buildVehicleRows(activeVehicles, routes, students, staff)),
    'Vehicles'
  );
  XLSX.utils.book_append_sheet(
    wb,
    makeSheet(buildStudentRows(activeStudents, vehicles, routes)),
    'Students'
  );
  return downloadWorkbook(wb, 'CampusFleet_Transport_Full_Backup.xlsx');
}

export function exportStaffPayrollExcel(
  staff: StaffMember[],
  monthKey: string,
  attendance: AttendanceRecord[],
  advances: StaffAdvance[]
): boolean {
  const activeStaff = staff.filter((s) => s.status === 'Active');
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, makeSheet(buildAttendanceRows(activeStaff, monthKey, attendance)), 'Attendance');
  XLSX.utils.book_append_sheet(wb, makeSheet(buildPayrollRows(activeStaff, monthKey, attendance, advances)), 'Payroll');
  const monthLabel = sanitizeFilenamePart(formatMonthLabel(monthKey));
  return downloadWorkbook(wb, `CampusFleet_Staff_Full_${monthLabel}.xlsx`);
}

// --- Excel Parsing Helper ---
function parseExcelFile(file: File): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const wb = XLSX.read(data, { type: 'array' });
        if (!wb.SheetNames.length) {
          resolve([]);
          return;
        }
        const firstSheet = wb.Sheets[wb.SheetNames[0]];
        if (!firstSheet) {
          resolve([]);
          return;
        }
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, { defval: '' });
        resolve(rows);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Could not read Excel file.'));
    reader.readAsArrayBuffer(file);
  });
}

function isRealCalendarDate(y: number, m: number, d: number): boolean {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return false;
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function normalizeDateCell(val: unknown): string {
  if (!val) return '';
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (parsed && isRealCalendarDate(parsed.y, parsed.m, parsed.d)) {
      return `${parsed.y}-${String(parsed.m).padStart(2, '0')}-${String(parsed.d).padStart(2, '0')}`;
    }
    return '';
  }
  const s = String(val).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso && isRealCalendarDate(Number(iso[1]), Number(iso[2]), Number(iso[3]))) {
    return s;
  }
  const dmy = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    const y = Number(dmy[3]);
    if (isRealCalendarDate(y, m, d)) {
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  return '';
}

export async function parseVehiclesExcel(file: File, ownerId: string): Promise<Array<Omit<Vehicle, 'id'>>> {
  const rows = await parseExcelFile(file);
  const out: Array<Omit<Vehicle, 'id'>> = [];
  for (const r of rows) {
    const vehicleNumber = clampStr(String(r['VehicleNumber'] || r['Vehicle Number'] || ''), VALIDATION_LIMITS.vehicleNumber.max);
    if (vehicleNumber.length < 4) continue;
    const rawType = clampStr(String(r['Type'] || 'Bus'), VALIDATION_LIMITS.vehicleType.max);
    const type = rawType.length >= 1 ? rawType : 'Bus';
    const capacity = Math.min(100, Math.max(1, Number(r['Capacity']) || 20));

    const documents: VehicleDocument[] = [];
    const docsCell = String(r['Documents'] || '').trim();
    if (docsCell && docsCell.toLowerCase() !== 'none') {
      for (const part of docsCell.split(';')) {
        const trimmed = part.trim();
        if (!trimmed) continue;
        const colonIdx = trimmed.indexOf(':');
        if (colonIdx > 0) {
          const name = clampStr(trimmed.slice(0, colonIdx), VALIDATION_LIMITS.docName.max);
          const expiryDate = normalizeDateCell(trimmed.slice(colonIdx + 1).trim());
          if (name) documents.push({ id: generateId('doc'), name, expiryDate });
        } else {
          const name = clampStr(trimmed, VALIDATION_LIMITS.docName.max);
          if (name) documents.push({ id: generateId('doc'), name, expiryDate: '' });
        }
      }
    } else {
      const legacyPairs: Array<[string, unknown]> = [
        ['Insurance', r['InsuranceExpiry'] || r['Insurance']],
        ['Fitness Certificate', r['FitnessExpiry'] || r['Fitness']],
        ['PUC', r['PUCExpiry'] || r['PUC']],
        ['Road Permit', r['PermitExpiry'] || r['Permit']],
      ];
      for (const [docLabel, rawDate] of legacyPairs) {
        const parsedDate = normalizeDateCell(rawDate);
        if (parsedDate) {
          documents.push({ id: generateId('doc'), name: docLabel, expiryDate: parsedDate });
        }
      }
    }

    out.push({
      ownerId,
      vehicleNumber,
      type,
      capacity,
      routeId: '',
      driverId: '',
      copilotId: '',
      documents: documents.slice(0, VALIDATION_LIMITS.vehicleDocsMax),
      status: 'Active',
    });
  }
  return out;
}

export async function parseStudentsExcel(
  file: File,
  ownerId: string,
  vehicles: Vehicle[]
): Promise<Array<Omit<Student, 'id'>>> {
  const rows = await parseExcelFile(file);
  const out: Array<Omit<Student, 'id'>> = [];
  const defaultVehicle = vehicles.find((v) => v.status === 'Active');

  for (const r of rows) {
    const name = clampStr(String(r['StudentName'] || r['Student Name'] || r['Name'] || ''), VALIDATION_LIMITS.personName.max);
    if (name.length < 2) continue;
    const fatherName = clampStr(String(r['FatherName'] || r["Father's Name"] || 'Parent'), VALIDATION_LIMITS.personName.max);
    const phone = normalizeIndianPhone(String(r['Phone'] || r['Contact'] || '9800000000'));
    const vehText = String(r['VehicleNumber'] || r['Vehicle'] || '').trim().toLowerCase();
    const matchedVeh = vehicles.find((v) => v.vehicleNumber.toLowerCase() === vehText) || defaultVehicle;
    const feeStatus: Student['feeStatus'] =
      String(r['FeeStatus'] || r['Fee Status'] || 'Pending').trim().toLowerCase() === 'paid' ? 'Paid' : 'Pending';
    out.push({
      ownerId,
      name,
      className: clampStr(String(r['Class'] || ''), VALIDATION_LIMITS.className.max),
      fatherName: fatherName.length >= 2 ? fatherName : 'Parent',
      phone: phone.length === 10 ? phone : '9800000000',
      address: clampStr(String(r['Address'] || ''), VALIDATION_LIMITS.address.max),
      vehicleId: matchedVeh?.id || '',
      routeId: matchedVeh?.routeId || '',
      stopName: clampStr(String(r['StopName'] || r['Stop'] || 'Main Stop'), VALIDATION_LIMITS.stopName.max),
      timing: clampStr(String(r['Timing'] || '07:30 AM'), VALIDATION_LIMITS.timing.max),
      monthlyFee: Math.min(100000, Math.max(0, Number(r['MonthlyFee'] || r['Monthly Fee (INR)']) || 1200)),
      feeStatus,
      status: 'Active',
    });
  }
  return out;
}

export async function parseStaffExcel(file: File, ownerId: string): Promise<Array<Omit<StaffMember, 'id'>>> {
  const rows = await parseExcelFile(file);
  const out: Array<Omit<StaffMember, 'id'>> = [];

  for (const r of rows) {
    const name = clampStr(String(r['Name'] || ''), VALIDATION_LIMITS.personName.max);
    if (name.length < 2) continue;
    const rawRole = clampStr(String(r['Role'] || 'Peon'), VALIDATION_LIMITS.staffRole.max);
    const role = rawRole.length >= VALIDATION_LIMITS.staffRole.min ? rawRole : 'Peon';
    const phone = normalizeIndianPhone(String(r['Phone'] || '9800000000'));
    out.push({
      ownerId,
      name,
      phone: phone.length === 10 ? phone : '9800000000',
      emergencyContact: normalizeIndianPhone(String(r['EmergencyContact'] || '')),
      address: clampStr(String(r['Address'] || ''), VALIDATION_LIMITS.address.max),
      role,
      joiningDate: normalizeDateCell(r['JoiningDate'] || r['Joining Date']) || '2026-04-01',
      kycId: clampStr(String(r['KYC_ID'] || r['KYC'] || 'PENDING'), VALIDATION_LIMITS.kycId.max),
      licenseExpiry: normalizeDateCell(r['LicenseExpiry'] || r['License Expiry']),
      monthlySalary: Math.min(500000, Math.max(0, Number(r['MonthlySalary'] || r['Monthly Salary']) || 12000)),
      allowedPaidLeaves: Math.min(31, Math.max(0, Number(r['AllowedPaidLeaves'] || r['Paid Leaves']) || 2)),
      bankUpi: clampStr(String(r['BankUPI'] || r['Bank / UPI'] || ''), VALIDATION_LIMITS.bankUpi.max),
      status: 'Active',
    });
  }
  return out;
}
