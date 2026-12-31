import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  CalendarClock,
  Download,
  Edit2,
  Eye,
  GraduationCap,
  Plus,
  Printer,
  RotateCcw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { PeriodSlot, StaffMember, TeachersTab, WeekDay } from '../utils/types';
import {
  PERIODS,
  WEEK_DAYS,
  countWeeklyPeriods,
  getSlot,
  getTodayWeekDay,
} from '../utils/timetable';
import { formatPhoneIN } from '../utils/formatters';
import {
  exportDailyPeriodScheduleExcel,
  exportTeacherTimetableExcel,
  exportTeachersDirectoryExcel,
} from '../utils/excel';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { PrintTeacherTimetable } from '../components/PrintTeacherTimetable';
import {
  PeriodSlotModal,
  TeacherFormModal,
  TeacherViewModal,
} from '../components/teachers/TeacherModals';

const TABS: Array<{ id: TeachersTab; label: string }> = [
  { id: 'directory', label: 'Teachers Directory' },
  { id: 'timetable', label: 'Weekly Timetable' },
  { id: 'finder', label: 'Period Finder (Daily)' },
  { id: 'archived', label: 'Archived' },
];

export function TeachersPage() {
  const {
    staff,
    teacherRoutines,
    teachersTab,
    setTeachersTab,
    pendingEdit,
    setPendingEdit,
    saveTeacherRoutine,
    setStaffStatus,
    showToast,
  } = useApp();

  const activeTeachers = useMemo(
    () => staff.filter((s) => s.role === 'Teacher' && s.status === 'Active'),
    [staff]
  );
  const archivedTeachers = useMemo(
    () => staff.filter((s) => s.role === 'Teacher' && s.status === 'Archived'),
    [staff]
  );

  const routineMap = useMemo(
    () => new Map(teacherRoutines.map((r) => [r.staffId, r])),
    [teacherRoutines]
  );

  const [formOpen, setFormOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<StaffMember | null>(null);
  const [viewingTeacherId, setViewingTeacherId] = useState<string | null>(null);
  const [printingTeacherId, setPrintingTeacherId] = useState<string | null>(null);

  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [finderDay, setFinderDay] = useState<WeekDay>(getTodayWeekDay());
  const [finderPeriod, setFinderPeriod] = useState<string>('all');
  const [classFilter, setClassFilter] = useState('');

  const [slotEditState, setSlotEditState] = useState<{
    teacher: StaffMember;
    day: WeekDay;
    periodNum: string;
  } | null>(null);

  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    action: () => void;
  } | null>(null);

  useEffect(() => {
    if (!pendingEdit) return;
    if (pendingEdit.type === 'teacher') {
      const target = staff.find((s) => s.id === pendingEdit.id);
      if (target) {
        setEditingTeacher(target);
        setFormOpen(true);
      }
      setPendingEdit(null);
    } else if (pendingEdit.type === 'teacherTimetable') {
      const target = staff.find((s) => s.id === pendingEdit.id && s.role === 'Teacher' && s.status === 'Active');
      if (target) {
        setSelectedTeacherId(target.id);
        setTeachersTab('timetable');
      }
      setPendingEdit(null);
    }
  }, [pendingEdit, staff, setPendingEdit, setTeachersTab]);

  const effectiveSelectedTeacher =
    activeTeachers.find((t) => t.id === selectedTeacherId) || activeTeachers[0] || null;

  const viewingTeacher = staff.find((s) => s.id === viewingTeacherId) || null;
  const printingTeacher = staff.find((s) => s.id === printingTeacherId) || null;

  const filteredDirectory = useMemo(() => {
    const q = classFilter.trim().toLowerCase();
    if (!q) return activeTeachers;
    return activeTeachers.filter((t) => {
      const rt = routineMap.get(t.id);
      return (
        t.name.toLowerCase().includes(q) ||
        (rt?.classTeacherOf || '').toLowerCase().includes(q) ||
        (rt?.subjects || '').toLowerCase().includes(q)
      );
    });
  }, [activeTeachers, routineMap, classFilter]);

  const handleSavePeriodSlot = async (
    teacher: StaffMember,
    day: WeekDay,
    periodNum: string,
    slot: PeriodSlot | null
  ) => {
    const existing = routineMap.get(teacher.id);
    const prevSchedule = existing?.schedule || {};
    const prevDayMap = { ...(prevSchedule[day] || {}) };
    if (slot) {
      prevDayMap[periodNum] = slot;
    } else {
      delete prevDayMap[periodNum];
    }

    await saveTeacherRoutine({
      staffId: teacher.id,
      classTeacherOf: existing?.classTeacherOf || '',
      subjects: existing?.subjects || '',
      qualification: existing?.qualification || '',
      roomNumber: existing?.roomNumber || '',
      schedule: {
        ...prevSchedule,
        [day]: prevDayMap,
      },
    });
  };

  const handleExportTeachers = () => {
    if (filteredDirectory.length === 0) {
      showToast('No teachers found to export.', 'info');
      return;
    }
    const ok = exportTeachersDirectoryExcel(filteredDirectory, teacherRoutines);
    showToast(
      ok
        ? `Exported ${filteredDirectory.length} teacher${filteredDirectory.length === 1 ? '' : 's'} to Excel.`
        : 'Failed to export teachers Excel file.',
      ok ? 'success' : 'error'
    );
  };

  const handleExportSelectedTimetable = () => {
    if (!effectiveSelectedTeacher) return;
    const ok = exportTeacherTimetableExcel(
      effectiveSelectedTeacher,
      routineMap.get(effectiveSelectedTeacher.id)
    );
    showToast(
      ok
        ? `Exported timetable for ${effectiveSelectedTeacher.name}.`
        : 'Failed to export teacher timetable.',
      ok ? 'success' : 'error'
    );
  };

  const handleExportDailySchedule = () => {
    if (activeTeachers.length === 0) {
      showToast('No active teachers to export schedule for.', 'info');
      return;
    }
    const ok = exportDailyPeriodScheduleExcel(activeTeachers, teacherRoutines, finderDay, finderPeriod);
    showToast(
      ok ? `Exported ${finderDay} schedule to Excel.` : 'Failed to export daily schedule.',
      ok ? 'success' : 'error'
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B]">
            Teachers &amp; Class Routines
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Teacher profiles, class teacher assignments, and period-by-period weekly timetable (linked to Staff Master)
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTeacher(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-1.5 h-9 px-4 text-xs font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] whitespace-nowrap cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Add Teacher
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 pb-3">
        <div className="inline-flex items-center gap-1 p-1 bg-zinc-200/70 rounded-lg overflow-x-auto max-w-full">
          {TABS.map((t) => {
            const active = teachersTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTeachersTab(t.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active ? 'bg-[#18181B] text-[#FDEE00]' : 'text-zinc-600 hover:text-[#18181B]'
                }`}
              >
                {t.label}
                {t.id === 'archived' && archivedTeachers.length > 0 && ` (${archivedTeachers.length})`}
              </button>
            );
          })}
        </div>

        {teachersTab === 'directory' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              placeholder="Filter by name, class, or subject..."
              className="h-9 px-3 text-xs bg-white border border-zinc-300 rounded-lg text-[#18181B] w-64 focus:outline-none focus:border-[#18181B] focus:ring-2 focus:ring-[#FDEE00]/60"
            />
            <button
              type="button"
              onClick={handleExportTeachers}
              className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#FDEE00]" />
              Export Teachers (.xlsx)
            </button>
          </div>
        )}
      </div>

      {/* TAB 1: TEACHERS DIRECTORY */}
      {teachersTab === 'directory' && (
        filteredDirectory.length === 0 ? (
          <EmptyState
            icon={<GraduationCap className="w-5 h-5" />}
            title="No teachers found"
            description={
              classFilter.trim()
                ? `No teachers match "${classFilter.trim()}".`
                : 'Add teachers here to assign class teacher duties and build their period-by-period weekly routine.'
            }
            actionLabel={classFilter.trim() ? 'Clear Filter' : 'Add Teacher'}
            onAction={() => {
              if (classFilter.trim()) {
                setClassFilter('');
              } else {
                setEditingTeacher(null);
                setFormOpen(true);
              }
            }}
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#18181B] text-white text-left text-xs font-semibold">
                    <th className="px-4 py-3">Teacher</th>
                    <th className="px-4 py-3">Class Teacher Of</th>
                    <th className="px-4 py-3">Subjects</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3 text-center">Periods / Wk</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 bg-white">
                  {filteredDirectory.map((t) => {
                    const rt = routineMap.get(t.id);
                    const totalPeriods = countWeeklyPeriods(rt);
                    return (
                      <tr key={t.id} className="hover:bg-[#FEFCE8] transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setViewingTeacherId(t.id)}
                            className="font-semibold text-[#18181B] hover:underline cursor-pointer text-left"
                          >
                            {t.name}
                          </button>
                          <div className="text-xs text-zinc-500 mt-0.5">
                            {rt?.qualification || 'Teacher'}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {rt?.classTeacherOf ? (
                            <div>
                              <div className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#FDEE00] text-[#18181B] border border-[#18181B] text-[11px] font-bold">
                                Class {rt.classTeacherOf}
                              </div>
                              {rt.roomNumber && (
                                <div className="text-[11px] text-zinc-500 mt-0.5">{rt.roomNumber}</div>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-zinc-400">Subject Teacher</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#18181B] whitespace-nowrap">
                          {rt?.subjects || '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#18181B] whitespace-nowrap">
                          {formatPhoneIN(t.phone)}
                        </td>
                        <td className="px-4 py-3 text-center font-mono text-xs tabular-nums font-bold text-[#18181B]">
                          {totalPeriods}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewingTeacherId(t.id)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-md hover:bg-yellow-100 cursor-pointer"
                              title="View profile & weekly routine"
                            >
                              <Eye className="w-3.5 h-3.5" /> View
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTeacherId(t.id);
                                setTeachersTab('timetable');
                              }}
                              className="p-1.5 text-zinc-600 hover:text-[#18181B] hover:bg-[#FEFCE8] rounded-md cursor-pointer"
                              title="Open full routine editor"
                            >
                              <CalendarClock className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrintingTeacherId(t.id)}
                              className="p-1.5 text-zinc-600 hover:text-[#18181B] hover:bg-[#FEFCE8] rounded-md cursor-pointer"
                              title="Print A4 timetable"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTeacher(t);
                                setFormOpen(true);
                              }}
                              className="p-1.5 text-zinc-600 hover:text-[#18181B] hover:bg-zinc-100 rounded-md cursor-pointer"
                              title="Edit teacher profile"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  title: 'Archive Teacher',
                                  description: `Archive ${t.name}? Their timetable and attendance history remain preserved in Staff & Teachers Archived tabs.`,
                                  action: () => setStaffStatus(t.id, 'Archived'),
                                })
                              }
                              className="p-1.5 text-zinc-500 hover:text-[#DC2626] hover:bg-red-50 rounded-md cursor-pointer"
                              title="Archive teacher"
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
        )
      )}

      {/* TAB 2: FULL WEEKLY TIMETABLE EDITOR */}
      {teachersTab === 'timetable' && (
        !effectiveSelectedTeacher ? (
          <EmptyState
            icon={<CalendarClock className="w-5 h-5" />}
            title="No active teachers"
            description="Add a teacher first to build their Monday–Saturday period routine."
            actionLabel="Add Teacher"
            onAction={() => {
              setEditingTeacher(null);
              setFormOpen(true);
            }}
          />
        ) : (
          <div className="space-y-4">
            <div className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={effectiveSelectedTeacher.id}
                  onChange={(e) => setSelectedTeacherId(e.target.value)}
                  aria-label="Select teacher"
                  className="h-9 px-3 text-sm font-semibold bg-white border border-zinc-300 rounded-lg text-[#18181B] focus:outline-none focus:border-[#18181B] focus:ring-2 focus:ring-[#FDEE00]/60"
                >
                  {activeTeachers.map((t) => {
                    const rt = routineMap.get(t.id);
                    return (
                      <option key={t.id} value={t.id}>
                        {t.name}
                        {rt?.classTeacherOf ? ` — Class Teacher ${rt.classTeacherOf}` : ''}
                      </option>
                    );
                  })}
                </select>
                <div className="text-xs text-zinc-600">
                  {routineMap.get(effectiveSelectedTeacher.id)?.subjects || 'No subjects listed'} ·{' '}
                  <span className="font-mono font-bold text-[#18181B]">
                    {countWeeklyPeriods(routineMap.get(effectiveSelectedTeacher.id))}
                  </span>{' '}
                  periods/week
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewingTeacherId(effectiveSelectedTeacher.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-lg hover:bg-yellow-100 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" /> View Details
                </button>
                <button
                  type="button"
                  onClick={handleExportSelectedTimetable}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-zinc-500" /> Export Timetable
                </button>
                <button
                  type="button"
                  onClick={() => setPrintingTeacherId(effectiveSelectedTeacher.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-[#FDEE00]" /> Print Timetable
                </button>
              </div>
            </div>

            <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-zinc-200 text-xs text-zinc-500 bg-[#F8F9FA]">
                Click any period box below to assign or change which class, subject, and room the teacher teaches.
              </div>
              <div className="overflow-x-auto table-scroll">
                <table className="w-full text-xs border-separate border-spacing-0">
                  <thead>
                    <tr className="bg-[#18181B] text-white">
                      <th className="sticky left-0 z-10 bg-[#18181B] border-b border-r border-[#27272A] px-3 py-3 text-left font-semibold text-white w-20 sticky-col-left">
                        Day
                      </th>
                      {PERIODS.map((p) => (
                        <th key={p.num} className="px-2 py-2.5 text-center border-b border-r border-[#27272A] last:border-r-0 min-w-[116px]">
                          <div className="font-semibold text-white">{p.label}</div>
                          <div className="text-[10px] font-mono font-normal text-[#FDEE00]">{p.time}</div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {WEEK_DAYS.map((day) => (
                      <tr key={day}>
                        <td className="sticky left-0 z-10 bg-[#F8F9FA] border-b border-r border-zinc-200 px-3 py-3 font-bold text-[#18181B] sticky-col-left">
                          {day}
                        </td>
                        {PERIODS.map((p) => {
                          const slot = getSlot(routineMap.get(effectiveSelectedTeacher.id), day, p.num);
                          return (
                            <td key={p.num} className="p-1.5 border-b border-r border-zinc-100 last:border-r-0 bg-white">
                              <button
                                type="button"
                                onClick={() =>
                                  setSlotEditState({
                                    teacher: effectiveSelectedTeacher,
                                    day,
                                    periodNum: p.num,
                                  })
                                }
                                className={`w-full min-h-[64px] px-2 py-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                                  slot?.className
                                    ? 'bg-[#FEFCE8] border-[#FDE047] hover:bg-yellow-100'
                                    : 'bg-white border-dashed border-zinc-200 hover:bg-zinc-50 text-zinc-400'
                                }`}
                              >
                                {slot?.className ? (
                                  <>
                                    <div className="text-xs font-bold text-[#18181B]">
                                      Class {slot.className}
                                    </div>
                                    <div className="text-[11px] text-zinc-700 mt-0.5 truncate">
                                      {slot.subject || '—'}
                                    </div>
                                    {slot.room && (
                                      <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                                        {slot.room}
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-[11px]">+ Free</span>
                                )}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )
      )}

      {/* TAB 3: DAILY PERIOD FINDER (All teachers side-by-side) */}
      {teachersTab === 'finder' && (
        <div className="space-y-4">
          <div className="bg-white border border-zinc-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {WEEK_DAYS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setFinderDay(d)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                    finderDay === d
                      ? 'bg-[#18181B] text-[#FDEE00] border-[#18181B]'
                      : 'bg-white text-zinc-700 border-zinc-300 hover:bg-[#FEFCE8]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={finderPeriod}
                onChange={(e) => setFinderPeriod(e.target.value)}
                aria-label="Filter by period"
                className="h-9 px-3 text-xs font-semibold bg-white border border-zinc-300 rounded-lg text-[#18181B] focus:outline-none focus:border-[#18181B] focus:ring-2 focus:ring-[#FDEE00]/60"
              >
                <option value="all">All Periods (1–8)</option>
                {PERIODS.map((p) => (
                  <option key={p.num} value={p.num}>
                    {p.label} ({p.time})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleExportDailySchedule}
                className="inline-flex items-center gap-1.5 h-9 px-3 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#FDEE00]" />
                Export {finderDay} Schedule
              </button>
            </div>
          </div>

          <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-xs border-separate border-spacing-0">
                <thead>
                  <tr className="bg-[#18181B] text-white">
                    <th className="sticky left-0 z-10 bg-[#18181B] border-b border-r border-[#27272A] px-4 py-3 text-left font-semibold text-white min-w-[190px] sticky-col-left">
                      Teacher
                    </th>
                    {PERIODS.filter((p) => finderPeriod === 'all' || p.num === finderPeriod).map((p) => (
                      <th key={p.num} className="px-2 py-2.5 text-center border-b border-r border-[#27272A] last:border-r-0 min-w-[116px]">
                        <div className="font-semibold text-white">{p.label}</div>
                        <div className="text-[10px] font-mono font-normal text-[#FDEE00]">{p.time}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {activeTeachers.map((t) => {
                    const rt = routineMap.get(t.id);
                    return (
                      <tr key={t.id} className="group bg-white hover:bg-[#FEFCE8]">
                        <td className="sticky left-0 z-10 bg-white group-hover:bg-[#FEFCE8] border-b border-r border-zinc-200 px-4 py-2.5 sticky-col-left transition-colors">
                          <button
                            type="button"
                            onClick={() => setViewingTeacherId(t.id)}
                            className="font-semibold text-[#18181B] hover:underline cursor-pointer text-left"
                          >
                            {t.name}
                          </button>
                          <div className="text-[11px] text-zinc-500">
                            {rt?.classTeacherOf ? `CT: ${rt.classTeacherOf}` : rt?.subjects || 'Teacher'}
                          </div>
                        </td>
                        {PERIODS.filter((p) => finderPeriod === 'all' || p.num === finderPeriod).map((p) => {
                          const slot = getSlot(rt, finderDay, p.num);
                          return (
                            <td key={p.num} className="p-1.5 border-b border-r border-zinc-100 last:border-r-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setSlotEditState({ teacher: t, day: finderDay, periodNum: p.num })
                                }
                                className={`w-full min-h-[54px] px-2 py-1 rounded-md border text-center cursor-pointer transition-colors ${
                                  slot?.className
                                    ? 'bg-[#FEFCE8] border-[#FDE047] hover:bg-yellow-100'
                                    : 'bg-green-50 border-green-200 hover:bg-green-100 text-[#16A34A]'
                                }`}
                              >
                                {slot?.className ? (
                                  <>
                                    <div className="font-bold text-[#18181B]">{slot.className}</div>
                                    <div className="text-[10px] text-zinc-700 truncate">{slot.subject}</div>
                                    {slot.room && (
                                      <div className="text-[9px] font-mono text-zinc-500">{slot.room}</div>
                                    )}
                                  </>
                                ) : (
                                  <span className="text-[11px] font-semibold">Free</span>
                                )}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ARCHIVED TEACHERS */}
      {teachersTab === 'archived' && (
        archivedTeachers.length === 0 ? (
          <EmptyState
            icon={<Archive className="w-5 h-5" />}
            title="No archived teachers"
            description="Archived teacher records stay here so past timetables and payroll remain preserved."
          />
        ) : (
          <div className="bg-white border border-zinc-200 rounded-xl p-4 divide-y divide-zinc-100">
            {archivedTeachers.map((t) => (
              <div key={t.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[#18181B]">{t.name}</div>
                  <div className="text-xs text-zinc-500 tabular-nums">
                    {routineMap.get(t.id)?.subjects || 'Teacher'} · {formatPhoneIN(t.phone)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStaffStatus(t.id, 'Active')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-md hover:bg-yellow-100 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Restore
                </button>
              </div>
            ))}
          </div>
        )
      )}

      {/* Modals & Printable Timetable */}
      <TeacherFormModal
        open={formOpen}
        editing={editingTeacher}
        editingRoutine={editingTeacher ? routineMap.get(editingTeacher.id) : undefined}
        onClose={() => setFormOpen(false)}
      />

      <TeacherViewModal
        teacher={viewingTeacher}
        routine={viewingTeacher ? routineMap.get(viewingTeacher.id) : undefined}
        onClose={() => setViewingTeacherId(null)}
        onEditTeacher={(t) => {
          setEditingTeacher(t);
          setFormOpen(true);
        }}
        onPrintTimetable={(t) => setPrintingTeacherId(t.id)}
        onEditPeriod={(teacher, day, periodNum) =>
          setSlotEditState({ teacher, day, periodNum })
        }
      />

      <PeriodSlotModal
        open={!!slotEditState}
        teacherName={slotEditState?.teacher.name || ''}
        day={slotEditState?.day || 'Mon'}
        periodNum={slotEditState?.periodNum || '1'}
        currentSlot={
          slotEditState
            ? getSlot(routineMap.get(slotEditState.teacher.id), slotEditState.day, slotEditState.periodNum)
            : null
        }
        onSave={(slot) => {
          if (slotEditState) {
            handleSavePeriodSlot(slotEditState.teacher, slotEditState.day, slotEditState.periodNum, slot);
          }
        }}
        onClear={() => {
          if (slotEditState) {
            handleSavePeriodSlot(slotEditState.teacher, slotEditState.day, slotEditState.periodNum, null);
          }
        }}
        onClose={() => setSlotEditState(null)}
      />

      <PrintTeacherTimetable
        teacher={printingTeacher}
        routine={printingTeacher ? routineMap.get(printingTeacher.id) : undefined}
        onClose={() => setPrintingTeacherId(null)}
      />

      <ConfirmDialog
        open={!!confirmState}
        onClose={() => setConfirmState(null)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        confirmLabel="Archive"
        onConfirm={() => confirmState?.action()}
      />
    </div>
  );
}
