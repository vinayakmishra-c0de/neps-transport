import React from 'react';
import { Printer } from 'lucide-react';
import { Modal } from './Modal';
import { useApp } from '../context/AppContext';
import { StaffMember, TeacherRoutine } from '../utils/types';
import { PERIODS, WEEK_DAYS, countWeeklyPeriods, getSlot } from '../utils/timetable';
import { formatDateDDMMYYYY, formatPhoneIN, getTodayIso } from '../utils/formatters';

interface PrintTeacherTimetableProps {
  teacher: StaffMember | null;
  routine: TeacherRoutine | undefined;
  onClose: () => void;
}

export function PrintTeacherTimetable({
  teacher,
  routine,
  onClose,
}: PrintTeacherTimetableProps) {
  const { school } = useApp();
  if (!teacher) return null;

  const weeklyCount = countWeeklyPeriods(routine);

  const markup = (
    <div className="print-sheet bg-white text-[#18181B] space-y-5">
      <div className="border-b-2 border-[#18181B] pb-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-[#18181B]">{school.name}</h1>
          <p className="text-xs text-zinc-600 mt-0.5 tabular-nums">
            {school.address} · {school.phone}
          </p>
        </div>
        <div className="text-right">
          <div className="font-display text-sm font-bold text-[#18181B]">Teacher Weekly Timetable</div>
          <div className="text-xs text-zinc-600 tabular-nums">
            Session {school.academicYear} · Printed {formatDateDDMMYYYY(getTodayIso())}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-[#18181B] rounded-md p-3 bg-white">
        <div>
          <div className="text-zinc-500 font-medium">Teacher Name</div>
          <div className="font-semibold text-[#18181B] mt-0.5">{teacher.name}</div>
          <div className="font-mono tabular-nums text-zinc-700">{formatPhoneIN(teacher.phone)}</div>
        </div>
        <div>
          <div className="text-zinc-500 font-medium">Class Teacher Of</div>
          <div className="font-semibold text-[#18181B] mt-0.5">
            {routine?.classTeacherOf ? `Class ${routine.classTeacherOf}` : 'Not Assigned'}
          </div>
          {routine?.roomNumber && <div className="text-zinc-700">{routine.roomNumber}</div>}
        </div>
        <div>
          <div className="text-zinc-500 font-medium">Subjects</div>
          <div className="font-semibold text-[#18181B] mt-0.5">{routine?.subjects || '—'}</div>
        </div>
        <div>
          <div className="text-zinc-500 font-medium">Weekly Load</div>
          <div className="font-mono tabular-nums font-semibold text-[#18181B] mt-0.5">
            {weeklyCount} Periods / Week
          </div>
          {routine?.qualification && <div className="text-zinc-700">{routine.qualification}</div>}
        </div>
      </div>

      <table className="w-full text-[11px] border-collapse border border-[#18181B]">
        <thead>
          <tr className="bg-zinc-100 text-[#18181B]">
            <th className="border border-[#18181B] px-2 py-2 text-left w-14 font-bold">Day</th>
            {PERIODS.map((p) => (
              <th key={p.num} className="border border-[#18181B] px-1.5 py-2 text-center">
                <div className="font-bold text-[#18181B]">P{p.num}</div>
                <div className="text-[9px] font-mono font-normal text-zinc-600">{p.time}</div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {WEEK_DAYS.map((day) => (
            <tr key={day} className="bg-white">
              <td className="border border-[#18181B] px-2 py-2.5 font-bold text-[#18181B] bg-zinc-50">
                {day}
              </td>
              {PERIODS.map((p) => {
                const slot = getSlot(routine, day, p.num);
                return (
                  <td key={p.num} className="border border-[#18181B] px-1.5 py-2 text-center align-middle">
                    {slot?.className ? (
                      <div>
                        <div className="font-bold text-[#18181B]">{slot.className}</div>
                        <div className="text-[10px] text-zinc-700">{slot.subject}</div>
                        {slot.room && <div className="text-[9px] font-mono text-zinc-500">{slot.room}</div>}
                      </div>
                    ) : (
                      <span className="text-zinc-400">Free</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="pt-8 flex items-end justify-between text-xs text-zinc-700">
        <div className="border-t border-[#18181B] w-44 pt-1 font-medium">Teacher Signature</div>
        <div className="border-t border-[#18181B] w-44 pt-1 text-right font-medium">Principal / Academic Head</div>
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open={!!teacher}
        onClose={onClose}
        title={`Printable Timetable · ${teacher.name}`}
        subtitle="A4 print-ready weekly period routine"
        icon={<Printer className="w-4 h-4" />}
        maxWidth="4xl"
      >
        <div className="flex justify-end mb-4">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#18181B]" />
            Print / Save PDF
          </button>
        </div>
        <div className="border border-zinc-300 rounded-lg p-5 bg-white overflow-x-auto">{markup}</div>
      </Modal>
      <div className="print-only">{markup}</div>
    </>
  );
}
