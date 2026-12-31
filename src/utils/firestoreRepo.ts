import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getFirebaseDb, handleFirestoreError, OperationType } from './firebase';
import {
  AttendanceRecord,
  SchoolProfile,
  StaffAdvance,
  StaffMember,
  Student,
  TeacherRoutine,
  TransportRoute,
  Vehicle,
  VehicleExpense,
} from './types';
import { clampStr, VALIDATION_LIMITS } from './validation';

const MAX_LIST = 250;

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val !== undefined) result[key] = val;
  }
  return result as T;
}

export async function fetchSchoolWorkspace(ownerId: string) {
  const db = getFirebaseDb();
  const schoolPath = `schools/${ownerId}`;
  try {
    const schoolSnap = await getDoc(doc(db, 'schools', ownerId));
    if (!schoolSnap.exists()) return null;

    const loadSub = async <T>(name: string): Promise<T[]> => {
      const subPath = `schools/${ownerId}/${name}`;
      try {
        const q = query(
          collection(db, 'schools', ownerId, name),
          where('ownerId', '==', ownerId),
          limit(MAX_LIST)
        );
        const snap = await getDocs(q);
        return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) }) as T);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, subPath);
      }
    };

    const [vehicles, routes, students, staff, teacherRoutines, expenses, attendance, advances] = await Promise.all([
      loadSub<Vehicle>('vehicles'),
      loadSub<TransportRoute>('routes'),
      loadSub<Student>('students'),
      loadSub<StaffMember>('staff'),
      loadSub<TeacherRoutine>('teacherRoutines'),
      loadSub<VehicleExpense>('expenses'),
      loadSub<AttendanceRecord>('attendance'),
      loadSub<StaffAdvance>('advances'),
    ]);

    return {
      school: schoolSnap.data() as SchoolProfile,
      vehicles,
      routes,
      students,
      staff,
      teacherRoutines,
      expenses,
      attendance,
      advances,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, schoolPath);
  }
}

export async function upsertSchoolProfile(ownerId: string, profile: SchoolProfile, isCreate: boolean) {
  const db = getFirebaseDb();
  const path = `schools/${ownerId}`;
  const payload = stripUndefined({
    ownerId,
    name: clampStr(profile.name, VALIDATION_LIMITS.schoolName.max),
    address: clampStr(profile.address, VALIDATION_LIMITS.schoolAddress.max),
    phone: clampStr(profile.phone, 20),
    academicYear: clampStr(profile.academicYear, VALIDATION_LIMITS.academicYear.max),
    updatedAt: serverTimestamp(),
  });
  try {
    if (isCreate) {
      await setDoc(doc(db, 'schools', ownerId), { ...payload, createdAt: serverTimestamp() });
    } else {
      await updateDoc(doc(db, 'schools', ownerId), payload);
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveEntityDoc<T extends { id: string; ownerId: string }>(
  ownerId: string,
  colName: 'vehicles' | 'routes' | 'students' | 'staff' | 'teacherRoutines' | 'expenses' | 'attendance' | 'advances',
  item: T,
  isCreate: boolean
) {
  const db = getFirebaseDb();
  const path = `schools/${ownerId}/${colName}/${item.id}`;
  const { id: _ignoreId, ...rest } = item as Record<string, unknown>;
  const cleaned = stripUndefined({
    ...rest,
    ownerId,
    updatedAt: serverTimestamp(),
  });
  try {
    if (isCreate) {
      await setDoc(doc(db, 'schools', ownerId, colName, item.id), {
        ...cleaned,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'schools', ownerId, colName, item.id), cleaned);
    }
  } catch (err) {
    handleFirestoreError(err, isCreate ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteEntityDoc(
  ownerId: string,
  colName: 'vehicles' | 'expenses' | 'advances',
  id: string
) {
  const db = getFirebaseDb();
  const path = `schools/${ownerId}/${colName}/${id}`;
  try {
    await deleteDoc(doc(db, 'schools', ownerId, colName, id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function uploadFullWorkspaceBatch(
  ownerId: string,
  data: {
    school: SchoolProfile;
    vehicles: Vehicle[];
    routes: TransportRoute[];
    students: Student[];
    staff: StaffMember[];
    teacherRoutines: TeacherRoutine[];
    expenses: VehicleExpense[];
    attendance: AttendanceRecord[];
    advances: StaffAdvance[];
  }
) {
  // 1. Write the parent school document FIRST so Firestore security rules
  //    (exists/get on schools/{ownerId}) succeed for every subcollection write.
  const db = getFirebaseDb();
  try {
    await setDoc(doc(db, 'schools', ownerId), {
      ownerId,
      name: clampStr(data.school.name, VALIDATION_LIMITS.schoolName.max),
      address: clampStr(data.school.address, VALIDATION_LIMITS.schoolAddress.max),
      phone: clampStr(data.school.phone, 20),
      academicYear: clampStr(data.school.academicYear, VALIDATION_LIMITS.academicYear.max),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `schools/${ownerId}`);
  }

  // 2. Collect all subcollection writes and commit in safe chunks of 400
  //    (Firestore limits writeBatch to 500 operations).
  type SubCol =
    | 'vehicles'
    | 'routes'
    | 'students'
    | 'staff'
    | 'teacherRoutines'
    | 'expenses'
    | 'attendance'
    | 'advances';

  const ops: Array<{ col: SubCol; id: string; payload: Record<string, unknown> }> = [];
  const enqueue = (
    col: SubCol,
    items: Array<{ id: string } & Record<string, unknown>>
  ) => {
    for (const item of items) {
      const { id, ...rest } = item;
      ops.push({
        col,
        id,
        payload: {
          ...stripUndefined(rest),
          ownerId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
      });
    }
  };

  enqueue('staff', data.staff as unknown as Array<{ id: string } & Record<string, unknown>>);
  enqueue('teacherRoutines', data.teacherRoutines as unknown as Array<{ id: string } & Record<string, unknown>>);
  enqueue('routes', data.routes as unknown as Array<{ id: string } & Record<string, unknown>>);
  enqueue('vehicles', data.vehicles as unknown as Array<{ id: string } & Record<string, unknown>>);
  enqueue('students', data.students as unknown as Array<{ id: string } & Record<string, unknown>>);
  enqueue('expenses', data.expenses as unknown as Array<{ id: string } & Record<string, unknown>>);
  enqueue('attendance', data.attendance as unknown as Array<{ id: string } & Record<string, unknown>>);
  enqueue('advances', data.advances as unknown as Array<{ id: string } & Record<string, unknown>>);

  const CHUNK_SIZE = 400;
  try {
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      for (const op of ops.slice(i, i + CHUNK_SIZE)) {
        batch.set(doc(db, 'schools', ownerId, op.col, op.id), op.payload);
      }
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `schools/${ownerId}`);
  }
}
