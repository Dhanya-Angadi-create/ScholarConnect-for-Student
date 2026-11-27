/**
 * Phase 0 & Phase 5 Security Verification Matrix for ScholarConnect Firestore Rules.
 * Documents the 12 adversarial ("Dirty Dozen") payloads that MUST resolve to PERMISSION_DENIED.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email?: string; email_verified?: boolean } | null;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
  enforcedByPillar: string;
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated PII Read',
    operation: 'get',
    path: '/users/user_abc/private/profile',
    auth: null,
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Global Safety Net & isVerifiedOwner',
  },
  {
    id: 2,
    name: 'Cross-User Private Profile Read',
    operation: 'get',
    path: '/users/user_abc/private/profile',
    auth: { uid: 'attacker_xyz', email: 'attacker@example.com', email_verified: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 6 (PII Isolation)',
  },
  {
    id: 3,
    name: 'Unverified Email Write Blocked',
    operation: 'create',
    path: '/users/user_abc/savedScholarships/sch_1',
    auth: { uid: 'user_abc', email: 'student@example.com', email_verified: false },
    payload: { uid: 'user_abc', scholarshipId: 1, slug: 'sch-1' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Verified Users Mandate',
  },
  {
    id: 4,
    name: 'Unverified Admin Email Spoof Attack',
    operation: 'get',
    path: '/users/user_abc/private/profile',
    auth: { uid: 'spoof_uid', email: 'dhanyaangadi126@gmail.com', email_verified: false },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Email Spoofing Guard (email_verified == true)',
  },
  {
    id: 5,
    name: 'Identity Spoofing in Focus Session Create',
    operation: 'create',
    path: '/users/user_abc/focusSessions/sess_1',
    auth: { uid: 'user_abc', email: 'student@example.com', email_verified: true },
    payload: { uid: 'victim_999', title: 'Essay Prep', moodPreset: 'golden_campus', durationMinutes: 25, scholarshipSlug: '', completed: false },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 2 (Identity Integrity)',
  },
  {
    id: 6,
    name: 'Shadow / Ghost Field Injection (isAdmin)',
    operation: 'create',
    path: '/users/user_abc/private/profile',
    auth: { uid: 'user_abc', email: 'student@example.com', email_verified: true },
    payload: { uid: 'user_abc', email: 'student@example.com', fullName: 'Student', isAdmin: true },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 2 (keys().hasOnly allowlist)',
  },
  {
    id: 7,
    name: 'Path Variable ID Poisoning',
    operation: 'create',
    path: `/users/user_abc/focusSessions/${'x'.repeat(160)}$bad`,
    auth: { uid: 'user_abc', email: 'student@example.com', email_verified: true },
    payload: { uid: 'user_abc', title: 'Test' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Pillar 3 (isValidId <= 128 + regex)',
  },
  {
    id: 8,
    name: 'Value Poisoning (Oversized String > 500 chars)',
    operation: 'update',
    path: '/users/user_abc/savedScholarships/sch_1',
    auth: { uid: 'user_abc', email: 'student@example.com', email_verified: true },
    payload: { personalNote: 'A'.repeat(2000) },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Mandatory String Size Limits',
  },
  {
    id: 9,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/users/user_abc/focusSessions/sess_2',
    auth: { uid: 'user_abc', email: 'student@example.com', email_verified: true },
    payload: { uid: 'user_abc', title: 'Prep', createdAt: '2020-01-01T00:00:00Z', updatedAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Temporal Integrity (request.time)',
  },
  {
    id: 10,
    name: 'Immortal Field Mutation (createdAt/uid)',
    operation: 'update',
    path: '/users/user_abc/savedScholarships/sch_1',
    auth: { uid: 'user_abc', email: 'student@example.com', email_verified: true },
    payload: { uid: 'other_uid', createdAt: '2020-01-01T00:00:00Z' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Immortal Field Rule & affectedKeys().hasOnly()',
  },
  {
    id: 11,
    name: 'Terminal State Shortcutting on Completed Focus Session',
    operation: 'update',
    path: '/users/user_abc/focusSessions/sess_completed',
    auth: { uid: 'user_abc', email: 'student@example.com', email_verified: true },
    payload: { completed: false },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Terminal State Locking',
  },
  {
    id: 12,
    name: 'Privilege Escalation via /admins Write',
    operation: 'create',
    path: '/admins/user_abc',
    auth: { uid: 'user_abc', email: 'student@example.com', email_verified: true },
    payload: { uid: 'user_abc', level: 'super_admin' },
    expectedResult: 'PERMISSION_DENIED',
    enforcedByPillar: 'Privilege Escalation Prevention',
  },
];
