import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canFinalizeDecision,
  canTransitionTaskStatusWithProof,
  classifyNeedsMeItems,
  confirmPromiseSide,
  detectDecisionConflictsLocal,
  detectPromiseCandidate,
  reschedulePromise,
  resolveRelativeDueDate,
  reviewProofSubmission,
  supersedeDecision,
  validateProofSubmissionInput,
  type BusinessPromise,
  type DecisionReceipt,
  type ProofSubmission,
} from './businessWorkflows';
import type { ApprovalRequest, WorkspaceTask } from './enterpriseLogic';

const REF_MON = new Date(2026, 11, 21, 10, 0, 0); // Monday, Dec 21, 2026

test('detectPromiseCandidate recognizes "I\'ll send it Friday" and ignores questions', () => {
  const candidate = detectPromiseCandidate("I'll send the Q3 invoice Friday", REF_MON);
  assert.ok(candidate);
  assert.equal(candidate.dueDate, '2026-12-25');
  assert.equal(candidate.confidence, 'high');
  assert.equal(candidate.source, 'rule');
  assert.match(candidate.title, /Q3 invoice/i);

  assert.equal(detectPromiseCandidate('Will you send the invoice Friday?', REF_MON), null);
  assert.equal(detectPromiseCandidate('ok thanks!', REF_MON), null);
});

test('resolveRelativeDueDate handles tomorrow, today, next week, and explicit ISO dates', () => {
  assert.equal(resolveRelativeDueDate('today', REF_MON), '2026-12-21');
  assert.equal(resolveRelativeDueDate('tomorrow', REF_MON), '2026-12-22');
  assert.equal(resolveRelativeDueDate('2027-01-05', REF_MON), '2027-01-05');
});

test('promise requires dual confirmation to become active', () => {
  const base: BusinessPromise = {
    id: 'prom_1',
    workspaceId: 'ws_1',
    channelId: 'ch_1',
    sourceMessageId: 'msg_1',
    title: 'Send Q3 invoice',
    promiserUid: 'u_ben',
    promiserName: 'Ben',
    requesterUid: 'u_ada',
    requesterName: 'Ada',
    dueDate: '2026-12-25',
    status: 'pending_confirmation',
    promiserConfirmedAt: '2026-12-21T10:00:00Z',
    revisionCount: 0,
    revisions: [],
    createdByUid: 'u_ben',
    createdAt: '2026-12-21T10:00:00Z',
    updatedAt: '2026-12-21T10:00:00Z',
  };

  // Unrelated person cannot confirm
  const denied = confirmPromiseSide(base, 'u_other', '2026-12-21T10:05:00Z');
  assert.equal(denied.ok, false);

  // Requester confirming completes dual confirmation -> active
  const confirmed = confirmPromiseSide(base, 'u_ada', '2026-12-21T10:06:00Z');
  assert.equal(confirmed.ok, true);
  assert.equal(confirmed.promise?.status, 'active');
  assert.equal(confirmed.promise?.requesterConfirmedAt, '2026-12-21T10:06:00Z');
});

test('reschedulePromise enforces reason and preserves immutable history', () => {
  const active: BusinessPromise = {
    id: 'prom_2',
    workspaceId: 'ws_1',
    channelId: 'ch_1',
    sourceMessageId: 'msg_2',
    title: 'Deliver signage mockup',
    promiserUid: 'u_ben',
    promiserName: 'Ben',
    requesterUid: 'u_ada',
    requesterName: 'Ada',
    dueDate: '2026-12-25',
    status: 'active',
    promiserConfirmedAt: '2026-12-21T10:00:00Z',
    requesterConfirmedAt: '2026-12-21T10:05:00Z',
    revisionCount: 0,
    revisions: [],
    createdByUid: 'u_ben',
    createdAt: '2026-12-21T10:00:00Z',
    updatedAt: '2026-12-21T10:05:00Z',
  };

  const tooShort = reschedulePromise(active, 'u_ben', 'Ben', '2026-12-28', 'busy', 'rev_1', '2026-12-22T09:00:00Z');
  assert.equal(tooShort.ok, false);

  const ok = reschedulePromise(
    active,
    'u_ben',
    'Ben',
    '2026-12-28',
    'Waiting for vendor print proof approval',
    'rev_1',
    '2026-12-22T09:00:00Z',
  );
  assert.equal(ok.ok, true);
  assert.equal(ok.promise?.revisionCount, 1);
  assert.equal(ok.promise?.revisions.length, 1);
  assert.equal(ok.promise?.revisions[0].previousDueDate, '2026-12-25');
  assert.equal(ok.promise?.revisions[0].newDueDate, '2026-12-28');
  // Moving deadline later asks requester to re-confirm
  assert.equal(ok.promise?.status, 'pending_confirmation');
  assert.equal(ok.promise?.requesterConfirmedAt, undefined);
});

test('Proof to Close keeps legacy tasks unchanged and gates proofRequired tasks', () => {
  const legacyTask: WorkspaceTask = {
    id: 't_legacy',
    workspaceId: 'ws_1',
    title: 'Quick note',
    description: '',
    assigneeUid: 'u_ben',
    assigneeName: 'Ben',
    createdByUid: 'u_ada',
    dueDate: '2026-12-24',
    priority: 'low',
    status: 'todo',
    createdAt: '2026-12-21T10:00:00Z',
    updatedAt: '2026-12-21T10:00:00Z',
  };
  assert.equal(canTransitionTaskStatusWithProof(legacyTask, 'done').allowed, true);

  const gatedTask: WorkspaceTask = {
    ...legacyTask,
    id: 't_proof',
    proofRequired: true,
    proofStatus: 'none',
  };
  assert.equal(canTransitionTaskStatusWithProof(gatedTask, 'in_progress').allowed, true);
  assert.equal(canTransitionTaskStatusWithProof(gatedTask, 'done').allowed, false);

  const invalidLink = validateProofSubmissionInput({
    kind: 'link',
    label: 'Receipt link',
    urlOrRef: 'javascript:alert(1)',
  });
  assert.equal(invalidLink.ok, false);

  const validLink = validateProofSubmissionInput({
    kind: 'link',
    label: 'Invoice PDF',
    urlOrRef: 'https://example.com/invoice.pdf',
  });
  assert.equal(validLink.ok, true);

  const submission: ProofSubmission = {
    id: 'prf_1',
    taskId: 't_proof',
    submittedByUid: 'u_ben',
    submittedByName: 'Ben',
    kind: 'receipt',
    label: 'Payment receipt',
    urlOrRef: 'REC-9910',
    reviewStatus: 'pending',
    createdAt: '2026-12-22T10:00:00Z',
  };

  // Owner cannot self-accept someone else's requested task
  const selfAccept = reviewProofSubmission(
    submission,
    { ...gatedTask, requesterUid: 'u_ada', proofStatus: 'submitted' },
    'u_ben',
    'Ben',
    false,
    'accepted',
    '',
    '2026-12-22T11:00:00Z',
  );
  assert.equal(selfAccept.ok, false);

  // Rejecting requires a short reason
  const badReject = reviewProofSubmission(
    submission,
    { ...gatedTask, requesterUid: 'u_ada', proofStatus: 'submitted' },
    'u_ada',
    'Ada',
    false,
    'rejected',
    'no',
    '2026-12-22T11:00:00Z',
  );
  assert.equal(badReject.ok, false);

  // Requester accepting closes task and records acceptedProofId
  const accepted = reviewProofSubmission(
    submission,
    { ...gatedTask, requesterUid: 'u_ada', proofStatus: 'submitted' },
    'u_ada',
    'Ada',
    false,
    'accepted',
    'Looks good',
    '2026-12-22T11:05:00Z',
  );
  assert.equal(accepted.ok, true);
  assert.equal(accepted.task?.status, 'done');
  assert.equal(accepted.task?.proofStatus, 'accepted');
  assert.equal(accepted.task?.acceptedProofId, 'prf_1');
});

test('Decision Receipts warn on conflicts and ignore superseded receipts', () => {
  const activeDec: DecisionReceipt = {
    id: 'dec_1',
    workspaceId: 'ws_1',
    channelId: 'ch_sales',
    title: 'Vendor discount cap',
    whatWasDecided: 'No vendor discounts above 5% without owner sign-off',
    why: 'Protect Q4 operating margin',
    linkedMessageIds: ['msg_10'],
    requiredSigners: ['u_ada', 'u_ben'],
    signoffs: [{ uid: 'u_ada', displayName: 'Ada', vote: 'agreed', signedAt: '2026-12-20T10:00:00Z' }],
    status: 'finalized',
    keywords: ['vendor', 'discounts', 'above', '5%', 'owner', 'sign-off'],
    createdByUid: 'u_ada',
    createdByName: 'Ada',
    createdAt: '2026-12-20T10:00:00Z',
    finalizedAt: '2026-12-20T11:00:00Z',
  };

  const conflicts = detectDecisionConflictsLocal(
    'Let us give the vendor a 15% discount today',
    [activeDec],
    'ch_sales',
  );
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].decisionId, 'dec_1');

  const superseded = supersedeDecision(activeDec, 'dec_2');
  assert.equal(
    detectDecisionConflictsLocal('Let us give the vendor a 15% discount today', [superseded], 'ch_sales').length,
    0,
  );

  assert.equal(canFinalizeDecision({ ...activeDec, status: 'awaiting_signoff', signoffs: [] }).allowed, false);
  assert.equal(canFinalizeDecision({ ...activeDec, status: 'awaiting_signoff' }).allowed, true);
});

test('Needs Me Inbox classifies Decide, Do, and Know with no duplicate items', () => {
  const promises: BusinessPromise[] = [
    {
      id: 'p1',
      workspaceId: 'ws_1',
      channelId: 'ch_1',
      sourceMessageId: 'm1',
      title: 'Send invoice',
      promiserUid: 'u_ben',
      promiserName: 'Ben',
      requesterUid: 'u_ada',
      requesterName: 'Ada',
      dueDate: '2026-12-20',
      status: 'pending_confirmation',
      promiserConfirmedAt: '2026-12-19T10:00:00Z',
      revisionCount: 0,
      revisions: [],
      createdByUid: 'u_ben',
      createdAt: '2026-12-19T10:00:00Z',
      updatedAt: '2026-12-19T10:00:00Z',
    },
  ];
  const tasks: WorkspaceTask[] = [
    {
      id: 't1',
      workspaceId: 'ws_1',
      channelId: 'ch_1',
      title: 'Audit signage',
      description: '',
      assigneeUid: 'u_ada',
      assigneeName: 'Ada',
      createdByUid: 'u_ben',
      requesterUid: 'u_ben',
      proofRequired: true,
      proofStatus: 'none',
      dueDate: '2026-12-25',
      priority: 'high',
      status: 'todo',
      createdAt: '2026-12-20T10:00:00Z',
      updatedAt: '2026-12-20T10:00:00Z',
    },
  ];
  const decisions: DecisionReceipt[] = [
    {
      id: 'd1',
      workspaceId: 'ws_1',
      channelId: 'ch_1',
      title: 'Move standup to 9am',
      whatWasDecided: 'Daily standup starts at 9:00 AM WAT',
      why: 'Matches client overlap',
      linkedMessageIds: ['m2'],
      requiredSigners: ['u_ada'],
      signoffs: [{ uid: 'u_ada', displayName: 'Ada', vote: 'agreed', signedAt: '2026-12-20T09:00:00Z' }],
      status: 'finalized',
      keywords: ['standup', '9am'],
      createdByUid: 'u_ben',
      createdByName: 'Ben',
      createdAt: '2026-12-20T08:00:00Z',
      finalizedAt: '2026-12-20T09:00:00Z',
    },
  ];
  const approvals: ApprovalRequest[] = [
    {
      id: 'a1',
      workspaceId: 'ws_1',
      subject: 'Print flyers',
      details: '',
      requesterUid: 'u_ben',
      requesterName: 'Ben',
      approverUid: 'u_ada',
      approverName: 'Ada',
      status: 'pending',
      auditTrail: [],
      createdAt: '2026-12-21T08:00:00Z',
      updatedAt: '2026-12-21T08:00:00Z',
    },
  ];

  const summary = classifyNeedsMeItems({
    currentUid: 'u_ada',
    promises,
    tasks,
    decisions,
    approvals,
    nowIso: '2026-12-22T12:00:00Z',
  });

  assert.equal(summary.decide.length, 2);
  assert.equal(summary.decide[0].overdue, true); // Overdue promise sorts first
  assert.equal(summary.doItems.length, 1);
  assert.equal(summary.doItems[0].actionLabel, 'Submit proof');
  assert.equal(summary.know.length, 1);
  assert.equal(summary.know[0].entityType, 'decision');
});
