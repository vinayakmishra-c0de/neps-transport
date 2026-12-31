import React, { useEffect, useMemo, useState } from 'react';
import { Bus, MapPin, Plus, ReceiptIndianRupee, Trash2, UserPlus } from 'lucide-react';
import { Drawer } from '../Drawer';
import { useApp } from '../../context/AppContext';
import {
  DEFAULT_VEHICLE_TYPES,
  ExpenseCategory,
  FeeStatus,
  RouteStop,
  Student,
  TransportRoute,
  Vehicle,
  VehicleDocument,
  VehicleType,
} from '../../utils/types';
import { generateId, getTodayIso, getVehicleDocuments } from '../../utils/formatters';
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

// --- Vehicle Modal ---
export function VehicleModal({
  open,
  editing,
  onClose,
}: {
  open: boolean;
  editing: Vehicle | null;
  onClose: () => void;
}) {
  const { vehicles, routes, staff, saveVehicle } = useApp();
  const activeRoutes = routes.filter((r) => r.status === 'Active');
  const drivers = staff.filter((s) => s.status === 'Active' && s.role === 'Driver');
  const copilots = staff.filter((s) => s.status === 'Active' && s.role === 'Co-pilot');

  const availableTypes = useMemo(() => {
    const set = new Set<string>(DEFAULT_VEHICLE_TYPES);
    for (const v of vehicles) {
      if (v.type && v.type.trim()) set.add(v.type.trim());
    }
    return Array.from(set);
  }, [vehicles]);

  const [vehicleNumber, setVehicleNumber] = useState('');
  const [type, setType] = useState<VehicleType>('Bus');
  const [customTypeMode, setCustomTypeMode] = useState(false);
  const [customType, setCustomType] = useState('');
  const [capacity, setCapacity] = useState('32');
  const [routeId, setRouteId] = useState('');
  const [driverId, setDriverId] = useState('');
  const [copilotId, setCopilotId] = useState('');
  const [documents, setDocuments] = useState<VehicleDocument[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const archivedRouteOpt =
    editing?.routeId && !activeRoutes.some((r) => r.id === editing.routeId)
      ? routes.find((r) => r.id === editing.routeId)
      : undefined;
  const archivedDriverOpt =
    editing?.driverId && !drivers.some((d) => d.id === editing.driverId)
      ? staff.find((s) => s.id === editing.driverId)
      : undefined;
  const archivedCopilotOpt =
    editing?.copilotId && !copilots.some((c) => c.id === editing.copilotId)
      ? staff.find((s) => s.id === editing.copilotId)
      : undefined;

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    setCustomTypeMode(false);
    setCustomType('');
    if (editing) {
      setVehicleNumber(editing.vehicleNumber);
      setType(editing.type);
      setCapacity(String(editing.capacity));
      setRouteId(editing.routeId);
      setDriverId(editing.driverId);
      setCopilotId(editing.copilotId);
      setDocuments(getVehicleDocuments(editing).map((d) => ({ ...d })));
    } else {
      setVehicleNumber('');
      setType('Bus');
      setCapacity('32');
      setRouteId(activeRoutes[0]?.id || '');
      setDriverId('');
      setCopilotId('');
      setDocuments([]);
    }
  }, [open, editing]);

  const addDocumentRow = () => {
    if (documents.length >= VALIDATION_LIMITS.vehicleDocsMax) return;
    setDocuments((prev) => [...prev, { id: generateId('doc'), name: '', expiryDate: '' }]);
  };

  const updateDocumentRow = (id: string, patch: Partial<VehicleDocument>) => {
    setDocuments((prev) => prev.map((d) => (d.id === id ? { ...d, ...patch } : d)));
  };

  const removeDocumentRow = (id: string) => {
    setDocuments((prev) => prev.filter((d) => d.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const cleanNum = clampStr(vehicleNumber.toUpperCase(), VALIDATION_LIMITS.vehicleNumber.max);
    const resolvedType = clampStr(
      customTypeMode ? customType : type,
      VALIDATION_LIMITS.vehicleType.max
    );
    const capNum = Number(capacity);
    if (cleanNum.length < VALIDATION_LIMITS.vehicleNumber.min) {
      setError('Enter a valid vehicle registration number (min 4 characters).');
      return;
    }
    if (resolvedType.length < VALIDATION_LIMITS.vehicleType.min) {
      setError('Enter a valid vehicle type (e.g., Bus, Van, Auto, Tempo).');
      return;
    }
    if (!Number.isFinite(capNum) || capNum < 1 || capNum > 100) {
      setError('Capacity must be between 1 and 100 seats.');
      return;
    }

    const cleanedDocs: VehicleDocument[] = [];
    for (const d of documents) {
      const name = clampStr(d.name, VALIDATION_LIMITS.docName.max);
      const expiryDate = (d.expiryDate || '').trim();
      if (!name && !expiryDate) continue;
      if (!name) {
        setError('Please enter a license/document name for every document row that has an expiry date.');
        return;
      }
      if (expiryDate && !isValidIsoDate(expiryDate)) {
        setError(`Enter a valid expiry date for "${name}" (or leave it blank).`);
        return;
      }
      cleanedDocs.push({
        id: d.id || generateId('doc'),
        name,
        expiryDate,
      });
    }

    setSaving(true);
    const ok = await saveVehicle(
      {
        vehicleNumber: cleanNum,
        type: resolvedType,
        capacity: Math.round(capNum),
        routeId,
        driverId,
        copilotId,
        documents: cleanedDocs,
        insuranceExpiry: '',
        fitnessExpiry: '',
        pucExpiry: '',
        permitExpiry: '',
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
      title={editing ? `Edit Vehicle · ${editing.vehicleNumber}` : 'Add New Vehicle'}
      subtitle="Drivers and co-pilots are pulled live from the Staff Master Directory"
      icon={<Bus className="w-5 h-5" />}
      width="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Vehicle Number *</label>
            <input
              type="text"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
              placeholder="DL 1P C 4521"
              className={`${inputClass} font-mono uppercase`}
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-[#18181B]">Vehicle Type *</label>
              <button
                type="button"
                onClick={() => {
                  setCustomTypeMode((prev) => !prev);
                  setCustomType('');
                }}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] px-1.5 py-0.5 rounded hover:bg-yellow-100 cursor-pointer"
              >
                {customTypeMode ? 'Choose Existing' : (
                  <>
                    <Plus className="w-3 h-3" /> Add Type
                  </>
                )}
              </button>
            </div>
            {customTypeMode ? (
              <input
                type="text"
                value={customType}
                onChange={(e) => setCustomType(e.target.value)}
                placeholder="e.g., Tempo, E-Rickshaw, SUV"
                maxLength={VALIDATION_LIMITS.vehicleType.max}
                className={inputClass}
                autoFocus
              />
            ) : (
              <select
                value={type}
                onChange={(e) => {
                  if (e.target.value === '__custom__') {
                    setCustomTypeMode(true);
                    setCustomType('');
                  } else {
                    setType(e.target.value);
                  }
                }}
                className={inputClass}
              >
                {availableTypes.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
                <option value="__custom__">+ Add Custom Type...</option>
              </select>
            )}
          </div>
          <div>
            <label className={labelClass}>Max Seat Capacity *</label>
            <input
              type="number"
              min={1}
              max={100}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className={`${inputClass} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Assigned Route</label>
            <select value={routeId} onChange={(e) => setRouteId(e.target.value)} className={inputClass}>
              <option value="">Unassigned</option>
              {archivedRouteOpt && (
                <option value={archivedRouteOpt.id}>
                  {archivedRouteOpt.code} — {archivedRouteOpt.name} (Archived)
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
            <label className={labelClass}>Driver (from Staff Master)</label>
            <select value={driverId} onChange={(e) => setDriverId(e.target.value)} className={inputClass}>
              <option value="">Unassigned</option>
              {archivedDriverOpt && (
                <option value={archivedDriverOpt.id}>
                  {archivedDriverOpt.name} ({archivedDriverOpt.status})
                </option>
              )}
              {drivers.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Co-pilot (from Staff Master)</label>
            <select value={copilotId} onChange={(e) => setCopilotId(e.target.value)} className={inputClass}>
              <option value="">None</option>
              {archivedCopilotOpt && (
                <option value={archivedCopilotOpt.id}>
                  {archivedCopilotOpt.name} ({archivedCopilotOpt.status})
                </option>
              )}
              {copilots.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-3 border-t border-zinc-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#18181B]">
                Licenses &amp; Documents <span className="font-normal text-zinc-500">(Optional)</span>
              </div>
              <div className="text-[11px] text-zinc-500 mt-0.5">
                Add any license or document name with an optional expiry date. Leave empty if not needed.
              </div>
            </div>
            <button
              type="button"
              onClick={addDocumentRow}
              disabled={documents.length >= VALIDATION_LIMITS.vehicleDocsMax}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] px-2.5 py-1.5 rounded-md hover:bg-yellow-100 disabled:opacity-40 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Add Document
            </button>
          </div>

          {documents.length === 0 ? (
            <div className="text-xs text-zinc-500 bg-[#F8F9FA] border border-dashed border-zinc-300 rounded-lg px-3.5 py-3 text-center">
              No documents added yet — click <span className="font-semibold text-[#18181B]">Add Document</span> to record a license or expiry date.
            </div>
          ) : (
            <div className="space-y-2">
              {documents.map((docItem, idx) => (
                <div key={docItem.id} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={docItem.name}
                    onChange={(e) => updateDocumentRow(docItem.id, { name: e.target.value })}
                    placeholder={`Document / License name #${idx + 1} (e.g., Insurance, PUC)`}
                    maxLength={VALIDATION_LIMITS.docName.max}
                    className={`${inputClass} col-span-12 sm:col-span-6`}
                  />
                  <input
                    type="date"
                    value={docItem.expiryDate}
                    onChange={(e) => updateDocumentRow(docItem.id, { expiryDate: e.target.value })}
                    aria-label="Document expiry date (optional)"
                    className={`${inputClass} col-span-10 sm:col-span-5`}
                  />
                  <button
                    type="button"
                    onClick={() => removeDocumentRow(docItem.id)}
                    aria-label="Remove document"
                    title="Remove document"
                    className="col-span-2 sm:col-span-1 flex items-center justify-center p-2 text-zinc-400 hover:text-[#DC2626] hover:bg-red-50 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-zinc-200">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] disabled:opacity-50 cursor-pointer">
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Vehicle'}
          </button>
        </div>
      </form>
    </Drawer>
  );
}

// --- Route Modal ---
export function RouteModal({
  open,
  editing,
  onClose,
}: {
  open: boolean;
  editing: TransportRoute | null;
  onClose: () => void;
}) {
  const { saveRoute } = useApp();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [area, setArea] = useState('');
  const [stops, setStops] = useState<RouteStop[]>([]);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    if (editing) {
      setName(editing.name);
      setCode(editing.code);
      setArea(editing.area);
      setStops(editing.stops.map((s) => ({ ...s })));
    } else {
      setName('');
      setCode('R-0');
      setArea('');
      setStops([
        { id: generateId('stp'), name: '', pickupTime: '07:15 AM', dropTime: '02:20 PM', monthlyFee: 1400 },
      ]);
    }
  }, [open, editing]);

  const updateStop = (id: string, patch: Partial<RouteStop>) => {
    setStops((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const addStopRow = () => {
    if (stops.length >= VALIDATION_LIMITS.routeStopsMax) return;
    setStops((prev) => [
      ...prev,
      { id: generateId('stp'), name: '', pickupTime: '07:30 AM', dropTime: '02:10 PM', monthlyFee: 1200 },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const cleanName = clampStr(name, VALIDATION_LIMITS.routeName.max);
    const cleanCode = clampStr(code, VALIDATION_LIMITS.routeCode.max);
    if (cleanName.length < 2 || !cleanCode) {
      setError('Route code and route name are required.');
      return;
    }
    const validStops = stops
      .map((s) => ({
        ...s,
        name: clampStr(s.name, VALIDATION_LIMITS.stopName.max),
        pickupTime: clampStr(s.pickupTime, VALIDATION_LIMITS.timing.max),
        dropTime: clampStr(s.dropTime, VALIDATION_LIMITS.timing.max),
        monthlyFee: Math.max(0, Number(s.monthlyFee) || 0),
      }))
      .filter((s) => s.name.length > 0);

    if (validStops.length === 0) {
      setError('Add at least one named pickup/drop stop.');
      return;
    }

    setSaving(true);
    const ok = await saveRoute(
      {
        name: cleanName,
        code: cleanCode,
        area: clampStr(area, VALIDATION_LIMITS.routeArea.max),
        stops: validStops,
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
      title={editing ? `Edit Route · ${editing.code}` : 'Create Transport Route'}
      subtitle="Stops belong to routes (not drivers), so changing drivers never breaks student mapping"
      icon={<MapPin className="w-5 h-5" />}
      width="2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Route Code *</label>
            <input type="text" value={code} onChange={(e) => setCode(e.target.value)} placeholder="R-04" className={`${inputClass} font-mono`} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Route Name *</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Model Town & Civil Lines Loop" className={inputClass} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Coverage Area</label>
          <input type="text" value={area} onChange={(e) => setArea(e.target.value)} placeholder="Sectors / localities covered" className={inputClass} />
        </div>

        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-800">Pickup &amp; Drop Stops ({stops.length})</span>
            <button
              type="button"
              onClick={addStopRow}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#18181B] bg-[#FEFCE8] border border-[#FDE047] px-2.5 py-1 rounded-md hover:bg-yellow-100 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Stop
            </button>
          </div>
          <div className="space-y-2">
            {stops.map((st, idx) => (
              <div key={st.id} className="grid grid-cols-12 gap-2 items-center">
                <input
                  type="text"
                  value={st.name}
                  onChange={(e) => updateStop(st.id, { name: e.target.value })}
                  placeholder={`Stop ${idx + 1} name`}
                  className={`${inputClass} col-span-12 sm:col-span-4`}
                />
                <input
                  type="text"
                  value={st.pickupTime}
                  onChange={(e) => updateStop(st.id, { pickupTime: e.target.value })}
                  placeholder="07:15 AM"
                  className={`${inputClass} font-mono col-span-4 sm:col-span-3`}
                />
                <input
                  type="text"
                  value={st.dropTime}
                  onChange={(e) => updateStop(st.id, { dropTime: e.target.value })}
                  placeholder="02:25 PM"
                  className={`${inputClass} font-mono col-span-4 sm:col-span-2`}
                />
                <input
                  type="number"
                  min={0}
                  value={st.monthlyFee}
                  onChange={(e) => updateStop(st.id, { monthlyFee: Number(e.target.value) })}
                  placeholder="₹ Fee"
                  className={`${inputClass} font-mono tabular-nums col-span-3 sm:col-span-2`}
                />
                <button
                  type="button"
                  onClick={() => setStops((prev) => prev.filter((x) => x.id !== st.id))}
                  aria-label="Remove stop"
                  disabled={stops.length <= 1}
                  className="col-span-1 flex items-center justify-center p-2 text-slate-400 hover:text-red-600 disabled:opacity-30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-zinc-200">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] disabled:opacity-50 cursor-pointer">
            {saving ? 'Saving...' : editing ? 'Save Route' : 'Create Route'}
          </button>
        </div>
      </form>
    </Drawer>
  );
}

// --- Student Modal ---
export function StudentModal({
  open,
  editing,
  onClose,
}: {
  open: boolean;
  editing: Student | null;
  onClose: () => void;
}) {
  const { vehicles, routes, students, saveStudent } = useApp();
  const activeVehicles = vehicles.filter((v) => v.status === 'Active');

  const [name, setName] = useState('');
  const [className, setClassName] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [vehicleId, setVehicleId] = useState('');
  const [stopName, setStopName] = useState('');
  const [timing, setTiming] = useState('07:20 AM');
  const [monthlyFee, setMonthlyFee] = useState('1500');
  const [feeStatus, setFeeStatus] = useState<FeeStatus>('Pending');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    if (editing) {
      setName(editing.name);
      setClassName(editing.className);
      setFatherName(editing.fatherName);
      setPhone(editing.phone);
      setAddress(editing.address);
      setVehicleId(editing.vehicleId);
      setStopName(editing.stopName);
      setTiming(editing.timing);
      setMonthlyFee(String(editing.monthlyFee));
      setFeeStatus(editing.feeStatus);
    } else {
      const defVeh = activeVehicles[0];
      const defRoute = routes.find((r) => r.id === defVeh?.routeId);
      const defStop = defRoute?.stops[0];
      setName('');
      setClassName('');
      setFatherName('');
      setPhone('');
      setAddress('');
      setVehicleId(defVeh?.id || '');
      setStopName(defStop?.name || '');
      setTiming(defStop?.pickupTime || '07:20 AM');
      setMonthlyFee(String(defStop?.monthlyFee || 1400));
      setFeeStatus('Pending');
    }
  }, [open, editing]);

  const selectedVehicle = vehicles.find((v) => v.id === vehicleId);
  const selectedRoute = routes.find((r) => r.id === selectedVehicle?.routeId);
  const currentFilled = students.filter(
    (s) => s.status === 'Active' && s.vehicleId === vehicleId && s.id !== editing?.id
  ).length;
  const willOverload = selectedVehicle ? currentFilled + 1 > selectedVehicle.capacity : false;

  const handleStopPreset = (chosenName: string) => {
    setStopName(chosenName);
    const matched = selectedRoute?.stops.find((st) => st.name === chosenName);
    if (matched) {
      setTiming(matched.pickupTime);
      setMonthlyFee(String(matched.monthlyFee));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const cleanName = clampStr(name, VALIDATION_LIMITS.personName.max);
    const cleanFather = clampStr(fatherName, VALIDATION_LIMITS.personName.max);
    if (cleanName.length < 2 || cleanFather.length < 2) {
      setError("Student name and father's name are required.");
      return;
    }
    if (!isValidIndianMobile(phone)) {
      setError('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!vehicleId) {
      setError('Select an assigned vehicle.');
      return;
    }
    if (!stopName.trim()) {
      setError('Enter or select a pickup stop.');
      return;
    }

    setSaving(true);
    const ok = await saveStudent(
      {
        name: cleanName,
        className: clampStr(className, VALIDATION_LIMITS.className.max),
        fatherName: cleanFather,
        phone: normalizeIndianPhone(phone),
        address: clampStr(address, VALIDATION_LIMITS.address.max),
        vehicleId,
        routeId: selectedVehicle?.routeId || '',
        stopName: clampStr(stopName, VALIDATION_LIMITS.stopName.max),
        timing: clampStr(timing, VALIDATION_LIMITS.timing.max),
        monthlyFee: Math.max(0, Math.min(100000, Number(monthlyFee) || 0)),
        feeStatus,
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
      title={editing ? `Edit Student · ${editing.name}` : 'Add Student Transport Mapping'}
      subtitle="Map student pickup stop, vehicle, and monthly fee status"
      icon={<UserPlus className="w-5 h-5" />}
      width="xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        {willOverload && (
          <div className="text-xs font-medium text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            Overload warning: {selectedVehicle?.vehicleNumber} already has {currentFilled} / {selectedVehicle?.capacity} seats filled.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className={labelClass}>Student Name *</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Aarav Sharma" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Class / Section</label>
            <input type="text" value={className} onChange={(e) => setClassName(e.target.value)} placeholder="5-A" className={inputClass} />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelClass}>Father&apos;s Name *</label>
            <input type="text" value={fatherName} onChange={(e) => setFatherName(e.target.value)} placeholder="Rajesh Sharma" className={inputClass} />
          </div>
          <div>
            <label className={labelClass}>Parent Mobile (+91) *</label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="9810123401"
              className={`${inputClass} font-mono`}
            />
          </div>
        </div>

        <div>
          <label className={labelClass}>Home Address</label>
          <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="House no., sector, locality" className={inputClass} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          <div>
            <label className={labelClass}>Assigned Vehicle *</label>
            <select
              value={vehicleId}
              onChange={(e) => {
                setVehicleId(e.target.value);
                const v = vehicles.find((x) => x.id === e.target.value);
                const r = routes.find((x) => x.id === v?.routeId);
                if (r && r.stops.length > 0) {
                  const stopStillExists = r.stops.some((st) => st.name === stopName);
                  if (!editing || !stopStillExists) {
                    setStopName(r.stops[0].name);
                    setTiming(r.stops[0].pickupTime);
                    setMonthlyFee(String(r.stops[0].monthlyFee));
                  }
                }
              }}
              className={inputClass}
            >
              <option value="">Select vehicle</option>
              {editing?.vehicleId &&
                !activeVehicles.some((v) => v.id === editing.vehicleId) &&
                vehicles.find((v) => v.id === editing.vehicleId) && (
                  <option value={editing.vehicleId}>
                    {vehicles.find((v) => v.id === editing.vehicleId)?.vehicleNumber} (Archived)
                  </option>
                )}
              {activeVehicles.map((v) => {
                const count = students.filter((s) => s.status === 'Active' && s.vehicleId === v.id).length;
                return (
                  <option key={v.id} value={v.id}>
                    {v.vehicleNumber} ({v.type}) — {count}/{v.capacity} seats
                  </option>
                );
              })}
            </select>
          </div>
          <div>
            <label className={labelClass}>Pickup / Drop Stop *</label>
            {selectedRoute && selectedRoute.stops.length > 0 ? (
              <select value={stopName} onChange={(e) => handleStopPreset(e.target.value)} className={inputClass}>
                <option value="">Select route stop</option>
                {stopName && !selectedRoute.stops.some((st) => st.name === stopName) && (
                  <option value={stopName}>{stopName} (Custom)</option>
                )}
                {selectedRoute.stops.map((st) => (
                  <option key={st.id} value={st.name}>
                    {st.name} ({st.pickupTime})
                  </option>
                ))}
              </select>
            ) : (
              <input type="text" value={stopName} onChange={(e) => setStopName(e.target.value)} placeholder="Stop name" className={inputClass} />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelClass}>Pickup Timing</label>
            <input type="text" value={timing} onChange={(e) => setTiming(e.target.value)} placeholder="07:20 AM" className={`${inputClass} font-mono`} />
          </div>
          <div>
            <label className={labelClass}>Monthly Fee (₹) *</label>
            <input type="number" min={0} value={monthlyFee} onChange={(e) => setMonthlyFee(e.target.value)} className={`${inputClass} font-mono tabular-nums`} />
          </div>
          <div>
            <label className={labelClass}>Fee Status</label>
            <select value={feeStatus} onChange={(e) => setFeeStatus(e.target.value as FeeStatus)} className={inputClass}>
              <option value="Pending">Pending</option>
              <option value="Paid">Paid</option>
            </select>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-zinc-200">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] disabled:opacity-50 cursor-pointer">
            {saving ? 'Saving...' : editing ? 'Save Student' : 'Map Student'}
          </button>
        </div>
      </form>
    </Drawer>
  );
}

// --- Expense Modal ---
export function ExpenseModal({
  open,
  defaultVehicleId,
  onClose,
}: {
  open: boolean;
  defaultVehicleId?: string;
  onClose: () => void;
}) {
  const { vehicles, selectedMonthKey, addExpense } = useApp();
  const activeVehicles = vehicles.filter((v) => v.status === 'Active');

  const [vehicleId, setVehicleId] = useState('');
  const [date, setDate] = useState(getTodayIso());
  const [category, setCategory] = useState<ExpenseCategory>('Diesel');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setSaving(false);
    setVehicleId(defaultVehicleId || activeVehicles[0]?.id || '');
    setDate(getTodayIso());
    setCategory('Diesel');
    setAmount('');
    setNote('');
  }, [open, defaultVehicleId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const amt = Number(amount);
    if (!vehicleId) {
      setError('Select a vehicle.');
      return;
    }
    if (!isValidIsoDate(date)) {
      setError('Select a valid expense date.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0 || amt > VALIDATION_LIMITS.expenseAmount.max) {
      setError('Enter a valid expense amount between ₹1 and ₹10,00,000.');
      return;
    }
    setSaving(true);
    const ok = await addExpense({
      vehicleId,
      monthKey: date.slice(0, 7) || selectedMonthKey,
      date,
      category,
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
      title="Log Vehicle Expense"
      subtitle="Recorded against monthly vehicle P&L automatically"
      icon={<ReceiptIndianRupee className="w-5 h-5" />}
      width="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </div>
        )}
        <div>
          <label className={labelClass}>Vehicle *</label>
          <select value={vehicleId} onChange={(e) => setVehicleId(e.target.value)} className={inputClass}>
            <option value="">Select vehicle</option>
            {activeVehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.vehicleNumber} ({v.type})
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
            <input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="3500" className={`${inputClass} font-mono tabular-nums`} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Category *</label>
          <select value={category} onChange={(e) => setCategory(e.target.value as ExpenseCategory)} className={inputClass}>
            <option value="Diesel">Diesel</option>
            <option value="Repair/Maintenance">Repair/Maintenance</option>
            <option value="Driver/Co-pilot Salary">Driver/Co-pilot Salary</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Note / Bill Reference</label>
          <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Fuel pump receipt or mechanic note" className={inputClass} />
        </div>
        <div className="flex justify-end gap-2 pt-4 border-t border-zinc-200">
          <button type="button" onClick={onClose} className="px-4 py-2 text-sm font-medium text-[#18181B] bg-white border border-zinc-300 rounded-lg hover:bg-zinc-50 cursor-pointer">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="px-4 py-2 text-sm font-semibold text-[#18181B] bg-[#FDEE00] rounded-lg hover:bg-[#E5D700] disabled:opacity-50 cursor-pointer">
            {saving ? 'Saving...' : 'Save Expense'}
          </button>
        </div>
      </form>
    </Drawer>
  );
}
