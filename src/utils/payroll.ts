import { AttendanceCode, AttendanceRecord, StaffAdvance, StaffMember } from './types';
import { getDaysInMonth } from './formatters';

export interface StaffPayrollSummary {
  staff: StaffMember;
  monthKey: string;
  daysInMonth: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  holidayLeaveDays: number;
  unmarkedDays: number;
  equivalentAbsences: number;
  unpaidDeductionDays: number;
  perDayRate: number;
  absenceDeduction: number;
  totalAdvances: number;
  advances: StaffAdvance[];
  netPayable: number;
}

export function computeStaffAttendanceCounts(daysMap: Record<string, AttendanceCode> | undefined) {
  let presentDays = 0;
  let absentDays = 0;
  let halfDays = 0;
  let holidayLeaveDays = 0;

  if (daysMap) {
    for (const code of Object.values(daysMap)) {
      if (code === 'P') presentDays += 1;
      else if (code === 'A') absentDays += 1;
      else if (code === 'HD') halfDays += 1;
      else if (code === 'HL') holidayLeaveDays += 1;
    }
  }

  return { presentDays, absentDays, halfDays, holidayLeaveDays };
}

/**
 * Net Payable Formula:
 *   Per Day Rate = Monthly Salary / Days in Month
 *   Total Absent Equivalent = Absent + (Half-Day * 0.5)
 *   Unpaid Deduction Days = max(0, Total Absent Equivalent - Allowed Paid Leaves)
 *   Net Payable = max(0, Monthly Salary - (Unpaid Deduction Days * Per Day Rate) - Total Advances)
 */
export function calculateStaffPayroll(
  staff: StaffMember,
  monthKey: string,
  attendanceRecord: AttendanceRecord | undefined,
  allAdvances: StaffAdvance[]
): StaffPayrollSummary {
  const daysInMonth = getDaysInMonth(monthKey);
  const { presentDays, absentDays, halfDays, holidayLeaveDays } =
    computeStaffAttendanceCounts(attendanceRecord?.days);

  const marked = presentDays + absentDays + halfDays + holidayLeaveDays;
  const unmarkedDays = Math.max(0, daysInMonth - marked);

  const equivalentAbsences = absentDays + halfDays * 0.5;
  const unpaidDeductionDays = Math.max(0, equivalentAbsences - (staff.allowedPaidLeaves || 0));

  const perDayRate = daysInMonth > 0 ? staff.monthlySalary / daysInMonth : 0;
  const absenceDeduction = Math.round(unpaidDeductionDays * perDayRate);

  const staffAdvances = allAdvances
    .filter((a) => a.staffId === staff.id && a.monthKey === monthKey)
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalAdvances = staffAdvances.reduce((sum, a) => sum + (a.amount || 0), 0);
  const netPayable = Math.max(0, Math.round(staff.monthlySalary - absenceDeduction - totalAdvances));

  return {
    staff,
    monthKey,
    daysInMonth,
    presentDays,
    absentDays,
    halfDays,
    holidayLeaveDays,
    unmarkedDays,
    equivalentAbsences,
    unpaidDeductionDays,
    perDayRate,
    absenceDeduction,
    totalAdvances,
    advances: staffAdvances,
    netPayable,
  };
}
