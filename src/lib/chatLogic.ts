export type MessageStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  about: string;
  photoUrl: string;
  privacyLastSeen: 'everyone' | 'contacts' | 'nobody';
  privacyReadReceipts: boolean;
}

export interface ContactItem {
  contactUid: string;
  displayName: string;
  email: string;
  about: string;
  photoUrl: string;
  online: boolean;
  lastSeenAt: string | null;
}

export interface ChatMessage {
  id: string;
  clientMsgId: string;
  conversationId: string;
  senderId: string;
  senderDeviceId: string;
  type: 'TEXT';
  body: string;
  encryptionVersion: 0;
  status: MessageStatus;
  createdAt: string;
  deliveredAt?: string;
  readAt?: string;
}

export interface ConversationSummary {
  id: string;
  peerUid: string;
  peerName: string;
  peerEmail: string;
  peerPhotoUrl: string;
  lastMessageText: string;
  lastMessageAt: string;
  lastMessageSenderId: string;
  unreadCount: number;
}

export interface OutboxQueueItem {
  clientMsgId: string;
  conversationId: string;
  recipientUid: string;
  body: string;
  createdAt: string;
  attempts: number;
  nextRetryAt: number;
}

const EMAIL_PEPPER = 'chatme_biroblue_contact_v1';

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidGmailOrEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export async function hashEmailForIndex(rawEmail: string): Promise<string> {
  const normalized = normalizeEmail(rawEmail);
  const bytes = new TextEncoder().encode(`${EMAIL_PEPPER}:${normalized}`);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function makeDirectConversationId(uidA: string, uidB: string): string {
  if (!uidA || !uidB || uidA === uidB) {
    throw new Error('Conversation requires two distinct users.');
  }
  return uidA < uidB ? `${uidA}__${uidB}` : `${uidB}__${uidA}`;
}

export function makeClientId(prefix = 'msg'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

const STATUS_RANK: Record<MessageStatus, number> = {
  PENDING: 0,
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
};

export function mergeMessageStatus(current: MessageStatus, incoming: MessageStatus): MessageStatus {
  return STATUS_RANK[incoming] > STATUS_RANK[current] ? incoming : current;
}

export function upsertChatMessage(list: ChatMessage[], incoming: ChatMessage): ChatMessage[] {
  const idx = list.findIndex(
    (m) => m.id === incoming.id || m.clientMsgId === incoming.clientMsgId,
  );
  if (idx === -1) {
    return [...list, incoming].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }
  const existing = list[idx];
  const merged: ChatMessage = {
    ...existing,
    ...incoming,
    status: mergeMessageStatus(existing.status, incoming.status),
  };
  const copy = [...list];
  copy[idx] = merged;
  return copy.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function enqueueOutbox(queue: OutboxQueueItem[], item: OutboxQueueItem): OutboxQueueItem[] {
  if (queue.some((q) => q.clientMsgId === item.clientMsgId)) return queue;
  return [...queue, item];
}

export function computeBackoffMs(attempts: number): number {
  const clamped = Math.max(0, Math.min(attempts, 8));
  return Math.min(1000 * Math.pow(2, clamped), 30000);
}

export function formatTimeShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatPresenceText(
  online: boolean,
  lastSeenAt: string | null,
  privacyLastSeen: 'everyone' | 'contacts' | 'nobody' = 'everyone',
  nowMs = Date.now(),
): string {
  if (privacyLastSeen === 'nobody') return '';
  if (online) return 'online';
  if (!lastSeenAt) return 'offline';
  const diffSec = Math.max(0, Math.floor((nowMs - Date.parse(lastSeenAt)) / 1000));
  if (Number.isNaN(diffSec)) return 'offline';
  if (diffSec < 60) return 'last seen just now';
  if (diffSec < 3600) return `last seen ${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `last seen ${Math.floor(diffSec / 3600)}h ago`;
  return `last seen ${new Date(lastSeenAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
