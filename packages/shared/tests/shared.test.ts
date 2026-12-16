import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAdvanceMessageStatus,
  computeRetryBackoffMs,
  enqueueOutboxEntry,
  formatLastSeenLabel,
  getDirectConversationId,
  getFlushableEntries,
  hashEmailForIndex,
  isValidEmail,
  markEntryFailed,
  normalizeEmail,
  removeOutboxEntry,
  SendMessageSchema,
} from '../src/index';

test('normalizeEmail & hashEmailForIndex produce stable deterministic SHA-256 hashes', async () => {
  assert.equal(normalizeEmail('  John.Doe@Gmail.COM '), 'john.doe@gmail.com');
  assert.equal(isValidEmail('john.doe@gmail.com'), true);
  assert.equal(isValidEmail('not-an-email'), false);

  const h1 = await hashEmailForIndex('  John@Gmail.com ');
  const h2 = await hashEmailForIndex('john@gmail.com');
  assert.equal(h1, h2);
  assert.match(h1, /^[a-f0-9]{64}$/);
});

test('getDirectConversationId orders participants symmetrically', () => {
  assert.equal(getDirectConversationId('user_b', 'user_a'), 'user_a__user_b');
  assert.equal(getDirectConversationId('user_a', 'user_b'), 'user_a__user_b');
  assert.throws(() => getDirectConversationId('same', 'same'));
});

test('canAdvanceMessageStatus only moves forward', () => {
  assert.equal(canAdvanceMessageStatus('PENDING', 'SENT'), true);
  assert.equal(canAdvanceMessageStatus('SENT', 'DELIVERED'), true);
  assert.equal(canAdvanceMessageStatus('DELIVERED', 'READ'), true);
  assert.equal(canAdvanceMessageStatus('READ', 'DELIVERED'), false);
  assert.equal(canAdvanceMessageStatus('DELIVERED', 'SENT'), false);
});

test('outbox queue enqueues idempotently, backs off on failure, and flushes in order', () => {
  const payload = SendMessageSchema.parse({
    clientMsgId: 'msg_1',
    conversationId: 'u1__u2',
    senderDeviceId: 'dev_1',
    recipientUid: 'u2',
    type: 'TEXT',
    body: 'How far? Network slow small here.',
    encryptionVersion: 0,
  });

  let queue = enqueueOutboxEntry([], payload, 1000);
  queue = enqueueOutboxEntry(queue, payload, 1500);
  assert.equal(queue.length, 1);

  assert.equal(getFlushableEntries(queue, 1000).length, 1);

  queue = markEntryFailed(queue, 'msg_1', 'timeout', 1000);
  assert.equal(queue[0].attempts, 1);
  assert.equal(computeRetryBackoffMs(1), 2000);
  assert.equal(getFlushableEntries(queue, 2500).length, 0);
  assert.equal(getFlushableEntries(queue, 3000).length, 1);

  queue = removeOutboxEntry(queue, 'msg_1');
  assert.equal(queue.length, 0);
});

test('formatLastSeenLabel handles online and relative times cleanly', () => {
  assert.equal(formatLastSeenLabel(null, true), 'online');
  const now = Date.UTC(2026, 0, 1, 12, 0, 0);
  assert.equal(formatLastSeenLabel(new Date(now - 15_000).toISOString(), false, now), 'last seen just now');
  assert.equal(formatLastSeenLabel(new Date(now - 300_000).toISOString(), false, now), 'last seen 5m ago');
  assert.equal(formatLastSeenLabel(new Date(now - 7_200_000).toISOString(), false, now), 'last seen 2h ago');
});
