import { MessageDeliveryStatus } from './schemas';

const EMAIL_PEPPER = 'chatme_biroblue_contact_v1';

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const email = normalizeEmail(raw);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export async function hashEmailForIndex(rawEmail: string): Promise<string> {
  const normalized = normalizeEmail(rawEmail);
  const input = `${EMAIL_PEPPER}:${normalized}`;
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function getDirectConversationId(uidA: string, uidB: string): string {
  if (!uidA || !uidB || uidA === uidB) {
    throw new Error('Direct conversation requires two distinct user IDs.');
  }
  return uidA < uidB ? `${uidA}__${uidB}` : `${uidB}__${uidA}`;
}

const STATUS_ORDER: Record<MessageDeliveryStatus, number> = {
  PENDING: 0,
  SENT: 1,
  DELIVERED: 2,
  READ: 3,
};

export function canAdvanceMessageStatus(
  current: MessageDeliveryStatus,
  next: MessageDeliveryStatus,
): boolean {
  return STATUS_ORDER[next] > STATUS_ORDER[current];
}

export function formatLastSeenLabel(lastSeenIso: string | null | undefined, isOnline: boolean, nowMs = Date.now()): string {
  if (isOnline) return 'online';
  if (!lastSeenIso) return 'last seen recently';
  const diffSec = Math.max(0, Math.floor((nowMs - Date.parse(lastSeenIso)) / 1000));
  if (Number.isNaN(diffSec)) return 'last seen recently';
  if (diffSec < 60) return 'last seen just now';
  if (diffSec < 3600) return `last seen ${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `last seen ${Math.floor(diffSec / 3600)}h ago`;
  const d = new Date(lastSeenIso);
  return `last seen ${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
}
