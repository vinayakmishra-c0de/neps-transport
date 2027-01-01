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
import { computeExpiryAlerts, generateId, getDaysInMonth, getMonthKey, getTodayIso } from '../utils/formatters';
import {
  getFirebaseAuth,
  getGoogleProvider,
  isFirebaseReady,
  testConnection,
} from '../utils/firebase';
import { formatErrorMessage } from '../utils/errors';
import {
  deleteEntityDoc,
  fetchSchoolWorkspace,
  saveEntityDoc,
  upsertSchoolProfile,
} from '../utils/firestoreRepo';

const EMPTY_SCHOOL: SchoolProfile = {
  ownerId: '',
  name: '',
  address: '',
  phone: '',
  academicYear: '',
};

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
  cloudError: string | null;
  cloudHasData: boolean;
  retryLoadWorkspace: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;

  // Toast notifications
  toast: ToastMessage | null;
  showToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;

  // Data (strictly from live Firebase Firestore)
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
  const [activePage, setActivePage] = useState<AppPage>('dashboard');
  const [transportTab, setTransportTab] = useState<TransportTab>('vehicles');
  const [staffTab, setStaffTab] = useState<StaffTab>('directory');
  const [teachersTab, setTeachersTab] = useState<TeachersTab>('directory');
  const [selectedMonthKey, setSelectedMonthKeyRaw] = useState<string>(getMonthKey());
  const setSelectedMonthKey = useCallback((key: string) => {
    if (/^\d{4}-\d{2}$/.test(key)) setSelectedMonthKeyRaw(key);
  }, []);
  const [pendingEdit, setPendingEdit] = useState<PendingEditTarget>(null);

  const storageMode: StorageMode = 'firebase';
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudLoading, setCloudLoading] = useState(true);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudHasData, setCloudHasData] = useState(false);

  const [school, setSchool] = useState<SchoolProfile>(EMPTY_SCHOOL);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [routes, setRoutes] = useState<TransportRoute[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [teacherRoutines, setTeacherRoutines] = useState<TeacherRoutine[]>([]);
  const [expenses, setExpenses] = useState<VehicleExpense[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [advances, setAdvances] = useState<StaffAdvance[]>([]);

  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: unknown, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    const safeText = formatErrorMessage(text, 'Action completed.');
    setToast({ id, text: safeText, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 3600);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const clearWorkspaceState = useCallback(() => {
    setSchool(EMPTY_SCHOOL);
    setVehicles([]);
    setRoutes([]);
    setStudents([]);
    setStaff([]);
    setTeacherRoutines([]);
    setExpenses([]);
    setAttendance([]);
    setAdvances([]);
    setCloudHasData(false);
  }, []);

  const loadWorkspaceForUser = useCallback(
    async (uid: string) => {
      setCloudLoading(true);
      setCloudError(null);
      try {
        const workspace = await fetchSchoolWorkspace(uid);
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
          setCloudHasData(true);
        } else {
          clearWorkspaceState();
        }
      } catch (err) {
        clearWorkspaceState();
        const message = formatErrorMessage(
          err,
          'Could not load records from Firebase Firestore. Please check your connection and permissions.',
        );
        setCloudError(message);
        showToast(message, 'error');
        console.error(err);
      } finally {
        setCloudLoading(false);
      }
    },
    [clearWorkspaceState, showToast],
  );

  // Listen directly to Firebase Auth state and load live Firestore workspace
  useEffect(() => {
    if (!isFirebaseReady()) {
      setAuthReady(true);
      setCloudLoading(false);
      setCloudError('Firebase is not configured. Add the VITE_FIREBASE_* environment variables.');
      clearWorkspaceState();
      return;
    }

    testConnection().catch(() => {});
    const firebaseAuth = getFirebaseAuth();
    const unsub = onAuthStateChanged(
      firebaseAuth,
      async (nextUser) => {
        setUser(nextUser);
        setAuthReady(true);
        if (!nextUser) {
          clearWorkspaceState();
          setCloudLoading(false);
          setCloudError(null);
          return;
        }
        await loadWorkspaceForUser(nextUser.uid);
      },
      (err) => {
        setAuthReady(true);
        setCloudLoading(false);
        const message = formatErrorMessage(err, 'Authentication state error.');
        setCloudError(message);
        showToast(message, 'error');
      },
    );

    return unsub;
  }, [clearWorkspaceState, loadWorkspaceForUser, showToast]);

  const retryLoadWorkspace = useCallback(async () => {
    if (!user) return;
    await loadWorkspaceForUser(user.uid);
  }, [user, loadWorkspaceForUser]);

  const ownerId = user?.uid ?? '';

  const ensureCanWriteSubcollection = useCallback((): boolean => {
    if (!user) {
      showToast('Please sign in to save records to Firebase.', 'error');
      return false;
    }
    if (!cloudHasData) {
      showToast('Save your School Profile in Settings first to initialize your cloud workspace.', 'error');
      return false;
    }
    return true;
  }, [user, cloudHasData, showToast]);

  const signInWithGoogle = useCallback(async () => {
    try {
      if (!isFirebaseReady()) {
        showToast('Firebase is not configured yet. Add VITE_FIREBASE_* environment variables.', 'error');
        return;
      }
      await signInWithPopup(getFirebaseAuth(), getGoogleProvider());
      showToast('Signed in with Google successfully.');
    } catch (err) {
      showToast(formatErrorMessage(err, 'Sign-in cancelled or failed.'), 'error');
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    try {
      if (isFirebaseReady()) {
        await signOut(getFirebaseAuth());
      }
      clearWorkspaceState();
      setCloudError(null);
      showToast('Signed out successfully.', 'info');
    } catch (err) {
      console.error(err);
      showToast(formatErrorMessage(err, 'Could not sign out.'), 'error');
    }
  }, [clearWorkspaceState, showToast]);

  // --- Live Firestore Mutations ---
  const formatMutationError = useCallback((fallback: string, err: unknown) => {
    console.error(fallback, err);
    const detail = formatErrorMessage(err, '');
    if (detail && detail.toLowerCase().includes('permission denied')) {
      return `${fallback} (Permission denied — check school sign-in / rules.)`;
    }
    return detail ? `${fallback} ${detail}` : fallback;
  }, []);

  const updateSchoolProfile = useCallback(
    async (patch: Omit<SchoolProfile, 'ownerId'>): Promise<boolean> => {
      if (!user) {
        showToast('Please sign in first.', 'error');
        return false;
      }
      const prev = school;
      const updated: SchoolProfile = { ...patch, ownerId: user.uid };
      setSchool(updated);
      try {
        await upsertSchoolProfile(user.uid, updated, !cloudHasData);
        setCloudHasData(true);
        setCloudError(null);
        showToast('School profile saved to Firestore.');
        return true;
      } catch (err) {
        setSchool(prev);
        showToast(formatMutationError('Failed to save school profile.', err), 'error');
        return false;
      }
    },
    [school, user, cloudHasData, showToast, formatMutationError],
  );

  const saveVehicle = useCallback(
    async (v: Omit<Vehicle, 'id' | 'ownerId'>, existingId?: string): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = vehicles;
      const isCreate = !existingId;
      const item: Vehicle = { ...v, id: existingId || generateId('veh'), ownerId: user.uid };
      setVehicles((curr) =>
        isCreate ? [...curr, item] : curr.map((x) => (x.id === item.id ? item : x)),
      );
      try {
        await saveEntityDoc(user.uid, 'vehicles', item, isCreate);
        showToast(isCreate ? 'Vehicle added to fleet.' : 'Vehicle updated.');
        return true;
      } catch (err) {
        setVehicles(prev);
        showToast(formatMutationError('Failed to save vehicle.', err), 'error');
        return false;
      }
    },
    [vehicles, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const bulkAddVehicles = useCallback(
    async (items: Array<Omit<Vehicle, 'id'>>): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = vehicles;
      const created: Vehicle[] = items.map((v) => ({ ...v, id: generateId('veh'), ownerId: user.uid }));
      setVehicles((curr) => [...curr, ...created]);
      try {
        for (const item of created) {
          await saveEntityDoc(user.uid, 'vehicles', item, true);
        }
        showToast(`Imported ${created.length} vehicle${created.length === 1 ? '' : 's'}.`);
        return true;
      } catch (err) {
        setVehicles(prev);
        showToast(formatMutationError('Failed to import vehicles to cloud.', err), 'error');
        return false;
      }
    },
    [vehicles, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const setVehicleStatus = useCallback(
    async (id: string, status: 'Active' | 'Archived'): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const target = vehicles.find((x) => x.id === id);
      if (!target) return false;
      const prev = vehicles;
      const updated: Vehicle = { ...target, status };
      setVehicles((curr) => curr.map((x) => (x.id === id ? updated : x)));
      try {
        await saveEntityDoc(user.uid, 'vehicles', updated, false);
        showToast(status === 'Archived' ? 'Vehicle moved to Archived.' : 'Vehicle restored.');
        return true;
      } catch (err) {
        setVehicles(prev);
        showToast(formatMutationError('Failed to update vehicle status.', err), 'error');
        return false;
      }
    },
    [vehicles, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const deleteVehicle = useCallback(
    async (id: string): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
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
          curr.map((st) => (st.vehicleId === id ? { ...st, vehicleId: '', routeId: '' } : st)),
        );
      }

      try {
        await deleteEntityDoc(user.uid, 'vehicles', id);
        for (const st of affectedStudents) {
          await saveEntityDoc(user.uid, 'students', st, false);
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
    [vehicles, students, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const saveRoute = useCallback(
    async (r: Omit<TransportRoute, 'id' | 'ownerId'>, existingId?: string): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = routes;
      const isCreate = !existingId;
      const item: TransportRoute = { ...r, id: existingId || generateId('rt'), ownerId: user.uid };
      setRoutes((curr) =>
        isCreate ? [...curr, item] : curr.map((x) => (x.id === item.id ? item : x)),
      );
      try {
        await saveEntityDoc(user.uid, 'routes', item, isCreate);
        showToast(isCreate ? 'Route created.' : 'Route & stops updated.');
        return true;
      } catch (err) {
        setRoutes(prev);
        showToast(formatMutationError('Failed to save route.', err), 'error');
        return false;
      }
    },
    [routes, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const setRouteStatus = useCallback(
    async (id: string, status: 'Active' | 'Archived'): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const target = routes.find((x) => x.id === id);
      if (!target) return false;
      const prev = routes;
      const updated: TransportRoute = { ...target, status };
      setRoutes((curr) => curr.map((x) => (x.id === id ? updated : x)));
      try {
        await saveEntityDoc(user.uid, 'routes', updated, false);
        showToast(status === 'Archived' ? 'Route moved to Archived.' : 'Route restored.');
        return true;
      } catch (err) {
        setRoutes(prev);
        showToast(formatMutationError('Failed to update route status.', err), 'error');
        return false;
      }
    },
    [routes, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const saveStudent = useCallback(
    async (s: Omit<Student, 'id' | 'ownerId'>, existingId?: string): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = students;
      const isCreate = !existingId;
      const item: Student = { ...s, id: existingId || generateId('stu'), ownerId: user.uid };
      setStudents((curr) =>
        isCreate ? [...curr, item] : curr.map((x) => (x.id === item.id ? item : x)),
      );
      try {
        await saveEntityDoc(user.uid, 'students', item, isCreate);
        showToast(isCreate ? 'Student mapped to transport.' : 'Student record updated.');
        return true;
      } catch (err) {
        setStudents(prev);
        showToast(formatMutationError('Failed to save student.', err), 'error');
        return false;
      }
    },
    [students, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const bulkAddStudents = useCallback(
    async (items: Array<Omit<Student, 'id'>>): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = students;
      const created: Student[] = items.map((s) => ({ ...s, id: generateId('stu'), ownerId: user.uid }));
      setStudents((curr) => [...curr, ...created]);
      try {
        for (const item of created) {
          await saveEntityDoc(user.uid, 'students', item, true);
        }
        showToast(`Imported ${created.length} student${created.length === 1 ? '' : 's'}.`);
        return true;
      } catch (err) {
        setStudents(prev);
        showToast(formatMutationError('Failed to import students to cloud.', err), 'error');
        return false;
      }
    },
    [students, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const toggleStudentFeeStatus = useCallback(
    async (id: string): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const target = students.find((x) => x.id === id);
      if (!target) return false;
      const prev = students;
      const nextStatus: Student['feeStatus'] = target.feeStatus === 'Paid' ? 'Pending' : 'Paid';
      const updated: Student = { ...target, feeStatus: nextStatus };
      setStudents((curr) => curr.map((x) => (x.id === id ? updated : x)));
      try {
        await saveEntityDoc(user.uid, 'students', updated, false);
        showToast(`${target.name} marked as ${nextStatus}.`);
        return true;
      } catch (err) {
        setStudents(prev);
        showToast(formatMutationError('Failed to update fee status.', err), 'error');
        return false;
      }
    },
    [students, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const setStudentStatus = useCallback(
    async (id: string, status: 'Active' | 'Archived'): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const target = students.find((x) => x.id === id);
      if (!target) return false;
      const prev = students;
      const updated: Student = { ...target, status };
      setStudents((curr) => curr.map((x) => (x.id === id ? updated : x)));
      try {
        await saveEntityDoc(user.uid, 'students', updated, false);
        showToast(status === 'Archived' ? 'Student archived.' : 'Student restored.');
        return true;
      } catch (err) {
        setStudents(prev);
        showToast(formatMutationError('Failed to update student status.', err), 'error');
        return false;
      }
    },
    [students, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const saveStaff = useCallback(
    async (s: Omit<StaffMember, 'id' | 'ownerId'>, existingId?: string): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = staff;
      const isCreate = !existingId;
      const item: StaffMember = { ...s, id: existingId || generateId('stf'), ownerId: user.uid };
      setStaff((curr) =>
        isCreate ? [...curr, item] : curr.map((x) => (x.id === item.id ? item : x)),
      );
      try {
        await saveEntityDoc(user.uid, 'staff', item, isCreate);
        showToast(isCreate ? 'Staff member added.' : 'Staff profile updated.');
        return true;
      } catch (err) {
        setStaff(prev);
        showToast(formatMutationError('Failed to save staff profile.', err), 'error');
        return false;
      }
    },
    [staff, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const bulkAddStaff = useCallback(
    async (items: Array<Omit<StaffMember, 'id'>>): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = staff;
      const created: StaffMember[] = items.map((s) => ({ ...s, id: generateId('stf'), ownerId: user.uid }));
      setStaff((curr) => [...curr, ...created]);
      try {
        for (const item of created) {
          await saveEntityDoc(user.uid, 'staff', item, true);
        }
        showToast(`Imported ${created.length} staff member${created.length === 1 ? '' : 's'}.`);
        return true;
      } catch (err) {
        setStaff(prev);
        showToast(formatMutationError('Failed to import staff to cloud.', err), 'error');
        return false;
      }
    },
    [staff, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const setStaffStatus = useCallback(
    async (id: string, status: 'Active' | 'Archived'): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const target = staff.find((x) => x.id === id);
      if (!target) return false;
      const prev = staff;
      const updated: StaffMember = { ...target, status };
      setStaff((curr) => curr.map((x) => (x.id === id ? updated : x)));
      try {
        await saveEntityDoc(user.uid, 'staff', updated, false);
        showToast(status === 'Archived' ? 'Staff member archived.' : 'Staff member restored.');
        return true;
      } catch (err) {
        setStaff(prev);
        showToast(formatMutationError('Failed to update staff status.', err), 'error');
        return false;
      }
    },
    [staff, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const saveTeacherRoutine = useCallback(
    async (routine: Omit<TeacherRoutine, 'id' | 'ownerId'>): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = teacherRoutines;
      const exists = teacherRoutines.some((tr) => tr.id === routine.staffId || tr.staffId === routine.staffId);
      const item: TeacherRoutine = { ...routine, id: routine.staffId, ownerId: user.uid };
      setTeacherRoutines((curr) =>
        exists ? curr.map((tr) => (tr.id === item.id || tr.staffId === item.staffId ? item : tr)) : [...curr, item],
      );
      try {
        await saveEntityDoc(user.uid, 'teacherRoutines', item, !exists);
        showToast('Teacher routine updated.');
        return true;
      } catch (err) {
        setTeacherRoutines(prev);
        showToast(formatMutationError('Failed to save teacher routine.', err), 'error');
        return false;
      }
    },
    [teacherRoutines, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const saveTeacherWithRoutine = useCallback(
    async (
      member: Omit<StaffMember, 'id' | 'ownerId' | 'role'>,
      routineMeta: Omit<TeacherRoutine, 'id' | 'ownerId' | 'staffId'>,
      existingId?: string,
    ): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prevStaff = staff;
      const prevRoutines = teacherRoutines;
      const isCreate = !existingId;
      const staffId = existingId || generateId('stf');
      const staffItem: StaffMember = {
        ...member,
        role: 'Teacher',
        id: staffId,
        ownerId: user.uid,
      };
      const routineExists = teacherRoutines.some((tr) => tr.id === staffId || tr.staffId === staffId);
      const routineItem: TeacherRoutine = {
        ...routineMeta,
        id: staffId,
        staffId,
        ownerId: user.uid,
      };

      setStaff((curr) =>
        isCreate ? [...curr, staffItem] : curr.map((x) => (x.id === staffId ? staffItem : x)),
      );
      setTeacherRoutines((curr) =>
        routineExists
          ? curr.map((x) => (x.id === staffId || x.staffId === staffId ? routineItem : x))
          : [...curr, routineItem],
      );

      try {
        await saveEntityDoc(user.uid, 'staff', staffItem, isCreate);
        await saveEntityDoc(user.uid, 'teacherRoutines', routineItem, !routineExists);
        showToast(isCreate ? 'Teacher added with class routine.' : 'Teacher profile & routine updated.');
        return true;
      } catch (err) {
        setStaff(prevStaff);
        setTeacherRoutines(prevRoutines);
        showToast(formatMutationError('Failed to save teacher profile.', err), 'error');
        return false;
      }
    },
    [staff, teacherRoutines, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const addExpense = useCallback(
    async (exp: Omit<VehicleExpense, 'id' | 'ownerId'>): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = expenses;
      const item: VehicleExpense = { ...exp, id: generateId('exp'), ownerId: user.uid };
      setExpenses((curr) => [item, ...curr]);
      try {
        await saveEntityDoc(user.uid, 'expenses', item, true);
        showToast('Vehicle expense logged.');
        return true;
      } catch (err) {
        setExpenses(prev);
        showToast(formatMutationError('Failed to log expense.', err), 'error');
        return false;
      }
    },
    [expenses, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const deleteExpense = useCallback(
    async (id: string): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = expenses;
      setExpenses((curr) => curr.filter((x) => x.id !== id));
      try {
        await deleteEntityDoc(user.uid, 'expenses', id);
        showToast('Expense removed.', 'info');
        return true;
      } catch (err) {
        setExpenses(prev);
        showToast(formatMutationError('Failed to delete expense.', err), 'error');
        return false;
      }
    },
    [expenses, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const setAttendanceCell = useCallback(
    async (staffId: string, monthKey: string, day: number, code: AttendanceCode): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = attendance;
      const dayKey = String(day).padStart(2, '0');
      const recId = `${staffId}_${monthKey}`;
      const existingRec = attendance.find((a) => a.id === recId);
      const isCreate = !existingRec;
      const updatedRec: AttendanceRecord = existingRec
        ? { ...existingRec, days: { ...existingRec.days, [dayKey]: code } }
        : { id: recId, ownerId: user.uid, staffId, monthKey, days: { [dayKey]: code } };

      setAttendance((curr) =>
        isCreate ? [...curr, updatedRec] : curr.map((a) => (a.id === recId ? updatedRec : a)),
      );

      try {
        await saveEntityDoc(user.uid, 'attendance', updatedRec, isCreate);
        return true;
      } catch (err) {
        setAttendance(prev);
        showToast(formatMutationError('Failed to save attendance.', err), 'error');
        return false;
      }
    },
    [attendance, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const markAllPresentToday = useCallback(
    async (monthKey: string): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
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
          const rec: AttendanceRecord = { id: recId, ownerId: user.uid, staffId: s.id, monthKey, days: { [dayKey]: 'P' } };
          next.push(rec);
          updatedRecords.push({ rec, isCreate: true });
        }
      }

      setAttendance(next);

      try {
        for (const entry of updatedRecords) {
          await saveEntityDoc(user.uid, 'attendance', entry.rec, entry.isCreate);
        }
        showToast(`Marked all ${activeStaff.length} active staff as Present for day ${targetDay}.`);
        return true;
      } catch (err) {
        setAttendance(prev);
        showToast(formatMutationError('Failed to save bulk attendance.', err), 'error');
        return false;
      }
    },
    [staff, attendance, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const addAdvance = useCallback(
    async (adv: Omit<StaffAdvance, 'id' | 'ownerId'>): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = advances;
      const item: StaffAdvance = { ...adv, id: generateId('adv'), ownerId: user.uid };
      setAdvances((curr) => [item, ...curr]);
      try {
        await saveEntityDoc(user.uid, 'advances', item, true);
        showToast('Cash advance recorded.');
        return true;
      } catch (err) {
        setAdvances(prev);
        showToast(formatMutationError('Failed to record advance.', err), 'error');
        return false;
      }
    },
    [advances, user, ensureCanWriteSubcollection, showToast, formatMutationError],
  );

  const deleteAdvance = useCallback(
    async (id: string): Promise<boolean> => {
      if (!user || !ensureCanWriteSubcollection()) return false;
      const prev = advances;
      setAdvances((curr) => curr.filter((x) => x.id !== id));
      try {
        await deleteEntityDoc(user.uid, 'advances', id);
        showToast('Advance entry deleted.', 'info');
        return true;
      } catch (err) {
        setAdvances(prev);
        showToast(formatMutationError('Failed to delete advance.', err), 'error');
        return false;
      }
    },
    [advances, user, ensureCanWriteSubcollection, showToast, formatMutationError],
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
    cloudError,
    cloudHasData,
    retryLoadWorkspace,
    signInWithGoogle,
    signOutUser,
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

  void ownerId;
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
