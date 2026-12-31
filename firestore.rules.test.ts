/**
 * Security rules TDD contract documenting the "Dirty Dozen" adversarial payloads
 * corresponding to security_spec.md. Run with Firebase Emulator Suite &
 * @firebase/rules-unit-testing when configured locally.
 */
export interface DirtyDozenCase {
  id: string;
  description: string;
  expected: 'PERMISSION_DENIED';
  operation: 'get' | 'list' | 'create' | 'update';
  path: string;
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    description: 'Cross-tenant student PII read by another authenticated user',
    expected: 'PERMISSION_DENIED',
    operation: 'get',
    path: '/schools/userA/students/stu_1',
  },
  {
    id: 'DD-02',
    description: 'Cross-tenant staff directory list query',
    expected: 'PERMISSION_DENIED',
    operation: 'list',
    path: '/schools/userA/staff',
  },
  {
    id: 'DD-03',
    description: 'Identity spoofing: setting ownerId to another UID on vehicle create',
    expected: 'PERMISSION_DENIED',
    operation: 'create',
    path: '/schools/userA/vehicles/veh_spoof',
    payload: { ownerId: 'userB', vehicleNumber: 'DL 01 AB 1234', type: 'Bus', capacity: 40 },
  },
  {
    id: 'DD-04',
    description: 'Shadow/ghost field injection (isVerified: true) on student create',
    expected: 'PERMISSION_DENIED',
    operation: 'create',
    path: '/schools/userA/students/stu_ghost',
    payload: { ownerId: 'userA', name: 'Rohan', isVerified: true },
  },
  {
    id: 'DD-05',
    description: 'Unverified admin email spoofing attempt',
    expected: 'PERMISSION_DENIED',
    operation: 'get',
    path: '/schools/userB/staff/stf_1',
  },
  {
    id: 'DD-06',
    description: 'ID poisoning: 150-char document ID with invalid characters',
    expected: 'PERMISSION_DENIED',
    operation: 'create',
    path: `/schools/userA/vehicles/${'x$'.repeat(75)}`,
  },
  {
    id: 'DD-07',
    description: 'Orphan subcollection create before parent /schools/{ownerId} exists',
    expected: 'PERMISSION_DENIED',
    operation: 'create',
    path: '/schools/orphanUser/vehicles/veh_1',
  },
  {
    id: 'DD-08',
    description: 'Backdated client timestamp on create (createdAt != request.time)',
    expected: 'PERMISSION_DENIED',
    operation: 'create',
    path: '/schools/userA/vehicles/veh_time',
  },
  {
    id: 'DD-09',
    description: 'Immutable ownerId mutation on staff update',
    expected: 'PERMISSION_DENIED',
    operation: 'update',
    path: '/schools/userA/staff/stf_1',
    payload: { ownerId: 'userB' },
  },
  {
    id: 'DD-10',
    description: 'Value poisoning: negative monthlyFee on student update',
    expected: 'PERMISSION_DENIED',
    operation: 'update',
    path: '/schools/userA/students/stu_1',
    payload: { monthlyFee: -500 },
  },
  {
    id: 'DD-11',
    description: 'Unbounded route stops array (> 40 entries)',
    expected: 'PERMISSION_DENIED',
    operation: 'create',
    path: '/schools/userA/routes/rt_huge',
  },
  {
    id: 'DD-12',
    description: 'Unauthenticated blanket list request on vehicles',
    expected: 'PERMISSION_DENIED',
    operation: 'list',
    path: '/schools/userA/vehicles',
  },
];
