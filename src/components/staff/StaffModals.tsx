import React, { useEffect, useMemo, useState } from 'react';
import { IndianRupee, Plus, UserPlus } from 'lucide-react';
import { Drawer } from '../Drawer';
import { useApp } from '../../context/AppContext';
import { DEFAULT_STAFF_ROLES, StaffMember, StaffRole } from '../../utils/types';
import { getTodayIso } from '../../utils/formatters';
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

const CUSTOM_ROLE_VALUE = '__custom__';

export function StaffModal({
  open,
  editing,
  onClose,
}: {
  open: boolean;
  editing: StaffMember | null;
  onClose: () => void;
}) {
  const { staff, saveStaff } = useApp();

  const availableRoles = useMemo(() => {
    const set = new Set<string>(DEFAULT_STAFF_ROLES);
    for (const s of staff) {
      if (s.role && s.role.trim()) set.add(s.role.trim());
    }
    return Array.from(set);
  }, [staff]);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [address, setAddress] = useState('');
  const [role, setRole] = useState<StaffRole>('Driver');
  const [customRoleMode, setCustomRoleMode] = useState(false);
  const [customRole, setCustomRole] = useState('');
  const [joiningDate, setJoiningDate] = useState(getTodayIso());
  const [kycId, setKycId] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('');
  const [monthlySalary, setMonthlySalary] = useState('16000');
  const [allowedPaidLeaves, setAllowedPaidLeaves] = useState('2');
  const [bankUpi, setBankUpi] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const effectiveRole = (customRoleMode ? customRole : role).trim();
  const showLicenseExpiry = effectiveRole === 'Driver' || effectiveRole === 'Co-pilot';

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    setCustomRoleMode(false);
    setCustomRole('');
    if (editing) {
      setName(editing.name);
      setPhone(editing.phone);
      setEmergencyContact(editing.emergencyContact);
      setAddress(editing.address);
      setRole(editing.role);
      setJoiningDate(editing.joiningDate);
      setKycId(editing.kycId);
      setLicenseExpiry(editing.licenseExpiry);
      setMonthlySalary(String(editing.monthlySalary));
      setAllowedPaidLeaves(String(editing.allowedPaidLeaves));
      setBankUpi(editing.bankUpi);
    } else {
      setName('');
      setPhone('');
      setEmergencyContact('');
      setAddress('');
      setRole('Driver');
      setJoiningDate(getTodayIso());
      setKycId('');
      setLicenseExpiry('');
      setMonthlySalary('16000');
      setAllowedPaidLeaves('2');
      setBankUpi('');
    }
  }, [open, editing]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const cleanName = clampStr(name, VALIDATION_LIMITS.personName.max);
    if (cleanName.length < 2) {
      setError('Staff name is required.');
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
      setError('Enter a valid monthly salary (₹0 – ₹5,00,000).');
      return;
    }
    if (emergencyContact.trim() && !isValidIndianMobile(emergencyContact)) {
      setError('Emergency contact must be a valid 10-digit Indian mobile number.');
      return;
    }
    const leaves = Math.min(31, Math.max(0, Math.round(Number(allowedPaidLeaves) || 0)));

    const resolvedRole = clampStr(
      customRoleMode ? customRole : role,
      VALIDATION_LIMITS.staffRole.max
    );
    if (resolvedRole.length < VALIDATION_LIMITS.staffRole.min) {
      setError('Enter a valid staff role (at least 2 characters).');
      return;
    }

    setSaving(true);
    const ok = await saveStaff(
      {
        name: cleanName,
        phone: normalizeIndianPhone(phone),
        emergencyContact: emergencyContact.trim() ? normalizeIndianPhone(emergencyContact) : '',
        address: clampStr(address, VALIDATION_LIMITS.address.max),
        role: resolvedRole,
        joiningDate,
        kycId: clampStr(kycId || 'PENDING', VALIDATION_LIMITS.kycId.max),
        licenseExpiry: resolvedRole === 'Driver' || resolvedRole === 'Co-pilot' ? licenseExpiry : '',
        monthlySalary: Math.round(salary),
        allowedPaidLeaves: leaves,
        bankUpi: clampStr(bankUpi, VALIDATION_LIMITS.bankUpi.max),
        status: editing?.status || 'Active',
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
      title={editing ? `Edit Staff · ${editing.name}` : 'Add Staff Member'}
      subtitle="Drivers and Co-pilots created here automatically appear in Transport Vehicle dropdowns"
      icon={<UserPlus className="w-5 h-5" />}
      width="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className={labelClass}>Full Name *</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ramesh Kumar Yadav" className={inputClass} />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-[#18181B]">Role *</label>
              <button
                type="button"
                onClick={() => {
                  setCustomRoleMode((prev) => !prev);
                  setCustomRole('');
                }}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] px-1.5 py-0.5 rounded hover:bg-yellow-100 cursor-pointer"
              >
                {customRoleMode ? 'Choose Existing' : (
                  <>
                    <Plus className="w-3 h-3" /> Add Role
                  </>
                )}
              </button>
            </div>
            {customRoleMode ? (
              <input
                type="text"
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                placeholder="e.g., Librarian, Cleaner, Principal"
                maxLength={VALIDATION_LIMITS.staffRole.max}
                className={inputClass}
                autoFocus
              />
            ) : (
              <select
                value={role}
                onChange={(e) => {
                  if (e.target.value === CUSTOM_ROLE_VALUE) {
                    setCustomRoleMode(true);
                    setCustomRole('');
                  } else {
                    setRole(e.target.value);
                  }
                }}
                className={inputClass}
              >
                {availableRoles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
                <option value={CUSTOM_ROLE_VALUE}>+ Add Custom Role...</option>
              </select>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Mobile Number (+91) *</label>
            <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9811234567" className={`${inputClass} font-mono`} />
          </div>
          <div>
            <label className={labelClass}>Emergency Contact</label>
            <input type="tel" value={emergencyContact} onChange={(e) => setEmergencyContact(e.target.value)} placeholder="9811234500" className={`${inputClass} font-mono`} />
          </div>
          <div>
            <label className={labelClass}>Joining Date *</label>
            <input type="date" value={joiningDate} onChange={(e) => setJoiningDate(e.target.value)} className={inputClass} />
          </div>
        </div>

        <div>
          <label className={labelClass}>Address</label>
          <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House no., locality, city" className={inputClass} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className={labelClass}>KYC / Aadhaar / License No. *</label>
            <input type="text" value={kycId} onChange={(e) => setKycId(e.target.value)} placeholder="DL04 20180045219" className={`${inputClass} font-mono`} />
          </div>
          {showLicenseExpiry && (
            <div>
              <label className={labelClass}>Driving License Expiry</label>
              <input type="date" value={licenseExpiry} onChange={(e) => setLicenseExpiry(e.target.value)} className={inputClass} />
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Monthly Salary (₹) *</label>
            <input type="number" min={0} value={monthlySalary} onChange={(e) => setMonthlySalary(e.target.value)} className={`${inputClass} font-mono tabular-nums`} />
          </div>
          <div>
            <label className={labelClass}>Paid Leaves / Month *</label>
            <input type="number" min={0} max={31} value={allowedPaidLeaves} onChange={(e) => setAllowedPaidLeaves(e.target.value)} className={`${inputClass} font-mono tabular-nums`} />
          </div>
          <div>
            <label className={labelClass}>Bank / UPI Details</label>
            <input type="text" value={bankUpi} onChange={(e) => setBankUpi(e.target.value)} placeholder="name@okaxis" className={`${inputClass} font-mono`} />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-zinc-200">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] disabled:opacity-50 cursor-pointer">
            {saving ? 'Saving...' : editing ? 'Save Profile' : 'Add Staff'}
          </button>
        </div>
      </form>
    </Drawer>
  );
}

export function AdvanceModal({
  open,
  defaultStaffId,
  onClose,
}: {
  open: boolean;
  defaultStaffId?: string;
  onClose: () => void;
}) {
  const { staff, selectedMonthKey, addAdvance } = useApp();
  const activeStaff = staff.filter((s) => s.status === 'Active');

  const [staffId, setStaffId] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    setStaffId(defaultStaffId || activeStaff[0]?.id || '');
    setDate(getTodayIso());
    setAmount('');
    setNote('');
  }, [open, defaultStaffId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const amt = Number(amount);
    if (!staffId) {
      setError('Select a staff member.');
      return;
    }
    if (!isValidIsoDate(date)) {
      setError('Select a valid advance date.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0 || amt > VALIDATION_LIMITS.advanceAmount.max) {
      setError('Enter a valid advance amount between ₹1 and ₹5,00,000.');
      return;
    }
    setSaving(true);
    const ok = await addAdvance({
      staffId,
      monthKey: date.slice(0, 7) || selectedMonthKey,
      date,
      amount: Math.round(amt),
      note: clampStr(note, VALIDATION_LIMITS.note.max),
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Log Cash Advance (Udhaar)"
      subtitle="Automatically deducted from Net Payable Salary for the selected month"
      icon={<IndianRupee className="w-5 h-5" />}
      width="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        <div>
          <label className={labelClass}>Staff Member *</label>
          <select value={staffId} onChange={(e) => setStaffId(e.target.value)} className={inputClass}>
            <option value="">Select staff member</option>
            {activeStaff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.role})
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Date *</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Amount (₹) *</label>
            <input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="2000" className={`${inputClass} font-mono tabular-nums`} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Note / Reason</label>
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Medical emergency, festival advance, etc." className={inputClass} />
        </div>
        <div className="flex justify-end gap-2 pt-4 border-t border-zinc-200">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] disabled:opacity-50 cursor-pointer">
            {saving ? 'Saving...' : 'Save Advance'}
          </button>
        </div>
      </form>
    </Drawer>
  );
}
