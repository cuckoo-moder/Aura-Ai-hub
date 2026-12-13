# Security Specification & Payload-First TDD

## 1. Data Invariants
1. **Owner-Only Workspace & PII Isolation**: A user's `/users/{userId}` workspace settings and `/users/{userId}/private/{docId}` PII are strictly readable and writable only by `request.auth.uid == userId` with a verified email. No blanket `list` is allowed on `/users` or `private`.
2. **Master Gate Relational Integrity**: Subcollection documents (`/conversations/{conversationId}/messages/{messageId}`) require the parent `/conversations/{conversationId}` document to exist and belong to `request.auth.uid`.
3. **Immutable Ownership & Temporal Integrity**: `ownerId` and `createdAt` cannot change after creation; `createdAt` and `updatedAt` must equal `request.time`.
4. **Opt-In Privacy Directory**: `shared_insights` can only be listed/read when `resource.data.isPublic == true` or `resource.data.ownerId == request.auth.uid`, and can only be written by `ownerId == request.auth.uid` whose workspace has `privacyDirectoryOptIn == true`.
5. **Bounded Arrays & Strings**: Every string has `.size()` bounds and arrays (`connectedAiIds`, `participantIds`, `steps`) have strict `.size() <= 10` / `<= 8` checks plus first-element type validation.

## 2. The "Dirty Dozen" Adversarial Payloads
1. Unauthenticated read/write to `/users/uid1` -> DENIED.
2. Unverified email (`email_verified: false`) attempting create on `/users/uid1` -> DENIED.
3. Cross-user read/write (`/users/uid2` by `uid1`) -> DENIED.
4. Shadow field injection (`{ ...validWorkspace, isAdmin: true }`) -> DENIED by `keys().hasOnly(...)`.
5. Owner spoofing on create (`{ ...validConversation, ownerId: "victimUid" }`) -> DENIED.
6. Client-forged timestamp (`createdAt: "2020-01-01T00:00:00Z"`) -> DENIED by `== request.time`.
7. Oversized path ID (`conversations/` + 200-char ID) -> DENIED by `isValidId()`.
8. Mutating `ownerId` or `createdAt` during `update` -> DENIED.
9. Orphaned message creation under non-existent `conversationId` -> DENIED by `exists(...)` Master Gate.
10. Unbounded array injection (`connectedAiIds` with 50 elements) -> DENIED by `.size() <= 10`.
11. Publishing `shared_insights` while `privacyDirectoryOptIn == false` -> DENIED by workspace lookup.
12. Blanket `list` query on `/users` -> DENIED (`allow list: if false`).
