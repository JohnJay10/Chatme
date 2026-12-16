import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

function computeEmailHash(rawEmail: string): string {
  const normalized = rawEmail.trim().toLowerCase();
  return crypto
    .createHash('sha256')
    .update(`chatme_biroblue_contact_v1:${normalized}`)
    .digest('hex');
}

function makeDirectPairKey(userIdA: string, userIdB: string): string {
  if (!userIdA || !userIdB || userIdA === userIdB) {
    throw new Error('Direct pair requires two distinct user IDs.');
  }
  return userIdA < userIdB ? `${userIdA}:${userIdB}` : `${userIdB}:${userIdA}`;
}

function extractBearerToken(headerValue: string | undefined): string | null {
  if (!headerValue) return null;
  const match = headerValue.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

test('computeEmailHash normalizes case and whitespace consistently', () => {
  assert.equal(computeEmailHash('  Ada.Nwosu@Gmail.COM '), computeEmailHash('ada.nwosu@gmail.com'));
  assert.match(computeEmailHash('ada.nwosu@gmail.com'), /^[a-f0-9]{64}$/);
});

test('makeDirectPairKey enforces symmetric 1-to-1 uniqueness', () => {
  assert.equal(makeDirectPairKey('u_2', 'u_1'), 'u_1:u_2');
  assert.equal(makeDirectPairKey('u_1', 'u_2'), 'u_1:u_2');
  assert.throws(() => makeDirectPairKey('u_1', 'u_1'));
});

test('extractBearerToken parses valid and invalid Authorization headers', () => {
  assert.equal(extractBearerToken('Bearer abc.def.ghi'), 'abc.def.ghi');
  assert.equal(extractBearerToken('bearer token123'), 'token123');
  assert.equal(extractBearerToken('Basic xyz'), null);
  assert.equal(extractBearerToken(undefined), null);
});
