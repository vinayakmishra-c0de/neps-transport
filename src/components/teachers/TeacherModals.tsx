import React, { useEffect, useState } from 'react';
import { CalendarClock, Edit2, GraduationCap, Phone, Printer, Trash2 } from 'lucide-react';
import { Modal } from '../Modal';
import { Drawer } from '../Drawer';
import { useApp } from '../../context/AppContext';
import { PeriodSlot, StaffMember, TeacherRoutine, WeekDay } from '../../utils/types';
import { PERIODS, WEEK_DAYS, countWeeklyPeriods, getSlot } from '../../utils/timetable';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatMonthLabel,
  formatPhoneIN,
  getTodayIso,
} from '../../utils/formatters';
import { calculateStaffPayroll } from '../../utils/payroll';
import {
  clampStr,
  isValidIndianMobile,
  isValidIsoDate,
  normalizeIndianPhone,
  VALIDATION_LIMITS,
} from '../../utils/validation';

const inputClass =
  'w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg text-[#18181B] placeholder:text-zinc-400 focus:outline-none focus:border-[#18181B] focus:ring-2 focus:ring-[#FDEE00]/70 transition-colors';
const labelClass = 'block text-xs font-semibold text-[#18181B] mb-1';

// --- Period Slot Editor Modal ---
export function PeriodSlotModal({
  open,
  teacherName,
  day,
  periodNum,
  currentSlot,
  onSave,
  onClear,
  onClose,
}: {
  open: boolean;
  teacherName: string;
  day: WeekDay;
  periodNum: string;
  currentSlot: PeriodSlot | null;
  onSave: (slot: PeriodSlot) => void;
  onClear: () => void;
  onClose: () => void;
}) {
  const periodMeta = PERIODS.find((p) => p.num === periodNum);
  const [className, setClassName] = useState('');
  const [subject, setSubject] = useState('');
  const [room, setRoom] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setClassName(currentSlot?.className || '');
    setSubject(currentSlot?.subject || '');
    setRoom(currentSlot?.room || '');
  }, [open, currentSlot]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanClass = clampStr(className, 20);
    const cleanSub = clampStr(subject, 40);
    const cleanRoom = clampStr(room, 20);
    if (!cleanClass) {
      setError('Enter the class/section (e.g., 8-A) or click "Mark Free".');
      return;
    }
    onSave({ className: cleanClass, subject: cleanSub, room: cleanRoom });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${teacherName} · ${day} Period ${periodNum}`}
      subtitle={periodMeta?.time || ''}
      icon={<CalendarClock className="w-4 h-4" />}
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        <div>
          <label className={labelClass}>Class / Section *</label>
          <input
            type="text"
            value={className}
            onChange={(e) => setClassName(e.target.value)}
            placeholder="e.g., 8-A"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Subject</label>
          <input
            type="text"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g., Mathematics"
            className={inputClass}
          />
        </div>
        <div>
          <label className={labelClass}>Room / Lab</label>
          <input
            type="text"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="e.g., Room 204 / Lab 1"
            className={inputClass}
          />
        </div>

        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
          {currentSlot ? (
            <button
              type="button"
              onClick={() => {
                onClear();
                onClose();
              }}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Mark Free
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-3.5 py-2 text-xs font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] cursor-pointer"
            >
              Save Period
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

// --- Add / Edit Teacher Profile + Class Teacher Modal ---
export function TeacherFormModal({
  open,
  editing,
  editingRoutine,
  onClose,
}: {
  open: boolean;
  editing: StaffMember | null;
  editingRoutine: TeacherRoutine | undefined;
  onClose: () => void;
}) {
  const { saveTeacherWithRoutine } = useApp();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');
  const [joiningDate, setJoiningDate] = useState(getTodayIso());
  const [kycId, setKycId] = useState('');
  const [monthlySalary, setMonthlySalary] = useState('28000');
  const [allowedPaidLeaves, setAllowedPaidLeaves] = useState('2');
  const [bankUpi, setBankUpi] = useState('');

  const [classTeacherOf, setClassTeacherOf] = useState('');
  const [subjects, setSubjects] = useState('');
  const [qualification, setQualification] = useState('');
  const [roomNumber, setRoomNumber] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    if (editing) {
      setName(editing.name);
      setPhone(editing.phone);
      setEmergencyContact(editing.emergencyContact);
      setAddress(editing.address);
      setJoiningDate(editing.joiningDate);
      setKycId(editing.kycId);
      setMonthlySalary(String(editing.monthlySalary));
      setAllowedPaidLeaves(String(editing.allowedPaidLeaves));
      setBankUpi(editing.bankUpi);
      setClassTeacherOf(editingRoutine?.classTeacherOf || '');
      setSubjects(editingRoutine?.subjects || '');
      setQualification(editingRoutine?.qualification || '');
      setRoomNumber(editingRoutine?.roomNumber || '');
    } else {
      setName('');
      setPhone('');
      setEmergencyContact('');
      setAddress('');
      setJoiningDate(getTodayIso());
      setKycId('');
      setMonthlySalary('28000');
      setAllowedPaidLeaves('2');
      setBankUpi('');
      setClassTeacherOf('');
      setSubjects('');
      setQualification('');
      setRoomNumber('');
    }
  }, [open, editing, editingRoutine]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const cleanName = clampStr(name, VALIDATION_LIMITS.personName.max);
    if (cleanName.length < 2) {
      setError('Teacher name is required.');
      return;
    }
    if (!isValidIndianMobile(phone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!isValidIsoDate(joiningDate)) {
      setError('Joining date is required.');
      return;
    }
    const salary = Number(monthlySalary);
    if (!Number.isFinite(salary) || salary < 0 || salary > 500000) {
      setError('Enter a valid monthly salary.');
      return;
    }

    if (emergencyContact.trim() && !isValidIndianMobile(emergencyContact)) {
      setError('Emergency contact must be a valid 10-digit Indian mobile number.');
      return;
    }

    setSaving(true);
    const ok = await saveTeacherWithRoutine(
      {
        name: cleanName,
        phone: normalizeIndianPhone(phone),
        emergencyContact: emergencyContact.trim() ? normalizeIndianPhone(emergencyContact) : '',
        address: clampStr(address, VALIDATION_LIMITS.address.max),
        joiningDate,
        kycId: clampStr(kycId || 'PENDING', VALIDATION_LIMITS.kycId.max),
        licenseExpiry: '',
        monthlySalary: Math.round(salary),
        allowedPaidLeaves: Math.min(31, Math.max(0, Math.round(Number(allowedPaidLeaves) || 0))),
        bankUpi: clampStr(bankUpi, VALIDATION_LIMITS.bankUpi.max),
        status: editing?.status || 'Active',
      },
      {
        classTeacherOf: clampStr(classTeacherOf, VALIDATION_LIMITS.classTeacherOf.max),
        subjects: clampStr(subjects, VALIDATION_LIMITS.subjects.max),
        qualification: clampStr(qualification, VALIDATION_LIMITS.qualification.max),
        roomNumber: clampStr(roomNumber, VALIDATION_LIMITS.roomNumber.max),
        schedule: editingRoutine?.schedule || {},
      },
      editing?.id
    );
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={editing ? `Edit Teacher · ${editing.name}` : 'Add New Teacher'}
      subtitle="Synced automatically with Staff Master Directory for attendance and monthly payroll"
      icon={<GraduationCap className="w-5 h-5" />}
      width="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Teacher Name *</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Priya Sharma" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Subjects Taught</label>
            <input type="text" value={subjects} onChange={(e) => setSubjects(e.target.value)} placeholder="Mathematics, Physics" className={inputClass} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Class Teacher Of</label>
            <input type="text" value={classTeacherOf} onChange={(e) => setClassTeacherOf(e.target.value)} placeholder="e.g., 8-A (leave blank if none)" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Homeroom / Cabin</label>
            <input type="text" value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} placeholder="Room 204" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Qualification</label>
            <input type="text" value={qualification} onChange={(e) => setQualification(e.target.value)} placeholder="M.Sc., B.Ed." className={inputClass} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className={labelClass}>Mobile (+91) *</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9811776655" className={`${inputClass} font-mono`} />
          </div>
          <div>
            <label className={labelClass}>Emergency Contact</label>
            <input type="tel" value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} placeholder="9811776600" className={`${inputClass} font-mono`} />
          </div>
          <div>
            <label className={labelClass}>Joining Date *</label>
            <input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} className={inputClass} />
          </div>
        </div>

        <div>
          <label className={labelClass}>Address</label>
          <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Full address" className={inputClass} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className={labelClass}>KYC / Aadhaar ID</label>
            <input type="text" value={kycId} onChange={(e) => setKycId(e.target.value)} placeholder="AADHAAR XXXX-5543" className={`${inputClass} font-mono`} />
          </div>
          <div>
            <label className={labelClass}>Monthly Salary (₹) *</label>
            <input type="number" min={0} value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} className={`${inputClass} font-mono tabular-nums`} />
          </div>
          <div>
            <label className={labelClass}>Paid Leaves / mo</label>
            <input type="number" min={0} max={31} value={allowedPaidLeaves} onChange={(e) => setAllowedPaidLeaves(e.target.value)} className={`${inputClass} font-mono tabular-nums`} />
          </div>
          <div>
            <label className={labelClass}>Bank / UPI</label>
            <input type="text" value={bankUpi} onChange={(e) => setBankUpi(e.target.value)} placeholder="name@okhdfcbank" className={`${inputClass} font-mono`} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-zinc-200">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Teacher'}
          </button>
        </div>
      </form>
    </Drawer>
  );
}

// --- Rich Teacher View Modal (with clickable Period-by-Period Routine editor!) ---
export function TeacherViewModal({
  teacher,
  routine,
  onClose,
  onEditTeacher,
  onPrintTimetable,
  onEditPeriod,
}: {
  teacher: StaffMember | null;
  routine: TeacherRoutine | undefined;
  onClose: () => void;
  onEditTeacher: (t: StaffMember) => void;
  onPrintTimetable: (t: StaffMember) => void;
  onEditPeriod: (t: StaffMember, day: WeekDay, periodNum: string) => void;
}) {
  const { attendance, advances, selectedMonthKey } = useApp();
  if (!teacher) return null;

  const attRecord = attendance.find(
    (a) => a.staffId === teacher.id && a.monthKey === selectedMonthKey
  );
  const payroll = calculateStaffPayroll(teacher, selectedMonthKey, attRecord, advances);
  const weeklyPeriods = countWeeklyPeriods(routine);

  return (
    <Modal
      open={!!teacher}
      onClose={onClose}
      title={`Teacher Profile & Routine · ${teacher.name}`}
      subtitle={`${routine?.classTeacherOf ? `Class Teacher: ${routine.classTeacherOf} · ` : ''}${routine?.subjects || 'Subject Teacher'} · ${weeklyPeriods} periods/week`}
      icon={<GraduationCap className="w-4 h-4" />}
      maxWidth="4xl"
    >
      <div className="space-y-5">
        {/* Profile Summary Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs border border-slate-200 rounded-xl p-4 bg-slate-50/60">
          <div>
            <div className="text-slate-500">Contact</div>
            <div className="font-mono font-semibold text-slate-900 mt-0.5 flex items-center gap-1">
              <Phone className="w-3 h-3 text-slate-400" />
              {formatPhoneIN(teacher.phone)}
            </div>
            <div className="text-slate-500 mt-1">Joined {formatDateDDMMYYYY(teacher.joiningDate)}</div>
          </div>
          <div>
            <div className="text-slate-500">Class Teacher Of</div>
            <div className="font-semibold text-blue-700 text-sm mt-0.5">
              {routine?.classTeacherOf ? `Class ${routine.classTeacherOf}` : 'Not Assigned'}
            </div>
            {routine?.roomNumber && <div className="text-slate-500">{routine.roomNumber}</div>}
          </div>
          <div>
            <div className="text-slate-500">Qualification &amp; Subjects</div>
            <div className="font-medium text-slate-900 mt-0.5">{routine?.subjects || '—'}</div>
            <div className="text-slate-500 mt-0.5">{routine?.qualification || '—'}</div>
          </div>
          <div>
            <div className="text-slate-500">Salary &amp; Attendance ({formatMonthLabel(selectedMonthKey)})</div>
            <div className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
              {formatINR(teacher.monthlySalary)} / mo
            </div>
            <div className="font-mono tabular-nums text-[11px] mt-0.5">
              <span className="text-green-700 font-semibold">{payroll.presentDays}P</span> ·{' '}
              <span className="text-red-700 font-semibold">{payroll.absentDays}A</span> ·{' '}
              <span className="text-amber-700 font-semibold">{payroll.halfDays}HD</span>
            </div>
          </div>
        </div>

        {/* Full Mon-Sat Period-by-Period Routine */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <h3 className="text-xs font-semibold text-slate-900">
              Weekly Routine (Mon–Sat · Periods 1–8)
            </h3>
            <span className="text-[11px] text-slate-500">
              Click any period cell to edit class, subject, or room
            </span>
          </div>
          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto table-scroll">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-[#18181B] text-white">
                    <th className="px-3 py-2.5 text-left font-semibold border-r border-[#27272A] w-16">
                      Day
                    </th>
                    {PERIODS.map((p) => (
                      <th key={p.num} className="px-2 py-2.5 text-center border-r border-[#27272A] last:border-r-0 min-w-[92px]">
                        <div className="font-semibold text-white">P{p.num}</div>
                        <div className="text-[10px] font-mono font-normal text-zinc-300">{p.time}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {WEEK_DAYS.map((day) => (
                    <tr key={day}>
                      <td className="px-3 py-2 font-semibold text-slate-800 bg-slate-50/70 border-r border-slate-200">
                        {day}
                      </td>
                      {PERIODS.map((p) => {
                        const slot = getSlot(routine, day, p.num);
                        return (
                          <td key={p.num} className="p-1 border-r border-slate-100 last:border-r-0">
                            <button
                              type="button"
                              onClick={() => onEditPeriod(teacher, day, p.num)}
                              className={`w-full min-h-[48px] px-1.5 py-1 rounded-md border text-center transition-colors cursor-pointer ${
                                slot?.className
                                  ? 'bg-[#FEFCE8] border-[#FDE047] hover:bg-yellow-100'
                                  : 'bg-white border-dashed border-zinc-200 hover:bg-zinc-50 text-zinc-400'
                              }`}
                            >
                              {slot?.className ? (
                                <>
                                  <div className="font-semibold text-slate-900">{slot.className}</div>
                                  <div className="text-[10px] text-slate-700 truncate">{slot.subject}</div>
                                  {slot.room && (
                                    <div className="text-[9px] font-mono text-slate-500">{slot.room}</div>
                                  )}
                                </>
                              ) : (
                                <span className="text-[10px]">Free</span>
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

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              onClose();
              onPrintTimetable(teacher);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" /> Print Timetable
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onEditTeacher(teacher);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] cursor-pointer"
          >
            <Edit2 className="w-3.5 h-3.5" /> Edit Teacher Profile
          </button>
        </div>
      </div>
    </Modal>
  );
}
