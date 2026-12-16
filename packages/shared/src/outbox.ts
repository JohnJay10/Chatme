import type { SendMessagePayload } from './schemas';

export interface OutboxEntry {
  id: string;
  payload: SendMessagePayload;
  attempts: number;
  nextRetryAt: number;
  createdAt: number;
  lastError?: string;
}

export function computeRetryBackoffMs(attempts: number): number {
  const safeAttempts = Math.max(0, Math.min(attempts, 10));
  const baseMs = 1000 * Math.pow(2, safeAttempts);
  return Math.min(baseMs, 30000);
}

export function enqueueOutboxEntry(
  queue: OutboxEntry[],
  payload: SendMessagePayload,
  nowMs = Date.now(),
): OutboxEntry[] {
  if (queue.some((item) => item.id === payload.clientMsgId)) {
    return queue;
  }
  return [
    ...queue,
    {
      id: payload.clientMsgId,
      payload,
      attempts: 0,
      nextRetryAt: nowMs,
      createdAt: nowMs,
    },
  ];
}

export function getFlushableEntries(queue: OutboxEntry[], nowMs = Date.now()): OutboxEntry[] {
  return queue
    .filter((entry) => entry.nextRetryAt <= nowMs)
    .sort((a, b) => a.createdAt - b.createdAt);
}

export function markEntryFailed(
  queue: OutboxEntry[],
  clientMsgId: string,
  errorMessage: string,
  nowMs = Date.now(),
): OutboxEntry[] {
  return queue.map((entry) => {
    if (entry.id !== clientMsgId) return entry;
    const nextAttempts = entry.attempts + 1;
    return {
      ...entry,
      attempts: nextAttempts,
      nextRetryAt: nowMs + computeRetryBackoffMs(nextAttempts),
      lastError: errorMessage,
    };
  });
}

export function removeOutboxEntry(queue: OutboxEntry[], clientMsgId: string): OutboxEntry[] {
  return queue.filter((entry) => entry.id !== clientMsgId);
}
