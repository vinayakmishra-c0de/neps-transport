import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CheckCheck,
  Edit2,
  Eye,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Users,
  Download,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AttendanceCode, DEFAULT_STAFF_ROLES, StaffMember, StaffTab } from '../utils/types';
import {
  daysUntilDate,
  formatDateDDMMYYYY,
  formatINR,
  formatMonthLabel,
  formatPhoneIN,
  getDaysInMonth,
} from '../utils/formatters';
import { calculateStaffPayroll, computeStaffAttendanceCounts, StaffPayrollSummary } from '../utils/payroll';
import {
  downloadStaffTemplate,
  exportStaffAdvancesExcel,
  exportStaffAttendanceExcel,
  exportStaffDirectoryExcel,
  exportStaffPayrollOnlyExcel,
  parseStaffExcel,
} from '../utils/excel';
import { ExcelToolbar } from '../components/ExcelToolbar';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PrintSalarySlip } from '../components/PrintSalarySlip';
import { DetailTarget, DetailViewModal } from '../components/DetailViewModal';
import { AdvanceModal, StaffModal } from '../components/staff/StaffModals';

const TABS: Array<{ id: StaffTab; label: string }> = [
  { id: 'directory', label: 'Staff Directory' },
  { id: 'attendance', label: 'Attendance Grid' },
  { id: 'payroll', label: 'Advances & Payroll' },
  { id: 'archived', label: 'Archived' },
];

const NEXT_CODE: Record<AttendanceCode, AttendanceCode> = {
  P: 'A',
  A: 'HD',
  HD: 'HL',
  HL: 'P',
};

const CODE_STYLES: Record<AttendanceCode, string> = {
  P: 'bg-[#16A34A] text-white border-[#15803D]',
  A: 'bg-[#DC2626] text-white border-[#B91C1C]',
  HD: 'bg-[#D97706] text-white border-[#B45309]',
  HL: 'bg-[#2563EB] text-white border-[#1D4ED8]',
};

const CODE_LABEL: Record<AttendanceCode, string> = {
  P: 'P',
  A: 'A',
  HD: 'HD',
  HL: 'H/L',
};

export function StaffPage() {
  const {
    staff,
    attendance,
    advances,
    staffTab,
    setStaffTab,
    selectedMonthKey,
    setSelectedMonthKey,
    pendingEdit,
    setPendingEdit,
    setStaffStatus,
    bulkAddStaff,
    setAttendanceCell,
    markAllPresentToday,
    deleteAdvance,
    user,
    showToast,
  } = useApp();

  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [advanceModalOpen, setAdvanceModalOpen] = useState(false);
  const [advanceDefaultStaff, setAdvanceDefaultStaff] = useState<string | undefined>(undefined);
  const [slipSummary, setSlipSummary] = useState<StaffPayrollSummary | null>(null);
  const [detailTarget, setDetailTarget] = useState<DetailTarget>(null);
  const [activeBrush, setActiveBrush] = useState<AttendanceCode | 'cycle'>('cycle');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => void;
  } | null>(null);

  const activeStaff = staff.filter((s) => s.status === 'Active');
  const archivedStaff = staff.filter((s) => s.status === 'Archived');

  useEffect(() => {
    if (pendingEdit?.type === 'staff') {
      const target = staff.find((s) => s.id === pendingEdit.id);
      if (target) {
        setEditingStaff(target);
        setStaffModalOpen(true);
      }
      setPendingEdit(null);
    }
  }, [pendingEdit, staff, setPendingEdit]);

  const roleOptions = useMemo(() => {
    const set = new Set<string>(DEFAULT_STAFF_ROLES);
    for (const s of activeStaff) {
      if (s.role && s.role.trim()) set.add(s.role.trim());
    }
    return ['all', ...Array.from(set)];
  }, [activeStaff]);

  useEffect(() => {
    if (roleFilter !== 'all' && !roleOptions.includes(roleFilter)) {
      setRoleFilter('all');
    }
  }, [roleOptions, roleFilter]);

  const filteredDirectoryStaff = useMemo(
    () => activeStaff.filter((s) => roleFilter === 'all' || s.role === roleFilter),
    [activeStaff, roleFilter]
  );

  const monthAdvances = useMemo(
    () => advances.filter((a) => a.monthKey === selectedMonthKey),
    [advances, selectedMonthKey]
  );

  const handleExportStaffDirectory = () => {
    if (filteredDirectoryStaff.length === 0) {
      showToast('No staff members found to export.', 'info');
      return;
    }
    const label = roleFilter === 'all' ? 'Staff_Directory' : `Staff_${roleFilter}s`;
    const ok = exportStaffDirectoryExcel(filteredDirectoryStaff, label);
    showToast(
      ok
        ? `Exported ${filteredDirectoryStaff.length} staff record${filteredDirectoryStaff.length === 1 ? '' : 's'} to Excel.`
        : 'Failed to export staff directory.',
      ok ? 'success' : 'error'
    );
  };

  const handleExportAttendance = () => {
    if (activeStaff.length === 0) {
      showToast('No active staff to export attendance for.', 'info');
      return;
    }
    const ok = exportStaffAttendanceExcel(activeStaff, selectedMonthKey, attendance);
    showToast(
      ok
        ? `Exported attendance for ${formatMonthLabel(selectedMonthKey)}.`
        : 'Failed to export attendance Excel file.',
      ok ? 'success' : 'error'
    );
  };

  const handleExportPayroll = () => {
    if (activeStaff.length === 0) {
      showToast('No active staff to export payroll for.', 'info');
      return;
    }
    const ok = exportStaffPayrollOnlyExcel(activeStaff, selectedMonthKey, attendance, advances);
    showToast(
      ok
        ? `Exported payroll for ${formatMonthLabel(selectedMonthKey)}.`
        : 'Failed to export payroll Excel file.',
      ok ? 'success' : 'error'
    );
  };

  const handleExportAdvances = () => {
    if (monthAdvances.length === 0) {
      showToast(`No cash advances logged for ${formatMonthLabel(selectedMonthKey)}.`, 'info');
      return;
    }
    const ok = exportStaffAdvancesExcel(advances, staff, selectedMonthKey);
    showToast(
      ok
        ? `Exported ${monthAdvances.length} advance record${monthAdvances.length === 1 ? '' : 's'}.`
        : 'Failed to export advances Excel file.',
      ok ? 'success' : 'error'
    );
  };

  const daysInMonth = getDaysInMonth(selectedMonthKey);
  const dayNumbers = useMemo(() => Array.from({ length: daysInMonth }, (_, i) => i + 1), [daysInMonth]);

  const attMap = useMemo(() => {
    const map = new Map<string, Record<string, AttendanceCode>>();
    for (const rec of attendance) {
      if (rec.monthKey === selectedMonthKey) {
        map.set(rec.staffId, rec.days);
      }
    }
    return map;
  }, [attendance, selectedMonthKey]);

  const payrollSummaries = useMemo(
    () =>
      activeStaff.map((s) => {
        const rec = attendance.find((a) => a.staffId === s.id && a.monthKey === selectedMonthKey);
        return calculateStaffPayroll(s, selectedMonthKey, rec, advances);
      }),
    [activeStaff, attendance, advances, selectedMonthKey]
  );

  const totalNetPayroll = payrollSummaries.reduce((sum, p) => sum + p.netPayable, 0);
  const totalAdvancesMonth = payrollSummaries.reduce((sum, p) => sum + p.totalAdvances, 0);

  const handleStaffImport = async (file: File) => {
    if (!user) {
      showToast('Please sign in first to import staff.', 'error');
      return;
    }
    try {
      const parsed = await parseStaffExcel(file, user.uid);
      if (parsed.length === 0) {
        showToast('No valid staff rows found. Check template columns.', 'error');
        return;
      }
      await bulkAddStaff(parsed);
    } catch {
      showToast('Failed to parse staff Excel file.', 'error');
    }
  };

  const handleCellClick = (staffId: string, day: number) => {
    const dayKey = String(day).padStart(2, '0');
    const current = attMap.get(staffId)?.[dayKey];
    const nextCode: AttendanceCode =
      activeBrush === 'cycle' ? (current ? NEXT_CODE[current] : 'P') : activeBrush;
    setAttendanceCell(staffId, selectedMonthKey, day, nextCode);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B]">Staff, Attendance &amp; Payroll</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Single source of truth staff master directory, daily 1–31 register, advances, and auto-salary slips
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={selectedMonthKey}
            onChange={(e) => {
              if (e.target.value) setSelectedMonthKey(e.target.value);
            }}
            aria-label="Select payroll month"
            className="h-9 px-3 text-xs font-semibold bg-white border border-zinc-300 rounded-lg text-[#18181B] tabular-nums focus:outline-none focus:border-[#18181B] focus:ring-2 focus:ring-[#FDEE00]/60"
          />
          {staffTab === 'directory' && (
            <button
              type="button"
              onClick={() => {
                setEditingStaff(null);
                setStaffModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Staff
            </button>
          )}
          {staffTab === 'attendance' && (
            <button
              type="button"
              onClick={() => markAllPresentToday(selectedMonthKey)}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] whitespace-nowrap cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" /> Mark All Present
            </button>
          )}
          {staffTab === 'payroll' && (
            <button
              type="button"
              onClick={() => {
                setAdvanceDefaultStaff(undefined);
                setAdvanceModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Log Advance
            </button>
          )}
        </div>
      </div>

      {/* Tabs + Excel Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3">
        <div className="inline-flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg overflow-x-auto max-w-full">
          {TABS.map((t) => {
            const active = staffTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setStaffTab(t.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-[#18181B] text-[#FDEE00]' : 'text-zinc-600 hover:text-[#18181B]'
                }`}
              >
                {t.label}
                {t.id === 'archived' && archivedStaff.length > 0 && ` (${archivedStaff.length})`}
              </button>
            );
          })}
        </div>

        {staffTab === 'directory' && (
          <ExcelToolbar
            onDownloadSample={downloadStaffTemplate}
            onImportFile={handleStaffImport}
            onExport={handleExportStaffDirectory}
            exportLabel={roleFilter === 'all' ? 'Export Staff' : `Export ${roleFilter}s`}
          />
        )}
        {staffTab === 'attendance' && (
          <button
            type="button"
            onClick={handleExportAttendance}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#FDEE00]" />
            Export Attendance (.xlsx)
          </button>
        )}
        {staffTab === 'payroll' && (
          <button
            type="button"
            onClick={handleExportPayroll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#FDEE00]" />
            Export Payroll (.xlsx)
          </button>
        )}
      </div>

      {/* TAB 1: STAFF DIRECTORY */}
      {staffTab === 'directory' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {roleOptions.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  roleFilter === r
                    ? 'bg-[#18181B] text-[#FDEE00] border-[#18181B]'
                    : 'bg-white text-zinc-700 border-zinc-300 hover:bg-[#FEFCE8] hover:border-[#FDE047]'
                }`}
              >
                {r === 'all' ? `All Roles (${activeStaff.length})` : r}
              </button>
            ))}
          </div>

          {filteredDirectoryStaff.length === 0 ? (
            <EmptyState
              icon={<Users className="w-5 h-5" />}
              title="No staff records match"
              description={
                roleFilter !== 'all'
                  ? `No active staff found under the "${roleFilter}" role.`
                  : 'Add drivers, co-pilots, teachers, and support staff to build your master directory.'
              }
              actionLabel={roleFilter !== 'all' ? 'Show All Roles' : 'Add Staff'}
              onAction={() => {
                if (roleFilter !== 'all') {
                  setRoleFilter('all');
                } else {
                  setEditingStaff(null);
                  setStaffModalOpen(true);
                }
              }}
            />
          ) : (
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto table-scroll">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#18181B] text-white text-left text-xs font-semibold">
                      <th className="px-4 py-3">Name &amp; Role</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">KYC / License</th>
                      <th className="px-4 py-3">Joining</th>
                      <th className="px-4 py-3 text-right">Salary / mo</th>
                      <th className="px-4 py-3 text-center">Paid Leaves</th>
                      <th className="px-4 py-3">Bank / UPI</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 bg-white">
                    {filteredDirectoryStaff.map((s) => {
                      const licDiff = s.licenseExpiry ? daysUntilDate(s.licenseExpiry) : 9999;
                      return (
                        <tr key={s.id} className="hover:bg-[#FEFCE8] transition-colors align-top">
                          <td className="px-4 py-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setDetailTarget({ type: 'staff', id: s.id })}
                              className="font-semibold text-[#18181B] hover:underline cursor-pointer text-left"
                            >
                              {s.name}
                            </button>
                            <div className="text-xs text-zinc-500 mt-0.5">{s.role}</div>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-mono text-xs tabular-nums text-[#18181B]">
                              {formatPhoneIN(s.phone)}
                            </div>
                            {s.emergencyContact && (
                              <div className="font-mono text-[11px] tabular-nums text-zinc-500">
                                Emg: {formatPhoneIN(s.emergencyContact)}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="font-mono text-xs text-[#18181B]">{s.kycId}</div>
                            {s.licenseExpiry && (
                              <div
                                className={`text-[11px] font-mono tabular-nums mt-0.5 ${
                                  licDiff < 0
                                    ? 'text-[#DC2626] font-semibold'
                                    : licDiff <= 30
                                      ? 'text-[#D97706] font-semibold'
                                      : 'text-zinc-500'
                                }`}
                              >
                                Exp: {formatDateDDMMYYYY(s.licenseExpiry)}
                                {licDiff < 0 ? ' (Expired)' : licDiff <= 30 ? ` (${licDiff}d left)` : ''}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-zinc-600 whitespace-nowrap">
                            {formatDateDDMMYYYY(s.joiningDate)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#18181B] whitespace-nowrap">
                            {formatINR(s.monthlySalary)}
                          </td>
                          <td className="px-4 py-3 text-center font-mono text-xs tabular-nums text-zinc-700">
                            {s.allowedPaidLeaves}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-zinc-600 whitespace-nowrap">
                            {s.bankUpi || '—'}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setDetailTarget({ type: 'staff', id: s.id })}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] hover:bg-yellow-100 rounded-md cursor-pointer"
                                title="View staff profile, assigned vehicles & payroll"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStaff(s);
                                  setStaffModalOpen(true);
                                }}
                                className="p-1.5 text-zinc-600 hover:text-[#18181B] hover:bg-zinc-100 rounded-md cursor-pointer"
                                title="Edit profile"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    title: 'Archive Staff Member',
                                    description: `Archive ${s.name}? Past attendance and salary records remain preserved.`,
                                    confirmLabel: 'Archive',
                                    action: () => setStaffStatus(s.id, 'Archived'),
                                  })
                                }
                                className="p-1.5 text-zinc-500 hover:text-[#DC2626] hover:bg-red-50 rounded-md cursor-pointer"
                                title="Archive staff member"
                              >
                                <Archive className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: DAILY ATTENDANCE GRID (1 to 31) */}
      {staffTab === 'attendance' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-zinc-200 rounded-xl px-4 py-3">
            <div className="text-xs text-zinc-600">
              <span className="font-semibold text-[#18181B]">{formatMonthLabel(selectedMonthKey)}</span> · Click any cell to mark status:
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveBrush('cycle')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer ${
                  activeBrush === 'cycle'
                    ? 'bg-[#18181B] text-[#FDEE00] border-[#18181B]'
                    : 'bg-white text-zinc-700 border-zinc-300 hover:bg-[#FEFCE8]'
                }`}
              >
                Cycle (P→A→HD→H/L)
              </button>
              {(['P', 'A', 'HD', 'HL'] as AttendanceCode[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setActiveBrush(code)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer transition-opacity ${
                    activeBrush === code
                      ? `${CODE_STYLES[code]} ring-2 ring-[#18181B]/30`
                      : 'bg-white text-zinc-700 border-zinc-300 hover:bg-[#FEFCE8]'
                  }`}
                >
                  {code === 'P' && 'P · Present'}
                  {code === 'A' && 'A · Absent'}
                  {code === 'HD' && 'HD · Half-Day'}
                  {code === 'HL' && 'H/L · Paid Leave'}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-xs border-separate border-spacing-0">
                <thead>
                  <tr className="bg-[#18181B] text-white">
                    <th className="sticky left-0 z-30 bg-[#18181B] border-b border-r border-[#27272A] px-3 py-3 text-left font-semibold text-white min-w-[190px] max-w-[190px] sticky-col-left">
                      Staff Name &amp; Role
                    </th>
                    {dayNumbers.map((d) => {
                      const [y, m] = selectedMonthKey.split('-').map(Number);
                      const isSunday = new Date(y, m - 1, d).getDay() === 0;
                      return (
                        <th
                          key={d}
                          className={`px-1 py-2.5 text-center font-mono tabular-nums min-w-[40px] border-b border-r border-[#27272A] ${
                            isSunday ? 'bg-[#27272A] text-[#FDEE00] font-bold' : 'text-zinc-200 font-semibold'
                          }`}
                        >
                          {d}
                        </th>
                      );
                    })}
                    <th className="sticky right-[96px] z-30 bg-[#16A34A] text-white border-b border-l border-[#27272A] px-2 py-2.5 text-center font-bold w-[48px] min-w-[48px] max-w-[48px] sticky-col-right">
                      P
                    </th>
                    <th className="sticky right-[48px] z-30 bg-[#DC2626] text-white border-b border-l border-[#27272A]/40 px-2 py-2.5 text-center font-bold w-[48px] min-w-[48px] max-w-[48px]">
                      A
                    </th>
                    <th className="sticky right-0 z-30 bg-[#D97706] text-white border-b border-l border-[#27272A]/40 px-2 py-2.5 text-center font-bold w-[48px] min-w-[48px] max-w-[48px]">
                      HD
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {activeStaff.map((s) => {
                    const days = attMap.get(s.id);
                    const totals = computeStaffAttendanceCounts(days);
                    return (
                      <tr key={s.id} className="group bg-white hover:bg-[#FEFCE8]">
                        <td className="sticky left-0 z-20 bg-white group-hover:bg-[#FEFCE8] border-b border-r border-zinc-200 px-3 py-2 min-w-[190px] max-w-[190px] sticky-col-left transition-colors">
                          <button
                            type="button"
                            onClick={() => setDetailTarget({ type: 'staff', id: s.id })}
                            className="font-semibold text-[#18181B] hover:underline truncate max-w-[166px] cursor-pointer text-left block"
                          >
                            {s.name}
                          </button>
                          <div className="text-[11px] text-zinc-500">{s.role}</div>
                        </td>
                        {dayNumbers.map((d) => {
                          const dayKey = String(d).padStart(2, '0');
                          const code = days?.[dayKey];
                          return (
                            <td key={d} className="p-1 border-b border-r border-zinc-100 text-center">
                              <button
                                type="button"
                                onClick={() => handleCellClick(s.id, d)}
                                title={`${s.name} · Day ${d}`}
                                className={`w-8 h-8 rounded-md border text-[10px] font-bold transition-colors cursor-pointer inline-flex items-center justify-center ${
                                  code
                                    ? CODE_STYLES[code]
                                    : 'border-zinc-200/70 bg-zinc-50/60 text-zinc-300 hover:bg-[#FEFCE8] hover:border-[#FDE047] hover:text-[#18181B]'
                                }`}
                              >
                                {code ? CODE_LABEL[code] : '·'}
                              </button>
                            </td>
                          );
                        })}
                        <td className="sticky right-[96px] z-20 bg-green-50 group-hover:bg-green-100/80 border-b border-l border-zinc-200 px-2 py-2 text-center font-mono tabular-nums font-bold text-[#16A34A] w-[48px] min-w-[48px] max-w-[48px] sticky-col-right transition-colors">
                          {totals.presentDays}
                        </td>
                        <td className="sticky right-[48px] z-20 bg-red-50 group-hover:bg-red-100/80 border-b border-l border-zinc-200 px-2 py-2 text-center font-mono tabular-nums font-bold text-[#DC2626] w-[48px] min-w-[48px] max-w-[48px] transition-colors">
                          {totals.absentDays}
                        </td>
                        <td className="sticky right-0 z-20 bg-amber-50 group-hover:bg-amber-100/80 border-b border-l border-zinc-200 px-2 py-2 text-center font-mono tabular-nums font-bold text-[#D97706] w-[48px] min-w-[48px] max-w-[48px] transition-colors">
                          {totals.halfDays}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ADVANCES & AUTO-PAYROLL */}
      {staffTab === 'payroll' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="h-1 bg-[#18181B]" />
              <div className="p-4">
                <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Monthly Gross Payroll</div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#18181B] mt-1">
                  {formatINR(activeStaff.reduce((sum, s) => sum + s.monthlySalary, 0))}
                </div>
              </div>
            </div>
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="h-1 bg-[#D97706]" />
              <div className="p-4">
                <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Total Cash Advances (Udhaar)</div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#D97706] mt-1">
                  {formatINR(totalAdvancesMonth)}
                </div>
              </div>
            </div>
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="h-1 bg-[#16A34A]" />
              <div className="p-4">
                <div className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Net Payable Salary ({formatMonthLabel(selectedMonthKey)})</div>
                <div className="font-display text-2xl font-bold tabular-nums text-[#16A34A] mt-1">
                  {formatINR(totalNetPayroll)}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200">
              <h2 className="font-display text-sm font-bold text-[#18181B]">
                Auto-Payroll Calculation · {formatMonthLabel(selectedMonthKey)}
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Per Day Rate = Monthly Salary ÷ Days in Month · Net = Salary − Deductions (beyond paid leaves) − Advances
              </p>
            </div>
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#18181B] text-white text-left text-xs font-semibold">
                    <th className="px-4 py-3">Staff</th>
                    <th className="px-3 py-3 text-right">Monthly Salary</th>
                    <th className="px-3 py-3 text-right">Per Day</th>
                    <th className="px-3 py-3 text-center">P / A / HD</th>
                    <th className="px-3 py-3 text-right">Deduction</th>
                    <th className="px-3 py-3 text-right">Advances</th>
                    <th className="px-4 py-3 text-right">Net Payable</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {payrollSummaries.map((p) => (
                    <tr key={p.staff.id} className="hover:bg-[#FEFCE8] transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setDetailTarget({ type: 'staff', id: p.staff.id })}
                          className="font-semibold text-[#18181B] hover:underline cursor-pointer text-left"
                        >
                          {p.staff.name}
                        </button>
                        <div className="text-xs text-zinc-500">
                          {p.staff.role} · {p.staff.allowedPaidLeaves} paid leave{p.staff.allowedPaidLeaves === 1 ? '' : 's'}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#18181B] whitespace-nowrap">
                        {formatINR(p.staff.monthlySalary)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-zinc-500 whitespace-nowrap">
                        {formatINR(p.perDayRate)}
                      </td>
                      <td className="px-3 py-3 text-center font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className="text-[#16A34A] font-bold">{p.presentDays}</span>
                        <span className="text-zinc-300 mx-1">/</span>
                        <span className="text-[#DC2626] font-bold">{p.absentDays}</span>
                        <span className="text-zinc-300 mx-1">/</span>
                        <span className="text-[#D97706] font-bold">{p.halfDays}</span>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#DC2626] whitespace-nowrap">
                        {p.absenceDeduction > 0 ? `− ${formatINR(p.absenceDeduction)}` : '₹0'}
                        {p.unpaidDeductionDays > 0 && (
                          <div className="text-[10px] text-zinc-500 font-sans">
                            {p.unpaidDeductionDays} unpaid day{p.unpaidDeductionDays === 1 ? '' : 's'}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-[#D97706] whitespace-nowrap">
                        {p.totalAdvances > 0 ? `− ${formatINR(p.totalAdvances)}` : '₹0'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-bold text-[#16A34A] whitespace-nowrap">
                        {formatINR(p.netPayable)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailTarget({ type: 'staff', id: p.staff.id })}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-md hover:bg-yellow-100 cursor-pointer"
                            title="View staff payroll & profile"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAdvanceDefaultStaff(p.staff.id);
                              setAdvanceModalOpen(true);
                            }}
                            className="text-xs font-semibold text-[#18181B] px-2 py-1 border border-zinc-300 bg-white rounded-md hover:bg-zinc-100 cursor-pointer"
                          >
                            + Advance
                          </button>
                          <button
                            type="button"
                            onClick={() => setSlipSummary(p)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-white bg-[#18181B] hover:bg-[#27272A] px-2.5 py-1 rounded-md cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5 text-[#FDEE00]" />
                            Slip
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Advances Ledger */}
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-[#18181B]">
                Cash Advance (Udhaar) Ledger · {formatMonthLabel(selectedMonthKey)}
              </h3>
              <button
                type="button"
                onClick={handleExportAdvances}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#FDEE00]" />
                Export Advances (.xlsx)
              </button>
            </div>
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#18181B] text-white text-left text-xs font-semibold">
                    <th className="px-5 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Staff Member</th>
                    <th className="px-4 py-2.5">Note</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-5 py-2.5 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {advances.filter((a) => a.monthKey === selectedMonthKey).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-sm text-zinc-500">
                        No cash advances logged for {formatMonthLabel(selectedMonthKey)}.
                      </td>
                    </tr>
                  ) : (
                    advances
                      .filter((a) => a.monthKey === selectedMonthKey)
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .map((adv) => {
                        const member = staff.find((s) => s.id === adv.staffId);
                        return (
                          <tr key={adv.id} className="hover:bg-[#FEFCE8] transition-colors">
                            <td className="px-5 py-2.5 font-mono text-xs tabular-nums text-[#18181B] whitespace-nowrap">
                              {formatDateDDMMYYYY(adv.date)}
                            </td>
                            <td className="px-4 py-2.5 text-xs font-semibold text-[#18181B] whitespace-nowrap">
                              {member ? `${member.name} (${member.role})` : 'Archived Staff'}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-zinc-600">{adv.note || '—'}</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-[#D97706] whitespace-nowrap">
                              {formatINR(adv.amount)}
                            </td>
                            <td className="px-5 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => deleteAdvance(adv.id)}
                                className="p-1 text-zinc-400 hover:text-[#DC2626] cursor-pointer"
                                aria-label="Delete advance"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ARCHIVED STAFF */}
      {staffTab === 'archived' && (
        archivedStaff.length === 0 ? (
          <EmptyState
            icon={<Archive className="w-5 h-5" />}
            title="No archived staff"
            description="Archived staff profiles remain here to preserve historical attendance and payroll records."
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-xl p-4 divide-y divide-zinc-100">
            {archivedStaff.map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[#18181B]">{s.name}</div>
                  <div className="text-xs text-zinc-500 tabular-nums">
                    {s.role} · {formatPhoneIN(s.phone)} · {formatINR(s.monthlySalary)} / mo
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStaffStatus(s.id, 'Active')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-md hover:bg-yellow-100 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restore
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {/* Modals & Print Slip */}
      <StaffModal open={staffModalOpen} editing={editingStaff} onClose={() => setStaffModalOpen(false)} />
      <AdvanceModal open={advanceModalOpen} defaultStaffId={advanceDefaultStaff} onClose={() => setAdvanceModalOpen(false)} />
      <PrintSalarySlip summary={slipSummary} onClose={() => setSlipSummary(null)} />

      <DetailViewModal
        target={detailTarget}
        onClose={() => setDetailTarget(null)}
        onSelectTarget={(next) => setDetailTarget(next)}
        onEditStaff={(id) => {
          const member = staff.find((s) => s.id === id) || null;
          setEditingStaff(member);
          setStaffModalOpen(true);
        }}
        onPrintSalarySlip={(summary) => setSlipSummary(summary)}
        onLogAdvance={(id) => {
          setAdvanceDefaultStaff(id);
          setAdvanceModalOpen(true);
        }}
      />

      <ConfirmDialog
        open={!!confirmState}
        onClose={() => setConfirmState(null)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        onConfirm={() => confirmState?.action()}
      />
    </div>
  );
}
