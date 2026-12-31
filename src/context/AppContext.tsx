import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  AppPage,
  AttendanceCode,
  AttendanceRecord,
  ExpiryAlertItem,
  SchoolProfile,
  StaffAdvance,
  StaffMember,
  StaffTab,
  StorageMode,
  Student,
  TeacherRoutine,
  TeachersTab,
  TransportRoute,
  TransportTab,
  Vehicle,
  VehicleExpense,
} from '../utils/types';
import { buildSeedDataset } from '../utils/seedData';
import { computeExpiryAlerts, generateId, getDaysInMonth, getMonthKey, getTodayIso } from '../utils/formatters';
import {
  getFirebaseAuth,
  getGoogleProvider,
  initFirebaseClient,
  isFirebaseReady,
  testConnection,
} from '../utils/firebase';
import { useAdminAuth } from './AdminAuthContext';
import {
  deleteEntityDoc,
  fetchSchoolWorkspace,
  saveEntityDoc,
  uploadFullWorkspaceBatch,
  upsertSchoolProfile,
} from '../utils/firestoreRepo';

const STORAGE_KEY = 'campusfleet_school_data_v1';

interface LocalSnapshot {
  school: SchoolProfile;
  vehicles: Vehicle[];
  routes: TransportRoute[];
  students: Student[];
  staff: StaffMember[];
  teacherRoutines?: TeacherRoutine[];
  expenses: VehicleExpense[];
  attendance: AttendanceRecord[];
  advances: StaffAdvance[];
}

function loadLocalSnapshot(): LocalSnapshot & { teacherRoutines: TeacherRoutine[] } {
  const seed = buildSeedDataset('local_demo');
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalSnapshot;
      if (parsed?.school && Array.isArray(parsed.vehicles) && Array.isArray(parsed.staff)) {
        const hasAnyTeacher = parsed.staff.some((s) => s.role === 'Teacher');
        const hasRoutines = Array.isArray(parsed.teacherRoutines) && parsed.teacherRoutines.length > 0;
        if (!hasAnyTeacher && !hasRoutines) {
          const seedTeachers = seed.staff.filter((s) => s.role === 'Teacher');
          return {
            ...parsed,
            staff: [...parsed.staff, ...seedTeachers],
            teacherRoutines: seed.teacherRoutines,
          };
        }
        return {
          ...parsed,
          teacherRoutines: Array.isArray(parsed.teacherRoutines) ? parsed.teacherRoutines : [],
        };
      }
    }
  } catch {
    // Fallback to seed dataset below
  }
  return seed;
}

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}

export type PendingEditTarget =
  | { type: 'vehicle' | 'route' | 'student' | 'staff' | 'teacher' | 'teacherTimetable'; id: string }
  | null;

interface AppContextValue {
  // Navigation
  activePage: AppPage;
  setActivePage: (page: AppPage) => void;
  transportTab: TransportTab;
  setTransportTab: (tab: TransportTab) => void;
  staffTab: StaffTab;
  setStaffTab: (tab: StaffTab) => void;
  teachersTab: TeachersTab;
  setTeachersTab: (tab: TeachersTab) => void;
  selectedMonthKey: string;
  setSelectedMonthKey: (key: string) => void;
  pendingEdit: PendingEditTarget;
  setPendingEdit: (target: PendingEditTarget) => void;

  // Storage & Auth
  storageMode: StorageMode;
  authReady: boolean;
  user: User | null;
  cloudLoading: boolean;
  cloudHasData: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  syncLocalDataToCloud: () => Promise<void>;
  resetDemoData: () => void;

  // Toast notifications
  toast: ToastMessage | null;
  showToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;

  // Data
  school: SchoolProfile;
  vehicles: Vehicle[];
  routes: TransportRoute[];
  students: Student[];
  staff: StaffMember[];
  teacherRoutines: TeacherRoutine[];
  expenses: VehicleExpense[];
  attendance: AttendanceRecord[];
  advances: StaffAdvance[];
  expiryAlerts: ExpiryAlertItem[];

  // Actions
  updateSchoolProfile: (patch: Omit<SchoolProfile, 'ownerId'>) => Promise<boolean>;

  saveVehicle: (v: Omit<Vehicle, 'id' | 'ownerId'>, existingId?: string) => Promise<boolean>;
  bulkAddVehicles: (items: Array<Omit<Vehicle, 'id'>>) => Promise<boolean>;
  setVehicleStatus: (id: string, status: 'Active' | 'Archived') => Promise<boolean>;
  deleteVehicle: (id: string) => Promise<boolean>;

  saveRoute: (r: Omit<TransportRoute, 'id' | 'ownerId'>, existingId?: string) => Promise<boolean>;
  setRouteStatus: (id: string, status: 'Active' | 'Archived') => Promise<boolean>;

  saveStudent: (s: Omit<Student, 'id' | 'ownerId'>, existingId?: string) => Promise<boolean>;
  bulkAddStudents: (items: Array<Omit<Student, 'id'>>) => Promise<boolean>;
  toggleStudentFeeStatus: (id: string) => Promise<boolean>;
  setStudentStatus: (id: string, status: 'Active' | 'Archived') => Promise<boolean>;

  saveStaff: (s: Omit<StaffMember, 'id' | 'ownerId'>, existingId?: string) => Promise<boolean>;
  bulkAddStaff: (items: Array<Omit<StaffMember, 'id'>>) => Promise<boolean>;
  setStaffStatus: (id: string, status: 'Active' | 'Archived') => Promise<boolean>;
  saveTeacherRoutine: (routine: Omit<TeacherRoutine, 'id' | 'ownerId'>) => Promise<boolean>;
  saveTeacherWithRoutine: (
    member: Omit<StaffMember, 'id' | 'ownerId' | 'role'>,
    routineMeta: Omit<TeacherRoutine, 'id' | 'ownerId' | 'staffId'>,
    existingId?: string
  ) => Promise<boolean>;

  addExpense: (exp: Omit<VehicleExpense, 'id' | 'ownerId'>) => Promise<boolean>;
  deleteExpense: (id: string) => Promise<boolean>;

  setAttendanceCell: (staffId: string, monthKey: string, day: number, code: AttendanceCode) => Promise<boolean>;
  markAllPresentToday: (monthKey: string) => Promise<boolean>;

  addAdvance: (adv: Omit<StaffAdvance, 'id' | 'ownerId'>) => Promise<boolean>;
  deleteAdvance: (id: string) => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { authFetch } = useAdminAuth();
  const initialLocal = useMemo(() => loadLocalSnapshot(), []);

  const [activePage, setActivePage] = useState<AppPage>('dashboard');
  const [transportTab, setTransportTab] = useState<TransportTab>('vehicles');
  const [staffTab, setStaffTab] = useState<StaffTab>('directory');
  const [teachersTab, setTeachersTab] = useState<TeachersTab>('directory');
  const [selectedMonthKey, setSelectedMonthKeyRaw] = useState<string>(getMonthKey());
  const setSelectedMonthKey = useCallback((key: string) => {
    if (/^\d{4}-\d{2}$/.test(key)) setSelectedMonthKeyRaw(key);
  }, []);
  const [pendingEdit, setPendingEdit] = useState<PendingEditTarget>(null);

  const [storageMode, setStorageMode] = useState<StorageMode>('local');
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [cloudHasData, setCloudHasData] = useState(false);

  const [school, setSchool] = useState<SchoolProfile>(initialLocal.school);
  const [vehicles, setVehicles] = useState<Vehicle[]>(initialLocal.vehicles);
  const [routes, setRoutes] = useState<TransportRoute[]>(initialLocal.routes);
  const [students, setStudents] = useState<Student[]>(initialLocal.students);
  const [staff, setStaff] = useState<StaffMember[]>(initialLocal.staff);
  const [teacherRoutines, setTeacherRoutines] = useState<TeacherRoutine[]>(initialLocal.teacherRoutines);
  const [expenses, setExpenses] = useState<VehicleExpense[]>(initialLocal.expenses);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>(initialLocal.attendance);
  const [advances, setAdvances] = useState<StaffAdvance[]>(initialLocal.advances);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3600);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  // Persist to localStorage whenever in local mode
  useEffect(() => {
    if (storageMode !== 'local') return;
    try {
      const snapshot: LocalSnapshot = {
        school,
        vehicles,
        routes,
        students,
        staff,
        teacherRoutines,
        expenses,
        attendance,
        advances,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota errors on private browsing
    }
  }, [storageMode, school, vehicles, routes, students, staff, teacherRoutines, expenses, attendance, advances]);

  // Lazily load Firebase Web config from the authenticated backend endpoint, then listen to Auth state
  useEffect(() => {
    let cancelled = false;
    let unsub: (() => void) | undefined;

    (async () => {
      const ready = await initFirebaseClient(authFetch);
      if (cancelled) return;
      if (!ready || !isFirebaseReady()) {
        setAuthReady(true);
        setStorageMode('local');
        return;
      }

      testConnection().catch(() => {});
      const firebaseAuth = getFirebaseAuth();
      unsub = onAuthStateChanged(firebaseAuth, async (nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
        if (!nextUser) {
          setStorageMode('local');
          setCloudHasData(false);
          return;
        }
        setCloudLoading(true);
        try {
          const workspace = await fetchSchoolWorkspace(nextUser.uid);
          if (workspace) {
            setSchool(workspace.school);
            setVehicles(workspace.vehicles);
            setRoutes(workspace.routes);
            setStudents(workspace.students);
            setStaff(workspace.staff);
            setTeacherRoutines(workspace.teacherRoutines);
            setExpenses(workspace.expenses);
            setAttendance(workspace.attendance);
            setAdvances(workspace.advances);
            setStorageMode('firebase');
            setCloudHasData(true);
          } else {
            setCloudHasData(false);
            setStorageMode('local');
          }
        } catch (err) {
          showToast('Could not load cloud workspace; staying in local mode.', 'error');
          console.error(err);
        } finally {
          setCloudLoading(false);
        }
      });
    })();

    return () => {
      cancelled = true;
      if (unsub) unsub();
    };
  }, [authFetch, showToast]);

  const ownerId = storageMode === 'firebase' && user ? user.uid : 'local_demo';

  const signInWithGoogle = useCallback(async () => {
    try {
      const ready = await initFirebaseClient(authFetch);
      if (!ready || !isFirebaseReady()) {
        showToast('Firebase is not configured on the server yet.', 'error');
        return;
      }
      await signInWithPopup(getFirebaseAuth(), getGoogleProvider());
      showToast('Signed in with Google successfully.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled or failed.';
      showToast(msg, 'error');
    }
  }, [authFetch, showToast]);

  const signOutUser = useCallback(async () => {
    try {
      if (isFirebaseReady()) {
        await signOut(getFirebaseAuth());
      }
      const local = loadLocalSnapshot();
      setSchool(local.school);
      setVehicles(local.vehicles);
      setRoutes(local.routes);
      setStudents(local.students);
      setStaff(local.staff);
      setTeacherRoutines(local.teacherRoutines);
      setExpenses(local.expenses);
      setAttendance(local.attendance);
      setAdvances(local.advances);
      setStorageMode('local');
      setCloudHasData(false);
      showToast('Signed out. Switched back to Local Mode.', 'info');
    } catch (err) {
      console.error(err);
      showToast('Could not sign out.', 'error');
    }
  }, [showToast]);

  const syncLocalDataToCloud = useCallback(async () => {
    if (!user) {
      showToast('Please sign in with Google first.', 'error');
      return;
    }
    setCloudLoading(true);
    try {
      const uid = user.uid;
      const reowned = {
        school: { ...school, ownerId: uid },
        vehicles: vehicles.map((v) => ({ ...v, ownerId: uid })),
        routes: routes.map((r) => ({ ...r, ownerId: uid })),
        students: students.map((s) => ({ ...s, ownerId: uid })),
        staff: staff.map((st) => ({ ...st, ownerId: uid })),
        teacherRoutines: teacherRoutines.map((tr) => ({ ...tr, ownerId: uid })),
        expenses: expenses.map((e) => ({ ...e, ownerId: uid })),
        attendance: attendance.map((a) => ({ ...a, ownerId: uid })),
        advances: advances.map((ad) => ({ ...ad, ownerId: uid })),
      };
      await uploadFullWorkspaceBatch(uid, reowned);
      setSchool(reowned.school);
      setVehicles(reowned.vehicles);
      setRoutes(reowned.routes);
      setStudents(reowned.students);
      setStaff(reowned.staff);
      setTeacherRoutines(reowned.teacherRoutines);
      setExpenses(reowned.expenses);
      setAttendance(reowned.attendance);
      setAdvances(reowned.advances);
      setStorageMode('firebase');
      setCloudHasData(true);
      showToast('School records synced to Firebase Firestore.');
    } catch (err) {
      console.error(err);
      showToast('Failed to sync records to Firestore.', 'error');
    } finally {
      setCloudLoading(false);
    }
  }, [user, school, vehicles, routes, students, staff, teacherRoutines, expenses, attendance, advances, showToast]);

  const resetDemoData = useCallback(() => {
    const fresh = buildSeedDataset('local_demo');
    setSchool(fresh.school);
    setVehicles(fresh.vehicles);
    setRoutes(fresh.routes);
    setStudents(fresh.students);
    setStaff(fresh.staff);
    setTeacherRoutines(fresh.teacherRoutines);
    setExpenses(fresh.expenses);
    setAttendance(fresh.attendance);
    setAdvances(fresh.advances);
    setStorageMode('local');
    localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    showToast('Sample Indian school records restored.', 'info');
  }, [showToast]);

  // --- Mutations ---
  const formatMutationError = useCallback((fallback: string, err: unknown) => {
    console.error(fallback, err);
    const msg = err instanceof Error ? err.message : '';
    if (msg.includes('permission-denied') || msg.includes('PERMISSION_DENIED')) {
      return `${fallback} (Permission denied — check school sign-in / rules.)`;
    }
    return fallback;
  }, []);

  const updateSchoolProfile = useCallback(
    async (patch: Omit<SchoolProfile, 'ownerId'>): Promise<boolean> => {
      const prev = school;
      const updated: SchoolProfile = { ...patch, ownerId };
      setSchool(updated);
      try {
        if (storageMode === 'firebase' && user) {
          await upsertSchoolProfile(user.uid, updated, !cloudHasData);
          setCloudHasData(true);
        }
        showToast('School profile updated.');
        return true;
      } catch (err) {
        setSchool(prev);
        showToast(formatMutationError('Failed to save school profile.', err), 'error');
        return false;
      }
    },
    [school, ownerId, storageMode, user, cloudHasData, showToast, formatMutationError]
  );

  const saveVehicle = useCallback(
    async (v: Omit<Vehicle, 'id' | 'ownerId'>, existingId?: string): Promise<boolean> => {
      const prev = vehicles;
      const isCreate = !existingId;
      const item: Vehicle = { ...v, id: existingId || generateId('veh'), ownerId };
      setVehicles((curr) =>
        isCreate ? [...curr, item] : curr.map((x) => (x.id === item.id ? item : x))
      );
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'vehicles', item, isCreate);
        }
        showToast(isCreate ? 'Vehicle added to fleet.' : 'Vehicle updated.');
        return true;
      } catch (err) {
        setVehicles(prev);
        showToast(formatMutationError('Failed to save vehicle.', err), 'error');
        return false;
      }
    },
    [vehicles, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const bulkAddVehicles = useCallback(
    async (items: Array<Omit<Vehicle, 'id'>>): Promise<boolean> => {
      const prev = vehicles;
      const created: Vehicle[] = items.map((v) => ({ ...v, id: generateId('veh'), ownerId }));
      setVehicles((curr) => [...curr, ...created]);
      try {
        if (storageMode === 'firebase' && user) {
          for (const item of created) {
            await saveEntityDoc(user.uid, 'vehicles', item, true);
          }
        }
        showToast(`Imported ${created.length} vehicle${created.length === 1 ? '' : 's'}.`);
        return true;
      } catch (err) {
        setVehicles(prev);
        showToast(formatMutationError('Failed to import vehicles to cloud.', err), 'error');
        return false;
      }
    },
    [vehicles, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const setVehicleStatus = useCallback(
    async (id: string, status: 'Active' | 'Archived'): Promise<boolean> => {
      const target = vehicles.find((x) => x.id === id);
      if (!target) return false;
      const prev = vehicles;
      const updated: Vehicle = { ...target, status };
      setVehicles((curr) => curr.map((x) => (x.id === id ? updated : x)));
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'vehicles', updated, false);
        }
        showToast(status === 'Archived' ? 'Vehicle moved to Archived.' : 'Vehicle restored.');
        return true;
      } catch (err) {
        setVehicles(prev);
        showToast(formatMutationError('Failed to update vehicle status.', err), 'error');
        return false;
      }
    },
    [vehicles, storageMode, user, showToast, formatMutationError]
  );

  const deleteVehicle = useCallback(
    async (id: string): Promise<boolean> => {
      const target = vehicles.find((x) => x.id === id);
      if (!target) return false;
      const prevVehicles = vehicles;
      const prevStudents = students;
      const affectedStudents = students
        .filter((st) => st.vehicleId === id)
        .map((st) => ({ ...st, vehicleId: '', routeId: '' }));

      setVehicles((curr) => curr.filter((x) => x.id !== id));
      if (affectedStudents.length > 0) {
        setStudents((curr) =>
          curr.map((st) => (st.vehicleId === id ? { ...st, vehicleId: '', routeId: '' } : st))
        );
      }

      try {
        if (storageMode === 'firebase' && user) {
          await deleteEntityDoc(user.uid, 'vehicles', id);
          for (const st of affectedStudents) {
            await saveEntityDoc(user.uid, 'students', st, false);
          }
        }
        const suffix =
          affectedStudents.length > 0
            ? ` (${affectedStudents.length} student${affectedStudents.length === 1 ? '' : 's'} unassigned)`
            : '';
        showToast(`${target.vehicleNumber} removed permanently${suffix}.`, 'info');
        return true;
      } catch (err) {
        setVehicles(prevVehicles);
        setStudents(prevStudents);
        showToast(formatMutationError('Failed to remove vehicle.', err), 'error');
        return false;
      }
    },
    [vehicles, students, storageMode, user, showToast, formatMutationError]
  );

  const saveRoute = useCallback(
    async (r: Omit<TransportRoute, 'id' | 'ownerId'>, existingId?: string): Promise<boolean> => {
      const prev = routes;
      const isCreate = !existingId;
      const item: TransportRoute = { ...r, id: existingId || generateId('rt'), ownerId };
      setRoutes((curr) =>
        isCreate ? [...curr, item] : curr.map((x) => (x.id === item.id ? item : x))
      );
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'routes', item, isCreate);
        }
        showToast(isCreate ? 'Route created.' : 'Route & stops updated.');
        return true;
      } catch (err) {
        setRoutes(prev);
        showToast(formatMutationError('Failed to save route.', err), 'error');
        return false;
      }
    },
    [routes, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const setRouteStatus = useCallback(
    async (id: string, status: 'Active' | 'Archived'): Promise<boolean> => {
      const target = routes.find((x) => x.id === id);
      if (!target) return false;
      const prev = routes;
      const updated: TransportRoute = { ...target, status };
      setRoutes((curr) => curr.map((x) => (x.id === id ? updated : x)));
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'routes', updated, false);
        }
        showToast(status === 'Archived' ? 'Route moved to Archived.' : 'Route restored.');
        return true;
      } catch (err) {
        setRoutes(prev);
        showToast(formatMutationError('Failed to update route status.', err), 'error');
        return false;
      }
    },
    [routes, storageMode, user, showToast, formatMutationError]
  );

  const saveStudent = useCallback(
    async (s: Omit<Student, 'id' | 'ownerId'>, existingId?: string): Promise<boolean> => {
      const prev = students;
      const isCreate = !existingId;
      const item: Student = { ...s, id: existingId || generateId('stu'), ownerId };
      setStudents((curr) =>
        isCreate ? [...curr, item] : curr.map((x) => (x.id === item.id ? item : x))
      );
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'students', item, isCreate);
        }
        showToast(isCreate ? 'Student mapped to transport.' : 'Student record updated.');
        return true;
      } catch (err) {
        setStudents(prev);
        showToast(formatMutationError('Failed to save student.', err), 'error');
        return false;
      }
    },
    [students, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const bulkAddStudents = useCallback(
    async (items: Array<Omit<Student, 'id'>>): Promise<boolean> => {
      const prev = students;
      const created: Student[] = items.map((s) => ({ ...s, id: generateId('stu'), ownerId }));
      setStudents((curr) => [...curr, ...created]);
      try {
        if (storageMode === 'firebase' && user) {
          for (const item of created) {
            await saveEntityDoc(user.uid, 'students', item, true);
          }
        }
        showToast(`Imported ${created.length} student${created.length === 1 ? '' : 's'}.`);
        return true;
      } catch (err) {
        setStudents(prev);
        showToast(formatMutationError('Failed to import students to cloud.', err), 'error');
        return false;
      }
    },
    [students, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const toggleStudentFeeStatus = useCallback(
    async (id: string): Promise<boolean> => {
      const target = students.find((x) => x.id === id);
      if (!target) return false;
      const prev = students;
      const nextStatus: Student['feeStatus'] = target.feeStatus === 'Paid' ? 'Pending' : 'Paid';
      const updated: Student = { ...target, feeStatus: nextStatus };
      setStudents((curr) => curr.map((x) => (x.id === id ? updated : x)));
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'students', updated, false);
        }
        showToast(`${target.name} marked as ${nextStatus}.`);
        return true;
      } catch (err) {
        setStudents(prev);
        showToast(formatMutationError('Failed to update fee status.', err), 'error');
        return false;
      }
    },
    [students, storageMode, user, showToast, formatMutationError]
  );

  const setStudentStatus = useCallback(
    async (id: string, status: 'Active' | 'Archived'): Promise<boolean> => {
      const target = students.find((x) => x.id === id);
      if (!target) return false;
      const prev = students;
      const updated: Student = { ...target, status };
      setStudents((curr) => curr.map((x) => (x.id === id ? updated : x)));
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'students', updated, false);
        }
        showToast(status === 'Archived' ? 'Student archived.' : 'Student restored.');
        return true;
      } catch (err) {
        setStudents(prev);
        showToast(formatMutationError('Failed to update student status.', err), 'error');
        return false;
      }
    },
    [students, storageMode, user, showToast, formatMutationError]
  );

  const saveStaff = useCallback(
    async (s: Omit<StaffMember, 'id' | 'ownerId'>, existingId?: string): Promise<boolean> => {
      const prev = staff;
      const isCreate = !existingId;
      const item: StaffMember = { ...s, id: existingId || generateId('stf'), ownerId };
      setStaff((curr) =>
        isCreate ? [...curr, item] : curr.map((x) => (x.id === item.id ? item : x))
      );
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'staff', item, isCreate);
        }
        showToast(isCreate ? 'Staff member added.' : 'Staff profile updated.');
        return true;
      } catch (err) {
        setStaff(prev);
        showToast(formatMutationError('Failed to save staff profile.', err), 'error');
        return false;
      }
    },
    [staff, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const bulkAddStaff = useCallback(
    async (items: Array<Omit<StaffMember, 'id'>>): Promise<boolean> => {
      const prev = staff;
      const created: StaffMember[] = items.map((s) => ({ ...s, id: generateId('stf'), ownerId }));
      setStaff((curr) => [...curr, ...created]);
      try {
        if (storageMode === 'firebase' && user) {
          for (const item of created) {
            await saveEntityDoc(user.uid, 'staff', item, true);
          }
        }
        showToast(`Imported ${created.length} staff member${created.length === 1 ? '' : 's'}.`);
        return true;
      } catch (err) {
        setStaff(prev);
        showToast(formatMutationError('Failed to import staff to cloud.', err), 'error');
        return false;
      }
    },
    [staff, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const setStaffStatus = useCallback(
    async (id: string, status: 'Active' | 'Archived'): Promise<boolean> => {
      const target = staff.find((x) => x.id === id);
      if (!target) return false;
      const prev = staff;
      const updated: StaffMember = { ...target, status };
      setStaff((curr) => curr.map((x) => (x.id === id ? updated : x)));
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'staff', updated, false);
        }
        showToast(status === 'Archived' ? 'Staff member archived.' : 'Staff member restored.');
        return true;
      } catch (err) {
        setStaff(prev);
        showToast(formatMutationError('Failed to update staff status.', err), 'error');
        return false;
      }
    },
    [staff, storageMode, user, showToast, formatMutationError]
  );

  const saveTeacherRoutine = useCallback(
    async (routine: Omit<TeacherRoutine, 'id' | 'ownerId'>): Promise<boolean> => {
      const prev = teacherRoutines;
      const exists = teacherRoutines.some((tr) => tr.id === routine.staffId || tr.staffId === routine.staffId);
      const item: TeacherRoutine = { ...routine, id: routine.staffId, ownerId };
      setTeacherRoutines((curr) =>
        exists ? curr.map((tr) => (tr.id === item.id || tr.staffId === item.staffId ? item : tr)) : [...curr, item]
      );
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'teacherRoutines', item, !exists);
        }
        showToast('Teacher routine updated.');
        return true;
      } catch (err) {
        setTeacherRoutines(prev);
        showToast(formatMutationError('Failed to save teacher routine.', err), 'error');
        return false;
      }
    },
    [teacherRoutines, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const saveTeacherWithRoutine = useCallback(
    async (
      member: Omit<StaffMember, 'id' | 'ownerId' | 'role'>,
      routineMeta: Omit<TeacherRoutine, 'id' | 'ownerId' | 'staffId'>,
      existingId?: string
    ): Promise<boolean> => {
      const prevStaff = staff;
      const prevRoutines = teacherRoutines;
      const isCreate = !existingId;
      const staffId = existingId || generateId('stf');
      const staffItem: StaffMember = {
        ...member,
        role: 'Teacher',
        id: staffId,
        ownerId,
      };
      const routineExists = teacherRoutines.some((tr) => tr.id === staffId || tr.staffId === staffId);
      const routineItem: TeacherRoutine = {
        ...routineMeta,
        id: staffId,
        staffId,
        ownerId,
      };

      setStaff((curr) =>
        isCreate ? [...curr, staffItem] : curr.map((x) => (x.id === staffId ? staffItem : x))
      );
      setTeacherRoutines((curr) =>
        routineExists
          ? curr.map((x) => (x.id === staffId || x.staffId === staffId ? routineItem : x))
          : [...curr, routineItem]
      );

      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'staff', staffItem, isCreate);
          await saveEntityDoc(user.uid, 'teacherRoutines', routineItem, !routineExists);
        }
        showToast(isCreate ? 'Teacher added with class routine.' : 'Teacher profile & routine updated.');
        return true;
      } catch (err) {
        setStaff(prevStaff);
        setTeacherRoutines(prevRoutines);
        showToast(formatMutationError('Failed to save teacher profile.', err), 'error');
        return false;
      }
    },
    [staff, teacherRoutines, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const addExpense = useCallback(
    async (exp: Omit<VehicleExpense, 'id' | 'ownerId'>): Promise<boolean> => {
      const prev = expenses;
      const item: VehicleExpense = { ...exp, id: generateId('exp'), ownerId };
      setExpenses((curr) => [item, ...curr]);
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'expenses', item, true);
        }
        showToast('Vehicle expense logged.');
        return true;
      } catch (err) {
        setExpenses(prev);
        showToast(formatMutationError('Failed to log expense.', err), 'error');
        return false;
      }
    },
    [expenses, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const deleteExpense = useCallback(
    async (id: string): Promise<boolean> => {
      const prev = expenses;
      setExpenses((curr) => curr.filter((x) => x.id !== id));
      try {
        if (storageMode === 'firebase' && user) {
          await deleteEntityDoc(user.uid, 'expenses', id);
        }
        showToast('Expense removed.', 'info');
        return true;
      } catch (err) {
        setExpenses(prev);
        showToast(formatMutationError('Failed to delete expense.', err), 'error');
        return false;
      }
    },
    [expenses, storageMode, user, showToast, formatMutationError]
  );

  const setAttendanceCell = useCallback(
    async (staffId: string, monthKey: string, day: number, code: AttendanceCode): Promise<boolean> => {
      const prev = attendance;
      const dayKey = String(day).padStart(2, '0');
      const recId = `${staffId}_${monthKey}`;
      const existingRec = attendance.find((a) => a.id === recId);
      const isCreate = !existingRec;
      const updatedRec: AttendanceRecord = existingRec
        ? { ...existingRec, days: { ...existingRec.days, [dayKey]: code } }
        : { id: recId, ownerId, staffId, monthKey, days: { [dayKey]: code } };

      setAttendance((curr) =>
        isCreate ? [...curr, updatedRec] : curr.map((a) => (a.id === recId ? updatedRec : a))
      );

      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'attendance', updatedRec, isCreate);
        }
        return true;
      } catch (err) {
        setAttendance(prev);
        showToast(formatMutationError('Failed to save attendance.', err), 'error');
        return false;
      }
    },
    [attendance, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const markAllPresentToday = useCallback(
    async (monthKey: string): Promise<boolean> => {
      const todayIso = getTodayIso();
      const todayMonth = todayIso.slice(0, 7);
      const maxDays = getDaysInMonth(monthKey);
      const targetDay = monthKey === todayMonth ? Math.min(new Date().getDate(), maxDays) : 1;
      const dayKey = String(targetDay).padStart(2, '0');
      const activeStaff = staff.filter((s) => s.status === 'Active');
      if (activeStaff.length === 0) {
        showToast('No active staff members found.', 'info');
        return false;
      }

      // Compute synchronously from current attendance so Firestore always receives every update
      const prev = attendance;
      const next = [...attendance];
      const updatedRecords: Array<{ rec: AttendanceRecord; isCreate: boolean }> = [];
      for (const s of activeStaff) {
        const recId = `${s.id}_${monthKey}`;
        const idx = next.findIndex((a) => a.id === recId);
        if (idx >= 0) {
          const rec: AttendanceRecord = { ...next[idx], days: { ...next[idx].days, [dayKey]: 'P' } };
          next[idx] = rec;
          updatedRecords.push({ rec, isCreate: false });
        } else {
          const rec: AttendanceRecord = { id: recId, ownerId, staffId: s.id, monthKey, days: { [dayKey]: 'P' } };
          next.push(rec);
          updatedRecords.push({ rec, isCreate: true });
        }
      }

      setAttendance(next);

      try {
        if (storageMode === 'firebase' && user) {
          for (const entry of updatedRecords) {
            await saveEntityDoc(user.uid, 'attendance', entry.rec, entry.isCreate);
          }
        }
        showToast(`Marked all ${activeStaff.length} active staff as Present for day ${targetDay}.`);
        return true;
      } catch (err) {
        setAttendance(prev);
        showToast(formatMutationError('Failed to save bulk attendance.', err), 'error');
        return false;
      }
    },
    [staff, attendance, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const addAdvance = useCallback(
    async (adv: Omit<StaffAdvance, 'id' | 'ownerId'>): Promise<boolean> => {
      const prev = advances;
      const item: StaffAdvance = { ...adv, id: generateId('adv'), ownerId };
      setAdvances((curr) => [item, ...curr]);
      try {
        if (storageMode === 'firebase' && user) {
          await saveEntityDoc(user.uid, 'advances', item, true);
        }
        showToast('Cash advance recorded.');
        return true;
      } catch (err) {
        setAdvances(prev);
        showToast(formatMutationError('Failed to record advance.', err), 'error');
        return false;
      }
    },
    [advances, ownerId, storageMode, user, showToast, formatMutationError]
  );

  const deleteAdvance = useCallback(
    async (id: string): Promise<boolean> => {
      const prev = advances;
      setAdvances((curr) => curr.filter((x) => x.id !== id));
      try {
        if (storageMode === 'firebase' && user) {
          await deleteEntityDoc(user.uid, 'advances', id);
        }
        showToast('Advance entry deleted.', 'info');
        return true;
      } catch (err) {
        setAdvances(prev);
        showToast(formatMutationError('Failed to delete advance.', err), 'error');
        return false;
      }
    },
    [advances, storageMode, user, showToast, formatMutationError]
  );

  const expiryAlerts = useMemo(() => computeExpiryAlerts(vehicles, staff, 30), [vehicles, staff]);

  const value: AppContextValue = {
    activePage,
    setActivePage,
    transportTab,
    setTransportTab,
    staffTab,
    setStaffTab,
    teachersTab,
    setTeachersTab,
    selectedMonthKey,
    setSelectedMonthKey,
    pendingEdit,
    setPendingEdit,
    storageMode,
    authReady,
    user,
    cloudLoading,
    cloudHasData,
    signInWithGoogle,
    signOutUser,
    syncLocalDataToCloud,
    resetDemoData,
    toast,
    showToast,
    dismissToast,
    school,
    vehicles,
    routes,
    students,
    staff,
    teacherRoutines,
    expenses,
    attendance,
    advances,
    expiryAlerts,
    updateSchoolProfile,
    saveVehicle,
    bulkAddVehicles,
    setVehicleStatus,
    deleteVehicle,
    saveRoute,
    setRouteStatus,
    saveStudent,
    bulkAddStudents,
    toggleStudentFeeStatus,
    setStudentStatus,
    saveStaff,
    bulkAddStaff,
    setStaffStatus,
    saveTeacherRoutine,
    saveTeacherWithRoutine,
    addExpense,
    deleteExpense,
    setAttendanceCell,
    markAllPresentToday,
    addAdvance,
    deleteAdvance,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
