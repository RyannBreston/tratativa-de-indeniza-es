# Security Specification — Tratativa de Indenizações

## 1. Data Invariants
1. Every document under `/users/{userId}` and its subcollections (`brands`, `claims`, `creditUsages`) belongs strictly to the authenticated, email-verified user whose `request.auth.uid == userId`.
2. PII (`email`, `displayName`, `customerName`, `customerPhone`) is isolated to `/users/{userId}` and subcollections where `read` and `list` are strictly gated to `isOwner(userId)` or `isAdmin()`. No blanket `isSignedIn()` read/list rules exist.
3. Every `id`, `userId`, `brandId`, `claimId`, `usageId` path parameter and foreign reference matches `^[a-zA-Z0-9_-]+$` with length `1..128`.
4. All timestamps (`createdAt`, `updatedAt`) are server-verified via `request.time`; `ownerId`, `uid`, and `createdAt` are immutable after creation.
5. `claims` creation validates `exists(/databases/$(database)/documents/users/$(userId)/brands/$(incoming().brandId))` and `creditUsages` creation validates the referenced `brandId` exists under the same user.
6. Updates follow strict `affectedKeys().hasOnly(...)` allowlists combined with the full `isValid[Entity](incoming())` validator.

## 2. Dirty Dozen Payloads (Expected PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/{uid}`.
2. Authenticated user reading another user's `/users/{otherUid}` profile (PII leak test).
3. Authenticated user with `email_verified == false` attempting to create a claim.
4. Creating a `UserProfile` with `roleTitle` / shadow field `isAdmin: true` (Privilege escalation / Shadow field).
5. Creating a `Claim` with `ownerId` spoofed to another UID.
6. Creating a `Claim` with a non-existent `brandId` (Orphan write).
7. Creating a `Claim` with oversized `notes` (> 2000 chars) or invalid document ID `../../../hack` (ID poisoning).
8. Creating a `Claim` with forged client `createdAt` timestamp instead of server `request.time`.
9. Updating a `Claim` to change `ownerId` or `createdAt` (Immutability violation).
10. Updating a `Claim` with an unexpected ghost key `approvedBySystem: true` (Shadow update).
11. Listing `/users` collection or listing `/users/{otherUid}/claims` as a different user.
12. Deleting another user's `brands`, `claims`, or `creditUsages` document.
