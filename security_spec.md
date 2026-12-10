# Security Specification — Tratativa de Indenizações

## 1. Data Invariants
1. Personal workspace documents under `/users/{userId}` and subcollections (`brands`, `claims`, `attachments`, `creditUsages`) belong strictly to the authenticated, email-verified user (`request.auth.uid == userId`).
2. Shared store workspace documents under `/teams/{teamId}` and subcollections (`members`, `brands`, `claims`, `attachments`, `creditUsages`) enforce the Master Gate: every read/write requires `exists(/databases/$(database)/documents/teams/$(teamId)/members/$(request.auth.uid))`.
3. Team creation sets `ownerId == request.auth.uid`; joining a team as a `member` requires a valid active `teamInvites/{inviteCode}` matching `teamId` and strictly forbids self-assigning `role == 'owner'`.
4. `teamInvites/{inviteCode}` permits exact-document `get` by verified users only and strictly denies `list` (`allow list: if false;`) to prevent code enumeration.
5. `attachments/{attachmentId}` enforces `dataUrl.size() <= 780000` and `exists(.../claims/$(incoming().claimId))` on create to block orphan media writes or 1MiB document exhaustion.
6. `claims` timeline array is strictly bounded (`timeline.size() <= 30`) and validated for string lengths (`at <= 40`, `text <= 240`).
7. All timestamps (`createdAt`, `updatedAt`, `joinedAt`) are server-verified via `request.time`.

## 2. Dirty Dozen Payloads (Expected PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/{uid}` or `/teams/{teamId}`.
2. Non-member reading `/teams/{teamId}/claims/{claimId}` or listing `/teams/{teamId}/members`.
3. Joining `/teams/{teamId}/members/{uid}` with `role: 'owner'` via an invite code (Privilege escalation).
4. Joining `/teams/{teamId}/members/{uid}` with a fake or inactive `inviteCode`.
5. Listing `/teamInvites` collection to scrape active invite codes.
6. Authenticated user reading another user's `/users/{otherUid}` profile (PII leak).
7. Creating a `ClaimAttachment` larger than `780000` bytes or referencing a non-existent `claimId`.
8. Creating a `Claim` with `timeline.size() > 30` or forged client `createdAt`.
9. Modifying `ownerId`, `teamId`, or `createdAt` on an existing `Claim`, `Brand`, or `Team`.
10. Updating a `Claim` with an unexpected shadow field `adminOverride: true`.
11. A team member (non-owner) attempting to modify `name` or `inviteCode` on `/teams/{teamId}` or delete another member.
12. Unverified account (`email_verified == false`) attempting any write operation.
