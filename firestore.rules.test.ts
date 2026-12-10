/**
 * Phase 0 Red-Team Verification Spec for firestore.rules
 * Documents expected PERMISSION_DENIED payloads for security audit.
 */

export const DIRTY_DOZEN_PAYLOADS = [
  {
    name: '1. Unauthenticated profile read',
    path: '/users/userA',
    operation: 'get',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '2. Cross-user PII read',
    path: '/users/userA',
    operation: 'get',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '3. Unverified email claim creation',
    path: '/users/userA/claims/claim1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: false },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '4. Shadow field injection on profile create',
    path: '/users/userA',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    data: { isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '5. Owner UID spoofing on claim create',
    path: '/users/userA/claims/claim1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    data: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '6. Orphan claim referencing missing brandId',
    path: '/users/userA/claims/claim1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    data: { brandId: 'non_existent_brand' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '7. Path variable ID poisoning',
    path: '/users/userA/claims/invalid$id!@#',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '8. Forged client createdAt timestamp',
    path: '/users/userA/brands/brand1',
    operation: 'create',
    auth: { uid: 'userA', email_verified: true },
    data: { createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '9. Immutable ownerId mutation on update',
    path: '/users/userA/claims/claim1',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    data: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '10. Shadow update ghost field on claim',
    path: '/users/userA/claims/claim1',
    operation: 'update',
    auth: { uid: 'userA', email_verified: true },
    data: { approvedBySystem: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '11. Non-admin listing /users collection',
    path: '/users',
    operation: 'list',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    name: '12. Cross-user brand deletion',
    path: '/users/userA/brands/brand1',
    operation: 'delete',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
] as const;
