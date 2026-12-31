import React, { useEffect, useState } from 'react';
import {
  Bus,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit2,
  FileCheck2,
  GraduationCap,
  MapPin,
  Phone,
  Plus,
  Printer,
  ReceiptIndianRupee,
  Trash2,
  Users,
} from 'lucide-react';
import { Modal } from './Modal';
import { VehiclePlate } from './VehiclePlate';
import { useApp } from '../context/AppContext';
import {
  copyTextToClipboard,
  daysUntilDate,
  formatDateDDMMYYYY,
  formatINR,
  formatMonthLabel,
  formatPhoneIN,
  getVehicleDocuments,
} from '../utils/formatters';
import { exportStudentsExcel } from '../utils/excel';
import { calculateStaffPayroll, StaffPayrollSummary } from '../utils/payroll';
import { countWeeklyPeriods } from '../utils/timetable';

export type DetailTarget =
  | { type: 'vehicle'; id: string }
  | { type: 'route'; id: string }
  | { type: 'student'; id: string }
  | { type: 'staff'; id: string }
  | null;

type VehicleDetailTab = 'students' | 'route' | 'pnl' | 'docs';

interface DetailViewModalProps {
  target: DetailTarget;
  onClose: () => void;
  onEditVehicle?: (id: string) => void;
  onDeleteVehicle?: (id: string) => void;
  onEditRoute?: (id: string) => void;
  onEditStudent?: (id: string) => void;
  onEditStaff?: (id: string) => void;
  onPrintDriverSheet?: (vehicleId: string) => void;
  onPrintSalarySlip?: (summary: StaffPayrollSummary) => void;
  onLogExpense?: (vehicleId: string) => void;
  onLogAdvance?: (staffId: string) => void;
  onSelectTarget?: (next: DetailTarget) => void;
}

const selectClass =
  'w-full h-9 px-3 text-sm bg-white border border-zinc-300 rounded-lg text-[#18181B] focus:outline-none focus:border-[#18181B] focus:ring-2 focus:ring-[#FDEE00]/70';

export function DetailViewModal({
  target,
  onClose,
  onEditVehicle,
  onDeleteVehicle,
  onEditRoute,
  onEditStudent,
  onEditStaff,
  onPrintDriverSheet,
  onPrintSalarySlip,
  onLogExpense,
  onLogAdvance,
  onSelectTarget,
}: DetailViewModalProps) {
  const {
    vehicles,
    routes,
    students,
    staff,
    teacherRoutines,
    expenses,
    attendance,
    advances,
    selectedMonthKey,
    saveVehicle,
    toggleStudentFeeStatus,
    setActivePage,
    setTeachersTab,
    setPendingEdit,
    showToast,
  } = useApp();

  const [vehicleTab, setVehicleTab] = useState<VehicleDetailTab>('students');

  useEffect(() => {
    setVehicleTab('students');
  }, [target?.type, target?.id]);

  if (!target) return null;

  const renderDocStatus = (label: string, iso: string) => {
    const hasDate = Boolean(iso && /^\d{4}-\d{2}-\d{2}$/.test(iso));
    const diff = hasDate ? daysUntilDate(iso) : 9999;
    const expired = hasDate && diff < 0;
    const expiringSoon = hasDate && diff >= 0 && diff <= 30;
    const badgeClass = !hasDate
      ? 'bg-zinc-100 text-zinc-600 border border-zinc-200'
      : expired
        ? 'bg-red-50 text-[#DC2626] border border-red-200'
        : expiringSoon
          ? 'bg-[#FEFCE8] text-[#D97706] border border-[#FDE047]'
          : 'bg-green-50 text-[#16A34A] border border-green-200';
    const note = !hasDate
      ? 'No expiry date'
      : expired
        ? `Expired (${Math.abs(diff)}d ago)`
        : expiringSoon
          ? `${diff}d left`
          : 'Valid';

    return (
      <div className="border border-zinc-200 rounded-xl p-4 bg-white">
        <div className="text-xs font-medium text-zinc-500 break-words">{label}</div>
        <div className="font-mono text-sm font-bold tabular-nums text-[#18181B] mt-1.5">
          {hasDate ? formatDateDDMMYYYY(iso) : '—'}
        </div>
        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold mt-2 ${badgeClass}`}>
          {note}
        </span>
      </div>
    );
  };

  // --- VEHICLE 4-TAB DETAIL VIEW ---
  if (target.type === 'vehicle') {
    const vehicle = vehicles.find((v) => v.id === target.id);
    if (!vehicle) return null;

    const activeRoutes = routes.filter((r) => r.status === 'Active');
    const activeDrivers = staff.filter((s) => s.status === 'Active' && s.role === 'Driver');
    const activeCopilots = staff.filter((s) => s.status === 'Active' && s.role === 'Co-pilot');
    const assignedRoute = routes.find((r) => r.id === vehicle.routeId);
    const assignedStudents = students.filter(
      (s) => s.status === 'Active' && s.vehicleId === vehicle.id
    );
    const filled = assignedStudents.length;
    const pct = vehicle.capacity > 0 ? Math.min(100, Math.round((filled / vehicle.capacity) * 100)) : 0;
    const atOrOverCapacity = vehicle.capacity > 0 && filled >= vehicle.capacity;
    const overloaded = filled > vehicle.capacity;

    const collected = assignedStudents
      .filter((s) => s.feeStatus === 'Paid')
      .reduce((sum, s) => sum + s.monthlyFee, 0);
    const pending = assignedStudents
      .filter((s) => s.feeStatus === 'Pending')
      .reduce((sum, s) => sum + s.monthlyFee, 0);
    const vExpenses = expenses
      .filter((e) => e.vehicleId === vehicle.id && e.monthKey === selectedMonthKey)
      .sort((a, b) => b.date.localeCompare(a.date));
    const totalExpense = vExpenses.reduce((sum, e) => sum + e.amount, 0);
    const netPnl = collected - totalExpense;

    const handleAssignChange = async (
      field: 'routeId' | 'driverId' | 'copilotId',
      value: string
    ) => {
      const { id, ownerId: _ignored, ...rest } = vehicle;
      await saveVehicle({ ...rest, [field]: value }, id);
    };

    const copyContacts = async () => {
      if (assignedStudents.length === 0) {
        showToast('No students mapped to this vehicle.', 'info');
        return;
      }
      const text = assignedStudents
        .map((s) => `${s.name} (${s.fatherName}): +91${s.phone}`)
        .join('\n');
      const ok = await copyTextToClipboard(text);
      if (ok) {
        showToast(`Copied ${assignedStudents.length} parent contact${assignedStudents.length === 1 ? '' : 's'}.`);
      } else {
        showToast('Clipboard access blocked. Please copy manually.', 'error');
      }
    };

    const handleExportVehicleStudents = () => {
      if (assignedStudents.length === 0) {
        showToast(`No active students assigned to ${vehicle.vehicleNumber}.`, 'info');
        return;
      }
      const ok = exportStudentsExcel(
        assignedStudents,
        vehicles,
        routes,
        `${vehicle.vehicleNumber}_Students`
      );
      showToast(
        ok
          ? `Exported ${assignedStudents.length} student${assignedStudents.length === 1 ? '' : 's'} for ${vehicle.vehicleNumber}.`
          : 'Failed to export Excel file.',
        ok ? 'success' : 'error'
      );
    };

    const assignedRouteArchived =
      vehicle.routeId && !activeRoutes.some((r) => r.id === vehicle.routeId)
        ? routes.find((r) => r.id === vehicle.routeId)
        : undefined;
    const assignedDriverArchived =
      vehicle.driverId && !activeDrivers.some((d) => d.id === vehicle.driverId)
        ? staff.find((s) => s.id === vehicle.driverId)
        : undefined;
    const assignedCopilotArchived =
      vehicle.copilotId && !activeCopilots.some((c) => c.id === vehicle.copilotId)
        ? staff.find((s) => s.id === vehicle.copilotId)
        : undefined;

    const tabs: Array<{ id: VehicleDetailTab; label: string; icon: React.ReactNode }> = [
      { id: 'students', label: `Students & Fees (${filled})`, icon: <GraduationCap className="w-3.5 h-3.5" /> },
      { id: 'route', label: 'Route & Stops Timeline', icon: <MapPin className="w-3.5 h-3.5" /> },
      { id: 'pnl', label: 'Expenses & P&L', icon: <ReceiptIndianRupee className="w-3.5 h-3.5" /> },
      { id: 'docs', label: 'Documents', icon: <FileCheck2 className="w-3.5 h-3.5" /> },
    ];

    return (
      <Modal
        open
        onClose={onClose}
        title={vehicle.vehicleNumber}
        subtitle={`${vehicle.type} · ${assignedRoute ? `${assignedRoute.code} — ${assignedRoute.name}` : 'No route assigned'} · ${vehicle.status}`}
        icon={<Bus className="w-4 h-4" />}
        maxWidth="4xl"
      >
        <div className="space-y-5">
          {/* Plate + Top-Right Quick Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-zinc-200">
            <div className="flex flex-wrap items-center gap-3">
              <VehiclePlate number={vehicle.vehicleNumber} size="lg" />
              <div className="text-xs">
                <div className="font-mono font-bold tabular-nums text-[#18181B]">
                  {filled} / {vehicle.capacity} seats filled
                </div>
                <div
                  className={`font-medium ${
                    overloaded
                      ? 'text-[#DC2626]'
                      : atOrOverCapacity
                        ? 'text-[#DC2626]'
                        : 'text-zinc-500'
                  }`}
                >
                  {overloaded
                    ? 'Overloaded — reassign students'
                    : atOrOverCapacity
                      ? 'At 100% capacity'
                      : `${vehicle.capacity - filled} seats open`}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {onPrintDriverSheet && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPrintDriverSheet(vehicle.id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" /> Print Driver Sheet
                </button>
              )}
              <button
                type="button"
                onClick={copyContacts}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] cursor-pointer whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" /> Copy Parent Numbers
              </button>
              <button
                type="button"
                onClick={handleExportVehicleStudents}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#FDEE00]" /> Export Excel
              </button>
              {onEditVehicle && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditVehicle(vehicle.id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#18181B] bg-[#FDEE00] hover:bg-[#E5D700] rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Edit2 className="w-3.5 h-3.5" /> Edit Vehicle
                </button>
              )}
              {onDeleteVehicle && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onDeleteVehicle(vehicle.id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#DC2626] bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove Vehicle
                </button>
              )}
            </div>
          </div>

          {/* Seat Capacity Bar */}
          <div className="space-y-1.5">
            <div className="h-2.5 w-full bg-zinc-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  atOrOverCapacity ? 'bg-[#DC2626]' : 'bg-[#FDEE00]'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* 4-Tab Bar */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-lg w-full sm:w-auto">
            {tabs.map((t) => {
              const active = vehicleTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setVehicleTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#18181B] text-[#FDEE00]'
                      : 'text-zinc-600 hover:text-[#18181B]'
                  }`}
                >
                  {t.icon}
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: STUDENTS & FEES */}
          {vehicleTab === 'students' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="bg-[#F8F9FA] border border-zinc-200 rounded-lg p-3">
                  <div className="text-zinc-500">Collected Fees</div>
                  <div className="font-mono font-bold tabular-nums text-base text-[#16A34A] mt-0.5">
                    {formatINR(collected)}
                  </div>
                </div>
                <div className="bg-[#F8F9FA] border border-zinc-200 rounded-lg p-3">
                  <div className="text-zinc-500">Pending Fees</div>
                  <div className="font-mono font-bold tabular-nums text-base text-[#DC2626] mt-0.5">
                    {formatINR(pending)}
                  </div>
                </div>
                <div className="bg-[#F8F9FA] border border-zinc-200 rounded-lg p-3 col-span-2 sm:col-span-1">
                  <div className="text-zinc-500">Mapped Students</div>
                  <div className="font-mono font-bold tabular-nums text-base text-[#18181B] mt-0.5">
                    {assignedStudents.length} / {vehicle.capacity}
                  </div>
                </div>
              </div>

              {assignedStudents.length === 0 ? (
                <div className="text-xs text-zinc-500 border border-zinc-200 rounded-xl p-8 text-center">
                  No active students assigned to this vehicle yet.
                </div>
              ) : (
                <div className="border border-zinc-200 rounded-xl overflow-hidden max-h-72 overflow-y-auto table-scroll">
                  <table className="w-full text-xs">
                    <thead className="bg-[#18181B] text-white sticky top-0 z-10">
                      <tr>
                        <th className="px-3.5 py-2.5 text-left font-semibold">Student</th>
                        <th className="px-3 py-2.5 text-left font-semibold">Stop &amp; Timing</th>
                        <th className="px-3 py-2.5 text-left font-semibold">Parent Phone</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Fee</th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">Status &amp; Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 bg-white">
                      {assignedStudents.map((st) => (
                        <tr key={st.id} className="hover:bg-[#FEFCE8] transition-colors">
                          <td className="px-3.5 py-2.5">
                            <button
                              type="button"
                              onClick={() => onSelectTarget?.({ type: 'student', id: st.id })}
                              className="font-semibold text-[#18181B] hover:underline cursor-pointer text-left"
                            >
                              {st.name}
                            </button>
                            <div className="text-[11px] text-zinc-500">
                              {st.className || '—'} · Father: {st.fatherName}
                            </div>
                          </td>
                          <td className="px-3 py-2.5 text-[#18181B]">
                            {st.stopName}
                            <div className="font-mono tabular-nums text-[11px] text-zinc-500">{st.timing}</div>
                          </td>
                          <td className="px-3 py-2.5 font-mono tabular-nums text-[#18181B] whitespace-nowrap">
                            {formatPhoneIN(st.phone)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[#18181B] whitespace-nowrap">
                            {formatINR(st.monthlyFee)}
                          </td>
                          <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleStudentFeeStatus(st.id)}
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                                  st.feeStatus === 'Paid'
                                    ? 'bg-green-50 text-[#16A34A] border border-green-200 hover:bg-green-100'
                                    : 'bg-red-50 text-[#DC2626] border border-red-200 hover:bg-red-100'
                                }`}
                                title="Click to toggle Paid / Pending"
                              >
                                {st.feeStatus}
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: ROUTE & STOPS TIMELINE */}
          {vehicleTab === 'route' && (
            <div className="space-y-4">
              <div className="bg-[#F8F9FA] border border-zinc-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#18181B]">
                    Assign Route, Driver &amp; Co-pilot
                  </h3>
                  <span className="text-[11px] text-zinc-500">Auto-saves on selection</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Assigned Route
                    </label>
                    <select
                      value={vehicle.routeId}
                      onChange={(e) => handleAssignChange('routeId', e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Unassigned</option>
                      {assignedRouteArchived && (
                        <option value={assignedRouteArchived.id}>
                          {assignedRouteArchived.code} — {assignedRouteArchived.name} (Archived)
                        </option>
                      )}
                      {activeRoutes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.code} — {r.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Driver (from Staff)
                    </label>
                    <select
                      value={vehicle.driverId}
                      onChange={(e) => handleAssignChange('driverId', e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Unassigned</option>
                      {assignedDriverArchived && (
                        <option value={assignedDriverArchived.id}>
                          {assignedDriverArchived.name} ({assignedDriverArchived.status})
                        </option>
                      )}
                      {activeDrivers.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-zinc-700 mb-1">
                      Co-pilot (from Staff)
                    </label>
                    <select
                      value={vehicle.copilotId}
                      onChange={(e) => handleAssignChange('copilotId', e.target.value)}
                      className={selectClass}
                    >
                      <option value="">None</option>
                      {assignedCopilotArchived && (
                        <option value={assignedCopilotArchived.id}>
                          {assignedCopilotArchived.name} ({assignedCopilotArchived.status})
                        </option>
                      )}
                      {activeCopilots.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {!assignedRoute ? (
                <div className="text-xs text-zinc-500 border border-zinc-200 rounded-xl p-6 text-center">
                  Select a route above to view its pickup &amp; drop timeline.
                </div>
              ) : (
                <div className="border border-zinc-200 rounded-xl p-4 bg-white">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="text-sm font-semibold text-[#18181B]">
                        <span className="font-mono bg-[#FEFCE8] border border-[#FDE047] px-1.5 py-0.5 rounded mr-2 text-xs">
                          {assignedRoute.code}
                        </span>
                        {assignedRoute.name}
                      </div>
                      <div className="text-xs text-zinc-500 mt-0.5">
                        {assignedRoute.area || 'Standard route'} · {assignedRoute.stops.length} stops
                      </div>
                    </div>
                  </div>
                  <ol className="relative ml-3 space-y-4 border-l-2 border-[#FDEE00]">
                    {assignedRoute.stops.map((st, idx) => (
                      <li key={st.id} className="pl-5 relative">
                        <span className="absolute -left-[9px] top-1 w-4 h-4 rounded-full bg-[#18181B] text-[#FDEE00] text-[9px] font-bold font-mono flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100 last:border-b-0">
                          <div>
                            <div className="text-sm font-semibold text-[#18181B]">{st.name}</div>
                            <div className="text-xs text-zinc-500 font-mono tabular-nums mt-0.5">
                              Pickup: {st.pickupTime} · Drop: {st.dropTime}
                            </div>
                          </div>
                          <div className="font-mono tabular-nums text-xs font-semibold text-[#18181B]">
                            {formatINR(st.monthlyFee)} / mo
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: EXPENSES & P&L */}
          {vehicleTab === 'pnl' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-[#F8F9FA] border border-zinc-200 rounded-lg p-3">
                  <div className="text-zinc-500">Fees Collected</div>
                  <div className="font-mono font-bold tabular-nums text-base text-[#16A34A] mt-0.5">
                    {formatINR(collected)}
                  </div>
                </div>
                <div className="bg-[#F8F9FA] border border-zinc-200 rounded-lg p-3">
                  <div className="text-zinc-500">Fees Pending</div>
                  <div className="font-mono font-bold tabular-nums text-base text-[#DC2626] mt-0.5">
                    {formatINR(pending)}
                  </div>
                </div>
                <div className="bg-[#F8F9FA] border border-zinc-200 rounded-lg p-3">
                  <div className="text-zinc-500">Expenses ({formatMonthLabel(selectedMonthKey)})</div>
                  <div className="font-mono font-bold tabular-nums text-base text-[#18181B] mt-0.5">
                    {formatINR(totalExpense)}
                  </div>
                </div>
                <div className="bg-[#18181B] text-white rounded-lg p-3">
                  <div className="text-zinc-300">Net P&amp;L</div>
                  <div
                    className={`font-mono font-bold tabular-nums text-base mt-0.5 ${
                      netPnl >= 0 ? 'text-[#FDEE00]' : 'text-red-400'
                    }`}
                  >
                    {netPnl >= 0 ? '+' : ''}
                    {formatINR(netPnl)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[#18181B]">
                  Logged Expenses · {formatMonthLabel(selectedMonthKey)} ({vExpenses.length})
                </h3>
                {onLogExpense && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onLogExpense(vehicle.id);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#18181B] bg-[#FDEE00] hover:bg-[#E5D700] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Log Expense
                  </button>
                )}
              </div>

              {vExpenses.length === 0 ? (
                <div className="text-xs text-zinc-500 border border-zinc-200 rounded-xl p-6 text-center">
                  No expenses logged for this vehicle in {formatMonthLabel(selectedMonthKey)}.
                </div>
              ) : (
                <div className="border border-zinc-200 rounded-xl overflow-hidden">
                  <table className="w-full text-xs">
                    <thead className="bg-[#18181B] text-white">
                      <tr>
                        <th className="px-3.5 py-2.5 text-left font-semibold">Date</th>
                        <th className="px-3 py-2.5 text-left font-semibold">Category</th>
                        <th className="px-3 py-2.5 text-left font-semibold">Note</th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 bg-white">
                      {vExpenses.map((exp) => (
                        <tr key={exp.id} className="hover:bg-[#FEFCE8]">
                          <td className="px-3.5 py-2.5 font-mono tabular-nums text-[#18181B] whitespace-nowrap">
                            {formatDateDDMMYYYY(exp.date)}
                          </td>
                          <td className="px-3 py-2.5 font-medium text-[#18181B] whitespace-nowrap">
                            {exp.category}
                          </td>
                          <td className="px-3 py-2.5 text-zinc-600">{exp.note || '—'}</td>
                          <td className="px-3.5 py-2.5 text-right font-mono tabular-nums font-semibold text-[#18181B] whitespace-nowrap">
                            {formatINR(exp.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: DOCUMENTS */}
          {vehicleTab === 'docs' && (() => {
            const docs = getVehicleDocuments(vehicle);
            if (docs.length === 0) {
              return (
                <div className="border border-dashed border-zinc-300 rounded-xl p-8 text-center bg-[#F8F9FA]">
                  <div className="text-sm font-semibold text-[#18181B]">No documents added yet</div>
                  <p className="text-xs text-zinc-500 mt-1">
                    Documents are optional. Click <span className="font-semibold text-[#18181B]">Edit Vehicle</span> to add custom licenses or expiry dates.
                  </p>
                </div>
              );
            }
            return (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {docs.map((docItem) => (
                  <React.Fragment key={docItem.id || docItem.name}>
                    {renderDocStatus(docItem.name, docItem.expiryDate)}
                  </React.Fragment>
                ))}
              </div>
            );
          })()}
        </div>
      </Modal>
    );
  }

  // --- ROUTE VIEW ---
  if (target.type === 'route') {
    const route = routes.find((r) => r.id === target.id);
    if (!route) return null;

    const linkedVehicles = vehicles.filter(
      (v) => v.status === 'Active' && v.routeId === route.id
    );
    const routeStudents = students.filter(
      (s) => s.status === 'Active' && (s.routeId === route.id || linkedVehicles.some((v) => v.id === s.vehicleId))
    );

    return (
      <Modal
        open
        onClose={onClose}
        title={`Route Details · ${route.code}`}
        subtitle={`${route.name} · ${route.area || 'Standard route'} · ${route.status}`}
        icon={<MapPin className="w-4 h-4" />}
        maxWidth="2xl"
      >
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="border border-zinc-200 rounded-lg p-3 bg-[#F8F9FA]">
              <div className="text-zinc-500">Total Stops</div>
              <div className="text-xl font-mono font-bold tabular-nums text-[#18181B] mt-0.5">
                {route.stops.length}
              </div>
            </div>
            <div className="border border-zinc-200 rounded-lg p-3 bg-[#F8F9FA]">
              <div className="text-zinc-500">Assigned Vehicles</div>
              <div className="text-sm font-mono font-semibold text-[#18181B] mt-1">
                {linkedVehicles.length === 0
                  ? 'None'
                  : linkedVehicles.map((v) => v.vehicleNumber).join(', ')}
              </div>
            </div>
            <div className="border border-zinc-200 rounded-lg p-3 bg-[#F8F9FA]">
              <div className="text-zinc-500">Active Students</div>
              <div className="text-xl font-mono font-bold tabular-nums text-[#18181B] mt-0.5">
                {routeStudents.length}
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-[#18181B] mb-2">Pickup &amp; Drop Stops</h3>
            <div className="border border-zinc-200 rounded-xl overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-[#18181B] text-white">
                  <tr>
                    <th className="px-3 py-2.5 text-left font-semibold">#</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Stop Name</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Pickup</th>
                    <th className="px-3 py-2.5 text-left font-semibold">Drop</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Monthly Fee</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {route.stops.map((st, idx) => (
                    <tr key={st.id} className="hover:bg-[#FEFCE8]">
                      <td className="px-3 py-2.5 font-mono tabular-nums text-zinc-500">{idx + 1}</td>
                      <td className="px-3 py-2.5 font-semibold text-[#18181B]">{st.name}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-[#18181B]">{st.pickupTime}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-[#18181B]">{st.dropTime}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold text-[#18181B]">
                        {formatINR(st.monthlyFee)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {linkedVehicles.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold text-[#18181B] mb-2">Linked Vehicles</h3>
              <div className="flex flex-wrap gap-2">
                {linkedVehicles.map((v) => {
                  const drv = staff.find((s) => s.id === v.driverId);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onSelectTarget?.({ type: 'vehicle', id: v.id })}
                      className="text-left px-3 py-2.5 border border-zinc-200 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] cursor-pointer text-xs space-y-1"
                    >
                      <VehiclePlate number={v.vehicleNumber} size="sm" />
                      <div className="text-zinc-500">
                        {v.type} · Driver: {drv ? drv.name : 'Unassigned'}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer"
            >
              Close
            </button>
            {onEditRoute && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditRoute(route.id);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#18181B] bg-[#FDEE00] hover:bg-[#E5D700] rounded-lg cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" /> Edit Route &amp; Stops
              </button>
            )}
          </div>
        </div>
      </Modal>
    );
  }

  // --- STUDENT VIEW ---
  if (target.type === 'student') {
    const student = students.find((s) => s.id === target.id);
    if (!student) return null;

    const vehicle = vehicles.find((v) => v.id === student.vehicleId);
    const route = routes.find((r) => r.id === (student.routeId || vehicle?.routeId));
    const driver = staff.find((s) => s.id === vehicle?.driverId);

    return (
      <Modal
        open
        onClose={onClose}
        title={`Student Details · ${student.name}`}
        subtitle={`Class ${student.className || '—'} · ${student.status}`}
        icon={<GraduationCap className="w-4 h-4" />}
        maxWidth="lg"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-200">
            <div>
              <div className="text-base font-semibold text-[#18181B]">{student.name}</div>
              <div className="text-xs text-zinc-500 mt-0.5">
                Father&apos;s Name: {student.fatherName}
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                student.feeStatus === 'Paid'
                  ? 'bg-green-50 text-[#16A34A] border border-green-200'
                  : 'bg-red-50 text-[#DC2626] border border-red-200'
              }`}
            >
              {student.feeStatus === 'Paid' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <Clock className="w-3.5 h-3.5" />
              )}
              Fee {student.feeStatus}
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
            <div>
              <dt className="text-xs text-zinc-500">Parent Mobile</dt>
              <dd className="font-mono tabular-nums text-[#18181B] mt-0.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-zinc-400" />
                {formatPhoneIN(student.phone)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Monthly Transport Fee</dt>
              <dd className="font-mono font-bold tabular-nums text-[#18181B] mt-0.5">
                {formatINR(student.monthlyFee)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Assigned Vehicle</dt>
              <dd className="mt-1">
                {vehicle ? (
                  <button
                    type="button"
                    onClick={() => onSelectTarget?.({ type: 'vehicle', id: vehicle.id })}
                    className="inline-flex items-center gap-2 hover:opacity-85 cursor-pointer"
                  >
                    <VehiclePlate number={vehicle.vehicleNumber} size="sm" />
                    <span className="text-xs text-zinc-500">{vehicle.type}</span>
                  </button>
                ) : (
                  'Unassigned'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Driver</dt>
              <dd className="text-[#18181B] mt-0.5">
                {driver ? `${driver.name} (${formatPhoneIN(driver.phone)})` : 'Unassigned'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Route / Pickup Stop</dt>
              <dd className="text-[#18181B] mt-0.5">
                {route ? `${route.code} · ` : ''}
                {student.stopName}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Pickup Timing</dt>
              <dd className="font-mono tabular-nums text-[#18181B] mt-0.5">{student.timing}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-zinc-500">Home Address</dt>
              <dd className="text-zinc-700 mt-0.5">{student.address || '—'}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-zinc-200">
            <button
              type="button"
              onClick={() => toggleStudentFeeStatus(student.id)}
              className="px-3.5 py-2 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] cursor-pointer"
            >
              Mark as {student.feeStatus === 'Paid' ? 'Pending' : 'Paid'}
            </button>
            {onEditStudent && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEditStudent(student.id);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#18181B] bg-[#FDEE00] hover:bg-[#E5D700] rounded-lg cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" /> Edit Student
              </button>
            )}
          </div>
        </div>
      </Modal>
    );
  }

  // --- STAFF VIEW ---
  const member = staff.find((s) => s.id === target.id);
  if (!member) return null;

  const assignedVehicles = vehicles.filter(
    (v) => v.status === 'Active' && (v.driverId === member.id || v.copilotId === member.id)
  );
  const attRecord = attendance.find(
    (a) => a.staffId === member.id && a.monthKey === selectedMonthKey
  );
  const payroll = calculateStaffPayroll(member, selectedMonthKey, attRecord, advances);
  const licDiff = member.licenseExpiry ? daysUntilDate(member.licenseExpiry) : 9999;

  return (
    <Modal
      open
      onClose={onClose}
      title={`Staff Profile · ${member.name}`}
      subtitle={`${member.role} · Joined ${formatDateDDMMYYYY(member.joiningDate)} · ${member.status}`}
      icon={<Users className="w-4 h-4" />}
      maxWidth="xl"
    >
      <div className="space-y-5">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
          <div>
            <dt className="text-xs text-zinc-500">Mobile Number</dt>
            <dd className="font-mono tabular-nums text-[#18181B] mt-0.5">{formatPhoneIN(member.phone)}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Emergency Contact</dt>
            <dd className="font-mono tabular-nums text-[#18181B] mt-0.5">
              {member.emergencyContact ? formatPhoneIN(member.emergencyContact) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">KYC / Aadhaar / License No.</dt>
            <dd className="font-mono text-[#18181B] mt-0.5">{member.kycId || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Bank / UPI Details</dt>
            <dd className="font-mono text-[#18181B] mt-0.5">{member.bankUpi || '—'}</dd>
          </div>
          {member.licenseExpiry && (
            <div>
              <dt className="text-xs text-zinc-500">Driving License Expiry</dt>
              <dd
                className={`font-mono tabular-nums mt-0.5 ${
                  licDiff < 0
                    ? 'text-[#DC2626] font-semibold'
                    : licDiff <= 30
                      ? 'text-[#D97706] font-semibold'
                      : 'text-[#18181B]'
                }`}
              >
                {formatDateDDMMYYYY(member.licenseExpiry)}
                {licDiff < 0 ? ' (Expired)' : licDiff <= 30 ? ` (${licDiff}d left)` : ''}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-xs text-zinc-500">Monthly Salary &amp; Paid Leaves</dt>
            <dd className="font-mono tabular-nums font-bold text-[#18181B] mt-0.5">
              {formatINR(member.monthlySalary)} · {member.allowedPaidLeaves} leave{member.allowedPaidLeaves === 1 ? '' : 's'}/mo
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-zinc-500">Address</dt>
            <dd className="text-zinc-700 mt-0.5">{member.address || '—'}</dd>
          </div>
        </dl>

        {(member.role === 'Driver' || member.role === 'Co-pilot') && (
          <div className="border-t border-zinc-200 pt-4">
            <h3 className="text-xs font-semibold text-[#18181B] mb-2">
              Assigned Vehicles ({assignedVehicles.length})
            </h3>
            {assignedVehicles.length === 0 ? (
              <p className="text-xs text-zinc-500">Not currently assigned to any active vehicle.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {assignedVehicles.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelectTarget?.({ type: 'vehicle', id: v.id })}
                    className="px-3 py-2 border border-zinc-200 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] text-left cursor-pointer text-xs space-y-1"
                  >
                    <VehiclePlate number={v.vehicleNumber} size="sm" />
                    <div className="text-zinc-500">
                      {v.type} · Role: {v.driverId === member.id ? 'Driver' : 'Co-pilot'}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {member.role === 'Teacher' && (() => {
          const routine = teacherRoutines.find((r) => r.staffId === member.id);
          const weeklyPeriods = countWeeklyPeriods(routine);
          return (
            <div className="border-t border-zinc-200 pt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs space-y-0.5">
                <div className="font-semibold text-[#18181B]">
                  Class Teacher:{' '}
                  <span>{routine?.classTeacherOf ? `Class ${routine.classTeacherOf}` : 'Not Assigned'}</span>
                </div>
                <div className="text-zinc-500">
                  {routine?.subjects || 'No subjects listed'} ·{' '}
                  <span className="font-mono tabular-nums">{weeklyPeriods}</span> periods/week
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  setPendingEdit({ type: 'teacherTimetable', id: member.id });
                  setTeachersTab('timetable');
                  setActivePage('teachers');
                }}
                className="px-3 py-1.5 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-lg hover:bg-yellow-100 cursor-pointer"
              >
                Open Routine &amp; Timetable
              </button>
            </div>
          );
        })()}

        <div className="bg-[#F8F9FA] border border-zinc-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#18181B]">
              Attendance &amp; Payroll ({formatMonthLabel(selectedMonthKey)})
            </span>
            <span className="font-mono tabular-nums text-zinc-600">
              Rate: {formatINR(payroll.perDayRate)} / day
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
            <div className="bg-white border border-zinc-200 rounded-lg p-2.5">
              <div className="text-zinc-500">P / A / HD</div>
              <div className="font-mono tabular-nums font-bold mt-0.5">
                <span className="text-[#16A34A]">{payroll.presentDays}</span> /{' '}
                <span className="text-[#DC2626]">{payroll.absentDays}</span> /{' '}
                <span className="text-[#D97706]">{payroll.halfDays}</span>
              </div>
            </div>
            <div className="bg-white border border-zinc-200 rounded-lg p-2.5">
              <div className="text-zinc-500">Deduction</div>
              <div className="font-mono tabular-nums font-bold text-[#DC2626] mt-0.5">
                {formatINR(payroll.absenceDeduction)}
              </div>
            </div>
            <div className="bg-white border border-zinc-200 rounded-lg p-2.5">
              <div className="text-zinc-500">Advances</div>
              <div className="font-mono tabular-nums font-bold text-[#D97706] mt-0.5">
                {formatINR(payroll.totalAdvances)}
              </div>
            </div>
            <div className="bg-[#18181B] text-white rounded-lg p-2.5">
              <div className="text-zinc-300">Net Payable</div>
              <div className="font-mono tabular-nums font-bold text-[#FDEE00] mt-0.5">
                {formatINR(payroll.netPayable)}
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-zinc-200">
          {onLogAdvance && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onLogAdvance(member.id);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Log Advance
            </button>
          )}
          {onPrintSalarySlip && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onPrintSalarySlip(payroll);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-[#FDEE00]" /> Print Salary Slip
            </button>
          )}
          {onEditStaff && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditStaff(member.id);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#18181B] bg-[#FDEE00] hover:bg-[#E5D700] rounded-lg cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" /> Edit Profile
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
