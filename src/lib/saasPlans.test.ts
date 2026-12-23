import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatRemainingClock,
  getAnnualTotalUsd,
  getCallTimeLimitStatus,
  getPlanConfig,
  getPlanDisplayPrice,
  parseStoredSubscription,
} from './saasPlans.ts';

test('Starter plan enforces 45-minute call limit and transitions warning levels', () => {
  const startMs = Date.parse('2026-12-23T10:00:00.000Z');
  const startIso = new Date(startMs).toISOString();

  // 10 minutes elapsed -> 35m left, no warning
  const early = getCallTimeLimitStatus(startIso, 'free', startMs + 10 * 60_000);
  assert.equal(early.hasLimit, true);
  assert.equal(early.limitMinutes, 45);
  assert.equal(early.remainingSec, 35 * 60);
  assert.equal(early.warningLevel, 'none');
  assert.equal(early.expired, false);
  assert.equal(early.formattedRemaining, '35:00');

  // 36 minutes elapsed -> 9m left, soon warning
  const soon = getCallTimeLimitStatus(startIso, 'free', startMs + 36 * 60_000);
  assert.equal(soon.warningLevel, 'soon');
  assert.equal(soon.expired, false);

  // 41 minutes elapsed -> 4m left, final warning
  const finalWarn = getCallTimeLimitStatus(startIso, 'free', startMs + 41 * 60_000);
  assert.equal(finalWarn.warningLevel, 'final');
  assert.equal(finalWarn.expired, false);

  // 45 minutes elapsed -> expired
  const expired = getCallTimeLimitStatus(startIso, 'free', startMs + 45 * 60_000);
  assert.equal(expired.warningLevel, 'expired');
  assert.equal(expired.expired, true);
  assert.equal(expired.remainingSec, 0);
  assert.equal(expired.formattedRemaining, '00:00');
});

test('Pro and Business plans have unlimited call duration', () => {
  const startMs = Date.parse('2026-12-23T10:00:00.000Z');
  const startIso = new Date(startMs).toISOString();

  const pro = getCallTimeLimitStatus(startIso, 'pro', startMs + 180 * 60_000);
  assert.equal(pro.hasLimit, false);
  assert.equal(pro.expired, false);
  assert.equal(pro.warningLevel, 'none');
  assert.equal(pro.formattedRemaining, 'Unlimited');

  const biz = getCallTimeLimitStatus(startIso, 'business', startMs + 600 * 60_000);
  assert.equal(biz.hasLimit, false);
  assert.equal(biz.expired, false);
});

test('plan pricing helpers and stored subscription parser validate safely', () => {
  const pro = getPlanConfig('pro');
  assert.equal(getPlanDisplayPrice(pro, 'monthly'), 15);
  assert.equal(getPlanDisplayPrice(pro, 'annual'), 12);
  assert.equal(getAnnualTotalUsd(pro), 144);
  assert.equal(formatRemainingClock(3665), '1:01:05');

  const bad = parseStoredSubscription('not-json');
  assert.equal(bad.tier, 'free');

  const invalidTier = parseStoredSubscription(JSON.stringify({ tier: 'ultra' }));
  assert.equal(invalidTier.tier, 'free');

  const valid = parseStoredSubscription(
    JSON.stringify({ tier: 'pro', billingCycle: 'annual', status: 'active', updatedAt: '2026-12-23T00:00:00Z' }),
  );
  assert.equal(valid.tier, 'pro');
  assert.equal(valid.billingCycle, 'annual');
});
