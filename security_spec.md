# ChatMe Firestore Security Specification (Phase 3 Enterprise)

## 1. Data Invariants
1. **Owner-Only PII**: `/users/{userId}` and its `/contacts`, `/devices`, `/securitySettings` subcollections are readable and writable exclusively by `request.auth.uid == userId` with verified Gmail auth (`email_verified == true`).
2. **PII-Free Registered User Directory**: `/directory/{userId}` omits email PII (`uid`, `displayName`, `about`, `photoUrl`, `discoverable`, `publicKeyJwk`, `updatedAt`), enforces `resource.data.discoverable == true` on `list`, and is writable only by `userId == request.auth.uid`.
3. **Participant-Gated Contact Requests**: `/contactRequests/{requestId}` requires exactly 2 distinct UIDs in `participantIds`. Only `fromUid` can send a `PENDING` request; only `toUid` can transition `PENDING -> ACCEPTED | DECLINED`; only participants can read, cancel, or clear a request.
4. **Zero-Scraping Contact Discovery**: `/emailIndex/{emailHash}` omits raw email strings and forbids `list` queries.
5. **Strict 1-to-1 Conversation Membership & Master Gate**: `/conversations/{conversationId}` and its `/messages`, `/attachments`, and `/typing` subcollections enforce 2-member participation via `get()`. Messages support `encryptionVersion in [0, 1]` for E2EE ECDH/AES-GCM payloads and optional `expiresAt` disappearing timers.
6. **Workspace Master Gate & Guest Expiration**:
   - `/workspaces/{workspaceId}` and all subcollections (`/members`, `/invites`, `/channels`, `/channelMessages`, `/tasks`, `/approvals`, `/documents`, `/meetings`, `/scheduledMessages`, `/reminders`, `/auditLogs`, `/webhooks`, `/apiKeys`, `/integrations`) require active membership in `/workspaces/{workspaceId}/members/{uid}`.
   - Members with `role == 'guest'` lose all read/write access once `expiresAt <= request.time` or `status != 'active'`.
7. **Announcement Read-Only Enforcement & Read Analytics**:
   - Standard members and guests cannot create top-level posts in `announcement` channels (`owner`, `admin`, `moderator` only); all active members may append only their own `uid` to `seenByUids` for read analytics.
8. **Legal Hold & Immutable Audit Logs**:
   - Channel messages and shared documents cannot be deleted when `workspace.legalHold == true`.
   - `/workspaces/{workspaceId}/auditLogs/{logId}` is append-only (`allow update, delete: if false`).
9. **NDPA Compliance & Secrets Hygiene**:
   - `/ndpaRequests/{reqId}` is strictly owner-scoped (`requesterUid == request.auth.uid`).
   - `/workspaces/{workspaceId}/apiKeys/{keyId}` stores only `prefix` and SHA-256 `keyHash`, never raw secrets, and is writable only by workspace `owner`/`admin`.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/users/{uid}` or `/workspaces/{wsId}`.
2. Spoofed token with `email_verified: false` attempting any write.
3. Expired `guest` member (`expiresAt < request.time`) reading `/workspaces/{wsId}/channelMessages`.
4. Non-admin member elevating their own `/workspaces/{wsId}/members/{uid}.role` to `admin` or `owner`.
5. Standard `member` or `guest` posting inside an `announcement` channel.
6. Attempting to delete a channel message or shared document while `workspace.legalHold == true`.
7. Modifying or deleting an entry in `/workspaces/{wsId}/auditLogs/{logId}`.
8. Shadow field injection (`isAdmin: true`) on `/users`, `/workspaces`, `/tasks`, or `/messages`.
9. Oversized message body (`> 4000` chars) or `encryptionVersion == 99`.
10. Recipient marking someone else's `uid` inside `seenByUids` on an announcement post.
11. Creating a workspace `/apiKeys/{keyId}` as a standard member or without `keyHash`.
12. Accessing another user's `/ndpaRequests/{reqId}` or forging `createdAt != request.time`.
