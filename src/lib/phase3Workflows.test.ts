import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyHandoverReassignments,
  buildClientSafeSnapshot,
  buildHandoverChecklist,
  canMarkPaymentSuccessOffline,
  enqueueOfflineItem,
  formatPortalExpiryLabel,
  formatSmsFallbackDraft,
  getQueuedCountSummary,
  isPortalTokenActive,
  markQueueItemFailed,
  markQueueItemSyncing,
  removeQueueItem,
  validateHandoverAssignments,
} from './phase3Workflows.ts';
import type { ApprovalRequest, SharedDocument, WorkspaceTask } from './enterpriseLogic.ts';
import type { BusinessPromise, DecisionReceipt } from './businessWorkflows.ts';
import type { ExpenseRequest } from './phase2Workflows.ts';

const NOW_ISO = '2026-12-24T10:00:00.000Z';

const basePromise: BusinessPromise = {
  id: 'prm_1',
  workspaceId: 'ws_1',
  channelId: 'ch_1',
  sourceMessageId: 'm_1',
  title: 'Send board slides',
  promiserUid: 'u_ada',
  promiserName: 'Ada',
  requesterUid: 'u_john',
  requesterName: 'John',
  dueDate: '2026-12-28',
  status: 'active',
  revisions: [],
  revisionCount: 0,
  createdByUid: 'u_ada',
  createdAt: NOW_ISO,
  updatedAt: NOW_ISO,
};

const baseTask: WorkspaceTask = {
  id: 'task_1',
  workspaceId: 'ws_1',
  title: 'Complete KYC milestone',
  description: 'Internal secret note: negotiate vendor fee',
  assigneeUid: 'u_ada',
  assigneeName: 'Ada',
  createdByUid: 'u_john',
  dueDate: '2026-12-30',
  priority: 'high',
  status: 'in_progress',
  createdAt: NOW_ISO,
  updatedAt: NOW_ISO,
};

const baseDecision: DecisionReceipt = {
  id: 'dec_1',
  workspaceId: 'ws_1',
  channelId: 'ch_1',
  title: 'Select cloud region',
  whatWasDecided: 'Use europe-west1',
  why: 'Low latency',
  linkedMessageIds: ['m_2'],
  requiredSigners: ['u_ada', 'u_john'],
  signoffs: [{ uid: 'u_john', displayName: 'John', vote: 'agreed', signedAt: NOW_ISO }],
  status: 'awaiting_signoff',
  keywords: ['cloud', 'region'],
  createdByUid: 'u_john',
  createdByName: 'John',
  createdAt: NOW_ISO,
};

const baseApproval: ApprovalRequest = {
  id: 'appr_1',
  workspaceId: 'ws_1',
  subject: 'Q1 Budget',
  details: 'Internal finance notes',
  requesterUid: 'u_john',
  requesterName: 'John',
  approverUid: 'u_ada',
  approverName: 'Ada',
  status: 'pending',
  auditTrail: [],
  createdAt: NOW_ISO,
  updatedAt: NOW_ISO,
};

const baseExpense: ExpenseRequest = {
  id: 'exp_1',
  workspaceId: 'ws_1',
  channelId: 'ch_1',
  title: 'Vendor retainer',
  vendor: 'Cloud Ltd',
  category: 'Infrastructure',
  justification: 'Internal negotiation note do not leak',
  amountMinor: 5000000,
  currency: 'NGN',
  requesterUid: 'u_john',
  requesterName: 'John',
  approverUid: 'u_ada',
  approverName: 'Ada',
  status: 'approved',
  verificationMode: 'unverified',
  paymentEvents: [
    {
      id: 'pe_1',
      actorUidOrSystem: 'u_john',
      actorName: 'John',
      event: 'requested',
      detail: 'Internal audit event',
      createdAt: NOW_ISO,
    },
  ],
  createdAt: NOW_ISO,
  updatedAt: NOW_ISO,
};

const baseDoc: SharedDocument = {
  id: 'doc_1',
  workspaceId: 'ws_1',
  channelId: 'ch_1',
  title: 'Launch Playbook',
  fileName: 'launch-playbook-v2.pdf',
  mimeType: 'application/pdf',
  currentVersion: 2,
  tags: ['launch'],
  versions: [],
  updatedAt: NOW_ISO,
};

describe('Handover Mode', () => {
  it('collects open promises, tasks, decision sign-offs, approvals, and expenses for departing member', () => {
    const items = buildHandoverChecklist({
      leavingUid: 'u_ada',
      leavingName: 'Ada',
      promises: [basePromise, { ...basePromise, id: 'prm_done', status: 'fulfilled' }],
      tasks: [baseTask, { ...baseTask, id: 'task_done', status: 'done' }],
      decisions: [baseDecision],
      approvals: [baseApproval],
      expenses: [baseExpense],
    });
    assert.equal(items.length, 5);
    assert.deepEqual(
      items.map((i) => i.kind).sort(),
      ['approval', 'decision', 'expense', 'promise', 'task'],
    );
  });

  it('rejects missing owners or self-assignment', () => {
    const items = buildHandoverChecklist({
      leavingUid: 'u_ada',
      leavingName: 'Ada',
      promises: [basePromise],
      tasks: [],
      decisions: [],
      approvals: [],
      expenses: [],
    });
    assert.equal(validateHandoverAssignments(items, 'u_ada').ok, false);
    assert.equal(
      validateHandoverAssignments(
        [{ ...items[0], assignedToUid: 'u_ada', assignedToName: 'Ada' }],
        'u_ada',
      ).ok,
      false,
    );
    assert.equal(
      validateHandoverAssignments(
        [{ ...items[0], assignedToUid: 'u_tolu', assignedToName: 'Tolu' }],
        'u_ada',
      ).ok,
      true,
    );
  });

  it('reassigns ownership across all entity types cleanly', () => {
    const checklist = buildHandoverChecklist({
      leavingUid: 'u_ada',
      leavingName: 'Ada',
      promises: [basePromise],
      tasks: [baseTask],
      decisions: [baseDecision],
      approvals: [baseApproval],
      expenses: [baseExpense],
    }).map((i) => ({ ...i, assignedToUid: 'u_tolu', assignedToName: 'Tolu' }));

    const next = applyHandoverReassignments({
      leavingUid: 'u_ada',
      items: checklist,
      promises: [basePromise],
      tasks: [baseTask],
      decisions: [baseDecision],
      approvals: [baseApproval],
      expenses: [baseExpense],
      nowIso: NOW_ISO,
    });

    assert.equal(next.promises[0].promiserUid, 'u_tolu');
    assert.equal(next.tasks[0].assigneeUid, 'u_tolu');
    assert.ok(next.decisions[0].requiredSigners.includes('u_tolu'));
    assert.ok(!next.decisions[0].requiredSigners.includes('u_ada'));
    assert.equal(next.approvals[0].approverUid, 'u_tolu');
    assert.equal(next.expenses[0].approverUid, 'u_tolu');
    assert.equal(next.summary.length, 5);
  });
});

describe('Client Window', () => {
  it('strictly excludes internal notes, unapproved items, and unverified paid claims', () => {
    const unverifiedPaid: ExpenseRequest = {
      ...baseExpense,
      id: 'exp_unverified',
      status: 'paid',
      verificationMode: 'unverified',
    };
    const requestedDraft: ExpenseRequest = {
      ...baseExpense,
      id: 'exp_draft',
      status: 'requested',
    };
    const verifiedPaid: ExpenseRequest = {
      ...baseExpense,
      id: 'exp_verified',
      status: 'paid',
      verificationMode: 'verified_api',
    };
    const snapshot = buildClientSafeSnapshot({
      workspaceName: 'Lagos Fintech HQ',
      clientName: 'Acme Bank',
      projectTitle: 'Q1 Rollout',
      tasks: [baseTask, { ...baseTask, id: 'task_internal', title: 'Internal salary review' }],
      documents: [baseDoc, { ...baseDoc, id: 'doc_internal', title: 'Board Secret' }],
      expenses: [baseExpense, unverifiedPaid, requestedDraft, verifiedPaid],
      approvedTaskIds: ['task_1'],
      approvedDocIds: ['doc_1'],
      approvedExpenseIds: ['exp_1', 'exp_unverified', 'exp_draft', 'exp_verified'],
      nowIso: NOW_ISO,
    });

    assert.equal(snapshot.milestones.length, 1);
    assert.equal(snapshot.milestones[0].title, 'Complete KYC milestone');
    assert.equal(snapshot.files.length, 1);
    assert.equal(snapshot.payments.length, 2);
    const serialized = JSON.stringify(snapshot);
    assert.ok(!serialized.includes('Internal secret note'));
    assert.ok(!serialized.includes('Internal negotiation note'));
    assert.ok(!serialized.includes('Internal audit event'));
    assert.ok(!serialized.includes('Internal salary review'));
    assert.ok(!serialized.includes('Board Secret'));
    assert.ok(!serialized.includes('exp_unverified'));
    assert.ok(!serialized.includes('exp_draft'));
  });

  it('enforces portal revocation and expiry accurately', () => {
    const nowMs = Date.parse(NOW_ISO);
    assert.equal(isPortalTokenActive({ revoked: false, expiresAt: '2026-12-30T00:00:00.000Z' }, nowMs), true);
    assert.equal(isPortalTokenActive({ revoked: true, expiresAt: '2026-12-30T00:00:00.000Z' }, nowMs), false);
    assert.equal(isPortalTokenActive({ revoked: false, expiresAt: '2026-12-20T00:00:00.000Z' }, nowMs), false);
    assert.equal(formatPortalExpiryLabel({ revoked: true }, nowMs), 'Revoked');
    assert.equal(formatPortalExpiryLabel({ revoked: false, expiresAt: '2026-12-20T00:00:00.000Z' }, nowMs), 'Expired');
  });
});

describe('Bad Network Mode', () => {
  it('enqueues idempotently, tracks attempts/failures, and removes synced items', () => {
    let queue = enqueueOfflineItem([], {
      clientId: 'q_1',
      kind: 'channel_message',
      label: 'Message in #general',
      summary: 'Sending update',
      channelId: 'ch_1',
      payload: { body: 'Sending update' },
      createdAt: NOW_ISO,
    });
    // Duplicate clientId is ignored
    queue = enqueueOfflineItem(queue, {
      clientId: 'q_1',
      kind: 'channel_message',
      label: 'Message in #general',
      summary: 'Sending update',
      channelId: 'ch_1',
      payload: { body: 'Sending update' },
      createdAt: NOW_ISO,
    });
    assert.equal(queue.length, 1);

    queue = markQueueItemSyncing(queue, 'q_1');
    assert.equal(queue[0].status, 'syncing');
    assert.equal(queue[0].attempts, 1);

    queue = markQueueItemFailed(queue, 'q_1', 'Offline');
    assert.deepEqual(getQueuedCountSummary(queue), { total: 1, queued: 0, failed: 1 });

    queue = removeQueueItem(queue, 'q_1');
    assert.deepEqual(getQueuedCountSummary(queue), { total: 0, queued: 0, failed: 0 });
  });

  it('never allows marking payments successful offline and formats SMS drafts cleanly', () => {
    assert.equal(canMarkPaymentSuccessOffline(), false);
    const safety = formatSmsFallbackDraft({
      workspaceName: 'Lagos Fintech HQ',
      senderName: 'John',
      urgency: 'safety',
      message: 'Power outage at Ikeja branch',
    });
    assert.ok(safety.startsWith('[SAFETY] Lagos Fintech HQ:'));
    assert.ok(safety.length <= 300);
  });
});
