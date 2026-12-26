import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDepartmentToWorkspace,
  addDocumentVersion,
  addTeamToWorkspace,
  buildGoogleCalendarUrl,
  buildMeetingIcsContent,
  buildMeetingJoinUrl,
  buildNdpaExportPayload,
  buildWorkspaceMemberRecord,
  canDecideApproval,
  canDeleteMessageUnderCompliance,
  canEditSharedDocument,
  canMemberAssignRole,
  canMemberManageAdmins,
  canMemberManageWorkspace,
  canMemberPostInChannel,
  computeDisappearingExpiryIso,
  computeMeetingGridClass,
  computeTeamProgress,
  countThreadRepliesByParent,
  countUnreadTeamAlerts,
  doesMeetingBelongToTeam,
  encodeTeamLiveEvent,
  evaluateFocusRouting,
  foldTeamLiveEvents,
  formatMeetingCode,
  formatMeetingDuration,
  formatTeamCallModeLabel,
  hubTabForAlertKind,
  generateScopedApiKeyMaterial,
  getAnnouncementReadAnalytics,
  getDueFollowUpReminders,
  getDueScheduledMessages,
  getMeetingJoinWindowStatus,
  getSharedDocumentPreviewKind,
  getThreadReplies,
  inferMimeTypeFromFileName,
  isAlertUnreadForUser,
  isMemberAccessActive,
  isMessageExpiredByTimer,
  isTeamLiveEventMessage,
  parseSlashCommand,
  parseTeamLiveEvent,
  resolveJoinedParticipantUids,
  searchSharedDocuments,
  toggleMemberInTeam,
  toggleTeamPollVote,
  upsertById,
  type ChannelMessage,
  type FocusModeSettings,
  type TeamActivityAlert,
  type TeamPoll,
  type Workspace,
  type WorkspaceChannel,
  type WorkspaceMember,
  type WorkspaceTask,
} from './enterpriseLogic';
import { buildEmptyEnterpriseState } from './enterpriseSeed';
import {
  computeKeyFingerprint,
  decryptDirectMessage,
  encryptDirectMessage,
  generateIdentityKeyPair,
  hashPinWithSalt,
  verifyPinAgainstHash,
} from './e2ee';

test('guest expiration disables access automatically once expiresAt passes', () => {
  const pastGuest: WorkspaceMember = {
    uid: 'g1',
    displayName: 'Guest Auditor',
    email: 'guest@example.com',
    role: 'guest',
    joinedAt: '2026-01-01T00:00:00.000Z',
    expiresAt: '2026-01-05T00:00:00.000Z',
    status: 'active',
  };
  assert.equal(isMemberAccessActive(pastGuest, Date.parse('2026-01-04T00:00:00.000Z')), true);
  assert.equal(isMemberAccessActive(pastGuest, Date.parse('2026-01-06T00:00:00.000Z')), false);
});

test('announcement channels restrict posting to owner, admin, and moderator roles', () => {
  const announcementChannel: WorkspaceChannel = {
    id: 'c1',
    workspaceId: 'w1',
    name: 'announcements',
    topic: 'Updates',
    kind: 'announcement',
    disappearingTtlSec: 0,
    aiSummaryOptIn: true,
    createdBy: 'u1',
    createdAt: '2026-01-01T00:00:00.000Z',
  };
  const member: WorkspaceMember = {
    uid: 'u2',
    displayName: 'Musa',
    email: 'm@example.com',
    role: 'member',
    joinedAt: '2026-01-01T00:00:00.000Z',
    status: 'active',
  };
  const mod: WorkspaceMember = { ...member, uid: 'u3', role: 'moderator' };
  const admin: WorkspaceMember = { ...member, uid: 'u4', role: 'admin' };

  assert.equal(canMemberPostInChannel(member, announcementChannel), false);
  assert.equal(canMemberPostInChannel(mod, announcementChannel), true);
  assert.equal(canMemberPostInChannel(admin, announcementChannel), true);
  assert.equal(canMemberManageWorkspace(mod), false);
  assert.equal(canMemberManageWorkspace(admin), true);
});

test('announcement read analytics and thread replies calculate accurately', () => {
  const members: WorkspaceMember[] = [
    { uid: 'u1', displayName: 'John', email: 'j@e.com', role: 'owner', joinedAt: '2026-01-01T00:00:00Z', status: 'active' },
    { uid: 'u2', displayName: 'Tunde', email: 't@e.com', role: 'admin', joinedAt: '2026-01-01T00:00:00Z', status: 'active' },
    { uid: 'u3', displayName: 'Musa', email: 'm@e.com', role: 'member', joinedAt: '2026-01-01T00:00:00Z', status: 'active' },
  ];
  const msgs: ChannelMessage[] = [
    {
      id: 'm1',
      channelId: 'c1',
      workspaceId: 'w1',
      senderUid: 'u1',
      senderName: 'John',
      body: 'Policy update',
      seenByUids: ['u1', 'u2'],
      createdAt: '2026-01-01T10:00:00Z',
    },
    {
      id: 'm2',
      channelId: 'c1',
      workspaceId: 'w1',
      senderUid: 'u2',
      senderName: 'Tunde',
      parentMessageId: 'm1',
      body: 'Noted!',
      seenByUids: ['u2'],
      createdAt: '2026-01-01T10:05:00Z',
    },
  ];
  const analytics = getAnnouncementReadAnalytics(msgs[0], members);
  assert.equal(analytics.seenCount, 2);
  assert.equal(analytics.totalMembers, 3);
  assert.equal(analytics.readRatePct, 67);
  assert.deepEqual(analytics.unseenNames, ['Musa']);

  const counts = countThreadRepliesByParent(msgs);
  assert.equal(counts.m1, 1);
  assert.equal(getThreadReplies(msgs, 'm1').length, 1);
});

test('document library versioning increments versions and filters by search query', () => {
  const docV1 = {
    id: 'd1',
    workspaceId: 'w1',
    channelId: 'c1',
    title: 'NDPA Retention Guide',
    fileName: 'ndpa.pdf',
    mimeType: 'application/pdf',
    currentVersion: 1,
    versions: [
      {
        version: 1,
        uploadedByUid: 'u1',
        uploadedByName: 'John',
        notes: 'Initial',
        sizeBytes: 1000,
        createdAt: '2026-01-01T00:00:00Z',
      },
    ],
    tags: ['ndpa'],
    updatedAt: '2026-01-01T00:00:00Z',
  };
  const docV2 = addDocumentVersion(docV1, 'u2', 'Chidinma', 'Added legal hold notes', 1200);
  assert.equal(docV2.currentVersion, 2);
  assert.equal(docV2.versions[0].notes, 'Added legal hold notes');
  assert.equal(searchSharedDocuments([docV2], 'c1', 'legal hold').length, 1);
  assert.equal(searchSharedDocuments([docV2], 'c2', 'legal hold').length, 0);
});

test('meeting ICS and Google Calendar URL generation', () => {
  const meeting = {
    id: 'meet_9',
    workspaceId: 'w1',
    channelId: 'c1',
    title: 'Sprint Sync',
    agenda: 'Review Q4 milestones',
    startIso: '2026-05-01T10:00:00.000Z',
    endIso: '2026-05-01T11:00:00.000Z',
    organizerUid: 'u1',
    organizerName: 'John',
    rsvps: { u1: 'going' as const },
    notes: '',
    actionItems: [],
    postedSummaryToChannel: false,
    createdAt: '2026-04-30T10:00:00.000Z',
  };
  const ics = buildMeetingIcsContent(meeting);
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('SUMMARY:Sprint Sync'));
  const gcal = buildGoogleCalendarUrl(meeting);
  assert.ok(gcal.startsWith('https://calendar.google.com/calendar/render?'));
  assert.ok(gcal.includes('Sprint+Sync'));
});

test('focus mode respects DND, work hours, and VIP breakthrough contacts', () => {
  const settings: FocusModeSettings = {
    enabled: true,
    workHoursStart: '09:00',
    workHoursEnd: '17:00',
    dndEnabled: true,
    dndStart: '21:00',
    dndEnd: '07:00',
    autoReplyText: 'In focus mode',
    vipUids: ['vip_1'],
  };
  const lateNight = new Date(2026, 4, 1, 22, 30);
  const workTime = new Date(2026, 4, 1, 11, 0);
  const evening = new Date(2026, 4, 1, 18, 30);

  assert.equal(evaluateFocusRouting(settings, 'regular_user', lateNight).reason, 'dnd_muted');
  assert.equal(evaluateFocusRouting(settings, 'regular_user', evening).reason, 'outside_work_hours');
  assert.equal(evaluateFocusRouting(settings, 'regular_user', workTime).reason, 'normal');
  assert.equal(evaluateFocusRouting(settings, 'vip_1', lateNight).reason, 'vip_breakthrough');
  assert.equal(evaluateFocusRouting(settings, 'vip_1', lateNight).allowNotification, true);
});

test('scheduled messages, follow-up reminders, disappearing timer, and legal hold compliance', () => {
  const now = Date.parse('2026-05-01T12:00:00.000Z');
  const sched = getDueScheduledMessages(
    [
      { id: 's1', targetType: 'channel', targetId: 'c1', targetName: '#gen', senderUid: 'u1', body: 'Hi', sendAtIso: '2026-05-01T11:59:00.000Z', status: 'scheduled', createdAt: '2026-05-01T10:00:00.000Z' },
      { id: 's2', targetType: 'channel', targetId: 'c1', targetName: '#gen', senderUid: 'u1', body: 'Later', sendAtIso: '2026-05-01T13:00:00.000Z', status: 'scheduled', createdAt: '2026-05-01T10:00:00.000Z' },
    ],
    now,
  );
  assert.deepEqual(sched.map((x) => x.id), ['s1']);

  const rems = getDueFollowUpReminders(
    [
      { id: 'r1', targetType: 'channel', targetId: 'c1', targetLabel: '#gen', messageSnippet: 'Ping', ownerUid: 'u1', conditionText: '24h', remindAtIso: '2026-05-01T11:00:00.000Z', status: 'pending', createdAt: '2026-04-30T11:00:00.000Z' },
    ],
    now,
  );
  assert.equal(rems.length, 1);

  const expIso = computeDisappearingExpiryIso(300, '2026-05-01T12:00:00.000Z');
  assert.equal(expIso, '2026-05-01T12:05:00.000Z');
  assert.equal(isMessageExpiredByTimer(expIso, Date.parse('2026-05-01T12:04:00.000Z')), false);
  assert.equal(isMessageExpiredByTimer(expIso, Date.parse('2026-05-01T12:06:00.000Z')), true);

  const wsHold: Workspace = {
    id: 'w1',
    name: 'Org',
    description: '',
    ownerUid: 'u1',
    departments: [],
    teams: [],
    retentionDays: 90,
    legalHold: true,
    createdAt: '2026-01-01T00:00:00Z',
  };
  assert.equal(canDeleteMessageUnderCompliance(wsHold).allowed, false);
  assert.equal(canDeleteMessageUnderCompliance({ ...wsHold, legalHold: false }).allowed, true);
});

test('E2EE ECDH + AES-GCM roundtrip and PBKDF2 PIN lock verification', async () => {
  const alice = await generateIdentityKeyPair();
  const bob = await generateIdentityKeyPair();

  const fpA = await computeKeyFingerprint(alice.publicKeyJwk, bob.publicKeyJwk);
  const fpB = await computeKeyFingerprint(bob.publicKeyJwk, alice.publicKeyJwk);
  assert.equal(fpA, fpB);

  const secretText = 'Meet at Victoria Island branch at 10:00';
  const encrypted = await encryptDirectMessage(
    secretText,
    alice.privateKeyJwk,
    alice.publicKeyJwk,
    bob.publicKeyJwk,
  );
  assert.ok(encrypted.startsWith('E2EE:v1:'));

  const decrypted = await decryptDirectMessage(encrypted, bob.privateKeyJwk, alice.publicKeyJwk);
  assert.equal(decrypted, secretText);

  const pinHash = await hashPinWithSalt('2468');
  assert.equal(await verifyPinAgainstHash('2468', pinHash.saltHex, pinHash.hashHex), true);
  assert.equal(await verifyPinAgainstHash('1234', pinHash.saltHex, pinHash.hashHex), false);
});

test('slash command parser, scoped API key generation, and NDPA export', async () => {
  assert.deepEqual(parseSlashCommand('/task Ship NDPA modal'), { kind: 'task', title: 'Ship NDPA modal' });
  assert.deepEqual(parseSlashCommand('/approve Budget Q4'), { kind: 'approve', subject: 'Budget Q4' });
  assert.deepEqual(parseSlashCommand('/summary'), { kind: 'summary' });
  assert.equal(parseSlashCommand('hello world'), null);

  const { rawSecret, keyRecord } = await generateScopedApiKeyMaterial('w1', 'BI Sync', ['read:tasks']);
  assert.ok(rawSecret.startsWith('cm_live_'));
  assert.equal(keyRecord.prefix, rawSecret.slice(0, 14));
  assert.equal(keyRecord.keyHash.length, 64);

  const ndpaJson = buildNdpaExportPayload({
    user: { uid: 'u1', email: 'u1@example.com', displayName: 'John', about: '' },
    workspace: {
      id: 'w1',
      name: 'HQ',
      description: '',
      ownerUid: 'u1',
      departments: [],
      teams: [],
      retentionDays: 365,
      legalHold: false,
      createdAt: '2026-01-01T00:00:00Z',
    },
    tasks: [],
    approvals: [],
    meetings: [],
    auditLogs: [],
    messageCount: 12,
  });
  const parsed = JSON.parse(ndpaJson) as { regulation: string; counts: { directAndChannelMessages: number } };
  assert.equal(parsed.regulation, 'Nigeria Data Protection Act (NDPA)');
  assert.equal(parsed.counts.directAndChannelMessages, 12);
});

test('buildEmptyEnterpriseState returns clean state with zero generic organizations or people', () => {
  const empty = buildEmptyEnterpriseState('real_u1', 'John', 'jaiyeolah.john@gmail.com', 'dev_1', 'WEB');
  assert.equal(empty.workspace, null);
  assert.equal(empty.members.length, 0);
  assert.equal(empty.channels.length, 0);
  assert.equal(empty.tasks.length, 0);
  assert.equal(empty.approvals.length, 0);
  assert.equal(empty.documents.length, 0);
  assert.equal(empty.meetings.length, 0);
  assert.equal(empty.webhooks.length, 0);
  assert.equal(empty.auditLogs.length, 0);
  assert.equal(empty.focusMode.autoReplyText, '');

  const serialized = JSON.stringify(empty);
  for (const banned of ['Lagos Fintech HQ', 'Tunde Adebayo', 'Chidinma Okafor', 'Musa Ibrahim', 'Kemi Adebisi']) {
    assert.equal(serialized.includes(banned), false, `Found unexpected generic data: ${banned}`);
  }

  assert.equal(canDeleteMessageUnderCompliance(null).allowed, true);
});

test('custom workspace department, team, team member toggle, and person record builders', () => {
  const baseWs: Workspace = {
    id: 'ws_custom',
    name: 'Acme Ops',
    description: 'Custom org',
    ownerUid: 'u1',
    departments: [],
    teams: [],
    retentionDays: 365,
    legalHold: false,
    createdAt: '2026-01-01T00:00:00Z',
  };

  const withDept = addDepartmentToWorkspace(baseWs, 'Product Design', 'u1', 'dept_1');
  assert.equal(withDept.departments.length, 1);
  assert.equal(withDept.departments[0].name, 'Product Design');

  const withTeam = addTeamToWorkspace(withDept, 'dept_1', 'Core UX', ['u1'], 'team_1');
  assert.equal(withTeam.teams.length, 1);
  assert.deepEqual(withTeam.teams[0].memberUids, ['u1']);

  const addedPerson = toggleMemberInTeam(withTeam, 'team_1', 'u2');
  assert.deepEqual(addedPerson.teams[0].memberUids, ['u1', 'u2']);

  const removedPerson = toggleMemberInTeam(addedPerson, 'team_1', 'u2');
  assert.deepEqual(removedPerson.teams[0].memberUids, ['u1']);

  const member = buildWorkspaceMemberRecord({
    displayName: 'Adaeze Eze',
    email: 'adaeze@acme.com',
    phone: '+2348011112222',
    role: 'guest',
    departmentId: 'dept_1',
    teamId: 'team_1',
    guestDays: 5,
    nowMs: Date.parse('2026-05-01T00:00:00.000Z'),
  });
  assert.equal(member.displayName, 'Adaeze Eze');
  assert.equal(member.role, 'guest');
  assert.equal(member.phone, '+2348011112222');
  assert.equal(member.expiresAt, '2026-05-06T00:00:00.000Z');
});

test('owner-only admin management and role assignment guardrails', () => {
  const ws: Workspace = {
    id: 'ws_gov',
    name: 'Governance HQ',
    description: '',
    ownerUid: 'u_owner',
    departments: [],
    teams: [],
    retentionDays: 365,
    legalHold: false,
    createdAt: '2026-01-01T00:00:00Z',
  };
  const owner: WorkspaceMember = {
    uid: 'u_owner',
    displayName: 'Creator',
    email: 'owner@hq.com',
    role: 'owner',
    joinedAt: '2026-01-01T00:00:00Z',
    status: 'active',
  };
  const admin: WorkspaceMember = { ...owner, uid: 'u_admin', displayName: 'Admin', role: 'admin' };
  const admin2: WorkspaceMember = { ...owner, uid: 'u_admin2', displayName: 'Admin 2', role: 'admin' };
  const mod: WorkspaceMember = { ...owner, uid: 'u_mod', displayName: 'Mod', role: 'moderator' };
  const member: WorkspaceMember = { ...owner, uid: 'u_mem', displayName: 'Member', role: 'member' };

  assert.equal(canMemberManageAdmins(owner, ws), true);
  assert.equal(canMemberManageAdmins(admin, ws), false);
  assert.equal(canMemberManageAdmins(mod, ws), false);

  // Owner can promote member to admin and demote admin to member, never overwrite owner
  assert.equal(canMemberAssignRole(owner, ws, member, 'admin'), true);
  assert.equal(canMemberAssignRole(owner, ws, admin, 'member'), true);
  assert.equal(canMemberAssignRole(owner, ws, member, 'owner'), false);
  assert.equal(canMemberAssignRole(owner, ws, owner, 'admin'), false);

  // Promoted admin can manage member/mod/guest, never promote/demote admins
  assert.equal(canMemberAssignRole(admin, ws, member, 'moderator'), true);
  assert.equal(canMemberAssignRole(admin, ws, member, 'admin'), false);
  assert.equal(canMemberAssignRole(admin, ws, admin2, 'member'), false);
  assert.equal(canMemberAssignRole(admin, ws, owner, 'member'), false);

  // Moderator cannot assign roles
  assert.equal(canMemberAssignRole(mod, ws, member, 'moderator'), false);
});

test('computeTeamProgress aggregates completion and overdue counts per member', () => {
  const members: WorkspaceMember[] = [
    { uid: 'u1', displayName: 'John', email: 'j@e.com', role: 'owner', joinedAt: '2026-01-01T00:00:00Z', status: 'active' },
    { uid: 'u2', displayName: 'Ada', email: 'a@e.com', role: 'member', joinedAt: '2026-01-01T00:00:00Z', status: 'active' },
    { uid: 'u3', displayName: 'Outside', email: 'o@e.com', role: 'member', joinedAt: '2026-01-01T00:00:00Z', status: 'active' },
  ];
  const tasks: WorkspaceTask[] = [
    {
      id: 't1',
      workspaceId: 'w1',
      channelId: 'c1',
      title: 'Done task',
      description: '',
      assigneeUid: 'u1',
      assigneeName: 'John',
      createdByUid: 'u1',
      status: 'done',
      priority: 'medium',
      dueDate: '2026-05-01',
      createdAt: '2026-04-20T00:00:00Z',
      updatedAt: '2026-04-20T00:00:00Z',
    },
    {
      id: 't2',
      workspaceId: 'w1',
      channelId: 'c1',
      title: 'Overdue todo',
      description: '',
      assigneeUid: 'u2',
      assigneeName: 'Ada',
      createdByUid: 'u1',
      status: 'todo',
      priority: 'high',
      dueDate: '2026-04-25',
      createdAt: '2026-04-20T00:00:00Z',
      updatedAt: '2026-04-20T00:00:00Z',
    },
    {
      id: 't3',
      workspaceId: 'w1',
      channelId: 'c1',
      title: 'In progress task',
      description: '',
      assigneeUid: 'u2',
      assigneeName: 'Ada',
      createdByUid: 'u1',
      status: 'in_progress',
      priority: 'low',
      dueDate: '2026-05-15',
      createdAt: '2026-04-20T00:00:00Z',
      updatedAt: '2026-04-20T00:00:00Z',
    },
    {
      id: 't4',
      workspaceId: 'w1',
      channelId: 'c1',
      title: 'Non-team task',
      description: '',
      assigneeUid: 'u3',
      assigneeName: 'Outside',
      createdByUid: 'u1',
      status: 'todo',
      priority: 'low',
      dueDate: '2026-05-15',
      createdAt: '2026-04-20T00:00:00Z',
      updatedAt: '2026-04-20T00:00:00Z',
    },
  ];

  const summary = computeTeamProgress(['u1', 'u2'], tasks, members, Date.parse('2026-05-02T00:00:00Z'));
  assert.equal(summary.totalTasks, 3);
  assert.equal(summary.doneTasks, 1);
  assert.equal(summary.inProgressTasks, 1);
  assert.equal(summary.todoTasks, 1);
  assert.equal(summary.overdueTasks, 1);
  assert.equal(summary.completionPct, 33);
  assert.equal(summary.byMember[0].completionPct, 100);
  assert.equal(summary.byMember[1].overdueTasks, 1);
});

test('toggleTeamPollVote enforces single choice and allows toggling off', () => {
  const poll: TeamPoll = {
    id: 'p1',
    workspaceId: 'w1',
    teamId: 'team1',
    question: 'Ship Friday?',
    options: [
      { id: 'opt1', label: 'Yes', voterUids: [] },
      { id: 'opt2', label: 'Monday', voterUids: ['u2'] },
    ],
    createdByUid: 'u1',
    createdByName: 'John',
    createdAt: '2026-05-01T00:00:00Z',
  };

  const votedYes = toggleTeamPollVote(poll, 'opt1', 'u1');
  assert.deepEqual(votedYes.options[0].voterUids, ['u1']);

  const switched = toggleTeamPollVote(votedYes, 'opt2', 'u1');
  assert.deepEqual(switched.options[0].voterUids, []);
  assert.deepEqual(switched.options[1].voterUids, ['u2', 'u1']);

  const toggledOff = toggleTeamPollVote(switched, 'opt2', 'u1');
  assert.deepEqual(toggledOff.options[1].voterUids, ['u2']);
});

test('team activity alert unread tracking, labels, and idempotent upsert', () => {
  const alertSelf: TeamActivityAlert = {
    id: 'a1',
    workspaceId: 'w1',
    teamId: 't1',
    teamName: 'Core',
    kind: 'call',
    title: 'Call started',
    body: 'Join now',
    actorUid: 'u1',
    actorName: 'John',
    seenByUids: ['u1'],
    createdAt: '2026-05-01T10:00:00Z',
  };
  const alertPeer: TeamActivityAlert = {
    ...alertSelf,
    id: 'a2',
    actorUid: 'u2',
    actorName: 'Ada',
    seenByUids: ['u2'],
  };

  assert.equal(isAlertUnreadForUser(alertSelf, 'u1'), false);
  assert.equal(isAlertUnreadForUser(alertPeer, 'u1'), true);
  assert.equal(countUnreadTeamAlerts([alertSelf, alertPeer], 'u1'), 1);
  assert.equal(formatTeamCallModeLabel('COSCREEN'), 'Co-Screen Board');

  const merged = upsertById([alertSelf], { ...alertSelf, title: 'Updated' });
  assert.equal(merged.length, 1);
  assert.equal(merged[0].title, 'Updated');
});

test('team live event codec and deterministic fold over channelMessages', () => {
  const rawCall = encodeTeamLiveEvent({
    kind: 'call',
    call: {
      id: 'c1',
      workspaceId: 'w1',
      teamId: 't1',
      teamName: 'Core',
      title: 'Core Video Call',
      mode: 'VIDEO',
      callType: 'VIDEO',
      initiatorUid: 'u1',
      initiatorName: 'John',
      participantUids: ['u1', 'u2'],
      activeParticipantUids: ['u1'],
      status: 'ACTIVE',
      coControlGranted: false,
      startedAt: '2026-05-01T10:00:00Z',
      updatedAt: '2026-05-01T10:00:00Z',
    },
  });
  assert.ok(rawCall && isTeamLiveEventMessage(rawCall));
  assert.equal(isTeamLiveEventMessage('Hello team!'), false);
  assert.equal(parseTeamLiveEvent('Hello team!'), null);
  assert.equal(parseTeamLiveEvent('[[CHATME_TEAM_LIVE]]{not-json'), null);

  const rawJoin = encodeTeamLiveEvent({
    kind: 'call_join',
    callId: 'c1',
    uid: 'u2',
    updatedAt: '2026-05-01T10:01:00Z',
  });
  const rawCoScreen = encodeTeamLiveEvent({
    kind: 'coscreen',
    callId: 'c1',
    coControlGranted: true,
    pinsJson: '[{"id":"p1","x":10,"y":20,"text":"Fix nav","author":"John"}]',
    updatedAt: '2026-05-01T10:02:00Z',
  });
  const rawPoll = encodeTeamLiveEvent({
    kind: 'poll',
    poll: {
      id: 'p1',
      workspaceId: 'w1',
      teamId: 't1',
      question: 'Release now?',
      options: [
        { id: 'o1', label: 'Yes', voterUids: [] },
        { id: 'o2', label: 'No', voterUids: [] },
      ],
      createdByUid: 'u1',
      createdByName: 'John',
      createdAt: '2026-05-01T10:03:00Z',
    },
  });
  const rawVote = encodeTeamLiveEvent({
    kind: 'poll_vote',
    pollId: 'p1',
    optionId: 'o1',
    voterUid: 'u2',
  });
  const rawAlert = encodeTeamLiveEvent({
    kind: 'alert',
    alert: {
      id: 'a1',
      workspaceId: 'w1',
      teamId: 't1',
      teamName: 'Core',
      kind: 'call',
      title: 'Live Video Call',
      body: 'Join now',
      actorUid: 'u1',
      actorName: 'John',
      seenByUids: ['u1'],
      createdAt: '2026-05-01T10:00:05Z',
    },
  });
  const rawSeen = encodeTeamLiveEvent({
    kind: 'alert_seen',
    alertIds: ['a1'],
    uid: 'u2',
  });
  const rawEnd = encodeTeamLiveEvent({
    kind: 'call_end',
    callId: 'c1',
    endForAll: true,
    uid: 'u1',
    updatedAt: '2026-05-01T10:05:00Z',
  });

  const events = [
    { raw: rawEnd, t: '2026-05-01T10:05:00Z' },
    { raw: rawCall, t: '2026-05-01T10:00:00Z' },
    { raw: rawJoin, t: '2026-05-01T10:01:00Z' },
    { raw: rawCoScreen, t: '2026-05-01T10:02:00Z' },
    { raw: rawPoll, t: '2026-05-01T10:03:00Z' },
    { raw: rawVote, t: '2026-05-01T10:04:00Z' },
    { raw: rawAlert, t: '2026-05-01T10:00:05Z' },
    { raw: rawSeen, t: '2026-05-01T10:04:30Z' },
  ]
    .map((x) => ({ payload: parseTeamLiveEvent(x.raw || ''), createdAt: x.t }))
    .filter((x): x is { payload: NonNullable<typeof x.payload>; createdAt: string } => x.payload !== null);

  const folded = foldTeamLiveEvents(events);
  assert.equal(folded.calls.length, 1);
  assert.equal(folded.calls[0].status, 'ENDED');
  assert.equal(folded.calls[0].coControlGranted, true);
  assert.equal(folded.calls[0].activeParticipantUids.length, 0);
  assert.equal(folded.polls[0].options[0].voterUids[0], 'u2');
  assert.deepEqual(folded.alerts[0].seenByUids, ['u1', 'u2']);

  // Oversized coscreen strokes are gracefully trimmed below Firestore 4000-char limit
  const hugeCoScreen = encodeTeamLiveEvent({
    kind: 'coscreen',
    callId: 'c1',
    coControlGranted: true,
    strokesJson: 'x'.repeat(5000),
    updatedAt: '2026-05-01T10:02:00Z',
  });
  assert.ok(hugeCoScreen && hugeCoScreen.length <= 3900);
  const parsedTrimmed = parseTeamLiveEvent(hugeCoScreen);
  assert.equal(parsedTrimmed?.kind, 'coscreen');

  // Meeting + RSVP events round-trip over channelMessages
  const rawMeeting = encodeTeamLiveEvent({
    kind: 'meeting',
    meeting: {
      id: 'm1',
      workspaceId: 'ws1',
      channelId: 'ch_t1',
      title: 'Weekly Ops Sync',
      agenda: 'Review Q3 blockers',
      startIso: '2026-05-02T09:00:00Z',
      endIso: '2026-05-02T09:45:00Z',
      organizerUid: 'u1',
      organizerName: 'Admin John',
      rsvps: { u1: 'going' },
      notes: '',
      actionItems: [],
      postedSummaryToChannel: false,
      createdAt: '2026-05-01T10:06:00Z',
    },
  });
  const rawRsvp = encodeTeamLiveEvent({
    kind: 'meeting_rsvp',
    meetingId: 'm1',
    uid: 'u2',
    status: 'maybe',
  });
  const foldedMeetings = foldTeamLiveEvents(
    [
      { raw: rawMeeting, t: '2026-05-01T10:06:00Z' },
      { raw: rawRsvp, t: '2026-05-01T10:07:00Z' },
    ]
      .map((x) => ({ payload: parseTeamLiveEvent(x.raw || ''), createdAt: x.t }))
      .filter((x): x is { payload: NonNullable<typeof x.payload>; createdAt: string } => x.payload !== null),
  );
  assert.equal(foldedMeetings.meetings.length, 1);
  assert.equal(foldedMeetings.meetings[0].rsvps.u2, 'maybe');

  // Team meeting visibility filter keeps fallback channel & general meetings visible
  const teamA = { id: 't1', name: 'Ops', departmentId: 'd1', memberUids: ['u1', 'u2'] };
  const teamB = { id: 't2', name: 'Legal', departmentId: 'd1', memberUids: ['u3'] };
  assert.equal(
    doesMeetingBelongToTeam(foldedMeetings.meetings[0], teamA, [], ['u1', 'u2']),
    true,
  );
  assert.equal(
    doesMeetingBelongToTeam(foldedMeetings.meetings[0], teamB, [], ['u3']),
    false,
  );
  assert.equal(
    doesMeetingBelongToTeam(
      { ...foldedMeetings.meetings[0], channelId: 'ch-general' },
      teamA,
      [{ id: 'ch-general', workspaceId: 'ws1', name: 'general', topic: '', kind: 'standard', disappearingTtlSec: 0, aiSummaryOptIn: false, createdBy: 'u1', createdAt: '2026-05-01T00:00:00Z' }],
      ['u1', 'u2'],
    ),
    true,
  );
  // Real makeClientId('ch') channel IDs start with `ch_`; workspace-wide #general must stay visible
  assert.equal(
    doesMeetingBelongToTeam(
      { ...foldedMeetings.meetings[0], channelId: 'ch_abc123general', organizerUid: 'u_owner' },
      teamB,
      [{ id: 'ch_abc123general', workspaceId: 'ws1', name: 'general', topic: '', kind: 'standard', disappearingTtlSec: 0, aiSummaryOptIn: false, createdBy: 'u_owner', createdAt: '2026-05-01T00:00:00Z' }],
      ['u3'],
      ['u_owner'],
    ),
    true,
  );
  // Synthetic fallback `ch_team_<other>` and another team's dedicated `ch_...` stay hidden
  assert.equal(
    doesMeetingBelongToTeam(
      { ...foldedMeetings.meetings[0], channelId: 'ch_team_other' },
      teamA,
      [],
      ['u1', 'u2'],
    ),
    false,
  );
  assert.equal(
    doesMeetingBelongToTeam(
      { ...foldedMeetings.meetings[0], channelId: 'ch_legal_only' },
      teamA,
      [{ id: 'ch_legal_only', workspaceId: 'ws1', name: 'legal', topic: '', kind: 'standard', teamId: 't2', disappearingTtlSec: 0, aiSummaryOptIn: false, createdBy: 'u3', createdAt: '2026-05-01T00:00:00Z' }],
      ['u1', 'u2'],
    ),
    false,
  );
  // Owner-scheduled meeting stays visible even before channel docs finish syncing
  assert.equal(
    doesMeetingBelongToTeam(
      { ...foldedMeetings.meetings[0], channelId: 'ch_pending_sync', organizerUid: 'u_owner' },
      teamB,
      [],
      ['u3'],
      ['u_owner'],
    ),
    true,
  );
  // Explicit teamId carried on meeting live-event round-trips and takes precedence
  const rawTaggedMeeting = encodeTeamLiveEvent({
    kind: 'meeting',
    teamId: 't2',
    meeting: { ...foldedMeetings.meetings[0], id: 'm_tagged', channelId: 'ch_abc123general' },
  });
  const foldedTagged = foldTeamLiveEvents(
    [{ payload: parseTeamLiveEvent(rawTaggedMeeting || '')!, createdAt: '2026-05-01T10:07:30Z' }],
  );
  assert.equal(foldedTagged.meetings[0].teamId, 't2');
  assert.equal(doesMeetingBelongToTeam(foldedTagged.meetings[0], teamB, [], ['u3']), true);
  assert.equal(doesMeetingBelongToTeam(foldedTagged.meetings[0], teamA, [], ['u1', 'u2']), false);
  assert.equal(hubTabForAlertKind('meeting'), 'meetings');
  assert.equal(hubTabForAlertKind('standup'), 'standups');
  assert.equal(hubTabForAlertKind('poll'), 'polls');
  assert.equal(hubTabForAlertKind('decision'), 'decisions');
  assert.equal(hubTabForAlertKind('task'), 'progress');

  // Task + task status events round-trip over channelMessages
  const rawTask = encodeTeamLiveEvent({
    kind: 'task',
    task: {
      id: 'task1',
      workspaceId: 'ws1',
      title: 'Verify screen share notes',
      description: '',
      assigneeUid: 'u2',
      assigneeName: 'Chidinma',
      createdByUid: 'u1',
      dueDate: '2026-05-05',
      priority: 'high',
      status: 'todo',
      createdAt: '2026-05-01T10:08:00Z',
      updatedAt: '2026-05-01T10:08:00Z',
    },
  });
  const rawTaskStatus = encodeTeamLiveEvent({
    kind: 'task_status',
    taskId: 'task1',
    status: 'done',
    updatedAt: '2026-05-01T10:09:00Z',
  });
  const foldedTasks = foldTeamLiveEvents(
    [
      { raw: rawTask, t: '2026-05-01T10:08:00Z' },
      { raw: rawTaskStatus, t: '2026-05-01T10:09:00Z' },
    ]
      .map((x) => ({ payload: parseTeamLiveEvent(x.raw || ''), createdAt: x.t }))
      .filter((x): x is { payload: NonNullable<typeof x.payload>; createdAt: string } => x.payload !== null),
  );
  assert.equal(foldedTasks.tasks.length, 1);
  assert.equal(foldedTasks.tasks[0].status, 'done');

  // Progressive coscreen stroke trimming keeps latest strokes instead of dropping everything
  const manyStrokes = Array.from({ length: 30 }, (_, i) => ({
    id: `s${i}`,
    color: '#38BDF8',
    points: Array.from({ length: 10 }, (__, j) => ({ x: j * 10, y: i })),
  }));
  const trimmedCoScreen = encodeTeamLiveEvent({
    kind: 'coscreen',
    callId: 'c1',
    coControlGranted: true,
    strokesJson: JSON.stringify(manyStrokes),
    updatedAt: '2026-05-01T10:10:00Z',
  });
  assert.ok(trimmedCoScreen && trimmedCoScreen.length <= 3900);
  const parsedMany = parseTeamLiveEvent(trimmedCoScreen);
  assert.equal(parsedMany?.kind, 'coscreen');
  if (parsedMany?.kind === 'coscreen' && parsedMany.strokesJson) {
    const kept = JSON.parse(parsedMany.strokesJson) as Array<{ id: string }>;
    assert.ok(kept.length > 0 && kept.length < 30);
    assert.equal(kept[kept.length - 1].id, 's29');
  }
});

test('meeting studio helpers and live room state folding (chat, hands, reactions, host controls)', () => {
  assert.equal(formatMeetingDuration(0), '00:00');
  assert.equal(formatMeetingDuration(65), '01:05');
  assert.equal(formatMeetingDuration(3661), '01:01:01');

  const code = formatMeetingCode('meet_abc123');
  assert.match(code, /^[a-z0-9]{3}-[a-z0-9]{3}-[a-z0-9]{3}$/);
  assert.equal(formatMeetingCode('meet_abc123'), code);

  assert.equal(
    buildMeetingJoinUrl('meet_abc 123', 'https://chatme.app'),
    'https://chatme.app/?meeting=meet_abc%20123',
  );
  assert.match(computeMeetingGridClass(1, 'gallery'), /grid-cols-1/);
  assert.match(computeMeetingGridClass(3, 'gallery'), /sm:grid-cols-3/);
  assert.match(computeMeetingGridClass(4, 'gallery'), /sm:grid-cols-2/);
  assert.match(computeMeetingGridClass(6, 'gallery'), /lg:grid-cols-3/);
  assert.equal(computeMeetingGridClass(5, 'speaker'), 'grid-cols-1');

  const rawEvents = [
    {
      raw: encodeTeamLiveEvent({
        kind: 'meeting_chat',
        callId: 'mroom_1',
        message: {
          id: 'mc1',
          callId: 'mroom_1',
          senderUid: 'u1',
          senderName: 'John',
          body: 'Welcome everyone!',
          createdAt: '2026-05-01T12:00:00Z',
        },
      }),
      t: '2026-05-01T12:00:00Z',
    },
    {
      raw: encodeTeamLiveEvent({
        kind: 'meeting_hand',
        callId: 'mroom_1',
        uid: 'u2',
        raised: true,
        updatedAt: '2026-05-01T12:00:05Z',
      }),
      t: '2026-05-01T12:00:05Z',
    },
    {
      raw: encodeTeamLiveEvent({
        kind: 'meeting_reaction',
        callId: 'mroom_1',
        reaction: {
          id: 'mr1',
          callId: 'mroom_1',
          uid: 'u2',
          name: 'Ada',
          emoji: '👏',
          createdAt: '2026-05-01T12:00:06Z',
        },
      }),
      t: '2026-05-01T12:00:06Z',
    },
    {
      raw: encodeTeamLiveEvent({
        kind: 'meeting_control',
        callId: 'mroom_1',
        locked: true,
        waitingRoomEnabled: true,
        muteAllSeq: 2,
        waitingAddUid: 'u3',
        coHostUid: 'u2',
        coHostGranted: true,
        notes: 'Approved Q4 timeline',
        actionItems: ['Send deck'],
        updatedAt: '2026-05-01T12:00:07Z',
      }),
      t: '2026-05-01T12:00:07Z',
    },
    {
      raw: encodeTeamLiveEvent({
        kind: 'meeting_control',
        callId: 'mroom_1',
        admitUid: 'u3',
        updatedAt: '2026-05-01T12:00:10Z',
      }),
      t: '2026-05-01T12:00:10Z',
    },
    {
      raw: encodeTeamLiveEvent({
        kind: 'meeting_hand',
        callId: 'mroom_1',
        uid: 'u2',
        raised: false,
        updatedAt: '2026-05-01T12:00:12Z',
      }),
      t: '2026-05-01T12:00:12Z',
    },
    {
      raw: encodeTeamLiveEvent({
        kind: 'meeting_media',
        callId: 'mroom_1',
        uid: 'u2',
        muted: true,
        videoOff: false,
        sharingScreen: true,
        updatedAt: '2026-05-01T12:00:15Z',
      }),
      t: '2026-05-01T12:00:15Z',
    },
    {
      raw: encodeTeamLiveEvent({
        kind: 'meeting_poll',
        callId: 'mroom_1',
        poll: {
          id: 'mp_1',
          callId: 'mroom_1',
          question: 'Ship today?',
          options: [
            { id: 'o1', text: 'Yes' },
            { id: 'o2', text: 'Wait' },
          ],
          votes: {},
          createdByUid: 'u1',
          createdByName: 'John',
          createdAt: '2026-05-01T12:00:16Z',
        },
      }),
      t: '2026-05-01T12:00:16Z',
    },
    {
      raw: encodeTeamLiveEvent({
        kind: 'meeting_poll_vote',
        callId: 'mroom_1',
        pollId: 'mp_1',
        optionId: 'o1',
        voterUid: 'u2',
        updatedAt: '2026-05-01T12:00:18Z',
      }),
      t: '2026-05-01T12:00:18Z',
    },
  ];
  const parsedEvents = rawEvents
    .map((e) => ({ payload: parseTeamLiveEvent(e.raw || ''), createdAt: e.t }))
    .filter((x): x is { payload: NonNullable<typeof x.payload>; createdAt: string } => x.payload !== null);
  const folded = foldTeamLiveEvents(parsedEvents);
  const room = folded.roomStates.mroom_1;
  assert.ok(room);
  assert.equal(room.chat.length, 1);
  assert.equal(room.chat[0].body, 'Welcome everyone!');
  assert.deepEqual(room.raisedHandUids, []);
  assert.equal(room.reactions.length, 1);
  assert.equal(room.reactions[0].emoji, '👏');
  assert.equal(room.locked, true);
  assert.equal(room.waitingRoomEnabled, true);
  assert.equal(room.muteAllSeq, 2);
  assert.deepEqual(room.waitingUids, []);
  assert.deepEqual(room.admittedUids, ['u3']);
  assert.deepEqual(room.coHostUids, ['u2']);
  assert.equal(room.notes, 'Approved Q4 timeline');
  assert.deepEqual(room.actionItems, ['Send deck']);
  assert.equal(room.presentingUid, 'u2');
  assert.equal(room.mediaStates.u2.muted, true);
  assert.equal(room.mediaStates.u2.sharingScreen, true);
  assert.equal(room.polls.length, 1);
  assert.equal(room.polls[0].votes.u2, 'o1');
});

test('meeting join window strictly blocks joining before scheduled start time', () => {
  const startMs = Date.parse('2026-12-24T15:00:00.000Z');
  const startIso = new Date(startMs).toISOString();

  const twoHoursBefore = getMeetingJoinWindowStatus(startIso, startMs - 2 * 3600_000 - 15 * 60_000);
  assert.equal(twoHoursBefore.canJoin, false);
  assert.equal(twoHoursBefore.reason, 'not_started');
  assert.equal(twoHoursBefore.countdownLabel, 'Starts in 2h 15m');

  const tenSecBefore = getMeetingJoinWindowStatus(startIso, startMs - 10_000);
  assert.equal(tenSecBefore.canJoin, false);
  assert.equal(tenSecBefore.countdownLabel, 'Starts in 10s');

  const exactStart = getMeetingJoinWindowStatus(startIso, startMs);
  assert.equal(exactStart.canJoin, true);
  assert.equal(exactStart.reason, 'open');
});

test('resolveJoinedParticipantUids shows only joined participants and lobby cancel does not end call', () => {
  // While in lobby, only already-joined users appear (never unjoined invitees or self)
  assert.deepEqual(
    resolveJoinedParticipantUids([], ['u1', 'u2', 'u3'], 'u1', true),
    [],
  );
  assert.deepEqual(
    resolveJoinedParticipantUids(['u2'], ['u1', 'u2', 'u3'], 'u1', true),
    ['u2'],
  );
  // Once inside live call, self + joined peers appear, never unjoined u3
  assert.deepEqual(
    resolveJoinedParticipantUids(['u2'], ['u1', 'u2', 'u3'], 'u1', false),
    ['u2', 'u1'],
  );

  // Unjoined member cancelling lobby must not prematurely end an active room
  const folded = foldTeamLiveEvents([
    {
      payload: {
        kind: 'call',
        call: {
          id: 'c_lobby',
          workspaceId: 'ws1',
          teamId: 't1',
          teamName: 'Ops',
          title: 'Sync',
          mode: 'VIDEO',
          callType: 'VIDEO',
          initiatorUid: 'u1',
          initiatorName: 'Host',
          participantUids: ['u1', 'u2', 'u3'],
          activeParticipantUids: [],
          status: 'ACTIVE',
          coControlGranted: false,
          startedAt: '2026-12-23T10:00:00Z',
          updatedAt: '2026-12-23T10:00:00Z',
        },
      },
      createdAt: '2026-12-23T10:00:00Z',
    },
    {
      payload: {
        kind: 'call_end',
        callId: 'c_lobby',
        endForAll: false,
        uid: 'u2',
        updatedAt: '2026-12-23T10:00:05Z',
      },
      createdAt: '2026-12-23T10:00:05Z',
    },
  ]);
  assert.equal(folded.calls[0].status, 'ACTIVE');
});

test('canDecideApproval allows strictly the assigned approver while pending (no owner/admin override)', () => {
  const pending = { approverUid: 'mgr_1', status: 'pending' as const };
  assert.equal(canDecideApproval(pending, 'mgr_1').allowed, true);

  const deniedOwner = canDecideApproval(pending, 'boss_1');
  assert.equal(deniedOwner.allowed, false);
  assert.match(deniedOwner.reason || '', /assigned approver/i);

  assert.equal(canDecideApproval(pending, 'adm_1').allowed, false);
  assert.equal(canDecideApproval(pending, 'mod_1').allowed, false);
  assert.equal(canDecideApproval(pending, 'staff_2').allowed, false);

  const finalized = { approverUid: 'mgr_1', status: 'approved' as const };
  const deniedFinal = canDecideApproval(finalized, 'mgr_1');
  assert.equal(deniedFinal.allowed, false);
  assert.match(deniedFinal.reason || '', /already approved/i);
});

test('canEditSharedDocument restricts uploads and bumps to owners, admins, or the original uploader', () => {
  const docWithCreator = {
    createdByUid: 'uploader_1',
    versions: [
      {
        version: 2,
        uploadedByUid: 'admin_1',
        uploadedByName: 'Admin',
        notes: 'Updated wording',
        sizeBytes: 2048,
        createdAt: '2026-12-20T10:00:00Z',
      },
      {
        version: 1,
        uploadedByUid: 'uploader_1',
        uploadedByName: 'Uploader',
        notes: 'Initial',
        sizeBytes: 1024,
        createdAt: '2026-12-19T10:00:00Z',
      },
    ],
  };

  assert.equal(canEditSharedDocument(docWithCreator, 'owner_1', 'owner').allowed, true);
  assert.equal(canEditSharedDocument(docWithCreator, 'admin_2', 'admin').allowed, true);
  assert.equal(canEditSharedDocument(docWithCreator, 'uploader_1', 'member').allowed, true);

  const deniedMember = canEditSharedDocument(docWithCreator, 'member_2', 'member');
  assert.equal(deniedMember.allowed, false);
  assert.match(deniedMember.reason || '', /owners, admins, or the uploader/i);
  assert.equal(canEditSharedDocument(docWithCreator, 'mod_1', 'moderator').allowed, false);
  assert.equal(canEditSharedDocument(docWithCreator, 'guest_1', 'guest').allowed, false);
  assert.equal(canEditSharedDocument(docWithCreator, 'admin_1', 'member').allowed, false);

  // Legacy doc missing createdByUid falls back to earliest version's uploadedByUid
  const legacyDoc = {
    versions: [
      {
        version: 2,
        uploadedByUid: 'someone_else',
        uploadedByName: 'Other',
        notes: 'v2',
        sizeBytes: 512,
        createdAt: '2026-12-21T00:00:00Z',
      },
      {
        version: 1,
        uploadedByUid: 'orig_author',
        uploadedByName: 'Original',
        notes: 'v1',
        sizeBytes: 256,
        createdAt: '2026-12-20T00:00:00Z',
      },
    ],
  };
  assert.equal(canEditSharedDocument(legacyDoc, 'orig_author', 'member').allowed, true);
  assert.equal(canEditSharedDocument(legacyDoc, 'someone_else', 'member').allowed, false);
});

test('getSharedDocumentPreviewKind classifies safe previewable formats and avoids unsafe HTML/SVG', () => {
  assert.equal(getSharedDocumentPreviewKind('image/png', 'diagram.png'), 'image');
  assert.equal(getSharedDocumentPreviewKind('application/octet-stream', 'photo.JPG'), 'image');
  assert.equal(getSharedDocumentPreviewKind('application/pdf', 'contract.pdf'), 'pdf');
  assert.equal(getSharedDocumentPreviewKind('application/octet-stream', 'report.pdf'), 'pdf');
  assert.equal(getSharedDocumentPreviewKind('text/plain', 'notes.txt'), 'text');
  assert.equal(getSharedDocumentPreviewKind('application/json', 'config.json'), 'text');
  assert.equal(getSharedDocumentPreviewKind('application/octet-stream', 'README.md'), 'text');
  assert.equal(getSharedDocumentPreviewKind('text/html', 'page.html'), 'unsupported');
  assert.equal(getSharedDocumentPreviewKind('image/svg+xml', 'icon.svg'), 'unsupported');
  assert.equal(
    getSharedDocumentPreviewKind(
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'proposal.docx',
    ),
    'unsupported',
  );
  assert.equal(inferMimeTypeFromFileName('notes.csv', 'application/octet-stream'), 'text/csv');
});

test('addDocumentVersion preserves optional version metadata and updates fileName/mimeType', () => {
  const updated = addDocumentVersion(
    {
      id: 'doc_1',
      workspaceId: 'ws_1',
      channelId: 'ch_1',
      title: 'Staff Policy',
      fileName: 'policy-v1.txt',
      mimeType: 'text/plain',
      currentVersion: 1,
      versions: [],
      tags: ['hr'],
      createdByUid: 'u1',
      updatedAt: '2026-12-20T00:00:00Z',
    },
    'u1',
    'Ada',
    'Updated PDF',
    4096,
    undefined,
    '2026-12-21T00:00:00Z',
    {
      id: 'ver_2',
      fileName: 'policy-v2.pdf',
      mimeType: 'application/pdf',
      chunkCount: 1,
    },
  );
  assert.equal(updated.currentVersion, 2);
  assert.equal(updated.fileName, 'policy-v2.pdf');
  assert.equal(updated.mimeType, 'application/pdf');
  assert.equal(updated.versions[0].id, 'ver_2');
  assert.equal(updated.versions[0].chunkCount, 1);
});
