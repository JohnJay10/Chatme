import test from 'node:test';
import assert from 'node:assert/strict';
import type { WorkspaceTask } from './enterpriseLogic.ts';
import {
  applyExpenseApproval,
  applyVerifiedExpensePayment,
  canRoleApproveExpense,
  computeRippleAlerts,
  consumeUrgencySlot,
  DEFAULT_ROLE_EXPENSE_LIMITS,
  draftRippleUpdateMessage,
  formatExpenseAmount,
  getIsoWeekKey,
  parseAmountToMinor,
  startExpenseCheckout,
  type ExpenseRequest,
} from './phase2Workflows.ts';

function makeTask(overrides: Partial<WorkspaceTask>): WorkspaceTask {
  return {
    id: overrides.id || 't1',
    workspaceId: 'ws1',
    channelId: overrides.channelId || 'ch1',
    title: overrides.title || 'Task',
    description: '',
    assigneeUid: overrides.assigneeUid || 'u1',
    assigneeName: overrides.assigneeName || 'Ada',
    createdByUid: 'u1',
    dueDate: overrides.dueDate || '2026-12-20',
    priority: 'medium',
    status: overrides.status || 'todo',
    blockedByIds: overrides.blockedByIds,
    createdAt: '2026-12-10T00:00:00Z',
    updatedAt: '2026-12-10T00:00:00Z',
  };
}

test('computeRippleAlerts detects transitive downstream impact and handles cycles safely', () => {
  const tasks: WorkspaceTask[] = [
    makeTask({ id: 'a', title: 'Approve budget', assigneeName: 'Ada', dueDate: '2026-12-18', blockedByIds: ['c'] }),
    makeTask({ id: 'b', title: 'Book venue', assigneeName: 'Ben', dueDate: '2026-12-26', blockedByIds: ['a'] }),
    makeTask({ id: 'c', title: 'Send invites', assigneeName: 'Chidi', dueDate: '2026-12-28', blockedByIds: ['b'] }),
    makeTask({ id: 'doneTask', title: 'Completed task', assigneeName: 'Dora', dueDate: '2026-12-15', status: 'done' }),
    makeTask({ id: 'afterDone', title: 'Unblocked', assigneeName: 'Eva', dueDate: '2026-12-30', blockedByIds: ['doneTask'] }),
  ];

  const alerts = computeRippleAlerts(tasks, [], '2026-12-24T10:00:00Z');
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].blockerTaskId, 'a');
  assert.equal(alerts[0].daysLate, 6);
  assert.deepEqual(
    alerts[0].affectedTasks.map((t) => t.taskId),
    ['b', 'c'],
  );
  const draft = draftRippleUpdateMessage(alerts[0]);
  assert.match(draft, /Approve budget/);
  assert.match(draft, /Book venue/);
  assert.match(draft, /Ben, Chidi/);
});

test('parseAmountToMinor and formatExpenseAmount handle NGN and USD accurately', () => {
  assert.equal(parseAmountToMinor('85,000'), 8_500_000);
  assert.equal(parseAmountToMinor('12.50'), 1_250);
  assert.equal(parseAmountToMinor('0'), null);
  assert.equal(parseAmountToMinor('-500'), null);
  assert.equal(parseAmountToMinor('10.999'), null);
  assert.match(formatExpenseAmount(8_500_000, 'NGN'), /85,000/);
  assert.match(formatExpenseAmount(1_250, 'USD'), /12\.50/);
});

test('Money in Chat enforces role approval limits and requires server verification before paid', () => {
  const baseExpense: ExpenseRequest = {
    id: 'exp1',
    workspaceId: 'ws1',
    channelId: 'ch1',
    title: 'Diesel refill',
    vendor: 'TotalEnergies',
    category: 'Operations',
    justification: 'Office backup generator',
    amountMinor: 25_000_000, // ₦250,000
    currency: 'NGN',
    requesterUid: 'u_member',
    requesterName: 'Chidi',
    approverUid: 'u_admin',
    approverName: 'Tunde',
    status: 'requested',
    verificationMode: 'unverified',
    paymentEvents: [],
    createdAt: '2026-12-20T09:00:00Z',
    updatedAt: '2026-12-20T09:00:00Z',
  };

  // Member and Moderator limits are below ₦250,000
  assert.equal(canRoleApproveExpense('member', baseExpense.amountMinor, 'NGN').allowed, false);
  assert.equal(canRoleApproveExpense('moderator', baseExpense.amountMinor, 'NGN').allowed, false);
  assert.equal(canRoleApproveExpense('admin', baseExpense.amountMinor, 'NGN').allowed, true);
  assert.equal(canRoleApproveExpense('owner', 999_999_999, 'NGN').allowed, true);

  // Moderator cannot approve
  const deniedMod = applyExpenseApproval(
    baseExpense,
    'u_mod',
    'Mod',
    'moderator',
    'approved',
    '',
    DEFAULT_ROLE_EXPENSE_LIMITS,
    '2026-12-20T10:00:00Z',
    'ev1',
  );
  assert.equal(deniedMod.ok, false);

  // Admin approves
  const approved = applyExpenseApproval(
    baseExpense,
    'u_admin',
    'Tunde',
    'admin',
    'approved',
    'Approved for HQ generator',
    DEFAULT_ROLE_EXPENSE_LIMITS,
    '2026-12-20T10:00:00Z',
    'ev2',
  );
  assert.equal(approved.ok, true);
  assert.equal(approved.expense?.status, 'approved');

  // Cannot skip directly to paid without matching verification
  const started = startExpenseCheckout(
    approved.expense!,
    'chme-exp1-123',
    'u_admin',
    'Tunde',
    '2026-12-20T10:05:00Z',
    'ev3',
  );
  assert.equal(started.ok, true);
  assert.equal(started.expense?.status, 'pending_verification');

  const unverified = applyVerifiedExpensePayment(
    started.expense!,
    {
      verified: false,
      txRef: 'chme-exp1-123',
      amountMinor: 25_000_000,
      currency: 'NGN',
      mode: 'verified_api',
    },
    '2026-12-20T10:06:00Z',
    'ev4',
  );
  assert.equal(unverified.expense?.status, 'pending_verification');

  const shortAmount = applyVerifiedExpensePayment(
    started.expense!,
    {
      verified: true,
      txRef: 'chme-exp1-123',
      amountMinor: 10_000_000,
      currency: 'NGN',
      mode: 'verified_api',
    },
    '2026-12-20T10:07:00Z',
    'ev5',
  );
  assert.equal(shortAmount.ok, false);

  const verified = applyVerifiedExpensePayment(
    started.expense!,
    {
      verified: true,
      txRef: 'chme-exp1-123',
      transactionId: 'flw-9988',
      amountMinor: 25_000_000,
      currency: 'NGN',
      mode: 'verified_api',
    },
    '2026-12-20T10:08:00Z',
    'ev6',
  );
  assert.equal(verified.ok, true);
  assert.equal(verified.expense?.status, 'paid');
  assert.equal(verified.expense?.verificationMode, 'verified_api');

  // Terminal state lock
  const reverify = applyVerifiedExpensePayment(
    verified.expense!,
    {
      verified: true,
      txRef: 'chme-exp1-123',
      amountMinor: 25_000_000,
      currency: 'NGN',
      mode: 'verified_webhook',
    },
    '2026-12-20T10:09:00Z',
    'ev7',
  );
  assert.equal(reverify.ok, false);
});

test('Urgency Budget limits standard urgent alerts per week while Safety Emergency stays unlimited', () => {
  const monday = new Date('2026-12-21T08:00:00Z');
  const nextMonday = new Date('2026-12-28T08:00:00Z');
  assert.notEqual(getIsoWeekKey(monday), getIsoWeekKey(nextMonday));

  let counter = null;
  for (let i = 0; i < 3; i += 1) {
    const res = consumeUrgencySlot(counter, 'u1', 'urgent', 3, monday);
    assert.equal(res.allowed, true);
    counter = res.counter!;
  }
  const blocked = consumeUrgencySlot(counter, 'u1', 'urgent', 3, monday);
  assert.equal(blocked.allowed, false);
  assert.match(blocked.error || '', /3\/3/);

  // Safety emergency always bypasses quota
  const safety = consumeUrgencySlot(counter, 'u1', 'safety', 3, monday);
  assert.equal(safety.allowed, true);
  assert.equal(safety.counter?.safetyBypassCount, 1);

  // Next week resets cleanly
  const reset = consumeUrgencySlot(safety.counter, 'u1', 'urgent', 3, nextMonday);
  assert.equal(reset.allowed, true);
  assert.equal(reset.counter?.usedCount, 1);
});
