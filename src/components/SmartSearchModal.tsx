import React from 'react';
import { Bus, CheckCircle2, Clock, GraduationCap, Phone, Users } from 'lucide-react';
import { Modal } from './Modal';
import { VehiclePlate } from './VehiclePlate';
import { useApp } from '../context/AppContext';
import { SearchResultItem } from '../utils/types';
import {
  formatDateDDMMYYYY,
  formatINR,
  formatPhoneIN,
  getVehicleDocuments,
} from '../utils/formatters';

interface SmartSearchModalProps {
  item: SearchResultItem | null;
  onClose: () => void;
}

export function SmartSearchModal({ item, onClose }: SmartSearchModalProps) {
  const {
    vehicles,
    routes,
    students,
    staff,
    toggleStudentFeeStatus,
    setActivePage,
    setTransportTab,
    setStaffTab,
    setTeachersTab,
    setPendingEdit,
  } = useApp();

  if (!item) return null;

  const renderContent = () => {
    if (item.type === 'student') {
      const student = students.find((s) => s.id === item.id);
      if (!student) return <p className="text-sm text-zinc-500">Student record not found.</p>;
      const vehicle = vehicles.find((v) => v.id === student.vehicleId);
      const route = routes.find((r) => r.id === (student.routeId || vehicle?.routeId));

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-200">
            <div>
              <div className="text-lg font-semibold text-[#18181B]">{student.name}</div>
              <div className="text-xs text-zinc-500 mt-0.5">
                Class {student.className || '—'} · S/o / D/o {student.fatherName} · {student.status}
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
              <dt className="text-xs text-zinc-500">Parent Contact</dt>
              <dd className="font-mono tabular-nums text-[#18181B] mt-0.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-zinc-400" />
                {formatPhoneIN(student.phone)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Monthly Transport Fee</dt>
              <dd className="font-mono font-semibold tabular-nums text-[#18181B] mt-0.5">
                {formatINR(student.monthlyFee)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Assigned Vehicle</dt>
              <dd className="mt-1">
                {vehicle ? (
                  <div className="flex items-center gap-2">
                    <VehiclePlate number={vehicle.vehicleNumber} size="sm" />
                    <span className="text-xs text-zinc-500">{vehicle.type}</span>
                  </div>
                ) : (
                  <span className="text-zinc-500">Unassigned</span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Route / Pickup Stop</dt>
              <dd className="text-[#18181B] mt-0.5">
                {route ? `${route.code} · ` : ''}
                {student.stopName} ({student.timing})
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs text-zinc-500">Address</dt>
              <dd className="text-zinc-700 mt-0.5">{student.address || '—'}</dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-zinc-200">
            <button
              type="button"
              onClick={() => toggleStudentFeeStatus(student.id)}
              className="px-3.5 py-2 text-xs font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-[#FEFCE8] transition-colors cursor-pointer"
            >
              Mark as {student.feeStatus === 'Paid' ? 'Pending' : 'Paid'}
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePage('transport');
                setTransportTab('students');
                setPendingEdit({ type: 'student', id: student.id });
                onClose();
              }}
              className="px-3.5 py-2 text-xs font-semibold text-[#18181B] bg-[#FDEE00] hover:bg-[#E5D700] rounded-lg transition-colors cursor-pointer"
            >
              Edit in Students
            </button>
          </div>
        </div>
      );
    }

    if (item.type === 'vehicle') {
      const vehicle = vehicles.find((v) => v.id === item.id);
      if (!vehicle) return <p className="text-sm text-zinc-500">Vehicle not found.</p>;
      const route = routes.find((r) => r.id === vehicle.routeId);
      const driver = staff.find((s) => s.id === vehicle.driverId);
      const copilot = staff.find((s) => s.id === vehicle.copilotId);
      const assignedCount = students.filter(
        (st) => st.status === 'Active' && st.vehicleId === vehicle.id
      ).length;

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-200">
            <div className="space-y-1.5">
              <VehiclePlate number={vehicle.vehicleNumber} size="lg" />
              <div className="text-xs text-zinc-500">
                {vehicle.type} · {vehicle.status} · Capacity:{' '}
                <span className="font-mono font-semibold tabular-nums text-[#18181B]">
                  {assignedCount} / {vehicle.capacity}
                </span>
              </div>
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                assignedCount > vehicle.capacity
                  ? 'bg-red-50 text-[#DC2626] border border-red-200'
                  : assignedCount === vehicle.capacity
                    ? 'bg-amber-50 text-[#D97706] border border-amber-200'
                    : 'bg-green-50 text-[#16A34A] border border-green-200'
              }`}
            >
              {assignedCount > vehicle.capacity
                ? 'Overloaded'
                : assignedCount === vehicle.capacity
                  ? 'Full'
                  : `${vehicle.capacity - assignedCount} seats open`}
            </span>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-zinc-500">Route</dt>
              <dd className="text-[#18181B] mt-0.5">{route ? `${route.code} — ${route.name}` : 'Unassigned'}</dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Driver</dt>
              <dd className="text-[#18181B] mt-0.5">
                {driver ? `${driver.name} (${formatPhoneIN(driver.phone)})` : 'Unassigned'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Co-pilot</dt>
              <dd className="text-[#18181B] mt-0.5">
                {copilot ? `${copilot.name} (${formatPhoneIN(copilot.phone)})` : 'Unassigned'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-zinc-500">Licenses &amp; Documents</dt>
              <dd className="text-xs font-mono tabular-nums text-[#18181B] mt-0.5 space-y-0.5">
                {(() => {
                  const docs = getVehicleDocuments(vehicle);
                  if (docs.length === 0) {
                    return <div className="text-zinc-400 font-sans">No documents added</div>;
                  }
                  return docs.map((d) => (
                    <div key={d.id || d.name}>
                      {d.name}: {d.expiryDate ? formatDateDDMMYYYY(d.expiryDate) : 'No expiry'}
                    </div>
                  ));
                })()}
              </dd>
            </div>
          </dl>

          <div className="flex justify-end gap-2 pt-3 border-t border-zinc-200">
            <button
              type="button"
              onClick={() => {
                setActivePage('transport');
                setTransportTab('vehicles');
                setPendingEdit({ type: 'vehicle', id: vehicle.id });
                onClose();
              }}
              className="px-3.5 py-2 text-xs font-semibold text-[#18181B] bg-[#FDEE00] hover:bg-[#E5D700] rounded-lg transition-colors cursor-pointer"
            >
              Manage Vehicle
            </button>
          </div>
        </div>
      );
    }

    const member = staff.find((s) => s.id === item.id);
    if (!member) return <p className="text-sm text-zinc-500">Staff record not found.</p>;
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-200">
          <div>
            <div className="text-lg font-semibold text-[#18181B]">{member.name}</div>
            <div className="text-xs text-zinc-500 mt-0.5">
              {member.role} · Joined {formatDateDDMMYYYY(member.joiningDate)} · {member.status}
            </div>
          </div>
          <div className="font-mono tabular-nums text-sm font-bold text-[#18181B]">
            {formatINR(member.monthlySalary)} / mo
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs text-zinc-500">Phone</dt>
            <dd className="font-mono tabular-nums text-[#18181B] mt-0.5">{formatPhoneIN(member.phone)}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Emergency Contact</dt>
            <dd className="font-mono tabular-nums text-[#18181B] mt-0.5">
              {member.emergencyContact ? formatPhoneIN(member.emergencyContact) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">KYC / License ID</dt>
            <dd className="font-mono text-[#18181B] mt-0.5">{member.kycId || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-zinc-500">Bank / UPI</dt>
            <dd className="font-mono text-[#18181B] mt-0.5">{member.bankUpi || '—'}</dd>
          </div>
          {member.licenseExpiry && (
            <div>
              <dt className="text-xs text-zinc-500">License Expiry</dt>
              <dd className="font-mono tabular-nums text-[#18181B] mt-0.5">
                {formatDateDDMMYYYY(member.licenseExpiry)}
              </dd>
            </div>
          )}
          <div className="sm:col-span-2">
            <dt className="text-xs text-zinc-500">Address</dt>
            <dd className="text-zinc-700 mt-0.5">{member.address || '—'}</dd>
          </div>
        </dl>

        <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-zinc-200">
          {member.role === 'Teacher' && (
            <button
              type="button"
              onClick={() => {
                setPendingEdit({ type: 'teacherTimetable', id: member.id });
                setTeachersTab('timetable');
                setActivePage('teachers');
                onClose();
              }}
              className="px-3.5 py-2 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] rounded-lg hover:bg-yellow-100 transition-colors cursor-pointer"
            >
              Open Timetable
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setActivePage('staff');
              setStaffTab('directory');
              setPendingEdit({ type: 'staff', id: member.id });
              onClose();
            }}
            className="px-3.5 py-2 text-xs font-semibold text-[#18181B] bg-[#FDEE00] hover:bg-[#E5D700] rounded-lg transition-colors cursor-pointer"
          >
            Edit Staff Profile
          </button>
        </div>
      </div>
    );
  };

  return (
    <Modal
      open={!!item}
      onClose={onClose}
      title={`Quick View · ${item.type === 'student' ? 'Student' : item.type === 'vehicle' ? 'Vehicle' : 'Staff Member'}`}
      icon={
        item.type === 'vehicle' ? (
          <Bus className="w-4 h-4" />
        ) : item.type === 'student' ? (
          <GraduationCap className="w-4 h-4" />
        ) : (
          <Users className="w-4 h-4" />
        )
      }
      maxWidth="lg"
    >
      {renderContent()}
    </Modal>
  );
}
