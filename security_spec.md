# Firestore Security Specification (Phase 0)

## 1. Data Invariants
1. **Default-Deny Safety Net**: Every path not explicitly matched under `/databases/{database}/documents` is denied (`allow read, write: if false;`).
2. **PII Isolation**: User email, name, academic state, and profile metadata live exclusively in `/users/{userId}/private/profile` and are readable/writable only by the verified owner (`request.auth.uid == userId && request.auth.token.email_verified == true`) or a verified admin.
3. **Strict Path & Ownership Binding**: Every user-scoped document (`UserPrivateProfile`, `FirestoreSavedScholarship`, `FocusSessionRecord`) must enforce `incoming().uid == request.auth.uid` and `incoming().uid == userId`, with `uid` and `createdAt` immutable on updates.
4. **Server Timestamp Integrity**: `createdAt == request.time` on `create` and `updatedAt == request.time` on `update`. Client-supplied timestamps are rejected.
5. **Terminal State Locking**: Once a `FocusSessionRecord` reaches `completed == true`, non-admin users cannot un-complete or overwrite it (`existing().completed == false`).
6. **Privilege Escalation Prevention**: `/admins/{adminUid}` cannot be written from client SDKs (`allow create, update, delete: if false;`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Profile Read**: Anonymous client attempts `get /users/u1/private/profile` -> `PERMISSION_DENIED`.
2. **Cross-User PII Read**: User `u2` attempts `get /users/u1/private/profile` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` attempts `create /users/u1/savedScholarships/s1` -> `PERMISSION_DENIED`.
4. **Email Spoof Admin Check**: User with `email: 'dhanyaangadi126@gmail.com'` and `email_verified: false` attempts admin read on `/users/u1/private/profile` -> `PERMISSION_DENIED`.
5. **UID Spoofing on Create**: User `u1` creates `/users/u1/focusSessions/f1` with `uid: 'u2'` -> `PERMISSION_DENIED`.
6. **Shadow / Ghost Field Injection**: User `u1` includes `"isAdmin": true` in `private/profile` -> `PERMISSION_DENIED` (`keys().hasOnly(...)`).
7. **ID Poisoning (Oversized Path Variable)**: User `u1` creates `/users/u1/focusSessions/<200-char-invalid-$id>` -> `PERMISSION_DENIED` (`isValidId`).
8. **String Exhaustion (DoW)**: User `u1` sends a 5,000-char `personalNote` (>500 limit) -> `PERMISSION_DENIED`.
9. **Client Timestamp Forgery**: User `u1` submits `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immortal Field Mutation**: User `u1` updates `createdAt` or `uid` on `/users/u1/savedScholarships/s1` -> `PERMISSION_DENIED`.
11. **Terminal State Violation**: User `u1` updates an already completed `FocusSessionRecord` (`existing().completed == true`) back to `completed: false` -> `PERMISSION_DENIED`.
12. **Self-Assigned Admin Privilege**: User `u1` attempts `setDoc('/admins/u1', { uid: 'u1', level: 'super_admin' })` -> `PERMISSION_DENIED`.
