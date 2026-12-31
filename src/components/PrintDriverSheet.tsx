import React from 'react';
import { Printer } from 'lucide-react';
import { Modal } from './Modal';
import { useApp } from '../context/AppContext';
import { formatDateDDMMYYYY, formatPhoneIN, getTodayIso } from '../utils/formatters';

import { VehiclePlate } from './VehiclePlate';

interface PrintDriverSheetProps {
  vehicleId: string | null;
  onClose: () => void;
}

export function PrintDriverSheet({ vehicleId, onClose }: PrintDriverSheetProps) {
  const { school, vehicles, routes, staff, students } = useApp();
  const vehicle = vehicles.find((v) => v.id === vehicleId);

  if (!vehicle) return null;

  const route = routes.find((r) => r.id === vehicle.routeId);
  const driver = staff.find((s) => s.id === vehicle.driverId);
  const copilot = staff.find((s) => s.id === vehicle.copilotId);

  const list = students
    .filter((s) => s.status === 'Active' && s.vehicleId === vehicle.id)
    .sort((a, b) => a.timing.localeCompare(b.timing) || a.stopName.localeCompare(b.stopName));

  const sheetMarkup = (
    <div className="print-sheet bg-white text-[#18181B] space-y-5">
      <div className="border-b-2 border-[#18181B] pb-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-[#18181B]">{school.name}</h1>
          <p className="text-xs text-zinc-600 mt-0.5 tabular-nums">{school.address} · {school.phone}</p>
        </div>
        <div className="text-right">
          <div className="font-display text-sm font-bold text-[#18181B]">Driver Route &amp; Student Sheet</div>
          <div className="text-xs text-zinc-600 tabular-nums">
            Date: {formatDateDDMMYYYY(getTodayIso())} · Session {school.academicYear}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs border border-[#18181B] rounded-md p-3 bg-white">
        <div>
          <div className="text-zinc-500 font-medium">Vehicle No.</div>
          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
            <VehiclePlate number={vehicle.vehicleNumber} size="sm" />
            <span className="font-semibold text-[#18181B]">({vehicle.type})</span>
          </div>
        </div>
        <div>
          <div className="text-zinc-500 font-medium">Route</div>
          <div className="font-semibold text-[#18181B] mt-1">{route ? `${route.code} — ${route.name}` : 'Unassigned'}</div>
        </div>
        <div>
          <div className="text-zinc-500 font-medium">Driver</div>
          <div className="font-semibold text-[#18181B] mt-1">
            {driver ? `${driver.name}` : 'Unassigned'}
          </div>
          {driver && <div className="font-mono tabular-nums text-zinc-700">{formatPhoneIN(driver.phone)}</div>}
        </div>
        <div>
          <div className="text-zinc-500 font-medium">Co-pilot · Strength</div>
          <div className="font-semibold text-[#18181B] mt-1">
            {copilot ? copilot.name : '—'}
          </div>
          <div className="font-mono tabular-nums text-zinc-700">
            {list.length} / {vehicle.capacity} students
          </div>
        </div>
      </div>

      <table className="w-full text-xs border-collapse border border-[#18181B]">
        <thead>
          <tr className="bg-zinc-100 text-left text-[#18181B]">
            <th className="border border-[#18181B] px-2.5 py-2 w-8 font-bold">#</th>
            <th className="border border-[#18181B] px-2.5 py-2 font-bold">Stop Name</th>
            <th className="border border-[#18181B] px-2.5 py-2 w-24 font-bold">Pickup</th>
            <th className="border border-[#18181B] px-2.5 py-2 font-bold">Student Name</th>
            <th className="border border-[#18181B] px-2.5 py-2 w-16 font-bold">Class</th>
            <th className="border border-[#18181B] px-2.5 py-2 font-bold">Father&apos;s Name</th>
            <th className="border border-[#18181B] px-2.5 py-2 w-36 font-bold">Emergency Contact</th>
          </tr>
        </thead>
        <tbody>
          {list.length === 0 ? (
            <tr>
              <td colSpan={7} className="border border-[#18181B] px-3 py-6 text-center text-zinc-500">
                No active students mapped to this vehicle.
              </td>
            </tr>
          ) : (
            list.map((s, idx) => (
              <tr key={s.id} className="bg-white">
                <td className="border border-[#18181B] px-2.5 py-2 font-mono tabular-nums">{idx + 1}</td>
                <td className="border border-[#18181B] px-2.5 py-2 font-medium">{s.stopName}</td>
                <td className="border border-[#18181B] px-2.5 py-2 font-mono tabular-nums">{s.timing}</td>
                <td className="border border-[#18181B] px-2.5 py-2 font-semibold">{s.name}</td>
                <td className="border border-[#18181B] px-2.5 py-2">{s.className || '—'}</td>
                <td className="border border-[#18181B] px-2.5 py-2">{s.fatherName}</td>
                <td className="border border-[#18181B] px-2.5 py-2 font-mono tabular-nums">{formatPhoneIN(s.phone)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="pt-8 flex items-end justify-between text-xs text-zinc-700">
        <div>
          <div className="border-t border-[#18181B] w-44 pt-1 font-medium">Driver Signature</div>
        </div>
        <div>
          <div className="border-t border-[#18181B] w-44 pt-1 text-right font-medium">Transport In-Charge</div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <Modal
        open={!!vehicleId}
        onClose={onClose}
        title={`Printable Driver Sheet · ${vehicle.vehicleNumber}`}
        subtitle="A4 print-ready view for drivers and conductors"
        icon={<Printer className="w-4 h-4" />}
        maxWidth="4xl"
      >
        <div className="flex justify-end mb-4">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-[#18181B]" />
            Print / Save PDF
          </button>
        </div>
        <div className="border border-zinc-300 rounded-lg p-5 bg-white">{sheetMarkup}</div>
      </Modal>

      {/* Dedicated print-only container rendered at document root level */}
      <div className="print-only">{sheetMarkup}</div>
    </>
  );
}
