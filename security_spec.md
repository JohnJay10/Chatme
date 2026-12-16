# ChatMe Firestore Security Specification (Phase 1)

## 1. Data Invariants
1. **Owner-Only PII**: `/users/{userId}` and its `/contacts` and `/devices` subcollections are readable and writable exclusively by `request.auth.uid == userId` with verified Gmail auth (`email_verified == true`).
2. **Zero-Scraping Contact Discovery**: `/emailIndex/{emailHash}` omits raw email strings and forbids `list` queries; clients can only `get` an exact SHA-256 email hash and may only write an index entry pointing to their own `uid`.
3. **Strict 1-to-1 Conversation Membership**: `/conversations/{conversationId}` requires `participantIds` to have exactly 2 distinct string IDs, and only those 2 users can `get`, `list`, or update `lastMessage*` fields.
4. **Master Gate on Messages**: `/conversations/{conversationId}/messages/{messageId}` checks parent conversation membership via `get()`. Only the sender can create a message (`status == 'SENT'`), and only the recipient can update `status` to `'DELIVERED'` or `'READ'`.
5. **Server Timestamps & Bounded Fields**: `createdAt`, `updatedAt`, `addedAt`, and `lastSeenAt` must equal `request.time`; all strings and arrays enforce strict size bounds.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/{uid}`.
2. Spoofed token with `email_verified: false` attempting profile write.
3. Non-owner reading `/users/{otherUid}` (PII leak).
4. Blanket `list` query against `/emailIndex` or `/presence`.
5. Hijacking another user's `/emailIndex/{hash}` by setting `uid != request.auth.uid`.
6. Shadow field injection (`isAdmin: true`) on `/users/{uid}` create/update.
7. Oversized `displayName` (>80 chars) or `body` (>4000 chars) Denial-of-Wallet payload.
8. Creating a `/conversations/{id}` with 3+ participants or without `request.auth.uid` in `participantIds`.
9. Non-participant reading `/conversations/{id}/messages`.
10. Sender forging `senderId != request.auth.uid` or initial `status: 'READ'` on message create.
11. Sender mutating `body` or `createdAt` during a message `update`.
12. Recipient forging `status: 'SENT'` or modifying `body` instead of only `status`/`deliveredAt`/`readAt`.
