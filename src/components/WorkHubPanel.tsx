import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ArrowLeft,
  Bell,
  Building2,
  Calendar,
  CheckSquare,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  FolderOpen,
  History,
  Lock,
  Phone,
  Plus,
  Search,
  Send,
  Upload,
  Video,
} from 'lucide-react';
import { formatBytes, formatDurationSec, formatTimeShort, type ContactItem } from '../lib/chatLogic';
import {
  buildGoogleCalendarUrl,
  buildMeetingIcsContent,
  buildMeetingJoinUrl,
  canDecideApproval,
  canEditSharedDocument,
  formatMeetingCode,
  getMeetingJoinWindowStatus,
  inferMimeTypeFromFileName,
  MAX_SHARED_DOC_BYTES,
  searchSharedDocuments,
  type ApprovalRequest,
  type DocumentVersion,
  type FollowUpReminder,
  type GroupCallRecord,
  type MeetingItem,
  type RsvpStatus,
  type ScheduledMessage,
  type SharedDocument,
  type TaskPriority,
  type TaskStatus,
  type Workspace,
  type WorkspaceChannel,
  type WorkspaceMember,
  type WorkspaceTask,
} from '../lib/enterpriseLogic';
import { getPlanConfig, type PlanTier } from '../lib/saasPlans';
import {
  classifyNeedsMeItems,
  type BusinessPromise,
  type DecisionReceipt,
  type NeedsMeItem,
  type ProofSubmission,
} from '../lib/businessWorkflows';
import { DecisionsListView, NeedsMeView, PromisesListView } from './NeedsMePanel';
import {
  classifyPhase2NeedsMeItems,
  computeRippleAlerts,
  DEFAULT_ROLE_EXPENSE_LIMITS,
  type ExpenseRequest,
  type RoleExpenseLimits,
} from '../lib/phase2Workflows';
import type { WorkspaceRole } from '../lib/enterpriseLogic';
import { ExpensesListView } from './ExpenseSheets';
import { RippleAlertsView } from './RippleAlertsSheet';
import { HandoverView } from './HandoverSheet';
import { ClientWindowManagerView } from './ClientWindowSheet';
import type {
  ClientPortal,
  ClientPortalSnapshot,
  HandoverItem,
  HandoverPlan,
} from '../lib/phase3Workflows';
import {
  computeMemberLoad,
  type BugReportItem,
  type DeskRequest,
  type DeskRequestKind,
  type IncidentRoom,
  type MilestoneInvoice,
  type ReleaseRoom,
  type RoutineCadence,
  type RoutineTemplate,
  type ScopeChangeRequest,
  type ShipLink,
  type SilentFirstRound,
} from '../lib/phase4Workflows';
import { OperationsHubView } from './OperationsHubView';
import { EngineeringHubView } from './EngineeringHubView';
import type { ChannelMessage } from '../lib/enterpriseLogic';

export type WorkHubSubTab =
  | 'tasks'
  | 'approvals'
  | 'docs'
  | 'meetings'
  | 'reminders'
  | 'calls'
  | 'needs_me'
  | 'promises'
  | 'decisions'
  | 'expenses'
  | 'ripple'
  | 'handover'
  | 'clients'
  | 'operations'
  | 'engineering';

interface WorkHubPanelProps {
  activeSubTab: WorkHubSubTab;
  onChangeSubTab: (tab: WorkHubSubTab) => void;
  currentUid: string;
  currentUserName: string;
  workspace: Workspace | null;
  channels: WorkspaceChannel[];
  members: WorkspaceMember[];
  contacts: ContactItem[];
  tasks: WorkspaceTask[];
  approvals: ApprovalRequest[];
  documents: SharedDocument[];
  meetings: MeetingItem[];
  scheduledMessages: ScheduledMessage[];
  reminders: FollowUpReminder[];
  callHistory: GroupCallRecord[];
  onCreateTask: (input: {
    title: string;
    description: string;
    assigneeUid: string;
    assigneeName?: string;
    dueDate: string;
    priority: TaskPriority;
    channelId?: string;
    proofRequired?: boolean;
    blockedByIds?: string[];
  }) => void;
  onUpdateTaskStatus: (taskId: string, status: TaskStatus) => void;
  // Strictly additive Phase 1 business workflow props (optional)
  promises?: BusinessPromise[];
  decisions?: DecisionReceipt[];
  proofSubmissionsByTaskId?: Record<string, ProofSubmission[]>;
  onOpenProofSheet?: (task: WorkspaceTask) => void;
  onConfirmPromise?: (promiseId: string) => void;
  onOpenReschedulePromise?: (promise: BusinessPromise) => void;
  onFulfillPromise?: (promiseId: string) => void;
  onOpenCreateDecision?: () => void;
  onViewDecision?: (decision: DecisionReceipt) => void;
  onOpenNeedsMeItem?: (item: NeedsMeItem) => void;
  // Strictly additive Phase 2 props (optional)
  currentRole?: WorkspaceRole;
  expenses?: ExpenseRequest[];
  roleExpenseLimits?: RoleExpenseLimits;
  onOpenCreateExpense?: () => void;
  onOpenExpense?: (expense: ExpenseRequest) => void;
  onOpenPhase2Settings?: () => void;
  onSendRippleUpdate?: (channelId: string, body: string, blockerTaskId: string) => void;
  // Strictly additive Phase 3 props (optional)
  handovers?: HandoverPlan[];
  clientPortals?: ClientPortal[];
  onExecuteHandover?: (input: {
    leavingUid: string;
    leavingName: string;
    reason: string;
    leaveDate: string;
    items: HandoverItem[];
  }) => void;
  onCreateClientPortal?: (input: {
    clientName: string;
    projectTitle: string;
    welcomeNote: string;
    expiryDays: number;
    approvedTaskIds: string[];
    approvedDocIds: string[];
    approvedExpenseIds: string[];
    snapshot: ClientPortalSnapshot;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRevokeClientPortal?: (portalId: string) => Promise<void>;
  onPreviewClientPortal?: (portal: ClientPortal) => void;
  // Strictly additive Phase 4 props (optional)
  channelMessages?: Record<string, ChannelMessage[]>;
  silentFirstRounds?: SilentFirstRound[];
  routines?: RoutineTemplate[];
  deskRequests?: DeskRequest[];
  shipLinksByTaskId?: Record<string, ShipLink>;
  reviewedDocsAt?: Record<string, string>;
  scopeChanges?: ScopeChangeRequest[];
  invoices?: MilestoneInvoice[];
  bugReports?: BugReportItem[];
  releaseRooms?: ReleaseRoom[];
  incidentRooms?: IncidentRoom[];
  onOpenWhyTask?: (task: WorkspaceTask) => void;
  onCreateSilentRound?: (input: { title: string; prompt: string; requiredUids: string[] }) => void;
  onSubmitSilentView?: (
    roundId: string,
    position: 'support' | 'concern' | 'alternative',
    viewText: string,
  ) => void;
  onRevealSilentRound?: (roundId: string) => void;
  onPostReportToChannel?: (channelId: string, body: string) => void;
  onCreateRoutine?: (input: {
    title: string;
    cadence: RoutineCadence;
    steps: Array<{ label: string; proofRequired: boolean }>;
  }) => void;
  onStartRoutineRun?: (routineId: string) => void;
  onUpdateRoutineStep?: (
    routineId: string,
    stepId: string,
    nextDone: boolean,
    proofRef?: string,
  ) => void;
  onCreateDeskRequest?: (input: {
    kind: DeskRequestKind;
    title: string;
    details: string;
    approverUid: string;
    approverName: string;
  }) => void;
  onDecideDeskRequest?: (
    requestId: string,
    status: 'approved' | 'rejected',
    note: string,
  ) => void;
  onSaveShipLink?: (link: ShipLink) => void;
  onMarkDocReviewed?: (docId: string) => void;
  onCreateScopeChange?: (req: ScopeChangeRequest) => void;
  onDecideScopeChange?: (id: string, status: 'approved' | 'declined') => void;
  onCreateInvoice?: (invoice: MilestoneInvoice) => void;
  onUpdateInvoiceStatus?: (id: string, status: MilestoneInvoice['status']) => void;
  onCreateBugReport?: (input: {
    title: string;
    customerName: string;
    customerContact: string;
    complaintExcerpt: string;
    severity: BugReportItem['severity'];
  }) => void;
  onUpdateBugStatus?: (
    id: string,
    status: BugReportItem['status'],
    linkedPrUrl?: string,
  ) => void;
  onNotifyBugCustomer?: (id: string) => void;
  onCreateReleaseRoom?: (input: {
    version: string;
    title: string;
    targetDate: string;
    rollbackPlan: string;
  }) => void;
  onToggleReleaseChecklist?: (releaseId: string, itemId: string) => void;
  onSignOffRelease?: (releaseId: string, roleLabel: string) => void;
  onUpdateReleaseStatus?: (releaseId: string, status: ReleaseRoom['status']) => void;
  onUpdateReleaseRollback?: (releaseId: string, rollbackPlan: string) => void;
  onCreateIncidentRoom?: (input: { title: string; severity: IncidentRoom['severity'] }) => void;
  onAddIncidentEvent?: (incidentId: string, text: string) => void;
  onUpdateIncidentStatus?: (incidentId: string, status: IncidentRoom['status']) => void;
  onSaveIncidentReport?: (incidentId: string, report: string) => void;
  onCreateApproval: (input: {
    subject: string;
    details: string;
    approverUid: string;
    approverName?: string;
    fileName?: string;
    channelId?: string;
  }) => void;
  onDecideApproval: (
    approvalId: string,
    decision: 'approved' | 'rejected' | 'commented',
    comment: string,
  ) => void;
  onAddDocument: (input: {
    title: string;
    fileName: string;
    channelId: string;
    notes: string;
    sizeBytes: number;
    tags: string[];
    mimeType?: string;
    dataUrl?: string;
  }) => void;
  onUploadDocumentVersion: (
    docId: string,
    notes: string,
    sizeBytes: number,
    dataUrl?: string,
    fileInfo?: { fileName?: string; mimeType?: string },
  ) => void;
  onPreviewDocument?: (doc: SharedDocument, version?: DocumentVersion) => void;
  onDownloadDocument?: (doc: SharedDocument, version?: DocumentVersion) => void;
  onExpandDocumentVersions?: (doc: SharedDocument) => void;
  docVersionsLoadingById?: Record<string, boolean>;
  docUploadStatus?: { docId?: string; message: string; error?: string } | null;
  onCreateMeeting: (input: {
    title: string;
    channelId: string;
    agenda: string;
    startIso: string;
    endIso: string;
  }) => void;
  onRsvpMeeting: (meetingId: string, status: RsvpStatus) => void;
  onJoinMeeting?: (meeting: MeetingItem) => void;
  onStartInstantMeeting?: () => void;
  onJoinByCodeOrLink?: (rawInput: string) => boolean | string;
  planTier?: PlanTier;
  onOpenBilling?: (reason?: string) => void;
  onPostMeetingNotesToChannel: (meetingId: string, notes: string, actionItems: string[]) => void;
  onSendScheduledNow: (schedId: string) => void;
  onCancelScheduled: (schedId: string) => void;
  onCreateReminder: (conditionText: string, channelId: string) => void;
  onTriggerReminderNow: (reminderId: string) => void;
  onDismissReminder: (reminderId: string) => void;
  onStartGroupCall: (channelId: string, callType: 'AUDIO' | 'VIDEO') => void;
  onJumpToChannel: (channelId: string) => void;
  onOpenTeams?: () => void;
  onBack?: () => void;
}

const CUSTOM_PERSON_SENTINEL = '__custom_person__';

export function WorkHubPanel({
  activeSubTab,
  onChangeSubTab,
  currentUid,
  currentUserName,
  workspace,
  channels,
  members,
  contacts,
  tasks,
  approvals,
  documents,
  meetings,
  scheduledMessages,
  reminders,
  callHistory,
  onCreateTask,
  onUpdateTaskStatus,
  onCreateApproval,
  onDecideApproval,
  onAddDocument,
  onUploadDocumentVersion,
  onPreviewDocument,
  onDownloadDocument,
  onExpandDocumentVersions,
  docVersionsLoadingById = {},
  docUploadStatus = null,
  onCreateMeeting,
  onRsvpMeeting,
  onJoinMeeting,
  onStartInstantMeeting,
  onJoinByCodeOrLink,
  planTier = 'free',
  onOpenBilling,
  onPostMeetingNotesToChannel,
  onSendScheduledNow,
  onCancelScheduled,
  onCreateReminder,
  onTriggerReminderNow,
  onDismissReminder,
  onStartGroupCall,
  onJumpToChannel,
  onOpenTeams,
  onBack,
  promises = [],
  decisions = [],
  proofSubmissionsByTaskId = {},
  onOpenProofSheet,
  onConfirmPromise,
  onOpenReschedulePromise,
  onFulfillPromise,
  onOpenCreateDecision,
  onViewDecision,
  onOpenNeedsMeItem,
  currentRole = 'member',
  expenses = [],
  roleExpenseLimits = DEFAULT_ROLE_EXPENSE_LIMITS,
  onOpenCreateExpense,
  onOpenExpense,
  onOpenPhase2Settings,
  onSendRippleUpdate,
  handovers = [],
  clientPortals = [],
  onExecuteHandover,
  onCreateClientPortal,
  onRevokeClientPortal,
  onPreviewClientPortal,
  channelMessages = {},
  silentFirstRounds = [],
  routines = [],
  deskRequests = [],
  shipLinksByTaskId = {},
  reviewedDocsAt = {},
  scopeChanges = [],
  invoices = [],
  bugReports = [],
  releaseRooms = [],
  incidentRooms = [],
  onOpenWhyTask,
  onCreateSilentRound,
  onSubmitSilentView,
  onRevealSilentRound,
  onPostReportToChannel,
  onCreateRoutine,
  onStartRoutineRun,
  onUpdateRoutineStep,
  onCreateDeskRequest,
  onDecideDeskRequest,
  onSaveShipLink,
  onMarkDocReviewed,
  onCreateScopeChange,
  onDecideScopeChange,
  onCreateInvoice,
  onUpdateInvoiceStatus,
  onCreateBugReport,
  onUpdateBugStatus,
  onNotifyBugCustomer,
  onCreateReleaseRoom,
  onToggleReleaseChecklist,
  onSignOffRelease,
  onUpdateReleaseStatus,
  onUpdateReleaseRollback,
  onCreateIncidentRoom,
  onAddIncidentEvent,
  onUpdateIncidentStatus,
  onSaveIncidentReport,
}: WorkHubPanelProps) {
  // Combine self + workspace members + saved ChatMe contacts for people pickers
  const peopleOptions = useMemo(() => {
    const map = new Map<string, { uid: string; label: string }>();
    map.set(currentUid, { uid: currentUid, label: `${currentUserName} (Me)` });
    for (const m of members) {
      if (!map.has(m.uid)) map.set(m.uid, { uid: m.uid, label: m.displayName });
    }
    for (const c of contacts) {
      if (!map.has(c.contactUid)) map.set(c.contactUid, { uid: c.contactUid, label: c.displayName });
    }
    return Array.from(map.values());
  }, [currentUid, currentUserName, members, contacts]);

  const [joinCodeDraft, setJoinCodeDraft] = useState('');
  const [joinCodeError, setJoinCodeError] = useState<string | null>(null);
  const [clockMs, setClockMs] = useState(() => Date.now());

  useEffect(() => {
    if (activeSubTab !== 'meetings') return;
    setClockMs(Date.now());
    const id = window.setInterval(() => setClockMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeSubTab]);

  // Task form state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskAssignee, setTaskAssignee] = useState(currentUid);
  const [customTaskAssigneeName, setCustomTaskAssigneeName] = useState('');
  const [taskDue, setTaskDue] = useState(new Date(Date.now() + 86400_000).toISOString().slice(0, 10));
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskChannelId, setTaskChannelId] = useState(channels[0]?.id || '');
  const [taskProofRequired, setTaskProofRequired] = useState(false);
  const [taskBlockedById, setTaskBlockedById] = useState('');

  // Approval form & comment state
  const [apprSubject, setApprSubject] = useState('');
  const [apprDetails, setApprDetails] = useState('');
  const [apprFile, setApprFile] = useState('');
  const [apprApprover, setApprApprover] = useState(currentUid);
  const [customApproverName, setCustomApproverName] = useState('');
  const [apprChannelId, setApprChannelId] = useState(channels[0]?.id || '');
  const [apprCommentById, setApprCommentById] = useState<Record<string, string>>({});
  const [expandedAuditId, setExpandedAuditId] = useState<string | null>(null);

  // Documents search & upload state
  const [docSearch, setDocSearch] = useState('');
  const [docChannelFilter, setDocChannelFilter] = useState<string | 'ALL'>('ALL');
  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocFile, setNewDocFile] = useState('');
  const [newDocMimeType, setNewDocMimeType] = useState('');
  const [newDocDataUrl, setNewDocDataUrl] = useState('');
  const [newDocNotes, setNewDocNotes] = useState('');
  const [newDocSize, setNewDocSize] = useState(0);
  const [newDocChannel, setNewDocChannel] = useState(channels[0]?.id || 'general');
  const [newDocTags, setNewDocTags] = useState('');
  const [docFormError, setDocFormError] = useState<string | null>(null);
  const [docActionErrorById, setDocActionErrorById] = useState<Record<string, string>>({});
  const [revisionNotesById, setRevisionNotesById] = useState<Record<string, string>>({});
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);

  // Meetings state
  const [meetTitle, setMeetTitle] = useState('');
  const [meetAgenda, setMeetAgenda] = useState('');
  const [meetChannel, setMeetChannel] = useState(channels[0]?.id || 'general');
  const [meetStart, setMeetStart] = useState('');
  const [meetingNotesDraft, setMeetingNotesDraft] = useState<Record<string, string>>({});
  const [meetingActionsDraft, setMeetingActionsDraft] = useState<Record<string, string>>({});

  // Reminders & Group Call state
  const [reminderCondition, setReminderCondition] = useState('');
  const [reminderChannel, setReminderChannel] = useState(channels[0]?.id || 'general');
  const [callChannelId, setCallChannelId] = useState(channels[0]?.id || '');

  // Keep default channel selectors valid when channels are created or workspace switches
  useEffect(() => {
    const firstId = channels[0]?.id || '';
    const hasId = (id: string) => Boolean(id) && channels.some((c) => c.id === id);
    if (taskChannelId && !hasId(taskChannelId)) setTaskChannelId(firstId);
    if (apprChannelId && !hasId(apprChannelId)) setApprChannelId(firstId);
    if (!hasId(newDocChannel)) setNewDocChannel(firstId || 'general');
    if (!hasId(meetChannel)) setMeetChannel(firstId || 'general');
    if (!hasId(reminderChannel)) setReminderChannel(firstId || 'general');
    if (!hasId(callChannelId)) setCallChannelId(firstId);
  }, [channels, taskChannelId, apprChannelId, newDocChannel, meetChannel, reminderChannel, callChannelId]);

  const filteredDocs = useMemo(
    () => searchSharedDocuments(documents, docChannelFilter, docSearch),
    [documents, docChannelFilter, docSearch],
  );

  const channelNameById = useMemo(
    () => new Map(channels.map((c) => [c.id, `#${c.name}`])),
    [channels],
  );

  const handleTaskSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const isCustom = taskAssignee === CUSTOM_PERSON_SENTINEL;
    const customName = customTaskAssigneeName.trim();
    if (isCustom && !customName) return;

    const uid = isCustom
      ? `person_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
      : taskAssignee;
    const matched = peopleOptions.find((p) => p.uid === uid);

    onCreateTask({
      title: taskTitle.trim(),
      description: taskDesc.trim(),
      assigneeUid: uid,
      assigneeName: isCustom ? customName : matched?.label.replace(/\s+\(Me\)$/, ''),
      dueDate: taskDue,
      priority: taskPriority,
      channelId: taskChannelId || undefined,
      proofRequired: taskProofRequired || undefined,
      blockedByIds: taskBlockedById ? [taskBlockedById] : undefined,
    });
    setTaskTitle('');
    setTaskDesc('');
    setTaskProofRequired(false);
    setTaskBlockedById('');
    if (isCustom) {
      setCustomTaskAssigneeName('');
      setTaskAssignee(currentUid);
    }
  };

  const handleApprovalSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!apprSubject.trim()) return;
    const isCustom = apprApprover === CUSTOM_PERSON_SENTINEL;
    const customName = customApproverName.trim();
    if (isCustom && !customName) return;

    const uid = isCustom
      ? `person_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
      : apprApprover;
    const matched = peopleOptions.find((p) => p.uid === uid);

    onCreateApproval({
      subject: apprSubject.trim(),
      details: apprDetails.trim(),
      approverUid: uid,
      approverName: isCustom ? customName : matched?.label.replace(/\s+\(Me\)$/, ''),
      fileName: apprFile.trim() || undefined,
      channelId: apprChannelId || undefined,
    });
    setApprSubject('');
    setApprDetails('');
    setApprFile('');
    if (isCustom) {
      setCustomApproverName('');
      setApprApprover(currentUid);
    }
  };

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('Could not read file contents.'));
        }
      };
      reader.onerror = () => reject(new Error('Could not read file contents.'));
      reader.readAsDataURL(file);
    });

  const handlePickNewDocFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDocFormError(null);
    if (file.size > MAX_SHARED_DOC_BYTES) {
      setDocFormError(
        `File is too large (${formatBytes(file.size)}). Maximum upload size is 5 MB.`,
      );
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setNewDocFile(file.name);
      setNewDocSize(file.size || 0);
      setNewDocMimeType(inferMimeTypeFromFileName(file.name, file.type));
      setNewDocDataUrl(dataUrl);
      if (!newDocTitle.trim()) {
        setNewDocTitle(file.name.replace(/\.[^.]+$/, ''));
      }
    } catch {
      setDocFormError('Could not read the selected file. Please try another file.');
    }
  };

  const handleDocSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!newDocTitle.trim()) return;
    setDocFormError(null);
    if (newDocSize > MAX_SHARED_DOC_BYTES) {
      setDocFormError(
        `File is too large (${formatBytes(newDocSize)}). Maximum upload size is 5 MB.`,
      );
      return;
    }
    const resolvedFileName =
      newDocFile.trim() || `${newDocTitle.trim().toLowerCase().replace(/\s+/g, '-')}.txt`;
    const resolvedMimeType = inferMimeTypeFromFileName(resolvedFileName, newDocMimeType);
    onAddDocument({
      title: newDocTitle.trim(),
      fileName: resolvedFileName,
      channelId: newDocChannel || channels[0]?.id || 'general',
      notes: newDocNotes.trim() || 'Initial upload',
      sizeBytes: newDocSize > 0 ? newDocSize : 0,
      tags: newDocTags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      mimeType: resolvedMimeType,
      dataUrl: newDocDataUrl || undefined,
    });
    setNewDocTitle('');
    setNewDocFile('');
    setNewDocMimeType('');
    setNewDocDataUrl('');
    setNewDocNotes('');
    setNewDocSize(0);
    setNewDocTags('');
  };

  const handleVersionFilePick = async (docId: string, e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setDocActionErrorById((prev) => ({ ...prev, [docId]: '' }));
    if (file.size > MAX_SHARED_DOC_BYTES) {
      setDocActionErrorById((prev) => ({
        ...prev,
        [docId]: `File is too large (${formatBytes(file.size)}). Maximum upload size is 5 MB.`,
      }));
      return;
    }
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const notes = revisionNotesById[docId] || `Updated ${file.name}`;
      onUploadDocumentVersion(docId, notes, file.size || 0, dataUrl, {
        fileName: file.name,
        mimeType: inferMimeTypeFromFileName(file.name, file.type),
      });
      setRevisionNotesById((prev) => ({ ...prev, [docId]: '' }));
    } catch {
      setDocActionErrorById((prev) => ({
        ...prev,
        [docId]: 'Could not read the selected file. Please try again.',
      }));
    }
  };

  const handleMeetingSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!meetTitle.trim()) return;
    const startMs = meetStart ? Date.parse(meetStart) : Date.now() + 3600_000;
    const startIso = new Date(Number.isNaN(startMs) ? Date.now() + 3600_000 : startMs).toISOString();
    const endIso = new Date(Date.parse(startIso) + 3600_000).toISOString();
    onCreateMeeting({
      title: meetTitle.trim(),
      channelId: meetChannel || channels[0]?.id || 'general',
      agenda: meetAgenda.trim() || 'Team sync and action items',
      startIso,
      endIso,
    });
    setMeetTitle('');
    setMeetAgenda('');
    setMeetStart('');
  };

  const downloadMeetingIcs = (m: MeetingItem) => {
    const content = buildMeetingIcsContent(m);
    const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${m.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const rippleAlerts = useMemo(
    () => computeRippleAlerts(tasks, promises),
    [tasks, promises],
  );

  const phase2NeedsMe = useMemo(
    () =>
      classifyPhase2NeedsMeItems({
        currentUid,
        currentRole,
        expenses,
        rippleAlerts,
        limits: roleExpenseLimits,
      }),
    [currentUid, currentRole, expenses, rippleAlerts, roleExpenseLimits],
  );

  const needsMeCounts = useMemo(() => {
    const base = classifyNeedsMeItems({
      currentUid,
      promises,
      tasks,
      decisions,
      approvals,
    });
    return {
      decide: [...phase2NeedsMe.decide, ...base.decide],
      doItems: [...phase2NeedsMe.doItems, ...base.doItems],
      know: [...phase2NeedsMe.know, ...base.know],
    };
  }, [currentUid, promises, tasks, decisions, approvals, phase2NeedsMe]);

  const subTabs: Array<{ id: WorkHubSubTab; label: string; count?: number }> = [
    { id: 'tasks', label: 'Tasks', count: tasks.filter((t) => t.status !== 'done').length },
    { id: 'approvals', label: 'Approvals', count: approvals.filter((a) => a.status === 'pending').length },
    { id: 'docs', label: 'Docs Library', count: documents.length },
    { id: 'meetings', label: 'Meetings', count: meetings.length },
    {
      id: 'reminders',
      label: 'Scheduled & Reminders',
      count:
        scheduledMessages.filter((s) => s.status === 'scheduled').length +
        reminders.filter((r) => r.status === 'pending').length,
    },
    { id: 'calls', label: 'Calls & History', count: callHistory.length },
    { id: 'needs_me', label: 'Needs Me', count: needsMeCounts.decide.length + needsMeCounts.doItems.length },
    { id: 'promises', label: 'Promises', count: promises.filter((p) => p.status !== 'fulfilled' && p.status !== 'cancelled').length },
    { id: 'decisions', label: 'Decisions', count: decisions.length },
    { id: 'expenses', label: 'Expenses', count: expenses.filter((e) => e.status !== 'paid' && e.status !== 'rejected').length },
    { id: 'ripple', label: 'Ripple', count: rippleAlerts.length },
    { id: 'handover', label: 'Handover', count: handovers.length },
    { id: 'clients', label: 'Client Window', count: clientPortals.filter((p) => !p.revoked).length },
    {
      id: 'operations',
      label: 'Operations',
      count:
        deskRequests.filter((r) => r.status === 'pending').length +
        silentFirstRounds.filter((r) => r.status === 'collecting').length,
    },
    {
      id: 'engineering',
      label: 'Engineering',
      count:
        bugReports.filter((b) => b.status !== 'live').length +
        incidentRooms.filter((i) => i.status !== 'resolved').length,
    },
  ];

  return (
    <main className="flex-1 flex flex-col h-full bg-[#F5F8FC] min-w-0 overflow-hidden chatme-screen-3d">
      {/* Header */}
      <header className="px-4 sm:px-6 md:pr-[132px] py-3.5 bg-white border-b border-slate-200 shrink-0 space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to navigation"
                className="md:hidden min-w-[44px] min-h-[44px] -ml-2 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
                Work Hub {workspace ? `· ${workspace.name}` : ''}
              </h2>
              <p className="text-xs text-slate-500">
                Create and manage your own tasks, approvals, shared documents, meetings, reminders, and call logs
              </p>
            </div>
          </div>

          {!workspace && onOpenTeams && (
            <button
              type="button"
              onClick={onOpenTeams}
              className="min-h-[36px] px-3 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Building2 className="w-3.5 h-3.5" />
              Create Team Workspace
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Work Hub sections"
          className="flex items-center gap-1.5 overflow-x-auto md:flex-wrap md:overflow-visible pb-1"
        >
          {subTabs.map((t) => {
            const active = activeSubTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onChangeSubTab(t.id)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0E4DA4] text-white'
                    : 'bg-[#F5F8FC] text-slate-700 hover:bg-[#EBF2FC] hover:text-[#0E4DA4]'
                }`}
              >
                <span>{t.label}</span>
                {typeof t.count === 'number' && (
                  <span
                    className={`tabular-nums text-[11px] ${
                      active ? 'text-white/90' : 'text-slate-500'
                    }`}
                  >
                    {t.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 pb-28 md:pb-8">
        {/* NEEDS ME (Additive) */}
        {activeSubTab === 'needs_me' && (
          <NeedsMeView
            currentUid={currentUid}
            promises={promises}
            tasks={tasks}
            decisions={decisions}
            approvals={approvals}
            channels={channels}
            extraItems={phase2NeedsMe}
            onOpenItem={(item) => onOpenNeedsMeItem?.(item)}
          />
        )}

        {/* PROMISES (Additive) */}
        {activeSubTab === 'promises' && (
          <PromisesListView
            currentUid={currentUid}
            promises={promises}
            channels={channels}
            onConfirm={(id) => onConfirmPromise?.(id)}
            onOpenReschedule={(p) => onOpenReschedulePromise?.(p)}
            onFulfill={(id) => onFulfillPromise?.(id)}
            onJumpToChannel={onJumpToChannel}
          />
        )}

        {/* DECISIONS (Additive) */}
        {activeSubTab === 'decisions' && (
          <DecisionsListView
            decisions={decisions}
            channels={channels}
            onCreateNew={() => onOpenCreateDecision?.()}
            onViewDecision={(d) => onViewDecision?.(d)}
          />
        )}

        {/* EXPENSES / MONEY IN CHAT (Additive Phase 2) */}
        {activeSubTab === 'expenses' && (
          <div className="max-w-3xl">
            <ExpensesListView
              expenses={expenses}
              currentRole={currentRole}
              roleLimits={roleExpenseLimits}
              onCreateExpense={() => onOpenCreateExpense?.()}
              onOpenExpense={(exp) => onOpenExpense?.(exp)}
              onOpenSettings={onOpenPhase2Settings}
            />
          </div>
        )}

        {/* RIPPLE ALERTS (Additive Phase 2) */}
        {activeSubTab === 'ripple' && (
          <div className="max-w-3xl">
            <RippleAlertsView
              alerts={rippleAlerts}
              channels={channels}
              onSendUpdate={(chId, body, blockerId) =>
                onSendRippleUpdate?.(chId, body, blockerId)
              }
            />
          </div>
        )}

        {/* HANDOVER MODE (Additive Phase 3) */}
        {activeSubTab === 'handover' && (
          <HandoverView
            currentUid={currentUid}
            members={members}
            promises={promises}
            tasks={tasks}
            decisions={decisions}
            approvals={approvals}
            expenses={expenses}
            handovers={handovers}
            onExecuteHandover={(input) => onExecuteHandover?.(input)}
          />
        )}

        {/* CLIENT WINDOW (Additive Phase 3) */}
        {activeSubTab === 'clients' && (
          <ClientWindowManagerView
            workspaceName={workspace?.name || 'Workspace'}
            tasks={tasks}
            documents={documents}
            expenses={expenses}
            portals={clientPortals}
            onCreatePortal={async (input) =>
              onCreateClientPortal
                ? onCreateClientPortal(input)
                : { ok: false, error: 'Client Window handler unavailable.' }
            }
            onRevokePortal={async (portalId) => {
              if (onRevokeClientPortal) await onRevokeClientPortal(portalId);
            }}
            onPreviewPortal={(portal) => onPreviewClientPortal?.(portal)}
          />
        )}

        {/* OPERATIONS & INSIGHTS (Additive Phase 4: 11, 12, 14, 15, 16, 17) */}
        {activeSubTab === 'operations' && (
          <OperationsHubView
            currentUid={currentUid}
            currentUserName={currentUserName}
            currentRole={currentRole}
            workspaceId={workspace?.id || 'personal'}
            members={members}
            channels={channels}
            channelMessages={channelMessages}
            tasks={tasks}
            promises={promises}
            decisions={decisions}
            expenses={expenses}
            silentFirstRounds={silentFirstRounds}
            routines={routines}
            deskRequests={deskRequests}
            onCreateTaskFromVoice={(input) => onCreateTask(input)}
            onCreateSilentRound={(input) => onCreateSilentRound?.(input)}
            onSubmitSilentView={(roundId, pos, text) => onSubmitSilentView?.(roundId, pos, text)}
            onRevealSilentRound={(roundId) => onRevealSilentRound?.(roundId)}
            onPostDailyCloseToChannel={(chId, body) => onPostReportToChannel?.(chId, body)}
            onCreateRoutine={(input) => onCreateRoutine?.(input)}
            onStartRoutineRun={(rid) => onStartRoutineRun?.(rid)}
            onUpdateRoutineStep={(rid, sid, done, proofRef) =>
              onUpdateRoutineStep?.(rid, sid, done, proofRef)
            }
            onCreateDeskRequest={(input) => onCreateDeskRequest?.(input)}
            onDecideDeskRequest={(id, status, note) => onDecideDeskRequest?.(id, status, note)}
            onJumpToChannel={onJumpToChannel}
          />
        )}

        {/* ENGINEERING & DELIVERY (Additive Phase 4: Tech 1-10) */}
        {activeSubTab === 'engineering' && (
          <EngineeringHubView
            currentUid={currentUid}
            currentUserName={currentUserName}
            currentRole={currentRole}
            workspaceId={workspace?.id || 'personal'}
            members={members}
            tasks={tasks}
            promises={promises}
            decisions={decisions}
            documents={documents}
            proofSubmissionsByTaskId={proofSubmissionsByTaskId}
            shipLinksByTaskId={shipLinksByTaskId}
            reviewedDocsAt={reviewedDocsAt}
            scopeChanges={scopeChanges}
            invoices={invoices}
            bugReports={bugReports}
            releaseRooms={releaseRooms}
            incidentRooms={incidentRooms}
            onSaveShipLink={(link) => onSaveShipLink?.(link)}
            onOpenWhy={(task) => onOpenWhyTask?.(task)}
            onMarkDocReviewed={(docId) => onMarkDocReviewed?.(docId)}
            onCreateScopeChange={(req) => onCreateScopeChange?.(req)}
            onDecideScopeChange={(id, status) => onDecideScopeChange?.(id, status)}
            onCreateInvoice={(inv) => onCreateInvoice?.(inv)}
            onUpdateInvoiceStatus={(id, status) => onUpdateInvoiceStatus?.(id, status)}
            onCreateBugReport={(input) => onCreateBugReport?.(input)}
            onUpdateBugStatus={(id, status, prUrl) => onUpdateBugStatus?.(id, status, prUrl)}
            onNotifyBugCustomer={(id) => onNotifyBugCustomer?.(id)}
            onCreateReleaseRoom={(input) => onCreateReleaseRoom?.(input)}
            onToggleReleaseChecklist={(rid, iid) => onToggleReleaseChecklist?.(rid, iid)}
            onSignOffRelease={(rid, roleLabel) => onSignOffRelease?.(rid, roleLabel)}
            onUpdateReleaseStatus={(rid, status) => onUpdateReleaseStatus?.(rid, status)}
            onUpdateReleaseRollback={(rid, plan) => onUpdateReleaseRollback?.(rid, plan)}
            onCreateIncidentRoom={(input) => onCreateIncidentRoom?.(input)}
            onAddIncidentEvent={(iid, text) => onAddIncidentEvent?.(iid, text)}
            onUpdateIncidentStatus={(iid, status) => onUpdateIncidentStatus?.(iid, status)}
            onSaveIncidentReport={(iid, report) => onSaveIncidentReport?.(iid, report)}
          />
        )}

        {/* TASKS */}
        {activeSubTab === 'tasks' && (
          <div className="max-w-3xl space-y-5">
            <form onSubmit={handleTaskSubmit} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <CheckSquare className="w-4 h-4 text-[#0E4DA4]" />
                Create Task
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Task title"
                  className="h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
                <input
                  type="text"
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder="Details or context"
                  className="h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
                <select
                  aria-label="Task assignee"
                  value={taskAssignee}
                  onChange={(e) => setTaskAssignee(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                >
                  {peopleOptions.map((p) => (
                    <option key={p.uid} value={p.uid}>
                      Assignee: {p.label}
                    </option>
                  ))}
                  <option value={CUSTOM_PERSON_SENTINEL}>+ Enter custom person...</option>
                </select>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    aria-label="Task due date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="h-10 px-2.5 rounded-xl border border-slate-200 text-xs text-slate-900"
                  />
                  <select
                    aria-label="Task priority"
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
                    className="h-10 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>
              {/* 13. Load Check (inline workload insight before assigning) */}
              {taskAssignee !== CUSTOM_PERSON_SENTINEL &&
                (() => {
                  const selectedPerson = peopleOptions.find((p) => p.uid === taskAssignee);
                  const load = computeMemberLoad({
                    uid: taskAssignee,
                    displayName: selectedPerson?.label || currentUserName,
                    tasks,
                    promises,
                  });
                  return (
                    <div
                      data-testid="load-check-banner"
                      className={`px-3 py-2 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                        load.level === 'heavy'
                          ? 'bg-rose-50 border-rose-200 text-rose-800'
                          : load.level === 'balanced'
                            ? 'bg-amber-50 border-amber-200 text-amber-800'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      }`}
                    >
                      <span>
                        <strong>Load Check ({load.displayName}):</strong>{' '}
                        <span className="font-mono tabular-nums">
                          {load.openTasks} open task{load.openTasks === 1 ? '' : 's'} ·{' '}
                          {load.openPromises} promise{load.openPromises === 1 ? '' : 's'} ·{' '}
                          {load.dueSoonCount} due soon
                          {load.overdueCount > 0 ? ` · ${load.overdueCount} overdue` : ''}
                        </span>
                      </span>
                      <span className="font-mono text-[11px] uppercase font-semibold">
                        {load.level}
                      </span>
                    </div>
                  );
                })()}
              {taskAssignee === CUSTOM_PERSON_SENTINEL && (
                <input
                  type="text"
                  required
                  aria-label="Custom assignee name"
                  value={customTaskAssigneeName}
                  onChange={(e) => setCustomTaskAssigneeName(e.target.value)}
                  placeholder="Enter assignee name"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              )}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <select
                  aria-label="Post task to channel"
                  value={taskChannelId}
                  onChange={(e) => setTaskChannelId(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                >
                  <option value="">Personal task (no channel)</option>
                  {channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      Channel: #{c.name}
                    </option>
                  ))}
                </select>
                {tasks.filter((t) => t.status !== 'done').length > 0 && (
                  <select
                    aria-label="Blocked by task"
                    value={taskBlockedById}
                    onChange={(e) => setTaskBlockedById(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 max-w-[200px]"
                  >
                    <option value="">Blocked by: None</option>
                    {tasks
                      .filter((t) => t.status !== 'done')
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          Blocked by: {t.title}
                        </option>
                      ))}
                  </select>
                )}
                <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer mr-auto">
                  <input
                    type="checkbox"
                    checked={taskProofRequired}
                    onChange={(e) => setTaskProofRequired(e.target.checked)}
                    className="w-4 h-4 accent-[#0E4DA4]"
                  />
                  <span>
                    Require proof to close
                    <span className="hidden sm:inline text-slate-400"> (assignee submits evidence for your review)</span>
                  </span>
                </label>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Task
                </button>
              </div>
            </form>

            {tasks.length === 0 ? (
              <div className="rounded-2xl bg-white border border-dashed border-slate-200 p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">No tasks yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Create your first task above, assign it to someone, or turn any chat message into a task.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {tasks.map((task) => (
                  <div key={task.id} className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm font-bold text-slate-900">{task.title}</p>
                      {task.description && (
                        <p className="text-xs text-slate-600">{task.description}</p>
                      )}
                      <p className="text-xs text-slate-500 tabular-nums">
                        {task.assigneeName} · Due {task.dueDate} · Priority:{' '}
                        <span className="capitalize font-semibold text-slate-700">{task.priority}</span>
                        {task.channelId && ` · ${channelNameById.get(task.channelId) || '#channel'}`}
                        {task.proofRequired && (() => {
                          const count = proofSubmissionsByTaskId[task.id]?.length || 0;
                          const label =
                            task.proofStatus === 'submitted'
                              ? 'awaiting review'
                              : task.proofStatus === 'accepted'
                                ? 'accepted'
                                : task.proofStatus === 'rejected'
                                  ? 'changes requested'
                                  : 'required';
                          const color =
                            task.proofStatus === 'submitted'
                              ? 'text-amber-700'
                              : task.proofStatus === 'accepted'
                                ? 'text-emerald-700'
                                : task.proofStatus === 'rejected'
                                  ? 'text-red-700'
                                  : 'text-[#0E4DA4]';
                          return (
                            <span className={`${color} font-semibold`}>
                              {' · '}Proof: {label}
                              {count > 0 ? ` (${count})` : ''}
                            </span>
                          );
                        })()}
                        {(() => {
                          const ripple = rippleAlerts.find((r) => r.blockerTaskId === task.id);
                          if (!ripple) return null;
                          return (
                            <span className="text-amber-700 font-semibold">
                              {' · '}Blocks {ripple.affectedTasks.length}
                            </span>
                          );
                        })()}
                        {task.blockedByIds && task.blockedByIds.length > 0 && (
                          <span className="text-slate-500">
                            {' · '}Depends on{' '}
                            {tasks.find((x) => x.id === task.blockedByIds![0])?.title || 'task'}
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex items-center flex-wrap gap-1.5 shrink-0">
                      {onOpenWhyTask && (
                        <button
                          type="button"
                          onClick={() => onOpenWhyTask(task)}
                          aria-label={`Why task ${task.title} exists`}
                          className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold cursor-pointer"
                        >
                          Why
                        </button>
                      )}
                      {task.proofRequired && onOpenProofSheet && (() => {
                        const requesterUid = task.requesterUid || task.createdByUid;
                        const canReview =
                          currentUid === requesterUid ||
                          currentRole === 'owner' ||
                          currentRole === 'admin';
                        const isAssignee = currentUid === task.assigneeUid;
                        const needsMyReview =
                          task.proofStatus === 'submitted' && canReview && task.status !== 'done';
                        const btnLabel = needsMyReview
                          ? 'Review Proof'
                          : task.proofStatus === 'submitted'
                            ? 'View Proof'
                            : task.proofStatus === 'accepted'
                              ? 'View Proof'
                              : task.proofStatus === 'rejected' && isAssignee
                                ? 'Resubmit Proof'
                                : isAssignee
                                  ? 'Submit Proof'
                                  : 'Proof';
                        return (
                          <button
                            type="button"
                            onClick={() => onOpenProofSheet(task)}
                            className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                              needsMyReview
                                ? 'bg-amber-600 hover:bg-amber-700 text-white border border-amber-600'
                                : 'border border-[#0E4DA4]/25 bg-[#EBF2FC] text-[#0E4DA4]'
                            }`}
                          >
                            {btnLabel}
                          </button>
                        );
                      })()}
                      {(['todo', 'in_progress', 'done'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => onUpdateTaskStatus(task.id, st)}
                          className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            task.status === st
                              ? 'bg-[#0E4DA4] text-white'
                              : 'bg-[#F5F8FC] text-slate-600 hover:bg-[#EBF2FC]'
                          }`}
                        >
                          {st === 'todo' ? 'To Do' : st === 'in_progress' ? 'In Progress' : 'Done'}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* APPROVALS */}
        {activeSubTab === 'approvals' && (
          <div className="max-w-3xl space-y-5">
            <form onSubmit={handleApprovalSubmit} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <div>
                <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-[#0E4DA4]" />
                  Request Sign-Off with Audit Trail
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Only the assigned approver can approve or reject. Owners and admins cannot override.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={apprSubject}
                  onChange={(e) => setApprSubject(e.target.value)}
                  placeholder="Approval subject"
                  className="h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
                <input
                  type="text"
                  value={apprFile}
                  onChange={(e) => setApprFile(e.target.value)}
                  placeholder="Optional attached file name"
                  className="h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <textarea
                rows={2}
                value={apprDetails}
                onChange={(e) => setApprDetails(e.target.value)}
                placeholder="What needs sign-off?"
                className="w-full p-3 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <select
                  aria-label="Approver"
                  value={apprApprover}
                  onChange={(e) => setApprApprover(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                >
                  {peopleOptions.map((p) => (
                    <option key={p.uid} value={p.uid}>
                      Approver: {p.label}
                    </option>
                  ))}
                  <option value={CUSTOM_PERSON_SENTINEL}>+ Enter custom approver...</option>
                </select>
                <select
                  aria-label="Approval channel"
                  value={apprChannelId}
                  onChange={(e) => setApprChannelId(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                >
                  <option value="">No channel (Direct)</option>
                  {channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      Channel: #{c.name}
                    </option>
                  ))}
                </select>
              </div>
              {apprApprover === CUSTOM_PERSON_SENTINEL && (
                <input
                  type="text"
                  required
                  aria-label="Custom approver name"
                  value={customApproverName}
                  onChange={(e) => setCustomApproverName(e.target.value)}
                  placeholder="Enter approver name"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                >
                  Submit Request
                </button>
              </div>
            </form>

            {approvals.length === 0 ? (
              <div className="rounded-2xl bg-white border border-dashed border-slate-200 p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">No approval requests yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Submit an approval request above to track sign-off decisions and audit logs.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {approvals.map((appr) => {
                  const commentVal = apprCommentById[appr.id] || '';
                  const showAudit = expandedAuditId === appr.id;
                  return (
                    <div key={appr.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-slate-900">{appr.subject}</h4>
                          {appr.details && (
                            <p className="text-xs text-slate-600 mt-0.5">{appr.details}</p>
                          )}
                          <p className="text-xs text-slate-500 mt-1">
                            Requested by {appr.requesterName} · Approver: {appr.approverName} ·{' '}
                            <span
                              className={`font-bold capitalize ${
                                appr.status === 'approved'
                                  ? 'text-emerald-700'
                                  : appr.status === 'rejected'
                                    ? 'text-red-700'
                                    : 'text-[#0E4DA4]'
                              }`}
                            >
                              {appr.status}
                            </span>
                            {appr.fileName && ` · File: ${appr.fileName}`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setExpandedAuditId((cur) => (cur === appr.id ? null : appr.id))}
                          className="text-xs font-semibold text-[#0E4DA4] hover:underline shrink-0 cursor-pointer tabular-nums"
                        >
                          Audit Trail ({appr.auditTrail.length})
                        </button>
                      </div>

                      {(() => {
                        const decisionAccess = canDecideApproval(appr, currentUid);
                        if (!decisionAccess.allowed) {
                          return (
                            <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                              {appr.status === 'pending'
                                ? `Waiting for ${appr.approverName} to approve or reject.`
                                : `Final decision (${appr.status}) recorded. Approval is locked.`}
                            </p>
                          );
                        }
                        return (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="text"
                              aria-label={`Comment on ${appr.subject}`}
                              value={commentVal}
                              onChange={(e) =>
                                setApprCommentById((prev) => ({ ...prev, [appr.id]: e.target.value }))
                              }
                              placeholder="Add sign-off comment..."
                              className="flex-1 h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDecideApproval(appr.id, 'approved', commentVal);
                                  setApprCommentById((prev) => ({ ...prev, [appr.id]: '' }));
                                }}
                                className="min-h-[36px] px-3 rounded-xl bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onDecideApproval(appr.id, 'rejected', commentVal);
                                  setApprCommentById((prev) => ({ ...prev, [appr.id]: '' }));
                                }}
                                className="min-h-[36px] px-3 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                              >
                                Reject
                              </button>
                              <button
                                type="button"
                                disabled={!commentVal.trim()}
                                onClick={() => {
                                  onDecideApproval(appr.id, 'commented', commentVal);
                                  setApprCommentById((prev) => ({ ...prev, [appr.id]: '' }));
                                }}
                                className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-[#F5F8FC] text-slate-700 text-xs font-semibold disabled:opacity-50 cursor-pointer"
                              >
                                Comment
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                      {showAudit && (
                        <div className="rounded-xl bg-[#F5F8FC] border border-slate-200 p-3 space-y-1.5">
                          {appr.auditTrail.map((entry) => (
                            <p key={entry.id} className="text-xs text-slate-700">
                              <span className="font-semibold text-slate-900">{entry.actorName}</span>{' '}
                              <span className="capitalize">{entry.action}</span> ·{' '}
                              <span className="tabular-nums text-slate-500">
                                {formatTimeShort(entry.timestamp)}
                              </span>
                              {entry.comment && ` — "${entry.comment}"`}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SHARED DOCUMENT LIBRARY */}
        {activeSubTab === 'docs' && (
          <div className="max-w-3xl space-y-5">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <label className="relative flex-1">
                <span className="sr-only">Search shared documents</span>
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={docSearch}
                  onChange={(e) => setDocSearch(e.target.value)}
                  placeholder="Search files, titles, tags, or version notes..."
                  className="w-full h-10 pl-9 pr-3 rounded-xl bg-white border border-slate-200 text-sm text-slate-900"
                />
              </label>
              <select
                aria-label="Filter documents by channel"
                value={docChannelFilter}
                onChange={(e) => setDocChannelFilter(e.target.value)}
                className="h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
              >
                <option value="ALL">All Channels</option>
                <option value="general">General Library</option>
                {channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.name}
                  </option>
                ))}
              </select>
            </div>

            <form onSubmit={handleDocSubmit} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <FolderOpen className="w-4 h-4 text-[#0E4DA4]" />
                    Add Shared Document
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Files up to 5 MB sync across devices (PDF, images, text, Office docs).
                  </p>
                </div>
                <label className="min-h-[32px] px-2.5 rounded-lg bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] inline-flex items-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Pick File
                  <input type="file" className="hidden" onChange={(e) => void handlePickNewDocFile(e)} />
                </label>
              </div>
              {newDocDataUrl && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F5F8FC] border border-slate-200 px-3 py-1.5 text-xs text-slate-700">
                  <span className="truncate">
                    Attached: <span className="font-semibold text-slate-900">{newDocFile}</span> ({formatBytes(newDocSize)})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewDocDataUrl('');
                      setNewDocMimeType('');
                      setNewDocSize(0);
                    }}
                    className="text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer shrink-0"
                  >
                    Remove
                  </button>
                </div>
              )}
              {(docFormError || (docUploadStatus && !docUploadStatus.docId)) && (
                <p
                  className={`text-xs rounded-xl px-3 py-2 border ${
                    docFormError || docUploadStatus?.error
                      ? 'bg-rose-50 border-rose-200 text-rose-700'
                      : 'bg-[#EBF2FC] border-[#DCE8FA] text-[#0E4DA4]'
                  }`}
                >
                  {docFormError || docUploadStatus?.error || docUploadStatus?.message}
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={newDocTitle}
                  onChange={(e) => setNewDocTitle(e.target.value)}
                  placeholder="Document title"
                  className="h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
                <input
                  type="text"
                  value={newDocFile}
                  onChange={(e) => setNewDocFile(e.target.value)}
                  placeholder="Filename (e.g., Proposal.pdf)"
                  className="h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
                <input
                  type="text"
                  value={newDocNotes}
                  onChange={(e) => setNewDocNotes(e.target.value)}
                  placeholder="Version 1 notes"
                  className="h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
                <input
                  type="text"
                  value={newDocTags}
                  onChange={(e) => setNewDocTags(e.target.value)}
                  placeholder="Tags (comma-separated)"
                  className="h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <select
                  aria-label="Document channel"
                  value={newDocChannel}
                  onChange={(e) => setNewDocChannel(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                >
                  {channels.length === 0 && <option value="general">General Library</option>}
                  {channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                >
                  Save to Library
                </button>
              </div>
            </form>

            {filteredDocs.length === 0 ? (
              <div className="rounded-2xl bg-white border border-dashed border-slate-200 p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  {documents.length === 0 ? 'No shared documents yet' : 'No documents match your filter'}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  Add a document above to track file versions across channels.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredDocs.map((d) => {
                  const latest = d.versions[0];
                  const isExpanded = expandedDocId === d.id;
                  const editAccess = canEditSharedDocument(d, currentUid, currentRole);
                  const versionCountLabel =
                    d.versions.length > 0 ? d.versions.length : d.currentVersion;
                  const cardError =
                    docActionErrorById[d.id] ||
                    (docUploadStatus?.docId === d.id ? docUploadStatus.error : undefined);
                  const cardStatus =
                    docUploadStatus?.docId === d.id && !docUploadStatus.error
                      ? docUploadStatus.message
                      : undefined;
                  return (
                    <div key={d.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900">{d.title}</p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {d.fileName} · v{d.currentVersion}
                              {latest?.sizeBytes ? ` · ${formatBytes(latest.sizeBytes)}` : ''} ·{' '}
                              {channelNameById.get(d.channelId) || '#general'}
                              {d.tags.length > 0 && ` · ${d.tags.join(', ')}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap shrink-0">
                          {onPreviewDocument && (
                            <button
                              type="button"
                              onClick={() => onPreviewDocument(d, latest)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              Preview
                            </button>
                          )}
                          {onDownloadDocument && (
                            <button
                              type="button"
                              onClick={() => onDownloadDocument(d, latest)}
                              className="min-h-[32px] px-2.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              Download
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const nextOpen = !isExpanded;
                              setExpandedDocId(nextOpen ? d.id : null);
                              if (nextOpen) onExpandDocumentVersions?.(d);
                            }}
                            className="text-xs font-semibold text-[#0E4DA4] hover:underline shrink-0 cursor-pointer tabular-nums px-1"
                          >
                            <History className="w-3.5 h-3.5 inline mr-1" />
                            {versionCountLabel} {versionCountLabel === 1 ? 'version' : 'versions'}
                          </button>
                        </div>
                      </div>

                      {editAccess.allowed ? (
                        <div className="flex items-center gap-2 flex-wrap">
                          <input
                            type="text"
                            aria-label={`Revision notes for ${d.title}`}
                            value={revisionNotesById[d.id] || ''}
                            onChange={(e) =>
                              setRevisionNotesById((prev) => ({ ...prev, [d.id]: e.target.value }))
                            }
                            placeholder="Revision notes for next version..."
                            className="flex-1 min-w-[180px] h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
                          />
                          <label className="min-h-[36px] px-3 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] inline-flex items-center gap-1.5 cursor-pointer">
                            <Upload className="w-3.5 h-3.5" />
                            Upload v{d.currentVersion + 1} File
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => void handleVersionFilePick(d.id, e)}
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setDocActionErrorById((prev) => ({ ...prev, [d.id]: '' }));
                              onUploadDocumentVersion(
                                d.id,
                                revisionNotesById[d.id] || `Published v${d.currentVersion + 1}`,
                                latest?.sizeBytes || 0,
                              );
                              setRevisionNotesById((prev) => ({ ...prev, [d.id]: '' }));
                            }}
                            className="min-h-[36px] px-3 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                          >
                            Bump v{d.currentVersion + 1}
                          </button>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500 flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2">
                          <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>{editAccess.reason}</span>
                        </p>
                      )}

                      {(cardError || cardStatus) && (
                        <p
                          className={`text-xs rounded-xl px-3 py-1.5 border ${
                            cardError
                              ? 'bg-rose-50 border-rose-200 text-rose-700'
                              : 'bg-[#EBF2FC] border-[#DCE8FA] text-[#0E4DA4]'
                          }`}
                        >
                          {cardError || cardStatus}
                        </p>
                      )}

                      {isExpanded && (
                        <div className="rounded-xl bg-[#F5F8FC] border border-slate-200 p-3 space-y-2">
                          {docVersionsLoadingById[d.id] ? (
                            <p className="text-xs text-slate-500">Loading version history…</p>
                          ) : d.versions.length === 0 ? (
                            <p className="text-xs text-slate-500">No version history loaded yet.</p>
                          ) : (
                            d.versions.map((ver) => (
                              <div
                                key={ver.id || ver.version}
                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-700 border-b border-slate-200/70 last:border-b-0 pb-2 last:pb-0"
                              >
                                <p className="tabular-nums min-w-0">
                                  <span className="font-bold text-slate-900">v{ver.version}</span>
                                  {ver.fileName ? ` · ${ver.fileName}` : ''} · {ver.uploadedByName}
                                  {ver.sizeBytes ? ` · ${formatBytes(ver.sizeBytes)}` : ''} ·{' '}
                                  {ver.notes}
                                </p>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {onPreviewDocument && (
                                    <button
                                      type="button"
                                      onClick={() => onPreviewDocument(d, ver)}
                                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[#0E4DA4] font-semibold hover:bg-[#EBF2FC] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Eye className="w-3 h-3" />
                                      Preview
                                    </button>
                                  )}
                                  {onDownloadDocument && (
                                    <button
                                      type="button"
                                      onClick={() => onDownloadDocument(d, ver)}
                                      className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Download className="w-3 h-3" />
                                      Download
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MEETINGS */}
        {activeSubTab === 'meetings' && (
          <div className="max-w-3xl space-y-5">
            {/* Instant Meeting & Join by Code Bar (Google Meet / Zoom style) */}
            {(onStartInstantMeeting || onJoinByCodeOrLink) && (
              <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                {onStartInstantMeeting && (
                  <button
                    type="button"
                    onClick={onStartInstantMeeting}
                    className="h-10 px-4 rounded-xl bg-[#0E4DA4] hover:bg-[#093575] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Video className="w-4 h-4" />
                    New Instant Meeting
                  </button>
                )}
                {onJoinByCodeOrLink && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = joinCodeDraft.trim();
                      if (!val) return;
                      const result = onJoinByCodeOrLink(val);
                      if (result === true) {
                        setJoinCodeDraft('');
                        setJoinCodeError(null);
                      } else if (typeof result === 'string') {
                        setJoinCodeError(result);
                      } else {
                        setJoinCodeError('No meeting found for that code or link.');
                      }
                    }}
                    className="flex-1 flex items-center gap-2 min-w-0"
                  >
                    <input
                      type="text"
                      value={joinCodeDraft}
                      onChange={(e) => {
                        setJoinCodeDraft(e.target.value);
                        if (joinCodeError) setJoinCodeError(null);
                      }}
                      placeholder="Enter meeting code or paste invite link"
                      className="flex-1 min-w-0 h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0E4DA4]"
                    />
                    <button
                      type="submit"
                      disabled={!joinCodeDraft.trim()}
                      className="h-10 px-4 rounded-xl border border-slate-200 bg-[#F5F8FC] hover:bg-[#EBF2FC] disabled:opacity-50 text-slate-800 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Join
                    </button>
                  </form>
                )}
              </div>
            )}
            {joinCodeError && (
              <p className="text-xs font-medium text-rose-600 -mt-3 px-1">{joinCodeError}</p>
            )}

            {/* Plan limit summary bar */}
            {onOpenBilling && (() => {
              const plan = getPlanConfig(planTier);
              return (
                <div className="rounded-2xl bg-[#F5F8FC] border border-slate-200 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 text-xs text-slate-700 min-w-0">
                    <Clock className="w-4 h-4 text-[#0E4DA4] shrink-0" />
                    <span className="truncate">
                      <strong className="text-slate-900">{plan.name} plan:</strong>{' '}
                      {plan.maxCallMinutes === null
                        ? `Unlimited meetings · up to ${plan.maxParticipantsPerMeeting} participants`
                        : `${plan.maxCallMinutes}-minute limit per call · up to ${plan.maxParticipantsPerMeeting} participants`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenBilling()}
                    className="h-8 px-3 rounded-lg bg-white hover:bg-[#EBF2FC] border border-slate-200 text-[#0E4DA4] text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {plan.maxCallMinutes === null ? 'Manage Plan' : 'Upgrade'}
                  </button>
                </div>
              );
            })()}

            <form onSubmit={handleMeetingSubmit} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#0E4DA4]" />
                Schedule Meeting with Calendar Sync &amp; RSVPs
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={meetTitle}
                  onChange={(e) => setMeetTitle(e.target.value)}
                  placeholder="Meeting title"
                  className="h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
                <input
                  type="datetime-local"
                  aria-label="Meeting start date and time"
                  value={meetStart}
                  onChange={(e) => setMeetStart(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
                />
              </div>
              <input
                type="text"
                value={meetAgenda}
                onChange={(e) => setMeetAgenda(e.target.value)}
                placeholder="Agenda items"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
              <div className="flex items-center justify-between gap-2">
                <select
                  aria-label="Meeting channel"
                  value={meetChannel}
                  onChange={(e) => setMeetChannel(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                >
                  {channels.length === 0 && <option value="general">Personal / General</option>}
                  {channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                >
                  Schedule Meeting
                </button>
              </div>
            </form>

            {meetings.length === 0 ? (
              <div className="rounded-2xl bg-white border border-dashed border-slate-200 p-8 text-center">
                <p className="text-sm font-semibold text-slate-800">No meetings scheduled yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Schedule a meeting above to collect RSVPs, export .ics / Google Calendar events, and capture action items.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {meetings.map((m) => {
                  const myRsvp = m.rsvps[currentUid] || 'maybe';
                  const goingCount = Object.values(m.rsvps).filter((v) => v === 'going').length;
                  const notesVal = meetingNotesDraft[m.id] ?? m.notes;
                  const actionsVal = meetingActionsDraft[m.id] ?? m.actionItems.join('; ');
                  const hasChannel = channels.some((c) => c.id === m.channelId);
                  const joinWindow = getMeetingJoinWindowStatus(m.startIso, clockMs);

                  return (
                    <div key={m.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div>
                          <h4 className="text-sm font-bold text-slate-900">{m.title}</h4>
                          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                            {new Date(m.startIso).toLocaleString()} ·{' '}
                            {channelNameById.get(m.channelId) || '#general'} · {goingCount} going · Code{' '}
                            {formatMeetingCode(m.id)}
                          </p>
                          <p className="text-xs text-slate-600 mt-1">{m.agenda}</p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          {onJoinMeeting && (
                            <button
                              type="button"
                              disabled={!joinWindow.canJoin}
                              onClick={() => onJoinMeeting(m)}
                              title={
                                joinWindow.canJoin
                                  ? 'Join meeting'
                                  : `Opens ${new Date(m.startIso).toLocaleString()}`
                              }
                              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 tabular-nums whitespace-nowrap ${
                                joinWindow.canJoin
                                  ? 'bg-[#0E4DA4] text-white hover:bg-[#093575] cursor-pointer'
                                  : 'bg-slate-100 border border-slate-200 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              {joinWindow.canJoin ? (
                                <>
                                  <Video className="w-3.5 h-3.5" />
                                  Join Meeting
                                </>
                              ) : (
                                <>
                                  <Clock className="w-3.5 h-3.5" />
                                  {joinWindow.countdownLabel}
                                </>
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard
                                ?.writeText(buildMeetingJoinUrl(m.id))
                                .catch(() => undefined);
                            }}
                            aria-label={`Copy invite link for ${m.title}`}
                            className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-[#F5F8FC] text-slate-700 text-xs font-semibold hover:bg-[#EBF2FC] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5 text-[#0E4DA4]" />
                            Copy Link
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadMeetingIcs(m)}
                            className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-[#F5F8FC] text-slate-700 text-xs font-semibold hover:bg-[#EBF2FC] inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Download className="w-3.5 h-3.5 text-[#0E4DA4]" />
                            .ics
                          </button>
                          <a
                            href={buildGoogleCalendarUrl(m)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-[#F5F8FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#EBF2FC] inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Google Calendar
                          </a>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-slate-500 mr-1">Your RSVP:</span>
                        {(['going', 'maybe', 'declined'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => onRsvpMeeting(m.id, st)}
                            className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                              myRsvp === st
                                ? 'bg-[#0E4DA4] text-white'
                                : 'bg-[#F5F8FC] text-slate-700 hover:bg-[#EBF2FC]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>

                      <div className="rounded-xl bg-[#F8FAFC] border border-slate-200 p-3 space-y-2">
                        <input
                          type="text"
                          aria-label={`Meeting notes for ${m.title}`}
                          value={notesVal}
                          onChange={(e) =>
                            setMeetingNotesDraft((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                          placeholder="Meeting notes..."
                          className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
                        />
                        <input
                          type="text"
                          aria-label={`Action items for ${m.title}`}
                          value={actionsVal}
                          onChange={(e) =>
                            setMeetingActionsDraft((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                          placeholder="Action items (semicolon-separated)..."
                          className="w-full h-9 px-3 rounded-lg bg-white border border-slate-200 text-xs text-slate-900"
                        />
                        {hasChannel && (
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                onPostMeetingNotesToChannel(
                                  m.id,
                                  notesVal,
                                  actionsVal
                                    .split(';')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                )
                              }
                              className="min-h-[36px] px-3 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              {m.postedSummaryToChannel ? 'Update Notes in Channel' : 'Post Notes & Action Items to Channel'}
                            </button>
                            {m.postedSummaryToChannel && (
                              <button
                                type="button"
                                onClick={() => onJumpToChannel(m.channelId)}
                                className="text-xs font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
                              >
                                View in {channelNameById.get(m.channelId) || 'channel'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SCHEDULED & FOLLOW-UP REMINDERS */}
        {activeSubTab === 'reminders' && (
          <div className="max-w-3xl space-y-5">
            <section aria-label="Follow-up reminders" className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Bell className="w-4 h-4 text-[#0E4DA4]" />
                Follow-Up Reminders ({reminders.length})
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!reminderCondition.trim()) return;
                  onCreateReminder(reminderCondition.trim(), reminderChannel || 'general');
                  setReminderCondition('');
                }}
                className="flex flex-col sm:flex-row gap-2"
              >
                <input
                  type="text"
                  required
                  value={reminderCondition}
                  onChange={(e) => setReminderCondition(e.target.value)}
                  placeholder="e.g., Remind me if no reply in 24 hours"
                  className="w-full sm:flex-1 h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
                <select
                  aria-label="Reminder channel"
                  value={reminderChannel}
                  onChange={(e) => setReminderChannel(e.target.value)}
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                >
                  {channels.length === 0 && <option value="general">General</option>}
                  {channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                >
                  Add Reminder
                </button>
              </form>

              {reminders.length === 0 ? (
                <p className="text-xs text-slate-500 pt-1">No follow-up reminders yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {reminders.map((rem) => (
                    <div key={rem.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{rem.conditionText}</p>
                        <p className="text-xs text-slate-500 truncate">
                          {rem.targetLabel} · {rem.messageSnippet} ·{' '}
                          <span className="capitalize font-semibold">{rem.status}</span>
                        </p>
                      </div>
                      {rem.status === 'pending' && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onTriggerReminderNow(rem.id)}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold cursor-pointer"
                          >
                            Trigger Now
                          </button>
                          <button
                            type="button"
                            onClick={() => onDismissReminder(rem.id)}
                            className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
                          >
                            Dismiss
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section aria-label="Scheduled messages" className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#0E4DA4]" />
                Scheduled Messages Queue ({scheduledMessages.length})
              </h3>
              {scheduledMessages.length === 0 ? (
                <p className="text-xs text-slate-500">No scheduled messages queued.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {scheduledMessages.map((sched) => (
                    <div key={sched.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900">{sched.body}</p>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {sched.targetName} · {new Date(sched.sendAtIso).toLocaleString()} ·{' '}
                          <span className="capitalize font-semibold">{sched.status}</span>
                        </p>
                      </div>
                      {sched.status === 'scheduled' && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onSendScheduledNow(sched.id)}
                            className="min-h-[34px] px-2.5 rounded-lg bg-[#0E4DA4] text-white text-xs font-semibold cursor-pointer"
                          >
                            Send Now
                          </button>
                          <button
                            type="button"
                            onClick={() => onCancelScheduled(sched.id)}
                            className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* VOICE, VIDEO & GROUP CALL HISTORY */}
        {activeSubTab === 'calls' && (
          <div className="max-w-3xl space-y-5">
            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold text-slate-800">Start Group Voice or Video Call</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {channels.length > 0
                    ? 'Launch a multi-participant room for any workspace channel'
                    : 'Create a channel in Teams first to start a group call, or call someone 1-to-1 from Chats.'}
                </p>
              </div>
              {channels.length > 0 ? (
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    aria-label="Channel for group call"
                    value={callChannelId}
                    onChange={(e) => setCallChannelId(e.target.value)}
                    className="h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                  >
                    {channels.map((c) => (
                      <option key={c.id} value={c.id}>
                        #{c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => onStartGroupCall(callChannelId, 'AUDIO')}
                    className="h-10 px-3.5 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Phone className="w-3.5 h-3.5" />
                    Voice Call
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartGroupCall(callChannelId, 'VIDEO')}
                    className="h-10 px-3.5 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    Video Call
                  </button>
                </div>
              ) : (
                onOpenTeams && (
                  <button
                    type="button"
                    onClick={onOpenTeams}
                    className="h-10 px-3.5 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer shrink-0"
                  >
                    Go to Teams
                  </button>
                )
              )}
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-800">Call History ({callHistory.length})</h3>
              {callHistory.length === 0 ? (
                <p className="text-xs text-slate-500">No calls recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {callHistory.map((call) => (
                    <div key={call.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
                          {call.callType === 'VIDEO' ? (
                            <Video className="w-4 h-4" />
                          ) : (
                            <Phone className="w-4 h-4" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">{call.title}</p>
                          <p className="text-xs text-slate-500 tabular-nums">
                            {call.scopeType === 'channel' ? 'Group' : '1-to-1'} · {call.participantUids.length} participants ·{' '}
                            {new Date(call.startedAt).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-semibold text-slate-800 tabular-nums">
                          {formatDurationSec(call.durationSec)}
                        </p>
                        <p className="text-[11px] text-slate-500 capitalize">
                          {call.status.toLowerCase()}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
