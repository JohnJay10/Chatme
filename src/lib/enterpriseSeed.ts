import { DEMO_USER, DEMO_CONTACTS } from './demoSeed';
import type {
  ApprovalRequest,
  AuditLogEntry,
  ChannelMessage,
  DeviceSession,
  ExternalIntegration,
  FocusModeSettings,
  FollowUpReminder,
  GroupCallRecord,
  MeetingItem,
  NdpaComplianceRequest,
  ScheduledMessage,
  ScopedApiKey,
  SharedDocument,
  TeamDecision,
  TeamPoll,
  TeamStandupEntry,
  WebhookSubscription,
  Workspace,
  WorkspaceChannel,
  WorkspaceInvite,
  WorkspaceMember,
  WorkspaceTask,
} from './enterpriseLogic';

export interface EnterpriseState {
  workspace: Workspace | null;
  members: WorkspaceMember[];
  membersByWorkspace?: Record<string, WorkspaceMember[]>;
  invites: WorkspaceInvite[];
  channels: WorkspaceChannel[];
  channelMessages: Record<string, ChannelMessage[]>;
  tasks: WorkspaceTask[];
  approvals: ApprovalRequest[];
  documents: SharedDocument[];
  meetings: MeetingItem[];
  callHistory: GroupCallRecord[];
  scheduledMessages: ScheduledMessage[];
  reminders: FollowUpReminder[];
  focusMode: FocusModeSettings;
  hiddenConversationIds: string[];
  disappearingTtlByConv: Record<string, number>;
  e2eeEnabledByConv: Record<string, boolean>;
  devices: DeviceSession[];
  auditLogs: AuditLogEntry[];
  ndpaRequests: NdpaComplianceRequest[];
  apiKeys: ScopedApiKey[];
  webhooks: WebhookSubscription[];
  integrations: ExternalIntegration[];
  standups?: TeamStandupEntry[];
  polls?: TeamPoll[];
  decisions?: TeamDecision[];
}

export function buildEmptyEnterpriseState(
  _ownerUid = '',
  _ownerName = '',
  _ownerEmail = '',
  deviceId = 'web_current',
  platform: 'WEB' | 'ANDROID' | 'IOS' = 'WEB',
): EnterpriseState {
  const nowIso = new Date().toISOString();
  const deviceName =
    platform === 'ANDROID'
      ? 'ChatMe Android'
      : platform === 'IOS'
        ? 'ChatMe iOS'
        : 'ChatMe Web (This Device)';

  return {
    workspace: null,
    members: [],
    membersByWorkspace: {},
    invites: [],
    channels: [],
    channelMessages: {},
    tasks: [],
    approvals: [],
    documents: [],
    meetings: [],
    callHistory: [],
    scheduledMessages: [],
    reminders: [],
    focusMode: {
      enabled: false,
      workHoursStart: '09:00',
      workHoursEnd: '17:00',
      dndEnabled: false,
      dndStart: '21:00',
      dndEnd: '07:00',
      autoReplyText: '',
      vipUids: [],
    },
    hiddenConversationIds: [],
    disappearingTtlByConv: {},
    e2eeEnabledByConv: {},
    devices: [
      {
        deviceId,
        deviceName,
        platform,
        locationLabel: 'Current session',
        lastActiveAt: nowIso,
        current: true,
        revoked: false,
      },
    ],
    auditLogs: [],
    ndpaRequests: [],
    apiKeys: [],
    webhooks: [],
    standups: [],
    polls: [],
    decisions: [],
    integrations: [
      {
        provider: 'google_calendar',
        label: 'Google Calendar',
        connected: false,
        accountLabel: '',
        targetResource: 'Calendar sync not connected',
      },
      {
        provider: 'google_drive',
        label: 'Google Drive',
        connected: false,
        accountLabel: '',
        targetResource: 'Drive library not connected',
      },
      {
        provider: 'notion',
        label: 'Notion',
        connected: false,
        accountLabel: '',
        targetResource: 'Notion workspace not connected',
      },
      {
        provider: 'trello',
        label: 'Trello',
        connected: false,
        accountLabel: '',
        targetResource: 'Trello board not connected',
      },
    ],
  };
}

export function buildInitialEnterpriseState(ownerUid = DEMO_USER.uid, ownerName = DEMO_USER.displayName, ownerEmail = DEMO_USER.email): EnterpriseState {
  const now = Date.now();
  const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();

  const workspace: Workspace = {
    id: 'ws_lagos_hq',
    name: 'Lagos Fintech HQ',
    description: 'Product, Engineering, Risk & Operations workspace',
    ownerUid,
    departments: [
      { id: 'dept_eng', name: 'Engineering & Product', leadUid: ownerUid },
      { id: 'dept_ops', name: 'Risk & Compliance', leadUid: 'demo_musa' },
    ],
    teams: [
      { id: 'team_core', departmentId: 'dept_eng', name: 'Core Platform', memberUids: [ownerUid, 'demo_tunde'] },
      { id: 'team_compliance', departmentId: 'dept_ops', name: 'NDPA & Audit', memberUids: [ownerUid, 'demo_chidinma', 'demo_musa'] },
    ],
    retentionDays: 365,
    legalHold: false,
    createdAt: iso(-14 * 86400_000),
  };

  const members: WorkspaceMember[] = [
    {
      uid: ownerUid,
      displayName: ownerName,
      email: ownerEmail,
      role: 'owner',
      departmentId: 'dept_eng',
      teamId: 'team_core',
      joinedAt: iso(-14 * 86400_000),
      status: 'active',
    },
    {
      uid: 'demo_tunde',
      displayName: DEMO_CONTACTS[0].displayName,
      email: DEMO_CONTACTS[0].email,
      role: 'admin',
      departmentId: 'dept_eng',
      teamId: 'team_core',
      joinedAt: iso(-10 * 86400_000),
      status: 'active',
    },
    {
      uid: 'demo_chidinma',
      displayName: DEMO_CONTACTS[1].displayName,
      email: DEMO_CONTACTS[1].email,
      role: 'moderator',
      departmentId: 'dept_ops',
      teamId: 'team_compliance',
      joinedAt: iso(-8 * 86400_000),
      status: 'active',
    },
    {
      uid: 'demo_musa',
      displayName: DEMO_CONTACTS[2].displayName,
      email: DEMO_CONTACTS[2].email,
      role: 'member',
      departmentId: 'dept_ops',
      teamId: 'team_compliance',
      joinedAt: iso(-5 * 86400_000),
      status: 'active',
    },
    {
      uid: 'demo_guest_vendor',
      displayName: 'Kemi Adebisi (External Auditor)',
      email: 'kemi.auditor@lagospartner.ng',
      role: 'guest',
      departmentId: 'dept_ops',
      joinedAt: iso(-2 * 86400_000),
      expiresAt: iso(5 * 86400_000),
      status: 'active',
    },
  ];

  const channels: WorkspaceChannel[] = [
    {
      id: 'ch_announcements',
      workspaceId: workspace.id,
      name: 'announcements',
      topic: 'Company-wide releases, compliance updates & executive memos',
      kind: 'announcement',
      departmentId: 'dept_eng',
      disappearingTtlSec: 0,
      aiSummaryOptIn: true,
      createdBy: ownerUid,
      createdAt: iso(-14 * 86400_000),
    },
    {
      id: 'ch_product_launch',
      workspaceId: workspace.id,
      name: 'product-launch',
      topic: 'Sprint deliverables, approvals, and design handoffs',
      kind: 'standard',
      departmentId: 'dept_eng',
      teamId: 'team_core',
      disappearingTtlSec: 0,
      aiSummaryOptIn: true,
      createdBy: ownerUid,
      createdAt: iso(-12 * 86400_000),
    },
    {
      id: 'ch_ndpa_compliance',
      workspaceId: workspace.id,
      name: 'ndpa-compliance',
      topic: 'Nigeria Data Protection Act controls, retention & legal hold',
      kind: 'private',
      departmentId: 'dept_ops',
      teamId: 'team_compliance',
      disappearingTtlSec: 604800,
      aiSummaryOptIn: false,
      createdBy: ownerUid,
      createdAt: iso(-7 * 86400_000),
    },
  ];

  const channelMessages: Record<string, ChannelMessage[]> = {
    ch_announcements: [
      {
        id: 'cmsg_ann_1',
        channelId: 'ch_announcements',
        workspaceId: workspace.id,
        senderUid: ownerUid,
        senderName: ownerName,
        senderRole: 'owner',
        body: 'Q4 Security & NDPA Compliance rollout goes live Friday at 17:00 WAT. All teams must review the updated data retention guide before signing off.',
        seenByUids: [ownerUid, 'demo_tunde', 'demo_chidinma', 'demo_musa'],
        createdAt: iso(-3 * 3600_000),
      },
    ],
    ch_product_launch: [
      {
        id: 'cmsg_prod_1',
        channelId: 'ch_product_launch',
        workspaceId: workspace.id,
        senderUid: 'demo_tunde',
        senderName: 'Tunde Adebayo',
        senderRole: 'admin',
        body: 'BiroBlue mobile onboarding build v2.4 passed QA. Need final sign-off on the payment settlement flow before tomorrow 14:00.',
        seenByUids: [ownerUid, 'demo_tunde'],
        createdAt: iso(-2 * 3600_000),
      },
      {
        id: 'cmsg_prod_1_r1',
        channelId: 'ch_product_launch',
        workspaceId: workspace.id,
        senderUid: 'demo_chidinma',
        senderName: 'Chidinma Okafor',
        senderRole: 'moderator',
        parentMessageId: 'cmsg_prod_1',
        body: 'Latency benchmarks look solid on MTN & Airtel 4G. Can we confirm if biometric App Lock is included in this cut?',
        seenByUids: [ownerUid, 'demo_tunde', 'demo_chidinma'],
        createdAt: iso(-95 * 60_000),
      },
      {
        id: 'cmsg_prod_2',
        channelId: 'ch_product_launch',
        workspaceId: workspace.id,
        senderUid: 'demo_musa',
        senderName: 'Musa Ibrahim',
        senderRole: 'member',
        body: 'Open question: Should external guest accounts expire automatically after 7 days unless renewed by an Admin?',
        seenByUids: [ownerUid, 'demo_musa'],
        createdAt: iso(-45 * 60_000),
      },
    ],
    ch_ndpa_compliance: [
      {
        id: 'cmsg_ndpa_1',
        channelId: 'ch_ndpa_compliance',
        workspaceId: workspace.id,
        senderUid: 'demo_chidinma',
        senderName: 'Chidinma Okafor',
        senderRole: 'moderator',
        body: 'NDPA annual data export drill is scheduled for next Tuesday. Retention policy stays at 365 days unless Legal Hold is engaged.',
        seenByUids: [ownerUid, 'demo_chidinma'],
        createdAt: iso(-5 * 3600_000),
      },
    ],
  };

  const tasks: WorkspaceTask[] = [
    {
      id: 'task_1',
      workspaceId: workspace.id,
      channelId: 'ch_product_launch',
      sourceMessageId: 'cmsg_prod_1',
      title: 'Finalize payment settlement sign-off',
      description: 'Converted from #product-launch message by Tunde Adebayo.',
      assigneeUid: 'demo_tunde',
      assigneeName: 'Tunde Adebayo',
      createdByUid: ownerUid,
      dueDate: iso(86400_000).slice(0, 10),
      priority: 'high',
      status: 'in_progress',
      createdAt: iso(-90 * 60_000),
      updatedAt: iso(-40 * 60_000),
    },
    {
      id: 'task_2',
      workspaceId: workspace.id,
      channelId: 'ch_ndpa_compliance',
      title: 'Verify NDPA Data Export JSON schema',
      description: 'Ensure all PII and audit fields export cleanly.',
      assigneeUid: 'demo_chidinma',
      assigneeName: 'Chidinma Okafor',
      createdByUid: ownerUid,
      dueDate: iso(3 * 86400_000).slice(0, 10),
      priority: 'medium',
      status: 'todo',
      createdAt: iso(-3 * 3600_000),
      updatedAt: iso(-3 * 3600_000),
    },
  ];

  const approvals: ApprovalRequest[] = [
    {
      id: 'appr_1',
      workspaceId: workspace.id,
      channelId: 'ch_product_launch',
      sourceMessageId: 'cmsg_prod_1',
      subject: 'Release v2.4 Android & Web Build',
      details: 'Approve production promotion after biometric App Lock & E2EE checks.',
      fileName: 'Release-Checklist-v2.4.pdf',
      requesterUid: 'demo_tunde',
      requesterName: 'Tunde Adebayo',
      approverUid: ownerUid,
      approverName: ownerName,
      status: 'pending',
      auditTrail: [
        {
          id: 'aud_appr_1',
          actorUid: 'demo_tunde',
          actorName: 'Tunde Adebayo',
          action: 'requested',
          comment: 'Submitted QA report and release bundle.',
          timestamp: iso(-80 * 60_000),
        },
      ],
      createdAt: iso(-80 * 60_000),
      updatedAt: iso(-80 * 60_000),
    },
  ];

  const documents: SharedDocument[] = [
    {
      id: 'doc_ndpa_policy',
      workspaceId: workspace.id,
      channelId: 'ch_ndpa_compliance',
      title: 'NDPA Data Retention & Governance Standard',
      fileName: 'NDPA-Retention-Standard.pdf',
      mimeType: 'application/pdf',
      currentVersion: 2,
      tags: ['ndpa', 'compliance', 'retention'],
      updatedAt: iso(-6 * 3600_000),
      versions: [
        {
          version: 2,
          uploadedByUid: 'demo_chidinma',
          uploadedByName: 'Chidinma Okafor',
          notes: 'Added automated 7-day guest expiration rule & legal hold clause',
          sizeBytes: 248_900,
          createdAt: iso(-6 * 3600_000),
        },
        {
          version: 1,
          uploadedByUid: ownerUid,
          uploadedByName: ownerName,
          notes: 'Initial NDPA compliance draft',
          sizeBytes: 215_400,
          createdAt: iso(-5 * 86400_000),
        },
      ],
    },
    {
      id: 'doc_launch_deck',
      workspaceId: workspace.id,
      channelId: 'ch_product_launch',
      title: 'Q4 Mobile Rollout Architecture',
      fileName: 'Q4-Mobile-Architecture.md',
      mimeType: 'text/markdown',
      currentVersion: 1,
      tags: ['architecture', 'android', 'launch'],
      updatedAt: iso(-2 * 86400_000),
      versions: [
        {
          version: 1,
          uploadedByUid: 'demo_tunde',
          uploadedByName: 'Tunde Adebayo',
          notes: 'Capacitor Android bridge & WebRTC TURN fallback diagram',
          sizeBytes: 42_100,
          createdAt: iso(-2 * 86400_000),
        },
      ],
    },
  ];

  const meetings: MeetingItem[] = [
    {
      id: 'meet_1',
      workspaceId: workspace.id,
      channelId: 'ch_product_launch',
      title: 'Weekly Launch Readiness & Compliance Sync',
      agenda: 'Review approval queue, guest account expiry policy, and mobile rollout KPIs.',
      startIso: iso(24 * 3600_000),
      endIso: iso(25 * 3600_000),
      organizerUid: ownerUid,
      organizerName: ownerName,
      rsvps: {
        [ownerUid]: 'going',
        demo_tunde: 'going',
        demo_chidinma: 'maybe',
      },
      notes: 'Confirm NDPA export payload covers all channel files.',
      actionItems: ['Tunde to finalize Release-Checklist-v2.4.pdf', 'Chidinma to run Tuesday export drill'],
      postedSummaryToChannel: false,
      createdAt: iso(-4 * 3600_000),
    },
  ];

  const callHistory: GroupCallRecord[] = [
    {
      id: 'gcall_1',
      scopeType: 'channel',
      scopeId: 'ch_product_launch',
      title: '#product-launch Standup Call',
      callType: 'VIDEO',
      initiatorUid: ownerUid,
      participantUids: [ownerUid, 'demo_tunde', 'demo_chidinma'],
      status: 'ENDED',
      startedAt: iso(-26 * 3600_000),
      endedAt: iso(-25.5 * 3600_000),
      durationSec: 1800,
    },
    {
      id: 'gcall_2',
      scopeType: 'direct',
      scopeId: 'demo_tunde',
      title: 'Tunde Adebayo',
      callType: 'AUDIO',
      initiatorUid: 'demo_tunde',
      participantUids: [ownerUid, 'demo_tunde'],
      status: 'ENDED',
      startedAt: iso(-3 * 3600_000),
      endedAt: iso(-2.9 * 3600_000),
      durationSec: 360,
    },
  ];

  const scheduledMessages: ScheduledMessage[] = [
    {
      id: 'sched_1',
      targetType: 'channel',
      targetId: 'ch_announcements',
      targetName: '#announcements',
      senderUid: ownerUid,
      body: 'Reminder: Weekly product review starts in 30 minutes.',
      sendAtIso: iso(2 * 3600_000),
      status: 'scheduled',
      createdAt: iso(-30 * 60_000),
    },
  ];

  const reminders: FollowUpReminder[] = [
    {
      id: 'rem_1',
      targetType: 'channel',
      targetId: 'ch_product_launch',
      targetLabel: '#product-launch',
      messageId: 'cmsg_prod_1',
      messageSnippet: 'BiroBlue mobile onboarding build v2.4 passed QA...',
      ownerUid: ownerUid,
      conditionText: 'Remind me if no reply in 24 hours',
      remindAtIso: iso(20 * 3600_000),
      status: 'pending',
      createdAt: iso(-2 * 3600_000),
    },
  ];

  const focusMode: FocusModeSettings = {
    enabled: false,
    workHoursStart: '08:30',
    workHoursEnd: '17:30',
    dndEnabled: true,
    dndStart: '21:00',
    dndEnd: '07:00',
    autoReplyText: 'Currently in Focus Mode. Urgent messages from VIP contacts will still break through.',
    vipUids: ['demo_tunde'],
  };

  const devices: DeviceSession[] = [
    {
      deviceId: 'web_current',
      deviceName: 'ChatMe Web · Chrome Desktop',
      platform: 'WEB',
      locationLabel: 'Lagos, NG',
      lastActiveAt: iso(-60_000),
      current: true,
      revoked: false,
    },
    {
      deviceId: 'android_pixel',
      deviceName: 'ChatMe Android APK',
      platform: 'ANDROID',
      locationLabel: 'Victoria Island, Lagos',
      lastActiveAt: iso(-35 * 60_000),
      current: false,
      revoked: false,
    },
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'audit_1',
      workspaceId: workspace.id,
      actorUid: ownerUid,
      actorName: ownerName,
      action: 'workspace.retention.updated',
      targetLabel: 'Lagos Fintech HQ',
      details: 'Message retention policy set to 365 days',
      createdAt: iso(-5 * 86400_000),
    },
    {
      id: 'audit_2',
      workspaceId: workspace.id,
      actorUid: 'demo_chidinma',
      actorName: 'Chidinma Okafor',
      action: 'document.version.uploaded',
      targetLabel: 'NDPA-Retention-Standard.pdf (v2)',
      details: 'Added guest expiry & legal hold clause',
      createdAt: iso(-6 * 3600_000),
    },
    {
      id: 'audit_3',
      workspaceId: workspace.id,
      actorUid: 'demo_tunde',
      actorName: 'Tunde Adebayo',
      action: 'approval.requested',
      targetLabel: 'Release v2.4 Android & Web Build',
      details: 'Assigned approver: John Jaiyeola',
      createdAt: iso(-80 * 60_000),
    },
  ];

  const webhooks: WebhookSubscription[] = [
    {
      id: 'wh_1',
      workspaceId: workspace.id,
      name: 'Ops Alert Relay',
      url: 'https://hooks.example.com/chatme-events',
      events: ['approval.updated', 'task.created'],
      secretPreview: 'whsec_••••••••94a2',
      active: true,
      lastDeliveryStatus: '200 OK · 2h ago',
      createdAt: iso(-4 * 86400_000),
    },
  ];

  const integrations: ExternalIntegration[] = [
    {
      provider: 'google_calendar',
      label: 'Google Calendar',
      connected: true,
      accountLabel: ownerEmail,
      targetResource: 'Primary Engineering Calendar',
      lastSyncedAt: iso(-2 * 3600_000),
    },
    {
      provider: 'google_drive',
      label: 'Google Drive',
      connected: true,
      accountLabel: ownerEmail,
      targetResource: 'ChatMe Shared Library Vault',
      lastSyncedAt: iso(-4 * 3600_000),
    },
    {
      provider: 'notion',
      label: 'Notion',
      connected: false,
      accountLabel: '',
      targetResource: 'Meeting Notes & Decisions DB',
    },
    {
      provider: 'trello',
      label: 'Trello',
      connected: false,
      accountLabel: '',
      targetResource: 'Product Sprint Board',
    },
  ];

  return {
    workspace,
    members,
    invites: [],
    channels,
    channelMessages,
    tasks,
    approvals,
    documents,
    meetings,
    callHistory,
    scheduledMessages,
    reminders,
    focusMode,
    hiddenConversationIds: [],
    disappearingTtlByConv: {},
    e2eeEnabledByConv: {},
    devices,
    auditLogs,
    ndpaRequests: [],
    apiKeys: [],
    webhooks,
    integrations,
    standups: [],
    polls: [],
    decisions: [],
  };
}
