import React, { useEffect, useState } from 'react';
import { Cloud, Database, Download, LogOut, RotateCcw, UploadCloud } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  exportRoutesExcel,
  exportStaffAttendanceExcel,
  exportStaffDirectoryExcel,
  exportStaffPayrollExcel,
  exportStaffPayrollOnlyExcel,
  exportStudentsExcel,
  exportTeachersDirectoryExcel,
  exportTransportFullExcel,
  exportVehiclesExcel,
} from '../utils/excel';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { VALIDATION_LIMITS, VALIDATION_PATTERNS } from '../utils/validation';

const inputClass =
  'w-full h-10 px-3 text-sm bg-white border border-zinc-300 rounded-lg text-[#18181B] focus:outline-none focus:border-[#18181B] focus:ring-2 focus:ring-[#FDEE00]/60 tabular-nums';
const labelClass = 'block text-xs font-semibold text-[#18181B] mb-1';

export function SettingsPage() {
  const {
    school,
    updateSchoolProfile,
    storageMode,
    user,
    cloudLoading,
    cloudHasData,
    signInWithGoogle,
    signOutUser,
    syncLocalDataToCloud,
    resetDemoData,
    vehicles,
    routes,
    students,
    staff,
    teacherRoutines,
    attendance,
    advances,
    selectedMonthKey,
    showToast,
  } = useApp();

  const [name, setName] = useState(school.name);
  const [address, setAddress] = useState(school.address);
  const [phone, setPhone] = useState(school.phone);
  const [academicYear, setAcademicYear] = useState(school.academicYear);
  const [confirmReset, setConfirmReset] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(school.name);
    setAddress(school.address);
    setPhone(school.phone);
    setAcademicYear(school.academicYear);
  }, [school]);

  const handleSaveSchool = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanYear = academicYear.trim();
    if (cleanName.length < VALIDATION_LIMITS.schoolName.min) {
      setFormError('School name must be at least 2 characters.');
      return;
    }
    if (!VALIDATION_PATTERNS.schoolPhone.test(cleanPhone)) {
      setFormError('Enter a valid office phone number (6–20 digits, +, -, or spaces).');
      return;
    }
    if (cleanYear.length < VALIDATION_LIMITS.academicYear.min) {
      setFormError('Academic year is required (e.g., 2026–2027).');
      return;
    }
    setFormError('');
    setSaving(true);
    await updateSchoolProfile({
      name: cleanName.slice(0, VALIDATION_LIMITS.schoolName.max),
      address: address.trim().slice(0, VALIDATION_LIMITS.schoolAddress.max),
      phone: cleanPhone.slice(0, 20),
      academicYear: cleanYear.slice(0, VALIDATION_LIMITS.academicYear.max),
    });
    setSaving(false);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-[#18181B]">Settings &amp; Storage</h1>
        <p className="text-sm text-zinc-500 mt-1">
          School details for printed driver sheets and salary slips, plus Firebase Firestore cloud sync
        </p>
      </div>

      {/* School Profile */}
      <section className="bg-white border border-zinc-200 rounded-xl p-6">
        <h2 className="font-display text-base font-bold text-[#18181B]">School Profile</h2>
        <p className="text-xs text-zinc-500 mt-0.5 mb-4">
          Displayed on printable driver route sheets and staff salary slips.
        </p>

        <form onSubmit={handleSaveSchool} className="space-y-4">
          {formError && (
            <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className={labelClass}>School Name *</label>
              <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
            </div>
            <div className="sm:col-span-2">
              <label className={labelClass}>Address</label>
              <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Office Phone *</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputClass} font-mono`} />
            </div>
            <div>
              <label className={labelClass}>Academic Year *</label>
              <input type="text" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} className={`${inputClass} font-mono`} />
            </div>
          </div>
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save School Profile'}
            </button>
          </div>
        </form>
      </section>

      {/* Firebase Firestore Cloud Sync */}
      <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#18181B] flex items-center gap-2">
              {storageMode === 'firebase' ? (
                <Cloud className="w-4 h-4 text-[#16A34A]" />
              ) : (
                <Database className="w-4 h-4 text-zinc-500" />
              )}
              Data Storage Mode: {storageMode === 'firebase' ? 'Firebase Firestore (Synced)' : 'Local Storage Demo Mode'}
            </h2>
            <p className="text-xs text-zinc-500 mt-1 max-w-xl">
              {storageMode === 'firebase'
                ? 'All changes are saved securely to your private Firebase Firestore school workspace.'
                : 'Currently running immediately out of the box with browser LocalStorage. Sign in with Google to sync and persist your records across devices in Firebase Firestore.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-100">
          {!user ? (
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={cloudLoading}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] disabled:opacity-50 cursor-pointer"
            >
              <Cloud className="w-4 h-4 text-[#FDEE00]" />
              Sign In with Google for Cloud Sync
            </button>
          ) : (
            <>
              <div className="text-xs text-zinc-600 mr-2">
                Signed in as <span className="font-semibold text-[#18181B]">{user.email}</span>
              </div>
              {!cloudHasData && (
                <button
                  type="button"
                  onClick={syncLocalDataToCloud}
                  disabled={cloudLoading}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] disabled:opacity-50 cursor-pointer"
                >
                  <UploadCloud className="w-4 h-4 text-[#18181B]" />
                  {cloudLoading ? 'Syncing...' : 'Upload Current Records to Firestore'}
                </button>
              )}
              <button
                type="button"
                onClick={signOutUser}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </>
          )}
        </div>
      </section>

      {/* Bulk Exports & Demo Reset */}
      <section className="bg-white border border-zinc-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-bold text-[#18181B]">Data Exports &amp; Sample Reset</h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Download individual datasets or full backup workbooks anytime for offline records or audits.
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const list = vehicles.filter((v) => v.status === 'Active');
                if (list.length === 0) return showToast('No active vehicles to export.', 'info');
                const ok = exportVehiclesExcel(list, routes, students, staff);
                showToast(ok ? `Exported ${list.length} vehicles.` : 'Export failed.', ok ? 'success' : 'error');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              Export Vehicles
            </button>
            <button
              type="button"
              onClick={() => {
                const list = routes.filter((r) => r.status === 'Active');
                if (list.length === 0) return showToast('No active routes to export.', 'info');
                const ok = exportRoutesExcel(list, vehicles);
                showToast(ok ? `Exported ${list.length} routes.` : 'Export failed.', ok ? 'success' : 'error');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              Export Routes
            </button>
            <button
              type="button"
              onClick={() => {
                const list = students.filter((s) => s.status === 'Active');
                if (list.length === 0) return showToast('No active students to export.', 'info');
                const ok = exportStudentsExcel(list, vehicles, routes, 'All_Students');
                showToast(ok ? `Exported ${list.length} students.` : 'Export failed.', ok ? 'success' : 'error');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              Export All Students
            </button>
            <button
              type="button"
              onClick={() => {
                const list = staff.filter((s) => s.status === 'Active' && s.role === 'Teacher');
                if (list.length === 0) return showToast('No active teachers to export.', 'info');
                const ok = exportTeachersDirectoryExcel(list, teacherRoutines);
                showToast(ok ? `Exported ${list.length} teachers.` : 'Export failed.', ok ? 'success' : 'error');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              Export Teachers
            </button>
            <button
              type="button"
              onClick={() => {
                const list = staff.filter((s) => s.status === 'Active');
                if (list.length === 0) return showToast('No active staff to export.', 'info');
                const ok = exportStaffDirectoryExcel(list, 'Staff_Directory');
                showToast(ok ? `Exported ${list.length} staff members.` : 'Export failed.', ok ? 'success' : 'error');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              Export Staff Directory
            </button>
            <button
              type="button"
              onClick={() => {
                const list = staff.filter((s) => s.status === 'Active');
                if (list.length === 0) return showToast('No active staff to export.', 'info');
                const ok = exportStaffAttendanceExcel(list, selectedMonthKey, attendance);
                showToast(ok ? 'Exported monthly attendance.' : 'Export failed.', ok ? 'success' : 'error');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              Export Attendance
            </button>
            <button
              type="button"
              onClick={() => {
                const list = staff.filter((s) => s.status === 'Active');
                if (list.length === 0) return showToast('No active staff to export.', 'info');
                const ok = exportStaffPayrollOnlyExcel(list, selectedMonthKey, attendance, advances);
                showToast(ok ? 'Exported monthly payroll.' : 'Export failed.', ok ? 'success' : 'error');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] hover:border-[#FDE047] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-zinc-500" />
              Export Payroll
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-100">
            <button
              type="button"
              onClick={() => {
                const ok = exportTransportFullExcel(vehicles, routes, students, staff);
                showToast(ok ? 'Exported full transport backup.' : 'Export failed.', ok ? 'success' : 'error');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#FDEE00]" />
              Full Transport Backup (.xlsx)
            </button>
            <button
              type="button"
              onClick={() => {
                const ok = exportStaffPayrollExcel(staff, selectedMonthKey, attendance, advances);
                showToast(ok ? 'Exported full staff & payroll backup.' : 'Export failed.', ok ? 'success' : 'error');
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#18181B] rounded-lg hover:bg-[#27272A] cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#FDEE00]" />
              Full Staff &amp; Payroll Backup (.xlsx)
            </button>
            {storageMode === 'local' && (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#DC2626] bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reset Sample Data
              </button>
            )}
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Reset Sample Data"
        description="Restore the default 3 vehicles, 15 students, and 10 staff members (including 4 teachers with routines) in local mode? Unsynced local edits will be replaced."
        confirmLabel="Reset Data"
        onConfirm={resetDemoData}
      />
    </div>
  );
}
