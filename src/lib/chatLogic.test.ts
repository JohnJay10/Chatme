import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBackoffMs,
  enqueueOutbox,
  formatPresenceText,
  getInitials,
  hashEmailForIndex,
  isValidGmailOrEmail,
  makeDirectConversationId,
  mergeMessageStatus,
  upsertChatMessage,
  type ChatMessage,
} from './chatLogic';

test('email validation and deterministic index hashing', async () => {
  assert.equal(isValidGmailOrEmail('tunde.adebayo@gmail.com'), true);
  assert.equal(isValidGmailOrEmail('bad-email'), false);
  const a = await hashEmailForIndex('Tunde@Gmail.com');
  const b = await hashEmailForIndex(' tunde@gmail.com ');
  assert.equal(a, b);
  assert.equal(a.length, 64);
});

test('upsertChatMessage deduplicates by clientMsgId and only upgrades status', () => {
  const base: ChatMessage = {
    id: 'm1',
    clientMsgId: 'm1',
    conversationId: 'u1__u2',
    senderId: 'u1',
    senderDeviceId: 'd1',
    type: 'TEXT',
    body: 'Hello from Lagos',
    encryptionVersion: 0,
    status: 'DELIVERED',
    createdAt: '2026-01-01T10:00:00.000Z',
  };
  const downgradedAttempt: ChatMessage = { ...base, status: 'SENT' };
  const after1 = upsertChatMessage([base], downgradedAttempt);
  assert.equal(after1.length, 1);
  assert.equal(after1[0].status, 'DELIVERED');

  const readUpdate: ChatMessage = { ...base, status: 'READ' };
  const after2 = upsertChatMessage(after1, readUpdate);
  assert.equal(after2[0].status, 'READ');
});

test('mergeMessageStatus prevents tick regression', () => {
  assert.equal(mergeMessageStatus('PENDING', 'SENT'), 'SENT');
  assert.equal(mergeMessageStatus('READ', 'SENT'), 'READ');
});

test('outbox enqueue prevents duplicates and backoff caps at 30s', () => {
  const q1 = enqueueOutbox([], {
    clientMsgId: 'c1',
    conversationId: 'a__b',
    recipientUid: 'b',
    body: 'Testing',
    createdAt: '2026-01-01T10:00:00.000Z',
    attempts: 0,
    nextRetryAt: 0,
  });
  const q2 = enqueueOutbox(q1, q1[0]);
  assert.equal(q2.length, 1);
  assert.equal(computeBackoffMs(0), 1000);
  assert.equal(computeBackoffMs(6), 30000);
});

test('presence and conversation helpers format accurately', () => {
  assert.equal(makeDirectConversationId('z', 'a'), 'a__z');
  assert.equal(formatPresenceText(true, null, 'everyone'), 'online');
  assert.equal(formatPresenceText(true, null, 'nobody'), '');
  assert.equal(getInitials('Chidinma Okafor'), 'CO');
});
