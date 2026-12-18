import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDepartmentToWorkspace,
  addDocumentVersion,
  addTeamToWorkspace,
  buildGoogleCalendarUrl,
  buildMeetingIcsContent,
  buildNdpaExportPayload,
  buildWorkspaceMemberRecord,
  canDeleteMessageUnderCompliance,
  canMemberManageWorkspace,
  canMemberPostInChannel,
  computeDisappearingExpiryIso,
  countThreadRepliesByParent,
  evaluateFocusRouting,
  generateScopedApiKeyMaterial,
  getAnnouncementReadAnalytics,
  getDueFollowUpReminders,
  getDueScheduledMessages,
  getThreadReplies,
  isMemberAccessActive,
  isMessageExpiredByTimer,
  parseSlashCommand,
  searchSharedDocuments,
  toggleMemberInTeam,
  type ChannelMessage,
  type FocusModeSettings,
  type Workspace,
  type WorkspaceChannel,
  type WorkspaceMember,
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

