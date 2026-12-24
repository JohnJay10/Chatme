import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDailyCloseReport,
  buildInvoiceFromMilestone,
  buildNewHireBrief,
  canCompleteRoutineStep,
  computeMemberLoad,
  detectVoiceLanguage,
  evaluateLivingDocs,
  evaluateScopeChangeRule,
  forecastTaskDeadlines,
  generateIncidentFollowUpDraft,
  getVisibleSilentSubmissions,
  parseVoiceTranscriptRule,
  routeDeskRequestApprover,
  searchCompanyKnowledge,
} from './phase4Workflows.ts';
import type {
  SharedDocument,
  WorkspaceChannel,
  WorkspaceMember,
  WorkspaceTask,
} from './enterpriseLogic.ts';
import type { BusinessPromise, DecisionReceipt } from './businessWorkflows.ts';

const NOW_ISO = '2026-12-24T12:00:00.000Z';

const members: WorkspaceMember[] = [
  { uid: 'u_john', displayName: 'John Jaiyeola', email: 'john@example.com', role: 'owner', status: 'active', joinedAt: NOW_ISO },
  { uid: 'u_tunde', displayName: 'Tunde Adebayo', email: 'tunde@example.com', role: 'admin', status: 'active', joinedAt: NOW_ISO },
  { uid: 'u_chidinma', displayName: 'Chidinma Okafor', email: 'chidinma@example.com', role: 'moderator', status: 'active', joinedAt: NOW_ISO },
  { uid: 'u_musa', displayName: 'Musa Ibrahim', email: 'musa@example.com', role: 'member', status: 'active', joinedAt: NOW_ISO },
];

const tasks: WorkspaceTask[] = [
  {
    id: 't1',
    workspaceId: 'ws1',
    channelId: 'ch_pub',
    title: 'Ship auth patch',
    description: 'Deploy OAuth callback fix',
    assigneeUid: 'u_tunde',
    assigneeName: 'Tunde Adebayo',
    createdByUid: 'u_john',
    dueDate: '2026-12-20',
    priority: 'high',
    status: 'in_progress',
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 't2',
    workspaceId: 'ws1',
    channelId: 'ch_pub',
    title: 'Publish API docs',
    description: 'Update endpoints guide',
    assigneeUid: 'u_tunde',
    assigneeName: 'Tunde Adebayo',
    createdByUid: 'u_john',
    dueDate: '2026-12-25',
    priority: 'medium',
    status: 'todo',
    blockedByIds: ['t1'],
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
  {
    id: 't3',
    workspaceId: 'ws1',
    channelId: 'ch_pub',
    title: 'Verify invoices',
    description: 'Close billing audit',
    assigneeUid: 'u_tunde',
    assigneeName: 'Tunde Adebayo',
    createdByUid: 'u_john',
    dueDate: '2026-12-24',
    priority: 'low',
    status: 'done',
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
];

const promises: BusinessPromise[] = [
  {
    id: 'p1',
    workspaceId: 'ws1',
    channelId: 'ch_pub',
    sourceMessageId: 'm1',
    title: 'Send supplier quote',
    promiserUid: 'u_tunde',
    promiserName: 'Tunde Adebayo',
    requesterUid: 'u_john',
    requesterName: 'John Jaiyeola',
    dueDate: '2026-12-22',
    status: 'active',
    revisions: [],
    revisionCount: 1,
    createdByUid: 'u_tunde',
    createdAt: NOW_ISO,
    updatedAt: NOW_ISO,
  },
];

const decisions: DecisionReceipt[] = [
  {
    id: 'd1',
    workspaceId: 'ws1',
    channelId: 'ch_pub',
    title: 'Auth Provider Standard',
    whatWasDecided: 'Standardize on Google OAuth for all apps',
    why: 'Reduces password reset tickets',
    linkedMessageIds: ['m1'],
    requiredSigners: ['u_john', 'u_tunde'],
    signoffs: [],
    status: 'superseded',
    keywords: ['auth', 'oauth'],
    createdByUid: 'u_john',
    createdByName: 'John Jaiyeola',
    createdAt: NOW_ISO,
  },
];

describe('Phase 4 Operations & Insights (11-17)', () => {
  it('parses multilingual voice transcripts for Pidgin, Hausa, Igbo, and Yoruba', () => {
    assert.equal(detectVoiceLanguage('Abeg make Tunde go send the report sharply'), 'pcm');
    assert.equal(detectVoiceLanguage('Don Allah Musa ya turo file gobe'), 'ha');
    assert.equal(detectVoiceLanguage('Biko Chidinma ziga invoice echi'), 'ig');
    assert.equal(detectVoiceLanguage('E jowo Tunde ranse report ọla'), 'yo');

    const draft = parseVoiceTranscriptRule({
      transcript: 'Abeg make Tunde send invoice tomorrow',
      members,
      referenceDate: '2026-12-24',
    });
    assert.equal(draft.suggestedOwnerUid, 'u_tunde');
    assert.equal(draft.suggestedDueDate, '2026-12-25');
    assert.equal(draft.language, 'pcm');
  });

  it('keeps Silent First views hidden until reveal or full completion', () => {
    const round = {
      id: 'sf1',
      workspaceId: 'ws1',
      title: 'Pricing tier',
      prompt: 'Should we raise Pro?',
      status: 'collecting' as const,
      requiredUids: ['u_john', 'u_tunde'],
      submissions: [
        { uid: 'u_john', displayName: 'John', position: 'support' as const, viewText: 'Raise by 10%', submittedAt: NOW_ISO },
      ],
      createdByUid: 'u_john',
      createdByName: 'John',
      createdAt: NOW_ISO,
    };
    const tundeView = getVisibleSilentSubmissions(round, 'u_tunde');
    assert.equal(tundeView.revealed, false);
    assert.equal(tundeView.visibleSubmissions.length, 0);
    assert.equal(tundeView.hiddenCount, 1);

    const revealedView = getVisibleSilentSubmissions({ ...round, status: 'revealed' }, 'u_tunde');
    assert.equal(revealedView.revealed, true);
    assert.equal(revealedView.visibleSubmissions.length, 1);
  });

  it('computes Load Check, Daily Close, Routine proof guard, and Request Desk routing', () => {
    const load = computeMemberLoad({ uid: 'u_tunde', displayName: 'Tunde', tasks, promises, todayIso: '2026-12-24' });
    assert.equal(load.openTasks, 2);
    assert.equal(load.openPromises, 1);
    assert.equal(load.overdueCount, 2);
    assert.equal(load.level, 'heavy');

    const close = buildDailyCloseReport({ dateIso: '2026-12-24', tasks, promises, expenses: [] });
    assert.equal(close.finishedTasks.length, 1);
    assert.equal(close.slippedTasks.length, 1);
    assert.equal(close.slippedPromises.length, 1);

    assert.equal(canCompleteRoutineStep({ proofRequired: true, proofRef: '' }, true).ok, false);
    assert.equal(canCompleteRoutineStep({ proofRequired: true, proofRef: 'receipt-123' }, true).ok, true);

    assert.equal(routeDeskRequestApprover('leave', members, 'u_musa')?.role, 'owner');
    assert.equal(routeDeskRequestApprover('supplies', members, 'u_musa')?.role, 'moderator');
  });

  it('enforces channel permissions in Ask the Company', () => {
    const channels: WorkspaceChannel[] = [
      { id: 'ch_pub', workspaceId: 'ws1', name: 'general', topic: '', kind: 'standard', disappearingTtlSec: 0, aiSummaryOptIn: true, createdBy: 'u_john', createdAt: NOW_ISO },
      { id: 'ch_priv', workspaceId: 'ws1', name: 'exec-secret', topic: '', kind: 'private', disappearingTtlSec: 0, aiSummaryOptIn: false, createdBy: 'u_john', createdAt: NOW_ISO },
    ];
    const res = searchCompanyKnowledge({
      query: 'supplier quote',
      viewerUid: 'u_musa',
      viewerRole: 'member',
      channels,
      channelMessages: {
        ch_pub: [{ id: 'm1', channelId: 'ch_pub', workspaceId: 'ws1', senderUid: 'u_john', senderName: 'John', body: 'Supplier quote approved at ₦200k', seenByUids: [], createdAt: NOW_ISO }],
        ch_priv: [{ id: 'm2', channelId: 'ch_priv', workspaceId: 'ws1', senderUid: 'u_john', senderName: 'John', body: 'Secret supplier rebate 50%', seenByUids: [], createdAt: NOW_ISO }],
      },
      decisions,
      promises,
      tasks,
    });
    assert.ok(res.citations.length >= 1);
    assert.ok(!JSON.stringify(res).includes('Secret supplier rebate'));
  });
});

describe('Phase 4 Tech Company Features (1-10)', () => {
  it('flags Living Docs when related decisions supersede them and forecasts Honest Deadlines', () => {
    const docs: SharedDocument[] = [
      { id: 'doc1', workspaceId: 'ws1', channelId: 'ch_pub', title: 'Auth Guide', fileName: 'auth.md', mimeType: 'text/markdown', currentVersion: 1, versions: [], tags: ['auth'], updatedAt: '2026-12-01T00:00:00.000Z' },
    ];
    const flags = evaluateLivingDocs({ documents: docs, decisions, shipLinks: [], reviewedAtByDocId: {} });
    assert.equal(flags[0].stale, true);

    const forecasts = forecastTaskDeadlines({ tasks, promises, todayIso: '2026-12-24' });
    const t2 = forecasts.find((f) => f.taskId === 't2');
    assert.ok(t2 && t2.riskLevel !== 'on_track');
  });

  it('spots out-of-scope requests, builds milestone invoices with proof, incident drafts, and new hire briefs', () => {
    const scope = evaluateScopeChangeRule({
      agreedScope: 'Build web checkout form and email receipt',
      requestText: 'Also add a custom mobile app and separate admin portal for agents',
      currency: 'NGN',
    });
    assert.equal(scope.isOutOfScope, true);
    assert.ok(scope.extraDays >= 2);
    assert.ok(scope.extraCostMinor > 0);

    const inv = buildInvoiceFromMilestone({
      id: 'inv1',
      invoiceSequence: 7,
      workspaceId: 'ws1',
      clientName: 'Acme Bank',
      task: tasks[2],
      proofs: [{ id: 'pr1', taskId: 't3', submittedByUid: 'u_tunde', submittedByName: 'Tunde', kind: 'link', label: 'Live URL', urlOrRef: 'https://example.com', reviewStatus: 'accepted', createdAt: NOW_ISO }],
      amountMinor: 25000000,
      currency: 'NGN',
      nowIso: NOW_ISO,
    });
    assert.equal(inv.invoiceNumber, 'INV-0007');
    assert.equal(inv.proofRefs.length, 1);

    const report = generateIncidentFollowUpDraft({
      id: 'inc1',
      workspaceId: 'ws1',
      title: 'Payment webhook delay',
      severity: 'sev1',
      status: 'resolved',
      commanderName: 'John',
      events: [{ id: 'e1', timestamp: NOW_ISO, text: 'Restarted worker', authorName: 'John' }],
      createdAt: NOW_ISO,
    });
    assert.ok(report.includes('Post-Incident Report: Payment webhook delay'));

    const brief = buildNewHireBrief({
      members,
      decisions,
      tasks,
      documents: [],
    });
    assert.equal(brief.keyPeople.length, 4);
    assert.equal(brief.openWork.length, 2);
  });
});
