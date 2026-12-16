import test from 'node:test';
import assert from 'node:assert/strict';

function calculateBackoffDelayMs(attempts: number): number {
  const bounded = Math.max(0, Math.min(attempts, 8));
  return Math.min(1000 * Math.pow(2, bounded), 30000);
}

test('mobile outbox backoff scales exponentially and caps at 30 seconds', () => {
  assert.equal(calculateBackoffDelayMs(0), 1000);
  assert.equal(calculateBackoffDelayMs(1), 2000);
  assert.equal(calculateBackoffDelayMs(3), 8000);
  assert.equal(calculateBackoffDelayMs(6), 30000);
  assert.equal(calculateBackoffDelayMs(20), 30000);
});
