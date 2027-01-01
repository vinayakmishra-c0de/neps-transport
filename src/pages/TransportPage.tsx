import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Bus,
  Copy,
  Download,
  Edit2,
  Eye,
  MapPin,
  Phone,
  Plus,
  Printer,
  RotateCcw,
  Trash2,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Student, TransportRoute, TransportTab, Vehicle } from '../utils/types';
import {
  copyTextToClipboard,
  daysUntilDate,
  formatDateDDMMYYYY,
  formatINR,
  formatMonthLabel,
  formatPhoneIN,
  getVehicleDocuments,
} from '../utils/formatters';
import {
  downloadStudentTemplate,
  downloadVehicleTemplate,
  exportRoutesExcel,
  exportStudentsExcel,
  exportVehicleExpensesExcel,
  exportVehiclePnLExcel,
  exportVehiclesExcel,
  parseStudentsExcel,
  parseVehiclesExcel,
} from '../utils/excel';
import { ExcelToolbar } from '../components/ExcelToolbar';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PrintDriverSheet } from '../components/PrintDriverSheet';
import { DetailTarget, DetailViewModal } from '../components/DetailViewModal';
import { VehiclePlate } from '../components/VehiclePlate';
import {
  ExpenseModal,
  RouteModal,
  StudentModal,
  VehicleModal,
} from '../components/transport/TransportModals';

const TABS: Array<{ id: TransportTab; label: string }> = [
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'routes', label: 'Routes & Stops' },
  { id: 'students', label: 'Students' },
  { id: 'pnl', label: 'Vehicle P&L' },
  { id: 'archived', label: 'Archived' },
];

export function TransportPage() {
  const {
    vehicles,
    routes,
    students,
    staff,
    expenses,
    transportTab,
    setTransportTab,
    selectedMonthKey,
    setSelectedMonthKey,
    pendingEdit,
    setPendingEdit,
    setVehicleStatus,
    deleteVehicle,
    setRouteStatus,
    setStudentStatus,
    toggleStudentFeeStatus,
    bulkAddVehicles,
    bulkAddStudents,
    deleteExpense,
    user,
    showToast,
  } = useApp();

  const [vehicleModalOpen, setVehicleModalOpen] = useState(false);
  const [editingVehicle, setEditingVehicle] = useState<Vehicle | null>(null);
  const [routeModalOpen, setRouteModalOpen] = useState(false);
  const [editingRoute, setEditingRoute] = useState<TransportRoute | null>(null);
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseDefaultVehicle, setExpenseDefaultVehicle] = useState<string | undefined>(undefined);
  const [printVehicleId, setPrintVehicleId] = useState<string | null>(null);
  const [detailTarget, setDetailTarget] = useState<DetailTarget>(null);

  const [studentVehicleFilter, setStudentVehicleFilter] = useState<string>('all');
  const [studentFeeFilter, setStudentFeeFilter] = useState<'all' | 'Paid' | 'Pending'>('all');

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: () => void;
  } | null>(null);

  const activeVehicles = vehicles.filter((v) => v.status === 'Active');
  const activeRoutes = routes.filter((r) => r.status === 'Active');
  const activeStudents = students.filter((s) => s.status === 'Active');
  const archivedVehicles = vehicles.filter((v) => v.status === 'Archived');
  const archivedRoutes = routes.filter((r) => r.status === 'Archived');
  const archivedStudents = students.filter((s) => s.status === 'Archived');

  const routeMap = useMemo(() => new Map(routes.map((r) => [r.id, r])), [routes]);
  const staffMap = useMemo(() => new Map(staff.map((s) => [s.id, s])), [staff]);
  const vehicleMap = useMemo(() => new Map(vehicles.map((v) => [v.id, v])), [vehicles]);

  const filteredStudents = useMemo(() => {
    return activeStudents.filter((s) => {
      if (studentVehicleFilter !== 'all' && s.vehicleId !== studentVehicleFilter) return false;
      if (studentFeeFilter !== 'all' && s.feeStatus !== studentFeeFilter) return false;
      return true;
    });
  }, [activeStudents, studentVehicleFilter, studentFeeFilter]);

  useEffect(() => {
    if (
      studentVehicleFilter !== 'all' &&
      !activeVehicles.some((v) => v.id === studentVehicleFilter)
    ) {
      setStudentVehicleFilter('all');
    }
  }, [activeVehicles, studentVehicleFilter]);

  useEffect(() => {
    if (!pendingEdit) return;
    if (pendingEdit.type === 'vehicle') {
      const v = vehicles.find((x) => x.id === pendingEdit.id);
      if (v) {
        setEditingVehicle(v);
        setVehicleModalOpen(true);
      }
      setPendingEdit(null);
    } else if (pendingEdit.type === 'route') {
      const r = routes.find((x) => x.id === pendingEdit.id);
      if (r) {
        setEditingRoute(r);
        setRouteModalOpen(true);
      }
      setPendingEdit(null);
    } else if (pendingEdit.type === 'student') {
      const st = students.find((x) => x.id === pendingEdit.id);
      if (st) {
        setEditingStudent(st);
        setStudentModalOpen(true);
      }
      setPendingEdit(null);
    }
  }, [pendingEdit, vehicles, routes, students, setPendingEdit]);

  const copyEmergencyContacts = async (vehicleId: string) => {
    const v = vehicleMap.get(vehicleId);
    const list = activeStudents.filter((s) => s.vehicleId === vehicleId);
    if (list.length === 0) {
      showToast('No students assigned to this vehicle.', 'info');
      return;
    }
    const text = list.map((s) => `${s.name} (${s.fatherName}): +91${s.phone}`).join('\n');
    const ok = await copyTextToClipboard(text);
    if (ok) {
      showToast(`Copied ${list.length} parent contact${list.length === 1 ? '' : 's'} for ${v?.vehicleNumber || 'vehicle'}.`);
    } else {
      showToast('Clipboard access blocked. Please select and copy manually.', 'error');
    }
  };

  const handleVehicleImport = async (file: File) => {
    if (!user) {
      showToast('Please sign in first to import vehicles.', 'error');
      return;
    }
    try {
      const parsed = await parseVehiclesExcel(file, user.uid);
      if (parsed.length === 0) {
        showToast('No valid vehicle rows found. Check template columns.', 'error');
        return;
      }
      await bulkAddVehicles(parsed);
    } catch {
      showToast('Failed to parse vehicle Excel file.', 'error');
    }
  };

  const handleStudentImport = async (file: File) => {
    if (!user) {
      showToast('Please sign in first to import students.', 'error');
      return;
    }
    try {
      const parsed = await parseStudentsExcel(file, user.uid, activeVehicles);
      if (parsed.length === 0) {
        showToast('No valid student rows found. Check template columns.', 'error');
        return;
      }
      await bulkAddStudents(parsed);
    } catch {
      showToast('Failed to parse student Excel file.', 'error');
    }
  };

  const monthExpenses = useMemo(
    () => expenses.filter((e) => e.monthKey === selectedMonthKey),
    [expenses, selectedMonthKey]
  );

  const studentExportMeta = useMemo(() => {
    const selectedVeh = studentVehicleFilter === 'all' ? null : vehicleMap.get(studentVehicleFilter);
    if (selectedVeh && studentFeeFilter !== 'all') {
      return {
        buttonLabel: `Export ${studentFeeFilter} (${selectedVeh.vehicleNumber})`,
        fileLabel: `${selectedVeh.vehicleNumber}_${studentFeeFilter}_Students`,
      };
    }
    if (selectedVeh) {
      return {
        buttonLabel: 'Export Vehicle Students',
        fileLabel: `${selectedVeh.vehicleNumber}_Students`,
      };
    }
    if (studentFeeFilter !== 'all') {
      return {
        buttonLabel: `Export ${studentFeeFilter} Students`,
        fileLabel: `${studentFeeFilter}_Students`,
      };
    }
    return {
      buttonLabel: 'Export All Students',
      fileLabel: 'All_Students',
    };
  }, [studentVehicleFilter, studentFeeFilter, vehicleMap]);

  const handleExportVehicles = () => {
    if (activeVehicles.length === 0) {
      showToast('No active vehicles to export.', 'info');
      return;
    }
    const ok = exportVehiclesExcel(activeVehicles, routes, students, staff);
    showToast(
      ok ? `Exported ${activeVehicles.length} vehicle${activeVehicles.length === 1 ? '' : 's'} to Excel.` : 'Failed to export vehicles Excel file.',
      ok ? 'success' : 'error'
    );
  };

  const handleExportRoutes = () => {
    if (activeRoutes.length === 0) {
      showToast('No active routes to export.', 'info');
      return;
    }
    const ok = exportRoutesExcel(activeRoutes, activeVehicles);
    showToast(
      ok ? `Exported ${activeRoutes.length} route${activeRoutes.length === 1 ? '' : 's'} to Excel.` : 'Failed to export routes Excel file.',
      ok ? 'success' : 'error'
    );
  };

  const handleExportStudents = () => {
    if (filteredStudents.length === 0) {
      showToast('No students found to export for the current filter.', 'info');
      return;
    }
    const ok = exportStudentsExcel(filteredStudents, vehicles, routes, studentExportMeta.fileLabel);
    showToast(
      ok
        ? `Exported ${filteredStudents.length} student${filteredStudents.length === 1 ? '' : 's'} to Excel.`
        : 'Failed to export students Excel file.',
      ok ? 'success' : 'error'
    );
  };

  const handleExportSingleVehicleStudents = (vehicleId: string) => {
    const v = vehicleMap.get(vehicleId);
    const list = activeStudents.filter((s) => s.vehicleId === vehicleId);
    if (list.length === 0) {
      showToast(`No active students assigned to ${v?.vehicleNumber || 'this vehicle'}.`, 'info');
      return;
    }
    const ok = exportStudentsExcel(list, vehicles, routes, `${v?.vehicleNumber || 'Vehicle'}_Students`);
    showToast(
      ok
        ? `Exported ${list.length} student${list.length === 1 ? '' : 's'} for ${v?.vehicleNumber || 'vehicle'}.`
        : 'Failed to export vehicle students Excel file.',
      ok ? 'success' : 'error'
    );
  };

  const handleExportPnL = () => {
    if (activeVehicles.length === 0) {
      showToast('No active vehicles to export P&L for.', 'info');
      return;
    }
    const ok = exportVehiclePnLExcel(activeVehicles, activeStudents, expenses, selectedMonthKey);
    showToast(
      ok ? `Exported Vehicle P&L for ${formatMonthLabel(selectedMonthKey)}.` : 'Failed to export Vehicle P&L Excel file.',
      ok ? 'success' : 'error'
    );
  };

  const handleExportExpenses = () => {
    if (monthExpenses.length === 0) {
      showToast(`No expenses logged for ${formatMonthLabel(selectedMonthKey)}.`, 'info');
      return;
    }
    const ok = exportVehicleExpensesExcel(expenses, vehicles, selectedMonthKey);
    showToast(
      ok ? `Exported ${monthExpenses.length} expense record${monthExpenses.length === 1 ? '' : 's'}.` : 'Failed to export expenses Excel file.',
      ok ? 'success' : 'error'
    );
  };

  const renderDocPill = (label: string, iso: string) => {
    const shortLabel = label.length > 14 ? `${label.slice(0, 12)}…` : label;
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
      return (
        <span
          className="inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap bg-zinc-100 text-zinc-600 border-zinc-200"
          title={label}
        >
          {shortLabel}
        </span>
      );
    }
    const diff = daysUntilDate(iso);
    const tone =
      diff < 0
        ? 'bg-red-50 text-[#DC2626] border-red-200'
        : diff <= 30
          ? 'bg-[#FEFCE8] text-[#D97706] border-[#FDE047]'
          : 'bg-green-50 text-[#16A34A] border-green-200';
    return (
      <span
        className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-semibold whitespace-nowrap ${tone}`}
        title={`${label}: ${formatDateDDMMYYYY(iso)}`}
      >
        {shortLabel}
        {diff < 0 ? '!' : diff <= 30 ? ` ${diff}d` : ''}
      </span>
    );
  };

  const confirmDeleteVehicle = (v: Vehicle) => {
    const mappedCount = activeStudents.filter((s) => s.vehicleId === v.id).length;
    setConfirmState({
      title: 'Remove Vehicle Permanently',
      description:
        mappedCount > 0
          ? `Permanently remove ${v.vehicleNumber} (e.g., if sold)? ${mappedCount} assigned student${mappedCount === 1 ? '' : 's'} will be marked Unassigned. Past expense records remain preserved.`
          : `Permanently remove ${v.vehicleNumber} (e.g., if sold)? Past expense records remain preserved.`,
      confirmLabel: 'Remove Permanently',
      action: () => deleteVehicle(v.id),
    });
  };

  return (
    <div className="space-y-5">
      {/* Header & Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">Transport Management</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Fleet cards, decoupled routes &amp; stops, student fee mapping, and monthly vehicle P&amp;L
          </p>
        </div>

        <div className="flex items-center gap-2 no-print">
          <input
            type="month"
            value={selectedMonthKey}
            onChange={(e) => {
              if (e.target.value) setSelectedMonthKey(e.target.value);
            }}
            aria-label="Select month"
            className="h-9 px-3 text-xs font-medium bg-white border border-zinc-300 rounded-lg text-[#18181B] focus:outline-none focus:border-[#18181B] focus:ring-2 focus:ring-[#FDEE00]/70"
          />
          {transportTab === 'vehicles' && (
            <button
              type="button"
              onClick={() => {
                setEditingVehicle(null);
                setVehicleModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Vehicle
            </button>
          )}
          {transportTab === 'routes' && (
            <button
              type="button"
              onClick={() => {
                setEditingRoute(null);
                setRouteModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Route
            </button>
          )}
          {transportTab === 'students' && (
            <button
              type="button"
              onClick={() => {
                setEditingStudent(null);
                setStudentModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Student
            </button>
          )}
          {transportTab === 'pnl' && (
            <button
              type="button"
              onClick={() => {
                setExpenseDefaultVehicle(undefined);
                setExpenseModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Log Expense
            </button>
          )}
        </div>
      </div>

      {/* Segmented Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3 no-print">
        <div className="inline-flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg overflow-x-auto max-w-full">
          {TABS.map((t) => {
            const active = transportTab === t.id;
            const archivedCount = archivedVehicles.length + archivedRoutes.length + archivedStudents.length;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTransportTab(t.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-[#18181B] text-[#FDEE00]' : 'text-zinc-600 hover:text-[#18181B]'
                }`}
              >
                {t.label}
                {t.id === 'archived' && archivedCount > 0 && ` (${archivedCount})`}
              </button>
            );
          })}
        </div>

        {transportTab === 'vehicles' && (
          <ExcelToolbar
            onDownloadSample={downloadVehicleTemplate}
            onImportFile={handleVehicleImport}
            onExport={handleExportVehicles}
            exportLabel="Export Vehicles"
          />
        )}
        {transportTab === 'routes' && (
          <button
            type="button"
            onClick={handleExportRoutes}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-[#FDEE00]" />
            Export Routes (.xlsx)
          </button>
        )}
        {transportTab === 'students' && (
          <ExcelToolbar
            onDownloadSample={downloadStudentTemplate}
            onImportFile={handleStudentImport}
            onExport={handleExportStudents}
            exportLabel={studentExportMeta.buttonLabel}
          />
        )}
      </div>

      {/* TAB 1: FLEET CARDS (3 per row on desktop) */}
      {transportTab === 'vehicles' && (
        activeVehicles.length === 0 ? (
          <EmptyState
            icon={<Bus className="w-5 h-5" />}
            title="No active vehicles"
            description="Add your first bus, van, or auto to start mapping routes, staff, and students."
            actionLabel="Add Vehicle"
            onAction={() => {
              setEditingVehicle(null);
              setVehicleModalOpen(true);
            }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {activeVehicles.map((v) => {
              const route = routeMap.get(v.routeId);
              const driver = staffMap.get(v.driverId);
              const copilot = staffMap.get(v.copilotId);
              const filled = activeStudents.filter((s) => s.vehicleId === v.id).length;
              const pct = v.capacity > 0 ? Math.min(100, Math.round((filled / v.capacity) * 100)) : 0;
              const atOrOverCapacity = v.capacity > 0 && filled >= v.capacity;
              const overloaded = filled > v.capacity;

              return (
                <article
                  key={v.id}
                  onClick={() => setDetailTarget({ type: 'vehicle', id: v.id })}
                  className="bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col hover:border-[#FDE047] hover:bg-[#FEFCE8]/40 transition-colors cursor-pointer"
                >
                  {/* Thin School Bus Yellow top strip */}
                  <div className="h-1.5 bg-[#FDEE00] w-full shrink-0" />

                  <div className="p-5 flex-1 flex flex-col gap-4">
                    {/* Plate & Type */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1.5 min-w-0">
                        <VehiclePlate number={v.vehicleNumber} size="md" />
                        <div className="text-xs text-zinc-500 truncate">
                          {v.type} · {route ? `${route.code} — ${route.name}` : 'No route assigned'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDetailTarget({ type: 'vehicle', id: v.id });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#18181B] bg-[#FDEE00] hover:bg-[#E5D700] rounded-md cursor-pointer shrink-0"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                    </div>

                    {/* Crew + Driver quick-call icon */}
                    <div className="flex items-center justify-between gap-2 py-2.5 px-3 rounded-lg bg-[#F8F9FA] border border-zinc-200/80">
                      <div className="min-w-0 text-xs">
                        <div className="font-semibold text-[#18181B] truncate">
                          Driver: {driver ? driver.name : 'Unassigned'}
                        </div>
                        <div className="text-zinc-500 truncate mt-0.5">
                          Co-pilot: {copilot ? copilot.name : '—'}
                        </div>
                      </div>
                      {driver?.phone && (
                        <a
                          href={`tel:+91${driver.phone}`}
                          onClick={(e) => e.stopPropagation()}
                          title={`Call ${driver.name} (${formatPhoneIN(driver.phone)})`}
                          className="w-8 h-8 rounded-full bg-[#18181B] text-[#FDEE00] hover:bg-[#27272A] flex items-center justify-center shrink-0 transition-colors"
                          aria-label={`Call driver ${driver.name}`}
                        >
                          <Phone className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>

                    {/* Seat Capacity Progress Bar (#FDEE00 -> #DC2626 at 100%) */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-zinc-500">Seat Capacity</span>
                        <span
                          className={`font-mono font-bold tabular-nums inline-flex items-center gap-1 ${
                            atOrOverCapacity ? 'text-[#DC2626]' : 'text-[#18181B]'
                          }`}
                        >
                          {atOrOverCapacity && <AlertTriangle className="w-3.5 h-3.5" />}
                          {filled} / {v.capacity}
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-zinc-200 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            atOrOverCapacity ? 'bg-[#DC2626]' : 'bg-[#FDEE00]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="text-[11px] text-zinc-500">
                        {overloaded
                          ? 'Overloaded — reassign students'
                          : atOrOverCapacity
                            ? 'At 100% capacity'
                            : `${v.capacity - filled} seat${v.capacity - filled === 1 ? '' : 's'} available`}
                      </div>
                    </div>

                    {/* Compact Document Status Pills (Optional custom documents) */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {(() => {
                        const docs = getVehicleDocuments(v);
                        if (docs.length === 0) {
                          return (
                            <span className="text-[11px] text-zinc-400">
                              No documents added
                            </span>
                          );
                        }
                        const visible = docs.slice(0, 4);
                        const extra = docs.length - visible.length;
                        return (
                          <>
                            {visible.map((d) => (
                              <React.Fragment key={d.id || d.name}>
                                {renderDocPill(d.name, d.expiryDate)}
                              </React.Fragment>
                            ))}
                            {extra > 0 && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded border border-zinc-200 bg-zinc-50 text-[10px] font-semibold text-zinc-600">
                                +{extra} more
                              </span>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Quick Actions Footer */}
                  <div
                    className="px-4 py-2.5 bg-[#F8F9FA] border-t border-zinc-200 flex items-center justify-between gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setPrintVehicleId(v.id)}
                        title="Printable Driver Sheet (A4)"
                        className="p-1.5 text-zinc-600 hover:text-[#18181B] hover:bg-[#FEFCE8] rounded-md cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => copyEmergencyContacts(v.id)}
                        title="Copy all parent emergency contacts"
                        className="p-1.5 text-zinc-600 hover:text-[#18181B] hover:bg-[#FEFCE8] rounded-md cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportSingleVehicleStudents(v.id)}
                        title="Export vehicle student list to Excel"
                        className="p-1.5 text-zinc-600 hover:text-[#18181B] hover:bg-[#FEFCE8] rounded-md cursor-pointer"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingVehicle(v);
                          setVehicleModalOpen(true);
                        }}
                        title="Edit vehicle"
                        className="p-1.5 text-zinc-600 hover:text-[#18181B] hover:bg-zinc-200/70 rounded-md cursor-pointer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Archive Vehicle',
                            description: `Move ${v.vehicleNumber} to Archived? Historical expenses and records remain safely preserved.`,
                            confirmLabel: 'Archive',
                            action: () => setVehicleStatus(v.id, 'Archived'),
                          })
                        }
                        title="Archive vehicle"
                        className="p-1.5 text-zinc-500 hover:text-[#D97706] hover:bg-[#FEFCE8] rounded-md cursor-pointer"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => confirmDeleteVehicle(v)}
                        title="Remove vehicle permanently (sold/retired)"
                        className="p-1.5 text-zinc-500 hover:text-[#DC2626] hover:bg-red-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )
      )}

      {/* TAB 2: ROUTES & STOPS */}
      {transportTab === 'routes' && (
        activeRoutes.length === 0 ? (
          <EmptyState
            icon={<MapPin className="w-5 h-5" />}
            title="No routes created"
            description="Create routes and stops independently of drivers so reassigning staff never affects student pickup data."
            actionLabel="Create Route"
            onAction={() => {
              setEditingRoute(null);
              setRouteModalOpen(true);
            }}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {activeRoutes.map((route) => {
              const linkedVehicles = activeVehicles.filter((v) => v.routeId === route.id);
              return (
                <div key={route.id} className="bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col">
                  <div className="h-1 bg-[#FDEE00]" />
                  <div className="px-5 py-4 border-b border-zinc-200 flex items-start justify-between gap-3">
                    <div>
                      <button
                        type="button"
                        onClick={() => setDetailTarget({ type: 'route', id: route.id })}
                        className="font-display text-sm font-bold text-[#18181B] hover:underline cursor-pointer text-left flex items-center gap-2 flex-wrap"
                      >
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#18181B] text-[#FDEE00]">
                          {route.code}
                        </span>
                        <span>{route.name}</span>
                      </button>
                      <div className="text-xs text-zinc-500 mt-1">
                        {route.area || 'Standard route'} · {route.stops.length} stops ·{' '}
                        {linkedVehicles.length > 0
                          ? `Vehicles: ${linkedVehicles.map((v) => v.vehicleNumber).join(', ')}`
                          : 'No vehicle linked'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setDetailTarget({ type: 'route', id: route.id })}
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] hover:bg-yellow-100 rounded-md cursor-pointer"
                        title="View route details"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRoute(route);
                          setRouteModalOpen(true);
                        }}
                        className="p-1.5 text-zinc-600 hover:text-[#18181B] hover:bg-zinc-100 rounded-md cursor-pointer"
                        title="Edit route & stops"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmState({
                            title: 'Archive Route',
                            description: `Archive route ${route.code} — ${route.name}? You can restore it anytime from the Archived tab.`,
                            confirmLabel: 'Archive',
                            action: () => setRouteStatus(route.id, 'Archived'),
                          })
                        }
                        className="p-1.5 text-zinc-500 hover:text-[#DC2626] hover:bg-red-50 rounded-md cursor-pointer"
                        title="Archive route"
                      >
                        <Archive className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="bg-[#18181B] text-white text-left font-semibold">
                          <th className="px-5 py-2.5">Stop Name</th>
                          <th className="px-3 py-2.5">Pickup</th>
                          <th className="px-3 py-2.5">Drop</th>
                          <th className="px-5 py-2.5 text-right">Fee</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100 bg-white">
                        {route.stops.map((st) => (
                          <tr key={st.id} className="hover:bg-[#FEFCE8] transition-colors">
                            <td className="px-5 py-2.5 font-medium text-[#18181B]">{st.name}</td>
                            <td className="px-3 py-2.5 font-mono tabular-nums text-zinc-600">{st.pickupTime}</td>
                            <td className="px-3 py-2.5 font-mono tabular-nums text-zinc-600">{st.dropTime}</td>
                            <td className="px-5 py-2.5 text-right font-mono tabular-nums font-semibold text-[#18181B]">
                              {formatINR(st.monthlyFee)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* TAB 3: STUDENTS */}
      {transportTab === 'students' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={studentVehicleFilter}
                onChange={(e) => setStudentVehicleFilter(e.target.value)}
                aria-label="Filter by vehicle"
                className="h-9 px-3 text-xs font-semibold bg-white border border-zinc-300 rounded-lg text-[#18181B] focus:outline-none focus:border-[#18181B] focus:ring-2 focus:ring-[#FDEE00]/60"
              >
                <option value="all">All Vehicles ({activeStudents.length})</option>
                {activeVehicles.map((v) => {
                  const count = activeStudents.filter((s) => s.vehicleId === v.id).length;
                  return (
                    <option key={v.id} value={v.id}>
                      {v.vehicleNumber} ({count}/{v.capacity})
                    </option>
                  );
                })}
              </select>

              <div className="inline-flex items-center p-0.5 bg-zinc-200/70 rounded-lg">
                {(['all', 'Pending', 'Paid'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStudentFeeFilter(status)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                      studentFeeFilter === status ? 'bg-[#18181B] text-[#FDEE00]' : 'text-zinc-600 hover:text-[#18181B]'
                    }`}
                  >
                    {status === 'all' ? 'All Fees' : status}
                  </button>
                ))}
              </div>
            </div>

            {studentVehicleFilter !== 'all' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyEmergencyContacts(studentVehicleFilter)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy Emergency Contacts
                </button>
                <button
                  type="button"
                  onClick={() => setPrintVehicleId(studentVehicleFilter)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#FDEE00]" />
                  Print Driver Sheet
                </button>
              </div>
            )}
          </div>

          {filteredStudents.length === 0 ? (
            <EmptyState
              icon={<Users className="w-5 h-5" />}
              title="No matching students"
              description={
                studentVehicleFilter !== 'all' || studentFeeFilter !== 'all'
                  ? 'No students match the selected vehicle or fee filter.'
                  : 'Add a student to transport mapping to get started.'
              }
              actionLabel={
                studentVehicleFilter !== 'all' || studentFeeFilter !== 'all'
                  ? 'Clear Filters'
                  : 'Add Student'
              }
              onAction={() => {
                if (studentVehicleFilter !== 'all' || studentFeeFilter !== 'all') {
                  setStudentVehicleFilter('all');
                  setStudentFeeFilter('all');
                } else {
                  setEditingStudent(null);
                  setStudentModalOpen(true);
                }
              }}
            />
          ) : (
            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto table-scroll">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#18181B] text-white text-left text-xs font-semibold">
                      <th className="px-4 py-3">Student &amp; Parent</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Vehicle</th>
                      <th className="px-4 py-3">Stop &amp; Timing</th>
                      <th className="px-4 py-3 text-right">Monthly Fee</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 bg-white">
                    {filteredStudents.map((st) => {
                      const veh = vehicleMap.get(st.vehicleId);
                      return (
                        <tr key={st.id} className="hover:bg-[#FEFCE8] transition-colors">
                          <td className="px-4 py-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setDetailTarget({ type: 'student', id: st.id })}
                              className="font-semibold text-[#18181B] hover:underline cursor-pointer text-left"
                            >
                              {st.name}
                              {st.className && (
                                <span className="text-xs font-normal text-zinc-500 ml-1.5">
                                  ({st.className})
                                </span>
                              )}
                            </button>
                            <div className="text-xs text-zinc-500">Father: {st.fatherName}</div>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#18181B] whitespace-nowrap">
                            {formatPhoneIN(st.phone)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {veh ? (
                              <button
                                type="button"
                                onClick={() => setDetailTarget({ type: 'vehicle', id: veh.id })}
                                className="hover:opacity-85 cursor-pointer"
                              >
                                <VehiclePlate number={veh.vehicleNumber} size="sm" />
                              </button>
                            ) : (
                              <span className="text-xs text-zinc-400">Unassigned</span>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <div className="text-xs font-medium text-[#18181B]">{st.stopName}</div>
                            <div className="text-[11px] font-mono tabular-nums text-zinc-500">{st.timing}</div>
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-[#18181B] whitespace-nowrap">
                            {formatINR(st.monthlyFee)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => toggleStudentFeeStatus(st.id)}
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold cursor-pointer ${
                                st.feeStatus === 'Paid'
                                  ? 'bg-green-50 text-[#16A34A] border border-green-200 hover:bg-green-100'
                                  : 'bg-red-50 text-[#DC2626] border border-red-200 hover:bg-red-100'
                              }`}
                              title="Click to toggle Paid / Pending"
                            >
                              {st.feeStatus}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDetailTarget({ type: 'student', id: st.id })}
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-md hover:bg-yellow-100 cursor-pointer"
                                title="View student details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStudent(st);
                                  setStudentModalOpen(true);
                                }}
                                className="p-1.5 text-zinc-600 hover:text-[#18181B] hover:bg-zinc-100 rounded-md cursor-pointer"
                                title="Edit student"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmState({
                                    title: 'Archive Student',
                                    description: `Archive ${st.name}? Fee history stays preserved and can be restored anytime.`,
                                    confirmLabel: 'Archive',
                                    action: () => setStudentStatus(st.id, 'Archived'),
                                  })
                                }
                                className="p-1.5 text-zinc-500 hover:text-[#DC2626] hover:bg-red-50 rounded-md cursor-pointer"
                                title="Archive student"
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

      {/* TAB 4: VEHICLE P&L */}
      {transportTab === 'pnl' && (
        <div className="space-y-5">
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-[#18181B]">
                  Vehicle-Wise Profit &amp; Loss ({formatMonthLabel(selectedMonthKey)})
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Total Paid Fees Collected − Total Vehicle Expenses = Net Profit / Loss
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportPnL}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#FDEE00]" />
                Export P&amp;L (.xlsx)
              </button>
            </div>
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#18181B] text-white text-left text-xs font-semibold">
                    <th className="px-5 py-3">Vehicle</th>
                    <th className="px-4 py-3 text-right">Collected Fees</th>
                    <th className="px-4 py-3 text-right">Pending Fees</th>
                    <th className="px-4 py-3 text-right">Total Expenses</th>
                    <th className="px-4 py-3 text-right">Net P&amp;L</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {activeVehicles.map((v) => {
                    const vStudents = activeStudents.filter((s) => s.vehicleId === v.id);
                    const collected = vStudents
                      .filter((s) => s.feeStatus === 'Paid')
                      .reduce((sum, s) => sum + s.monthlyFee, 0);
                    const pending = vStudents
                      .filter((s) => s.feeStatus === 'Pending')
                      .reduce((sum, s) => sum + s.monthlyFee, 0);
                    const vExpenses = expenses
                      .filter((e) => e.vehicleId === v.id && e.monthKey === selectedMonthKey)
                      .reduce((sum, e) => sum + e.amount, 0);
                    const net = collected - vExpenses;

                    return (
                      <tr key={v.id} className="hover:bg-[#FEFCE8] transition-colors">
                        <td className="px-5 py-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setDetailTarget({ type: 'vehicle', id: v.id })}
                            className="hover:opacity-85 cursor-pointer block"
                          >
                            <VehiclePlate number={v.vehicleNumber} size="sm" />
                          </button>
                          <div className="text-xs text-zinc-500 mt-1">{v.type} · {vStudents.length} students</div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#16A34A] font-semibold whitespace-nowrap">
                          {formatINR(collected)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#DC2626] whitespace-nowrap">
                          {formatINR(pending)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-[#18181B] whitespace-nowrap">
                          {formatINR(vExpenses)}
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono tabular-nums font-bold whitespace-nowrap ${
                            net >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                          }`}
                        >
                          {net >= 0 ? '+' : ''}
                          {formatINR(net)}
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setDetailTarget({ type: 'vehicle', id: v.id })}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-md hover:bg-yellow-100 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> View
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setExpenseDefaultVehicle(v.id);
                                setExpenseModalOpen(true);
                              }}
                              className="text-xs font-semibold text-[#18181B] hover:underline cursor-pointer"
                            >
                              + Expense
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

          {/* Expense Ledger */}
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#18181B]">
                Expense Ledger · {formatMonthLabel(selectedMonthKey)}
              </h3>
              <button
                type="button"
                onClick={handleExportExpenses}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#FDEE00]" />
                Export Expenses (.xlsx)
              </button>
            </div>
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#18181B] text-white text-left text-xs font-semibold">
                    <th className="px-5 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Vehicle</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Note</th>
                    <th className="px-4 py-2.5 text-right">Amount</th>
                    <th className="px-5 py-2.5 text-right">Delete</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {expenses.filter((e) => e.monthKey === selectedMonthKey).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-8 text-center text-sm text-zinc-500">
                        No expenses logged for {formatMonthLabel(selectedMonthKey)}.
                      </td>
                    </tr>
                  ) : (
                    expenses
                      .filter((e) => e.monthKey === selectedMonthKey)
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .map((exp) => (
                        <tr key={exp.id} className="hover:bg-[#FEFCE8] transition-colors">
                          <td className="px-5 py-2.5 font-mono text-xs tabular-nums text-[#18181B] whitespace-nowrap">
                            {formatDateDDMMYYYY(exp.date)}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            {vehicleMap.get(exp.vehicleId) ? (
                              <VehiclePlate number={vehicleMap.get(exp.vehicleId)!.vehicleNumber} size="sm" />
                            ) : (
                              <span className="text-xs text-zinc-400">Unknown</span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-xs font-semibold text-[#18181B] whitespace-nowrap">
                            {exp.category}
                          </td>
                          <td className="px-4 py-2.5 text-xs text-zinc-600">{exp.note || '—'}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold text-[#18181B] whitespace-nowrap">
                            {formatINR(exp.amount)}
                          </td>
                          <td className="px-5 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => deleteExpense(exp.id)}
                              className="p-1 text-zinc-400 hover:text-[#DC2626] cursor-pointer"
                              aria-label="Delete expense"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: ARCHIVED */}
      {transportTab === 'archived' && (
        archivedVehicles.length === 0 && archivedRoutes.length === 0 && archivedStudents.length === 0 ? (
          <EmptyState
            icon={<Archive className="w-5 h-5" />}
            title="Nothing archived"
            description="Archived vehicles, routes, and students appear here so historical fee and expense records stay intact."
          />
        ) : (
          <div className="space-y-4">
            {archivedVehicles.length > 0 && (
              <div className="bg-white border border-zinc-200 rounded-xl p-4">
                <h3 className="font-display text-xs font-bold uppercase tracking-wide text-zinc-600 mb-3">Archived Vehicles ({archivedVehicles.length})</h3>
                <div className="divide-y divide-zinc-100">
                  {archivedVehicles.map((v) => (
                    <div key={v.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 text-sm">
                        <VehiclePlate number={v.vehicleNumber} size="sm" />
                        <span className="text-xs text-zinc-500">{v.type} · Cap {v.capacity}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setVehicleStatus(v.id, 'Active')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-md hover:bg-yellow-100 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => confirmDeleteVehicle(v)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#DC2626] bg-red-50 border border-red-200 rounded-md hover:bg-red-100 cursor-pointer"
                          title="Remove sold or retired vehicle permanently"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {archivedRoutes.length > 0 && (
              <div className="bg-white border border-zinc-200 rounded-xl p-4">
                <h3 className="font-display text-xs font-bold uppercase tracking-wide text-zinc-600 mb-3">Archived Routes ({archivedRoutes.length})</h3>
                <div className="divide-y divide-zinc-100">
                  {archivedRoutes.map((r) => (
                    <div key={r.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="text-sm flex items-center gap-2">
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#18181B] text-[#FDEE00]">{r.code}</span>
                        <span className="text-[#18181B] font-medium">{r.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setRouteStatus(r.id, 'Active')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-md hover:bg-yellow-100 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restore
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {archivedStudents.length > 0 && (
              <div className="bg-white border border-zinc-200 rounded-xl p-4">
                <h3 className="font-display text-xs font-bold uppercase tracking-wide text-zinc-600 mb-3">Archived Students ({archivedStudents.length})</h3>
                <div className="divide-y divide-zinc-100">
                  {archivedStudents.map((st) => (
                    <div key={st.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="text-sm">
                        <span className="font-semibold text-[#18181B]">{st.name}</span>
                        <span className="text-xs text-zinc-500 ml-2 tabular-nums">
                          Father: {st.fatherName} · {formatPhoneIN(st.phone)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setStudentStatus(st.id, 'Active')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-md hover:bg-yellow-100 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Restore
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )
      )}

      {/* Modals */}
      <VehicleModal open={vehicleModalOpen} editing={editingVehicle} onClose={() => setVehicleModalOpen(false)} />
      <RouteModal open={routeModalOpen} editing={editingRoute} onClose={() => setRouteModalOpen(false)} />
      <StudentModal open={studentModalOpen} editing={editingStudent} onClose={() => setStudentModalOpen(false)} />
      <ExpenseModal open={expenseModalOpen} defaultVehicleId={expenseDefaultVehicle} onClose={() => setExpenseModalOpen(false)} />
      <PrintDriverSheet vehicleId={printVehicleId} onClose={() => setPrintVehicleId(null)} />

      <DetailViewModal
        target={detailTarget}
        onClose={() => setDetailTarget(null)}
        onSelectTarget={(next) => setDetailTarget(next)}
        onEditVehicle={(id) => {
          const v = vehicleMap.get(id) || null;
          setEditingVehicle(v);
          setVehicleModalOpen(true);
        }}
        onDeleteVehicle={(id) => {
          const v = vehicleMap.get(id);
          if (v) confirmDeleteVehicle(v);
        }}
        onEditRoute={(id) => {
          const r = routeMap.get(id) || null;
          setEditingRoute(r);
          setRouteModalOpen(true);
        }}
        onEditStudent={(id) => {
          const st = students.find((x) => x.id === id) || null;
          setEditingStudent(st);
          setStudentModalOpen(true);
        }}
        onPrintDriverSheet={(id) => setPrintVehicleId(id)}
        onLogExpense={(id) => {
          setExpenseDefaultVehicle(id);
          setExpenseModalOpen(true);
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
