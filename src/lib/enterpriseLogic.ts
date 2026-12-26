export type WorkspaceRole = 'owner' | 'admin' | 'moderator' | 'member' | 'guest';

export interface WorkspaceDepartment {
  id: string;
  name: string;
  leadUid: string;
}

export interface WorkspaceTeam {
  id: string;
  departmentId: string;
  name: string;
  memberUids: string[];
}

export interface WorkspaceMember {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: WorkspaceRole;
  departmentId?: string;
  teamId?: string;
  joinedAt: string;
  expiresAt?: string; // Mandatory auto-expiry for guest role
  status: 'active' | 'expired' | 'suspended';
}

export interface WorkspaceInvite {
  id: string;
  workspaceId: string;
  workspaceName?: string;
  channel: 'link' | 'email' | 'phone';
  target: string;
  role: WorkspaceRole;
  token: string;
  createdBy: string;
  fromName?: string;
  toUid?: string;
  toName?: string;
  departmentId?: string;
  teamId?: string;
  status?: 'active' | 'accepted' | 'declined' | 'revoked';
  createdAt: string;
  expiresAt: string;
  accepted: boolean;
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
  ownerUid: string;
  memberIds?: string[];
  departments: WorkspaceDepartment[];
  teams: WorkspaceTeam[];
  retentionDays: number; // 0 = unlimited
  legalHold: boolean;
  createdAt: string;
}

export type ChannelKind = 'standard' | 'announcement' | 'private';

export interface WorkspaceChannel {
  id: string;
  workspaceId: string;
  name: string;
  topic: string;
  kind: ChannelKind;
  departmentId?: string;
  teamId?: string;
  disappearingTtlSec: number; // 0 = off
  aiSummaryOptIn: boolean;
  createdBy: string;
  createdAt: string;
}

export interface BotInteractiveButton {
  id: string;
  label: string;
  action: 'complete_task' | 'approve_item' | 'reject_item' | 'rsvp_going' | 'open_workhub';
  targetId?: string;
}

export interface ChannelMessage {
  id: string;
  channelId: string;
  workspaceId: string;
  senderUid: string;
  senderName: string;
  senderRole?: WorkspaceRole;
  body: string;
  parentMessageId?: string; // When set, reply belongs to a thread
  seenByUids: string[]; // Used for Announcement read analytics
  isBot?: boolean;
  botButtons?: BotInteractiveButton[];
  attachmentName?: string;
  attachmentUrl?: string;
  expiresAt?: string;
  createdAt: string;
  deletedAt?: string;
  urgency?: 'normal' | 'urgent' | 'safety';
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'todo' | 'in_progress' | 'done';

export interface WorkspaceTask {
  id: string;
  workspaceId: string;
  channelId?: string;
  sourceConversationId?: string;
  sourceMessageId?: string;
  title: string;
  description: string;
  assigneeUid: string;
  assigneeName: string;
  createdByUid: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  requesterUid?: string;
  proofRequired?: boolean;
  proofStatus?: 'none' | 'submitted' | 'accepted' | 'rejected';
  acceptedProofId?: string;
  blockedByIds?: string[];
  createdAt: string;
  updatedAt: string;
}

export type ApprovalDecision = 'pending' | 'approved' | 'rejected';

export interface ApprovalAuditEntry {
  id: string;
  actorUid: string;
  actorName: string;
  action: 'requested' | 'approved' | 'rejected' | 'commented';
  comment?: string;
  timestamp: string;
}

export interface ApprovalRequest {
  id: string;
  workspaceId: string;
  channelId?: string;
  conversationId?: string;
  sourceMessageId?: string;
  subject: string;
  details: string;
  fileName?: string;
  requesterUid: string;
  requesterName: string;
  approverUid: string;
  approverName: string;
  status: ApprovalDecision;
  auditTrail: ApprovalAuditEntry[];
  createdAt: string;
  updatedAt: string;
}

export const MAX_SHARED_DOC_BYTES = 5 * 1024 * 1024;
export const SHARED_DOC_CHUNK_SIZE = 450_000;
export const MAX_SHARED_DOC_CHUNKS = 25;

export interface DocumentVersion {
  id?: string;
  version: number;
  fileName?: string;
  mimeType?: string;
  chunkCount?: number;
  uploadedByUid: string;
  uploadedByName: string;
  notes: string;
  sizeBytes: number;
  dataUrl?: string;
  createdAt: string;
}

export interface SharedDocument {
  id: string;
  workspaceId: string;
  channelId: string;
  title: string;
  fileName: string;
  mimeType: string;
  currentVersion: number;
  versions: DocumentVersion[];
  tags: string[];
  createdByUid?: string;
  updatedAt: string;
}

export type RsvpStatus = 'going' | 'maybe' | 'declined';

export interface MeetingItem {
  id: string;
  workspaceId: string;
  channelId: string;
  title: string;
  agenda: string;
  startIso: string;
  endIso: string;
  organizerUid: string;
  organizerName: string;
  rsvps: Record<string, RsvpStatus>;
  notes: string;
  actionItems: string[];
  postedSummaryToChannel: boolean;
  /** Optional in-memory/live-event tag; omitted from Firestore meetings doc to satisfy strict rules. */
  teamId?: string;
  createdAt: string;
}

export interface GroupCallRecord {
  id: string;
  scopeType: 'direct' | 'channel';
  scopeId: string;
  title: string;
  callType: 'AUDIO' | 'VIDEO';
  initiatorUid: string;
  participantUids: string[];
  status: 'ACTIVE' | 'ENDED' | 'MISSED';
  startedAt: string;
  endedAt?: string;
  durationSec: number;
}

export interface ScheduledMessage {
  id: string;
  targetType: 'conversation' | 'channel';
  targetId: string;
  targetName: string;
  senderUid: string;
  body: string;
  sendAtIso: string;
  status: 'scheduled' | 'sent' | 'canceled';
  createdAt: string;
}

export interface FollowUpReminder {
  id: string;
  targetType: 'conversation' | 'channel';
  targetId: string;
  targetLabel: string;
  messageId?: string;
  messageSnippet: string;
  ownerUid: string;
  conditionText: string;
  remindAtIso: string;
  status: 'pending' | 'triggered' | 'dismissed';
  createdAt: string;
}

export interface FocusModeSettings {
  enabled: boolean;
  workHoursStart: string; // "09:00"
  workHoursEnd: string; // "17:00"
  dndEnabled: boolean;
  dndStart: string; // "21:00"
  dndEnd: string; // "07:00"
  autoReplyText: string;
  vipUids: string[];
}

export interface DeviceSession {
  deviceId: string;
  deviceName: string;
  platform: 'WEB' | 'ANDROID' | 'IOS';
  locationLabel: string;
  lastActiveAt: string;
  current: boolean;
  revoked: boolean;
}

export interface AuditLogEntry {
  id: string;
  workspaceId: string;
  actorUid: string;
  actorName: string;
  action: string;
  targetLabel: string;
  details: string;
  createdAt: string;
}

export interface NdpaComplianceRequest {
  id: string;
  type: 'export' | 'deletion';
  requesterUid: string;
  requesterEmail: string;
  status: 'completed' | 'queued';
  reason?: string;
  createdAt: string;
}

export type ScopedApiKeyScope =
  | 'read:messages'
  | 'write:messages'
  | 'read:tasks'
  | 'manage:webhooks';

export interface ScopedApiKey {
  id: string;
  workspaceId: string;
  name: string;
  prefix: string;
  keyHash: string;
  scopes: ScopedApiKeyScope[];
  createdAt: string;
  lastUsedAt?: string;
  revoked: boolean;
}

export interface WebhookSubscription {
  id: string;
  workspaceId: string;
  name: string;
  url: string;
  events: Array<'message.created' | 'task.created' | 'approval.updated' | 'meeting.created'>;
  secretPreview: string;
  active: boolean;
  lastDeliveryStatus?: string;
  createdAt: string;
}

export type ExternalToolProvider =
  | 'google_calendar'
  | 'google_drive'
  | 'notion'
  | 'trello';

export interface ExternalIntegration {
  provider: ExternalToolProvider;
  label: string;
  connected: boolean;
  accountLabel: string;
  targetResource: string;
  lastSyncedAt?: string;
}

export interface AISummaryResult {
  decisions: string[];
  openQuestions: string[];
  deadlines: string[];
  summaryBullets: string[];
  generatedAt: string;
  messageCount: number;
}

// --- RBAC & Guest Expiration ---

export function isMemberAccessActive(member: WorkspaceMember, nowMs = Date.now()): boolean {
  if (member.status !== 'active') return false;
  if (member.role === 'guest' && member.expiresAt) {
    const expMs = Date.parse(member.expiresAt);
    if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
  }
  return true;
}

export function canMemberPostInChannel(
  member: WorkspaceMember | undefined,
  channel: WorkspaceChannel,
  nowMs = Date.now(),
): boolean {
  if (!member || !isMemberAccessActive(member, nowMs)) return false;
  if (channel.kind === 'announcement') {
    return member.role === 'owner' || member.role === 'admin' || member.role === 'moderator';
  }
  return true;
}

export function canMemberManageWorkspace(
  member: WorkspaceMember | undefined,
  nowMs = Date.now(),
): boolean {
  if (!member || !isMemberAccessActive(member, nowMs)) return false;
  return member.role === 'owner' || member.role === 'admin';
}

export function canMemberModerateChannel(
  member: WorkspaceMember | undefined,
  nowMs = Date.now(),
): boolean {
  if (!member || !isMemberAccessActive(member, nowMs)) return false;
  return member.role === 'owner' || member.role === 'admin' || member.role === 'moderator';
}

export function addDepartmentToWorkspace(
  workspace: Workspace,
  name: string,
  leadUid: string,
  deptId = `dept_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
): Workspace {
  const cleanName = name.trim().slice(0, 80);
  if (!cleanName) return workspace;
  return {
    ...workspace,
    departments: [
      ...workspace.departments,
      { id: deptId, name: cleanName, leadUid },
    ],
  };
}

export function addTeamToWorkspace(
  workspace: Workspace,
  departmentId: string,
  name: string,
  memberUids: string[] = [],
  teamId = `team_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
): Workspace {
  const cleanName = name.trim().slice(0, 80);
  if (!cleanName || !departmentId) return workspace;
  return {
    ...workspace,
    teams: [
      ...workspace.teams,
      {
        id: teamId,
        departmentId,
        name: cleanName,
        memberUids: Array.from(new Set(memberUids.filter(Boolean))),
      },
    ],
  };
}

export function toggleMemberInTeam(
  workspace: Workspace,
  teamId: string,
  memberUid: string,
): Workspace {
  if (!memberUid) return workspace;
  return {
    ...workspace,
    teams: workspace.teams.map((t) => {
      if (t.id !== teamId) return t;
      const exists = t.memberUids.includes(memberUid);
      return {
        ...t,
        memberUids: exists
          ? t.memberUids.filter((id) => id !== memberUid)
          : [...t.memberUids, memberUid],
      };
    }),
  };
}

export function buildWorkspaceMemberRecord(params: {
  uid?: string;
  displayName: string;
  email?: string;
  phone?: string;
  role: WorkspaceRole;
  departmentId?: string;
  teamId?: string;
  guestDays?: number;
  nowMs?: number;
}): WorkspaceMember {
  const nowMs = params.nowMs ?? Date.now();
  const safeUid =
    params.uid?.trim() ||
    `person_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanName = params.displayName.trim().slice(0, 80) || 'Team Member';
  const guestDays = Math.max(1, Math.min(365, params.guestDays ?? 7));

  return {
    uid: safeUid,
    displayName: cleanName,
    email: (params.email || '').trim().slice(0, 254),
    ...(params.phone?.trim() ? { phone: params.phone.trim().slice(0, 40) } : {}),
    role: params.role,
    ...(params.departmentId ? { departmentId: params.departmentId } : {}),
    ...(params.teamId ? { teamId: params.teamId } : {}),
    joinedAt: new Date(nowMs).toISOString(),
    ...(params.role === 'guest'
      ? { expiresAt: new Date(nowMs + guestDays * 86400_000).toISOString() }
      : {}),
    status: 'active',
  };
}

// --- Announcement Read Analytics ---

export function getAnnouncementReadAnalytics(
  message: ChannelMessage,
  activeMembers: WorkspaceMember[],
): {
  seenCount: number;
  totalMembers: number;
  readRatePct: number;
  seenByNames: string[];
  unseenNames: string[];
} {
  const seenSet = new Set(message.seenByUids);
  const seenByNames: string[] = [];
  const unseenNames: string[] = [];

  for (const m of activeMembers) {
    if (seenSet.has(m.uid)) {
      seenByNames.push(m.displayName);
    } else {
      unseenNames.push(m.displayName);
    }
  }
  const totalMembers = activeMembers.length;
  const seenCount = seenByNames.length;
  const readRatePct = totalMembers > 0 ? Math.round((seenCount / totalMembers) * 100) : 0;
  return { seenCount, totalMembers, readRatePct, seenByNames, unseenNames };
}

// --- Thread Replies ---

export function getThreadReplies(
  messages: ChannelMessage[],
  parentMessageId: string,
): ChannelMessage[] {
  return messages
    .filter((m) => m.parentMessageId === parentMessageId && !m.deletedAt)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function countThreadRepliesByParent(messages: ChannelMessage[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const m of messages) {
    if (m.parentMessageId && !m.deletedAt) {
      counts[m.parentMessageId] = (counts[m.parentMessageId] || 0) + 1;
    }
  }
  return counts;
}

// --- Documents Versioning & Search ---

export function addDocumentVersion(
  doc: SharedDocument,
  uploaderUid: string,
  uploaderName: string,
  notes: string,
  sizeBytes: number,
  dataUrl?: string,
  nowIso = new Date().toISOString(),
  extra?: {
    id?: string;
    fileName?: string;
    mimeType?: string;
    chunkCount?: number;
  },
): SharedDocument {
  const nextVersion = doc.currentVersion + 1;
  const resolvedFileName = extra?.fileName?.trim() || doc.fileName;
  const resolvedMimeType = extra?.mimeType?.trim() || doc.mimeType;
  return {
    ...doc,
    fileName: resolvedFileName,
    mimeType: resolvedMimeType,
    currentVersion: nextVersion,
    updatedAt: nowIso,
    versions: [
      {
        id: extra?.id,
        version: nextVersion,
        fileName: resolvedFileName,
        mimeType: resolvedMimeType,
        chunkCount: extra?.chunkCount,
        uploadedByUid: uploaderUid,
        uploadedByName: uploaderName,
        notes: notes.trim() || `Revision v${nextVersion}`,
        sizeBytes,
        dataUrl,
        createdAt: nowIso,
      },
      ...doc.versions,
    ],
  };
}

export function canEditSharedDocument(
  doc: Pick<SharedDocument, 'createdByUid' | 'versions'>,
  currentUid: string,
  currentRole?: WorkspaceRole,
): { allowed: boolean; reason?: string } {
  if (!currentUid) {
    return {
      allowed: false,
      reason: 'Sign in to upload new versions or bump this document.',
    };
  }
  if (currentRole === 'owner' || currentRole === 'admin') {
    return { allowed: true };
  }
  const earliestVersion =
    doc.versions.length > 0
      ? [...doc.versions].sort((a, b) => a.version - b.version)[0]
      : undefined;
  const ownerUid = doc.createdByUid || earliestVersion?.uploadedByUid;
  if (ownerUid && ownerUid === currentUid) {
    return { allowed: true };
  }
  return {
    allowed: false,
    reason: 'Only owners, admins, or the uploader can upload new versions or bump.',
  };
}

export type SharedDocumentPreviewKind = 'image' | 'pdf' | 'text' | 'unsupported';

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'csv',
  'tsv',
  'json',
  'log',
  'xml',
  'yml',
  'yaml',
  'ini',
  'env',
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'css',
  'sql',
  'sh',
]);

const EXTENSION_MIME_MAP: Record<string, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  bmp: 'image/bmp',
  avif: 'image/avif',
  txt: 'text/plain',
  md: 'text/markdown',
  markdown: 'text/markdown',
  csv: 'text/csv',
  tsv: 'text/tab-separated-values',
  json: 'application/json',
  log: 'text/plain',
  xml: 'application/xml',
  yml: 'text/yaml',
  yaml: 'text/yaml',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xls: 'application/vnd.ms-excel',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ppt: 'application/vnd.ms-powerpoint',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

function getFileExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  if (dot < 0 || dot === fileName.length - 1) return '';
  return fileName.slice(dot + 1).toLowerCase();
}

export function inferMimeTypeFromFileName(fileName: string, providedMime?: string): string {
  const clean = (providedMime || '').trim().toLowerCase();
  if (clean && clean !== 'application/octet-stream') return clean;
  const ext = getFileExtension(fileName);
  return EXTENSION_MIME_MAP[ext] || 'application/octet-stream';
}

export function getSharedDocumentPreviewKind(
  mimeType: string,
  fileName: string,
): SharedDocumentPreviewKind {
  const mime = inferMimeTypeFromFileName(fileName, mimeType);
  const ext = getFileExtension(fileName);

  if (
    mime === 'image/png' ||
    mime === 'image/jpeg' ||
    mime === 'image/gif' ||
    mime === 'image/webp' ||
    mime === 'image/bmp' ||
    mime === 'image/avif'
  ) {
    return 'image';
  }
  if (mime === 'application/pdf' || ext === 'pdf') {
    return 'pdf';
  }
  if (
    (mime.startsWith('text/') && mime !== 'text/html') ||
    mime === 'application/json' ||
    mime === 'application/xml' ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    return 'text';
  }
  return 'unsupported';
}

export function searchSharedDocuments(
  docs: SharedDocument[],
  channelId: string | 'ALL',
  queryText: string,
): SharedDocument[] {
  const q = queryText.trim().toLowerCase();
  return docs.filter((d) => {
    if (channelId !== 'ALL' && d.channelId !== channelId) return false;
    if (!q) return true;
    return (
      d.title.toLowerCase().includes(q) ||
      d.fileName.toLowerCase().includes(q) ||
      d.tags.some((t) => t.toLowerCase().includes(q)) ||
      d.versions.some((v) => v.notes.toLowerCase().includes(q))
    );
  });
}

// --- Calendar Sync (.ics & Google Calendar Link) ---

function formatIcsTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '20260101T090000Z';
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(raw: string): string {
  return raw.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

export function buildMeetingIcsContent(meeting: MeetingItem): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ChatMe//Enterprise Scheduling//EN',
    'BEGIN:VEVENT',
    `UID:${meeting.id}@chatme.app`,
    `DTSTAMP:${formatIcsTimestamp(meeting.createdAt)}`,
    `DTSTART:${formatIcsTimestamp(meeting.startIso)}`,
    `DTEND:${formatIcsTimestamp(meeting.endIso)}`,
    `SUMMARY:${escapeIcsText(meeting.title)}`,
    `DESCRIPTION:${escapeIcsText(meeting.agenda)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n');
}

export function buildGoogleCalendarUrl(meeting: MeetingItem): string {
  const dates = `${formatIcsTimestamp(meeting.startIso)}/${formatIcsTimestamp(meeting.endIso)}`;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: meeting.title,
    dates,
    details: meeting.agenda,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

// --- Focus Mode, Work Hours & VIP Routing ---

function parseHhMmToMinutes(hhmm: string): number {
  const match = hhmm.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

function isTimeInRange(currentMin: number, startMin: number, endMin: number): boolean {
  if (startMin <= endMin) {
    return currentMin >= startMin && currentMin < endMin;
  }
  // Overnight wrap (e.g., 21:00 to 07:00)
  return currentMin >= startMin || currentMin < endMin;
}

export function evaluateFocusRouting(
  settings: FocusModeSettings,
  senderUid: string,
  nowDate = new Date(),
): {
  allowNotification: boolean;
  shouldSendAutoReply: boolean;
  reason: 'normal' | 'vip_breakthrough' | 'dnd_muted' | 'outside_work_hours';
} {
  if (!settings.enabled) {
    return { allowNotification: true, shouldSendAutoReply: false, reason: 'normal' };
  }
  if (settings.vipUids.includes(senderUid)) {
    return { allowNotification: true, shouldSendAutoReply: false, reason: 'vip_breakthrough' };
  }
  const nowMin = nowDate.getHours() * 60 + nowDate.getMinutes();
  if (
    settings.dndEnabled &&
    isTimeInRange(nowMin, parseHhMmToMinutes(settings.dndStart), parseHhMmToMinutes(settings.dndEnd))
  ) {
    return { allowNotification: false, shouldSendAutoReply: true, reason: 'dnd_muted' };
  }
  const inWorkHours = isTimeInRange(
    nowMin,
    parseHhMmToMinutes(settings.workHoursStart),
    parseHhMmToMinutes(settings.workHoursEnd),
  );
  if (!inWorkHours) {
    return { allowNotification: false, shouldSendAutoReply: true, reason: 'outside_work_hours' };
  }
  return { allowNotification: true, shouldSendAutoReply: false, reason: 'normal' };
}

// --- Scheduled Messages, Follow-Ups & Disappearing Messages ---

export function getDueScheduledMessages(
  items: ScheduledMessage[],
  nowMs = Date.now(),
): ScheduledMessage[] {
  return items.filter(
    (s) => s.status === 'scheduled' && Date.parse(s.sendAtIso) <= nowMs,
  );
}

export function getDueFollowUpReminders(
  reminders: FollowUpReminder[],
  nowMs = Date.now(),
): FollowUpReminder[] {
  return reminders.filter(
    (r) => r.status === 'pending' && Date.parse(r.remindAtIso) <= nowMs,
  );
}

export function computeDisappearingExpiryIso(
  ttlSeconds: number,
  createdAtIso = new Date().toISOString(),
): string | undefined {
  if (!ttlSeconds || ttlSeconds <= 0) return undefined;
  const start = Date.parse(createdAtIso);
  if (Number.isNaN(start)) return undefined;
  return new Date(start + ttlSeconds * 1000).toISOString();
}

export function isMessageExpiredByTimer(
  expiresAt: string | undefined,
  nowMs = Date.now(),
): boolean {
  if (!expiresAt) return false;
  const exp = Date.parse(expiresAt);
  return !Number.isNaN(exp) && exp <= nowMs;
}

// --- Retention Policies & Legal Hold ---

export function canDeleteMessageUnderCompliance(
  workspace: Workspace | null | undefined,
): {
  allowed: boolean;
  reason?: string;
} {
  if (workspace?.legalHold) {
    return {
      allowed: false,
      reason: 'Legal Hold is active for this organization. Message and file deletion is locked.',
    };
  }
  return { allowed: true };
}

// --- Bot Slash Commands ---

export type ParsedSlashCommand =
  | { kind: 'task'; title: string }
  | { kind: 'approve'; subject: string }
  | { kind: 'remind'; condition: string }
  | { kind: 'meet'; title: string }
  | { kind: 'summary' }
  | { kind: 'help' }
  | null;

export function parseSlashCommand(input: string): ParsedSlashCommand {
  const trimmed = input.trim();
  if (!trimmed.startsWith('/')) return null;
  const spaceIdx = trimmed.indexOf(' ');
  const cmd = (spaceIdx === -1 ? trimmed.slice(1) : trimmed.slice(1, spaceIdx)).toLowerCase();
  const arg = spaceIdx === -1 ? '' : trimmed.slice(spaceIdx + 1).trim();

  switch (cmd) {
    case 'task':
      return { kind: 'task', title: arg || 'Follow up on team action item' };
    case 'approve':
      return { kind: 'approve', subject: arg || 'Sign-off requested by team' };
    case 'remind':
      return { kind: 'remind', condition: arg || 'Follow up if no reply in 24 hours' };
    case 'meet':
      return { kind: 'meet', title: arg || 'Quick Team Sync' };
    case 'summary':
      return { kind: 'summary' };
    case 'help':
      return { kind: 'help' };
    default:
      return null;
  }
}

// --- Scoped API Keys & NDPA Export ---

export async function generateScopedApiKeyMaterial(
  workspaceId: string,
  name: string,
  scopes: ScopedApiKeyScope[],
): Promise<{ rawSecret: string; keyRecord: ScopedApiKey }> {
  const randomBytes = globalThis.crypto.getRandomValues(new Uint8Array(18));
  const token = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const rawSecret = `cm_live_${token}`;
  const prefix = rawSecret.slice(0, 14);
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(rawSecret),
  );
  const keyHash = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  return {
    rawSecret,
    keyRecord: {
      id: `key_${Date.now().toString(36)}`,
      workspaceId,
      name: name.trim() || 'API Integration Key',
      prefix,
      keyHash,
      scopes,
      createdAt: new Date().toISOString(),
      revoked: false,
    },
  };
}

export function buildNdpaExportPayload(params: {
  user: { uid: string; email: string; displayName: string; about: string };
  workspace: Workspace;
  tasks: WorkspaceTask[];
  approvals: ApprovalRequest[];
  meetings: MeetingItem[];
  auditLogs: AuditLogEntry[];
  messageCount: number;
}): string {
  return JSON.stringify(
    {
      schema: 'chatme-ndpa-export-v1',
      regulation: 'Nigeria Data Protection Act (NDPA)',
      exportedAt: new Date().toISOString(),
      subject: params.user,
      workspaceSummary: {
        id: params.workspace.id,
        name: params.workspace.name,
        retentionDays: params.workspace.retentionDays,
        legalHold: params.workspace.legalHold,
      },
      counts: {
        directAndChannelMessages: params.messageCount,
        tasks: params.tasks.length,
        approvals: params.approvals.length,
        meetings: params.meetings.length,
        auditLogs: params.auditLogs.length,
      },
      tasks: params.tasks,
      approvals: params.approvals,
      meetings: params.meetings,
      auditLogs: params.auditLogs,
    },
    null,
    2,
  );
}

// --- Team Owner/Admin Governance & Collaborative Hub Logic ---

export type StandupStatus = 'on_track' | 'need_help' | 'blocked';

export interface TeamStandupEntry {
  id: string;
  workspaceId: string;
  teamId: string;
  authorUid: string;
  authorName: string;
  yesterday: string;
  today: string;
  blockers: string;
  status: StandupStatus;
  createdAt: string;
}

export interface TeamPollOption {
  id: string;
  label: string;
  voterUids: string[];
}

export interface TeamPoll {
  id: string;
  workspaceId: string;
  teamId: string;
  question: string;
  options: TeamPollOption[];
  createdByUid: string;
  createdByName: string;
  createdAt: string;
}

export interface TeamDecision {
  id: string;
  workspaceId: string;
  teamId: string;
  title: string;
  rationale: string;
  decidedByUid: string;
  decidedByName: string;
  createdAt: string;
}

export interface TeamMemberProgressRow {
  uid: string;
  displayName: string;
  role: WorkspaceRole;
  totalTasks: number;
  doneTasks: number;
  inProgressTasks: number;
  todoTasks: number;
  completionPct: number;
  overdueTasks: number;
}

export interface TeamProgressSummary {
  totalTasks: number;
  doneTasks: number;
  inProgressTasks: number;
  todoTasks: number;
  overdueTasks: number;
  completionPct: number;
  byMember: TeamMemberProgressRow[];
}

export function isWorkspaceCreator(
  uid: string | undefined,
  workspace: Workspace | null | undefined,
): boolean {
  if (!uid || !workspace) return false;
  return workspace.ownerUid === uid;
}

export function canMemberManageAdmins(
  actor: WorkspaceMember | undefined,
  workspace: Workspace | null | undefined,
  nowMs = Date.now(),
): boolean {
  if (!actor || !workspace || !isMemberAccessActive(actor, nowMs)) return false;
  return actor.role === 'owner' || actor.uid === workspace.ownerUid;
}

export function canMemberAssignRole(
  actor: WorkspaceMember | undefined,
  workspace: Workspace | null | undefined,
  target: WorkspaceMember,
  nextRole: WorkspaceRole,
  nowMs = Date.now(),
): boolean {
  if (!actor || !workspace || !isMemberAccessActive(actor, nowMs)) return false;
  // Owner row is immutable and nobody else can be promoted to owner
  if (target.role === 'owner' || target.uid === workspace.ownerUid) return false;
  if (nextRole === 'owner') return false;

  const actorIsOwner = canMemberManageAdmins(actor, workspace, nowMs);
  if (actorIsOwner) return true;

  // Promoted admins can manage moderator/member/guest, never promote/demote other admins
  if (actor.role === 'admin') {
    return target.role !== 'admin' && nextRole !== 'admin';
  }
  return false;
}

export function computeTeamProgress(
  teamMemberUids: string[],
  tasks: WorkspaceTask[],
  members: WorkspaceMember[],
  nowMs = Date.now(),
): TeamProgressSummary {
  const memberSet = new Set(teamMemberUids);
  const relevantTasks =
    memberSet.size > 0
      ? tasks.filter((t) => memberSet.has(t.assigneeUid))
      : [];

  let doneTasks = 0;
  let inProgressTasks = 0;
  let todoTasks = 0;
  let overdueTasks = 0;

  for (const t of relevantTasks) {
    if (t.status === 'done') {
      doneTasks += 1;
    } else if (t.status === 'in_progress') {
      inProgressTasks += 1;
    } else {
      todoTasks += 1;
    }
    if (t.status !== 'done' && t.dueDate) {
      const dueMs = Date.parse(t.dueDate);
      if (!Number.isNaN(dueMs) && dueMs < nowMs) {
        overdueTasks += 1;
      }
    }
  }

  const byMember: TeamMemberProgressRow[] = teamMemberUids.map((uid) => {
    const m = members.find((item) => item.uid === uid);
    const mine = relevantTasks.filter((t) => t.assigneeUid === uid);
    const mDone = mine.filter((t) => t.status === 'done').length;
    const mInProg = mine.filter((t) => t.status === 'in_progress').length;
    const mTodo = mine.filter((t) => t.status === 'todo').length;
    const mOverdue = mine.filter((t) => {
      if (t.status === 'done' || !t.dueDate) return false;
      const dueMs = Date.parse(t.dueDate);
      return !Number.isNaN(dueMs) && dueMs < nowMs;
    }).length;
    return {
      uid,
      displayName: m?.displayName || uid,
      role: m?.role || 'member',
      totalTasks: mine.length,
      doneTasks: mDone,
      inProgressTasks: mInProg,
      todoTasks: mTodo,
      completionPct: mine.length > 0 ? Math.round((mDone / mine.length) * 100) : 0,
      overdueTasks: mOverdue,
    };
  });

  const totalTasks = relevantTasks.length;
  return {
    totalTasks,
    doneTasks,
    inProgressTasks,
    todoTasks,
    overdueTasks,
    completionPct: totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0,
    byMember,
  };
}

export function toggleTeamPollVote(
  poll: TeamPoll,
  optionId: string,
  voterUid: string,
): TeamPoll {
  return {
    ...poll,
    options: poll.options.map((opt) => {
      const withoutVoter = opt.voterUids.filter((u) => u !== voterUid);
      if (opt.id !== optionId) {
        return { ...opt, voterUids: withoutVoter };
      }
      const alreadyVoted = opt.voterUids.includes(voterUid);
      return {
        ...opt,
        voterUids: alreadyVoted ? withoutVoter : [...withoutVoter, voterUid],
      };
    }),
  };
}

export type TeamAlertKind =
  | 'call'
  | 'screen'
  | 'coscreen'
  | 'task'
  | 'meeting'
  | 'standup'
  | 'poll'
  | 'decision'
  | 'role';

export type TeamCallMode = 'VOICE' | 'VIDEO' | 'SCREEN' | 'COSCREEN';

export interface TeamActivityAlert {
  id: string;
  workspaceId: string;
  teamId: string;
  teamName: string;
  kind: TeamAlertKind;
  title: string;
  body: string;
  actorUid: string;
  actorName: string;
  actionRefId?: string;
  seenByUids: string[];
  createdAt: string;
}

export interface LiveTeamCallDoc {
  id: string;
  workspaceId: string;
  teamId: string;
  teamName: string;
  title: string;
  mode: TeamCallMode;
  callType: 'AUDIO' | 'VIDEO';
  initiatorUid: string;
  initiatorName: string;
  participantUids: string[];
  activeParticipantUids: string[];
  status: 'ACTIVE' | 'ENDED';
  coControlGranted: boolean;
  strokesJson?: string;
  pinsJson?: string;
  startedAt: string;
  updatedAt: string;
  endedAt?: string;
  /** Optional linked scheduled meeting (in-memory/live-event only; omitted from Firestore teamCalls doc). */
  meetingId?: string;
  meetingAgenda?: string;
}

export interface MeetingChatMessage {
  id: string;
  callId: string;
  senderUid: string;
  senderName: string;
  body: string;
  createdAt: string;
}

export interface MeetingReaction {
  id: string;
  callId: string;
  uid: string;
  name: string;
  emoji: string;
  createdAt: string;
}

export interface MeetingMediaStatus {
  muted: boolean;
  videoOff: boolean;
  sharingScreen: boolean;
  updatedAt: string;
}

export interface MeetingQuickPollOption {
  id: string;
  text: string;
}

export interface MeetingQuickPoll {
  id: string;
  callId: string;
  question: string;
  options: MeetingQuickPollOption[];
  votes: Record<string, string>; // uid -> optionId
  createdByUid: string;
  createdByName: string;
  createdAt: string;
}

export interface MeetingRoomLiveState {
  chat: MeetingChatMessage[];
  raisedHandUids: string[];
  reactions: MeetingReaction[];
  mediaStates: Record<string, MeetingMediaStatus>;
  polls: MeetingQuickPoll[];
  presentingUid: string | null;
  locked: boolean;
  waitingRoomEnabled: boolean;
  waitingUids: string[];
  admittedUids: string[];
  removedUids: string[];
  coHostUids: string[];
  muteAllSeq: number;
  notes: string;
  actionItems: string[];
  updatedAt: string;
}

export function createEmptyMeetingRoomState(): MeetingRoomLiveState {
  return {
    chat: [],
    raisedHandUids: [],
    reactions: [],
    mediaStates: {},
    polls: [],
    presentingUid: null,
    locked: false,
    waitingRoomEnabled: false,
    waitingUids: [],
    admittedUids: [],
    removedUids: [],
    coHostUids: [],
    muteAllSeq: 0,
    notes: '',
    actionItems: [],
    updatedAt: '',
  };
}

export function formatMeetingDuration(totalSec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSec) ? totalSec : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function formatMeetingCode(rawId: string): string {
  const cleaned = rawId.toLowerCase().replace(/[^a-z0-9]/g, '');
  let hash = 0;
  for (let i = 0; i < cleaned.length; i += 1) {
    hash = (hash * 31 + cleaned.charCodeAt(i)) >>> 0;
  }
  const base = (hash.toString(36) + 'k9m2p7q4x').slice(0, 9);
  return `${base.slice(0, 3)}-${base.slice(3, 6)}-${base.slice(6, 9)}`;
}

export function buildMeetingJoinUrl(meetingId: string, origin?: string): string {
  const base =
    origin || (typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '');
  const safeId = encodeURIComponent(meetingId);
  return base ? `${base}/?meeting=${safeId}` : `/?meeting=${safeId}`;
}

export function computeMeetingGridClass(count: number, layout: 'gallery' | 'speaker'): string {
  if (layout === 'speaker') {
    return 'grid-cols-1';
  }
  if (count <= 1) return 'grid-cols-1 max-w-3xl mx-auto';
  if (count === 2) return 'grid-cols-1 sm:grid-cols-2';
  if (count === 3) return 'grid-cols-1 sm:grid-cols-3';
  if (count === 4) return 'grid-cols-1 sm:grid-cols-2';
  if (count <= 6) return 'grid-cols-2 lg:grid-cols-3';
  return 'grid-cols-2 md:grid-cols-3 xl:grid-cols-4';
}

export interface MeetingJoinWindowStatus {
  canJoin: boolean;
  startMs: number | null;
  msUntilStart: number;
  countdownLabel: string;
  reason: 'open' | 'not_started';
}

export function getMeetingJoinWindowStatus(
  startIso: string | undefined,
  nowMs = Date.now(),
): MeetingJoinWindowStatus {
  if (!startIso) {
    return { canJoin: true, startMs: null, msUntilStart: 0, countdownLabel: 'Open now', reason: 'open' };
  }
  const startMs = Date.parse(startIso);
  if (Number.isNaN(startMs)) {
    return { canJoin: true, startMs: null, msUntilStart: 0, countdownLabel: 'Open now', reason: 'open' };
  }
  const diff = startMs - nowMs;
  if (diff <= 0) {
    return { canJoin: true, startMs, msUntilStart: 0, countdownLabel: 'Started', reason: 'open' };
  }
  const totalSec = Math.ceil(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  let countdownLabel: string;
  if (days >= 1) {
    countdownLabel = hours > 0 ? `Starts in ${days}d ${hours}h` : `Starts in ${days}d`;
  } else if (hours >= 1) {
    countdownLabel = mins > 0 ? `Starts in ${hours}h ${mins}m` : `Starts in ${hours}h`;
  } else if (mins >= 1) {
    countdownLabel = secs > 0 ? `Starts in ${mins}m ${secs}s` : `Starts in ${mins}m`;
  } else {
    countdownLabel = `Starts in ${secs}s`;
  }
  return { canJoin: false, startMs, msUntilStart: diff, countdownLabel, reason: 'not_started' };
}

export function resolveJoinedParticipantUids(
  activeParticipantUids: string[] | undefined,
  fallbackParticipantUids: string[],
  currentUid: string,
  inLobby: boolean,
): string[] {
  if (Array.isArray(activeParticipantUids)) {
    const joined = activeParticipantUids.filter(Boolean);
    if (inLobby) {
      return Array.from(new Set(joined));
    }
    return Array.from(new Set([...joined, currentUid].filter(Boolean)));
  }
  return Array.from(new Set(fallbackParticipantUids.filter(Boolean)));
}

export function isAlertUnreadForUser(alert: TeamActivityAlert, uid: string): boolean {
  if (!uid) return false;
  if (alert.actorUid === uid) return false;
  return !alert.seenByUids.includes(uid);
}

export function countUnreadTeamAlerts(alerts: TeamActivityAlert[], uid: string): number {
  if (!uid) return 0;
  return alerts.reduce((count, a) => count + (isAlertUnreadForUser(a, uid) ? 1 : 0), 0);
}

export function formatTeamCallModeLabel(mode: TeamCallMode): string {
  switch (mode) {
    case 'VOICE':
      return 'Voice Call';
    case 'VIDEO':
      return 'Video Call';
    case 'SCREEN':
      return 'Screen Share';
    case 'COSCREEN':
      return 'Co-Screen Board';
  }
}

export function upsertById<T extends { id: string }>(list: T[], item: T, maxItems = 100): T[] {
  const existingIdx = list.findIndex((x) => x.id === item.id);
  if (existingIdx === -1) {
    return [item, ...list].slice(0, maxItems);
  }
  const next = list.slice();
  next[existingIdx] = item;
  return next;
}

export const TEAM_LIVE_EVENT_PREFIX = '[[CHATME_TEAM_LIVE]]';
const TEAM_LIVE_EVENT_MAX_LEN = 3900;

export type TeamLiveEventPayload =
  | { kind: 'call'; call: LiveTeamCallDoc }
  | { kind: 'call_join'; callId: string; uid: string; updatedAt: string }
  | { kind: 'call_end'; callId: string; endForAll: boolean; uid: string; updatedAt: string }
  | {
      kind: 'coscreen';
      callId: string;
      coControlGranted?: boolean;
      strokesJson?: string;
      pinsJson?: string;
      updatedAt: string;
    }
  | { kind: 'standup'; entry: TeamStandupEntry }
  | { kind: 'poll'; poll: TeamPoll }
  | { kind: 'poll_vote'; pollId: string; optionId: string; voterUid: string }
  | { kind: 'decision'; decision: TeamDecision }
  | { kind: 'alert'; alert: TeamActivityAlert }
  | { kind: 'alert_seen'; alertIds: string[]; uid: string }
  | { kind: 'meeting'; meeting: MeetingItem; teamId?: string }
  | { kind: 'meeting_rsvp'; meetingId: string; uid: string; status: RsvpStatus }
  | { kind: 'meeting_chat'; callId: string; message: MeetingChatMessage }
  | { kind: 'meeting_hand'; callId: string; uid: string; raised: boolean; updatedAt: string }
  | { kind: 'meeting_reaction'; callId: string; reaction: MeetingReaction }
  | {
      kind: 'meeting_media';
      callId: string;
      uid: string;
      muted: boolean;
      videoOff: boolean;
      sharingScreen: boolean;
      updatedAt: string;
    }
  | { kind: 'meeting_poll'; callId: string; poll: MeetingQuickPoll }
  | { kind: 'meeting_poll_vote'; callId: string; pollId: string; optionId: string; voterUid: string; updatedAt: string }
  | {
      kind: 'meeting_signal';
      id: string;
      callId: string;
      fromUid: string;
      toUid: string;
      signalType: 'hello' | 'offer_part' | 'answer_part' | 'ice' | 'bye';
      sdpId?: string;
      partIndex?: number;
      totalParts?: number;
      data?: string;
      createdAt: string;
    }
  | {
      kind: 'meeting_control';
      callId: string;
      locked?: boolean;
      waitingRoomEnabled?: boolean;
      muteAllSeq?: number;
      waitingAddUid?: string;
      admitUid?: string;
      admitAll?: boolean;
      removeUid?: string;
      coHostUid?: string;
      coHostGranted?: boolean;
      notes?: string;
      actionItems?: string[];
      updatedAt: string;
    }
  | { kind: 'task'; task: WorkspaceTask }
  | { kind: 'task_status'; taskId: string; status: TaskStatus; updatedAt: string }
  | {
      kind: 'plan_update';
      tier: 'free' | 'pro' | 'business';
      billingCycle: 'monthly' | 'annual';
      status: 'active' | 'canceled';
      provider?: 'stripe' | 'paystack' | 'demo';
      updatedAt: string;
    };

export function isTeamLiveEventMessage(body: string): boolean {
  return typeof body === 'string' && body.startsWith(TEAM_LIVE_EVENT_PREFIX);
}

export function encodeTeamLiveEvent(payload: TeamLiveEventPayload): string | null {
  try {
    const encoded = `${TEAM_LIVE_EVENT_PREFIX}${JSON.stringify(payload)}`;
    if (encoded.length > TEAM_LIVE_EVENT_MAX_LEN) {
      // Drop bulky strokes/pins or long meeting notes if payload exceeds Firestore channelMessage body cap
      if (payload.kind === 'coscreen' && payload.strokesJson) {
        try {
          const parsedStrokes = JSON.parse(payload.strokesJson) as unknown[];
          if (Array.isArray(parsedStrokes) && parsedStrokes.length > 0) {
            let keep = Math.min(parsedStrokes.length, 20);
            while (keep > 0) {
              const candidate = `${TEAM_LIVE_EVENT_PREFIX}${JSON.stringify({
                ...payload,
                strokesJson: JSON.stringify(parsedStrokes.slice(-keep)),
              })}`;
              if (candidate.length <= TEAM_LIVE_EVENT_MAX_LEN) return candidate;
              keep = keep > 4 ? Math.floor(keep / 2) : keep - 1;
            }
          }
        } catch {
          // Fall through to dropping strokesJson
        }
        const trimmed = `${TEAM_LIVE_EVENT_PREFIX}${JSON.stringify({
          ...payload,
          strokesJson: undefined,
        })}`;
        return trimmed.length <= TEAM_LIVE_EVENT_MAX_LEN ? trimmed : null;
      }
      if (payload.kind === 'meeting') {
        const trimmed = `${TEAM_LIVE_EVENT_PREFIX}${JSON.stringify({
          kind: 'meeting',
          ...(payload.teamId ? { teamId: payload.teamId } : {}),
          meeting: {
            ...payload.meeting,
            agenda: payload.meeting.agenda.slice(0, 400),
            notes: '',
            actionItems: payload.meeting.actionItems.slice(0, 10),
          },
        })}`;
        return trimmed.length <= TEAM_LIVE_EVENT_MAX_LEN ? trimmed : null;
      }
      return null;
    }
    return encoded;
  } catch {
    return null;
  }
}

export function parseTeamLiveEvent(body: string): TeamLiveEventPayload | null {
  if (!isTeamLiveEventMessage(body)) return null;
  try {
    const parsed = JSON.parse(body.slice(TEAM_LIVE_EVENT_PREFIX.length)) as TeamLiveEventPayload;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.kind !== 'string') {
      return null;
    }
    switch (parsed.kind) {
      case 'call':
        return parsed.call && typeof parsed.call.id === 'string' ? parsed : null;
      case 'call_join':
      case 'call_end':
        return typeof parsed.callId === 'string' && typeof parsed.uid === 'string' ? parsed : null;
      case 'coscreen':
        return typeof parsed.callId === 'string' ? parsed : null;
      case 'standup':
        return parsed.entry && typeof parsed.entry.id === 'string' ? parsed : null;
      case 'poll':
        return parsed.poll && typeof parsed.poll.id === 'string' ? parsed : null;
      case 'poll_vote':
        return typeof parsed.pollId === 'string' &&
          typeof parsed.optionId === 'string' &&
          typeof parsed.voterUid === 'string'
          ? parsed
          : null;
      case 'decision':
        return parsed.decision && typeof parsed.decision.id === 'string' ? parsed : null;
      case 'alert':
        return parsed.alert && typeof parsed.alert.id === 'string' ? parsed : null;
      case 'alert_seen':
        return Array.isArray(parsed.alertIds) && typeof parsed.uid === 'string' ? parsed : null;
      case 'meeting':
        return parsed.meeting &&
          typeof parsed.meeting.id === 'string' &&
          typeof parsed.meeting.title === 'string'
          ? parsed
          : null;
      case 'meeting_rsvp':
        return typeof parsed.meetingId === 'string' &&
          typeof parsed.uid === 'string' &&
          (parsed.status === 'going' || parsed.status === 'maybe' || parsed.status === 'declined')
          ? parsed
          : null;
      case 'meeting_chat':
        return typeof parsed.callId === 'string' &&
          parsed.message &&
          typeof parsed.message.id === 'string' &&
          typeof parsed.message.body === 'string'
          ? parsed
          : null;
      case 'meeting_hand':
        return typeof parsed.callId === 'string' &&
          typeof parsed.uid === 'string' &&
          typeof parsed.raised === 'boolean'
          ? parsed
          : null;
      case 'meeting_reaction':
        return typeof parsed.callId === 'string' &&
          parsed.reaction &&
          typeof parsed.reaction.id === 'string' &&
          typeof parsed.reaction.emoji === 'string'
          ? parsed
          : null;
      case 'meeting_media':
        return typeof parsed.callId === 'string' &&
          typeof parsed.uid === 'string' &&
          typeof parsed.muted === 'boolean' &&
          typeof parsed.videoOff === 'boolean'
          ? parsed
          : null;
      case 'meeting_poll':
        return typeof parsed.callId === 'string' &&
          parsed.poll &&
          typeof parsed.poll.id === 'string' &&
          typeof parsed.poll.question === 'string' &&
          Array.isArray(parsed.poll.options)
          ? parsed
          : null;
      case 'meeting_poll_vote':
        return typeof parsed.callId === 'string' &&
          typeof parsed.pollId === 'string' &&
          typeof parsed.optionId === 'string' &&
          typeof parsed.voterUid === 'string'
          ? parsed
          : null;
      case 'meeting_signal':
        return typeof parsed.id === 'string' &&
          typeof parsed.callId === 'string' &&
          typeof parsed.fromUid === 'string' &&
          typeof parsed.toUid === 'string' &&
          typeof parsed.signalType === 'string'
          ? parsed
          : null;
      case 'meeting_control':
        return typeof parsed.callId === 'string' ? parsed : null;
      case 'task':
        return parsed.task &&
          typeof parsed.task.id === 'string' &&
          typeof parsed.task.title === 'string'
          ? parsed
          : null;
      case 'task_status':
        return typeof parsed.taskId === 'string' &&
          (parsed.status === 'todo' || parsed.status === 'in_progress' || parsed.status === 'done')
          ? parsed
          : null;
      case 'plan_update':
        return (parsed.tier === 'free' || parsed.tier === 'pro' || parsed.tier === 'business') &&
          (parsed.billingCycle === 'monthly' || parsed.billingCycle === 'annual')
          ? parsed
          : null;
      default:
        return null;
    }
  } catch {
    return null;
  }
}

export function foldTeamLiveEvents(
  events: Array<{ payload: TeamLiveEventPayload; createdAt: string }>,
): {
  calls: LiveTeamCallDoc[];
  standups: TeamStandupEntry[];
  polls: TeamPoll[];
  decisions: TeamDecision[];
  alerts: TeamActivityAlert[];
  meetings: MeetingItem[];
  tasks: WorkspaceTask[];
  roomStates: Record<string, MeetingRoomLiveState>;
  latestPlanUpdate: {
    tier: 'free' | 'pro' | 'business';
    billingCycle: 'monthly' | 'annual';
    status: 'active' | 'canceled';
    provider?: 'stripe' | 'paystack' | 'demo';
    updatedAt: string;
  } | null;
} {
  const ordered = [...events].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  let calls: LiveTeamCallDoc[] = [];
  let standups: TeamStandupEntry[] = [];
  let polls: TeamPoll[] = [];
  let decisions: TeamDecision[] = [];
  let alerts: TeamActivityAlert[] = [];
  let meetings: MeetingItem[] = [];
  let tasks: WorkspaceTask[] = [];
  const roomStates: Record<string, MeetingRoomLiveState> = {};
  let latestPlanUpdate: {
    tier: 'free' | 'pro' | 'business';
    billingCycle: 'monthly' | 'annual';
    status: 'active' | 'canceled';
    provider?: 'stripe' | 'paystack' | 'demo';
    updatedAt: string;
  } | null = null;

  const getRoom = (callId: string): MeetingRoomLiveState => {
    if (!roomStates[callId]) {
      roomStates[callId] = createEmptyMeetingRoomState();
    }
    return roomStates[callId];
  };

  for (const item of ordered) {
    const ev = item.payload;
    switch (ev.kind) {
      case 'plan_update': {
        const ts = ev.updatedAt || item.createdAt;
        if (!latestPlanUpdate || ts >= latestPlanUpdate.updatedAt) {
          latestPlanUpdate = {
            tier: ev.tier,
            billingCycle: ev.billingCycle,
            status: ev.status,
            ...(ev.provider ? { provider: ev.provider } : {}),
            updatedAt: ts,
          };
        }
        break;
      }
      case 'call': {
        calls = upsertById(
          calls,
          { ...ev.call, startedAt: ev.call.startedAt || item.createdAt, updatedAt: ev.call.updatedAt || item.createdAt },
          30,
        );
        break;
      }
      case 'call_join': {
        calls = calls.map((c) =>
          c.id === ev.callId
            ? {
                ...c,
                activeParticipantUids: Array.from(new Set([...c.activeParticipantUids, ev.uid])),
                updatedAt: ev.updatedAt || item.createdAt,
              }
            : c,
        );
        break;
      }
      case 'call_end': {
        calls = calls.map((c) => {
          if (c.id !== ev.callId) return c;
          const wasJoined = c.activeParticipantUids.includes(ev.uid);
          const remaining = c.activeParticipantUids.filter((u) => u !== ev.uid);
          const shouldEnd =
            ev.endForAll || c.initiatorUid === ev.uid || (wasJoined && remaining.length === 0);
          return {
            ...c,
            activeParticipantUids: shouldEnd ? [] : remaining,
            status: shouldEnd ? 'ENDED' : 'ACTIVE',
            updatedAt: ev.updatedAt || item.createdAt,
            ...(shouldEnd ? { endedAt: ev.updatedAt || item.createdAt } : {}),
          };
        });
        break;
      }
      case 'coscreen': {
        calls = calls.map((c) =>
          c.id === ev.callId
            ? {
                ...c,
                ...(ev.coControlGranted !== undefined ? { coControlGranted: ev.coControlGranted } : {}),
                ...(ev.strokesJson !== undefined ? { strokesJson: ev.strokesJson } : {}),
                ...(ev.pinsJson !== undefined ? { pinsJson: ev.pinsJson } : {}),
                updatedAt: ev.updatedAt || item.createdAt,
              }
            : c,
        );
        break;
      }
      case 'standup': {
        standups = upsertById(
          standups,
          { ...ev.entry, createdAt: ev.entry.createdAt || item.createdAt },
          60,
        );
        break;
      }
      case 'poll': {
        polls = upsertById(
          polls,
          { ...ev.poll, createdAt: ev.poll.createdAt || item.createdAt },
          40,
        );
        break;
      }
      case 'poll_vote': {
        polls = polls.map((p) =>
          p.id === ev.pollId ? toggleTeamPollVote(p, ev.optionId, ev.voterUid) : p,
        );
        break;
      }
      case 'decision': {
        decisions = upsertById(
          decisions,
          { ...ev.decision, createdAt: ev.decision.createdAt || item.createdAt },
          50,
        );
        break;
      }
      case 'alert': {
        alerts = upsertById(
          alerts,
          { ...ev.alert, createdAt: ev.alert.createdAt || item.createdAt },
          60,
        );
        break;
      }
      case 'alert_seen': {
        const seenSet = new Set(ev.alertIds);
        alerts = alerts.map((a) =>
          seenSet.has(a.id) && !a.seenByUids.includes(ev.uid)
            ? { ...a, seenByUids: [...a.seenByUids, ev.uid] }
            : a,
        );
        break;
      }
      case 'meeting': {
        const resolvedTeamId =
          (typeof ev.teamId === 'string' && ev.teamId) ||
          (typeof ev.meeting.teamId === 'string' && ev.meeting.teamId) ||
          undefined;
        meetings = upsertById(
          meetings,
          {
            ...ev.meeting,
            ...(resolvedTeamId ? { teamId: resolvedTeamId } : {}),
            rsvps: ev.meeting.rsvps || {},
            actionItems: Array.isArray(ev.meeting.actionItems) ? ev.meeting.actionItems : [],
            createdAt: ev.meeting.createdAt || item.createdAt,
          },
          100,
        );
        break;
      }
      case 'meeting_rsvp': {
        meetings = meetings.map((m) =>
          m.id === ev.meetingId
            ? { ...m, rsvps: { ...m.rsvps, [ev.uid]: ev.status } }
            : m,
        );
        break;
      }
      case 'task': {
        tasks = upsertById(
          tasks,
          {
            ...ev.task,
            createdAt: ev.task.createdAt || item.createdAt,
            updatedAt: ev.task.updatedAt || item.createdAt,
          },
          100,
        );
        break;
      }
      case 'task_status': {
        tasks = tasks.map((t) =>
          t.id === ev.taskId
            ? { ...t, status: ev.status, updatedAt: ev.updatedAt || item.createdAt }
            : t,
        );
        break;
      }
      case 'meeting_chat': {
        const room = getRoom(ev.callId);
        if (!room.chat.some((m) => m.id === ev.message.id)) {
          room.chat = [...room.chat, { ...ev.message, createdAt: ev.message.createdAt || item.createdAt }].slice(-120);
        }
        room.updatedAt = ev.message.createdAt || item.createdAt;
        break;
      }
      case 'meeting_hand': {
        const room = getRoom(ev.callId);
        const nextSet = new Set(room.raisedHandUids);
        if (ev.raised) nextSet.add(ev.uid);
        else nextSet.delete(ev.uid);
        room.raisedHandUids = Array.from(nextSet);
        room.updatedAt = ev.updatedAt || item.createdAt;
        break;
      }
      case 'meeting_reaction': {
        const room = getRoom(ev.callId);
        if (!room.reactions.some((r) => r.id === ev.reaction.id)) {
          room.reactions = [...room.reactions, ev.reaction].slice(-30);
        }
        room.updatedAt = ev.reaction.createdAt || item.createdAt;
        break;
      }
      case 'meeting_media': {
        const room = getRoom(ev.callId);
        const prev = room.mediaStates[ev.uid];
        const ts = ev.updatedAt || item.createdAt;
        if (!prev || ts >= prev.updatedAt) {
          room.mediaStates = {
            ...room.mediaStates,
            [ev.uid]: {
              muted: ev.muted,
              videoOff: ev.videoOff,
              sharingScreen: Boolean(ev.sharingScreen),
              updatedAt: ts,
            },
          };
          if (ev.sharingScreen) {
            room.presentingUid = ev.uid;
          } else if (room.presentingUid === ev.uid) {
            room.presentingUid = null;
          }
          room.updatedAt = ts;
        }
        break;
      }
      case 'meeting_poll': {
        const room = getRoom(ev.callId);
        if (!room.polls.some((p) => p.id === ev.poll.id)) {
          room.polls = [ev.poll, ...room.polls].slice(0, 20);
        }
        room.updatedAt = ev.poll.createdAt || item.createdAt;
        break;
      }
      case 'meeting_poll_vote': {
        const room = getRoom(ev.callId);
        room.polls = room.polls.map((p) => {
          if (p.id !== ev.pollId) return p;
          const nextVotes = { ...p.votes };
          if (nextVotes[ev.voterUid] === ev.optionId) {
            delete nextVotes[ev.voterUid];
          } else {
            nextVotes[ev.voterUid] = ev.optionId;
          }
          return { ...p, votes: nextVotes };
        });
        room.updatedAt = ev.updatedAt || item.createdAt;
        break;
      }
      case 'meeting_signal':
        // Transient WebRTC signaling envelopes are consumed directly by GroupCallOverlay, never stored in roomState.
        break;
      case 'meeting_control': {
        const room = getRoom(ev.callId);
        if (typeof ev.locked === 'boolean') room.locked = ev.locked;
        if (typeof ev.waitingRoomEnabled === 'boolean') {
          room.waitingRoomEnabled = ev.waitingRoomEnabled;
        }
        if (typeof ev.muteAllSeq === 'number' && ev.muteAllSeq > room.muteAllSeq) {
          room.muteAllSeq = ev.muteAllSeq;
        }
        if (ev.waitingAddUid && !room.admittedUids.includes(ev.waitingAddUid)) {
          room.waitingUids = Array.from(new Set([...room.waitingUids, ev.waitingAddUid]));
        }
        if (ev.admitUid) {
          room.waitingUids = room.waitingUids.filter((u) => u !== ev.admitUid);
          room.admittedUids = Array.from(new Set([...room.admittedUids, ev.admitUid]));
          room.removedUids = room.removedUids.filter((u) => u !== ev.admitUid);
        }
        if (ev.admitAll) {
          room.admittedUids = Array.from(new Set([...room.admittedUids, ...room.waitingUids]));
          room.waitingUids = [];
        }
        if (ev.removeUid) {
          room.removedUids = Array.from(new Set([...room.removedUids, ev.removeUid]));
          room.waitingUids = room.waitingUids.filter((u) => u !== ev.removeUid);
          room.admittedUids = room.admittedUids.filter((u) => u !== ev.removeUid);
        }
        if (ev.coHostUid) {
          const coHosts = new Set(room.coHostUids);
          if (ev.coHostGranted === false) coHosts.delete(ev.coHostUid);
          else coHosts.add(ev.coHostUid);
          room.coHostUids = Array.from(coHosts);
        }
        if (typeof ev.notes === 'string') room.notes = ev.notes;
        if (Array.isArray(ev.actionItems)) room.actionItems = ev.actionItems;
        room.updatedAt = ev.updatedAt || item.createdAt;
        break;
      }
    }
  }

  calls.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  standups.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  polls.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  decisions.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  alerts.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  meetings.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  tasks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return { calls, standups, polls, decisions, alerts, meetings, tasks, roomStates, latestPlanUpdate };
}

export type TeamHubTabId = 'overview' | 'progress' | 'meetings' | 'standups' | 'polls' | 'decisions';

export function hubTabForAlertKind(kind: TeamAlertKind): TeamHubTabId {
  switch (kind) {
    case 'meeting':
      return 'meetings';
    case 'standup':
      return 'standups';
    case 'poll':
      return 'polls';
    case 'decision':
      return 'decisions';
    case 'task':
      return 'progress';
    default:
      return 'overview';
  }
}

export function doesMeetingBelongToTeam(
  meeting: MeetingItem,
  team: WorkspaceTeam,
  channels: WorkspaceChannel[],
  teamMemberUids: string[],
  ownerOrAdminUids: string[] = [],
): boolean {
  // Explicit teamId from live-event payload or local creation always wins.
  if (meeting.teamId) {
    return meeting.teamId === team.id;
  }

  const teamChannelIds = new Set(
    channels.filter((c) => c.teamId === team.id).map((c) => c.id),
  );
  const linkedChannelId = channels.find((c) => c.teamId === team.id)?.id || channels[0]?.id;
  const fallbackChannelId = linkedChannelId || `ch_${team.id}`;

  const channelObj = channels.find((c) => c.id === meeting.channelId);
  if (channelObj?.teamId && channelObj.teamId !== team.id) {
    return false;
  }
  // Only treat synthetic `ch_team_*` (or exact `ch_<otherTeamId>`) fallbacks as belonging to another team.
  if (
    meeting.channelId.startsWith('ch_team_') &&
    meeting.channelId !== `ch_${team.id}`
  ) {
    return false;
  }
  if (meeting.channelId.startsWith('ch_t') && meeting.channelId !== `ch_${team.id}` && !channelObj) {
    return false;
  }

  if (
    meeting.channelId === fallbackChannelId ||
    meeting.channelId === `ch_${team.id}` ||
    teamChannelIds.has(meeting.channelId) ||
    (linkedChannelId && meeting.channelId === linkedChannelId) ||
    meeting.title.toLowerCase().includes(team.name.toLowerCase())
  ) {
    return true;
  }

  // Workspace-wide channels (no teamId) such as #general created with makeClientId('ch') -> ch_...
  // should be visible to members of every team in that workspace.
  if (channelObj && !channelObj.teamId) {
    return true;
  }

  if (meeting.channelId === 'general' || meeting.channelId === '') {
    return true;
  }
  if (teamMemberUids.includes(meeting.organizerUid)) {
    return true;
  }
  if (
    (channels.length === 0 || (meeting.channelId.startsWith('ch_') && !channelObj)) &&
    ownerOrAdminUids.includes(meeting.organizerUid)
  ) {
    return true;
  }

  return false;
}

export function canDecideApproval(
  approval: Pick<ApprovalRequest, 'approverUid' | 'status'>,
  currentUid: string,
): { allowed: boolean; reason?: string } {
  if (approval.status !== 'pending') {
    return {
      allowed: false,
      reason: `This approval request is already ${approval.status} and cannot be changed.`,
    };
  }
  if (approval.approverUid !== currentUid) {
    return {
      allowed: false,
      reason: 'Only the assigned approver can approve, reject, or comment on this request.',
    };
  }
  return { allowed: true };
}



