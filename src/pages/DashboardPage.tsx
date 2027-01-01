import React from 'react';
import {
  ArrowRight,
  Bus,
  Eye,
  GraduationCap,
  IndianRupee,
  UserCheck,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ExpiryBanner } from '../components/ExpiryBanner';
import { DetailTarget, DetailViewModal } from '../components/DetailViewModal';
import { PrintDriverSheet } from '../components/PrintDriverSheet';
import { PrintSalarySlip } from '../components/PrintSalarySlip';
import { VehiclePlate } from '../components/VehiclePlate';
import { StaffPayrollSummary } from '../utils/payroll';
import {
  formatINR,
  formatMonthLabel,
  formatPhoneIN,
  getMonthKey,
} from '../utils/formatters';

export function DashboardPage() {
  const {
    school,
    vehicles,
    routes,
    students,
    staff,
    expenses,
    attendance,
    selectedMonthKey,
    setActivePage,
    setTransportTab,
    setStaffTab,
    setPendingEdit,
    toggleStudentFeeStatus,
    cloudHasData,
  } = useApp();

  const [detailTarget, setDetailTarget] = React.useState<DetailTarget>(null);
  const [printVehicleId, setPrintVehicleId] = React.useState<string | null>(null);
  const [slipSummary, setSlipSummary] = React.useState<StaffPayrollSummary | null>(null);

  const activeVehicles = vehicles.filter((v) => v.status === 'Active');
  const activeStudents = students.filter((s) => s.status === 'Active');
  const activeStaff = staff.filter((s) => s.status === 'Active');

  const pendingStudents = activeStudents.filter((s) => s.feeStatus === 'Pending');
  const pendingFeeTotal = pendingStudents.reduce((sum, s) => sum + s.monthlyFee, 0);
  const collectedFeeTotal = activeStudents
    .filter((s) => s.feeStatus === 'Paid')
    .reduce((sum, s) => sum + s.monthlyFee, 0);

  const todayMonthKey = getMonthKey();
  const todayDayKey = String(new Date().getDate()).padStart(2, '0');
  const todayPresentCount = activeStaff.filter((member) => {
    const rec = attendance.find((a) => a.staffId === member.id && a.monthKey === todayMonthKey);
    return rec?.days[todayDayKey] === 'P';
  }).length;

  const monthlyExpenses = expenses
    .filter((e) => e.monthKey === selectedMonthKey)
    .reduce((sum, e) => sum + e.amount, 0);

  const netOperating = collectedFeeTotal - monthlyExpenses;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B]">Overview Dashboard</h1>
          <p className="text-sm text-zinc-500 mt-1">
            {school.name || 'NEPS'} · {formatMonthLabel(selectedMonthKey)} snapshot
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActivePage('transport');
              setTransportTab('students');
            }}
            className="px-4 py-2 text-sm font-semibold text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] transition-colors cursor-pointer whitespace-nowrap"
          >
            Manage Fees
          </button>
          <button
            type="button"
            onClick={() => {
              setActivePage('staff');
              setStaffTab('attendance');
            }}
            className="px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] transition-colors cursor-pointer whitespace-nowrap"
          >
            Mark Attendance
          </button>
        </div>
      </div>

      {/* First-time cloud workspace prompt when no school profile exists yet */}
      {!cloudHasData && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#FEFCE8] border border-[#FDE047] rounded-xl px-4 py-3 text-sm text-[#18181B]">
          <span>
            No school profile found in Firebase yet. Save your school details in Settings before adding vehicles, students, or staff.
          </span>
          <button
            type="button"
            onClick={() => setActivePage('settings')}
            className="px-3.5 py-1.5 text-xs font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] cursor-pointer whitespace-nowrap"
          >
            Open Settings
          </button>
        </div>
      )}

      {/* Auto Document Expiry Alert Banner */}
      <ExpiryBanner />

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => {
            setActivePage('transport');
            setTransportTab('vehicles');
          }}
          className="text-left bg-white border border-zinc-200 rounded-xl overflow-hidden hover:border-[#FDE047] transition-colors cursor-pointer"
        >
          <div className="h-1 bg-[#FDEE00]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Total Active Vehicles</span>
              <div className="w-8 h-8 rounded-lg bg-[#18181B] flex items-center justify-center">
                <Bus className="w-4 h-4 text-[#FDEE00]" />
              </div>
            </div>
            <div className="font-display text-3xl font-bold tabular-nums text-[#18181B] mt-2">
              {activeVehicles.length}
            </div>
            <div className="text-xs text-zinc-500 mt-1.5">
              {(() => {
                const counts = new Map<string, number>();
                for (const v of activeVehicles) {
                  counts.set(v.type, (counts.get(v.type) || 0) + 1);
                }
                if (counts.size === 0) return 'No active vehicles yet';
                return Array.from(counts.entries())
                  .map(([vt, n]) => `${n} ${vt}`)
                  .join(' · ');
              })()}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActivePage('transport');
            setTransportTab('students');
          }}
          className="text-left bg-white border border-zinc-200 rounded-xl overflow-hidden hover:border-[#FDE047] transition-colors cursor-pointer"
        >
          <div className="h-1 bg-[#18181B]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Total Transport Students</span>
              <div className="w-8 h-8 rounded-lg bg-[#18181B] flex items-center justify-center">
                <GraduationCap className="w-4 h-4 text-[#FDEE00]" />
              </div>
            </div>
            <div className="font-display text-3xl font-bold tabular-nums text-[#18181B] mt-2">
              {activeStudents.length}
            </div>
            <div className="text-xs text-zinc-500 mt-1.5 tabular-nums">
              Collected {formatINR(collectedFeeTotal)} this month
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActivePage('transport');
            setTransportTab('students');
          }}
          className="text-left bg-white border border-zinc-200 rounded-xl overflow-hidden hover:border-red-300 transition-colors cursor-pointer"
        >
          <div className="h-1 bg-[#DC2626]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Pending Transport Fees</span>
              <div className="w-8 h-8 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center">
                <IndianRupee className="w-4 h-4 text-[#DC2626]" />
              </div>
            </div>
            <div className="font-display text-3xl font-bold tabular-nums text-[#DC2626] mt-2">
              {formatINR(pendingFeeTotal)}
            </div>
            <div className="text-xs text-zinc-500 mt-1.5">
              {pendingStudents.length} student{pendingStudents.length === 1 ? '' : 's'} awaiting payment
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setActivePage('staff');
            setStaffTab('attendance');
          }}
          className="text-left bg-white border border-zinc-200 rounded-xl overflow-hidden hover:border-green-300 transition-colors cursor-pointer"
        >
          <div className="h-1 bg-[#16A34A]" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-zinc-500 uppercase tracking-wide">Today&apos;s Staff Attendance</span>
              <div className="w-8 h-8 rounded-lg bg-green-50 border border-green-200 flex items-center justify-center">
                <UserCheck className="w-4 h-4 text-[#16A34A]" />
              </div>
            </div>
            <div className="font-display text-3xl font-bold tabular-nums text-[#18181B] mt-2">
              {todayPresentCount}
              <span className="text-lg font-medium text-zinc-400"> / {activeStaff.length}</span>
            </div>
            <div className="text-xs text-zinc-500 mt-1.5">
              Present today out of active staff
            </div>
          </div>
        </button>
      </div>

      {/* Two-Column Operations View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Pending Fees Quick Action Table */}
        <section className="lg:col-span-7 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-[#18181B]">Pending Transport Fees</h2>
              <p className="text-xs text-zinc-500 mt-0.5">Quickly review details or mark received</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActivePage('transport');
                setTransportTab('students');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] px-2.5 py-1 rounded-md hover:bg-yellow-100 whitespace-nowrap cursor-pointer"
            >
              View All <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto table-scroll">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#18181B] text-white text-left text-xs font-semibold">
                  <th className="px-5 py-2.5">Student</th>
                  <th className="px-4 py-2.5">Parent Phone</th>
                  <th className="px-4 py-2.5 text-right">Fee</th>
                  <th className="px-5 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 bg-white">
                {pendingStudents.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className={`px-5 py-10 text-center text-sm font-medium ${
                        activeStudents.length === 0 ? 'text-zinc-500' : 'text-[#16A34A] font-semibold'
                      }`}
                    >
                      {activeStudents.length === 0
                        ? 'No students found yet. Add students in Transport to track fees.'
                        : 'All active students have paid their transport fee.'}
                    </td>
                  </tr>
                ) : (
                  pendingStudents.slice(0, 6).map((st) => (
                    <tr key={st.id} className="hover:bg-[#FEFCE8] transition-colors">
                      <td className="px-5 py-3">
                        <button
                          type="button"
                          onClick={() => setDetailTarget({ type: 'student', id: st.id })}
                          className="font-semibold text-[#18181B] hover:underline cursor-pointer text-left"
                        >
                          {st.name}
                        </button>
                        <div className="text-xs text-zinc-500">
                          {st.fatherName} · {st.stopName}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#18181B] whitespace-nowrap">
                        {formatPhoneIN(st.phone)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#DC2626] whitespace-nowrap">
                        {formatINR(st.monthlyFee)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDetailTarget({ type: 'student', id: st.id })}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] hover:bg-yellow-100 px-2 py-1 rounded-md cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleStudentFeeStatus(st.id)}
                            className="text-xs font-medium text-[#18181B] px-2 py-1 rounded-md border border-zinc-300 bg-white hover:bg-zinc-100 cursor-pointer"
                          >
                            Mark Paid
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Fleet Capacity & Net Operating Summary */}
        <section className="lg:col-span-5 bg-white border border-zinc-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-zinc-200 flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-bold text-[#18181B]">Fleet Seat Capacity</h2>
              <p className="text-xs text-zinc-500 mt-0.5">Live assigned seats vs max vehicle capacity</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActivePage('transport');
                setTransportTab('pnl');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] px-2.5 py-1 rounded-md hover:bg-yellow-100 whitespace-nowrap cursor-pointer"
            >
              Fleet P&amp;L <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-zinc-100">
            {activeVehicles.length === 0 && (
              <div className="px-5 py-10 text-center text-sm text-zinc-500">
                No vehicles found yet. Add vehicles in Transport to monitor seat capacity.
              </div>
            )}
            {activeVehicles.map((v) => {
              const filled = activeStudents.filter((s) => s.vehicleId === v.id).length;
              const pct = v.capacity > 0 ? Math.min(100, Math.round((filled / v.capacity) * 100)) : 0;
              const overloaded = filled > v.capacity;
              const full = filled === v.capacity;
              const atLimit = overloaded || full;
              const route = routes.find((r) => r.id === v.routeId);
              const driver = staff.find((s) => s.id === v.driverId);

              return (
                <div key={v.id} className="px-5 py-3.5 hover:bg-[#FEFCE8]/60 transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setDetailTarget({ type: 'vehicle', id: v.id })}
                          className="hover:opacity-85 cursor-pointer"
                        >
                          <VehiclePlate number={v.vehicleNumber} size="sm" />
                        </button>
                        <span className="text-xs font-medium text-zinc-500">
                          {v.type} · {route?.code || 'No Route'}
                        </span>
                      </div>
                      <div className="text-xs text-zinc-500 truncate mt-1">
                        Driver: {driver ? driver.name : 'Unassigned'} ·{' '}
                        <button
                          type="button"
                          onClick={() => setDetailTarget({ type: 'vehicle', id: v.id })}
                          className="text-[#18181B] font-semibold underline decoration-[#FDEE00] decoration-2 underline-offset-2 hover:bg-[#FEFCE8] cursor-pointer"
                        >
                          View &amp; Assign Crew
                        </button>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-mono font-bold tabular-nums flex items-center justify-end gap-1 ${
                          atLimit ? 'text-[#DC2626]' : 'text-[#18181B]'
                        }`}
                      >
                        {atLimit && <AlertTriangle className="w-3.5 h-3.5" />}
                        {filled} / {v.capacity}
                      </div>
                      <div className={`text-[11px] font-medium ${atLimit ? 'text-[#DC2626]' : 'text-zinc-500'}`}>
                        {overloaded ? 'Overloaded' : full ? 'Full capacity' : `${v.capacity - filled} seats open`}
                      </div>
                    </div>
                  </div>
                  <div className="h-2 w-full bg-zinc-100 rounded-full overflow-hidden mt-2.5 border border-zinc-200/80">
                    <div
                      className={`h-full rounded-full transition-all ${
                        atLimit ? 'bg-[#DC2626]' : 'bg-[#FDEE00]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="px-5 py-3.5 bg-[#18181B] text-white flex items-center justify-between text-xs">
            <span className="text-zinc-300 font-medium">Net Transport Operating ({formatMonthLabel(selectedMonthKey)})</span>
            <span className={`font-mono font-bold tabular-nums text-sm ${netOperating >= 0 ? 'text-[#FDEE00]' : 'text-red-400'}`}>
              {formatINR(netOperating)}
            </span>
          </div>
        </section>
      </div>

      <DetailViewModal
        target={detailTarget}
        onClose={() => setDetailTarget(null)}
        onSelectTarget={(next) => setDetailTarget(next)}
        onEditVehicle={(id) => {
          setPendingEdit({ type: 'vehicle', id });
          setActivePage('transport');
          setTransportTab('vehicles');
        }}
        onEditRoute={(id) => {
          setPendingEdit({ type: 'route', id });
          setActivePage('transport');
          setTransportTab('routes');
        }}
        onEditStudent={(id) => {
          setPendingEdit({ type: 'student', id });
          setActivePage('transport');
          setTransportTab('students');
        }}
        onEditStaff={(id) => {
          setPendingEdit({ type: 'staff', id });
          setActivePage('staff');
          setStaffTab('directory');
        }}
        onPrintDriverSheet={(id) => setPrintVehicleId(id)}
        onPrintSalarySlip={(summary) => setSlipSummary(summary)}
      />

      <PrintDriverSheet vehicleId={printVehicleId} onClose={() => setPrintVehicleId(null)} />
      <PrintSalarySlip summary={slipSummary} onClose={() => setSlipSummary(null)} />
    </div>
  );
}
