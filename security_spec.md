# Security Specification — CampusFleet Firestore Rules

## 1. Data Invariants
1. **Tenant Isolation (Master Gate)**: Every school record (`vehicles`, `routes`, `students`, `staff`, `expenses`, `attendance`, `advances`) lives under `/schools/{ownerId}/...`. A user may only access documents under a school where `ownerId == request.auth.uid` (or bootstrapped verified admin).
2. **Parent Existence**: No subcollection record can be created unless its parent `/schools/{ownerId}` document exists.
3. **Immutable Identity & Timestamps**: `ownerId` and `createdAt` cannot be modified after creation. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
4. **Strict Keys & Type Bounds**: Every `create` enforces `hasAll` + `hasOnly`; every `update` runs `isValid[Entity](incoming())` and `affectedKeys().hasOnly(...)`. Every string has a `.size()` limit mirroring `firebase-blueprint.json`.
5. **PII Isolation**: Student phone/father/address and staff phone/KYC/bank details are strictly private to the school owner (`ownerId == request.auth.uid`) or verified admin. No blanket `isSignedIn()` reads.
6. **Verified Identity**: All write operations require `request.auth.token.email_verified == true`.
7. **Secure List Queries**: Every `allow list` validates `resource.data.ownerId == ownerId`.
8. **ID Poisoning Guard**: Every single-document `get`/`create`/`update`/`delete` checks `isValidId(...)` matching `^[a-zA-Z0-9_\-]+$` and length `<= 128`.

## 2. The "Dirty Dozen" Adversarial Payloads (All Expected: PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B attempts `get('/schools/userA/students/s1')`.
2. **Cross-Tenant List**: User B attempts `list('/schools/userA/staff')`.
3. **Identity Spoofing on Create**: User A writes `{ ownerId: 'userB', ... }` into `/schools/userA/vehicles/v1`.
4. **Shadow / Ghost Field Injection**: User A adds `isVerified: true` to a `Student` create payload.
5. **Unverified Email Spoof**: User with `email: 'vinayakmishra923@gmail.com'` and `email_verified: false` tries to read/write another tenant.
6. **ID Poisoning**: User A creates `/schools/userA/vehicles/` with a 150-character document ID containing spaces or `$`.
7. **Orphan Subcollection Create**: User A tries creating `/schools/userA/vehicles/v1` before `/schools/userA` exists.
8. **Timestamp Forgery**: User A creates a `Vehicle` with a backdated client timestamp `createdAt` != `request.time`.
9. **Immutable Field Mutation**: User A updates a `StaffMember` changing `ownerId` or `createdAt`.
10. **Value Poisoning on Update**: User A updates `Student.monthlyFee` to a string `"abc"` or negative number `-500`.
11. **Unbounded Array / Route Stops Exhaustion**: User A submits a `TransportRoute` with > 40 stops.
12. **Blanket Unauthenticated Access**: Unauthenticated caller attempts `get` or `list` on `/schools/userA/vehicles`.
