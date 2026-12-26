import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithRedirect,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SignInView } from './components/SignInView';
import { Sidebar, type SidebarTab } from './components/Sidebar';
import { ChatThread } from './components/ChatThread';
import { MobileApkModal } from './components/MobileApkModal';
import { ForwardModal } from './components/ForwardModal';
import { CallOverlay, type CallMediaState } from './components/CallOverlay';
import { ChannelThreadView } from './components/ChannelThreadView';
import { ThreadDrawer } from './components/ThreadDrawer';
import { WorkHubPanel, type WorkHubSubTab } from './components/WorkHubPanel';
import { WhySheet } from './components/EngineeringHubView';
import type {
  BugReportItem,
  DeskRequest,
  IncidentRoom,
  MilestoneInvoice,
  ReleaseRoom,
  RoutineTemplate,
  ScopeChangeRequest,
  ShipLink,
  SilentFirstRound,
} from './lib/phase4Workflows';
import { AISummaryModal } from './components/AISummaryModal';
import { FocusModeModal } from './components/FocusModeModal';
import { AppLockOverlay } from './components/AppLockOverlay';
import { GroupCallOverlay } from './components/GroupCallOverlay';
import { SecurityComplianceModal } from './components/SecurityComplianceModal';
import { AdminConsoleModal } from './components/AdminConsoleModal';
import { IntegrationsModal } from './components/IntegrationsModal';
import { TeamRoomModal, type TeamCallLaunchMode } from './components/TeamRoomModal';
import { TeamNotificationsBell } from './components/TeamNotificationsBell';
import { PricingUpgradeModal } from './components/PricingUpgradeModal';
import { CreatePromiseSheet, ReschedulePromiseSheet, type PersonOption } from './components/PromiseSheets';
import { ProofToCloseSheet } from './components/ProofToCloseSheet';
import {
  DocumentPreviewModal,
  triggerDataUrlDownload,
} from './components/DocumentPreviewModal';
import { CreateDecisionSheet, ViewDecisionSheet } from './components/DecisionReceiptSheet';
import {
  canFinalizeDecision,
  canTransitionTaskStatusWithProof,
  confirmPromiseSide,
  extractDecisionKeywords,
  reschedulePromise,
  reviewProofSubmission,
  supersedeDecision,
  validateProofSubmissionInput,
  type BusinessPromise,
  type DecisionReceipt,
  type DecisionVote,
  type NeedsMeItem,
  type PromiseCandidate,
  type ProofKind,
  type ProofSubmission,
} from './lib/businessWorkflows';
import { CreateExpenseSheet, ViewExpenseSheet } from './components/ExpenseSheets';
import { Phase2SettingsSheet } from './components/Phase2SettingsSheet';
import {
  applyExpenseApproval,
  applyVerifiedExpensePayment,
  consumeUrgencySlot,
  DEFAULT_ROLE_EXPENSE_LIMITS,
  DEFAULT_WEEKLY_URGENT_QUOTA,
  getIsoWeekKey,
  getUrgencyBudgetStatus,
  normalizeRoleExpenseLimits,
  startExpenseCheckout,
  type ExpenseCurrency,
  type ExpenseRequest,
  type MessageUrgency,
  type RoleExpenseLimits,
  type UrgencyCounter,
} from './lib/phase2Workflows';
import { ClientPortalPublicView } from './components/ClientWindowSheet';
import { OfflineQueueBar, SmsFallbackSheet } from './components/OfflineQueueBar';
import {
  applyHandoverReassignments,
  enqueueOfflineItem,
  removeQueueItem,
  type ClientPortal,
  type ClientPortalSnapshot,
  type HandoverItem,
  type HandoverPlan,
  type OfflineQueueItem,
} from './lib/phase3Workflows';
import {
  DEFAULT_SUBSCRIPTION,
  getCallTimeLimitStatus,
  getPlanConfig,
  parseStoredSubscription,
  type BillingCycle,
  type PlanTier,
  type WorkspaceSubscription,
} from './lib/saasPlans';
import {
  enqueueOutbox,
  formatMessagePreview,
  hashEmailForIndex,
  isValidGmailOrEmail,
  makeClientId,
  makeDirectConversationId,
  normalizeEmail,
  reassemblePayloadChunks,
  splitPayloadIntoChunks,
  toggleReactionMap,
  upsertChatMessage,
  type CallSession,
  type CallType,
  type ChatMessage,
  type ContactItem,
  type ContactRequestItem,
  type ConversationSummary,
  type DirectoryUser,
  type OutboxQueueItem,
  type ReplySnapshot,
  type UserProfile,
} from './lib/chatLogic';
import {
  computeKeyFingerprint,
  decryptDirectMessage,
  encryptDirectMessage,
  generateIdentityKeyPair,
  hashPinWithSalt,
  verifyPinAgainstHash,
} from './lib/e2ee';
import {
  addDepartmentToWorkspace,
  addDocumentVersion,
  addTeamToWorkspace,
  buildWorkspaceMemberRecord,
  canDecideApproval,
  canDeleteMessageUnderCompliance,
  canEditSharedDocument,
  canMemberAssignRole,
  canMemberManageAdmins,
  canMemberPostInChannel,
  computeDisappearingExpiryIso,
  createEmptyMeetingRoomState,
  encodeTeamLiveEvent,
  evaluateFocusRouting,
  foldTeamLiveEvents,
  formatMeetingCode,
  formatTeamCallModeLabel,
  getDueFollowUpReminders,
  getDueScheduledMessages,
  getMeetingJoinWindowStatus,
  getThreadReplies,
  hubTabForAlertKind,
  inferMimeTypeFromFileName,
  isAlertUnreadForUser,
  isMemberAccessActive,
  isTeamLiveEventMessage,
  MAX_SHARED_DOC_BYTES,
  MAX_SHARED_DOC_CHUNKS,
  parseSlashCommand,
  parseTeamLiveEvent,
  SHARED_DOC_CHUNK_SIZE,
  toggleMemberInTeam,
  toggleTeamPollVote,
  upsertById,
  type TeamLiveEventPayload,
  type ApprovalRequest,
  type BotInteractiveButton,
  type ChannelKind,
  type ChannelMessage,
  type DeviceSession,
  type DocumentVersion,
  type ExternalToolProvider,
  type FocusModeSettings,
  type GroupCallRecord,
  type LiveTeamCallDoc,
  type MeetingItem,
  type MeetingRoomLiveState,
  type RsvpStatus,
  type ScopedApiKey,
  type SharedDocument,
  type StandupStatus,
  type TaskPriority,
  type TaskStatus,
  type TeamActivityAlert,
  type TeamAlertKind,
  type TeamCallMode,
  type TeamDecision,
  type TeamHubTabId,
  type TeamPoll,
  type TeamStandupEntry,
  type WebhookSubscription,
  type Workspace,
  type WorkspaceChannel,
  type WorkspaceDepartment,
  type WorkspaceInvite,
  type WorkspaceMember,
  type WorkspaceRole,
  type WorkspaceTask,
  type WorkspaceTeam,
} from './lib/enterpriseLogic';
import {
  parseMeetingCodeOrUrl,
  type MeetingSignalEnvelope,
} from './lib/meetingMesh';
import {
  buildEmptyEnterpriseState,
  buildInitialEnterpriseState,
  type EnterpriseState,
} from './lib/enterpriseSeed';
import {
  INLINE_ATTACHMENT_MAX_CHARS,
  splitDataUrlIntoChunks,
  type PreparedMediaPayload,
} from './lib/mediaCompression';
import {
  playMessageSound,
  startIncomingRingtone,
  startRingbackTone,
  stopRingbackTone,
  stopRingtone,
  unlockAudio,
} from './lib/soundEffects';
import {
  requestOutsideNotificationPermission,
  showOutsideNotification,
} from './lib/notifications';
import {
  getMobilePlatformName,
  initNativeMobileShell,
  isNativeMobileApp,
  registerNativeBackButton,
  signInWithGoogleNativeOrWeb,
  signOutNativeIfNeeded,
} from './lib/nativeMobile';
import { buildInitialDemoState, DEMO_DIRECTORY_CANDIDATES } from './lib/demoSeed';

const DEMO_STORAGE_KEY = 'chatme_demo_workspace_v2';
const OUTBOX_STORAGE_PREFIX = 'chatme_outbox_v2_';
const SOUND_STORAGE_KEY = 'chatme_sound_enabled_v1';

const DEFAULT_RTC_CONFIG: RTCConfiguration = {
  iceCandidatePoolSize: 4,
  iceServers: [
    {
      urls: [
        'stun:stun.l.google.com:19302',
        'stun:stun1.l.google.com:19302',
        'stun:stun2.l.google.com:19302',
        'stun:stun3.l.google.com:19302',
        'stun:stun4.l.google.com:19302',
      ],
    },
  ],
};

function tsToIso(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    return (val as Timestamp).toDate().toISOString();
  }
  return new Date().toISOString();
}

function getOrCreateDeviceId(): string {
  const key = 'chatme_web_device_id';
  try {
    const existing = localStorage.getItem(key);
    if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) return existing;
    const created = makeClientId('webdev');
    localStorage.setItem(key, created);
    return created;
  } catch {
    return 'webdev_ephemeral';
  }
}

function mapAuthErrorMessage(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code || '')
      : '';
  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Google Sign-In was canceled. Tap "Continue with Google" to try again.';
    case 'auth/popup-blocked':
      return 'Popup was blocked by your browser. Redirecting to Google Sign-In...';
    case 'auth/network-request-failed':
      return 'Network error while signing in. Check your internet connection and retry.';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return host
        ? `Domain "${host}" is not authorized in Firebase Auth settings. Add it under Authentication → Settings → Authorized domains.`
        : 'This domain is not authorized in Firebase Auth settings.';
    }
    default: {
      const raw = err instanceof Error ? err.message : String(err || '');
      const lower = raw.toLowerCase();
      if (lower.includes('reauth failed')) {
        return 'Google account session on this device needs re-authentication. Try removing/re-adding your Google account on the phone, or ensure google-services.json includes your APK SHA-1 and rebuild.';
      }
      if (
        lower.includes('28444') ||
        lower.includes('developer console is not set up correctly') ||
        lower.includes('10:') ||
        lower.includes('developer_error')
      ) {
        return 'Android Google Sign-In setup incomplete ([28444] / DEVELOPER_ERROR). In Firebase Console (project biodata-504611) → Project Settings → Your apps, register Android package "com.chatme.biroblue" with your APK signing SHA-1 fingerprint, download google-services.json into android/app/ (or CI secret GOOGLE_SERVICES_JSON), and rebuild the APK.';
      }
      return raw || 'Google Sign-In failed.';
    }
  }
}

function mapFirestoreDocToMessage(
  docId: string,
  convId: string,
  data: Record<string, unknown>,
  attachmentCache: Record<string, string>,
): ChatMessage {
  const attachmentId = data.attachmentId ? String(data.attachmentId) : undefined;
  const cachedDataUrl = attachmentId ? attachmentCache[attachmentId] : undefined;
  return {
    id: docId,
    clientMsgId: String(data.clientMsgId || docId),
    conversationId: String(data.conversationId || convId),
    senderId: String(data.senderId),
    senderDeviceId: String(data.senderDeviceId || 'web'),
    type: (data.type as ChatMessage['type']) || 'TEXT',
    body: String(data.body || ''),
    attachmentId,
    mediaName: data.mediaName ? String(data.mediaName) : undefined,
    mediaMime: data.mediaMime ? String(data.mediaMime) : undefined,
    mediaSize: typeof data.mediaSize === 'number' ? data.mediaSize : undefined,
    mediaOriginalSize:
      typeof data.mediaOriginalSize === 'number' ? data.mediaOriginalSize : undefined,
    mediaDurationSec:
      typeof data.mediaDurationSec === 'number' ? data.mediaDurationSec : undefined,
    mediaDataUrl: cachedDataUrl,
    replyTo: data.replyTo ? (data.replyTo as ReplySnapshot) : undefined,
    forwarded: Boolean(data.forwarded),
    reactions:
      data.reactions && typeof data.reactions === 'object'
        ? (data.reactions as Record<string, string>)
        : undefined,
    editedAt: data.editedAt ? tsToIso(data.editedAt) : undefined,
    deletedFor: Array.isArray(data.deletedFor) ? (data.deletedFor as string[]) : undefined,
    deletedForEveryone: Boolean(data.deletedForEveryone),
    encryptionVersion: data.encryptionVersion === 1 ? 1 : 0,
    expiresAt: data.expiresAt ? tsToIso(data.expiresAt) : undefined,
    status: (data.status as ChatMessage['status']) || 'SENT',
    createdAt: tsToIso(data.createdAt),
    deliveredAt: data.deliveredAt ? tsToIso(data.deliveredAt) : undefined,
    readAt: data.readAt ? tsToIso(data.readAt) : undefined,
  };
}

function ChatMeWorkspace() {
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  });
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [discoverable, setDiscoverable] = useState(true);
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [directoryUsers, setDirectoryUsers] = useState<DirectoryUser[]>([]);
  const [contactRequests, setContactRequests] = useState<ContactRequestItem[]>([]);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>({});
  const [outboxQueue, setOutboxQueue] = useState<OutboxQueueItem[]>([]);
  const [attachmentErrors, setAttachmentErrors] = useState<Record<string, string>>({});

  const [activeTab, setActiveTab] = useState<SidebarTab>('chats');
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [jumpToMessageId, setJumpToMessageId] = useState<string | null>(null);
  const [forwardingMessage, setForwardingMessage] = useState<ChatMessage | null>(null);
  const [typingByConv, setTypingByConv] = useState<Record<string, boolean>>({});
  const [isOfflineSimulated, setIsOfflineSimulated] = useState(false);
  const [browserOffline, setBrowserOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [pushEnabled, setPushEnabled] = useState<boolean>(
    typeof Notification !== 'undefined' && Notification.permission === 'granted',
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SOUND_STORAGE_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [mobileModalOpen, setMobileModalOpen] = useState(false);

  // Enterprise, Security, Compliance & Integrations State
  const [fbIdToken, setFbIdToken] = useState<string | null>(null);
  const [enterprise, setEnterprise] = useState<EnterpriseState>(() => buildEmptyEnterpriseState());
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [activeThreadRootId, setActiveThreadRootId] = useState<string | null>(null);
  const [workHubSubTab, setWorkHubSubTab] = useState<WorkHubSubTab>('tasks');
  const [aiOptInByConv, setAiOptInByConv] = useState<Record<string, boolean>>({});
  const [aiSummaryTarget, setAiSummaryTarget] = useState<{
    kind: 'conversation' | 'channel';
    id: string;
    name: string;
  } | null>(null);
  const [focusModalOpen, setFocusModalOpen] = useState(false);
  const [securityModalOpen, setSecurityModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [integrationsModalOpen, setIntegrationsModalOpen] = useState(false);
  const [activeGroupCall, setActiveGroupCall] = useState<GroupCallRecord | null>(null);
  const [groupCallFlags, setGroupCallFlags] = useState<{
    screenShare: boolean;
    coScreen: boolean;
    skipLobby?: boolean;
  }>({
    screenShare: false,
    coScreen: false,
    skipLobby: false,
  });
  const [selectedTeamIdForHub, setSelectedTeamIdForHub] = useState<string | null>(null);
  const [selectedTeamHubTab, setSelectedTeamHubTab] = useState<TeamHubTabId>('overview');
  const [teamHubStore, setTeamHubStore] = useState<{
    standups: TeamStandupEntry[];
    polls: TeamPoll[];
    decisions: TeamDecision[];
  }>({ standups: [], polls: [], decisions: [] });
  const [liveTeamCalls, setLiveTeamCalls] = useState<LiveTeamCallDoc[]>([]);
  const [meetingRoomStates, setMeetingRoomStates] = useState<Record<string, MeetingRoomLiveState>>({});
  const [meetingSignals, setMeetingSignals] = useState<MeetingSignalEnvelope[]>([]);
  const [teamAlerts, setTeamAlerts] = useState<TeamActivityAlert[]>([]);
  const [activeLiveCallId, setActiveLiveCallId] = useState<string | null>(null);
  const [dismissedLiveCallIds, setDismissedLiveCallIds] = useState<string[]>([]);
  const handledMeetingUrlRef = useRef<string | null>(null);
  const [liveToastAlert, setLiveToastAlert] = useState<TeamActivityAlert | null>(null);
  const [complianceBanner, setComplianceBanner] = useState<string | null>(null);
  const [billingModalOpen, setBillingModalOpen] = useState(false);
  const [billingContextMsg, setBillingContextMsg] = useState<string | null>(null);
  // Strictly additive Phase 1 Business Workflows state
  const [promises, setPromises] = useState<BusinessPromise[]>([]);
  const [proofSubmissionsByTaskId, setProofSubmissionsByTaskId] = useState<Record<string, ProofSubmission[]>>({});
  const [decisionReceipts, setDecisionReceipts] = useState<DecisionReceipt[]>([]);
  const [promiseDraftModal, setPromiseDraftModal] = useState<{
    sourceMessageId: string;
    sourceMessageText: string;
    channelId: string;
    initialTitle: string;
    initialDueDate: string;
    defaultPromiserUid: string;
    defaultRequesterUid: string;
    sourceLabel: 'gemini' | 'rule' | 'manual';
  } | null>(null);
  const [rescheduleTarget, setRescheduleTarget] = useState<BusinessPromise | null>(null);
  const [proofSheetTaskId, setProofSheetTaskId] = useState<string | null>(null);
  const [proofLoadState, setProofLoadState] = useState<{ loading: boolean; error: string | null }>({
    loading: false,
    error: null,
  });
  const docDataCacheRef = useRef<Map<string, string>>(new Map());
  const [docVersionsLoadingById, setDocVersionsLoadingById] = useState<Record<string, boolean>>({});
  const [docUploadStatus, setDocUploadStatus] = useState<{
    docId?: string;
    message: string;
    error?: string;
  } | null>(null);
  const [docPreviewState, setDocPreviewState] = useState<{
    doc: SharedDocument;
    version: DocumentVersion | null;
    dataUrl: string | null;
    loading: boolean;
    error: string | null;
  } | null>(null);
  const [decisionDraftModal, setDecisionDraftModal] = useState<{
    channelId: string;
    channelName: string;
    linkedMessageId?: string;
    linkedMessageText?: string;
    supersedesDecision?: DecisionReceipt | null;
  } | null>(null);
  const [viewingDecisionId, setViewingDecisionId] = useState<string | null>(null);
  // Strictly additive Phase 2 Business Workflows state
  const [expenses, setExpenses] = useState<ExpenseRequest[]>([]);
  const [urgencyCounters, setUrgencyCounters] = useState<Record<string, UrgencyCounter>>({});
  const [urgencyQuotaDefault, setUrgencyQuotaDefault] = useState<number>(DEFAULT_WEEKLY_URGENT_QUOTA);
  const [roleExpenseLimits, setRoleExpenseLimits] = useState<RoleExpenseLimits>(DEFAULT_ROLE_EXPENSE_LIMITS);
  const [createExpenseModal, setCreateExpenseModal] = useState<{
    channelId: string;
    channelName?: string;
    sourceMessageId?: string;
    initialJustification?: string;
  } | null>(null);
  const [viewingExpenseId, setViewingExpenseId] = useState<string | null>(null);
  const [expenseBusy, setExpenseBusy] = useState(false);
  const [expenseServerMsg, setExpenseServerMsg] = useState<string | null>(null);
  const [phase2SettingsOpen, setPhase2SettingsOpen] = useState(false);
  // Strictly additive Phase 3 Business Workflows state
  const [handovers, setHandovers] = useState<HandoverPlan[]>([]);
  const [clientPortals, setClientPortals] = useState<ClientPortal[]>([]);
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueueItem[]>([]);
  const [previewClientPortal, setPreviewClientPortal] = useState<ClientPortal | null>(null);
  const [smsFallbackOpen, setSmsFallbackOpen] = useState(false);
  // Strictly additive Phase 4 Operations & Engineering state
  const [silentFirstRounds, setSilentFirstRounds] = useState<SilentFirstRound[]>([]);
  const [routines, setRoutines] = useState<RoutineTemplate[]>([]);
  const [deskRequests, setDeskRequests] = useState<DeskRequest[]>([]);
  const [shipLinksByTaskId, setShipLinksByTaskId] = useState<Record<string, ShipLink>>({});
  const [reviewedDocsAt, setReviewedDocsAt] = useState<Record<string, string>>({});
  const [scopeChanges, setScopeChanges] = useState<ScopeChangeRequest[]>([]);
  const [invoices, setInvoices] = useState<MilestoneInvoice[]>([]);
  const [bugReports, setBugReports] = useState<BugReportItem[]>([]);
  const [releaseRooms, setReleaseRooms] = useState<ReleaseRoom[]>([]);
  const [incidentRooms, setIncidentRooms] = useState<IncidentRoom[]>([]);
  const [whyTask, setWhyTask] = useState<WorkspaceTask | null>(null);
  const [subscription, setSubscription] = useState<WorkspaceSubscription>(DEFAULT_SUBSCRIPTION);
  const [pendingInvite, setPendingInvite] = useState<{
    token: string;
    workspaceId: string;
    workspaceName: string;
    role: WorkspaceRole;
    fromName?: string;
    departmentId?: string;
    teamId?: string;
    expiresAtMs: number;
  } | null>(null);
  const [acceptingInvite, setAcceptingInvite] = useState(false);
  const [dismissedInviteTokens, setDismissedInviteTokens] = useState<string[]>([]);
  const wsBackfilledRef = useRef<Set<string>>(new Set());
  const seenSentMsgIdsRef = useRef<Set<string>>(new Set());
  const localWorkspacesRef = useRef<Workspace[]>([]);
  const pendingWorkspacesRef = useRef<Map<string, Workspace>>(new Map());
  const pendingWorkspacePatchesRef = useRef<Map<string, Workspace>>(new Map());
  const serverUnreadByConvRef = useRef<Map<string, number>>(new Map());
  const convSnapshotSeqRef = useRef<Map<string, number>>(new Map());
  const resettingConvUnreadRef = useRef<Set<string>>(new Set());
  const markingReadMsgIdsRef = useRef<Set<string>>(new Set());
  const seenLiveAlertIdsRef = useRef<Set<string>>(new Set());
  const teamAlertsInitDoneRef = useRef<string | null>(null);
  const channelEventsInitDoneRef = useRef<string | null>(null);
  const teamBcRef = useRef<BroadcastChannel | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeWsIdForHubRef = useRef<string | undefined>(undefined);
  const activeLiveCallIdRef = useRef<string | null>(null);
  const userProfileUidRef = useRef<string | null>(null);

  // E2EE & App Lock State
  const [identityKeys, setIdentityKeys] = useState<{
    publicKeyJwk: JsonWebKey;
    privateKeyJwk: JsonWebKey;
  } | null>(null);
  const [myFingerprint, setMyFingerprint] = useState<string>('');
  const [decryptedByMsgId, setDecryptedByMsgId] = useState<Record<string, string>>({});
  const [appLockConfig, setAppLockConfig] = useState<{
    saltHex: string;
    hashHex: string;
    biometricEnabled: boolean;
  } | null>(null);
  const [isAppLocked, setIsAppLocked] = useState(false);
  const [hiddenVaultUnlocked, setHiddenVaultUnlocked] = useState(false);

  // WebRTC call state
  const [activeCall, setActiveCall] = useState<CallSession | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [callMediaState, setCallMediaState] = useState<CallMediaState>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [callError, setCallError] = useState<string | null>(null);

  const flushingRef = useRef(false);
  const lastTypingStateRef = useRef<boolean>(false);
  const attachmentCacheRef = useRef<Record<string, string>>({});
  const attachmentLoadingRef = useRef<Set<string>>(new Set());
  const syncedAcceptIdsRef = useRef<Set<string>>(new Set());
  const seenIncomingMsgIdsRef = useRef<Set<string>>(new Set());
  const initialMessagesLoadedConvsRef = useRef<Set<string>>(new Set());
  const prevConvLastMsgRef = useRef<Record<string, string>>({});
  const initialConvsLoadedRef = useRef(false);
  const activeConvIdRef = useRef<string | null>(null);
  const soundEnabledRef = useRef<boolean>(soundEnabled);
  const contactsRef = useRef<ContactItem[]>(contacts);
  const directoryRef = useRef<DirectoryUser[]>(directoryUsers);
  const rtcConfigRef = useRef<RTCConfiguration>(DEFAULT_RTC_CONFIG);
  const [rtcConfigState, setRtcConfigState] = useState<RTCConfiguration>(DEFAULT_RTC_CONFIG);

  // Call refs
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const activeCallRef = useRef<CallSession | null>(null);
  const pendingIceCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const processedCandidateIdsRef = useRef<Set<string>>(new Set());
  const appliedAnswerCallIdRef = useRef<string | null>(null);
  const iceRestartAttemptedRef = useRef<boolean>(false);
  const callTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callCleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const deviceId = useMemo(() => getOrCreateDeviceId(), []);
  const effectiveOffline = isOfflineSimulated || browserOffline;

  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);

  useEffect(() => {
    contactsRef.current = contacts;
  }, [contacts]);

  useEffect(() => {
    directoryRef.current = directoryUsers;
  }, [directoryUsers]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    try {
      localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled));
    } catch {
      // ignore
    }
  }, [soundEnabled]);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  // Initialize Capacitor native mobile shell (StatusBar, SplashScreen) & Android hardware back button
  const nativeBackHandlerRef = useRef<() => boolean>(() => false);
  useEffect(() => {
    nativeBackHandlerRef.current = () => {
      if (aiSummaryTarget) {
        setAiSummaryTarget(null);
        return true;
      }
      if (focusModalOpen) {
        setFocusModalOpen(false);
        return true;
      }
      if (securityModalOpen) {
        setSecurityModalOpen(false);
        return true;
      }
      if (adminModalOpen) {
        setAdminModalOpen(false);
        return true;
      }
      if (integrationsModalOpen) {
        setIntegrationsModalOpen(false);
        return true;
      }
      if (activeThreadRootId) {
        setActiveThreadRootId(null);
        return true;
      }
      if (forwardingMessage) {
        setForwardingMessage(null);
        return true;
      }
      if (mobileModalOpen) {
        setMobileModalOpen(false);
        return true;
      }
      if (activeChannelId) {
        setActiveChannelId(null);
        return true;
      }
      if (activeConvId) {
        setActiveConvId(null);
        return true;
      }
      if (activeTab !== 'chats') {
        setActiveTab('chats');
        return true;
      }
      return false;
    };
  }, [
    aiSummaryTarget,
    focusModalOpen,
    securityModalOpen,
    adminModalOpen,
    integrationsModalOpen,
    activeThreadRootId,
    forwardingMessage,
    mobileModalOpen,
    activeChannelId,
    activeConvId,
    activeTab,
  ]);

  useEffect(() => {
    void initNativeMobileShell();
    return registerNativeBackButton(() => nativeBackHandlerRef.current());
  }, []);

  // Fetch STUN/TURN ICE server configuration if configured on backend
  useEffect(() => {
    fetch('/api/ice-servers')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { iceServers?: RTCIceServer[] } | null) => {
        if (data && Array.isArray(data.iceServers) && data.iceServers.length > 0) {
          const nextRtc: RTCConfiguration = {
            iceCandidatePoolSize: 4,
            iceServers: data.iceServers,
          };
          rtcConfigRef.current = nextRtc;
          setRtcConfigState(nextRtc);
        }
      })
      .catch(() => undefined);
  }, []);

  // Listen for Service Worker notification clicks to jump straight to that chat
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const payload = event.data as { type?: string; conversationId?: string | null } | null;
      if (payload?.type === 'CHATME_NOTIFICATION_CLICK' && payload.conversationId) {
        setActiveConvId(payload.conversationId);
        setActiveTab('chats');
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', onSwMessage);
    };
  }, []);

  // Unlock Web Audio on first user interaction for mobile browsers
  useEffect(() => {
    const handleUnlock = () => unlockAudio();
    window.addEventListener('pointerdown', handleUnlock, { once: true });
    window.addEventListener('keydown', handleUnlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
    };
  }, []);

  // Browser online/offline status
  useEffect(() => {
    const goOnline = () => setBrowserOffline(false);
    const goOffline = () => setBrowserOffline(true);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Firebase Auth listener + redirect result handler for mobile browsers
  useEffect(() => {
    const authFallbackTimer = window.setTimeout(() => {
      setAuthReady(true);
    }, 4000);

    void getRedirectResult(auth).catch((err) => {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code && code !== 'auth/no-auth-event') {
        setAuthError(mapAuthErrorMessage(err));
      }
    });

    const unsub = onAuthStateChanged(auth, (user) => {
      window.clearTimeout(authFallbackTimer);
      setFbUser(user);
      setAuthReady(true);
      if (user) {
        setIsDemoMode(false);
        setAuthError(null);
        void user.getIdToken().then(setFbIdToken).catch(() => setFbIdToken(null));
      } else {
        setFbIdToken(null);
      }
    });
    return () => {
      window.clearTimeout(authFallbackTimer);
      unsub();
    };
  }, []);

  // Automated preview workspace (?autostart=1 only)
  useEffect(() => {
    if (!isDemoMode || fbUser) return;
    let seed = buildInitialDemoState();
    try {
      const raw = localStorage.getItem(DEMO_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ReturnType<typeof buildInitialDemoState>;
        if (parsed?.user?.uid && Array.isArray(parsed.conversations)) {
          seed = {
            ...seed,
            ...parsed,
            directoryUsers: parsed.directoryUsers || seed.directoryUsers,
            contactRequests: parsed.contactRequests || seed.contactRequests,
          };
        }
      }
    } catch {
      // ignore
    }
    setUserProfile(seed.user);
    setContacts(seed.contacts);
    setDirectoryUsers(seed.directoryUsers);
    setContactRequests(seed.contactRequests);
    setConversations(seed.conversations);
    setMessagesByConv(seed.messagesByConv);
  }, [isDemoMode, fbUser]);

  useEffect(() => {
    if (!isDemoMode || fbUser || !userProfile) return;
    try {
      localStorage.setItem(
        DEMO_STORAGE_KEY,
        JSON.stringify({
          user: userProfile,
          contacts,
          directoryUsers,
          contactRequests,
          conversations,
          messagesByConv,
        }),
      );
    } catch {
      // QuotaExceededError on large uncompressed media in demo mode — keep in memory
    }
  }, [
    isDemoMode,
    fbUser,
    userProfile,
    contacts,
    directoryUsers,
    contactRequests,
    conversations,
    messagesByConv,
  ]);

  // Persist Outbox queue locally (safe against mobile 5MB localStorage quota)
  useEffect(() => {
    if (!userProfile) return;
    const key = `${OUTBOX_STORAGE_PREFIX}${userProfile.uid}`;
    try {
      localStorage.setItem(key, JSON.stringify(outboxQueue));
    } catch {
      try {
        const compact = outboxQueue.filter((q) => !q.mediaDataUrl || q.mediaDataUrl.length < 300_000);
        localStorage.setItem(key, JSON.stringify(compact));
      } catch {
        // ignore quota errors
      }
    }
  }, [userProfile, outboxQueue]);

  // Restore persisted outbox on user change
  useEffect(() => {
    if (!userProfile) return;
    try {
      const raw = localStorage.getItem(`${OUTBOX_STORAGE_PREFIX}${userProfile.uid}`);
      if (raw) {
        const parsed = JSON.parse(raw) as OutboxQueueItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setOutboxQueue(parsed);
        }
      }
    } catch {
      // ignore
    }
  }, [userProfile?.uid]);

  // Hydrate Enterprise state, App Lock config, and E2EE ECDH P-256 keys per signed-in user
  const enterpriseHydratedUidRef = useRef<string | null>(null);
  useEffect(() => {
    if (!userProfile) return;
    const demoSession = isDemoMode && !fbUser;
    const hydrationKey = `${userProfile.uid}:${demoSession ? 'demo' : 'real'}`;
    if (enterpriseHydratedUidRef.current === hydrationKey) return;
    enterpriseHydratedUidRef.current = hydrationKey;

    const entKey = demoSession
      ? `chatme_enterprise_demo_v1_${userProfile.uid}`
      : `chatme_enterprise_real_v2_${userProfile.uid}`;
    const wsKey = demoSession
      ? `chatme_workspaces_demo_v1_${userProfile.uid}`
      : `chatme_workspaces_real_v2_${userProfile.uid}`;

    const rawPlatform = getMobilePlatformName();
    const devicePlatform: DeviceSession['platform'] =
      rawPlatform === 'android' ? 'ANDROID' : rawPlatform === 'ios' ? 'IOS' : 'WEB';

    let initialEnt = demoSession
      ? buildInitialEnterpriseState(
          userProfile.uid,
          userProfile.displayName,
          userProfile.email,
        )
      : buildEmptyEnterpriseState(
          userProfile.uid,
          userProfile.displayName,
          userProfile.email,
          deviceId,
          devicePlatform,
        );

    try {
      const raw = localStorage.getItem(entKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<EnterpriseState>;
        if (parsed && Array.isArray(parsed.channels)) {
          initialEnt = {
            ...initialEnt,
            ...parsed,
            workspace: parsed.workspace ?? initialEnt.workspace,
            membersByWorkspace: parsed.membersByWorkspace ?? initialEnt.membersByWorkspace ?? {},
          };
        }
      }
    } catch {
      // ignore
    }

    let initialWorkspaces: Workspace[] = [];
    try {
      const rawWs = localStorage.getItem(wsKey);
      if (rawWs) {
        const parsedWs = JSON.parse(rawWs) as Workspace[];
        if (Array.isArray(parsedWs)) {
          initialWorkspaces = parsedWs;
        }
      }
    } catch {
      // ignore
    }

    if (initialEnt.workspace) {
      const activeWs = initialEnt.workspace;
      const exists = initialWorkspaces.some((w) => w.id === activeWs.id);
      if (!exists) {
        initialWorkspaces = [activeWs, ...initialWorkspaces];
      }
      if (!initialEnt.membersByWorkspace?.[activeWs.id]) {
        initialEnt = {
          ...initialEnt,
          membersByWorkspace: {
            ...(initialEnt.membersByWorkspace || {}),
            [activeWs.id]: initialEnt.members,
          },
        };
      }
    }

    setEnterprise(initialEnt);
    setWorkspaces(initialWorkspaces);

    // For real verified Firebase users, hydrate devices and owned workspaces from Firestore
    if (!demoSession && fbUser && fbUser.emailVerified) {
      const hydrateFromFirestore = async () => {
        try {
          const devSnap = await getDocs(
            query(collection(db, 'users', fbUser.uid, 'devices'), limit(20)),
          );
          if (!devSnap.empty) {
            const firestoreDevices: DeviceSession[] = devSnap.docs.map((d) => {
              const data = d.data();
              const plat =
                data.platform === 'ANDROID' || data.platform === 'IOS' ? data.platform : 'WEB';
              const lastActive =
                typeof data.lastSeenAt?.toDate === 'function'
                  ? data.lastSeenAt.toDate().toISOString()
                  : new Date().toISOString();
              return {
                deviceId: String(data.deviceId || d.id),
                deviceName: String(data.label || (plat === 'ANDROID' ? 'ChatMe Android' : 'ChatMe Web')),
                platform: plat,
                locationLabel: d.id === deviceId ? 'Current session' : 'Registered device',
                lastActiveAt: lastActive,
                current: d.id === deviceId,
                revoked: false,
              };
            });
            setEnterprise((prev) => {
              const seen = new Set(firestoreDevices.map((d) => d.deviceId));
              const merged = [
                ...firestoreDevices,
                ...prev.devices.filter((d) => !seen.has(d.deviceId)),
              ];
              return { ...prev, devices: merged };
            });
          }
        } catch {
          // ignore non-critical device fetch error
        }

      };
      void hydrateFromFirestore();
    }

    try {
      const rawLock = localStorage.getItem(`chatme_applock_v1_${userProfile.uid}`);
      if (rawLock) {
        const parsedLock = JSON.parse(rawLock) as {
          saltHex: string;
          hashHex: string;
          biometricEnabled?: boolean;
        };
        if (parsedLock.saltHex && parsedLock.hashHex) {
          setAppLockConfig({
            saltHex: parsedLock.saltHex,
            hashHex: parsedLock.hashHex,
            biometricEnabled: Boolean(parsedLock.biometricEnabled ?? true),
          });
          setIsAppLocked(true);
        }
      }
    } catch {
      // ignore
    }

    const kpKey = `chatme_e2ee_kp_v1_${userProfile.uid}`;
    const initKeys = async () => {
      try {
        const rawKp = localStorage.getItem(kpKey);
        let kp: { publicKeyJwk: JsonWebKey; privateKeyJwk: JsonWebKey } | null = null;
        if (rawKp) {
          kp = JSON.parse(rawKp) as { publicKeyJwk: JsonWebKey; privateKeyJwk: JsonWebKey };
        }
        if (!kp?.publicKeyJwk || !kp?.privateKeyJwk) {
          kp = await generateIdentityKeyPair();
          localStorage.setItem(kpKey, JSON.stringify(kp));
        }
        setIdentityKeys(kp);
        const fp = await computeKeyFingerprint(kp.publicKeyJwk, kp.publicKeyJwk);
        setMyFingerprint(fp);
      } catch {
        // WebCrypto fallback ignored in unsupported context
      }
    };
    void initKeys();
  }, [userProfile, isDemoMode, fbUser, deviceId]);

  // Persist Enterprise state and workspaces list locally per user
  useEffect(() => {
    if (!userProfile) return;
    const demoSession = isDemoMode && !fbUser;
    const hydrationKey = `${userProfile.uid}:${demoSession ? 'demo' : 'real'}`;
    if (enterpriseHydratedUidRef.current !== hydrationKey) return;

    const entKey = demoSession
      ? `chatme_enterprise_demo_v1_${userProfile.uid}`
      : `chatme_enterprise_real_v2_${userProfile.uid}`;
    const wsKey = demoSession
      ? `chatme_workspaces_demo_v1_${userProfile.uid}`
      : `chatme_workspaces_real_v2_${userProfile.uid}`;
    try {
      localStorage.setItem(entKey, JSON.stringify(enterprise));
      localStorage.setItem(wsKey, JSON.stringify(workspaces));
    } catch {
      // ignore quota errors
    }
  }, [userProfile, enterprise, workspaces, isDemoMode, fbUser]);

  // Keep latest local workspaces list accessible inside snapshot callbacks for legacy backfill
  useEffect(() => {
    localWorkspacesRef.current = workspaces;
  }, [workspaces]);

  // Hydrate & persist Phase 1 Business Workflows per user/mode locally (additive)
  const businessStorageKey = userProfile
    ? `chatme_business_v1_${isDemoMode ? 'demo' : 'real'}_${userProfile.uid}`
    : null;

  useEffect(() => {
    if (!businessStorageKey) {
      setPromises([]);
      setProofSubmissionsByTaskId({});
      setDecisionReceipts([]);
      return;
    }
    try {
      const raw = localStorage.getItem(businessStorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        promises?: BusinessPromise[];
        proofSubmissionsByTaskId?: Record<string, ProofSubmission[]>;
        decisionReceipts?: DecisionReceipt[];
      };
      if (Array.isArray(parsed.promises)) setPromises(parsed.promises);
      if (parsed.proofSubmissionsByTaskId && typeof parsed.proofSubmissionsByTaskId === 'object') {
        setProofSubmissionsByTaskId(parsed.proofSubmissionsByTaskId);
      }
      if (Array.isArray(parsed.decisionReceipts)) setDecisionReceipts(parsed.decisionReceipts);
    } catch {
      // ignore corrupted local cache
    }
  }, [businessStorageKey]);

  useEffect(() => {
    if (!businessStorageKey) return;
    try {
      localStorage.setItem(
        businessStorageKey,
        JSON.stringify({ promises, proofSubmissionsByTaskId, decisionReceipts }),
      );
    } catch {
      // ignore quota errors
    }
  }, [businessStorageKey, promises, proofSubmissionsByTaskId, decisionReceipts]);

  // Live Firestore sync for proofSubmissions whenever the Proof-to-Close sheet is open
  const proofSheetWorkspaceId = useMemo(() => {
    if (!proofSheetTaskId) return '';
    return enterprise.tasks.find((t) => t.id === proofSheetTaskId)?.workspaceId || '';
  }, [proofSheetTaskId, enterprise.tasks]);

  useEffect(() => {
    if (
      !proofSheetTaskId ||
      isDemoMode ||
      !fbUser ||
      !fbUser.emailVerified ||
      !proofSheetWorkspaceId ||
      proofSheetWorkspaceId === 'personal'
    ) {
      setProofLoadState({ loading: false, error: null });
      return;
    }

    const toIsoSafe = (val: unknown, fallback = new Date().toISOString()) =>
      typeof (val as { toDate?: () => Date } | undefined)?.toDate === 'function'
        ? (val as { toDate: () => Date }).toDate().toISOString()
        : typeof val === 'string'
          ? val
          : fallback;

    const taskId = proofSheetTaskId;
    const subPath = `workspaces/${proofSheetWorkspaceId}/tasks/${taskId}/proofSubmissions`;
    setProofLoadState({ loading: true, error: null });

    const unsubscribe = onSnapshot(
      query(collection(db, 'workspaces', proofSheetWorkspaceId, 'tasks', taskId, 'proofSubmissions'), limit(50)),
      (snap) => {
        const remoteSubs: ProofSubmission[] = snap.docs.map((pDoc) => {
          const pd = pDoc.data();
          const kind =
            pd.kind === 'photo' || pd.kind === 'file' || pd.kind === 'receipt' || pd.kind === 'link'
              ? pd.kind
              : 'file';
          const reviewStatus =
            pd.reviewStatus === 'pending' ||
            pd.reviewStatus === 'accepted' ||
            pd.reviewStatus === 'rejected'
              ? pd.reviewStatus
              : 'pending';
          return {
            id: pDoc.id,
            taskId: String(pd.taskId || taskId),
            submittedByUid: String(pd.submittedByUid || ''),
            submittedByName: String(pd.submittedByName || 'Member'),
            kind,
            label: String(pd.label || 'Proof'),
            urlOrRef: String(pd.urlOrRef || ''),
            note: typeof pd.note === 'string' ? pd.note : undefined,
            reviewStatus,
            reviewedByUid: typeof pd.reviewedByUid === 'string' ? pd.reviewedByUid : undefined,
            reviewedByName: typeof pd.reviewedByName === 'string' ? pd.reviewedByName : undefined,
            reviewReason: typeof pd.reviewReason === 'string' ? pd.reviewReason : undefined,
            createdAt: toIsoSafe(pd.createdAt),
            reviewedAt: pd.reviewedAt ? toIsoSafe(pd.reviewedAt) : undefined,
          };
        });

        setProofSubmissionsByTaskId((prev) => {
          const byId = new Map<string, ProofSubmission>();
          for (const localSub of prev[taskId] || []) {
            byId.set(localSub.id, localSub);
          }
          for (const rSub of remoteSubs) {
            byId.set(rSub.id, rSub);
          }
          const merged = Array.from(byId.values()).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          );
          return { ...prev, [taskId]: merged };
        });
        setProofLoadState({ loading: false, error: null });
      },
      (err) => {
        console.error(`[ProofToClose] Failed listening to ${subPath}:`, err);
        setProofLoadState({
          loading: false,
          error: 'Could not load proof submissions from the server. Check your connection or workspace permissions.',
        });
      },
    );

    return () => unsubscribe();
  }, [proofSheetTaskId, proofSheetWorkspaceId, isDemoMode, fbUser]);

  const fetchDocumentVersionsFromFirestore = useCallback(
    async (sharedDoc: SharedDocument): Promise<DocumentVersion[]> => {
      if (
        isDemoMode ||
        !fbUser ||
        !fbUser.emailVerified ||
        !sharedDoc.workspaceId ||
        sharedDoc.workspaceId === 'personal'
      ) {
        return sharedDoc.versions;
      }
      setDocVersionsLoadingById((prev) => ({ ...prev, [sharedDoc.id]: true }));
      try {
        const snap = await getDocs(
          query(
            collection(db, 'workspaces', sharedDoc.workspaceId, 'documents', sharedDoc.id, 'versions'),
            limit(50),
          ),
        );
        const remoteVersions: DocumentVersion[] = snap.docs
          .map((vDoc) => {
            const vd = vDoc.data();
            const verNum = typeof vd.version === 'number' ? vd.version : 1;
            const cacheKey = `${sharedDoc.id}:${vDoc.id}`;
            const cachedDataUrl =
              docDataCacheRef.current.get(cacheKey) ||
              docDataCacheRef.current.get(`${sharedDoc.id}:v${verNum}`);
            return {
              id: vDoc.id,
              version: verNum,
              fileName: typeof vd.fileName === 'string' && vd.fileName ? vd.fileName : sharedDoc.fileName,
              mimeType:
                typeof vd.mimeType === 'string' && vd.mimeType
                  ? vd.mimeType
                  : sharedDoc.mimeType,
              chunkCount: typeof vd.chunkCount === 'number' ? vd.chunkCount : 0,
              uploadedByUid: String(vd.uploadedByUid || ''),
              uploadedByName: String(vd.uploadedByName || 'Member'),
              notes: String(vd.notes || ''),
              sizeBytes: typeof vd.sizeBytes === 'number' ? vd.sizeBytes : 0,
              dataUrl: cachedDataUrl,
              createdAt: tsToIso(vd.createdAt),
            };
          })
          .sort((a, b) => b.version - a.version);

        setEnterprise((prev) => ({
          ...prev,
          documents: prev.documents.map((d) => {
            if (d.id !== sharedDoc.id) return d;
            const localByVersion = new Map(d.versions.map((v) => [v.version, v]));
            const merged = remoteVersions.map((rv) => {
              const localV = localByVersion.get(rv.version);
              return localV?.dataUrl && !rv.dataUrl ? { ...rv, dataUrl: localV.dataUrl } : rv;
            });
            return {
              ...d,
              versions: merged.length > 0 ? merged : d.versions,
            };
          }),
        }));
        return remoteVersions.length > 0 ? remoteVersions : sharedDoc.versions;
      } catch (err) {
        console.error('[DocsLibrary] Failed loading document versions:', err);
        setComplianceBanner('Could not load version history from the workspace. Please try again.');
        return sharedDoc.versions;
      } finally {
        setDocVersionsLoadingById((prev) => ({ ...prev, [sharedDoc.id]: false }));
      }
    },
    [fbUser, isDemoMode],
  );

  const resolveVersionDataUrl = useCallback(
    async (
      sharedDoc: SharedDocument,
      requestedVersion?: DocumentVersion | null,
    ): Promise<{ version: DocumentVersion | null; dataUrl: string | null; error?: string }> => {
      let versions = sharedDoc.versions;
      if (
        (!requestedVersion || (!requestedVersion.id && !requestedVersion.dataUrl)) &&
        !isDemoMode &&
        fbUser &&
        fbUser.emailVerified &&
        sharedDoc.workspaceId &&
        sharedDoc.workspaceId !== 'personal'
      ) {
        versions = await fetchDocumentVersionsFromFirestore(sharedDoc);
      }

      const pickTarget = (): DocumentVersion | null => {
        if (requestedVersion) {
          const matched = versions.find(
            (v) =>
              (requestedVersion.id && v.id === requestedVersion.id) ||
              v.version === requestedVersion.version,
          );
          if (matched) return matched;
          return requestedVersion;
        }
        return versions[0] || null;
      };

      const target = pickTarget();
      if (!target) return { version: null, dataUrl: null };

      const directHit =
        target.dataUrl ||
        (target.id ? docDataCacheRef.current.get(`${sharedDoc.id}:${target.id}`) : undefined) ||
        docDataCacheRef.current.get(`${sharedDoc.id}:v${target.version}`);
      if (directHit) {
        return { version: target, dataUrl: directHit };
      }

      // If this version is a metadata-only bump (chunkCount === 0), fall back to the newest older version with file bytes.
      const fetchCandidate =
        (target.chunkCount ?? 0) === 0
          ? versions.find((v) => v.version <= target.version && ((v.chunkCount ?? 0) > 0 || Boolean(v.dataUrl))) ||
            target
          : target;

      const fallbackHit =
        fetchCandidate.dataUrl ||
        (fetchCandidate.id
          ? docDataCacheRef.current.get(`${sharedDoc.id}:${fetchCandidate.id}`)
          : undefined) ||
        docDataCacheRef.current.get(`${sharedDoc.id}:v${fetchCandidate.version}`);
      if (fallbackHit) {
        return { version: fetchCandidate, dataUrl: fallbackHit };
      }

      if (
        isDemoMode ||
        !fbUser ||
        !fbUser.emailVerified ||
        !sharedDoc.workspaceId ||
        sharedDoc.workspaceId === 'personal' ||
        !fetchCandidate.id ||
        (fetchCandidate.chunkCount ?? 0) === 0
      ) {
        return { version: target, dataUrl: null };
      }

      try {
        const chunkSnap = await getDocs(
          query(
            collection(
              db,
              'workspaces',
              sharedDoc.workspaceId,
              'documents',
              sharedDoc.id,
              'versions',
              fetchCandidate.id,
              'chunks',
            ),
            limit(MAX_SHARED_DOC_CHUNKS),
          ),
        );
        const chunks = chunkSnap.docs.map((cDoc) => {
          const cd = cDoc.data();
          return {
            index: typeof cd.index === 'number' ? cd.index : 0,
            chunkData: String(cd.chunkData || ''),
          };
        });
        if (chunks.length === 0) {
          return { version: fetchCandidate, dataUrl: null };
        }
        const assembled = reassemblePayloadChunks(chunks);
        docDataCacheRef.current.set(`${sharedDoc.id}:${fetchCandidate.id}`, assembled);
        docDataCacheRef.current.set(`${sharedDoc.id}:v${fetchCandidate.version}`, assembled);
        return { version: fetchCandidate, dataUrl: assembled };
      } catch (err) {
        console.error('[DocsLibrary] Failed loading document chunks:', err);
        return {
          version: fetchCandidate,
          dataUrl: null,
          error: 'Could not download file contents from the workspace. Check your connection or permissions.',
        };
      }
    },
    [fbUser, fetchDocumentVersionsFromFirestore, isDemoMode],
  );

  const handlePreviewSharedDocument = useCallback(
    async (sharedDoc: SharedDocument, version?: DocumentVersion) => {
      setDocPreviewState({
        doc: sharedDoc,
        version: version || sharedDoc.versions[0] || null,
        dataUrl: null,
        loading: true,
        error: null,
      });
      const result = await resolveVersionDataUrl(sharedDoc, version);
      setDocPreviewState((prev) =>
        prev && prev.doc.id === sharedDoc.id
          ? {
              doc: sharedDoc,
              version: result.version,
              dataUrl: result.dataUrl,
              loading: false,
              error: result.error || null,
            }
          : prev,
      );
    },
    [resolveVersionDataUrl],
  );

  const handleDownloadSharedDocument = useCallback(
    async (sharedDoc: SharedDocument, version?: DocumentVersion) => {
      setDocUploadStatus({ docId: sharedDoc.id, message: 'Preparing download…' });
      const result = await resolveVersionDataUrl(sharedDoc, version);
      if (result.error) {
        setDocUploadStatus({ docId: sharedDoc.id, message: '', error: result.error });
        return;
      }
      if (!result.dataUrl) {
        setDocUploadStatus({
          docId: sharedDoc.id,
          message: '',
          error: 'No file is attached to this version (metadata-only entry).',
        });
        return;
      }
      const dlFileName = result.version?.fileName || sharedDoc.fileName || sharedDoc.title;
      const dlMime = inferMimeTypeFromFileName(
        dlFileName,
        result.version?.mimeType || sharedDoc.mimeType,
      );
      const ok = triggerDataUrlDownload(result.dataUrl, dlFileName, dlMime);
      setDocUploadStatus(
        ok
          ? null
          : {
              docId: sharedDoc.id,
              message: '',
              error: 'Could not prepare this file for download.',
            },
      );
    },
    [resolveVersionDataUrl],
  );

  // Hydrate & persist Phase 2 Business Workflows per user/mode locally (additive)
  const phase2StorageKey = userProfile
    ? `chatme_phase2_v1_${isDemoMode ? 'demo' : 'real'}_${userProfile.uid}`
    : null;

  useEffect(() => {
    if (!phase2StorageKey) {
      setExpenses([]);
      setUrgencyCounters({});
      setUrgencyQuotaDefault(DEFAULT_WEEKLY_URGENT_QUOTA);
      setRoleExpenseLimits(DEFAULT_ROLE_EXPENSE_LIMITS);
      return;
    }
    try {
      const raw = localStorage.getItem(phase2StorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        expenses?: ExpenseRequest[];
        urgencyCounters?: Record<string, UrgencyCounter>;
        urgencyQuotaDefault?: number;
        roleExpenseLimits?: RoleExpenseLimits;
      };
      if (Array.isArray(parsed.expenses)) setExpenses(parsed.expenses);
      if (parsed.urgencyCounters && typeof parsed.urgencyCounters === 'object') {
        setUrgencyCounters(parsed.urgencyCounters);
      }
      if (typeof parsed.urgencyQuotaDefault === 'number' && parsed.urgencyQuotaDefault >= 1) {
        setUrgencyQuotaDefault(Math.min(25, Math.round(parsed.urgencyQuotaDefault)));
      }
      if (parsed.roleExpenseLimits && typeof parsed.roleExpenseLimits === 'object') {
        setRoleExpenseLimits(normalizeRoleExpenseLimits(parsed.roleExpenseLimits));
      }
    } catch {
      // ignore corrupted local cache
    }
  }, [phase2StorageKey]);

  useEffect(() => {
    if (!phase2StorageKey) return;
    try {
      localStorage.setItem(
        phase2StorageKey,
        JSON.stringify({ expenses, urgencyCounters, urgencyQuotaDefault, roleExpenseLimits }),
      );
    } catch {
      // ignore quota errors
    }
  }, [phase2StorageKey, expenses, urgencyCounters, urgencyQuotaDefault, roleExpenseLimits]);

  // Hydrate & persist Phase 3 Business Workflows & Bad Network Queue locally (additive)
  const phase3StorageKey = userProfile
    ? `chatme_phase3_v1_${isDemoMode ? 'demo' : 'real'}_${userProfile.uid}`
    : null;

  useEffect(() => {
    if (!phase3StorageKey) {
      setHandovers([]);
      setClientPortals([]);
      setOfflineQueue([]);
      return;
    }
    try {
      const raw = localStorage.getItem(phase3StorageKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        handovers?: HandoverPlan[];
        clientPortals?: ClientPortal[];
        offlineQueue?: OfflineQueueItem[];
      };
      if (Array.isArray(parsed.handovers)) setHandovers(parsed.handovers);
      if (Array.isArray(parsed.clientPortals)) setClientPortals(parsed.clientPortals);
      if (Array.isArray(parsed.offlineQueue)) setOfflineQueue(parsed.offlineQueue);
    } catch {
      // ignore corrupted local cache
    }
  }, [phase3StorageKey]);

  useEffect(() => {
    if (!phase3StorageKey) return;
    try {
      localStorage.setItem(
        phase3StorageKey,
        JSON.stringify({ handovers, clientPortals, offlineQueue }),
      );
    } catch {
      // ignore quota errors
    }
  }, [phase3StorageKey, handovers, clientPortals, offlineQueue]);

  // Hydrate & persist Phase 4 Operations & Engineering workflows locally (additive)
  const phase4StorageKey = userProfile
    ? `chatme_phase4_v1_${isDemoMode ? 'demo' : 'real'}_${userProfile.uid}`
    : null;

  useEffect(() => {
    const starterRoutines: RoutineTemplate[] = [
      {
        id: 'rt_open_shop',
        workspaceId: enterprise.workspace?.id || 'personal',
        title: 'Open Shop Checklist',
        category: 'open_shop',
        cadence: 'daily',
        steps: [
          { id: 'os_1', label: 'Unlock front entrance & confirm security lights', proofRequired: false },
          { id: 'os_2', label: 'Verify POS terminal connectivity & float cash count', proofRequired: true },
          { id: 'os_3', label: 'Check stock shelf readiness', proofRequired: false },
        ],
      },
      {
        id: 'rt_close_site',
        workspaceId: enterprise.workspace?.id || 'personal',
        title: 'Close Site Checklist',
        category: 'close_site',
        cadence: 'daily',
        steps: [
          { id: 'cs_1', label: 'Reconcile daily cash & transfer receipts', proofRequired: true },
          { id: 'cs_2', label: 'Power down non-essential equipment', proofRequired: false },
          { id: 'cs_3', label: 'Upload perimeter lock photo before leaving', proofRequired: true },
        ],
      },
      {
        id: 'rt_month_end',
        workspaceId: enterprise.workspace?.id || 'personal',
        title: 'Month-End Close',
        category: 'month_end',
        cadence: 'monthly',
        steps: [
          { id: 'me_1', label: 'Review approved expenses & attach missing receipts', proofRequired: true },
          { id: 'me_2', label: 'Send pending client milestone invoices', proofRequired: false },
          { id: 'me_3', label: 'Export monthly audit summary', proofRequired: true },
        ],
      },
    ];

    if (!phase4StorageKey) {
      setSilentFirstRounds([]);
      setRoutines([]);
      setDeskRequests([]);
      setShipLinksByTaskId({});
      setReviewedDocsAt({});
      setScopeChanges([]);
      setInvoices([]);
      setBugReports([]);
      setReleaseRooms([]);
      setIncidentRooms([]);
      return;
    }
    try {
      const raw = localStorage.getItem(phase4StorageKey);
      if (!raw) {
        setRoutines(starterRoutines);
        return;
      }
      const parsed = JSON.parse(raw) as {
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
      };
      if (Array.isArray(parsed.silentFirstRounds)) setSilentFirstRounds(parsed.silentFirstRounds);
      if (Array.isArray(parsed.routines) && parsed.routines.length > 0) {
        setRoutines(parsed.routines);
      } else {
        setRoutines(starterRoutines);
      }
      if (Array.isArray(parsed.deskRequests)) setDeskRequests(parsed.deskRequests);
      if (parsed.shipLinksByTaskId) setShipLinksByTaskId(parsed.shipLinksByTaskId);
      if (parsed.reviewedDocsAt) setReviewedDocsAt(parsed.reviewedDocsAt);
      if (Array.isArray(parsed.scopeChanges)) setScopeChanges(parsed.scopeChanges);
      if (Array.isArray(parsed.invoices)) setInvoices(parsed.invoices);
      if (Array.isArray(parsed.bugReports)) setBugReports(parsed.bugReports);
      if (Array.isArray(parsed.releaseRooms)) setReleaseRooms(parsed.releaseRooms);
      if (Array.isArray(parsed.incidentRooms)) setIncidentRooms(parsed.incidentRooms);
    } catch {
      setRoutines(starterRoutines);
    }
  }, [phase4StorageKey]);

  useEffect(() => {
    if (!phase4StorageKey) return;
    try {
      localStorage.setItem(
        phase4StorageKey,
        JSON.stringify({
          silentFirstRounds,
          routines,
          deskRequests,
          shipLinksByTaskId,
          reviewedDocsAt,
          scopeChanges,
          invoices,
          bugReports,
          releaseRooms,
          incidentRooms,
        }),
      );
    } catch {
      // ignore quota errors
    }
  }, [
    phase4StorageKey,
    silentFirstRounds,
    routines,
    deskRequests,
    shipLinksByTaskId,
    reviewedDocsAt,
    scopeChanges,
    invoices,
    bugReports,
    releaseRooms,
    incidentRooms,
  ]);

  // Real-time Firestore listener for ALL workspaces user owns OR is a member of
  useEffect(() => {
    if (isDemoMode || !fbUser || !fbUser.emailVerified || !userProfile) return;

    const ownerMap = new Map<string, Workspace>();
    const memberMap = new Map<string, Workspace>();

    const mapWorkspaceDoc = (wsDoc: { id: string; data: () => Record<string, unknown> }): Workspace => {
      const d = wsDoc.data();
      const localMatch = localWorkspacesRef.current.find((w) => w.id === wsDoc.id);
      const remoteDepts = Array.isArray(d.departments) ? (d.departments as WorkspaceDepartment[]) : undefined;
      const remoteTeams = Array.isArray(d.teams) ? (d.teams as WorkspaceTeam[]) : undefined;
      const remoteMemberIds = Array.isArray(d.memberIds)
        ? (d.memberIds as unknown[]).filter((x): x is string => typeof x === 'string')
        : undefined;
      return {
        id: wsDoc.id,
        name: String(d.name || 'Workspace'),
        description: String(d.description || ''),
        ownerUid: String(d.ownerUid || fbUser.uid),
        memberIds: remoteMemberIds,
        departments: remoteDepts !== undefined ? remoteDepts : localMatch?.departments || [],
        teams: remoteTeams !== undefined ? remoteTeams : localMatch?.teams || [],
        retentionDays: typeof d.retentionDays === 'number' ? d.retentionDays : 365,
        legalHold: Boolean(d.legalHold),
        createdAt:
          typeof (d.createdAt as { toDate?: () => Date } | undefined)?.toDate === 'function'
            ? (d.createdAt as { toDate: () => Date }).toDate().toISOString()
            : new Date().toISOString(),
      };
    };

    const flushMergedWorkspaces = () => {
      const mergedMap = new Map<string, Workspace>();
      for (const [id, ws] of memberMap.entries()) mergedMap.set(id, ws);
      for (const [id, ws] of ownerMap.entries()) mergedMap.set(id, ws);
      for (const [id, ws] of pendingWorkspacesRef.current.entries()) {
        if (!mergedMap.has(id)) {
          mergedMap.set(id, ws);
        }
      }
      for (const [id, patchedWs] of pendingWorkspacePatchesRef.current.entries()) {
        if (mergedMap.has(id)) {
          mergedMap.set(id, patchedWs);
        }
      }
      const mergedList = Array.from(mergedMap.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      );
      setWorkspaces(mergedList);
      setEnterprise((prev) => {
        if (mergedList.length === 0) return prev;
        const currentMatch = prev.workspace
          ? mergedMap.get(prev.workspace.id)
          : undefined;
        const nextActive = currentMatch || mergedList[0] || prev.workspace;
        return {
          ...prev,
          workspace: nextActive,
        };
      });
    };

    const ownerQuery = query(
      collection(db, 'workspaces'),
      where('ownerUid', '==', fbUser.uid),
      limit(20),
    );
    const memberQuery = query(
      collection(db, 'workspaces'),
      where('memberIds', 'array-contains', fbUser.uid),
      limit(20),
    );

    const unsubOwner = onSnapshot(
      ownerQuery,
      (snap) => {
        ownerMap.clear();
        for (const wsDoc of snap.docs) {
          const data = wsDoc.data() as Record<string, unknown>;
          const mapped = mapWorkspaceDoc({ id: wsDoc.id, data: () => data });
          ownerMap.set(wsDoc.id, mapped);

          // Automatically backfill memberIds (and local departments/teams) for legacy owned workspaces
          if (!Array.isArray(data.memberIds) && !wsBackfilledRef.current.has(wsDoc.id)) {
            wsBackfilledRef.current.add(wsDoc.id);
            void (async () => {
              try {
                const memSnap = await getDocs(
                  query(collection(db, 'workspaces', wsDoc.id, 'members'), limit(100)),
                );
                const ids = Array.from(
                  new Set([fbUser.uid, ...memSnap.docs.map((m) => m.id)]),
                ).slice(0, 200);
                const localMatch = localWorkspacesRef.current.find((w) => w.id === wsDoc.id);
                const patch: Record<string, unknown> = {
                  memberIds: ids,
                  updatedAt: serverTimestamp(),
                };
                if (!Array.isArray(data.departments) && localMatch?.departments?.length) {
                  patch.departments = localMatch.departments.slice(0, 50);
                }
                if (!Array.isArray(data.teams) && localMatch?.teams?.length) {
                  patch.teams = localMatch.teams.slice(0, 100);
                }
                await updateDoc(doc(db, 'workspaces', wsDoc.id), patch);
              } catch {
                // Retry allowed on next session once updated rules are deployed
              }
            })();
          }
        }
        flushMergedWorkspaces();
      },
      () => undefined,
    );

    const unsubMember = onSnapshot(
      memberQuery,
      (snap) => {
        memberMap.clear();
        for (const wsDoc of snap.docs) {
          const data = wsDoc.data() as Record<string, unknown>;
          memberMap.set(wsDoc.id, mapWorkspaceDoc({ id: wsDoc.id, data: () => data }));
        }
        flushMergedWorkspaces();
      },
      () => undefined,
    );

    return () => {
      unsubOwner();
      unsubMember();
    };
  }, [isDemoMode, fbUser, userProfile]);

  // Real-time Firestore listeners for the active workspace's members, channels, messages & work items
  const liveWorkspaceId =
    !isDemoMode && fbUser && fbUser.emailVerified ? enterprise.workspace?.id || null : null;

  useEffect(() => {
    if (!liveWorkspaceId || !fbUser || !userProfile) return;

    const toIso = (val: unknown, fallback = new Date().toISOString()) =>
      typeof (val as { toDate?: () => Date } | undefined)?.toDate === 'function'
        ? (val as { toDate: () => Date }).toDate().toISOString()
        : typeof val === 'string'
          ? val
          : fallback;

    const unsubMembers = onSnapshot(
      query(collection(db, 'workspaces', liveWorkspaceId, 'members'), limit(100)),
      (snap) => {
        const remoteMembers: WorkspaceMember[] = snap.docs.map((mDoc) => {
          const md = mDoc.data();
          return {
            uid: String(md.uid || mDoc.id),
            displayName: String(md.displayName || 'Member'),
            email: String(md.email || ''),
            role: (md.role as WorkspaceRole) || 'member',
            departmentId: typeof md.departmentId === 'string' ? md.departmentId : undefined,
            teamId: typeof md.teamId === 'string' ? md.teamId : undefined,
            joinedAt: toIso(md.joinedAt),
            expiresAt: md.expiresAt ? toIso(md.expiresAt) : undefined,
            status: (md.status as WorkspaceMember['status']) || 'active',
          };
        });
        setEnterprise((prev) => {
          const prevLocalMap = new Map(
            (prev.membersByWorkspace?.[liveWorkspaceId] || []).map((m) => [m.uid, m]),
          );
          const merged = remoteMembers.map((rm) => {
            const localM = prevLocalMap.get(rm.uid);
            return localM?.phone ? { ...rm, phone: localM.phone } : rm;
          });
          return {
            ...prev,
            members: prev.workspace?.id === liveWorkspaceId ? merged : prev.members,
            membersByWorkspace: {
              ...(prev.membersByWorkspace || {}),
              [liveWorkspaceId]: merged,
            },
          };
        });
      },
      () => undefined,
    );

    const unsubChannels = onSnapshot(
      query(collection(db, 'workspaces', liveWorkspaceId, 'channels'), limit(50)),
      (snap) => {
        const remoteChannels: WorkspaceChannel[] = snap.docs.map((cDoc) => {
          const cd = cDoc.data();
          return {
            id: cDoc.id,
            workspaceId: liveWorkspaceId,
            name: String(cd.name || 'general'),
            topic: String(cd.topic || ''),
            kind: (cd.kind as ChannelKind) || 'standard',
            departmentId: typeof cd.departmentId === 'string' ? cd.departmentId : undefined,
            teamId: typeof cd.teamId === 'string' ? cd.teamId : undefined,
            disappearingTtlSec:
              typeof cd.disappearingTtlSec === 'number' ? cd.disappearingTtlSec : 0,
            aiSummaryOptIn: Boolean(cd.aiSummaryOptIn),
            createdBy: String(cd.createdBy || fbUser.uid),
            createdAt: toIso(cd.createdAt),
          };
        });
        setEnterprise((prev) => {
          if (
            remoteChannels.length === 0 &&
            pendingWorkspacesRef.current.has(liveWorkspaceId)
          ) {
            return prev;
          }
          return {
            ...prev,
            channels: [
              ...remoteChannels,
              ...prev.channels.filter((c) => c.workspaceId !== liveWorkspaceId),
            ],
          };
        });
      },
      () => undefined,
    );

    teamAlertsInitDoneRef.current = null;
    channelEventsInitDoneRef.current = null;
    seenLiveAlertIdsRef.current.clear();

    const triggerRemoteTeamAlertToast = (alert: TeamActivityAlert) => {
      if (soundEnabledRef.current) {
        playMessageSound();
      }
      setLiveToastAlert(alert);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      toastTimerRef.current = setTimeout(() => {
        setLiveToastAlert((cur) => (cur?.id === alert.id ? null : cur));
      }, 6500);
      const isHidden =
        typeof document !== 'undefined' &&
        (document.visibilityState !== 'visible' || !document.hasFocus());
      if (isHidden) {
        void showOutsideNotification({
          title: `${alert.teamName}: ${alert.title}`,
          body: alert.body,
          tag: `chatme-team-alert-${alert.id}`,
          vibrate: [140, 70, 140],
          data: { teamId: alert.teamId },
        });
      }
    };

    const unsubChannelMsgs = onSnapshot(
      query(
        collection(db, 'workspaces', liveWorkspaceId, 'channelMessages'),
        orderBy('createdAt', 'desc'),
        limit(250),
      ),
      (snap) => {
        const grouped: Record<string, ChannelMessage[]> = {};
        const liveEvents: Array<{ payload: TeamLiveEventPayload; createdAt: string }> = [];
        for (const msgDoc of snap.docs) {
          const md = msgDoc.data();
          const chId = String(md.channelId || '');
          if (!chId) continue;
          const bodyStr = String(md.body || '');
          const createdAtIso = toIso(md.createdAt);
          if (isTeamLiveEventMessage(bodyStr)) {
            const parsedEv = parseTeamLiveEvent(bodyStr);
            if (parsedEv) {
              if (parsedEv.kind === 'meeting_signal') {
                const sigAge = Date.now() - Date.parse(parsedEv.createdAt || createdAtIso);
                if (!Number.isFinite(sigAge) || sigAge <= 180_000) {
                  liveEvents.push({ payload: parsedEv, createdAt: createdAtIso });
                }
              } else {
                liveEvents.push({ payload: parsedEv, createdAt: createdAtIso });
              }
            }
            continue;
          }
          const msgObj: ChannelMessage = {
            id: msgDoc.id,
            channelId: chId,
            workspaceId: liveWorkspaceId,
            senderUid: String(md.senderUid || ''),
            senderName: String(md.senderName || 'Member'),
            senderRole: md.senderRole as WorkspaceRole | undefined,
            body: bodyStr,
            parentMessageId:
              typeof md.parentMessageId === 'string' ? md.parentMessageId : undefined,
            seenByUids: Array.isArray(md.seenByUids) ? (md.seenByUids as string[]) : [],
            isBot: Boolean(md.isBot),
            botButtons: Array.isArray(md.botButtons)
              ? (md.botButtons as BotInteractiveButton[])
              : undefined,
            expiresAt: md.expiresAt ? toIso(md.expiresAt) : undefined,
            deletedAt: md.deletedAt ? toIso(md.deletedAt) : undefined,
            createdAt: createdAtIso,
          };
          if (!grouped[chId]) grouped[chId] = [];
          grouped[chId].push(msgObj);
        }
        for (const list of Object.values(grouped)) {
          list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        }
        setEnterprise((prev) => {
          const nextMap = { ...prev.channelMessages };
          for (const [chId, list] of Object.entries(grouped)) {
            nextMap[chId] = list;
          }
          return { ...prev, channelMessages: nextMap };
        });

        if (liveEvents.length > 0) {
          const folded = foldTeamLiveEvents(liveEvents);
          if (folded.calls.length > 0) {
            setLiveTeamCalls((prev) => {
              let next = prev;
              for (const callItem of folded.calls) {
                const existing = next.find((c) => c.id === callItem.id);
                if (!existing || callItem.updatedAt >= existing.updatedAt) {
                  next = upsertById(next, callItem, 30);
                }
              }
              return [...next].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
            });
            const curCallId = activeLiveCallIdRef.current;
            if (curCallId) {
              const match = folded.calls.find((c) => c.id === curCallId);
              if (match && match.status === 'ENDED') {
                setActiveGroupCall(null);
                setActiveLiveCallId(null);
                setGroupCallFlags({ screenShare: false, coScreen: false });
              } else if (match && match.status === 'ACTIVE') {
                setActiveGroupCall((prev) =>
                  prev && prev.id === match.id
                    ? {
                        ...prev,
                        participantUids: match.activeParticipantUids,
                      }
                    : prev,
                );
              }
            }
          }
          if (
            folded.standups.length > 0 ||
            folded.polls.length > 0 ||
            folded.decisions.length > 0
          ) {
            setTeamHubStore((prev) => {
              let standups = prev.standups;
              for (const s of folded.standups) standups = upsertById(standups, s, 60);
              let polls = prev.polls;
              for (const p of folded.polls) polls = upsertById(polls, p, 40);
              let decisions = prev.decisions;
              for (const d of folded.decisions) decisions = upsertById(decisions, d, 50);
              return { standups, polls, decisions };
            });
          }
          if (folded.meetings.length > 0) {
            setEnterprise((prev) => {
              let meetings = prev.meetings;
              for (const rawM of folded.meetings) {
                const m: MeetingItem = { ...rawM, workspaceId: liveWorkspaceId };
                const existing = meetings.find((x) => x.id === m.id);
                if (!existing) {
                  meetings = [m, ...meetings];
                } else {
                  const mergedRsvps = { ...existing.rsvps, ...m.rsvps };
                  const resolvedTeamId = m.teamId || existing.teamId;
                  meetings = meetings.map((x) =>
                    x.id === m.id
                      ? {
                          ...x,
                          ...m,
                          ...(resolvedTeamId ? { teamId: resolvedTeamId } : {}),
                          rsvps: mergedRsvps,
                        }
                      : x,
                  );
                }
              }
              return {
                ...prev,
                meetings: [...meetings].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
              };
            });
          }
          if (folded.tasks.length > 0) {
            setEnterprise((prev) => {
              let tasks = prev.tasks;
              for (const t of folded.tasks) {
                const existing = tasks.find((x) => x.id === t.id);
                if (!existing) {
                  tasks = [t, ...tasks];
                } else if (t.updatedAt >= existing.updatedAt) {
                  tasks = tasks.map((x) => (x.id === t.id ? { ...x, ...t } : x));
                }
              }
              return {
                ...prev,
                tasks: [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
              };
            });
          }
          if (Object.keys(folded.roomStates).length > 0) {
            setMeetingRoomStates((prev) => {
              const next = { ...prev };
              for (const [cId, rState] of Object.entries(folded.roomStates)) {
                next[cId] = rState;
              }
              return next;
            });
          }
          if (folded.latestPlanUpdate) {
            const p = folded.latestPlanUpdate;
            setSubscription((prev) => {
              if (prev.updatedAt && p.updatedAt < prev.updatedAt) return prev;
              const next: WorkspaceSubscription = {
                tier: p.tier,
                billingCycle: p.billingCycle,
                status: p.status,
                updatedAt: p.updatedAt,
                ...(p.provider ? { provider: p.provider } : {}),
              };
              try {
                localStorage.setItem(`chatme_saas_plan_${liveWorkspaceId}`, JSON.stringify(next));
              } catch {
                // Ignore storage quota errors
              }
              return next;
            });
          }
          const incomingSigs: MeetingSignalEnvelope[] = [];
          for (const evItem of liveEvents) {
            if (evItem.payload.kind === 'meeting_signal') {
              incomingSigs.push({
                id: evItem.payload.id,
                callId: evItem.payload.callId,
                fromUid: evItem.payload.fromUid,
                toUid: evItem.payload.toUid,
                signalType: evItem.payload.signalType,
                sdpId: evItem.payload.sdpId,
                partIndex: evItem.payload.partIndex,
                totalParts: evItem.payload.totalParts,
                data: evItem.payload.data,
                createdAt: evItem.payload.createdAt || evItem.createdAt,
              });
            }
          }
          if (incomingSigs.length > 0) {
            setMeetingSignals((prev) => {
              const seen = new Set(prev.map((s) => s.id));
              const merged = [...prev];
              for (const sig of incomingSigs) {
                if (!seen.has(sig.id)) {
                  seen.add(sig.id);
                  merged.push(sig);
                }
              }
              return merged.slice(-80);
            });
          }
          if (folded.alerts.length > 0) {
            const isInitial = channelEventsInitDoneRef.current !== liveWorkspaceId;
            if (isInitial) {
              for (const a of folded.alerts) seenLiveAlertIdsRef.current.add(a.id);
              channelEventsInitDoneRef.current = liveWorkspaceId;
            } else {
              for (const a of folded.alerts) {
                if (!seenLiveAlertIdsRef.current.has(a.id)) {
                  seenLiveAlertIdsRef.current.add(a.id);
                  if (a.actorUid !== fbUser.uid) {
                    triggerRemoteTeamAlertToast(a);
                  }
                }
              }
            }
            setTeamAlerts((prev) => {
              let next = prev;
              for (const a of folded.alerts) {
                const existing = next.find((x) => x.id === a.id);
                if (!existing) {
                  next = upsertById(next, a, 60);
                } else {
                  const mergedSeen = Array.from(new Set([...existing.seenByUids, ...a.seenByUids]));
                  if (mergedSeen.length !== existing.seenByUids.length) {
                    next = upsertById(next, { ...existing, seenByUids: mergedSeen }, 60);
                  }
                }
              }
              return [...next].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            });
          } else if (channelEventsInitDoneRef.current !== liveWorkspaceId) {
            channelEventsInitDoneRef.current = liveWorkspaceId;
          }
        } else if (channelEventsInitDoneRef.current !== liveWorkspaceId) {
          channelEventsInitDoneRef.current = liveWorkspaceId;
        }
      },
      (err) => {
        console.warn('[TeamLive] channelMessages listener error:', err);
      },
    );

    const unsubTasks = onSnapshot(
      query(collection(db, 'workspaces', liveWorkspaceId, 'tasks'), limit(100)),
      (snap) => {
        const remoteTasks: WorkspaceTask[] = snap.docs.map((tDoc) => {
          const td = tDoc.data();
          return {
            id: tDoc.id,
            workspaceId: liveWorkspaceId,
            channelId: typeof td.channelId === 'string' ? td.channelId : undefined,
            sourceMessageId:
              typeof td.sourceMessageId === 'string' ? td.sourceMessageId : undefined,
            title: String(td.title || ''),
            description: String(td.description || ''),
            assigneeUid: String(td.assigneeUid || fbUser.uid),
            assigneeName: String(td.assigneeName || userProfile.displayName),
            createdByUid: String(td.createdByUid || fbUser.uid),
            dueDate: String(td.dueDate || ''),
            priority: (td.priority as TaskPriority) || 'medium',
            status: (td.status as TaskStatus) || 'todo',
            requesterUid: typeof td.requesterUid === 'string' ? td.requesterUid : undefined,
            proofRequired: td.proofRequired === true ? true : undefined,
            proofStatus:
              td.proofStatus === 'none' ||
              td.proofStatus === 'submitted' ||
              td.proofStatus === 'accepted' ||
              td.proofStatus === 'rejected'
                ? td.proofStatus
                : undefined,
            acceptedProofId:
              typeof td.acceptedProofId === 'string' ? td.acceptedProofId : undefined,
            createdAt: toIso(td.createdAt),
            updatedAt: toIso(td.updatedAt),
          };
        });
        setEnterprise((prev) => {
          const otherTasks = prev.tasks.filter((t) => t.workspaceId !== liveWorkspaceId);
          const byId = new Map<string, WorkspaceTask>();
          for (const t of prev.tasks.filter((x) => x.workspaceId === liveWorkspaceId)) {
            byId.set(t.id, t);
          }
          for (const rt of remoteTasks) {
            const existing = byId.get(rt.id);
            if (!existing || rt.updatedAt >= existing.updatedAt) {
              byId.set(rt.id, rt);
            }
          }
          const wsTasks = Array.from(byId.values()).sort((a, b) =>
            b.updatedAt.localeCompare(a.updatedAt),
          );
          return {
            ...prev,
            tasks: [...wsTasks, ...otherTasks],
          };
        });
      },
      () => undefined,
    );

    const unsubApprovals = onSnapshot(
      query(collection(db, 'workspaces', liveWorkspaceId, 'approvals'), limit(100)),
      (snap) => {
        const remoteApprovals: ApprovalRequest[] = snap.docs.map((aDoc) => {
          const ad = aDoc.data();
          return {
            id: aDoc.id,
            workspaceId: liveWorkspaceId,
            channelId: typeof ad.channelId === 'string' ? ad.channelId : undefined,
            sourceMessageId:
              typeof ad.sourceMessageId === 'string' ? ad.sourceMessageId : undefined,
            subject: String(ad.subject || ''),
            details: String(ad.details || ''),
            fileName: typeof ad.fileName === 'string' ? ad.fileName : undefined,
            requesterUid: String(ad.requesterUid || fbUser.uid),
            requesterName: String(ad.requesterName || userProfile.displayName),
            approverUid: String(ad.approverUid || fbUser.uid),
            approverName: String(ad.approverName || userProfile.displayName),
            status: (ad.status as ApprovalRequest['status']) || 'pending',
            auditTrail: Array.isArray(ad.auditTrail) ? ad.auditTrail : [],
            createdAt: toIso(ad.createdAt),
            updatedAt: toIso(ad.updatedAt),
          };
        });
        setEnterprise((prev) => ({
          ...prev,
          approvals: [
            ...remoteApprovals,
            ...prev.approvals.filter((a) => a.workspaceId !== liveWorkspaceId),
          ],
        }));
      },
      () => undefined,
    );

    const unsubDocs = onSnapshot(
      query(collection(db, 'workspaces', liveWorkspaceId, 'documents'), limit(100)),
      (snap) => {
        const remoteDocs: SharedDocument[] = snap.docs.map((dDoc) => {
          const dd = dDoc.data();
          return {
            id: dDoc.id,
            workspaceId: liveWorkspaceId,
            channelId: String(dd.channelId || ''),
            title: String(dd.title || ''),
            fileName: String(dd.fileName || ''),
            mimeType: String(dd.mimeType || 'application/octet-stream'),
            currentVersion: typeof dd.currentVersion === 'number' ? dd.currentVersion : 1,
            versions: [],
            tags: Array.isArray(dd.tags) ? (dd.tags as string[]) : [],
            createdByUid:
              typeof dd.createdByUid === 'string' && dd.createdByUid ? dd.createdByUid : undefined,
            updatedAt: toIso(dd.updatedAt),
          };
        });
        setEnterprise((prev) => {
          const localDocMap = new Map(prev.documents.map((d) => [d.id, d]));
          const mergedDocs = remoteDocs.map((rd) => {
            const localD = localDocMap.get(rd.id);
            return localD?.versions?.length ? { ...rd, versions: localD.versions } : rd;
          });
          return {
            ...prev,
            documents: [
              ...mergedDocs,
              ...prev.documents.filter((d) => d.workspaceId !== liveWorkspaceId),
            ],
          };
        });
      },
      () => undefined,
    );

    const unsubMeetings = onSnapshot(
      query(collection(db, 'workspaces', liveWorkspaceId, 'meetings'), limit(100)),
      (snap) => {
        const remoteMeetings: MeetingItem[] = snap.docs.map((mDoc) => {
          const mtd = mDoc.data();
          return {
            id: mDoc.id,
            workspaceId: liveWorkspaceId,
            channelId: String(mtd.channelId || ''),
            title: String(mtd.title || ''),
            agenda: String(mtd.agenda || ''),
            startIso: String(mtd.startIso || new Date().toISOString()),
            endIso: String(mtd.endIso || new Date().toISOString()),
            organizerUid: String(mtd.organizerUid || fbUser.uid),
            organizerName: String(mtd.organizerName || userProfile.displayName),
            rsvps: (mtd.rsvps as Record<string, RsvpStatus>) || {},
            notes: String(mtd.notes || ''),
            actionItems: Array.isArray(mtd.actionItems) ? (mtd.actionItems as string[]) : [],
            postedSummaryToChannel: Boolean(mtd.postedSummaryToChannel),
            createdAt: toIso(mtd.createdAt),
          };
        });
        setEnterprise((prev) => {
          const merged = prev.meetings.filter((m) => m.workspaceId !== liveWorkspaceId);
          const byId = new Map<string, MeetingItem>();
          for (const m of prev.meetings.filter((x) => x.workspaceId === liveWorkspaceId)) {
            byId.set(m.id, m);
          }
          for (const rm of remoteMeetings) {
            const existing = byId.get(rm.id);
            byId.set(
              rm.id,
              existing
                ? {
                    ...existing,
                    ...rm,
                    ...(existing.teamId ? { teamId: existing.teamId } : {}),
                    rsvps: { ...existing.rsvps, ...rm.rsvps },
                  }
                : rm,
            );
          }
          const wsMeetings = Array.from(byId.values()).sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt),
          );
          return {
            ...prev,
            meetings: [...wsMeetings, ...merged],
          };
        });
      },
      (err) => {
        console.warn('[Meetings] listener error:', err);
      },
    );

    const unsubTeamCalls = onSnapshot(
      query(collection(db, 'workspaces', liveWorkspaceId, 'teamCalls'), limit(30)),
      (snap) => {
        const docs: LiveTeamCallDoc[] = snap.docs.map((cDoc) => {
          const d = cDoc.data();
          return {
            id: cDoc.id,
            workspaceId: liveWorkspaceId,
            teamId: String(d.teamId || ''),
            teamName: String(d.teamName || 'Team'),
            title: String(d.title || 'Team Call'),
            mode: (d.mode as TeamCallMode) || 'VIDEO',
            callType: d.callType === 'AUDIO' ? 'AUDIO' : 'VIDEO',
            initiatorUid: String(d.initiatorUid || ''),
            initiatorName: String(d.initiatorName || 'Member'),
            participantUids: Array.isArray(d.participantUids) ? (d.participantUids as string[]) : [],
            activeParticipantUids: Array.isArray(d.activeParticipantUids)
              ? (d.activeParticipantUids as string[])
              : [],
            status: d.status === 'ENDED' ? 'ENDED' : 'ACTIVE',
            coControlGranted: Boolean(d.coControlGranted),
            strokesJson: typeof d.strokesJson === 'string' ? d.strokesJson : undefined,
            pinsJson: typeof d.pinsJson === 'string' ? d.pinsJson : undefined,
            startedAt: toIso(d.startedAt),
            updatedAt: toIso(d.updatedAt),
            endedAt: d.endedAt ? toIso(d.endedAt) : undefined,
          };
        });
        docs.sort((a, b) => b.startedAt.localeCompare(a.startedAt));
        setLiveTeamCalls((prev) => {
          let next = prev;
          for (const d of docs) {
            const existing = next.find((x) => x.id === d.id);
            if (!existing || d.updatedAt >= existing.updatedAt) {
              next = upsertById(next, d, 30);
            }
          }
          return [...next].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
        });
        const curCallId = activeLiveCallIdRef.current;
        if (curCallId) {
          const match = docs.find((c) => c.id === curCallId);
          if (match && match.status === 'ENDED') {
            setActiveGroupCall(null);
            setActiveLiveCallId(null);
            setGroupCallFlags({ screenShare: false, coScreen: false });
          } else if (match && match.status === 'ACTIVE') {
            setActiveGroupCall((prev) =>
              prev && prev.id === match.id
                ? {
                    ...prev,
                    participantUids: match.activeParticipantUids,
                  }
                : prev,
            );
          }
        }
      },
      () => undefined,
    );

    const unsubStandups = onSnapshot(
      query(collection(db, 'workspaces', liveWorkspaceId, 'teamStandups'), limit(60)),
      (snap) => {
        const docs: TeamStandupEntry[] = snap.docs.map((sDoc) => {
          const d = sDoc.data();
          return {
            id: sDoc.id,
            workspaceId: liveWorkspaceId,
            teamId: String(d.teamId || ''),
            authorUid: String(d.authorUid || ''),
            authorName: String(d.authorName || 'Member'),
            yesterday: String(d.yesterday || ''),
            today: String(d.today || ''),
            blockers: String(d.blockers || ''),
            status: (d.status as StandupStatus) || 'on_track',
            createdAt: toIso(d.createdAt),
          };
        });
        docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setTeamHubStore((prev) => {
          let standups = prev.standups;
          for (const s of docs) standups = upsertById(standups, s, 60);
          return {
            ...prev,
            standups: [...standups].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
          };
        });
      },
      () => undefined,
    );
    const unsubPolls = onSnapshot(
      query(collection(db, 'workspaces', liveWorkspaceId, 'teamPolls'), limit(40)),
      (snap) => {
        const docs: TeamPoll[] = snap.docs.map((pDoc) => {
          const d = pDoc.data();
          return {
            id: pDoc.id,
            workspaceId: liveWorkspaceId,
            teamId: String(d.teamId || ''),
            question: String(d.question || ''),
            options: Array.isArray(d.options)
              ? (d.options as TeamPoll['options']).map((o) => ({
                  id: String(o.id || ''),
                  label: String(o.label || ''),
                  voterUids: Array.isArray(o.voterUids) ? (o.voterUids as string[]) : [],
                }))
              : [],
            createdByUid: String(d.createdByUid || ''),
            createdByName: String(d.createdByName || 'Member'),
            createdAt: toIso(d.createdAt),
          };
        });
        docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setTeamHubStore((prev) => {
          let polls = prev.polls;
          for (const p of docs) polls = upsertById(polls, p, 40);
          return {
            ...prev,
            polls: [...polls].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
          };
        });
      },
      () => undefined,
    );
    const unsubDecisions = onSnapshot(
      query(collection(db, 'workspaces', liveWorkspaceId, 'teamDecisions'), limit(50)),
      (snap) => {
        const docs: TeamDecision[] = snap.docs.map((dDoc) => {
          const d = dDoc.data();
          return {
            id: dDoc.id,
            workspaceId: liveWorkspaceId,
            teamId: String(d.teamId || ''),
            title: String(d.title || ''),
            rationale: String(d.rationale || ''),
            decidedByUid: String(d.decidedByUid || ''),
            decidedByName: String(d.decidedByName || 'Member'),
            createdAt: toIso(d.createdAt),
          };
        });
        docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setTeamHubStore((prev) => {
          let decisions = prev.decisions;
          for (const d of docs) decisions = upsertById(decisions, d, 50);
          return {
            ...prev,
            decisions: [...decisions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
          };
        });
      },
      () => undefined,
    );

    const unsubAlerts = onSnapshot(
      query(collection(db, 'workspaces', liveWorkspaceId, 'teamAlerts'), limit(60)),
      (snap) => {
        const docs: TeamActivityAlert[] = snap.docs.map((aDoc) => {
          const d = aDoc.data();
          return {
            id: aDoc.id,
            workspaceId: liveWorkspaceId,
            teamId: String(d.teamId || ''),
            teamName: String(d.teamName || 'Team'),
            kind: (d.kind as TeamAlertKind) || 'task',
            title: String(d.title || 'Team Update'),
            body: String(d.body || ''),
            actorUid: String(d.actorUid || ''),
            actorName: String(d.actorName || 'Member'),
            actionRefId: typeof d.actionRefId === 'string' ? d.actionRefId : undefined,
            seenByUids: Array.isArray(d.seenByUids) ? (d.seenByUids as string[]) : [],
            createdAt: toIso(d.createdAt),
          };
        });
        docs.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        const isInitial = teamAlertsInitDoneRef.current !== liveWorkspaceId;
        if (isInitial) {
          for (const a of docs) seenLiveAlertIdsRef.current.add(a.id);
          teamAlertsInitDoneRef.current = liveWorkspaceId;
        } else {
          for (const a of docs) {
            if (!seenLiveAlertIdsRef.current.has(a.id)) {
              seenLiveAlertIdsRef.current.add(a.id);
              if (a.actorUid !== fbUser.uid) {
                triggerRemoteTeamAlertToast(a);
              }
            }
          }
        }
        setTeamAlerts((prev) => {
          let next = prev;
          for (const a of docs) {
            const existing = next.find((x) => x.id === a.id);
            if (!existing) {
              next = upsertById(next, a, 60);
            } else {
              const mergedSeen = Array.from(new Set([...existing.seenByUids, ...a.seenByUids]));
              next = upsertById(next, { ...a, seenByUids: mergedSeen }, 60);
            }
          }
          return [...next].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        });
      },
      () => undefined,
    );

    return () => {
      unsubMembers();
      unsubChannels();
      unsubChannelMsgs();
      unsubTasks();
      unsubApprovals();
      unsubDocs();
      unsubMeetings();
      unsubTeamCalls();
      unsubStandups();
      unsubPolls();
      unsubDecisions();
      unsubAlerts();
    };
  }, [liveWorkspaceId, fbUser, userProfile]);

  // Detect ?invite= token on URL and load invite metadata from Firestore
  useEffect(() => {
    if (isDemoMode || !fbUser || !fbUser.emailVerified) return;
    const token = new URLSearchParams(window.location.search).get('invite')?.trim();
    if (!token || !/^[a-zA-Z0-9_-]{4,128}$/.test(token)) return;
    let cancelled = false;
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'workspaceInvites', token));
        if (cancelled || !snap.exists()) return;
        const data = snap.data();
        const expiresAtMs =
          typeof data.expiresAt?.toMillis === 'function' ? data.expiresAt.toMillis() : 0;
        if (data.status === 'active' && expiresAtMs > Date.now()) {
          setPendingInvite({
            token,
            workspaceId: String(data.workspaceId || ''),
            workspaceName: String(data.workspaceName || 'Workspace'),
            role: (data.role as WorkspaceRole) || 'member',
            fromName: typeof data.fromName === 'string' ? data.fromName : undefined,
            departmentId: typeof data.departmentId === 'string' ? data.departmentId : undefined,
            teamId: typeof data.teamId === 'string' ? data.teamId : undefined,
            expiresAtMs,
          });
        }
      } catch {
        // ignore invalid or unreachable invite token
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isDemoMode, fbUser]);

  // Real-time Firestore listeners for incoming & outgoing workspace invite requests
  useEffect(() => {
    if (isDemoMode || !fbUser || !fbUser.emailVerified) return;
    const uid = fbUser.uid;
    const incomingMap = new Map<string, WorkspaceInvite>();
    const outgoingMap = new Map<string, WorkspaceInvite>();

    const toIso = (val: unknown, fallback = new Date().toISOString()) =>
      typeof (val as { toDate?: () => Date } | undefined)?.toDate === 'function'
        ? (val as { toDate: () => Date }).toDate().toISOString()
        : typeof val === 'string'
          ? val
          : fallback;

    const mapInviteDoc = (id: string, d: Record<string, unknown>): WorkspaceInvite => {
      const status = (d.status as WorkspaceInvite['status']) || 'active';
      return {
        id,
        token: id,
        workspaceId: String(d.workspaceId || ''),
        workspaceName: String(d.workspaceName || 'Team Workspace'),
        channel: d.toUid ? 'email' : 'link',
        target: typeof d.toName === 'string' && d.toName ? d.toName : `${window.location.origin}/?invite=${id}`,
        role: (d.role as WorkspaceRole) || 'member',
        createdBy: String(d.createdBy || ''),
        fromName: typeof d.fromName === 'string' ? d.fromName : undefined,
        toUid: typeof d.toUid === 'string' ? d.toUid : undefined,
        toName: typeof d.toName === 'string' ? d.toName : undefined,
        departmentId: typeof d.departmentId === 'string' ? d.departmentId : undefined,
        teamId: typeof d.teamId === 'string' ? d.teamId : undefined,
        status,
        createdAt: toIso(d.createdAt),
        expiresAt: toIso(d.expiresAt),
        accepted: status === 'accepted',
      };
    };

    const flushInvites = () => {
      const merged = new Map<string, WorkspaceInvite>();
      for (const [id, inv] of outgoingMap.entries()) merged.set(id, inv);
      for (const [id, inv] of incomingMap.entries()) merged.set(id, inv);
      const list = Array.from(merged.values()).sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt),
      );
      setEnterprise((prev) => ({
        ...prev,
        invites: list,
      }));
    };

    const unsubIncoming = onSnapshot(
      query(collection(db, 'workspaceInvites'), where('toUid', '==', uid), limit(50)),
      (snap) => {
        incomingMap.clear();
        for (const invDoc of snap.docs) {
          incomingMap.set(invDoc.id, mapInviteDoc(invDoc.id, invDoc.data() as Record<string, unknown>));
        }
        flushInvites();
      },
      (err) => {
        console.warn('Could not listen for incoming workspace invites:', err);
      },
    );

    const unsubOutgoing = onSnapshot(
      query(collection(db, 'workspaceInvites'), where('createdBy', '==', uid), limit(100)),
      (snap) => {
        outgoingMap.clear();
        for (const invDoc of snap.docs) {
          outgoingMap.set(invDoc.id, mapInviteDoc(invDoc.id, invDoc.data() as Record<string, unknown>));
        }
        flushInvites();
      },
      (err) => {
        console.warn('Could not listen for outgoing workspace invites:', err);
      },
    );

    return () => {
      unsubIncoming();
      unsubOutgoing();
    };
  }, [isDemoMode, fbUser]);

  // Sync announcement read receipts to Firestore when opening an announcement channel
  useEffect(() => {
    if (!liveWorkspaceId || !activeChannelId || !fbUser) return;
    const ch = enterprise.channels.find((c) => c.id === activeChannelId);
    if (!ch || ch.kind !== 'announcement') return;
    const msgs = enterprise.channelMessages[activeChannelId] || [];
    for (const m of msgs) {
      if (m.deletedAt || m.seenByUids.includes(fbUser.uid) || seenSentMsgIdsRef.current.has(m.id)) {
        continue;
      }
      seenSentMsgIdsRef.current.add(m.id);
      void updateDoc(doc(db, 'workspaces', liveWorkspaceId, 'channelMessages', m.id), {
        seenByUids: arrayUnion(fbUser.uid),
      }).catch(() => {
        seenSentMsgIdsRef.current.delete(m.id);
      });
    }
  }, [liveWorkspaceId, activeChannelId, fbUser, enterprise.channels, enterprise.channelMessages]);

  // Decrypt E2EE direct messages cleanly into decryptedByMsgId cache
  useEffect(() => {
    if (!identityKeys) return;
    const toDecrypt: ChatMessage[] = [];
    for (const msgs of Object.values(messagesByConv)) {
      for (const m of msgs) {
        if (m.body.startsWith('E2EE:v1:') && !(m.id in decryptedByMsgId)) {
          toDecrypt.push(m);
        }
      }
    }
    if (toDecrypt.length === 0) return;

    let cancelled = false;
    const run = async () => {
      const updates: Record<string, string> = {};
      for (const m of toDecrypt) {
        try {
          updates[m.id] = await decryptDirectMessage(m.body, identityKeys.privateKeyJwk);
        } catch {
          updates[m.id] = 'Encrypted message (E2EE)';
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setDecryptedByMsgId((prev) => ({ ...prev, ...updates }));
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [messagesByConv, identityKeys, decryptedByMsgId]);

  // Verify Firebase session against /api/session & bootstrap Firestore profile + directory
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified || !fbUser.email) return;

    let cancelled = false;
    const uid = fbUser.uid;
    const email = normalizeEmail(fbUser.email);

    const bootstrapUser = async () => {
      try {
        const idToken = await fbUser.getIdToken();
        await fetch('/api/session', {
          method: 'POST',
          headers: { Authorization: `Bearer ${idToken}` },
        }).catch(() => undefined);

        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        const defaultName = fbUser.displayName?.trim() || email.split('@')[0] || 'ChatMe User';
        let activeName = defaultName.slice(0, 80);
        let activeAbout = 'Hey there! I am using ChatMe.';
        let activePhoto = (fbUser.photoURL || '').slice(0, 1024);

        if (!snap.exists()) {
          const newUser = {
            uid,
            email,
            displayName: activeName,
            about: activeAbout,
            photoUrl: activePhoto,
            privacyLastSeen: 'everyone' as const,
            privacyReadReceipts: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newUser);
          if (!cancelled) {
            setUserProfile({
              uid,
              email,
              displayName: newUser.displayName,
              about: newUser.about,
              photoUrl: newUser.photoUrl,
              privacyLastSeen: 'everyone',
              privacyReadReceipts: true,
            });
          }
        } else {
          const data = snap.data();
          activeName = String(data.displayName || defaultName).trim().slice(0, 80) || 'ChatMe User';
          activeAbout = String(data.about || '').slice(0, 160);
          activePhoto = String(data.photoUrl || '').slice(0, 1024);
          if (!cancelled) {
            setUserProfile({
              uid,
              email: String(data.email || email),
              displayName: activeName,
              about: activeAbout,
              photoUrl: activePhoto,
              privacyLastSeen: (data.privacyLastSeen as UserProfile['privacyLastSeen']) || 'everyone',
              privacyReadReceipts: Boolean(data.privacyReadReceipts ?? true),
            });
          }
        }

        const dirRef = doc(db, 'directory', uid);
        const dirSnap = await getDoc(dirRef);
        if (!dirSnap.exists()) {
          await setDoc(dirRef, {
            uid,
            displayName: activeName,
            about: activeAbout,
            photoUrl: activePhoto,
            discoverable: true,
            updatedAt: serverTimestamp(),
          });
          if (!cancelled) setDiscoverable(true);
        } else {
          const dirData = dirSnap.data();
          if (!cancelled) setDiscoverable(Boolean(dirData.discoverable ?? true));
        }

        const emailHash = await hashEmailForIndex(email);
        const idxRef = doc(db, 'emailIndex', emailHash);
        const idxSnap = await getDoc(idxRef);
        if (!idxSnap.exists()) {
          await setDoc(idxRef, {
            uid,
            displayName: activeName,
            about: activeAbout,
            photoUrl: activePhoto,
            updatedAt: serverTimestamp(),
          });
        }

        try {
          const devRef = doc(db, 'users', uid, 'devices', deviceId);
          const devSnap = await getDoc(devRef);
          const mobilePlatform = getMobilePlatformName();
          const devicePlatform =
            mobilePlatform === 'android' ? 'ANDROID' : mobilePlatform === 'ios' ? 'IOS' : 'WEB';
          const deviceLabel =
            mobilePlatform === 'android'
              ? 'ChatMe Android'
              : mobilePlatform === 'ios'
              ? 'ChatMe iOS'
              : 'ChatMe Web';
          if (!devSnap.exists()) {
            await setDoc(devRef, {
              deviceId,
              userId: uid,
              deviceName: deviceLabel,
              platform: devicePlatform,
              lastActiveAt: serverTimestamp(),
              createdAt: serverTimestamp(),
            });
          } else {
            await updateDoc(devRef, {
              deviceName: deviceLabel,
              lastActiveAt: serverTimestamp(),
            });
          }
        } catch {
          // Non-critical device registration should not block login
        }

        try {
          const presRef = doc(db, 'presence', uid);
          const presSnap = await getDoc(presRef);
          if (!presSnap.exists()) {
            await setDoc(presRef, {
              uid,
              online: true,
              lastSeenAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          } else {
            await updateDoc(presRef, {
              online: true,
              lastSeenAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Non-critical presence update should not block login
        }
      } catch (err) {
        if (!cancelled) {
          setAuthError(mapAuthErrorMessage(err));
        }
        try {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
        } catch {
          // logged by handleFirestoreError
        }
      }
    };

    void bootstrapUser();

    const handleVisibility = () => {
      if (!fbUser) return;
      const isVisible = document.visibilityState === 'visible';
      void updateDoc(doc(db, 'presence', uid), {
        online: isVisible,
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [authReady, fbUser, deviceId]);

  const resolveSenderDisplayName = useCallback((senderUid: string, fallback = 'New ChatMe Message') => {
    if (!senderUid) return fallback;
    const contact = contactsRef.current.find((c) => c.contactUid === senderUid);
    if (contact?.displayName) return contact.displayName;
    const dir = directoryRef.current.find((d) => d.uid === senderUid);
    if (dir?.displayName) return dir.displayName;
    return fallback;
  }, []);

  const triggerIncomingMessageAlert = useCallback(
    (senderUidOrName: string, previewText: string, convId: string) => {
      if (soundEnabledRef.current) {
        playMessageSound();
      }
      const isAppHidden =
        typeof document !== 'undefined' &&
        (document.visibilityState !== 'visible' || !document.hasFocus());
      if (isAppHidden || activeConvIdRef.current !== convId) {
        const displayName = resolveSenderDisplayName(senderUidOrName, senderUidOrName || 'New ChatMe Message');
        void showOutsideNotification({
          title: displayName,
          body: previewText || 'Sent you a message',
          tag: `chatme-msg-${convId}`,
          vibrate: [180, 90, 180],
          data: { conversationId: convId },
        });
      }
    },
    [resolveSenderDisplayName],
  );

  // Firestore real-time contacts, directory, contactRequests & conversations listeners
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified) return;
    const uid = fbUser.uid;

    const contactsQuery = query(collection(db, 'users', uid, 'contacts'), limit(100));
    const unsubContacts = onSnapshot(
      contactsQuery,
      (snapshot) => {
        const list: ContactItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            contactUid: String(data.contactUid),
            displayName: String(data.displayName || 'ChatMe Contact'),
            email: String(data.email || ''),
            about: String(data.about || ''),
            photoUrl: String(data.photoUrl || ''),
            online: false,
            lastSeenAt: null,
          };
        });
        setContacts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `users/${uid}/contacts`),
    );

    const directoryQuery = query(
      collection(db, 'directory'),
      where('discoverable', '==', true),
      limit(100),
    );
    const unsubDirectory = onSnapshot(
      directoryQuery,
      (snapshot) => {
        const list: DirectoryUser[] = snapshot.docs
          .map((d) => {
            const data = d.data();
            return {
              uid: String(data.uid || d.id),
              displayName: String(data.displayName || 'ChatMe User'),
              about: String(data.about || ''),
              photoUrl: String(data.photoUrl || ''),
              discoverable: Boolean(data.discoverable ?? true),
              updatedAt: tsToIso(data.updatedAt),
            };
          })
          .sort((a, b) => a.displayName.localeCompare(b.displayName));
        setDirectoryUsers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'directory'),
    );

    const requestsQuery = query(
      collection(db, 'contactRequests'),
      where('participantIds', 'array-contains', uid),
      limit(100),
    );
    const unsubRequests = onSnapshot(
      requestsQuery,
      (snapshot) => {
        const list: ContactRequestItem[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            participantIds: Array.isArray(data.participantIds) ? (data.participantIds as string[]) : [],
            fromUid: String(data.fromUid || ''),
            toUid: String(data.toUid || ''),
            fromName: String(data.fromName || 'ChatMe User'),
            fromAbout: String(data.fromAbout || ''),
            fromPhotoUrl: String(data.fromPhotoUrl || ''),
            toName: String(data.toName || 'ChatMe User'),
            toAbout: String(data.toAbout || ''),
            toPhotoUrl: String(data.toPhotoUrl || ''),
            status: (data.status as ContactRequestItem['status']) || 'PENDING',
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
          };
        });
        setContactRequests(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'contactRequests'),
    );

    const convQuery = query(
      collection(db, 'conversations'),
      where('participantIds', 'array-contains', uid),
      limit(50),
    );
    const unsubConvs = onSnapshot(
      convQuery,
      (snapshot) => {
        const list: ConversationSummary[] = snapshot.docs
          .map((d) => {
            const data = d.data();
            const participants = Array.isArray(data.participantIds)
              ? (data.participantIds as string[])
              : [];
            const peerUid = participants.find((p) => p !== uid) || uid;
            const unreadMap =
              data.unreadCounts && typeof data.unreadCounts === 'object'
                ? (data.unreadCounts as Record<string, unknown>)
                : {};
            const receivedMap =
              data.receivedCounts && typeof data.receivedCounts === 'object'
                ? (data.receivedCounts as Record<string, unknown>)
                : {};
            const rawUnread = Number(unreadMap[uid] ?? 0);
            const safeUnread = Number.isFinite(rawUnread) && rawUnread > 0 ? rawUnread : 0;
            const rawReceived = Number(receivedMap[uid] ?? 0);
            const prevSeq = convSnapshotSeqRef.current.get(d.id) ?? 0;
            convSnapshotSeqRef.current.set(d.id, prevSeq + 1);
            serverUnreadByConvRef.current.set(d.id, safeUnread);
            if (safeUnread === 0) {
              resettingConvUnreadRef.current.delete(d.id);
            }
            const lastMessageAt = tsToIso(data.lastMessageAt || data.updatedAt);
            const lastMessageSenderId = String(data.lastMessageSenderId || '');
            const lastMessageText = String(data.lastMessageText || '');

            if (initialConvsLoadedRef.current) {
              const prevSig = prevConvLastMsgRef.current[d.id];
              const nextSig = `${lastMessageAt}|${lastMessageSenderId}|${lastMessageText}`;
              if (
                prevSig !== undefined &&
                prevSig !== nextSig &&
                lastMessageSenderId &&
                lastMessageSenderId !== uid
              ) {
                if (activeConvIdRef.current !== d.id) {
                  triggerIncomingMessageAlert(lastMessageSenderId, lastMessageText, d.id);
                }
              }
            }
            prevConvLastMsgRef.current[d.id] = `${lastMessageAt}|${lastMessageSenderId}|${lastMessageText}`;

            return {
              id: d.id,
              peerUid,
              peerName: peerUid,
              peerEmail: '',
              peerPhotoUrl: '',
              lastMessageText,
              lastMessageAt,
              lastMessageSenderId,
              unreadCount: safeUnread,
              receivedCount: Number.isFinite(rawReceived) && rawReceived > 0 ? rawReceived : 0,
            };
          })
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt));
        initialConvsLoadedRef.current = true;
        setConversations(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations'),
    );

    return () => {
      unsubContacts();
      unsubDirectory();
      unsubRequests();
      unsubConvs();
    };
  }, [authReady, fbUser, triggerIncomingMessageAlert]);

  // Lightweight live listeners on user's recent conversations so unread counts, received total, and sound alerts stay 100% accurate
  const watchedConvIdsKey = useMemo(
    () =>
      conversations
        .slice(0, 15)
        .map((c) => c.id)
        .sort()
        .join(','),
    [conversations],
  );

  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified || !watchedConvIdsKey) return;
    const uid = fbUser.uid;
    const convIds = watchedConvIdsKey.split(',').filter(Boolean);
    const unsubs: (() => void)[] = [];

    for (const convId of convIds) {
      if (convId === activeConvId) continue; // Active conversation has its own 150-message listener below
      const msgPath = `conversations/${convId}/messages`;
      const msgQuery = query(collection(db, msgPath), orderBy('createdAt', 'desc'), limit(30));
      const unsub = onSnapshot(
        msgQuery,
        (snapshot) => {
          const msgs = snapshot.docs
            .map((d) =>
              mapFirestoreDocToMessage(
                d.id,
                convId,
                d.data() as Record<string, unknown>,
                attachmentCacheRef.current,
              ),
            )
            .reverse();

          const wasInitialized = initialMessagesLoadedConvsRef.current.has(convId);
          for (const m of msgs) {
            if (m.senderId !== uid && !seenIncomingMsgIdsRef.current.has(m.id)) {
              seenIncomingMsgIdsRef.current.add(m.id);
              if (wasInitialized) {
                triggerIncomingMessageAlert(
                  m.senderId,
                  formatMessagePreview(m),
                  convId,
                );
              }
            }
          }
          initialMessagesLoadedConvsRef.current.add(convId);

          setMessagesByConv((prev) => ({ ...prev, [convId]: msgs }));
        },
        () => undefined,
      );
      unsubs.push(unsub);
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, fbUser, watchedConvIdsKey, activeConvId, triggerIncomingMessageAlert]);

  // Sync accepted contact requests into my private /users/{uid}/contacts automatically
  useEffect(() => {
    if (!fbUser || !fbUser.emailVerified) return;
    const myUid = fbUser.uid;
    const contactSet = new Set(contacts.map((c) => c.contactUid));

    for (const req of contactRequests) {
      if (req.status !== 'ACCEPTED') continue;
      const peerUid = req.fromUid === myUid ? req.toUid : req.fromUid;
      if (!peerUid || contactSet.has(peerUid) || syncedAcceptIdsRef.current.has(req.id)) {
        continue;
      }
      syncedAcceptIdsRef.current.add(req.id);
      const isPeerSender = req.fromUid === peerUid;
      const peerName = (isPeerSender ? req.fromName : req.toName).trim().slice(0, 80) || 'ChatMe Contact';
      const peerAbout = (isPeerSender ? req.fromAbout : req.toAbout).slice(0, 160);
      const peerPhoto = (isPeerSender ? req.fromPhotoUrl : req.toPhotoUrl).slice(0, 1024);

      void setDoc(doc(db, 'users', myUid, 'contacts', peerUid), {
        contactUid: peerUid,
        displayName: peerName,
        about: peerAbout,
        photoUrl: peerPhoto,
        addedAt: serverTimestamp(),
      }).catch(() => undefined);
    }
  }, [fbUser, contactRequests, contacts]);

  const activeConvPeerUid = useMemo(
    () => conversations.find((c) => c.id === activeConvId)?.peerUid || null,
    [conversations, activeConvId],
  );

  // Real-time messages, peer typing, and peer presence listeners for active conversation
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified || !activeConvId) return;
    const uid = fbUser.uid;
    const msgPath = `conversations/${activeConvId}/messages`;
    const msgQuery = query(collection(db, msgPath), orderBy('createdAt', 'desc'), limit(150));
    const unsubMsgs = onSnapshot(
      msgQuery,
      (snapshot) => {
        const msgs: ChatMessage[] = snapshot.docs
          .map((d) =>
            mapFirestoreDocToMessage(
              d.id,
              activeConvId,
              d.data() as Record<string, unknown>,
              attachmentCacheRef.current,
            ),
          )
          .reverse();

        const wasInitialized = initialMessagesLoadedConvsRef.current.has(activeConvId);
        for (const m of msgs) {
          if (m.senderId !== uid && !seenIncomingMsgIdsRef.current.has(m.id)) {
            seenIncomingMsgIdsRef.current.add(m.id);
            if (wasInitialized && soundEnabledRef.current) {
              playMessageSound();
            }
          }
        }
        initialMessagesLoadedConvsRef.current.add(activeConvId);

        setMessagesByConv((prev) => ({ ...prev, [activeConvId]: msgs }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, msgPath),
    );

    let unsubTyping = () => {};
    let unsubPresence = () => {};

    if (activeConvPeerUid) {
      const typingPath = `conversations/${activeConvId}/typing/${activeConvPeerUid}`;
      unsubTyping = onSnapshot(
        doc(db, 'conversations', activeConvId, 'typing', activeConvPeerUid),
        (snap) => {
          const isTyping = snap.exists() ? Boolean(snap.data().isTyping) : false;
          setTypingByConv((prev) => ({ ...prev, [activeConvId]: isTyping }));
        },
        (err) => handleFirestoreError(err, OperationType.GET, typingPath),
      );

      const presPath = `presence/${activeConvPeerUid}`;
      unsubPresence = onSnapshot(
        doc(db, 'presence', activeConvPeerUid),
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          setContacts((prev) =>
            prev.map((c) =>
              c.contactUid === activeConvPeerUid
                ? {
                    ...c,
                    online: Boolean(data.online),
                    lastSeenAt: tsToIso(data.lastSeenAt),
                  }
                : c,
            ),
          );
        },
        (err) => handleFirestoreError(err, OperationType.GET, presPath),
      );
    }

    return () => {
      unsubMsgs();
      unsubTyping();
      unsubPresence();
    };
  }, [authReady, fbUser, activeConvId, activeConvPeerUid]);

  // Mark incoming messages in active conversation as READ in Firestore & clear conversation unread badge
  useEffect(() => {
    if (!activeConvId) return;
    const myUid = fbUser?.uid || userProfile?.uid || '';
    if (!myUid) return;

    const msgs = messagesByConv[activeConvId] || [];
    const unreadFromPeer = msgs.filter(
      (m) => m.senderId !== myUid && m.status !== 'READ',
    );

    // Demo / local mode: mark incoming messages read locally so unread badge stays cleared when switching chats
    if (!fbUser || !fbUser.emailVerified || isDemoMode) {
      if (unreadFromPeer.length === 0) return;
      const nowIso = new Date().toISOString();
      setMessagesByConv((prev) => ({
        ...prev,
        [activeConvId]: (prev[activeConvId] || []).map((m) =>
          m.senderId !== myUid && m.status !== 'READ'
            ? {
                ...m,
                status: 'READ',
                deliveredAt: m.deliveredAt || nowIso,
                readAt: nowIso,
              }
            : m,
        ),
      }));
      return;
    }

    if (effectiveOffline) return;

    const convId = activeConvId;
    const uid = fbUser.uid;
    const serverUnread = serverUnreadByConvRef.current.get(convId) ?? 0;
    const activeConvDoc = conversations.find((c) => c.id === convId);
    const needsUnreadReset =
      Boolean(activeConvDoc) &&
      serverUnread > 0 &&
      !resettingConvUnreadRef.current.has(convId);

    // Use true server unread count (not optimistically zeroed UI state) and clear it immediately in parallel
    if (needsUnreadReset) {
      const attemptSeq = convSnapshotSeqRef.current.get(convId) ?? 0;
      resettingConvUnreadRef.current.add(convId);
      void updateDoc(doc(db, 'conversations', convId), {
        [`unreadCounts.${uid}`]: 0,
        updatedAt: serverTimestamp(),
      })
        .then(() => {
          if ((convSnapshotSeqRef.current.get(convId) ?? 0) === attemptSeq) {
            serverUnreadByConvRef.current.set(convId, 0);
          }
        })
        .catch((err) => {
          console.warn('Could not persist unread count reset:', err);
        })
        .finally(() => {
          resettingConvUnreadRef.current.delete(convId);
        });
    }

    const toMark = unreadFromPeer.filter(
      (m) => !markingReadMsgIdsRef.current.has(`${convId}:${m.id}`),
    );
    if (toMark.length === 0) return;

    for (const m of toMark) {
      markingReadMsgIdsRef.current.add(`${convId}:${m.id}`);
    }

    const markMessagesRead = async () => {
      try {
        for (let i = 0; i < toMark.length; i += 400) {
          const chunk = toMark.slice(i, i + 400);
          const batch = writeBatch(db);
          for (const m of chunk) {
            const patch: Record<string, unknown> = {
              status: 'READ',
              readAt: serverTimestamp(),
            };
            if (!m.deliveredAt) {
              patch.deliveredAt = serverTimestamp();
            }
            batch.update(doc(db, 'conversations', convId, 'messages', m.id), patch);
          }
          try {
            await batch.commit();
          } catch (batchErr) {
            console.warn('Batch mark-read failed, retrying individually:', batchErr);
            for (const m of chunk) {
              try {
                const patch: Record<string, unknown> = {
                  status: 'READ',
                  readAt: serverTimestamp(),
                };
                if (!m.deliveredAt) {
                  patch.deliveredAt = serverTimestamp();
                }
                await updateDoc(doc(db, 'conversations', convId, 'messages', m.id), patch);
              } catch (singleErr) {
                console.warn(`Could not mark message ${m.id} as read:`, singleErr);
              }
            }
          }
        }
      } finally {
        for (const m of toMark) {
          markingReadMsgIdsRef.current.delete(`${convId}:${m.id}`);
        }
      }
    };

    void markMessagesRead();
  }, [fbUser, userProfile?.uid, isDemoMode, activeConvId, messagesByConv, conversations, effectiveOffline]);

  // Enrich conversations with contact metadata + accurate unread & received counts
  const enrichedConversations = useMemo(() => {
    const contactByUid = new Map(contacts.map((c) => [c.contactUid, c]));
    const dirByUid = new Map(directoryUsers.map((d) => [d.uid, d]));
    const myUid = userProfile?.uid || '';

    return conversations.map((c) => {
      const msgs = messagesByConv[c.id] || [];
      const loadedUnread = myUid
        ? msgs.filter((m) => m.senderId !== myUid && m.status !== 'READ' && !m.deletedForEveryone).length
        : 0;
      const loadedReceived = myUid
        ? msgs.filter((m) => m.senderId !== myUid && !m.deletedForEveryone).length
        : 0;

      const unreadCount =
        activeConvId === c.id ? 0 : Math.max(c.unreadCount || 0, loadedUnread);
      const receivedCount = Math.max(c.receivedCount || 0, loadedReceived);

      const peer = contactByUid.get(c.peerUid);
      if (peer) {
        return {
          ...c,
          peerName: peer.displayName,
          peerEmail: peer.email,
          peerPhotoUrl: peer.photoUrl,
          unreadCount,
          receivedCount,
        };
      }
      const dir = dirByUid.get(c.peerUid);
      if (dir) {
        return {
          ...c,
          peerName: dir.displayName,
          peerPhotoUrl: dir.photoUrl,
          unreadCount,
          receivedCount,
        };
      }
      return {
        ...c,
        unreadCount,
        receivedCount,
      };
    });
  }, [conversations, contacts, directoryUsers, messagesByConv, userProfile?.uid, activeConvId]);

  const totalUnreadCount = useMemo(
    () => enrichedConversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0),
    [enrichedConversations],
  );

  const totalReceivedCount = useMemo(
    () => enrichedConversations.reduce((sum, c) => sum + (c.receivedCount || 0), 0),
    [enrichedConversations],
  );

  // Reflect unread badge in browser tab title
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title =
      totalUnreadCount > 0
        ? `(${totalUnreadCount}) ChatMe — Real-Time Messaging`
        : 'ChatMe — Real-Time Messaging';
  }, [totalUnreadCount]);

  const activeConversation = useMemo(
    () => enrichedConversations.find((c) => c.id === activeConvId) || null,
    [enrichedConversations, activeConvId],
  );

  const activePeerContact = useMemo(() => {
    if (!activeConversation) return null;
    return contacts.find((c) => c.contactUid === activeConversation.peerUid) || null;
  }, [activeConversation, contacts]);

  // Lazy-hydrate attachment blobs (single-doc or chunked uncompressed original media)
  const handleRequestHydrateAttachment = useCallback(
    async (conversationId: string, attachmentId: string) => {
      if (!fbUser || !attachmentId) return;
      if (attachmentCacheRef.current[attachmentId]) {
        const cached = attachmentCacheRef.current[attachmentId];
        setMessagesByConv((prev) => ({
          ...prev,
          [conversationId]: (prev[conversationId] || []).map((m) =>
            m.attachmentId === attachmentId ? { ...m, mediaDataUrl: cached } : m,
          ),
        }));
        return;
      }
      if (attachmentLoadingRef.current.has(attachmentId)) return;
      attachmentLoadingRef.current.add(attachmentId);
      setAttachmentErrors((prev) => {
        if (!(attachmentId in prev)) return prev;
        const next = { ...prev };
        delete next[attachmentId];
        return next;
      });

      try {
        const attRef = doc(db, 'conversations', conversationId, 'attachments', attachmentId);
        let snap = await getDoc(attRef);
        if (!snap.exists()) {
          await new Promise((r) => setTimeout(r, 650));
          snap = await getDoc(attRef);
        }
        if (!snap.exists()) {
          setAttachmentErrors((prev) => ({
            ...prev,
            [attachmentId]: 'Media attachment is still syncing. Tap retry.',
          }));
          return;
        }

        const data = snap.data();
        let dataUrl = String(data.dataUrl || '');
        const chunkCount = Number(data.chunkCount || 0);

        if (!dataUrl && chunkCount >= 2) {
          const chunksQuery = query(
            collection(db, 'conversations', conversationId, 'attachments', attachmentId, 'chunks'),
            orderBy('chunkIndex', 'asc'),
            limit(64),
          );
          const chunksSnap = await getDocs(chunksQuery);
          const ordered = chunksSnap.docs
            .map((cd) => ({
              idx: Number(cd.data().chunkIndex ?? 0),
              chunk: String(cd.data().data || ''),
            }))
            .sort((a, b) => a.idx - b.idx);
          dataUrl = ordered.map((o) => o.chunk).join('');
        }

        if (dataUrl) {
          attachmentCacheRef.current[attachmentId] = dataUrl;
          setMessagesByConv((prev) => ({
            ...prev,
            [conversationId]: (prev[conversationId] || []).map((m) =>
              m.attachmentId === attachmentId ? { ...m, mediaDataUrl: dataUrl } : m,
            ),
          }));
        } else {
          setAttachmentErrors((prev) => ({
            ...prev,
            [attachmentId]: 'Photo data unavailable. Tap retry.',
          }));
        }
      } catch (err) {
        console.error('Attachment hydration error:', err);
        setAttachmentErrors((prev) => ({
          ...prev,
          [attachmentId]: 'Unable to load photo. Check connection and retry.',
        }));
      } finally {
        attachmentLoadingRef.current.delete(attachmentId);
      }
    },
    [fbUser],
  );

  // Sequential offline outbox flush to Firestore (with chunked uncompressed attachment support)
  const flushOutbox = useCallback(async () => {
    if (effectiveOffline || flushingRef.current || outboxQueue.length === 0 || !userProfile) {
      return;
    }
    flushingRef.current = true;

    try {
      const queueSnapshot = [...outboxQueue];
      for (const item of queueSnapshot) {
        if (fbUser) {
          if (item.attachmentId && item.mediaDataUrl) {
            const attRef = doc(
              db,
              'conversations',
              item.conversationId,
              'attachments',
              item.attachmentId,
            );
            const rawByteSize = Math.min(
              25_000_000,
              Math.max(0, Math.round(item.mediaSize || item.mediaDataUrl.length)),
            );

            if (item.mediaDataUrl.length <= INLINE_ATTACHMENT_MAX_CHARS) {
              await setDoc(attRef, {
                id: item.attachmentId,
                conversationId: item.conversationId,
                senderId: userProfile.uid,
                mimeType: (item.mediaMime || 'application/octet-stream').slice(0, 120),
                fileName: (item.mediaName || 'attachment').slice(0, 200),
                dataUrl: item.mediaDataUrl,
                byteSize: Math.min(600_000, rawByteSize),
                createdAt: serverTimestamp(),
              });
            } else {
              const chunks = splitDataUrlIntoChunks(item.mediaDataUrl);
              await setDoc(attRef, {
                id: item.attachmentId,
                conversationId: item.conversationId,
                senderId: userProfile.uid,
                mimeType: (item.mediaMime || 'application/octet-stream').slice(0, 120),
                fileName: (item.mediaName || 'attachment').slice(0, 200),
                dataUrl: '',
                chunkCount: chunks.length,
                byteSize: rawByteSize,
                createdAt: serverTimestamp(),
              });
              for (let idx = 0; idx < chunks.length; idx += 5) {
                const slice = chunks.slice(idx, idx + 5);
                await Promise.all(
                  slice.map((chunkData, offset) => {
                    const chunkIndex = idx + offset;
                    const chunkId = `chunk_${chunkIndex}`;
                    return setDoc(
                      doc(
                        db,
                        'conversations',
                        item.conversationId,
                        'attachments',
                        item.attachmentId!,
                        'chunks',
                        chunkId,
                      ),
                      {
                        id: chunkId,
                        attachmentId: item.attachmentId,
                        conversationId: item.conversationId,
                        senderId: userProfile.uid,
                        chunkIndex,
                        data: chunkData,
                        createdAt: serverTimestamp(),
                      },
                    );
                  }),
                );
              }
            }
            attachmentCacheRef.current[item.attachmentId] = item.mediaDataUrl;
          }

          const msgPayload: Record<string, unknown> = {
            id: item.clientMsgId,
            clientMsgId: item.clientMsgId,
            conversationId: item.conversationId,
            senderId: userProfile.uid,
            senderDeviceId: deviceId,
            type: item.type,
            body: item.body,
            encryptionVersion: item.encryptionVersion === 1 ? 1 : 0,
            status: 'SENT',
            createdAt: serverTimestamp(),
          };
          if (item.expiresAt) msgPayload.expiresAt = item.expiresAt;
          if (item.attachmentId) msgPayload.attachmentId = item.attachmentId;
          if (item.mediaName) msgPayload.mediaName = item.mediaName;
          if (item.mediaMime) msgPayload.mediaMime = item.mediaMime;
          if (typeof item.mediaSize === 'number') msgPayload.mediaSize = Math.round(item.mediaSize);
          if (typeof item.mediaOriginalSize === 'number') {
            msgPayload.mediaOriginalSize = Math.round(item.mediaOriginalSize);
          }
          if (typeof item.mediaDurationSec === 'number') {
            msgPayload.mediaDurationSec = item.mediaDurationSec;
          }
          if (item.replyTo) msgPayload.replyTo = item.replyTo;
          if (item.forwarded) msgPayload.forwarded = true;

          const msgRef = doc(
            db,
            'conversations',
            item.conversationId,
            'messages',
            item.clientMsgId,
          );
          await setDoc(msgRef, msgPayload);

          const previewText =
            item.encryptionVersion === 1
              ? 'End-to-end encrypted message'
              : formatMessagePreview({
                  type: item.type,
                  body: item.body,
                  mediaName: item.mediaName,
                  mediaDurationSec: item.mediaDurationSec,
                });
          const convRef = doc(db, 'conversations', item.conversationId);
          try {
            await updateDoc(convRef, {
              lastMessageText: previewText.slice(0, 400),
              lastMessageSenderId: userProfile.uid,
              lastMessageAt: serverTimestamp(),
              [`unreadCounts.${item.recipientUid}`]: increment(1),
              [`receivedCounts.${item.recipientUid}`]: increment(1),
              updatedAt: serverTimestamp(),
            });
          } catch {
            // Fallback for older deployed rules without unreadCounts/receivedCounts
            await updateDoc(convRef, {
              lastMessageText: previewText.slice(0, 400),
              lastMessageSenderId: userProfile.uid,
              lastMessageAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          await new Promise((r) => setTimeout(r, 150));
          setMessagesByConv((prev) => ({
            ...prev,
            [item.conversationId]: upsertChatMessage(prev[item.conversationId] || [], {
              id: item.clientMsgId,
              clientMsgId: item.clientMsgId,
              conversationId: item.conversationId,
              senderId: userProfile.uid,
              senderDeviceId: deviceId,
              type: item.type,
              body: item.body,
              attachmentId: item.attachmentId,
              mediaName: item.mediaName,
              mediaMime: item.mediaMime,
              mediaSize: item.mediaSize,
              mediaOriginalSize: item.mediaOriginalSize,
              mediaDurationSec: item.mediaDurationSec,
              mediaDataUrl: item.mediaDataUrl,
              replyTo: item.replyTo,
              forwarded: item.forwarded,
              encryptionVersion: item.encryptionVersion === 1 ? 1 : 0,
              expiresAt: item.expiresAt,
              status: 'SENT',
              createdAt: item.createdAt,
            }),
          }));
          const peer = contacts.find((c) => c.contactUid === item.recipientUid);
          if (peer?.online) {
            setTimeout(() => {
              setMessagesByConv((prev) => ({
                ...prev,
                [item.conversationId]: upsertChatMessage(prev[item.conversationId] || [], {
                  id: item.clientMsgId,
                  clientMsgId: item.clientMsgId,
                  conversationId: item.conversationId,
                  senderId: userProfile.uid,
                  senderDeviceId: deviceId,
                  type: item.type,
                  body: item.body,
                  attachmentId: item.attachmentId,
                  mediaName: item.mediaName,
                  mediaMime: item.mediaMime,
                  mediaSize: item.mediaSize,
                  mediaOriginalSize: item.mediaOriginalSize,
                  mediaDurationSec: item.mediaDurationSec,
                  mediaDataUrl: item.mediaDataUrl,
                  replyTo: item.replyTo,
                  forwarded: item.forwarded,
                  encryptionVersion: item.encryptionVersion === 1 ? 1 : 0,
                  expiresAt: item.expiresAt,
                  status: 'READ',
                  createdAt: item.createdAt,
                  deliveredAt: new Date().toISOString(),
                  readAt: new Date().toISOString(),
                }),
              }));
            }, 450);
          }
        }
        setOutboxQueue((prev) => prev.filter((q) => q.clientMsgId !== item.clientMsgId));
      }
    } catch (err) {
      console.error('Outbox flush failed:', err);
    } finally {
      flushingRef.current = false;
    }
  }, [effectiveOffline, outboxQueue, userProfile, fbUser, deviceId, contacts]);

  useEffect(() => {
    if (!effectiveOffline && outboxQueue.length > 0) {
      void flushOutbox();
    }
  }, [effectiveOffline, outboxQueue.length, flushOutbox]);

  // --- WebRTC Voice & Video Call Engine ---
  const cleanupCallResources = useCallback(() => {
    stopRingtone();
    stopRingbackTone();
    if (callTimeoutRef.current) {
      clearTimeout(callTimeoutRef.current);
      callTimeoutRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.oniceconnectionstatechange = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    pendingIceCandidatesRef.current = [];
    processedCandidateIdsRef.current.clear();
    appliedAnswerCallIdRef.current = null;
    iceRestartAttemptedRef.current = false;
    setLocalStream(null);
    setRemoteStream(null);
    setCallMediaState('idle');
    setIsMuted(false);
    setIsCameraOff(false);
  }, []);

  const attachPeerConnectionHandlers = useCallback(
    (pc: RTCPeerConnection, incomingStream: MediaStream, isCallerRole: boolean) => {
      const addRemoteTrack = (track: MediaStreamTrack) => {
        if (!incomingStream.getTracks().some((t) => t.id === track.id)) {
          incomingStream.addTrack(track);
        }
        track.onunmute = () => {
          setRemoteStream(new MediaStream(incomingStream.getTracks()));
        };
        track.onended = () => {
          setRemoteStream(new MediaStream(incomingStream.getTracks()));
        };
        setRemoteStream(new MediaStream(incomingStream.getTracks()));
      };

      pc.ontrack = (event) => {
        if (event.streams && event.streams.length > 0) {
          event.streams[0].getTracks().forEach(addRemoteTrack);
        }
        if (event.track) {
          addRemoteTrack(event.track);
        }
      };

      const syncConnectionState = () => {
        const ice = pc.iceConnectionState;
        const conn = pc.connectionState;
        if (ice === 'connected' || ice === 'completed' || conn === 'connected') {
          setCallMediaState('connected');
          setCallError(null);
        } else if (ice === 'disconnected') {
          setCallMediaState('reconnecting');
        } else if (ice === 'failed' || conn === 'failed') {
          if (isCallerRole && !iceRestartAttemptedRef.current && typeof pc.restartIce === 'function') {
            iceRestartAttemptedRef.current = true;
            setCallMediaState('reconnecting');
            try {
              pc.restartIce();
            } catch {
              // ignore
            }
          } else {
            setCallMediaState('failed');
            setCallError(
              'Media connection was blocked between networks. Ensure both devices allow mic/camera or configure a TURN server.',
            );
          }
        } else if (ice === 'checking' || ice === 'new' || conn === 'connecting') {
          setCallMediaState((cur) => (cur === 'connected' ? cur : 'connecting'));
        }
      };

      pc.oniceconnectionstatechange = syncConnectionState;
      pc.onconnectionstatechange = syncConnectionState;
    },
    [],
  );

  // Listen for incoming / active calls in Firestore
  useEffect(() => {
    if (!authReady || !fbUser || !fbUser.emailVerified) return;
    const uid = fbUser.uid;
    const callsQuery = query(
      collection(db, 'calls'),
      where('participantIds', 'array-contains', uid),
      limit(40),
    );

    const unsub = onSnapshot(
      callsQuery,
      (snapshot) => {
        const nowMs = Date.now();
        const docs: CallSession[] = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            conversationId: String(data.conversationId || ''),
            participantIds: Array.isArray(data.participantIds) ? (data.participantIds as string[]) : [],
            callerUid: String(data.callerUid || ''),
            callerName: String(data.callerName || 'ChatMe User'),
            callerPhotoUrl: String(data.callerPhotoUrl || ''),
            calleeUid: String(data.calleeUid || ''),
            calleeName: String(data.calleeName || 'ChatMe User'),
            calleePhotoUrl: String(data.calleePhotoUrl || ''),
            callType: (data.callType as CallType) || 'AUDIO',
            status: (data.status as CallSession['status']) || 'ENDED',
            offer: data.offer as CallSession['offer'],
            answer: data.answer as CallSession['answer'],
            createdAt: tsToIso(data.createdAt),
            updatedAt: tsToIso(data.updatedAt),
            endedAt: data.endedAt ? tsToIso(data.endedAt) : undefined,
          };
        });

        const currentActive = activeCallRef.current;
        if (currentActive) {
          const updated = docs.find((c) => c.id === currentActive.id);
          if (!updated) {
            cleanupCallResources();
            setActiveCall(null);
            return;
          }
          setActiveCall(updated);
          if (updated.status === 'CONNECTED') {
            stopRingtone();
            stopRingbackTone();
            if (callTimeoutRef.current) {
              clearTimeout(callTimeoutRef.current);
              callTimeoutRef.current = null;
            }
            if (
              updated.callerUid === uid &&
              updated.answer &&
              pcRef.current &&
              appliedAnswerCallIdRef.current !== updated.id &&
              pcRef.current.signalingState === 'have-local-offer'
            ) {
              appliedAnswerCallIdRef.current = updated.id;
              void pcRef.current
                .setRemoteDescription(new RTCSessionDescription(updated.answer))
                .then(async () => {
                  const queued = [...pendingIceCandidatesRef.current];
                  pendingIceCandidatesRef.current = [];
                  for (const cand of queued) {
                    await pcRef.current?.addIceCandidate(new RTCIceCandidate(cand)).catch(() => undefined);
                  }
                })
                .catch(() => {
                  appliedAnswerCallIdRef.current = null;
                });
            }
          } else if (
            updated.status === 'ENDED' ||
            updated.status === 'DECLINED' ||
            updated.status === 'MISSED'
          ) {
            cleanupCallResources();
            if (callCleanupTimerRef.current) clearTimeout(callCleanupTimerRef.current);
            callCleanupTimerRef.current = setTimeout(() => {
              setActiveCall((cur) => (cur?.id === updated.id ? null : cur));
            }, 1400);
          }
          return;
        }

        // No current active call — check for recent incoming RINGING call
        const incoming = docs
          .filter((c) => {
            if (c.calleeUid !== uid || c.status !== 'RINGING') return false;
            const ageMs = nowMs - Date.parse(c.updatedAt);
            return Number.isNaN(ageMs) || ageMs < 90_000;
          })
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

        if (incoming) {
          if (callCleanupTimerRef.current) {
            clearTimeout(callCleanupTimerRef.current);
            callCleanupTimerRef.current = null;
          }
          setCallError(null);
          setActiveCall(incoming);
          startIncomingRingtone();
          const isOutside =
            typeof document === 'undefined' ||
            document.visibilityState !== 'visible' ||
            !document.hasFocus();
          if (isOutside) {
            void showOutsideNotification({
              title: `Incoming ${incoming.callType === 'VIDEO' ? 'Video' : 'Voice'} Call`,
              body: `${incoming.callerName} is calling you on ChatMe`,
              tag: `chatme-call-${incoming.id}`,
              requireInteraction: true,
              vibrate: [300, 150, 300, 150, 300],
              data: { conversationId: incoming.conversationId, callId: incoming.id },
            });
          }
        }
      },
      () => undefined,
    );

    return unsub;
  }, [authReady, fbUser, cleanupCallResources]);

  // Listen for remote ICE candidates for active call (never re-subscribe on status change or stall on serverTimestamp orderBy)
  useEffect(() => {
    if (!fbUser || !activeCall?.id) return;

    const uid = fbUser.uid;
    const callId = activeCall.id;
    const candQuery = query(
      collection(db, 'calls', callId, 'candidates'),
      limit(120),
    );
    const unsub = onSnapshot(
      candQuery,
      (snapshot) => {
        for (const d of snapshot.docs) {
          if (processedCandidateIdsRef.current.has(d.id)) continue;
          const data = d.data();
          if (String(data.senderId) === uid) continue;
          processedCandidateIdsRef.current.add(d.id);

          const candidateInit: RTCIceCandidateInit = {
            candidate: String(data.candidate || ''),
            sdpMid: data.sdpMid === null || data.sdpMid === undefined ? null : String(data.sdpMid),
            sdpMLineIndex:
              typeof data.sdpMLineIndex === 'number' ? data.sdpMLineIndex : null,
          };

          const pc = pcRef.current;
          if (pc && pc.remoteDescription) {
            void pc.addIceCandidate(new RTCIceCandidate(candidateInit)).catch(() => undefined);
          } else {
            pendingIceCandidatesRef.current.push(candidateInit);
          }
        }
      },
      () => undefined,
    );

    return unsub;
  }, [fbUser, activeCall?.id]);

  useEffect(() => {
    return () => {
      cleanupCallResources();
      if (callCleanupTimerRef.current) clearTimeout(callCleanupTimerRef.current);
    };
  }, [cleanupCallResources]);

  const handleStartCall = async (callType: CallType) => {
    if (!userProfile || !activeConversation) return;
    unlockAudio();
    setCallError(null);

    if (activeCall) {
      setCallError('You are already in a call.');
      return;
    }

    if (isDemoMode && !fbUser) {
      const demoCallId = makeClientId('call');
      const nowIso = new Date().toISOString();
      const demoCall: CallSession = {
        id: demoCallId,
        conversationId: activeConversation.id,
        participantIds: [userProfile.uid, activeConversation.peerUid].sort(),
        callerUid: userProfile.uid,
        callerName: userProfile.displayName,
        callerPhotoUrl: userProfile.photoUrl,
        calleeUid: activeConversation.peerUid,
        calleeName: activeConversation.peerName,
        calleePhotoUrl: activeConversation.peerPhotoUrl,
        callType,
        status: 'RINGING',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setCallMediaState('connecting');
      setActiveCall(demoCall);
      startRingbackTone();
      setTimeout(() => {
        stopRingbackTone();
        setCallMediaState('connected');
        setActiveCall((cur) =>
          cur?.id === demoCallId ? { ...cur, status: 'CONNECTED', updatedAt: new Date().toISOString() } : cur,
        );
      }, 2000);
      return;
    }

    if (!fbUser) return;
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof RTCPeerConnection === 'undefined'
    ) {
      setCallError('Voice and video calls are not supported on this browser.');
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video:
          callType === 'VIDEO'
            ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
            : false,
      });
    } catch {
      if (callType === 'VIDEO') {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
        } catch {
          setCallError('Microphone permission was denied. Please allow microphone access to call.');
          return;
        }
      } else {
        setCallError('Microphone permission was denied. Please allow microphone access to call.');
        return;
      }
    }

    const callId = makeClientId('call');
    const pc = new RTCPeerConnection(rtcConfigRef.current);
    pcRef.current = pc;
    localStreamRef.current = stream;
    iceRestartAttemptedRef.current = false;
    setLocalStream(stream);
    setCallMediaState('connecting');
    setIsMuted(false);
    setIsCameraOff(false);

    const incomingStream = new MediaStream();
    setRemoteStream(incomingStream);

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    attachPeerConnectionHandlers(pc, incomingStream, true);

    let callDocReady = false;
    const queuedLocalCandidates: Array<{
      id: string;
      candidate: string;
      sdpMid: string | null;
      sdpMLineIndex: number | null;
    }> = [];

    const writeLocalCandidate = (cand: {
      id: string;
      candidate: string;
      sdpMid: string | null;
      sdpMLineIndex: number | null;
    }) => {
      void setDoc(doc(db, 'calls', callId, 'candidates', cand.id), {
        id: cand.id,
        callId,
        senderId: userProfile.uid,
        candidate: cand.candidate,
        sdpMid: cand.sdpMid,
        sdpMLineIndex: cand.sdpMLineIndex,
        createdAt: serverTimestamp(),
      }).catch(() => undefined);
    };

    pc.onicecandidate = (event) => {
      if (!event.candidate || !event.candidate.candidate) return;
      const payload = {
        id: makeClientId('ice'),
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid ?? null,
        sdpMLineIndex: event.candidate.sdpMLineIndex ?? null,
      };
      if (callDocReady) {
        writeLocalCandidate(payload);
      } else {
        queuedLocalCandidates.push(payload);
      }
    };

    try {
      const offer = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: callType === 'VIDEO',
      });
      await pc.setLocalDescription(offer);

      const nowIso = new Date().toISOString();
      const participants = [userProfile.uid, activeConversation.peerUid].sort();
      const newCall: CallSession = {
        id: callId,
        conversationId: activeConversation.id,
        participantIds: participants,
        callerUid: userProfile.uid,
        callerName: userProfile.displayName.trim().slice(0, 80) || 'ChatMe User',
        callerPhotoUrl: (userProfile.photoUrl || '').slice(0, 1024),
        calleeUid: activeConversation.peerUid,
        calleeName: activeConversation.peerName.trim().slice(0, 80) || 'ChatMe Contact',
        calleePhotoUrl: (activeConversation.peerPhotoUrl || '').slice(0, 1024),
        callType,
        status: 'RINGING',
        offer: { type: 'offer', sdp: offer.sdp || '' },
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      setActiveCall(newCall);
      startRingbackTone();

      await setDoc(doc(db, 'calls', callId), {
        id: callId,
        conversationId: activeConversation.id,
        participantIds: participants,
        callerUid: userProfile.uid,
        callerName: newCall.callerName,
        callerPhotoUrl: newCall.callerPhotoUrl,
        calleeUid: activeConversation.peerUid,
        calleeName: newCall.calleeName,
        calleePhotoUrl: newCall.calleePhotoUrl,
        callType,
        status: 'RINGING',
        offer: { type: 'offer', sdp: offer.sdp || '' },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      callDocReady = true;
      for (const cand of queuedLocalCandidates) {
        writeLocalCandidate(cand);
      }
      queuedLocalCandidates.length = 0;

      callTimeoutRef.current = setTimeout(() => {
        if (activeCallRef.current?.id === callId && activeCallRef.current.status === 'RINGING') {
          void updateDoc(doc(db, 'calls', callId), {
            status: 'MISSED',
            endedAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }
      }, 45_000);
    } catch (err) {
      cleanupCallResources();
      setActiveCall(null);
      setCallError(err instanceof Error ? err.message : 'Unable to start call.');
    }
  };

  const handleAcceptCall = async () => {
    const call = activeCallRef.current;
    if (!call || !userProfile) return;
    unlockAudio();
    stopRingtone();
    setCallError(null);

    if (isDemoMode && !fbUser) {
      setCallMediaState('connected');
      setActiveCall((cur) => (cur ? { ...cur, status: 'CONNECTED' } : cur));
      return;
    }

    if (!fbUser || !call.offer) return;

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video:
          call.callType === 'VIDEO'
            ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }
            : false,
      });
    } catch {
      if (call.callType === 'VIDEO') {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            audio: {
              echoCancellation: true,
              noiseSuppression: true,
              autoGainControl: true,
            },
            video: false,
          });
        } catch {
          setCallError('Permission denied for microphone/camera.');
          return;
        }
      } else {
        setCallError('Permission denied for microphone/camera.');
        return;
      }
    }

    const pc = new RTCPeerConnection(rtcConfigRef.current);
    pcRef.current = pc;
    localStreamRef.current = stream;
    iceRestartAttemptedRef.current = false;
    setLocalStream(stream);
    setCallMediaState('connecting');
    setIsMuted(false);
    setIsCameraOff(false);

    const incomingStream = new MediaStream();
    setRemoteStream(incomingStream);

    stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    attachPeerConnectionHandlers(pc, incomingStream, false);

    pc.onicecandidate = (event) => {
      if (!event.candidate || !event.candidate.candidate) return;
      const candId = makeClientId('ice');
      void setDoc(doc(db, 'calls', call.id, 'candidates', candId), {
        id: candId,
        callId: call.id,
        senderId: userProfile.uid,
        candidate: event.candidate.candidate,
        sdpMid: event.candidate.sdpMid ?? null,
        sdpMLineIndex: event.candidate.sdpMLineIndex ?? null,
        createdAt: serverTimestamp(),
      }).catch(() => undefined);
    };

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(call.offer));
      const queued = [...pendingIceCandidatesRef.current];
      pendingIceCandidatesRef.current = [];
      for (const cand of queued) {
        await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => undefined);
      }

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await updateDoc(doc(db, 'calls', call.id), {
        status: 'CONNECTED',
        answer: { type: 'answer', sdp: answer.sdp || '' },
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      cleanupCallResources();
      setCallError(err instanceof Error ? err.message : 'Unable to answer call.');
    }
  };

  const handleDeclineCall = async () => {
    const call = activeCallRef.current;
    cleanupCallResources();
    setActiveCall(null);
    if (!call || !fbUser) return;
    try {
      await updateDoc(doc(db, 'calls', call.id), {
        status: 'DECLINED',
        endedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore
    }
  };

  const handleEndCall = async () => {
    const call = activeCallRef.current;
    cleanupCallResources();
    setActiveCall(null);
    if (call && userProfile) {
      const startedMs = Date.parse(call.createdAt);
      const durationSec = Number.isNaN(startedMs)
        ? 0
        : Math.max(1, Math.round((Date.now() - startedMs) / 1000));
      const peerName =
        call.callerUid === userProfile.uid ? call.calleeName : call.callerName;
      setEnterprise((prev) => ({
        ...prev,
        callHistory: [
          {
            id: call.id,
            scopeType: 'direct',
            scopeId: call.conversationId || call.calleeUid,
            title: peerName,
            callType: call.callType,
            initiatorUid: call.callerUid,
            participantUids: call.participantIds,
            status: 'ENDED',
            startedAt: call.createdAt,
            endedAt: new Date().toISOString(),
            durationSec,
          },
          ...prev.callHistory,
        ],
      }));
    }
    if (!call || !fbUser) return;
    try {
      await updateDoc(doc(db, 'calls', call.id), {
        status: 'ENDED',
        endedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore
    }
  };

  const handleToggleMute = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !isMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  };

  const handleToggleCamera = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextOff = !isCameraOff;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);
  };

  // --- Auth & Account Actions ---
  const handleGoogleSignIn = async () => {
    unlockAudio();
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogleNativeOrWeb(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '')
          : '';
      if (code === 'auth/web-storage-unsupported') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(mapAuthErrorMessage(redirectErr));
        }
      } else {
        setAuthError(mapAuthErrorMessage(err));
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleRedirectFallback = async () => {
    unlockAudio();
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      setAuthError(mapAuthErrorMessage(err));
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    cleanupCallResources();
    setActiveCall(null);
    if (fbUser) {
      try {
        await updateDoc(doc(db, 'presence', fbUser.uid), {
          online: false,
          lastSeenAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore
      }
      await Promise.all([signOut(auth), signOutNativeIfNeeded()]);
    } else {
      await signOutNativeIfNeeded();
    }
    enterpriseHydratedUidRef.current = null;
    setEnterprise(buildEmptyEnterpriseState());
    setWorkspaces([]);
    setActiveChannelId(null);
    setActiveThreadRootId(null);
    setIsDemoMode(false);
    setUserProfile(null);
    setActiveConvId(null);
    setConversations([]);
    setContacts([]);
    setDirectoryUsers([]);
    setContactRequests([]);
    setMessagesByConv({});
    setDismissedInviteTokens([]);
    serverUnreadByConvRef.current.clear();
    convSnapshotSeqRef.current.clear();
    resettingConvUnreadRef.current.clear();
    markingReadMsgIdsRef.current.clear();
  };

  const handleSelectConversation = (convId: string, targetMsgId?: string) => {
    unlockAudio();
    setActiveConvId(convId);
    setActiveChannelId(null);
    setActiveThreadRootId(null);
    setJumpToMessageId(targetMsgId || null);
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)),
    );
  };

  const handleSelectChannel = useCallback(
    (channelId: string) => {
      unlockAudio();
      setActiveChannelId(channelId);
      setActiveConvId(null);
      setActiveThreadRootId(null);
      if (userProfile) {
        setEnterprise((prev) => {
          const list = prev.channelMessages[channelId] || [];
          let changed = false;
          const updated = list.map((m) => {
            if (!m.seenByUids.includes(userProfile.uid)) {
              changed = true;
              return { ...m, seenByUids: [...m.seenByUids, userProfile.uid] };
            }
            return m;
          });
          if (!changed) return prev;
          return {
            ...prev,
            channelMessages: {
              ...prev.channelMessages,
              [channelId]: updated,
            },
          };
        });
      }
    },
    [userProfile],
  );

  const handleSyncContactEmail = async (
    rawEmail: string,
  ): Promise<{ ok: boolean; message: string }> => {
    const email = normalizeEmail(rawEmail);
    if (!isValidGmailOrEmail(email)) {
      return { ok: false, message: 'Enter a valid Gmail address.' };
    }
    if (userProfile && normalizeEmail(userProfile.email) === email) {
      return { ok: false, message: 'That is your own Gmail address.' };
    }

    if (fbUser) {
      try {
        const emailHash = await hashEmailForIndex(email);
        const idxSnap = await getDoc(doc(db, 'emailIndex', emailHash));
        if (!idxSnap.exists()) {
          return {
            ok: false,
            message: 'No ChatMe account found for that Gmail yet. Ask them to sign in once.',
          };
        }
        const idx = idxSnap.data();
        const contactUid = String(idx.uid);
        const contactName =
          String(idx.displayName || email.split('@')[0]).trim().slice(0, 80) || 'ChatMe Contact';
        const contactAbout = String(idx.about || '').slice(0, 160);
        const contactPhoto = String(idx.photoUrl || '').slice(0, 1024);
        const contactRef = doc(db, 'users', fbUser.uid, 'contacts', contactUid);
        const existingContact = await getDoc(contactRef);
        if (existingContact.exists()) {
          await updateDoc(contactRef, {
            displayName: contactName,
            email,
            about: contactAbout,
            photoUrl: contactPhoto,
          });
        } else {
          await setDoc(contactRef, {
            contactUid,
            displayName: contactName,
            email,
            about: contactAbout,
            photoUrl: contactPhoto,
            addedAt: serverTimestamp(),
          });
        }
        return { ok: true, message: `${contactName} added to Contacts.` };
      } catch (err) {
        console.error('Sync contact failed:', err);
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Unable to sync Gmail contact right now.',
        };
      }
    }

    const candidate = DEMO_DIRECTORY_CANDIDATES.find((c) => normalizeEmail(c.email) === email);
    const newContact: ContactItem = candidate || {
      contactUid: `demo_${email.replace(/[^a-z0-9]/g, '_').slice(0, 24)}`,
      displayName: email.split('@')[0].replace(/[._]/g, ' '),
      email,
      about: 'Synced via Gmail',
      photoUrl: '',
      online: true,
      lastSeenAt: new Date().toISOString(),
    };
    setContacts((prev) =>
      prev.some((c) => normalizeEmail(c.email) === email) ? prev : [newContact, ...prev],
    );
    return { ok: true, message: `${newContact.displayName} added to Contacts.` };
  };

  const handleSendContactRequest = async (
    target: DirectoryUser,
  ): Promise<{ ok: boolean; message: string }> => {
    if (!userProfile || target.uid === userProfile.uid) {
      return { ok: false, message: 'Cannot send a request to this user.' };
    }
    const reqId = makeDirectConversationId(userProfile.uid, target.uid);
    const participants = [userProfile.uid, target.uid].sort();

    const fromName = (userProfile.displayName || 'ChatMe User').trim().slice(0, 80) || 'ChatMe User';
    const fromAbout = (userProfile.about || '').slice(0, 160);
    const fromPhotoUrl = (userProfile.photoUrl || '').slice(0, 1024);
    const toName = (target.displayName || 'ChatMe User').trim().slice(0, 80) || 'ChatMe User';
    const toAbout = (target.about || '').slice(0, 160);
    const toPhotoUrl = (target.photoUrl || '').slice(0, 1024);

    if (fbUser) {
      try {
        const reqRef = doc(db, 'contactRequests', reqId);
        const existingSnap = await getDoc(reqRef);
        if (existingSnap.exists()) {
          const status = String(existingSnap.data().status || '');
          if (status === 'DECLINED') {
            await updateDoc(reqRef, {
              fromUid: userProfile.uid,
              toUid: target.uid,
              fromName,
              fromAbout,
              fromPhotoUrl,
              toName,
              toAbout,
              toPhotoUrl,
              status: 'PENDING',
              updatedAt: serverTimestamp(),
            });
            return { ok: true, message: `Request sent again to ${toName}.` };
          }
          if (status === 'ACCEPTED') {
            return { ok: true, message: `${toName} is already in your contacts.` };
          }
          return { ok: true, message: `Request already pending for ${toName}.` };
        }

        await setDoc(reqRef, {
          id: reqId,
          participantIds: participants,
          fromUid: userProfile.uid,
          toUid: target.uid,
          fromName,
          fromAbout,
          fromPhotoUrl,
          toName,
          toAbout,
          toPhotoUrl,
          status: 'PENDING',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return { ok: true, message: `Contact request sent to ${toName}.` };
      } catch (err) {
        console.error('Send contact request failed:', err);
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Failed to send contact request.',
        };
      }
    }

    const now = new Date().toISOString();
    setContactRequests((prev) => {
      const idx = prev.findIndex((r) => r.id === reqId);
      const nextReq: ContactRequestItem = {
        id: reqId,
        participantIds: participants,
        fromUid: userProfile.uid,
        toUid: target.uid,
        fromName,
        fromAbout,
        fromPhotoUrl,
        toName,
        toAbout,
        toPhotoUrl,
        status: 'PENDING',
        createdAt: idx >= 0 ? prev[idx].createdAt : now,
        updatedAt: now,
      };
      if (idx === -1) return [nextReq, ...prev];
      const copy = [...prev];
      copy[idx] = nextReq;
      return copy;
    });
    return { ok: true, message: `Contact request sent to ${toName}.` };
  };

  const handleRespondContactRequest = async (
    req: ContactRequestItem,
    accept: boolean,
  ): Promise<{ ok: boolean; message: string }> => {
    if (!userProfile) return { ok: false, message: 'Sign in required.' };

    const toName = (userProfile.displayName || 'ChatMe User').trim().slice(0, 80) || 'ChatMe User';
    const toAbout = (userProfile.about || '').slice(0, 160);
    const toPhotoUrl = (userProfile.photoUrl || '').slice(0, 1024);
    const fromName = (req.fromName || 'ChatMe Contact').trim().slice(0, 80) || 'ChatMe Contact';
    const fromAbout = (req.fromAbout || '').slice(0, 160);
    const fromPhotoUrl = (req.fromPhotoUrl || '').slice(0, 1024);

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'contactRequests', req.id), {
          status: accept ? 'ACCEPTED' : 'DECLINED',
          toName,
          toAbout,
          toPhotoUrl,
          updatedAt: serverTimestamp(),
        });
        if (accept) {
          const contactRef = doc(db, 'users', fbUser.uid, 'contacts', req.fromUid);
          const existingContact = await getDoc(contactRef);
          if (existingContact.exists()) {
            await updateDoc(contactRef, {
              displayName: fromName,
              about: fromAbout,
              photoUrl: fromPhotoUrl,
            });
          } else {
            await setDoc(contactRef, {
              contactUid: req.fromUid,
              displayName: fromName,
              about: fromAbout,
              photoUrl: fromPhotoUrl,
              addedAt: serverTimestamp(),
            });
          }
        }
        return {
          ok: true,
          message: accept ? `${fromName} added to Contacts.` : `Declined request from ${fromName}.`,
        };
      } catch (err) {
        console.error('Respond contact request failed:', err);
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Unable to update contact request.',
        };
      }
    }

    setContactRequests((prev) =>
      prev.map((r) =>
        r.id === req.id
          ? { ...r, status: accept ? 'ACCEPTED' : 'DECLINED', updatedAt: new Date().toISOString() }
          : r,
      ),
    );
    if (accept) {
      const candidate = DEMO_DIRECTORY_CANDIDATES.find((c) => c.contactUid === req.fromUid);
      const newContact: ContactItem = candidate || {
        contactUid: req.fromUid,
        displayName: fromName,
        email: '',
        about: fromAbout,
        photoUrl: fromPhotoUrl,
        online: true,
        lastSeenAt: new Date().toISOString(),
      };
      setContacts((prev) =>
        prev.some((c) => c.contactUid === newContact.contactUid) ? prev : [newContact, ...prev],
      );
    }
    return {
      ok: true,
      message: accept ? `${fromName} added to Contacts.` : `Declined request from ${fromName}.`,
    };
  };

  const handleCancelContactRequest = async (
    req: ContactRequestItem,
  ): Promise<{ ok: boolean; message: string }> => {
    if (fbUser) {
      try {
        await deleteDoc(doc(db, 'contactRequests', req.id));
        return { ok: true, message: `Canceled request to ${req.toName}.` };
      } catch (err) {
        console.error('Cancel contact request failed:', err);
        return {
          ok: false,
          message: err instanceof Error ? err.message : 'Unable to cancel contact request.',
        };
      }
    }
    setContactRequests((prev) => prev.filter((r) => r.id !== req.id));
    return { ok: true, message: `Canceled request to ${req.toName}.` };
  };

  const ensureConversationForPeer = useCallback(
    async (peer: {
      uid: string;
      displayName: string;
      email: string;
      photoUrl: string;
    }): Promise<string> => {
      if (!userProfile) throw new Error('User not signed in');
      const convId = makeDirectConversationId(userProfile.uid, peer.uid);

      if (fbUser) {
        if (!conversations.some((c) => c.id === convId)) {
          const convRef = doc(db, 'conversations', convId);
          const snap = await getDoc(convRef);
          if (!snap.exists()) {
            const sortedParticipants = [userProfile.uid, peer.uid].sort();
            await setDoc(convRef, {
              id: convId,
              type: 'DIRECT',
              participantIds: sortedParticipants,
              lastMessageText: '',
              lastMessageSenderId: '',
              createdBy: userProfile.uid,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
      } else {
        setConversations((prev) => {
          if (prev.some((c) => c.id === convId)) return prev;
          return [
            {
              id: convId,
              peerUid: peer.uid,
              peerName: peer.displayName,
              peerEmail: peer.email,
              peerPhotoUrl: peer.photoUrl,
              lastMessageText: '',
              lastMessageAt: new Date().toISOString(),
              lastMessageSenderId: '',
              unreadCount: 0,
              receivedCount: 0,
            },
            ...prev,
          ];
        });
      }
      return convId;
    },
    [userProfile, fbUser, conversations],
  );

  const handleStartChatWithContact = async (contact: ContactItem) => {
    unlockAudio();
    const convId = await ensureConversationForPeer({
      uid: contact.contactUid,
      displayName: contact.displayName,
      email: contact.email,
      photoUrl: contact.photoUrl,
    });
    setActiveConvId(convId);
    setActiveChannelId(null);
    setActiveThreadRootId(null);
    setActiveTab('chats');
  };

  const handleSaveProfile = async (
    updates: Partial<UserProfile>,
    nextDiscoverable: boolean,
  ) => {
    if (!userProfile) return;
    const nextProfile: UserProfile = {
      ...userProfile,
      ...updates,
      displayName: (updates.displayName ?? userProfile.displayName).trim().slice(0, 80) || 'ChatMe User',
      about: (updates.about ?? userProfile.about).slice(0, 160),
      photoUrl: (updates.photoUrl ?? userProfile.photoUrl).slice(0, 1024),
    };
    setUserProfile(nextProfile);
    setDiscoverable(nextDiscoverable);

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'users', fbUser.uid), {
          displayName: nextProfile.displayName,
          about: nextProfile.about,
          privacyLastSeen: nextProfile.privacyLastSeen,
          privacyReadReceipts: nextProfile.privacyReadReceipts,
          updatedAt: serverTimestamp(),
        });

        const dirRef = doc(db, 'directory', fbUser.uid);
        const dirSnap = await getDoc(dirRef);
        if (dirSnap.exists()) {
          await updateDoc(dirRef, {
            displayName: nextProfile.displayName,
            about: nextProfile.about,
            discoverable: nextDiscoverable,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(dirRef, {
            uid: fbUser.uid,
            displayName: nextProfile.displayName,
            about: nextProfile.about,
            photoUrl: nextProfile.photoUrl,
            discoverable: nextDiscoverable,
            updatedAt: serverTimestamp(),
          });
        }

        const emailHash = await hashEmailForIndex(nextProfile.email);
        const idxRef = doc(db, 'emailIndex', emailHash);
        const idxSnap = await getDoc(idxRef);
        if (idxSnap.exists()) {
          await updateDoc(idxRef, {
            displayName: nextProfile.displayName,
            about: nextProfile.about,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(idxRef, {
            uid: fbUser.uid,
            displayName: nextProfile.displayName,
            about: nextProfile.about,
            photoUrl: nextProfile.photoUrl,
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}`);
      }
    }
  };

  const handleTogglePush = async () => {
    const perm = await requestOutsideNotificationPermission();
    const granted = perm === 'granted';
    setPushEnabled(granted);
    if (granted) {
      void showOutsideNotification({
        title: 'ChatMe Notifications Enabled',
        body: 'You will now receive outside alerts for voice calls, video calls, and messages.',
        tag: 'chatme-notif-enabled',
      });
    }
  };

  const appendAuditLog = useCallback(
    (action: string, targetLabel: string, details: string) => {
      if (!userProfile) return;
      setEnterprise((prev) => ({
        ...prev,
        auditLogs: [
          {
            id: makeClientId('audit'),
            workspaceId: prev.workspace?.id || 'personal',
            actorUid: userProfile.uid,
            actorName: userProfile.displayName,
            action,
            targetLabel,
            details,
            createdAt: new Date().toISOString(),
          },
          ...prev.auditLogs,
        ],
      }));
    },
    [userProfile],
  );

  const postChannelMessage = useCallback(
    (
      channelId: string,
      body: string,
      extra?: {
        parentMessageId?: string;
        isBot?: boolean;
        botButtons?: BotInteractiveButton[];
        urgency?: MessageUrgency;
      },
    ) => {
      if (!userProfile) return;
      const nowIso = new Date().toISOString();
      const msgId = makeClientId('cmsg');
      const wsId = enterprise.workspace?.id || 'personal';
      const ch = enterprise.channels.find((c) => c.id === channelId);
      const me = enterprise.members.find((m) => m.uid === userProfile.uid);
      if (effectiveOffline && !extra?.isBot) {
        const queuedId = makeClientId('oq');
        setOfflineQueue((prev) =>
          enqueueOfflineItem(prev, {
            clientId: queuedId,
            kind: 'channel_message',
            label: `Message in #${ch?.name || 'channel'}`,
            summary: body.trim().slice(0, 140),
            channelId,
            payload: {
              channelId,
              body,
              parentMessageId: extra?.parentMessageId,
              urgency: extra?.urgency,
            },
            createdAt: nowIso,
          }),
        );
        return;
      }
      const expiresAt = ch
        ? computeDisappearingExpiryIso(ch.disappearingTtlSec, nowIso)
        : undefined;
      const effectiveUrgency = extra?.urgency && extra.urgency !== 'normal' ? extra.urgency : undefined;
      const nextMsg: ChannelMessage = {
        id: msgId,
        channelId,
        workspaceId: wsId,
        senderUid: extra?.isBot ? 'chatme_bot' : userProfile.uid,
        senderName: extra?.isBot ? 'ChatMe Workflow Bot' : userProfile.displayName,
        senderRole: extra?.isBot ? undefined : me?.role,
        body,
        parentMessageId: extra?.parentMessageId,
        seenByUids: [userProfile.uid],
        isBot: extra?.isBot,
        botButtons: extra?.botButtons,
        urgency: effectiveUrgency,
        expiresAt,
        createdAt: nowIso,
      };
      setEnterprise((prev) => ({
        ...prev,
        channelMessages: {
          ...prev.channelMessages,
          [channelId]: [...(prev.channelMessages[channelId] || []), nextMsg],
        },
      }));

      if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
        void setDoc(doc(db, 'workspaces', wsId, 'channelMessages', msgId), {
          id: msgId,
          channelId,
          workspaceId: wsId,
          // Keep senderUid bound to the signed-in user to satisfy Firestore identity rules
          senderUid: fbUser.uid,
          senderName: (extra?.isBot ? 'ChatMe Workflow Bot' : userProfile.displayName).slice(0, 80),
          ...(!extra?.isBot && me?.role ? { senderRole: me.role } : {}),
          body: body.slice(0, 4000),
          ...(extra?.parentMessageId ? { parentMessageId: extra.parentMessageId } : {}),
          seenByUids: [fbUser.uid],
          ...(extra?.isBot ? { isBot: true } : {}),
          ...(extra?.botButtons && extra.botButtons.length > 0
            ? { botButtons: extra.botButtons.slice(0, 6) }
            : {}),
          ...(effectiveUrgency ? { urgency: effectiveUrgency } : {}),
          ...(expiresAt ? { expiresAt: Timestamp.fromDate(new Date(expiresAt)) } : {}),
          createdAt: serverTimestamp(),
        }).catch((err: unknown) => {
          const detail = err instanceof Error ? err.message : 'Check your connection or Firestore rules.';
          setComplianceBanner(`Team chat send error: ${detail}`);
        });
      }
    },
    [userProfile, enterprise.workspace, enterprise.channels, enterprise.members, isDemoMode, fbUser, effectiveOffline],
  );

  // Flush queued Bad Network Mode items automatically when connectivity returns
  const flushOfflineWorkQueue = useCallback(() => {
    if (effectiveOffline || offlineQueue.length === 0) return;
    const snapshot = [...offlineQueue];
    setOfflineQueue([]);
    for (const item of snapshot) {
      if (item.kind === 'channel_message') {
        const channelId = String(item.payload.channelId || item.channelId || '');
        const body = String(item.payload.body || '');
        if (channelId && body) {
          postChannelMessage(channelId, body, {
            parentMessageId:
              typeof item.payload.parentMessageId === 'string'
                ? item.payload.parentMessageId
                : undefined,
            urgency:
              item.payload.urgency === 'urgent' || item.payload.urgency === 'safety'
                ? item.payload.urgency
                : undefined,
          });
        }
      }
    }
    appendAuditLog(
      'network.queue.synced',
      `${snapshot.length} queued action${snapshot.length === 1 ? '' : 's'}`,
      'Flushed offline queue after reconnecting',
    );
  }, [effectiveOffline, offlineQueue, postChannelMessage]);

  useEffect(() => {
    if (!effectiveOffline && offlineQueue.length > 0) {
      flushOfflineWorkQueue();
    }
  }, [effectiveOffline, offlineQueue.length, flushOfflineWorkQueue]);

  const runSlashCommandInChannel = useCallback(
    (channelId: string, rawBody: string): boolean => {
      if (!userProfile) return false;
      const parsed = parseSlashCommand(rawBody);
      if (!parsed) return false;
      const nowIso = new Date().toISOString();

      if (parsed.kind === 'help') {
        postChannelMessage(
          channelId,
          'Available bot commands:\n• /task [title] — Create a task & post status button\n• /approve [subject] — Start a sign-off approval with audit trail\n• /remind [condition] — Create a follow-up reminder\n• /meet [title] — Schedule a channel meeting with RSVP\n• /summary — Open AI Catch-Up Summary',
          {
            isBot: true,
            botButtons: [
              { id: makeClientId('btn'), label: 'Open Work Hub', action: 'open_workhub' },
            ],
          },
        );
        return true;
      }

      if (parsed.kind === 'summary') {
        const ch = enterprise.channels.find((c) => c.id === channelId);
        setAiSummaryTarget({
          kind: 'channel',
          id: channelId,
          name: `#${ch?.name || 'channel'}`,
        });
        return true;
      }

      if (parsed.kind === 'task') {
        const taskId = makeClientId('task');
        const assignee = enterprise.members[0];
        const targetWsId = enterprise.workspace?.id || 'personal';
        const dueDate = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
        setEnterprise((prev) => ({
          ...prev,
          tasks: [
            {
              id: taskId,
              workspaceId: targetWsId,
              channelId,
              title: parsed.title,
              description: 'Created via /task slash command.',
              assigneeUid: assignee?.uid || userProfile.uid,
              assigneeName: assignee?.displayName || userProfile.displayName,
              createdByUid: userProfile.uid,
              dueDate,
              priority: 'medium',
              status: 'todo',
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            ...prev.tasks,
          ],
        }));
        if (!isDemoMode && fbUser && fbUser.emailVerified && targetWsId !== 'personal') {
          void setDoc(doc(db, 'workspaces', targetWsId, 'tasks', taskId), {
            id: taskId,
            workspaceId: targetWsId,
            channelId,
            title: parsed.title.slice(0, 160),
            description: 'Created via /task slash command.',
            assigneeUid: assignee?.uid || fbUser.uid,
            assigneeName: (assignee?.displayName || userProfile.displayName).slice(0, 80),
            priority: 'medium',
            status: 'todo',
            dueDate,
            createdByUid: fbUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }
        postChannelMessage(channelId, `Task created: "${parsed.title}" (Status: To Do).`, {
          isBot: true,
          botButtons: [
            { id: makeClientId('btn'), label: 'Mark Task Done', action: 'complete_task', targetId: taskId },
            { id: makeClientId('btn'), label: 'Open Work Hub', action: 'open_workhub' },
          ],
        });
        appendAuditLog('task.created', parsed.title, 'Created via /task command');
        return true;
      }

      if (parsed.kind === 'approve') {
        const apprId = makeClientId('appr');
        const approver = enterprise.members[0];
        const targetWsId = enterprise.workspace?.id || 'personal';
        const reqEntry = {
          id: makeClientId('aud'),
          actorUid: userProfile.uid,
          actorName: userProfile.displayName,
          action: 'requested' as const,
          timestamp: nowIso,
        };
        setEnterprise((prev) => ({
          ...prev,
          approvals: [
            {
              id: apprId,
              workspaceId: targetWsId,
              channelId,
              subject: parsed.subject,
              details: 'Requested via /approve slash command.',
              requesterUid: userProfile.uid,
              requesterName: userProfile.displayName,
              approverUid: approver?.uid || userProfile.uid,
              approverName: approver?.displayName || userProfile.displayName,
              status: 'pending',
              auditTrail: [reqEntry],
              createdAt: nowIso,
              updatedAt: nowIso,
            },
            ...prev.approvals,
          ],
        }));
        if (!isDemoMode && fbUser && fbUser.emailVerified && targetWsId !== 'personal') {
          void setDoc(doc(db, 'workspaces', targetWsId, 'approvals', apprId), {
            id: apprId,
            workspaceId: targetWsId,
            channelId,
            subject: parsed.subject.slice(0, 160),
            details: 'Requested via /approve slash command.',
            requesterUid: fbUser.uid,
            requesterName: userProfile.displayName.slice(0, 80),
            approverUid: approver?.uid || fbUser.uid,
            approverName: (approver?.displayName || userProfile.displayName).slice(0, 80),
            status: 'pending',
            auditTrail: [reqEntry],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }
        postChannelMessage(channelId, `Approval requested: "${parsed.subject}".`, {
          isBot: true,
          botButtons: [
            { id: makeClientId('btn'), label: 'Approve', action: 'approve_item', targetId: apprId },
            { id: makeClientId('btn'), label: 'Reject', action: 'reject_item', targetId: apprId },
          ],
        });
        appendAuditLog('approval.requested', parsed.subject, 'Created via /approve command');
        return true;
      }

      if (parsed.kind === 'remind') {
        const ch = enterprise.channels.find((c) => c.id === channelId);
        setEnterprise((prev) => ({
          ...prev,
          reminders: [
            {
              id: makeClientId('rem'),
              targetType: 'channel',
              targetId: channelId,
              targetLabel: `#${ch?.name || 'channel'}`,
              messageSnippet: parsed.condition,
              ownerUid: userProfile.uid,
              conditionText: parsed.condition,
              remindAtIso: new Date(Date.now() + 24 * 3600_000).toISOString(),
              status: 'pending',
              createdAt: nowIso,
            },
            ...prev.reminders,
          ],
        }));
        postChannelMessage(channelId, `Follow-up reminder scheduled: "${parsed.condition}".`, {
          isBot: true,
          botButtons: [{ id: makeClientId('btn'), label: 'View Reminders', action: 'open_workhub' }],
        });
        return true;
      }

      if (parsed.kind === 'meet') {
        const meetId = makeClientId('meet');
        const targetWsId = enterprise.workspace?.id || 'personal';
        const startIso = new Date(Date.now() + 3600_000).toISOString();
        const endIso = new Date(Date.now() + 7200_000).toISOString();
        const newMeeting: MeetingItem = {
          id: meetId,
          workspaceId: targetWsId,
          channelId,
          title: parsed.title,
          agenda: 'Scheduled directly from channel chat.',
          startIso,
          endIso,
          organizerUid: userProfile.uid,
          organizerName: userProfile.displayName,
          rsvps: { [userProfile.uid]: 'going' },
          notes: '',
          actionItems: [],
          postedSummaryToChannel: false,
          createdAt: nowIso,
        };
        setEnterprise((prev) => ({
          ...prev,
          meetings: [newMeeting, ...prev.meetings],
        }));
        if (!isDemoMode && fbUser && fbUser.emailVerified && targetWsId !== 'personal') {
          const chTeamId = enterprise.channels.find((c) => c.id === channelId)?.teamId;
          publishTeamLiveEvent({ kind: 'meeting', meeting: newMeeting, teamId: chTeamId }, chTeamId);
          void setDoc(doc(db, 'workspaces', targetWsId, 'meetings', meetId), {
            id: meetId,
            workspaceId: targetWsId,
            channelId,
            title: parsed.title.slice(0, 160),
            agenda: 'Scheduled directly from channel chat.',
            startIso,
            endIso,
            organizerUid: fbUser.uid,
            organizerName: userProfile.displayName.slice(0, 80),
            rsvps: { [fbUser.uid]: 'going' },
            notes: '',
            actionItems: [],
            postedSummaryToChannel: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch((err: unknown) => {
            console.warn('[Meetings] /meet setDoc error:', err);
          });
        } else {
          broadcastTeamDemo({ type: 'meeting_add', wsId: targetWsId, meeting: newMeeting });
        }
        postChannelMessage(
          channelId,
          `Meeting scheduled: "${parsed.title}" for ${new Date(startIso).toLocaleString()}.`,
          {
            isBot: true,
            botButtons: [
              { id: makeClientId('btn'), label: 'RSVP Going', action: 'rsvp_going', targetId: meetId },
              { id: makeClientId('btn'), label: 'Open Meetings', action: 'open_workhub' },
            ],
          },
        );
        return true;
      }

      return false;
    },
    [userProfile, enterprise.workspace, enterprise.channels, enterprise.members, postChannelMessage, appendAuditLog, isDemoMode, fbUser],
  );

  // Background ticker: deliver due scheduled messages, trigger due follow-up reminders & expire guests
  useEffect(() => {
    if (!userProfile) return;
    const tick = () => {
      const nowMs = Date.now();
      setEnterprise((prev) => {
        const dueSched = getDueScheduledMessages(prev.scheduledMessages, nowMs);
        const dueRem = getDueFollowUpReminders(prev.reminders, nowMs);
        const expiredGuests = prev.members.filter(
          (m) => m.status === 'active' && !isMemberAccessActive(m, nowMs),
        );
        if (dueSched.length === 0 && dueRem.length === 0 && expiredGuests.length === 0) {
          return prev;
        }

        const nextChannelMsgs = { ...prev.channelMessages };
        for (const s of dueSched) {
          if (s.targetType === 'channel') {
            nextChannelMsgs[s.targetId] = [
              ...(nextChannelMsgs[s.targetId] || []),
              {
                id: makeClientId('cmsg'),
                channelId: s.targetId,
                workspaceId: prev.workspace?.id || 'personal',
                senderUid: userProfile.uid,
                senderName: userProfile.displayName,
                body: s.body,
                seenByUids: [userProfile.uid],
                createdAt: new Date(nowMs).toISOString(),
              },
            ];
          }
        }

        return {
          ...prev,
          channelMessages: nextChannelMsgs,
          scheduledMessages: prev.scheduledMessages.map((s) =>
            dueSched.some((d) => d.id === s.id) ? { ...s, status: 'sent' } : s,
          ),
          reminders: prev.reminders.map((r) =>
            dueRem.some((d) => d.id === r.id) ? { ...r, status: 'triggered' } : r,
          ),
          members: prev.members.map((m) =>
            expiredGuests.some((g) => g.uid === m.uid) ? { ...m, status: 'expired' } : m,
          ),
        };
      });
    };

    const timer = setInterval(tick, 10_000);
    return () => clearInterval(timer);
  }, [userProfile]);

  const dispatchMessageToConversation = useCallback(
    async (
      targetConvId: string,
      recipientUid: string,
      payload: {
        body: string;
        media?: PreparedMediaPayload;
        replyTo?: ReplySnapshot;
        forwarded?: boolean;
        scheduleAtIso?: string;
      },
    ) => {
      if (!userProfile) return;

      // Handle scheduled message queuing
      if (payload.scheduleAtIso && Date.parse(payload.scheduleAtIso) > Date.now()) {
        const peerName =
          conversations.find((c) => c.id === targetConvId)?.peerName || 'Direct Chat';
        setEnterprise((prev) => ({
          ...prev,
          scheduledMessages: [
            {
              id: makeClientId('sched'),
              targetType: 'conversation',
              targetId: targetConvId,
              targetName: peerName,
              senderUid: userProfile.uid,
              body: payload.body,
              sendAtIso: payload.scheduleAtIso!,
              status: 'scheduled',
              createdAt: new Date().toISOString(),
            },
            ...prev.scheduledMessages,
          ],
        }));
        return;
      }

      const clientMsgId = makeClientId('msg');
      const attachmentId = payload.media ? makeClientId('att') : undefined;
      const nowIso = new Date().toISOString();
      const msgType = payload.media ? payload.media.type : 'TEXT';

      if (attachmentId && payload.media?.dataUrl) {
        attachmentCacheRef.current[attachmentId] = payload.media.dataUrl;
      }

      // E2EE encryption for 1-to-1 text when enabled
      const isE2ee = Boolean(enterprise.e2eeEnabledByConv[targetConvId]) && msgType === 'TEXT';
      let wireBody = payload.body;
      let encryptionVersion: 0 | 1 = 0;
      if (isE2ee && identityKeys && payload.body.trim()) {
        try {
          wireBody = await encryptDirectMessage(
            payload.body,
            identityKeys.privateKeyJwk,
            identityKeys.publicKeyJwk,
            identityKeys.publicKeyJwk,
          );
          encryptionVersion = 1;
          setDecryptedByMsgId((prev) => ({ ...prev, [clientMsgId]: payload.body }));
        } catch {
          wireBody = payload.body;
          encryptionVersion = 0;
        }
      }

      const ttlSec = enterprise.disappearingTtlByConv[targetConvId] || 0;
      const expiresAt = computeDisappearingExpiryIso(ttlSec, nowIso);

      const optimisticMsg: ChatMessage = {
        id: clientMsgId,
        clientMsgId,
        conversationId: targetConvId,
        senderId: userProfile.uid,
        senderDeviceId: deviceId,
        type: msgType,
        body: wireBody,
        attachmentId,
        mediaName: payload.media?.fileName,
        mediaMime: payload.media?.mimeType,
        mediaSize: payload.media?.compressedBytes,
        mediaOriginalSize: payload.media?.originalBytes,
        mediaDurationSec: payload.media?.durationSec,
        mediaDataUrl: payload.media?.dataUrl,
        replyTo: payload.replyTo,
        forwarded: payload.forwarded,
        encryptionVersion,
        expiresAt,
        status: 'PENDING',
        createdAt: nowIso,
      };

      setMessagesByConv((prev) => ({
        ...prev,
        [targetConvId]: upsertChatMessage(prev[targetConvId] || [], optimisticMsg),
      }));

      const preview =
        encryptionVersion === 1
          ? 'End-to-end encrypted message'
          : formatMessagePreview({
              ...optimisticMsg,
              body: payload.body,
            });
      setConversations((prev) =>
        prev
          .map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  lastMessageText: preview,
                  lastMessageAt: nowIso,
                  lastMessageSenderId: userProfile.uid,
                }
              : c,
          )
          .sort((a, b) => b.lastMessageAt.localeCompare(a.lastMessageAt)),
      );

      setOutboxQueue((prev) =>
        enqueueOutbox(prev, {
          clientMsgId,
          conversationId: targetConvId,
          recipientUid,
          type: msgType,
          body: wireBody,
          attachmentId,
          mediaName: payload.media?.fileName,
          mediaMime: payload.media?.mimeType,
          mediaSize: payload.media?.compressedBytes,
          mediaOriginalSize: payload.media?.originalBytes,
          mediaDurationSec: payload.media?.durationSec,
          mediaDataUrl: payload.media?.dataUrl,
          replyTo: payload.replyTo,
          forwarded: payload.forwarded,
          encryptionVersion,
          expiresAt,
          createdAt: nowIso,
          attempts: 0,
          nextRetryAt: Date.now(),
        }),
      );

      if (isDemoMode && !effectiveOffline && !payload.forwarded) {
        const peer = contacts.find((c) => c.contactUid === recipientUid);
        if (peer?.online && msgType === 'TEXT' && payload.body.trim()) {
          const focusEval = evaluateFocusRouting(enterprise.focusMode, recipientUid);
          setTimeout(() => {
            setTypingByConv((prev) => ({ ...prev, [targetConvId]: true }));
          }, 800);
          setTimeout(() => {
            setTypingByConv((prev) => ({ ...prev, [targetConvId]: false }));
            const replyTime = new Date().toISOString();
            const replyPlain = `Got it: "${payload.body.slice(0, 60)}" — received clearly on ChatMe!`;
            const replyMsg: ChatMessage = {
              id: makeClientId('reply'),
              clientMsgId: makeClientId('reply'),
              conversationId: targetConvId,
              senderId: recipientUid,
              senderDeviceId: 'peer',
              type: 'TEXT',
              body: replyPlain,
              encryptionVersion: encryptionVersion,
              expiresAt: computeDisappearingExpiryIso(ttlSec, replyTime),
              status: activeConvIdRef.current === targetConvId ? 'READ' : 'DELIVERED',
              createdAt: replyTime,
              deliveredAt: replyTime,
              readAt: activeConvIdRef.current === targetConvId ? replyTime : undefined,
            };
            if (soundEnabledRef.current && focusEval.allowNotification) {
              playMessageSound();
            }
            setMessagesByConv((prev) => ({
              ...prev,
              [targetConvId]: upsertChatMessage(prev[targetConvId] || [], replyMsg),
            }));
            setConversations((prev) =>
              prev.map((c) =>
                c.id === targetConvId
                  ? {
                      ...c,
                      lastMessageText: replyMsg.body,
                      lastMessageAt: replyTime,
                      lastMessageSenderId: recipientUid,
                      unreadCount:
                        activeConvIdRef.current === targetConvId ? 0 : (c.unreadCount || 0) + 1,
                      receivedCount: (c.receivedCount || 0) + 1,
                    }
                  : c,
              ),
            );
          }, 1700);
        }
      }
    },
    [
      userProfile,
      deviceId,
      isDemoMode,
      effectiveOffline,
      contacts,
      conversations,
      enterprise.e2eeEnabledByConv,
      enterprise.disappearingTtlByConv,
      enterprise.focusMode,
      identityKeys,
    ],
  );

  const handleSendMessage = async (payload: {
    body: string;
    media?: PreparedMediaPayload;
    replyTo?: ReplySnapshot;
    scheduleAtIso?: string;
  }) => {
    if (!activeConversation) return;
    await dispatchMessageToConversation(activeConversation.id, activeConversation.peerUid, payload);
  };

  const handleEditMessage = async (msg: ChatMessage, newBody: string) => {
    const trimmed = newBody.trim();
    if (!trimmed || msg.deletedForEveryone) return;
    const nowIso = new Date().toISOString();

    setMessagesByConv((prev) => ({
      ...prev,
      [msg.conversationId]: (prev[msg.conversationId] || []).map((m) =>
        m.id === msg.id ? { ...m, body: trimmed, editedAt: nowIso } : m,
      ),
    }));

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'conversations', msg.conversationId, 'messages', msg.id), {
          body: trimmed,
          editedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `conversations/${msg.conversationId}/messages/${msg.id}`,
        );
      }
    }
  };

  const handleDeleteForMe = async (msg: ChatMessage) => {
    if (!userProfile) return;
    const check = canDeleteMessageUnderCompliance(enterprise.workspace);
    if (!check.allowed) {
      setComplianceBanner(check.reason || 'Deletion blocked by Legal Hold.');
      return;
    }
    const nextDeletedFor = Array.from(new Set([...(msg.deletedFor || []), userProfile.uid]));

    setMessagesByConv((prev) => ({
      ...prev,
      [msg.conversationId]: (prev[msg.conversationId] || []).map((m) =>
        m.id === msg.id ? { ...m, deletedFor: nextDeletedFor } : m,
      ),
    }));

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'conversations', msg.conversationId, 'messages', msg.id), {
          deletedFor: nextDeletedFor,
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `conversations/${msg.conversationId}/messages/${msg.id}`,
        );
      }
    }
  };

  const handleDeleteForEveryone = async (msg: ChatMessage) => {
    if (!userProfile || msg.senderId !== userProfile.uid) return;
    const check = canDeleteMessageUnderCompliance(enterprise.workspace);
    if (!check.allowed) {
      setComplianceBanner(check.reason || 'Deletion blocked by Legal Hold.');
      return;
    }
    const nowIso = new Date().toISOString();

    setMessagesByConv((prev) => ({
      ...prev,
      [msg.conversationId]: (prev[msg.conversationId] || []).map((m) =>
        m.id === msg.id
          ? {
              ...m,
              deletedForEveryone: true,
              body: '',
              mediaDataUrl: undefined,
              editedAt: nowIso,
            }
          : m,
      ),
    }));

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'conversations', msg.conversationId, 'messages', msg.id), {
          deletedForEveryone: true,
          body: '',
          editedAt: serverTimestamp(),
        });
        if (msg.attachmentId) {
          await deleteDoc(
            doc(db, 'conversations', msg.conversationId, 'attachments', msg.attachmentId),
          ).catch(() => undefined);
        }
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `conversations/${msg.conversationId}/messages/${msg.id}`,
        );
      }
    }
  };

  const handleToggleReaction = async (msg: ChatMessage, emoji: string) => {
    if (!userProfile || msg.deletedForEveryone) return;
    const nextReactions = toggleReactionMap(msg.reactions, userProfile.uid, emoji);

    setMessagesByConv((prev) => ({
      ...prev,
      [msg.conversationId]: (prev[msg.conversationId] || []).map((m) =>
        m.id === msg.id ? { ...m, reactions: nextReactions } : m,
      ),
    }));

    if (fbUser) {
      try {
        await updateDoc(doc(db, 'conversations', msg.conversationId, 'messages', msg.id), {
          reactions: nextReactions,
        });
      } catch (err) {
        handleFirestoreError(
          err,
          OperationType.UPDATE,
          `conversations/${msg.conversationId}/messages/${msg.id}`,
        );
      }
    }
  };

  const handleConfirmForward = async (targetUids: string[]) => {
    if (!forwardingMessage || targetUids.length === 0) return;

    const mediaPayload: PreparedMediaPayload | undefined =
      forwardingMessage.type !== 'TEXT' && forwardingMessage.mediaDataUrl
        ? {
            type: forwardingMessage.type,
            dataUrl: forwardingMessage.mediaDataUrl,
            mimeType: forwardingMessage.mediaMime || 'application/octet-stream',
            fileName: forwardingMessage.mediaName || 'forwarded-file',
            compressedBytes: forwardingMessage.mediaSize || forwardingMessage.mediaDataUrl.length,
            originalBytes:
              forwardingMessage.mediaOriginalSize ||
              forwardingMessage.mediaSize ||
              forwardingMessage.mediaDataUrl.length,
            durationSec: forwardingMessage.mediaDurationSec,
          }
        : undefined;

    for (const targetUid of targetUids) {
      const contact = contacts.find((c) => c.contactUid === targetUid);
      const dir = directoryUsers.find((d) => d.uid === targetUid);
      const convId = await ensureConversationForPeer({
        uid: targetUid,
        displayName: contact?.displayName || dir?.displayName || 'ChatMe Contact',
        email: contact?.email || '',
        photoUrl: contact?.photoUrl || dir?.photoUrl || '',
      });
      await dispatchMessageToConversation(convId, targetUid, {
        body: forwardingMessage.body,
        media: mediaPayload,
        forwarded: true,
      });
    }
    if (targetUids.length === 1 && userProfile) {
      setActiveConvId(makeDirectConversationId(userProfile.uid, targetUids[0]));
      setActiveTab('chats');
    }
  };

  // Transition-only typing updates to Firestore (never writes on every keystroke)
  const handleTypingChange = (isTyping: boolean) => {
    if (!fbUser || !activeConversation || effectiveOffline) return;
    if (lastTypingStateRef.current === isTyping) return;
    lastTypingStateRef.current = isTyping;

    const typingRef = doc(db, 'conversations', activeConversation.id, 'typing', fbUser.uid);
    void setDoc(typingRef, {
      uid: fbUser.uid,
      isTyping,
      updatedAt: serverTimestamp(),
    }).catch(() => undefined);
  };

  const activeChannel = useMemo(
    () => enterprise.channels.find((c) => c.id === activeChannelId) || null,
    [enterprise.channels, activeChannelId],
  );
  const currentWorkspaceMember = useMemo(
    () =>
      userProfile
        ? enterprise.members.find((m) => m.uid === userProfile.uid)
        : undefined,
    [enterprise.members, userProfile],
  );
  const aiSummaryMessages = useMemo(() => {
    if (!aiSummaryTarget || !userProfile) return [];
    if (aiSummaryTarget.kind === 'channel') {
      return (enterprise.channelMessages[aiSummaryTarget.id] || [])
        .filter((m) => !m.deletedAt)
        .map((m) => ({
          senderName: m.senderName,
          body: m.body,
          createdAt: m.createdAt,
        }));
    }
    const msgs = messagesByConv[aiSummaryTarget.id] || [];
    const conv = enrichedConversations.find((c) => c.id === aiSummaryTarget.id);
    return msgs
      .filter((m) => !m.deletedForEveryone)
      .map((m) => ({
        senderName:
          m.senderId === userProfile.uid ? userProfile.displayName : conv?.peerName || 'Contact',
        body: m.encryptionVersion === 1 && decryptedByMsgId[m.id] ? decryptedByMsgId[m.id] : m.body,
        createdAt: m.createdAt,
      }));
  }, [
    aiSummaryTarget,
    enterprise.channelMessages,
    messagesByConv,
    enrichedConversations,
    userProfile,
    decryptedByMsgId,
  ]);

  const activeWorkspaceId = enterprise.workspace?.id || null;
  const workspaceChannels = useMemo(
    () =>
      activeWorkspaceId
        ? enterprise.channels.filter((c) => c.workspaceId === activeWorkspaceId)
        : [],
    [enterprise.channels, activeWorkspaceId],
  );
  const scopedTasks = useMemo(
    () =>
      enterprise.tasks.filter((t) =>
        activeWorkspaceId
          ? t.workspaceId === activeWorkspaceId || t.workspaceId === 'personal'
          : t.workspaceId === 'personal',
      ),
    [enterprise.tasks, activeWorkspaceId],
  );
  const scopedApprovals = useMemo(
    () =>
      enterprise.approvals.filter((a) =>
        activeWorkspaceId
          ? a.workspaceId === activeWorkspaceId || a.workspaceId === 'personal'
          : a.workspaceId === 'personal',
      ),
    [enterprise.approvals, activeWorkspaceId],
  );
  const scopedDocuments = useMemo(
    () =>
      enterprise.documents.filter((d) =>
        activeWorkspaceId
          ? d.workspaceId === activeWorkspaceId || d.workspaceId === 'personal'
          : d.workspaceId === 'personal',
      ),
    [enterprise.documents, activeWorkspaceId],
  );
  const scopedMeetings = useMemo(
    () =>
      enterprise.meetings.filter((m) =>
        activeWorkspaceId
          ? m.workspaceId === activeWorkspaceId || m.workspaceId === 'personal'
          : m.workspaceId === 'personal',
      ),
    [enterprise.meetings, activeWorkspaceId],
  );

  const activeWsIdForHub = enterprise.workspace?.id;

  useEffect(() => {
    activeWsIdForHubRef.current = activeWsIdForHub;
  }, [activeWsIdForHub]);

  useEffect(() => {
    activeLiveCallIdRef.current = activeLiveCallId;
  }, [activeLiveCallId]);

  useEffect(() => {
    userProfileUidRef.current = userProfile?.uid || null;
  }, [userProfile?.uid]);

  useEffect(() => {
    if (!activeWsIdForHub) {
      setTeamHubStore({ standups: [], polls: [], decisions: [] });
      setTeamAlerts([]);
      setLiveTeamCalls([]);
      return;
    }
    try {
      const raw = localStorage.getItem(`chatme_team_hub_${activeWsIdForHub}`);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          standups?: TeamStandupEntry[];
          polls?: TeamPoll[];
          decisions?: TeamDecision[];
          alerts?: TeamActivityAlert[];
        };
        setTeamHubStore({
          standups: Array.isArray(parsed.standups) ? parsed.standups : [],
          polls: Array.isArray(parsed.polls) ? parsed.polls : [],
          decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
        });
        if (isDemoMode) {
          setTeamAlerts(Array.isArray(parsed.alerts) ? parsed.alerts : []);
        }
      } else {
        setTeamHubStore({ standups: [], polls: [], decisions: [] });
        if (isDemoMode) setTeamAlerts([]);
      }
    } catch {
      setTeamHubStore({ standups: [], polls: [], decisions: [] });
      if (isDemoMode) setTeamAlerts([]);
    }
  }, [activeWsIdForHub, isDemoMode]);

  useEffect(() => {
    if (!isDemoMode || typeof BroadcastChannel === 'undefined') return;
    const bc = new BroadcastChannel('chatme_team_live');
    teamBcRef.current = bc;
    bc.onmessage = (evt: MessageEvent) => {
      const msg = evt.data as
        | { type: 'call_upsert'; wsId: string; call: LiveTeamCallDoc }
        | { type: 'standup_add'; wsId: string; entry: TeamStandupEntry }
        | { type: 'poll_add'; wsId: string; poll: TeamPoll }
        | { type: 'poll_vote'; wsId: string; poll: TeamPoll }
        | { type: 'decision_add'; wsId: string; decision: TeamDecision }
        | { type: 'meeting_room_state'; wsId: string; callId: string; state: MeetingRoomLiveState }
        | { type: 'meeting_signal'; wsId: string; signal: MeetingSignalEnvelope }
        | { type: 'alert_add'; wsId: string; alert: TeamActivityAlert }
        | { type: 'meeting_add'; wsId: string; meeting: MeetingItem }
        | { type: 'meeting_rsvp'; wsId: string; meetingId: string; uid: string; status: RsvpStatus }
        | { type: 'task_add'; wsId: string; task: WorkspaceTask }
        | { type: 'task_status'; wsId: string; taskId: string; status: TaskStatus; updatedAt: string }
        | { type: 'plan_update'; wsId: string; subscription: WorkspaceSubscription }
        | undefined;
      if (!msg || !msg.wsId || msg.wsId !== activeWsIdForHubRef.current) return;
      if (msg.type === 'plan_update') {
        setSubscription(msg.subscription);
        try {
          localStorage.setItem(`chatme_saas_plan_${msg.wsId}`, JSON.stringify(msg.subscription));
        } catch {
          // Ignore storage errors
        }
        return;
      }
      if (msg.type === 'call_upsert') {
        setLiveTeamCalls((prev) => upsertById(prev, msg.call, 30));
        if (msg.call.status === 'ENDED' && activeLiveCallIdRef.current === msg.call.id) {
          setActiveGroupCall(null);
          setActiveLiveCallId(null);
          setGroupCallFlags({ screenShare: false, coScreen: false });
        }
      } else if (msg.type === 'standup_add') {
        setTeamHubStore((prev) => ({
          ...prev,
          standups: upsertById(prev.standups, msg.entry, 60),
        }));
      } else if (msg.type === 'poll_add' || msg.type === 'poll_vote') {
        setTeamHubStore((prev) => ({
          ...prev,
          polls: upsertById(prev.polls, msg.poll, 40),
        }));
      } else if (msg.type === 'decision_add') {
        setTeamHubStore((prev) => ({
          ...prev,
          decisions: upsertById(prev.decisions, msg.decision, 50),
        }));
      } else if (msg.type === 'meeting_add') {
        setEnterprise((prev) => ({
          ...prev,
          meetings: [
            msg.meeting,
            ...prev.meetings.filter((m) => m.id !== msg.meeting.id),
          ].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        }));
      } else if (msg.type === 'meeting_rsvp') {
        setEnterprise((prev) => ({
          ...prev,
          meetings: prev.meetings.map((m) =>
            m.id === msg.meetingId
              ? { ...m, rsvps: { ...m.rsvps, [msg.uid]: msg.status } }
              : m,
          ),
        }));
      } else if (msg.type === 'task_add') {
        setEnterprise((prev) => ({
          ...prev,
          tasks: [
            msg.task,
            ...prev.tasks.filter((t) => t.id !== msg.task.id),
          ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        }));
      } else if (msg.type === 'task_status') {
        setEnterprise((prev) => ({
          ...prev,
          tasks: prev.tasks.map((t) =>
            t.id === msg.taskId ? { ...t, status: msg.status, updatedAt: msg.updatedAt } : t,
          ),
        }));
      } else if (msg.type === 'meeting_room_state') {
        setMeetingRoomStates((prev) => ({
          ...prev,
          [msg.callId]: msg.state,
        }));
      } else if (msg.type === 'meeting_signal') {
        setMeetingSignals((prev) =>
          prev.some((s) => s.id === msg.signal.id) ? prev : [...prev, msg.signal].slice(-80),
        );
      } else if (msg.type === 'alert_add') {
        setTeamAlerts((prev) => upsertById(prev, msg.alert, 60));
        if (msg.alert.actorUid !== userProfileUidRef.current) {
          if (soundEnabledRef.current) playMessageSound();
          setLiveToastAlert(msg.alert);
          if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
          toastTimerRef.current = setTimeout(() => {
            setLiveToastAlert((cur) => (cur?.id === msg.alert.id ? null : cur));
          }, 6500);
        }
      }
    };
    return () => {
      bc.close();
      if (teamBcRef.current === bc) teamBcRef.current = null;
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
    };
  }, [isDemoMode]);

  const showLiveToast = (alert: TeamActivityAlert) => {
    setLiveToastAlert(alert);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setLiveToastAlert((cur) => (cur?.id === alert.id ? null : cur));
    }, 6500);
  };

  // Load workspace SaaS subscription from localStorage when workspace changes
  useEffect(() => {
    const wsId = enterprise.workspace?.id || 'personal';
    try {
      setSubscription(parseStoredSubscription(localStorage.getItem(`chatme_saas_plan_${wsId}`)));
    } catch {
      setSubscription(DEFAULT_SUBSCRIPTION);
    }
  }, [enterprise.workspace?.id]);

  // Auto-open Pre-Join Lobby when someone visits a shared ?meeting=<id> invite link
  useEffect(() => {
    if (!userProfile || typeof window === 'undefined') return;
    const rawMeetId = new URLSearchParams(window.location.search).get('meeting')?.trim();
    if (!rawMeetId || handledMeetingUrlRef.current === rawMeetId) return;
    const foundMeeting = enterprise.meetings.find((m) => m.id === rawMeetId);
    const foundCall = liveTeamCalls.find(
      (c) => (c.id === rawMeetId || c.meetingId === rawMeetId) && c.status === 'ACTIVE',
    );
    if (!foundMeeting && !foundCall) return;
    handledMeetingUrlRef.current = rawMeetId;

    // Strictly block joining before the scheduled meeting time
    const linkedMeeting = foundMeeting || (foundCall?.meetingId ? enterprise.meetings.find((m) => m.id === foundCall.meetingId) : undefined);
    if (linkedMeeting) {
      const joinWindow = getMeetingJoinWindowStatus(linkedMeeting.startIso);
      if (!joinWindow.canJoin) {
        setActiveTab('workhub');
        setWorkHubSubTab('meetings');
        showLiveToast({
          id: `early_${linkedMeeting.id}_${Date.now()}`,
          workspaceId: linkedMeeting.workspaceId || enterprise.workspace?.id || 'personal',
          teamId: linkedMeeting.teamId || 'general',
          teamName: 'Meetings',
          kind: 'meeting',
          title: 'Meeting Not Started Yet',
          body: `"${linkedMeeting.title}" opens ${new Date(linkedMeeting.startIso).toLocaleString()} (${joinWindow.countdownLabel}).`,
          actorUid: 'system',
          actorName: 'ChatMe Meet',
          seenByUids: [],
          createdAt: new Date().toISOString(),
        });
        return;
      }
    }

    if (foundCall) {
      const limitCheck = getCallTimeLimitStatus(foundCall.startedAt, subscription.tier);
      if (limitCheck.expired) {
        setBillingContextMsg(
          `"${foundCall.title}" reached the ${limitCheck.limitMinutes}-minute Starter plan limit. Upgrade to continue with unlimited meetings.`,
        );
        setBillingModalOpen(true);
        return;
      }
      setGroupCallFlags({
        screenShare: false,
        coScreen: foundCall.mode === 'SCREEN' || foundCall.mode === 'COSCREEN',
        skipLobby: false,
      });
      setActiveLiveCallId(foundCall.id);
      setActiveGroupCall({
        id: foundCall.id,
        scopeType: 'channel',
        scopeId: foundCall.teamId,
        title: foundCall.title,
        callType: foundCall.callType,
        initiatorUid: foundCall.initiatorUid,
        participantUids: foundCall.activeParticipantUids,
        status: 'ACTIVE',
        startedAt: foundCall.startedAt,
        durationSec: 0,
      });
    } else if (foundMeeting) {
      const wsId = enterprise.workspace?.id || foundMeeting.workspaceId;
      const nowIso = new Date().toISOString();
      const teamObj =
        enterprise.workspace?.teams.find((t) => t.id === foundMeeting.teamId) ||
        enterprise.workspace?.teams[0];
      const invitedUids = Array.from(
        new Set([
          userProfile.uid,
          foundMeeting.organizerUid,
          ...(teamObj?.memberUids || []),
          ...Object.keys(foundMeeting.rsvps || {}),
        ]),
      );
      const callId = `mroom_${foundMeeting.id}`;
      setGroupCallFlags({ screenShare: false, coScreen: false, skipLobby: false });
      setActiveLiveCallId(callId);
      setActiveGroupCall({
        id: callId,
        scopeType: 'channel',
        scopeId: teamObj?.id || foundMeeting.channelId || 'general',
        title: foundMeeting.title,
        callType: 'VIDEO',
        initiatorUid: foundMeeting.organizerUid,
        participantUids: [],
        status: 'ACTIVE',
        startedAt: nowIso,
        durationSec: 0,
      });
      setLiveTeamCalls((prev) =>
        upsertById(
          prev,
          {
            id: callId,
            workspaceId: wsId,
            teamId: teamObj?.id || foundMeeting.teamId || 'general',
            teamName: teamObj?.name || 'Meeting',
            title: foundMeeting.title.slice(0, 140),
            mode: 'VIDEO',
            callType: 'VIDEO',
            initiatorUid: foundMeeting.organizerUid,
            initiatorName: foundMeeting.organizerName.slice(0, 80),
            participantUids: invitedUids,
            activeParticipantUids: [],
            status: 'ACTIVE',
            coControlGranted: false,
            startedAt: nowIso,
            updatedAt: nowIso,
            meetingId: foundMeeting.id,
            meetingAgenda: foundMeeting.agenda,
          },
          30,
        ),
      );
    }
  }, [userProfile, enterprise.meetings, enterprise.workspace, liveTeamCalls, subscription.tier]);

  if (!authReady && !isDemoMode) {
    return (
      <div className="min-h-screen bg-[#F5F8FC] flex items-center justify-center p-6">
        <p className="text-sm font-medium text-[#0E4DA4]">Loading ChatMe...</p>
      </div>
    );
  }

  if (!userProfile) {
    return (
      <SignInView
        onGoogleSignIn={handleGoogleSignIn}
        onGoogleRedirectSignIn={
          !isNativeMobileApp() ? () => void handleGoogleRedirectFallback() : undefined
        }
        isSigningIn={isSigningIn}
        authError={authError}
      />
    );
  }

  const activeMessages = activeConvId ? messagesByConv[activeConvId] || [] : [];
  const displayActiveMessages = activeMessages.map((m) =>
    m.encryptionVersion === 1 && decryptedByMsgId[m.id]
      ? { ...m, body: decryptedByMsgId[m.id] }
      : m,
  );
  const outboxForActiveChat = activeConvId
    ? outboxQueue.filter((q) => q.conversationId === activeConvId).length
    : 0;

  const activeChannelMessages = activeChannelId
    ? enterprise.channelMessages[activeChannelId] || []
    : [];
  const activeThreadRootMessage =
    activeThreadRootId && activeChannelId
      ? activeChannelMessages.find((m) => m.id === activeThreadRootId) || null
      : null;
  const activeThreadReplies = activeThreadRootMessage
    ? getThreadReplies(activeChannelMessages, activeThreadRootMessage.id)
    : [];

  const openWorkItemsCount =
    scopedTasks.filter((t) => t.status !== 'done').length +
    scopedApprovals.filter((a) => a.status === 'pending').length;

  const totalMessageCount =
    Object.values(messagesByConv).reduce((sum, list) => sum + list.length, 0) +
    Object.values(enterprise.channelMessages).reduce((sum, list) => sum + list.length, 0);

  const handleChangeSidebarTab = (nextTab: SidebarTab) => {
    setActiveTab(nextTab);
    if (nextTab === 'workhub') {
      setActiveConvId(null);
      setActiveChannelId(null);
      setActiveThreadRootId(null);
    }
  };

  const handleStartGroupCall = (channelId: string, callType: 'AUDIO' | 'VIDEO') => {
    const ch = enterprise.channels.find((c) => c.id === channelId);
    const linkedTeam =
      (ch?.teamId && enterprise.workspace?.teams.find((t) => t.id === ch.teamId)) ||
      enterprise.workspace?.teams[0] || {
        id: ch?.id || channelId,
        departmentId: '',
        name: ch ? `#${ch.name}` : 'Team',
        memberUids: enterprise.members.filter((m) => isMemberAccessActive(m)).map((m) => m.uid),
        createdAt: new Date().toISOString(),
      };
    handleStartTeamCall(linkedTeam, callType === 'VIDEO' ? 'VIDEO' : 'VOICE');
  };

  const persistTeamHubStore = (
    next: {
      standups: TeamStandupEntry[];
      polls: TeamPoll[];
      decisions: TeamDecision[];
    },
    nextAlerts?: TeamActivityAlert[],
  ) => {
    setTeamHubStore(next);
    if (activeWsIdForHub) {
      try {
        localStorage.setItem(
          `chatme_team_hub_${activeWsIdForHub}`,
          JSON.stringify({
            ...next,
            ...(isDemoMode ? { alerts: nextAlerts ?? teamAlerts } : {}),
          }),
        );
      } catch {
        // Ignore storage quota errors
      }
    }
  };

  const broadcastTeamDemo = (payload: Record<string, unknown>) => {
    if (!isDemoMode || !teamBcRef.current) return;
    try {
      teamBcRef.current.postMessage(payload);
    } catch {
      // Ignore BroadcastChannel errors
    }
  };

  const pickLiveSyncChannelId = (wsId: string, teamId?: string): string | null => {
    const wsChannels = enterprise.channels.filter((c) => c.workspaceId === wsId);
    if (wsChannels.length === 0) return null;
    if (teamId) {
      const teamStandard = wsChannels.find(
        (c) => c.teamId === teamId && c.kind !== 'announcement',
      );
      if (teamStandard) return teamStandard.id;
    }
    const anyStandard = wsChannels.find((c) => c.kind !== 'announcement');
    if (anyStandard) return anyStandard.id;
    return wsChannels[0].id;
  };

  const publishTeamLiveEvent = (payload: TeamLiveEventPayload, teamId?: string) => {
    const wsId = enterprise.workspace?.id;
    if (!wsId || isDemoMode || !fbUser || !fbUser.emailVerified || wsId === 'personal') return;
    const chId = pickLiveSyncChannelId(wsId, teamId);
    if (!chId) {
      setComplianceBanner(
        'Create at least one regular channel in this workspace so live team notifications can sync to all members.',
      );
      return;
    }
    const encoded = encodeTeamLiveEvent(payload);
    if (!encoded) return;
    const eventMsgId = makeClientId('liveev');
    void setDoc(doc(db, 'workspaces', wsId, 'channelMessages', eventMsgId), {
      id: eventMsgId,
      channelId: chId,
      workspaceId: wsId,
      senderUid: fbUser.uid,
      senderName: userProfile.displayName.slice(0, 80),
      body: encoded,
      seenByUids: [fbUser.uid],
      createdAt: serverTimestamp(),
    }).catch((err: unknown) => {
      const detail = err instanceof Error ? err.message : 'Check your connection or Firestore rules.';
      setComplianceBanner(`Live team sync error: ${detail}`);
    });
  };

  const emitTeamAlert = (input: {
    teamId: string;
    teamName?: string;
    kind: TeamAlertKind;
    title: string;
    body: string;
    actionRefId?: string;
  }) => {
    const ws = enterprise.workspace;
    if (!ws) return;
    const teamObj = ws.teams.find((t) => t.id === input.teamId);
    const resolvedTeamName = (input.teamName || teamObj?.name || 'Team').slice(0, 100);
    const alertId = makeClientId('talert');
    const nowIso = new Date().toISOString();
    const safeTitle = input.title.trim().slice(0, 160) || 'Team Update';
    const safeBody = input.body.trim().slice(0, 400) || safeTitle;
    const alert: TeamActivityAlert = {
      id: alertId,
      workspaceId: ws.id,
      teamId: input.teamId,
      teamName: resolvedTeamName,
      kind: input.kind,
      title: safeTitle,
      body: safeBody,
      actorUid: userProfile.uid,
      actorName: userProfile.displayName.slice(0, 80),
      ...(input.actionRefId ? { actionRefId: input.actionRefId } : {}),
      seenByUids: [userProfile.uid],
      createdAt: nowIso,
    };
    seenLiveAlertIdsRef.current.add(alertId);
    setTeamAlerts((prev) => {
      const nextAlerts = upsertById(prev, alert, 60);
      if (isDemoMode && activeWsIdForHub) {
        try {
          localStorage.setItem(
            `chatme_team_hub_${activeWsIdForHub}`,
            JSON.stringify({ ...teamHubStore, alerts: nextAlerts }),
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      return nextAlerts;
    });
    if (!isDemoMode && fbUser && fbUser.emailVerified && ws.id !== 'personal') {
      publishTeamLiveEvent({ kind: 'alert', alert }, input.teamId);
      const docData: Record<string, unknown> = {
        id: alert.id,
        workspaceId: alert.workspaceId,
        teamId: alert.teamId,
        teamName: alert.teamName,
        kind: alert.kind,
        title: alert.title,
        body: alert.body,
        actorUid: alert.actorUid,
        actorName: alert.actorName,
        seenByUids: [userProfile.uid],
        createdAt: serverTimestamp(),
      };
      if (alert.actionRefId) docData.actionRefId = alert.actionRefId;
      void setDoc(doc(db, 'workspaces', ws.id, 'teamAlerts', alertId), docData).catch(
        () => undefined,
      );
    } else {
      broadcastTeamDemo({ type: 'alert_add', wsId: ws.id, alert });
    }
  };

  const handleMarkAlertRead = (alertId: string) => {
    const wsId = enterprise.workspace?.id;
    const targetAlert = teamAlerts.find((a) => a.id === alertId);
    setTeamAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId && !a.seenByUids.includes(userProfile.uid)
          ? { ...a, seenByUids: [...a.seenByUids, userProfile.uid] }
          : a,
      ),
    );
    if (!isDemoMode && fbUser && fbUser.emailVerified && wsId && wsId !== 'personal') {
      publishTeamLiveEvent(
        { kind: 'alert_seen', alertIds: [alertId], uid: userProfile.uid },
        targetAlert?.teamId,
      );
      void updateDoc(doc(db, 'workspaces', wsId, 'teamAlerts', alertId), {
        seenByUids: arrayUnion(userProfile.uid),
      }).catch(() => undefined);
    }
  };

  const handleMarkAllAlertsRead = () => {
    const wsId = enterprise.workspace?.id;
    const unread = teamAlerts.filter((a) => isAlertUnreadForUser(a, userProfile.uid));
    if (unread.length === 0) return;
    setTeamAlerts((prev) =>
      prev.map((a) =>
        a.seenByUids.includes(userProfile.uid)
          ? a
          : { ...a, seenByUids: [...a.seenByUids, userProfile.uid] },
      ),
    );
    if (!isDemoMode && fbUser && fbUser.emailVerified && wsId && wsId !== 'personal') {
      publishTeamLiveEvent({
        kind: 'alert_seen',
        alertIds: unread.slice(0, 30).map((a) => a.id),
        uid: userProfile.uid,
      });
      for (const a of unread.slice(0, 30)) {
        void updateDoc(doc(db, 'workspaces', wsId, 'teamAlerts', a.id), {
          seenByUids: arrayUnion(userProfile.uid),
        }).catch(() => undefined);
      }
    }
  };

  const openBillingModal = (reason?: string) => {
    setBillingContextMsg(reason || null);
    setBillingModalOpen(true);
  };

  const applyWorkspaceSubscription = (next: WorkspaceSubscription) => {
    const wsId = enterprise.workspace?.id || 'personal';
    setSubscription(next);
    try {
      localStorage.setItem(`chatme_saas_plan_${wsId}`, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
      publishTeamLiveEvent({
        kind: 'plan_update',
        tier: next.tier,
        billingCycle: next.billingCycle,
        status: next.status,
        ...(next.provider ? { provider: next.provider } : {}),
        updatedAt: next.updatedAt,
      });
    } else {
      broadcastTeamDemo({ type: 'plan_update', wsId, subscription: next });
    }
  };

  const handleStartBillingCheckout = async (
    tier: 'pro' | 'business',
    billingCycle: BillingCycle,
  ): Promise<{ ok: boolean; mode?: 'checkout' | 'unconfigured' | 'demo'; message: string; checkoutUrl?: string }> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (fbUser) {
      const idToken = await fbUser.getIdToken().catch(() => '');
      if (idToken) headers.Authorization = `Bearer ${idToken}`;
    }
    const resp = await fetch('/api/billing-checkout', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tier,
        billingCycle,
        workspaceId: enterprise.workspace?.id || 'personal',
        returnUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
        email: userProfile?.email,
      }),
    });
    const data = (await resp.json()) as {
      mode?: 'checkout' | 'unconfigured';
      checkoutUrl?: string;
      message?: string;
      error?: string;
    };
    if (!resp.ok) {
      return { ok: false, message: data.error || 'Unable to start checkout.' };
    }
    if (data.mode === 'checkout' && data.checkoutUrl) {
      return {
        ok: true,
        mode: 'checkout',
        checkoutUrl: data.checkoutUrl,
        message: 'Checkout session ready.',
      };
    }
    return {
      ok: false,
      mode: 'unconfigured',
      message:
        data.message ||
        'Payment gateway is not configured on this server yet. Add STRIPE_SECRET_KEY or PAYSTACK_SECRET_KEY to accept live payments.',
    };
  };

  const handleConfirmJoinActiveCall = () => {
    if (!activeLiveCallId || !userProfile) return;
    const call = liveTeamCalls.find((c) => c.id === activeLiveCallId);
    if (!call) return;
    const wsId = enterprise.workspace?.id || call.workspaceId;
    const nowIso = new Date().toISOString();
    const mergedActive = Array.from(new Set([...call.activeParticipantUids, userProfile.uid]));
    const updatedCall: LiveTeamCallDoc = {
      ...call,
      activeParticipantUids: mergedActive,
      updatedAt: nowIso,
    };
    setLiveTeamCalls((prev) => upsertById(prev, updatedCall, 30));
    setActiveGroupCall((prev) =>
      prev && prev.id === call.id
        ? { ...prev, participantUids: mergedActive }
        : prev,
    );
    if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
      publishTeamLiveEvent(
        { kind: 'call_join', callId: call.id, uid: userProfile.uid, updatedAt: nowIso },
        call.teamId,
      );
      void updateDoc(doc(db, 'workspaces', wsId, 'teamCalls', call.id), {
        activeParticipantUids: arrayUnion(userProfile.uid),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    } else {
      broadcastTeamDemo({ type: 'call_upsert', wsId, call: updatedCall });
    }
  };

  const handleStartTeamCall = (team: WorkspaceTeam, mode: TeamCallLaunchMode) => {
    unlockAudio();
    const wsId = enterprise.workspace?.id;
    const participants = Array.from(
      new Set([
        userProfile.uid,
        ...team.memberUids,
        ...enterprise.members.filter((m) => m.teamId === team.id).map((m) => m.uid),
      ]),
    );
    const callId = makeClientId('gcall');
    const nowIso = new Date().toISOString();
    const modeLabel = formatTeamCallModeLabel(mode);
    const title = `${team.name} ${modeLabel}`;

    setGroupCallFlags({
      screenShare: mode === 'SCREEN',
      coScreen: mode === 'SCREEN' || mode === 'COSCREEN',
      skipLobby: false,
    });
    setActiveLiveCallId(callId);
    setActiveGroupCall({
      id: callId,
      scopeType: 'channel',
      scopeId: team.id,
      title,
      callType: mode === 'VOICE' ? 'AUDIO' : 'VIDEO',
      initiatorUid: userProfile.uid,
      participantUids: [],
      status: 'ACTIVE',
      startedAt: nowIso,
      durationSec: 0,
    });

    if (wsId) {
      const callDoc: LiveTeamCallDoc = {
        id: callId,
        workspaceId: wsId,
        teamId: team.id,
        teamName: team.name.slice(0, 100),
        title: title.slice(0, 140),
        mode,
        callType: mode === 'VOICE' ? 'AUDIO' : 'VIDEO',
        initiatorUid: userProfile.uid,
        initiatorName: userProfile.displayName.slice(0, 80),
        participantUids: participants,
        activeParticipantUids: [],
        status: 'ACTIVE',
        coControlGranted: false,
        startedAt: nowIso,
        updatedAt: nowIso,
      };
      setLiveTeamCalls((prev) => upsertById(prev, callDoc, 30));
      if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
        publishTeamLiveEvent(
          {
            kind: 'call',
            call: {
              ...callDoc,
              participantUids: callDoc.participantUids.slice(0, 30),
              activeParticipantUids: [],
            },
          },
          team.id,
        );
        void setDoc(doc(db, 'workspaces', wsId, 'teamCalls', callId), {
          ...callDoc,
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      } else {
        broadcastTeamDemo({ type: 'call_upsert', wsId, call: callDoc });
      }
      emitTeamAlert({
        teamId: team.id,
        teamName: team.name,
        kind: mode === 'COSCREEN' ? 'coscreen' : mode === 'SCREEN' ? 'screen' : 'call',
        title: `Live ${modeLabel}`,
        body: `${userProfile.displayName} started ${title}. Tap to join now.`,
        actionRefId: callId,
      });
    }
  };

  const handleJoinLiveTeamCall = (call: LiveTeamCallDoc) => {
    unlockAudio();
    const linkedMeeting = call.meetingId
      ? enterprise.meetings.find((m) => m.id === call.meetingId)
      : undefined;
    if (linkedMeeting) {
      const joinWindow = getMeetingJoinWindowStatus(linkedMeeting.startIso);
      if (!joinWindow.canJoin) {
        showLiveToast({
          id: `early_${linkedMeeting.id}_${Date.now()}`,
          workspaceId: call.workspaceId,
          teamId: call.teamId,
          teamName: call.teamName,
          kind: 'meeting',
          title: 'Meeting Not Started Yet',
          body: `"${linkedMeeting.title}" opens ${new Date(linkedMeeting.startIso).toLocaleString()} (${joinWindow.countdownLabel}).`,
          actorUid: 'system',
          actorName: 'ChatMe Meet',
          seenByUids: [],
          createdAt: new Date().toISOString(),
        });
        return;
      }
    }
    const limitCheck = getCallTimeLimitStatus(call.startedAt, subscription.tier);
    if (limitCheck.expired) {
      openBillingModal(
        `"${call.title}" reached the ${limitCheck.limitMinutes}-minute Starter plan limit. Upgrade to continue with unlimited calls.`,
      );
      return;
    }

    setDismissedLiveCallIds((prev) => prev.filter((id) => id !== call.id));
    setGroupCallFlags({
      screenShare: false,
      coScreen: call.mode === 'SCREEN' || call.mode === 'COSCREEN',
      skipLobby: false,
    });
    setActiveLiveCallId(call.id);
    setActiveGroupCall({
      id: call.id,
      scopeType: 'channel',
      scopeId: call.teamId,
      title: call.title,
      callType: call.callType,
      initiatorUid: call.initiatorUid,
      participantUids: call.activeParticipantUids,
      status: 'ACTIVE',
      startedAt: call.startedAt,
      durationSec: 0,
    });
  };

  const handleJoinScheduledMeeting = (meeting: MeetingItem, explicitTeam?: WorkspaceTeam) => {
    unlockAudio();
    const joinWindow = getMeetingJoinWindowStatus(meeting.startIso);
    if (!joinWindow.canJoin) {
      showLiveToast({
        id: `early_${meeting.id}_${Date.now()}`,
        workspaceId: meeting.workspaceId || enterprise.workspace?.id || 'personal',
        teamId: explicitTeam?.id || meeting.teamId || 'general',
        teamName: explicitTeam?.name || 'Meetings',
        kind: 'meeting',
        title: 'Meeting Not Started Yet',
        body: `"${meeting.title}" opens ${new Date(meeting.startIso).toLocaleString()} (${joinWindow.countdownLabel}).`,
        actorUid: 'system',
        actorName: 'ChatMe Meet',
        seenByUids: [],
        createdAt: new Date().toISOString(),
      });
      return;
    }

    const wsId = enterprise.workspace?.id || 'personal';
    const wsTeams = enterprise.workspace?.teams || [];
    const linkedChannel = enterprise.channels.find((c) => c.id === meeting.channelId);
    const resolvedTeam =
      explicitTeam ||
      (meeting.teamId ? wsTeams.find((t) => t.id === meeting.teamId) : undefined) ||
      wsTeams.find((t) => linkedChannel?.teamId === t.id) ||
      wsTeams.find((t) =>
        meeting.channelId.toLowerCase().includes(t.id.toLowerCase()),
      ) ||
      wsTeams[0];
    const teamId = resolvedTeam?.id || meeting.channelId || 'general';
    const teamName = resolvedTeam?.name || linkedChannel?.name || 'Workspace';

    const existingActive = liveTeamCalls.find(
      (c) =>
        c.status === 'ACTIVE' &&
        (c.meetingId === meeting.id || c.id === `gcall_${meeting.id}`),
    );
    if (existingActive) {
      handleJoinLiveTeamCall({
        ...existingActive,
        meetingId: meeting.id,
        meetingAgenda: meeting.agenda,
      });
      return;
    }

    const callId = `gcall_${meeting.id}`;
    const nowIso = new Date().toISOString();
    const participants = Array.from(
      new Set([
        userProfile.uid,
        meeting.organizerUid,
        ...Object.keys(meeting.rsvps || {}),
        ...(resolvedTeam?.memberUids || []),
      ].filter(Boolean)),
    );

    const callDoc: LiveTeamCallDoc = {
      id: callId,
      workspaceId: wsId,
      teamId,
      teamName: teamName.slice(0, 100),
      title: meeting.title.slice(0, 140),
      mode: 'VIDEO',
      callType: 'VIDEO',
      initiatorUid: meeting.organizerUid || userProfile.uid,
      initiatorName:
        meeting.organizerName?.slice(0, 80) ||
        enterprise.members.find((m) => m.uid === meeting.organizerUid)?.displayName?.slice(0, 80) ||
        userProfile.displayName.slice(0, 80),
      participantUids: participants,
      activeParticipantUids: [],
      status: 'ACTIVE',
      coControlGranted: false,
      startedAt: nowIso,
      updatedAt: nowIso,
      meetingId: meeting.id,
      meetingAgenda: meeting.agenda,
    };

    setMeetingRoomStates((prev) => {
      if (prev[callId]) return prev;
      return {
        ...prev,
        [callId]: {
          ...createEmptyMeetingRoomState(),
          notes: meeting.notes || '',
          actionItems: meeting.actionItems || [],
          updatedAt: nowIso,
        },
      };
    });
    setLiveTeamCalls((prev) => upsertById(prev, callDoc, 30));
    setDismissedLiveCallIds((prev) => prev.filter((id) => id !== callId));
    setGroupCallFlags({ screenShare: false, coScreen: false, skipLobby: false });
    setActiveLiveCallId(callId);
    setActiveGroupCall({
      id: callId,
      scopeType: 'channel',
      scopeId: teamId,
      title: meeting.title,
      callType: 'VIDEO',
      initiatorUid: callDoc.initiatorUid,
      participantUids: [],
      status: 'ACTIVE',
      startedAt: nowIso,
      durationSec: 0,
    });

    if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
      publishTeamLiveEvent(
        {
          kind: 'call',
          call: {
            ...callDoc,
            participantUids: callDoc.participantUids.slice(0, 30),
            activeParticipantUids: [],
          },
        },
        teamId,
      );
      if (callDoc.initiatorUid === userProfile.uid) {
        // Strip non-schema fields (meetingId, meetingAgenda) before Firestore teamCalls write.
        const firestoreCallDoc = {
          id: callDoc.id,
          workspaceId: callDoc.workspaceId,
          teamId: callDoc.teamId,
          teamName: callDoc.teamName,
          title: callDoc.title,
          mode: callDoc.mode,
          callType: callDoc.callType,
          initiatorUid: callDoc.initiatorUid,
          initiatorName: callDoc.initiatorName,
          participantUids: callDoc.participantUids.slice(0, 200),
          activeParticipantUids: [],
          status: 'ACTIVE' as const,
          coControlGranted: false,
          startedAt: callDoc.startedAt,
          updatedAt: serverTimestamp(),
        };
        void setDoc(doc(db, 'workspaces', wsId, 'teamCalls', callId), firestoreCallDoc).catch(
          () => undefined,
        );
      }
      emitTeamAlert({
        teamId,
        teamName,
        kind: 'meeting',
        title: 'Meeting Started',
        body: `${userProfile.displayName} opened "${meeting.title}". Join now.`,
        actionRefId: meeting.id,
      });
    } else {
      broadcastTeamDemo({ type: 'call_upsert', wsId, call: callDoc });
      emitTeamAlert({
        teamId,
        teamName,
        kind: 'meeting',
        title: 'Meeting Started',
        body: `${userProfile.displayName} opened "${meeting.title}". Join now.`,
        actionRefId: meeting.id,
      });
    }
  };

  const commitRoomStateDemo = (
    callId: string,
    nextState: MeetingRoomLiveState,
    wsId?: string,
  ) => {
    setMeetingRoomStates((prev) => ({ ...prev, [callId]: nextState }));
    broadcastTeamDemo({
      type: 'meeting_room_state',
      wsId: wsId || enterprise.workspace?.id || 'personal',
      callId,
      state: nextState,
    });
  };

  const handleSendMeetingChat = (body: string) => {
    const trimmed = body.trim();
    if (!trimmed || !activeLiveCallId) return;
    const callDoc = liveTeamCalls.find((c) => c.id === activeLiveCallId);
    const teamId = callDoc?.teamId || activeGroupCall?.scopeId;
    const nowIso = new Date().toISOString();
    const message = {
      id: makeClientId('mchat'),
      callId: activeLiveCallId,
      senderUid: userProfile.uid,
      senderName: userProfile.displayName.slice(0, 80),
      body: trimmed.slice(0, 1200),
      createdAt: nowIso,
    };
    const prevRoom = meetingRoomStates[activeLiveCallId] || createEmptyMeetingRoomState();
    const nextRoom: MeetingRoomLiveState = {
      ...prevRoom,
      chat: [...prevRoom.chat.filter((m) => m.id !== message.id), message].slice(-120),
      updatedAt: nowIso,
    };
    setMeetingRoomStates((prev) => ({ ...prev, [activeLiveCallId]: nextRoom }));
    if (!isDemoMode && fbUser && fbUser.emailVerified && enterprise.workspace?.id !== 'personal') {
      publishTeamLiveEvent(
        { kind: 'meeting_chat', callId: activeLiveCallId, message },
        teamId,
      );
    } else {
      commitRoomStateDemo(activeLiveCallId, nextRoom, callDoc?.workspaceId);
    }
  };

  const handleToggleMeetingHand = (raised: boolean) => {
    if (!activeLiveCallId) return;
    const callDoc = liveTeamCalls.find((c) => c.id === activeLiveCallId);
    const teamId = callDoc?.teamId || activeGroupCall?.scopeId;
    const nowIso = new Date().toISOString();
    const prevRoom = meetingRoomStates[activeLiveCallId] || createEmptyMeetingRoomState();
    const handSet = new Set(prevRoom.raisedHandUids);
    if (raised) handSet.add(userProfile.uid);
    else handSet.delete(userProfile.uid);
    const nextRoom: MeetingRoomLiveState = {
      ...prevRoom,
      raisedHandUids: Array.from(handSet),
      updatedAt: nowIso,
    };
    setMeetingRoomStates((prev) => ({ ...prev, [activeLiveCallId]: nextRoom }));
    if (!isDemoMode && fbUser && fbUser.emailVerified && enterprise.workspace?.id !== 'personal') {
      publishTeamLiveEvent(
        {
          kind: 'meeting_hand',
          callId: activeLiveCallId,
          uid: userProfile.uid,
          raised,
          updatedAt: nowIso,
        },
        teamId,
      );
    } else {
      commitRoomStateDemo(activeLiveCallId, nextRoom, callDoc?.workspaceId);
    }
  };

  const handleSendMeetingReaction = (emoji: string) => {
    if (!activeLiveCallId || !emoji) return;
    const callDoc = liveTeamCalls.find((c) => c.id === activeLiveCallId);
    const teamId = callDoc?.teamId || activeGroupCall?.scopeId;
    const nowIso = new Date().toISOString();
    const reaction = {
      id: makeClientId('mrxn'),
      callId: activeLiveCallId,
      uid: userProfile.uid,
      name: userProfile.displayName.slice(0, 60),
      emoji: emoji.slice(0, 12),
      createdAt: nowIso,
    };
    const prevRoom = meetingRoomStates[activeLiveCallId] || createEmptyMeetingRoomState();
    const nextRoom: MeetingRoomLiveState = {
      ...prevRoom,
      reactions: [...prevRoom.reactions, reaction].slice(-30),
      updatedAt: nowIso,
    };
    setMeetingRoomStates((prev) => ({ ...prev, [activeLiveCallId]: nextRoom }));
    if (!isDemoMode && fbUser && fbUser.emailVerified && enterprise.workspace?.id !== 'personal') {
      publishTeamLiveEvent(
        { kind: 'meeting_reaction', callId: activeLiveCallId, reaction },
        teamId,
      );
    } else {
      commitRoomStateDemo(activeLiveCallId, nextRoom, callDoc?.workspaceId);
    }
  };

  const handleUpdateMeetingControls = (patch: {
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
  }) => {
    if (!activeLiveCallId) return;
    const callDoc = liveTeamCalls.find((c) => c.id === activeLiveCallId);
    const teamId = callDoc?.teamId || activeGroupCall?.scopeId;
    const nowIso = new Date().toISOString();
    const prevRoom = meetingRoomStates[activeLiveCallId] || createEmptyMeetingRoomState();
    const nextRoom: MeetingRoomLiveState = {
      ...prevRoom,
      raisedHandUids: [...prevRoom.raisedHandUids],
      waitingUids: [...prevRoom.waitingUids],
      admittedUids: [...prevRoom.admittedUids],
      removedUids: [...prevRoom.removedUids],
      coHostUids: [...prevRoom.coHostUids],
      chat: [...prevRoom.chat],
      reactions: [...prevRoom.reactions],
      actionItems: [...prevRoom.actionItems],
      updatedAt: nowIso,
    };
    if (typeof patch.locked === 'boolean') nextRoom.locked = patch.locked;
    if (typeof patch.waitingRoomEnabled === 'boolean') {
      nextRoom.waitingRoomEnabled = patch.waitingRoomEnabled;
    }
    if (typeof patch.muteAllSeq === 'number' && patch.muteAllSeq > nextRoom.muteAllSeq) {
      nextRoom.muteAllSeq = patch.muteAllSeq;
    }
    if (patch.waitingAddUid && !nextRoom.admittedUids.includes(patch.waitingAddUid)) {
      nextRoom.waitingUids = Array.from(new Set([...nextRoom.waitingUids, patch.waitingAddUid]));
    }
    if (patch.admitUid) {
      nextRoom.waitingUids = nextRoom.waitingUids.filter((u) => u !== patch.admitUid);
      nextRoom.admittedUids = Array.from(new Set([...nextRoom.admittedUids, patch.admitUid]));
      nextRoom.removedUids = nextRoom.removedUids.filter((u) => u !== patch.admitUid);
    }
    if (patch.admitAll) {
      nextRoom.admittedUids = Array.from(
        new Set([...nextRoom.admittedUids, ...nextRoom.waitingUids]),
      );
      nextRoom.waitingUids = [];
    }
    if (patch.removeUid) {
      nextRoom.removedUids = Array.from(new Set([...nextRoom.removedUids, patch.removeUid]));
      nextRoom.waitingUids = nextRoom.waitingUids.filter((u) => u !== patch.removeUid);
      nextRoom.admittedUids = nextRoom.admittedUids.filter((u) => u !== patch.removeUid);
    }
    if (patch.coHostUid) {
      const coHosts = new Set(nextRoom.coHostUids);
      if (patch.coHostGranted === false) coHosts.delete(patch.coHostUid);
      else coHosts.add(patch.coHostUid);
      nextRoom.coHostUids = Array.from(coHosts);
    }
    if (typeof patch.notes === 'string') nextRoom.notes = patch.notes;
    if (Array.isArray(patch.actionItems)) nextRoom.actionItems = patch.actionItems;

    setMeetingRoomStates((prev) => ({ ...prev, [activeLiveCallId]: nextRoom }));
    if (!isDemoMode && fbUser && fbUser.emailVerified && enterprise.workspace?.id !== 'personal') {
      publishTeamLiveEvent(
        {
          kind: 'meeting_control',
          callId: activeLiveCallId,
          ...patch,
          updatedAt: nowIso,
        },
        teamId,
      );
    } else {
      commitRoomStateDemo(activeLiveCallId, nextRoom, callDoc?.workspaceId);
    }
  };

  const handleSyncMeetingMediaStatus = (status: {
    muted: boolean;
    videoOff: boolean;
    sharingScreen: boolean;
  }) => {
    if (!activeLiveCallId) return;
    const callDoc = liveTeamCalls.find((c) => c.id === activeLiveCallId);
    const teamId = callDoc?.teamId || activeGroupCall?.scopeId;
    const nowIso = new Date().toISOString();
    const prevRoom = meetingRoomStates[activeLiveCallId] || createEmptyMeetingRoomState();
    const nextRoom: MeetingRoomLiveState = {
      ...prevRoom,
      mediaStates: {
        ...prevRoom.mediaStates,
        [userProfile.uid]: { ...status, updatedAt: nowIso },
      },
      presentingUid: status.sharingScreen
        ? userProfile.uid
        : prevRoom.presentingUid === userProfile.uid
        ? null
        : prevRoom.presentingUid,
      updatedAt: nowIso,
    };
    setMeetingRoomStates((prev) => ({ ...prev, [activeLiveCallId]: nextRoom }));
    if (!isDemoMode && fbUser && fbUser.emailVerified && enterprise.workspace?.id !== 'personal') {
      publishTeamLiveEvent(
        {
          kind: 'meeting_media',
          callId: activeLiveCallId,
          uid: userProfile.uid,
          muted: status.muted,
          videoOff: status.videoOff,
          sharingScreen: status.sharingScreen,
          updatedAt: nowIso,
        },
        teamId,
      );
    } else {
      commitRoomStateDemo(activeLiveCallId, nextRoom, callDoc?.workspaceId);
    }
  };

  const handleCreateMeetingPoll = (question: string, options: string[]) => {
    const trimmedQ = question.trim();
    const cleanOpts = options.map((o) => o.trim()).filter(Boolean).slice(0, 4);
    if (!activeLiveCallId || !trimmedQ || cleanOpts.length < 2) return;
    const callDoc = liveTeamCalls.find((c) => c.id === activeLiveCallId);
    const teamId = callDoc?.teamId || activeGroupCall?.scopeId;
    const nowIso = new Date().toISOString();
    const poll = {
      id: makeClientId('mpoll'),
      callId: activeLiveCallId,
      question: trimmedQ.slice(0, 160),
      options: cleanOpts.map((text, idx) => ({ id: `opt_${idx + 1}`, text: text.slice(0, 80) })),
      votes: {},
      createdByUid: userProfile.uid,
      createdByName: userProfile.displayName.slice(0, 60),
      createdAt: nowIso,
    };
    const prevRoom = meetingRoomStates[activeLiveCallId] || createEmptyMeetingRoomState();
    const nextRoom: MeetingRoomLiveState = {
      ...prevRoom,
      polls: [poll, ...prevRoom.polls].slice(0, 20),
      updatedAt: nowIso,
    };
    setMeetingRoomStates((prev) => ({ ...prev, [activeLiveCallId]: nextRoom }));
    if (!isDemoMode && fbUser && fbUser.emailVerified && enterprise.workspace?.id !== 'personal') {
      publishTeamLiveEvent(
        { kind: 'meeting_poll', callId: activeLiveCallId, poll },
        teamId,
      );
    } else {
      commitRoomStateDemo(activeLiveCallId, nextRoom, callDoc?.workspaceId);
    }
  };

  const handleVoteMeetingPoll = (pollId: string, optionId: string) => {
    if (!activeLiveCallId) return;
    const callDoc = liveTeamCalls.find((c) => c.id === activeLiveCallId);
    const teamId = callDoc?.teamId || activeGroupCall?.scopeId;
    const nowIso = new Date().toISOString();
    const prevRoom = meetingRoomStates[activeLiveCallId] || createEmptyMeetingRoomState();
    const nextRoom: MeetingRoomLiveState = {
      ...prevRoom,
      polls: prevRoom.polls.map((p) => {
        if (p.id !== pollId) return p;
        const nextVotes = { ...p.votes };
        if (nextVotes[userProfile.uid] === optionId) delete nextVotes[userProfile.uid];
        else nextVotes[userProfile.uid] = optionId;
        return { ...p, votes: nextVotes };
      }),
      updatedAt: nowIso,
    };
    setMeetingRoomStates((prev) => ({ ...prev, [activeLiveCallId]: nextRoom }));
    if (!isDemoMode && fbUser && fbUser.emailVerified && enterprise.workspace?.id !== 'personal') {
      publishTeamLiveEvent(
        {
          kind: 'meeting_poll_vote',
          callId: activeLiveCallId,
          pollId,
          optionId,
          voterUid: userProfile.uid,
          updatedAt: nowIso,
        },
        teamId,
      );
    } else {
      commitRoomStateDemo(activeLiveCallId, nextRoom, callDoc?.workspaceId);
    }
  };

  const handleSendMeetingSignal = (
    signal: Omit<MeetingSignalEnvelope, 'id' | 'callId' | 'fromUid' | 'createdAt'>,
  ) => {
    if (!activeLiveCallId) return;
    const callDoc = liveTeamCalls.find((c) => c.id === activeLiveCallId);
    const wsId = enterprise.workspace?.id || callDoc?.workspaceId || 'personal';
    const teamId = callDoc?.teamId || activeGroupCall?.scopeId;
    const nowIso = new Date().toISOString();
    const envelope: MeetingSignalEnvelope = {
      ...signal,
      id: makeClientId('msig'),
      callId: activeLiveCallId,
      fromUid: userProfile.uid,
      createdAt: nowIso,
    };
    if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
      const chId = pickLiveSyncChannelId(wsId, teamId);
      if (!chId) return;
      const encoded = encodeTeamLiveEvent({
        kind: 'meeting_signal',
        ...envelope,
      });
      if (!encoded) return;
      const docId = envelope.id;
      void setDoc(doc(db, 'workspaces', wsId, 'channelMessages', docId), {
        id: docId,
        channelId: chId,
        workspaceId: wsId,
        senderUid: fbUser.uid,
        senderName: userProfile.displayName.slice(0, 80),
        body: encoded,
        seenByUids: [fbUser.uid],
        createdAt: serverTimestamp(),
      })
        .then(() => {
          // Clean up transient WebRTC signal packets after 60s so slower mobile handshakes never lose SDP/ICE
          window.setTimeout(() => {
            if (canDeleteMessageUnderCompliance(enterprise.workspace).allowed) {
              void deleteDoc(doc(db, 'workspaces', wsId, 'channelMessages', docId)).catch(
                () => undefined,
              );
            }
          }, 60_000);
        })
        .catch(() => undefined);
    } else {
      broadcastTeamDemo({ type: 'meeting_signal', wsId, signal: envelope });
    }
  };

  const handleStartInstantMeeting = () => {
    unlockAudio();
    const wsId = enterprise.workspace?.id || 'personal';
    const team = enterprise.workspace?.teams[0];
    const teamId = team?.id || 'general';
    const teamName = team?.name || enterprise.workspace?.name || 'Workspace';
    const nowIso = new Date().toISOString();
    const meetId = makeClientId('meet');
    const title = `${userProfile.displayName}'s Instant Meeting`;
    const participants = Array.from(
      new Set([
        userProfile.uid,
        ...(team?.memberUids || []),
        ...enterprise.members.map((m) => m.uid),
      ].filter(Boolean)),
    );
    const instantMeeting: MeetingItem = {
      id: meetId,
      workspaceId: wsId,
      channelId: workspaceChannels.find((c) => c.teamId === teamId)?.id || workspaceChannels[0]?.id || 'general',
      title: title.slice(0, 140),
      agenda: 'Ad-hoc video & screen-sharing session.',
      startIso: nowIso,
      endIso: new Date(Date.now() + 3600_000).toISOString(),
      organizerUid: userProfile.uid,
      organizerName: userProfile.displayName,
      rsvps: { [userProfile.uid]: 'going' },
      notes: '',
      actionItems: [],
      postedSummaryToChannel: false,
      teamId,
      createdAt: nowIso,
    };
    setEnterprise((prev) => ({ ...prev, meetings: [instantMeeting, ...prev.meetings] }));
    handleJoinScheduledMeeting(instantMeeting, team);
    if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
      publishTeamLiveEvent({ kind: 'meeting', meeting: instantMeeting, teamId }, teamId);
    } else {
      broadcastTeamDemo({ type: 'meeting_add', wsId, meeting: instantMeeting });
    }
    void emitTeamAlert({
      teamId,
      teamName,
      kind: 'meeting',
      title: 'Instant Meeting Live',
      body: `${userProfile.displayName} started an instant meeting. Tap to join.`,
      actionRefId: meetId,
    });
    void participants;
  };

  const handleJoinMeetingByCodeOrLink = (rawInput: string): boolean | string => {
    const token = parseMeetingCodeOrUrl(rawInput);
    if (!token) return false;
    const normalized = token.toLowerCase();
    const matchedCall = liveTeamCalls.find(
      (c) =>
        c.status === 'ACTIVE' &&
        (c.id.toLowerCase() === normalized ||
          c.meetingId?.toLowerCase() === normalized ||
          formatMeetingCode(c.meetingId || c.id).toLowerCase() === normalized),
    );
    if (matchedCall) {
      const linked = matchedCall.meetingId
        ? enterprise.meetings.find((m) => m.id === matchedCall.meetingId)
        : undefined;
      if (linked) {
        const joinWindow = getMeetingJoinWindowStatus(linked.startIso);
        if (!joinWindow.canJoin) {
          return `This meeting hasn't started yet — opens ${new Date(linked.startIso).toLocaleString()} (${joinWindow.countdownLabel}).`;
        }
      }
      const limitCheck = getCallTimeLimitStatus(matchedCall.startedAt, subscription.tier);
      if (limitCheck.expired) {
        openBillingModal(
          `"${matchedCall.title}" reached the ${limitCheck.limitMinutes}-minute Starter plan limit. Upgrade to continue.`,
        );
        return `This Starter call reached its ${limitCheck.limitMinutes}-minute limit.`;
      }
      handleJoinLiveTeamCall(matchedCall);
      return true;
    }
    const matchedMeeting = enterprise.meetings.find(
      (m) =>
        m.id.toLowerCase() === normalized ||
        formatMeetingCode(m.id).toLowerCase() === normalized,
    );
    if (matchedMeeting) {
      const joinWindow = getMeetingJoinWindowStatus(matchedMeeting.startIso);
      if (!joinWindow.canJoin) {
        return `This meeting hasn't started yet — opens ${new Date(matchedMeeting.startIso).toLocaleString()} (${joinWindow.countdownLabel}).`;
      }
      handleJoinScheduledMeeting(matchedMeeting);
      return true;
    }
    return false;
  };

  const handleSyncCoScreen = (patch: {
    coControlGranted?: boolean;
    strokesJson?: string;
    pinsJson?: string;
  }) => {
    if (!activeLiveCallId) return;
    const wsId = enterprise.workspace?.id;
    const existing = liveTeamCalls.find((c) => c.id === activeLiveCallId);
    if (!existing || !wsId) return;
    const nowIso = new Date().toISOString();
    const updated: LiveTeamCallDoc = {
      ...existing,
      ...patch,
      updatedAt: nowIso,
    };
    setLiveTeamCalls((prev) => upsertById(prev, updated, 30));
    if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
      publishTeamLiveEvent(
        { kind: 'coscreen', callId: existing.id, ...patch, updatedAt: nowIso },
        existing.teamId,
      );
      void updateDoc(doc(db, 'workspaces', wsId, 'teamCalls', existing.id), {
        ...patch,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    } else {
      broadcastTeamDemo({ type: 'call_upsert', wsId, call: updated });
    }
    if (patch.coControlGranted !== undefined) {
      emitTeamAlert({
        teamId: existing.teamId,
        teamName: existing.teamName,
        kind: 'coscreen',
        title: patch.coControlGranted ? 'Co-Control Granted' : 'Co-Control Paused',
        body: patch.coControlGranted
          ? `${userProfile.displayName} enabled shared control on ${existing.title}.`
          : `${userProfile.displayName} paused shared control on ${existing.title}.`,
        actionRefId: existing.id,
      });
    }
  };

  const handleChangeMemberRole = async (
    uid: string,
    role: WorkspaceRole,
  ): Promise<{ ok: boolean; message?: string }> => {
    const ws = enterprise.workspace;
    const wsId = ws?.id;
    if (!ws || !wsId) return { ok: false, message: 'No active workspace.' };
    const actor = enterprise.members.find((m) => m.uid === userProfile.uid);
    const target = enterprise.members.find((m) => m.uid === uid);
    if (!target) return { ok: false, message: 'Member not found.' };
    if (!canMemberAssignRole(actor, ws, target, role)) {
      return {
        ok: false,
        message: 'Only the workspace creator (Owner) can promote or remove Admins.',
      };
    }

    const nextExpiresIso =
      role === 'guest' && !target.expiresAt
        ? new Date(Date.now() + 7 * 86400_000).toISOString()
        : target.expiresAt;

    const prevMembers = enterprise.members;
    setEnterprise((prev) => {
      const nextMembers = prev.members.map((m) =>
        m.uid === uid
          ? {
              ...m,
              role,
              status: 'active' as const,
              expiresAt: nextExpiresIso,
            }
          : m,
      );
      return {
        ...prev,
        members: nextMembers,
        membersByWorkspace: {
          ...(prev.membersByWorkspace || {}),
          [wsId]: nextMembers,
        },
      };
    });

    if (!isDemoMode && fbUser && fbUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'workspaces', wsId, 'members', uid), {
          role,
          status: 'active',
          ...(role === 'guest' && nextExpiresIso
            ? { expiresAt: Timestamp.fromDate(new Date(nextExpiresIso)) }
            : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        setEnterprise((prev) => ({
          ...prev,
          members: prevMembers,
          membersByWorkspace: {
            ...(prev.membersByWorkspace || {}),
            [wsId]: prevMembers,
          },
        }));
        return {
          ok: false,
          message:
            err instanceof Error
              ? `Could not update role: ${err.message}`
              : 'Permission denied updating member role.',
        };
      }
    }

    const targetTeamId = target.teamId || ws.teams[0]?.id || wsId;
    emitTeamAlert({
      teamId: targetTeamId,
      teamName: ws.teams.find((t) => t.id === targetTeamId)?.name || ws.name,
      kind: 'role',
      title: 'Role Updated',
      body: `${userProfile.displayName} updated ${target.displayName} to ${role}.`,
    });
    appendAuditLog('admin.member.role_updated', target.displayName, `Role changed to ${role}`);
    return {
      ok: true,
      message: `${target.displayName} is now ${role === 'admin' ? 'an Admin' : role}.`,
    };
  };

  const finalizeGroupCall = (endForAll: boolean) => {
    if (!activeGroupCall) return;
    const endedIso = new Date().toISOString();
    const startMs = Date.parse(activeGroupCall.startedAt);
    const durationSec = Number.isNaN(startMs)
      ? 12
      : Math.max(1, Math.round((Date.now() - startMs) / 1000));
    const finished: GroupCallRecord = {
      ...activeGroupCall,
      status: 'ENDED',
      endedAt: endedIso,
      durationSec,
    };
    setEnterprise((prev) => ({
      ...prev,
      callHistory: [finished, ...prev.callHistory],
    }));

    const wsId = enterprise.workspace?.id;
    const liveCall = activeLiveCallId
      ? liveTeamCalls.find((c) => c.id === activeLiveCallId)
      : undefined;
    if (liveCall && wsId) {
      const wasJoined = liveCall.activeParticipantUids.includes(userProfile.uid);
      const remaining = liveCall.activeParticipantUids.filter((u) => u !== userProfile.uid);
      const shouldEnd =
        endForAll ||
        liveCall.initiatorUid === userProfile.uid ||
        (wasJoined && remaining.length === 0);
      const updated: LiveTeamCallDoc = {
        ...liveCall,
        activeParticipantUids: shouldEnd ? [] : remaining,
        status: shouldEnd ? 'ENDED' : 'ACTIVE',
        updatedAt: endedIso,
        ...(shouldEnd ? { endedAt: endedIso } : {}),
      };
      setLiveTeamCalls((prev) => upsertById(prev, updated, 30));
      if (wasJoined || shouldEnd) {
        if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
          publishTeamLiveEvent(
            {
              kind: 'call_end',
              callId: liveCall.id,
              endForAll: shouldEnd,
              uid: userProfile.uid,
              updatedAt: endedIso,
            },
            liveCall.teamId,
          );
          void updateDoc(doc(db, 'workspaces', wsId, 'teamCalls', liveCall.id), {
            activeParticipantUids: shouldEnd ? [] : arrayRemove(userProfile.uid),
            ...(shouldEnd ? { status: 'ENDED', endedAt: serverTimestamp() } : {}),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        } else {
          broadcastTeamDemo({ type: 'call_upsert', wsId, call: updated });
        }
      }
    }

    setActiveGroupCall(null);
    setActiveLiveCallId(null);
    setGroupCallFlags({ screenShare: false, coScreen: false });
  };

  const handleEndGroupCall = () => finalizeGroupCall(false);
  const handleEndGroupCallForAll = () => finalizeGroupCall(true);

  const handleTaskStatusUpdate = (taskId: string, status: TaskStatus) => {
    const nowIso = new Date().toISOString();
    const existing = enterprise.tasks.find((t) => t.id === taskId);
    if (existing) {
      const gate = canTransitionTaskStatusWithProof(existing, status);
      if (!gate.allowed) {
        setProofSheetTaskId(existing.id);
        setComplianceBanner(gate.reason || 'Attach and accept proof before marking Done.');
        return;
      }
    }
    setEnterprise((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status, updatedAt: nowIso } : t)),
    }));
    if (
      !isDemoMode &&
      fbUser &&
      fbUser.emailVerified &&
      existing?.workspaceId &&
      existing.workspaceId !== 'personal'
    ) {
      publishTeamLiveEvent({
        kind: 'task_status',
        taskId,
        status,
        updatedAt: nowIso,
      });
      void updateDoc(doc(db, 'workspaces', existing.workspaceId, 'tasks', taskId), {
        status,
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    } else if (existing?.workspaceId) {
      broadcastTeamDemo({
        type: 'task_status',
        wsId: existing.workspaceId,
        taskId,
        status,
        updatedAt: nowIso,
      });
    }
    if (existing?.channelId) {
      const label = status === 'todo' ? 'To Do' : status === 'in_progress' ? 'In Progress' : 'Done';
      postChannelMessage(
        existing.channelId,
        `Task status updated: "${existing.title}" → ${label} (by ${userProfile.displayName}).`,
        { isBot: true },
      );
    } else if (existing?.sourceConversationId) {
      const targetConv = conversations.find((c) => c.id === existing.sourceConversationId);
      if (targetConv) {
        const label = status === 'todo' ? 'To Do' : status === 'in_progress' ? 'In Progress' : 'Done';
        void dispatchMessageToConversation(targetConv.id, targetConv.peerUid, {
          body: `Task status updated: "${existing.title}" → ${label}.`,
        });
      }
    }
    if (existing) {
      appendAuditLog('task.status.updated', existing.title, `Status changed to ${status}`);
    }
  };

  const handleBotButtonAction = (btn: BotInteractiveButton) => {
    if (btn.action === 'open_workhub') {
      handleChangeSidebarTab('workhub');
      return;
    }
    if (btn.action === 'complete_task' && btn.targetId) {
      handleTaskStatusUpdate(btn.targetId, 'done');
      return;
    }
    if ((btn.action === 'approve_item' || btn.action === 'reject_item') && btn.targetId) {
      const decision = btn.action === 'approve_item' ? 'approved' : 'rejected';
      const nowIso = new Date().toISOString();
      const target = enterprise.approvals.find((a) => a.id === btn.targetId);
      if (!target) {
        setComplianceBanner('Approval request not found.');
        return;
      }
      const access = canDecideApproval(target, userProfile.uid);
      if (!access.allowed) {
        setComplianceBanner(
          access.reason || 'Only the assigned approver can decide this request.',
        );
        return;
      }
      const nextEntry = {
        id: makeClientId('aud'),
        actorUid: userProfile.uid,
        actorName: userProfile.displayName,
        action: decision as 'approved' | 'rejected',
        comment: 'Actioned via interactive bot button in chat.',
        timestamp: nowIso,
      };
      setEnterprise((prev) => ({
        ...prev,
        approvals: prev.approvals.map((a) =>
          a.id === btn.targetId
            ? {
                ...a,
                status: decision,
                updatedAt: nowIso,
                auditTrail: [...a.auditTrail, nextEntry],
              }
            : a,
        ),
      }));
      if (
        !isDemoMode &&
        fbUser &&
        fbUser.emailVerified &&
        target.workspaceId &&
        target.workspaceId !== 'personal'
      ) {
        void updateDoc(doc(db, 'workspaces', target.workspaceId, 'approvals', btn.targetId), {
          status: decision,
          auditTrail: [...target.auditTrail, nextEntry].slice(-50),
          updatedAt: serverTimestamp(),
        }).catch((err) => {
          console.error('[Approvals] Bot decision failed to sync:', err);
          setComplianceBanner(
            'Could not sync approval decision to the workspace. Only the assigned approver can approve.',
          );
        });
      }
      if (activeChannelId) {
        postChannelMessage(
          activeChannelId,
          `Approval ${decision} by ${userProfile.displayName}.`,
          { isBot: true },
        );
      }
      return;
    }
    if (btn.action === 'rsvp_going' && btn.targetId) {
      const targetMeeting = enterprise.meetings.find((m) => m.id === btn.targetId);
      setEnterprise((prev) => ({
        ...prev,
        meetings: prev.meetings.map((m) =>
          m.id === btn.targetId ? { ...m, rsvps: { ...m.rsvps, [userProfile.uid]: 'going' } } : m,
        ),
      }));
      if (
        !isDemoMode &&
        fbUser &&
        fbUser.emailVerified &&
        targetMeeting?.workspaceId &&
        targetMeeting.workspaceId !== 'personal'
      ) {
        publishTeamLiveEvent({
          kind: 'meeting_rsvp',
          meetingId: btn.targetId,
          uid: fbUser.uid,
          status: 'going',
        });
        void updateDoc(doc(db, 'workspaces', targetMeeting.workspaceId, 'meetings', btn.targetId), {
          rsvps: { ...targetMeeting.rsvps, [fbUser.uid]: 'going' },
          updatedAt: serverTimestamp(),
        }).catch(() => undefined);
      } else if (targetMeeting?.workspaceId) {
        broadcastTeamDemo({
          type: 'meeting_rsvp',
          wsId: targetMeeting.workspaceId,
          meetingId: btn.targetId,
          uid: userProfile.uid,
          status: 'going',
        });
      }
      if (activeChannelId) {
        postChannelMessage(activeChannelId, `${userProfile.displayName} RSVP'd Going.`, {
          isBot: true,
        });
      }
    }
  };

  const nowInviteCheckMs = Date.now();
  const incomingTeamInvites = enterprise.invites.filter((inv) => {
    if (inv.accepted || (inv.status && inv.status !== 'active')) return false;
    if (inv.toUid !== userProfile.uid) return false;
    const exp = Date.parse(inv.expiresAt);
    return Number.isNaN(exp) || exp > nowInviteCheckMs;
  });

  const handleRespondTeamInvite = async (
    inv: WorkspaceInvite,
    accept: boolean,
  ): Promise<{ ok: boolean; message: string }> => {
    if (isDemoMode || !fbUser || !fbUser.emailVerified) {
      setEnterprise((prev) => ({
        ...prev,
        invites: prev.invites.map((item) =>
          item.token === inv.token
            ? { ...item, status: accept ? 'accepted' : 'declined', accepted: accept }
            : item,
        ),
      }));
      setComplianceBanner(
        accept
          ? `You joined ${inv.workspaceName || 'the workspace'}.`
          : `Declined invite to ${inv.workspaceName || 'the workspace'}.`,
      );
      return {
        ok: true,
        message: accept
          ? `Joined ${inv.workspaceName || 'workspace'}.`
          : 'Invite declined.',
      };
    }

    try {
      if (!accept) {
        await updateDoc(doc(db, 'workspaceInvites', inv.token), {
          status: 'declined',
          acceptedByUid: fbUser.uid,
          acceptedAt: serverTimestamp(),
        });
        setEnterprise((prev) => ({
          ...prev,
          invites: prev.invites.map((item) =>
            item.token === inv.token ? { ...item, status: 'declined', accepted: false } : item,
          ),
        }));
        setComplianceBanner(`Declined invite to ${inv.workspaceName || 'workspace'}.`);
        return { ok: true, message: 'Invite declined.' };
      }

      const batch = writeBatch(db);
      const memberRef = doc(db, 'workspaces', inv.workspaceId, 'members', fbUser.uid);
      const wsRef = doc(db, 'workspaces', inv.workspaceId);
      const invRef = doc(db, 'workspaceInvites', inv.token);

      batch.set(memberRef, {
        uid: fbUser.uid,
        displayName: userProfile.displayName.slice(0, 80),
        email: userProfile.email.slice(0, 254),
        role: inv.role === 'moderator' || inv.role === 'guest' ? inv.role : 'member',
        status: 'active',
        ...(inv.departmentId ? { departmentId: inv.departmentId } : {}),
        ...(inv.teamId ? { teamId: inv.teamId } : {}),
        inviteToken: inv.token,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.update(wsRef, {
        memberIds: arrayUnion(fbUser.uid),
        updatedAt: serverTimestamp(),
      });
      batch.update(invRef, {
        status: 'accepted',
        acceptedByUid: fbUser.uid,
        acceptedAt: serverTimestamp(),
      });
      await batch.commit();

      setEnterprise((prev) => ({
        ...prev,
        invites: prev.invites.map((item) =>
          item.token === inv.token ? { ...item, status: 'accepted', accepted: true } : item,
        ),
      }));
      setActiveTab('workspaces');
      setComplianceBanner(`You joined ${inv.workspaceName || 'the workspace'}!`);
      return { ok: true, message: `You joined ${inv.workspaceName || 'the workspace'}!` };
    } catch (err) {
      console.warn('Could not respond to workspace invite:', err);
      const code = err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
      const msg =
        code === 'permission-denied'
          ? 'Could not respond to invite (permission-denied). Make sure the latest Firestore rules are published.'
          : `Could not respond to invite${code ? ` (${code})` : ''}. It may have expired.`;
      setComplianceBanner(msg);
      return { ok: false, message: msg };
    }
  };

  const handleRevokeTeamInvite = async (inv: WorkspaceInvite) => {
    setEnterprise((prev) => ({
      ...prev,
      invites: prev.invites.map((item) =>
        item.token === inv.token ? { ...item, status: 'revoked', accepted: false } : item,
      ),
    }));
    if (!isDemoMode && fbUser && fbUser.emailVerified) {
      try {
        await updateDoc(doc(db, 'workspaceInvites', inv.token), {
          status: 'revoked',
        });
      } catch {
        setComplianceBanner(
          'Could not cancel invite on server. Make sure the latest Firestore rules are deployed.',
        );
      }
    }
  };

  const handleAcceptWorkspaceInvite = async () => {
    if (!pendingInvite || !fbUser || !fbUser.emailVerified || acceptingInvite) return;
    setAcceptingInvite(true);
    try {
      const res = await handleRespondTeamInvite(
        {
          id: pendingInvite.token,
          token: pendingInvite.token,
          workspaceId: pendingInvite.workspaceId,
          workspaceName: pendingInvite.workspaceName,
          channel: 'link',
          target: window.location.href,
          role: pendingInvite.role,
          createdBy: '',
          fromName: pendingInvite.fromName,
          departmentId: pendingInvite.departmentId,
          teamId: pendingInvite.teamId,
          status: 'active',
          createdAt: new Date().toISOString(),
          expiresAt: new Date(pendingInvite.expiresAtMs).toISOString(),
          accepted: false,
        },
        true,
      );
      if (res.ok) {
        const nextUrl = new URL(window.location.href);
        nextUrl.searchParams.delete('invite');
        window.history.replaceState({}, '', nextUrl.pathname + nextUrl.search + nextUrl.hash);
        setPendingInvite(null);
      }
    } finally {
      setAcceptingInvite(false);
    }
  };

  const aiSummaryOptInEnabled = aiSummaryTarget
    ? aiSummaryTarget.kind === 'channel'
      ? Boolean(enterprise.channels.find((c) => c.id === aiSummaryTarget.id)?.aiSummaryOptIn)
      : Boolean(aiOptInByConv[aiSummaryTarget.id])
    : false;

  const activeDashboardInvite = !pendingInvite
    ? incomingTeamInvites.find((inv) => !dismissedInviteTokens.includes(inv.token)) || null
    : null;

  const activeLiveCallsForWs = liveTeamCalls.filter(
    (c) =>
      c.status === 'ACTIVE' &&
      c.activeParticipantUids.length > 0 &&
      (!enterprise.workspace || c.workspaceId === enterprise.workspace.id),
  );
  const bannerLiveCall = !activeLiveCallId
    ? activeLiveCallsForWs.find((c) => !dismissedLiveCallIds.includes(c.id)) || null
    : null;
  const activeLiveCallDoc = activeLiveCallId
    ? liveTeamCalls.find((c) => c.id === activeLiveCallId) || null
    : null;

  return (
    <div className="h-dvh w-full flex bg-[#F5F8FC] overflow-hidden relative">
      {bannerLiveCall && (
        <div
          role="status"
          aria-live="polite"
          aria-label="Live team call"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-[48] w-[calc(100%-24px)] max-w-md rounded-2xl border border-emerald-300 bg-emerald-600 text-white shadow-xl p-3 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold truncate flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse shrink-0" />
              {bannerLiveCall.title}
            </p>
            <p className="text-[11px] text-emerald-50 truncate">
              {bannerLiveCall.initiatorName} started · {bannerLiveCall.activeParticipantUids.length} in room
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                setDismissedLiveCallIds((prev) => [...prev, bannerLiveCall.id])
              }
              className="h-8 px-2.5 rounded-lg text-xs font-medium text-emerald-50 hover:bg-emerald-700 cursor-pointer"
            >
              Dismiss
            </button>
            <button
              type="button"
              onClick={() => handleJoinLiveTeamCall(bannerLiveCall)}
              className="h-8 px-3 rounded-lg bg-white text-emerald-700 text-xs font-bold hover:bg-emerald-50 cursor-pointer"
            >
              Join Now
            </button>
          </div>
        </div>
      )}
      {liveToastAlert && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-[48] w-[calc(100%-24px)] max-w-sm rounded-2xl border border-[#0E4DA4]/25 bg-white shadow-xl p-3 flex items-start justify-between gap-2.5"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              {liveToastAlert.teamName}: {liveToastAlert.title}
            </p>
            <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
              {liveToastAlert.body}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setSelectedTeamHubTab(hubTabForAlertKind(liveToastAlert.kind));
                setSelectedTeamIdForHub(liveToastAlert.teamId);
                handleMarkAlertRead(liveToastAlert.id);
                setLiveToastAlert(null);
              }}
              className="h-7 px-2.5 rounded-lg bg-[#0E4DA4] text-white text-[11px] font-semibold hover:bg-[#093575] cursor-pointer"
            >
              Open
            </button>
            <button
              type="button"
              onClick={() => setLiveToastAlert(null)}
              aria-label="Dismiss notification"
              className="h-7 px-2 rounded-lg text-[11px] text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
      )}
      <TeamNotificationsBell
        alerts={teamAlerts}
        activeTeamCalls={activeLiveCallsForWs}
        currentUid={userProfile.uid}
        onMarkAllRead={handleMarkAllAlertsRead}
        onMarkAlertRead={handleMarkAlertRead}
        onOpenTeam={(teamId, alertKind) => {
          setSelectedTeamHubTab(alertKind ? hubTabForAlertKind(alertKind) : 'overview');
          setSelectedTeamIdForHub(teamId);
        }}
        onJoinCall={handleJoinLiveTeamCall}
      />
      {pendingInvite && (
        <div
          role="dialog"
          aria-label="Workspace invitation"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-md rounded-2xl border border-[#0E4DA4]/25 bg-white shadow-lg p-3.5 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              Join {pendingInvite.workspaceName}
            </p>
            <p className="text-[11px] text-slate-600 truncate">
              {pendingInvite.fromName ? `${pendingInvite.fromName} invited you as ` : 'Invited as '}
              <span className="capitalize font-semibold">{pendingInvite.role}</span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPendingInvite(null)}
              className="h-8 px-2.5 rounded-lg text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              Later
            </button>
            <button
              type="button"
              disabled={acceptingInvite}
              onClick={() => void handleAcceptWorkspaceInvite()}
              className="h-8 px-3 rounded-lg bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 cursor-pointer"
            >
              {acceptingInvite ? 'Joining...' : 'Accept'}
            </button>
          </div>
        </div>
      )}
      {activeDashboardInvite && (
        <div
          role="dialog"
          aria-label="Team invite request"
          className="fixed top-3 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-md rounded-2xl border border-[#0E4DA4]/25 bg-white shadow-lg p-3.5 flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              Team Invite: {activeDashboardInvite.workspaceName || 'Workspace'}
            </p>
            <p className="text-[11px] text-slate-600 truncate">
              {activeDashboardInvite.fromName
                ? `${activeDashboardInvite.fromName} invited you as `
                : 'Invited as '}
              <span className="capitalize font-semibold">{activeDashboardInvite.role}</span>
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={acceptingInvite}
              onClick={() =>
                setDismissedInviteTokens((prev) => [...prev, activeDashboardInvite.token])
              }
              className="h-8 px-2 rounded-lg text-xs text-slate-500 hover:bg-slate-100 cursor-pointer"
            >
              Later
            </button>
            <button
              type="button"
              disabled={acceptingInvite}
              onClick={async () => {
                setAcceptingInvite(true);
                try {
                  await handleRespondTeamInvite(activeDashboardInvite, false);
                } finally {
                  setAcceptingInvite(false);
                }
              }}
              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
            >
              Decline
            </button>
            <button
              type="button"
              disabled={acceptingInvite}
              onClick={async () => {
                setAcceptingInvite(true);
                try {
                  await handleRespondTeamInvite(activeDashboardInvite, true);
                } finally {
                  setAcceptingInvite(false);
                }
              }}
              className="h-8 px-3 rounded-lg bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 cursor-pointer"
            >
              {acceptingInvite ? 'Joining...' : 'Accept'}
            </button>
          </div>
        </div>
      )}
      <Sidebar
        user={userProfile}
        discoverable={discoverable}
        activeTab={activeTab}
        onChangeTab={handleChangeSidebarTab}
        conversations={enrichedConversations}
        hiddenConversationIds={enterprise.hiddenConversationIds}
        hiddenVaultUnlocked={hiddenVaultUnlocked}
        messagesByConv={messagesByConv}
        contacts={contacts}
        directoryUsers={directoryUsers}
        contactRequests={contactRequests}
        activeConversationId={activeConvId}
        activeChannelId={activeChannelId}
        onSelectConversation={handleSelectConversation}
        onStartChatWithContact={handleStartChatWithContact}
        onSyncContactEmail={handleSyncContactEmail}
        onSendContactRequest={handleSendContactRequest}
        onRespondContactRequest={handleRespondContactRequest}
        onCancelContactRequest={handleCancelContactRequest}
        onSaveProfile={handleSaveProfile}
        isOfflineSimulated={effectiveOffline}
        onToggleOffline={() => setIsOfflineSimulated((v) => !v)}
        outboxCount={outboxQueue.length}
        pushEnabled={pushEnabled}
        onTogglePush={handleTogglePush}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled((v) => !v)}
        totalUnreadMessages={totalUnreadCount}
        totalReceivedMessages={totalReceivedCount}
        onOpenMobileModal={() => setMobileModalOpen(true)}
        onSignOut={handleSignOut}
        isDemoMode={isDemoMode}
        workspace={enterprise.workspace}
        workspaces={workspaces}
        channels={workspaceChannels}
        members={enterprise.members}
        invites={enterprise.invites}
        incomingTeamInvites={incomingTeamInvites}
        onRespondTeamInvite={handleRespondTeamInvite}
        onRevokeTeamInvite={handleRevokeTeamInvite}
        focusMode={enterprise.focusMode}
        hasPinConfigured={Boolean(appLockConfig)}
        openWorkItemsCount={openWorkItemsCount}
        onSelectWorkspace={(wsId) => {
          const found = workspaces.find((w) => w.id === wsId);
          if (found) {
            setEnterprise((prev) => {
              const fallbackOwner = buildWorkspaceMemberRecord({
                uid: userProfile.uid,
                displayName: userProfile.displayName,
                email: userProfile.email,
                role: 'owner',
              });
              const wsMembers = prev.membersByWorkspace?.[wsId] || [fallbackOwner];
              return {
                ...prev,
                workspace: found,
                members: wsMembers,
              };
            });
            setActiveChannelId((cur) => {
              if (!cur) return null;
              const belongs = enterprise.channels.some((c) => c.id === cur && c.workspaceId === wsId);
              return belongs ? cur : null;
            });
          }
        }}
        onSelectChannel={handleSelectChannel}
        onCreateWorkspace={async (name, description, departmentName, teamName) => {
          const cleanName = name.trim();
          if (!cleanName) {
            return { ok: false, message: 'Enter a workspace name.' };
          }
          const wsId = makeClientId('ws');
          const cleanTeam = teamName.trim();
          // If a team is specified without a department, create a General department so the team is never dropped.
          const cleanDept = departmentName.trim() || (cleanTeam ? 'General' : '');
          const deptId = cleanDept ? makeClientId('dept') : undefined;
          const teamId = cleanTeam && deptId ? makeClientId('team') : undefined;
          const chGeneralId = makeClientId('ch');
          const nowIso = new Date().toISOString();

          const departments: WorkspaceDepartment[] = deptId
            ? [{ id: deptId, name: cleanDept, leadUid: userProfile.uid }]
            : [];
          const teams: WorkspaceTeam[] =
            teamId && deptId
              ? [{ id: teamId, departmentId: deptId, name: cleanTeam, memberUids: [userProfile.uid] }]
              : [];

          const newWs: Workspace = {
            id: wsId,
            name: cleanName,
            description: description.trim(),
            ownerUid: userProfile.uid,
            memberIds: [userProfile.uid],
            departments,
            teams,
            retentionDays: 365,
            legalHold: false,
            createdAt: nowIso,
          };
          const ownerMember = buildWorkspaceMemberRecord({
            uid: userProfile.uid,
            displayName: userProfile.displayName,
            email: userProfile.email,
            role: 'owner',
            departmentId: deptId,
            teamId,
          });
          const starterCh: WorkspaceChannel = {
            id: chGeneralId,
            workspaceId: wsId,
            name: 'general',
            topic: `General channel for ${cleanName}`,
            kind: 'standard',
            ...(deptId ? { departmentId: deptId } : {}),
            ...(teamId ? { teamId } : {}),
            disappearingTtlSec: 0,
            aiSummaryOptIn: true,
            createdBy: userProfile.uid,
            createdAt: nowIso,
          };

          const prevWorkspaces = workspaces;
          const prevEnterprise = enterprise;
          const prevActiveChannelId = activeChannelId;
          const prevActiveConvId = activeConvId;

          pendingWorkspacesRef.current.set(wsId, newWs);
          setWorkspaces((prev) => [newWs, ...prev]);
          setEnterprise((prev) => ({
            ...prev,
            workspace: newWs,
            members: [ownerMember],
            membersByWorkspace: {
              ...(prev.membersByWorkspace || {}),
              [wsId]: [ownerMember],
            },
            channels: [starterCh, ...prev.channels],
          }));
          const isDesktopViewport =
            typeof window === 'undefined' ? true : window.innerWidth >= 768;
          if (isDesktopViewport) {
            setActiveChannelId(chGeneralId);
            setActiveConvId(null);
          }
          appendAuditLog(
            'workspace.created',
            cleanName,
            [cleanDept && `Department ${cleanDept}`, cleanTeam && `Team ${cleanTeam}`]
              .filter(Boolean)
              .join(' / ') || 'Organization created',
          );

          if (!isDemoMode && fbUser && fbUser.emailVerified) {
            try {
              // Step 1: commit workspace + owner membership together first so members/{uid} exists
              // before creating #general (which checks isWorkspaceModeratorOrAbove via exists/get).
              const batch = writeBatch(db);
              batch.set(doc(db, 'workspaces', wsId), {
                id: wsId,
                name: cleanName.slice(0, 100),
                description: description.trim().slice(0, 300),
                ownerUid: fbUser.uid,
                memberIds: [fbUser.uid],
                departments: departments.slice(0, 50),
                teams: teams.slice(0, 100),
                retentionDays: 365,
                legalHold: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              batch.set(doc(db, 'workspaces', wsId, 'members', fbUser.uid), {
                uid: fbUser.uid,
                displayName: userProfile.displayName.slice(0, 80),
                email: userProfile.email.slice(0, 254),
                role: 'owner',
                status: 'active',
                ...(deptId ? { departmentId: deptId } : {}),
                ...(teamId ? { teamId } : {}),
                joinedAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              await batch.commit();

              // Step 2: create the starter #general channel now that owner membership exists.
              await setDoc(doc(db, 'workspaces', wsId, 'channels', chGeneralId), {
                id: chGeneralId,
                workspaceId: wsId,
                name: 'general',
                topic: `General channel for ${cleanName}`.slice(0, 240),
                kind: 'standard',
                ...(deptId ? { departmentId: deptId } : {}),
                ...(teamId ? { teamId } : {}),
                disappearingTtlSec: 0,
                aiSummaryOptIn: true,
                createdBy: fbUser.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              pendingWorkspacesRef.current.delete(wsId);
              return { ok: true, message: `Workspace "${cleanName}" created.` };
            } catch (err) {
              pendingWorkspacesRef.current.delete(wsId);
              const code =
                err && typeof err === 'object' && 'code' in err
                  ? String((err as { code?: unknown }).code || '')
                  : '';
              const isPerm = code.includes('permission-denied');
              if (isPerm) {
                setWorkspaces(prevWorkspaces);
                setEnterprise(prevEnterprise);
                setActiveChannelId(prevActiveChannelId);
                setActiveConvId(prevActiveConvId);
                return {
                  ok: false,
                  message:
                    'Could not save workspace (permission-denied). Publish the latest Firestore rules in Firebase Console and try again.',
                };
              }
              return {
                ok: false,
                message: `Workspace could not be saved to Firebase (${code || 'network error'}). Please try again.`,
              };
            }
          }
          pendingWorkspacesRef.current.delete(wsId);
          return { ok: true, message: `Workspace "${cleanName}" created.` };
        }}
        onCreateChannel={async (name, topic, kind: ChannelKind, departmentId?: string, teamId?: string) => {
          if (!enterprise.workspace) return { ok: false, message: 'No active workspace selected.' };
          const wsId = enterprise.workspace.id;
          const cleanName = name.toLowerCase().replace(/[^a-z0-9-_]+/g, '-').replace(/^-|-$/g, '') || 'channel';
          const chId = makeClientId('ch');
          const newCh: WorkspaceChannel = {
            id: chId,
            workspaceId: wsId,
            name: cleanName,
            topic: topic || `${cleanName} team collaboration`,
            kind,
            ...(departmentId ? { departmentId } : {}),
            ...(teamId ? { teamId } : {}),
            disappearingTtlSec: 0,
            aiSummaryOptIn: false,
            createdBy: userProfile.uid,
            createdAt: new Date().toISOString(),
          };
          setEnterprise((prev) => ({
            ...prev,
            channels: [...prev.channels, newCh],
          }));
          const isDesktopViewport =
            typeof window === 'undefined' ? true : window.innerWidth >= 768;
          if (isDesktopViewport) {
            setActiveChannelId(chId);
            setActiveConvId(null);
          }
          appendAuditLog('channel.created', `#${cleanName}`, `Kind: ${kind}`);

          if (!isDemoMode && fbUser && fbUser.emailVerified) {
            try {
              await setDoc(doc(db, 'workspaces', wsId, 'channels', chId), {
                id: chId,
                workspaceId: wsId,
                name: cleanName.slice(0, 80),
                topic: (topic || `${cleanName} team collaboration`).slice(0, 240),
                kind,
                ...(departmentId ? { departmentId } : {}),
                ...(teamId ? { teamId } : {}),
                disappearingTtlSec: 0,
                aiSummaryOptIn: false,
                createdBy: fbUser.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              const code =
                err && typeof err === 'object' && 'code' in err
                  ? String((err as { code?: unknown }).code || '')
                  : '';
              return {
                ok: false,
                message: `Could not save #${cleanName} (${code || 'error'}). Make sure the latest Firestore rules are published.`,
              };
            }
          }
          return { ok: true, message: `Channel #${cleanName} created.` };
        }}
        onCreateDepartment={async (name, leadUid) => {
          if (!enterprise.workspace) return { ok: false, message: 'No active workspace selected.' };
          const prevWs = enterprise.workspace;
          const updatedWs = addDepartmentToWorkspace(
            prevWs,
            name,
            leadUid || userProfile.uid,
          );
          pendingWorkspacePatchesRef.current.set(updatedWs.id, updatedWs);
          setWorkspaces((prev) => prev.map((w) => (w.id === updatedWs.id ? updatedWs : w)));
          setEnterprise((prev) => ({ ...prev, workspace: updatedWs }));
          appendAuditLog('department.created', name, 'Added department to workspace');
          if (!isDemoMode && fbUser && fbUser.emailVerified) {
            try {
              await updateDoc(doc(db, 'workspaces', updatedWs.id), {
                departments: updatedWs.departments.slice(0, 50),
                updatedAt: serverTimestamp(),
              });
              pendingWorkspacePatchesRef.current.delete(updatedWs.id);
            } catch (err) {
              pendingWorkspacePatchesRef.current.delete(updatedWs.id);
              setWorkspaces((prev) => prev.map((w) => (w.id === prevWs.id ? prevWs : w)));
              setEnterprise((prev) => ({ ...prev, workspace: prevWs }));
              const code =
                err && typeof err === 'object' && 'code' in err
                  ? String((err as { code?: unknown }).code || '')
                  : '';
              return {
                ok: false,
                message: `Could not save department (${code || 'error'}). Publish the latest Firestore rules and try again.`,
              };
            }
          } else {
            pendingWorkspacePatchesRef.current.delete(updatedWs.id);
          }
          return { ok: true, message: `Department "${name.trim()}" created.` };
        }}
        onCreateTeam={async (departmentId, name, memberUids) => {
          if (!enterprise.workspace) return { ok: false, message: 'No active workspace selected.' };
          const prevWs = enterprise.workspace;
          let baseWs = prevWs;
          let targetDeptId = departmentId;
          let createdDefaultDept = false;
          if (!targetDeptId || !baseWs.departments.some((d) => d.id === targetDeptId)) {
            if (baseWs.departments.length > 0) {
              targetDeptId = baseWs.departments[0].id;
            } else {
              baseWs = addDepartmentToWorkspace(baseWs, 'General', userProfile.uid);
              targetDeptId = baseWs.departments[0].id;
              createdDefaultDept = true;
            }
          }
          const updatedWs = addTeamToWorkspace(
            baseWs,
            targetDeptId,
            name,
            memberUids,
          );
          pendingWorkspacePatchesRef.current.set(updatedWs.id, updatedWs);
          setWorkspaces((prev) => prev.map((w) => (w.id === updatedWs.id ? updatedWs : w)));
          setEnterprise((prev) => ({ ...prev, workspace: updatedWs }));
          appendAuditLog('team.created', name, 'Added team to workspace');
          if (!isDemoMode && fbUser && fbUser.emailVerified) {
            try {
              const patch: Record<string, unknown> = {
                teams: updatedWs.teams.slice(0, 100),
                updatedAt: serverTimestamp(),
              };
              if (createdDefaultDept) {
                patch.departments = updatedWs.departments.slice(0, 50);
              }
              await updateDoc(doc(db, 'workspaces', updatedWs.id), patch);
              pendingWorkspacePatchesRef.current.delete(updatedWs.id);
            } catch (err) {
              pendingWorkspacePatchesRef.current.delete(updatedWs.id);
              setWorkspaces((prev) => prev.map((w) => (w.id === prevWs.id ? prevWs : w)));
              setEnterprise((prev) => ({ ...prev, workspace: prevWs }));
              const code =
                err && typeof err === 'object' && 'code' in err
                  ? String((err as { code?: unknown }).code || '')
                  : '';
              return {
                ok: false,
                message: `Could not save team (${code || 'error'}). Publish the latest Firestore rules and try again.`,
              };
            }
          } else {
            pendingWorkspacePatchesRef.current.delete(updatedWs.id);
          }
          return { ok: true, message: `Team "${name.trim()}" created.` };
        }}
        onToggleTeamMember={(teamId, memberUid) => {
          if (!enterprise.workspace) return;
          const prevWs = enterprise.workspace;
          const updatedWs = toggleMemberInTeam(prevWs, teamId, memberUid);
          pendingWorkspacePatchesRef.current.set(updatedWs.id, updatedWs);
          setWorkspaces((prev) => prev.map((w) => (w.id === updatedWs.id ? updatedWs : w)));
          setEnterprise((prev) => ({ ...prev, workspace: updatedWs }));
          if (!isDemoMode && fbUser && fbUser.emailVerified) {
            void updateDoc(doc(db, 'workspaces', updatedWs.id), {
              teams: updatedWs.teams.slice(0, 100),
              updatedAt: serverTimestamp(),
            })
              .then(() => {
                pendingWorkspacePatchesRef.current.delete(updatedWs.id);
              })
              .catch(() => {
                pendingWorkspacePatchesRef.current.delete(updatedWs.id);
                setWorkspaces((prev) => prev.map((w) => (w.id === prevWs.id ? prevWs : w)));
                setEnterprise((prev) => ({ ...prev, workspace: prevWs }));
              });
          } else {
            pendingWorkspacePatchesRef.current.delete(updatedWs.id);
          }
        }}
        onAddMember={async (input) => {
          if (!enterprise.workspace) return { ok: false, message: 'No active workspace selected.' };
          const ws = enterprise.workspace;
          const wsId = ws.id;
          let resolvedUid = input.uid?.trim();
          let matchedAccount = Boolean(resolvedUid);
          let resolvedName = input.displayName.trim();
          const normalizedEmail = input.email ? normalizeEmail(input.email) : '';
          const safeRole: 'moderator' | 'member' | 'guest' =
            input.role === 'moderator' || input.role === 'guest' ? input.role : 'member';

          // Look up registered ChatMe account by email hash so we can send an in-app invite request
          if (!resolvedUid && normalizedEmail && !isDemoMode && fbUser && fbUser.emailVerified) {
            try {
              const emailHash = await hashEmailForIndex(normalizedEmail);
              const idxSnap = await getDoc(doc(db, 'emailIndex', emailHash));
              if (idxSnap.exists()) {
                const idx = idxSnap.data();
                resolvedUid = String(idx.uid || '').trim() || undefined;
                if (resolvedUid) {
                  matchedAccount = true;
                  if (idx.displayName) {
                    resolvedName = String(idx.displayName);
                  }
                }
              }
            } catch {
              return {
                ok: false,
                matchedAccount: false,
                message: 'Could not look up that email right now. Please try again or use Invite Link.',
              };
            }
          }

          if (!isDemoMode && fbUser && fbUser.emailVerified) {
            if (!resolvedUid) {
              return {
                ok: false,
                matchedAccount: false,
                message:
                  'No ChatMe account matched that email yet. Ask them to sign in once, or switch to Invite Link.',
              };
            }
            if (resolvedUid === fbUser.uid || enterprise.members.some((m) => m.uid === resolvedUid)) {
              return {
                ok: true,
                matchedAccount: true,
                message: `${resolvedName || 'This user'} is already in ${ws.name}.`,
              };
            }
            const alreadyPending = enterprise.invites.some(
              (inv) =>
                inv.workspaceId === wsId &&
                inv.toUid === resolvedUid &&
                !inv.accepted &&
                inv.status === 'active',
            );
            if (alreadyPending) {
              return {
                ok: true,
                matchedAccount: true,
                message: `An invite request is already pending for ${resolvedName || 'this user'}.`,
              };
            }

            const randBytes = globalThis.crypto.getRandomValues(new Uint8Array(9));
            const token = `join_${Array.from(randBytes)
              .map((b) => b.toString(16).padStart(2, '0'))
              .join('')}`;
            const nowMs = Date.now();
            const days = Math.max(1, input.guestDays || 7);
            const displayLabel = (resolvedName || input.displayName || 'Teammate').slice(0, 80);

            try {
              await setDoc(doc(db, 'workspaceInvites', token), {
                id: token,
                workspaceId: wsId,
                workspaceName: (ws.name.trim() || 'Workspace').slice(0, 100),
                role: safeRole,
                status: 'active',
                createdBy: fbUser.uid,
                fromName: userProfile.displayName.slice(0, 80),
                toUid: resolvedUid,
                toName: displayLabel,
                ...(input.departmentId ? { departmentId: input.departmentId.slice(0, 128) } : {}),
                ...(input.teamId ? { teamId: input.teamId.slice(0, 128) } : {}),
                expiresAt: Timestamp.fromDate(new Date(nowMs + days * 86400_000)),
                createdAt: serverTimestamp(),
              });
            } catch (err) {
              const code =
                err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
              return {
                ok: false,
                matchedAccount: false,
                message:
                  code === 'permission-denied'
                    ? 'Permission denied by Firestore. Publish the updated firestore.rules in Firebase Console for this database and try again.'
                    : `Could not send invite request${code ? ` (${code})` : ''}. Please try again.`,
              };
            }

            const localInv: WorkspaceInvite = {
              id: token,
              token,
              workspaceId: wsId,
              workspaceName: ws.name,
              channel: 'email',
              target: displayLabel,
              role: safeRole,
              createdBy: fbUser.uid,
              fromName: userProfile.displayName,
              toUid: resolvedUid,
              toName: displayLabel,
              departmentId: input.departmentId,
              teamId: input.teamId,
              status: 'active',
              createdAt: new Date(nowMs).toISOString(),
              expiresAt: new Date(nowMs + days * 86400_000).toISOString(),
              accepted: false,
            };
            setEnterprise((prev) => ({
              ...prev,
              invites: [localInv, ...prev.invites.filter((i) => i.token !== token)],
            }));
            appendAuditLog('workspace.invite.sent', displayLabel, `Invite request sent (${safeRole})`);
            return {
              ok: true,
              matchedAccount: true,
              message: `Invite request sent to ${displayLabel}! They'll see Accept / Decline in Chats & Teams.`,
            };
          }

          // Demo mode: create a pending invite request so the UX matches live mode
          const demoToken = makeClientId('inv');
          const demoNow = Date.now();
          const demoTargetUid = resolvedUid || makeClientId('demo_user');
          const demoLabel = resolvedName || input.displayName || 'Teammate';
          const demoInvite: WorkspaceInvite = {
            id: demoToken,
            token: demoToken,
            workspaceId: wsId,
            workspaceName: ws.name,
            channel: 'email',
            target: demoLabel,
            role: safeRole,
            createdBy: userProfile.uid,
            fromName: userProfile.displayName,
            toUid: demoTargetUid,
            toName: demoLabel,
            departmentId: input.departmentId,
            teamId: input.teamId,
            status: 'active',
            createdAt: new Date(demoNow).toISOString(),
            expiresAt: new Date(demoNow + 7 * 86400_000).toISOString(),
            accepted: false,
          };
          setEnterprise((prev) => ({
            ...prev,
            invites: [demoInvite, ...prev.invites],
          }));
          return {
            ok: true,
            matchedAccount,
            message: `Invite request sent to ${demoLabel} (Pending acceptance).`,
          };
        }}
        onChangeMemberRole={handleChangeMemberRole}
        onOpenTeamHub={(team) => {
          setSelectedTeamHubTab('overview');
          setSelectedTeamIdForHub(team.id);
        }}
        onStartTeamCall={handleStartTeamCall}
        activeTeamCalls={activeLiveCallsForWs}
        onJoinTeamCall={handleJoinLiveTeamCall}
        onRemoveMember={(memberUid) => {
          if (!enterprise.workspace || memberUid === userProfile.uid) return;
          const wsId = enterprise.workspace.id;
          const actor = enterprise.members.find((m) => m.uid === userProfile.uid);
          const target = enterprise.members.find((m) => m.uid === memberUid);
          if (!target || target.role === 'owner' || target.uid === enterprise.workspace.ownerUid) return;
          if (target.role === 'admin' && !canMemberManageAdmins(actor, enterprise.workspace)) return;

          const cleanedWs: Workspace = {
            ...enterprise.workspace,
            memberIds: (enterprise.workspace.memberIds || [enterprise.workspace.ownerUid]).filter(
              (id) => id !== memberUid,
            ),
            teams: enterprise.workspace.teams.map((t) => ({
              ...t,
              memberUids: t.memberUids.filter((id) => id !== memberUid),
            })),
          };
          setWorkspaces((prev) => prev.map((w) => (w.id === cleanedWs.id ? cleanedWs : w)));
          setEnterprise((prev) => {
            const nextMembers = prev.members.filter((m) => m.uid !== memberUid);
            return {
              ...prev,
              workspace: cleanedWs,
              members: nextMembers,
              membersByWorkspace: {
                ...(prev.membersByWorkspace || {}),
                [wsId]: nextMembers,
              },
            };
          });
          appendAuditLog('workspace.member.removed', target.displayName, 'Removed from workspace');

          if (!isDemoMode && fbUser && fbUser.emailVerified) {
            const batch = writeBatch(db);
            batch.delete(doc(db, 'workspaces', wsId, 'members', memberUid));
            batch.update(doc(db, 'workspaces', wsId), {
              memberIds: arrayRemove(memberUid),
              teams: cleanedWs.teams.slice(0, 100),
              updatedAt: serverTimestamp(),
            });
            void batch.commit().catch(() => undefined);
          }
        }}
        onSendInvite={async (channel, target, role: WorkspaceRole, guestDays) => {
          const randBytes = globalThis.crypto.getRandomValues(new Uint8Array(9));
          const token = `join_${Array.from(randBytes)
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('')}`;
          const nowMs = Date.now();
          const safeInviteRole: 'moderator' | 'member' | 'guest' =
            role === 'moderator' || role === 'guest' ? role : 'member';
          const ws = enterprise.workspace;
          let resolvedUid: string | undefined;
          let resolvedName: string | undefined;

          if (
            channel === 'email' &&
            !isDemoMode &&
            fbUser &&
            fbUser.emailVerified &&
            ws &&
            isValidGmailOrEmail(target)
          ) {
            try {
              const emailHash = await hashEmailForIndex(normalizeEmail(target));
              const idxSnap = await getDoc(doc(db, 'emailIndex', emailHash));
              if (idxSnap.exists()) {
                const idx = idxSnap.data();
                const matchedUid = String(idx.uid || '').trim();
                if (matchedUid) {
                  if (matchedUid === fbUser.uid || enterprise.members.some((m) => m.uid === matchedUid)) {
                    setComplianceBanner(`${String(idx.displayName || target)} is already in ${ws.name}.`);
                    return null;
                  }
                  const existingPending = enterprise.invites.find(
                    (inv) =>
                      inv.workspaceId === ws.id &&
                      inv.toUid === matchedUid &&
                      !inv.accepted &&
                      inv.status === 'active',
                  );
                  if (existingPending) {
                    return existingPending;
                  }
                  resolvedUid = matchedUid;
                  resolvedName = String(idx.displayName || target.split('@')[0] || 'Teammate').slice(0, 80);
                }
              }
            } catch (err) {
              console.warn('Could not look up email for workspace invite:', err);
            }
          }

          const invite: WorkspaceInvite = {
            id: token,
            workspaceId: ws?.id || 'personal',
            workspaceName: ws?.name || 'Workspace',
            channel,
            target: resolvedName || target || `${window.location.origin}/?invite=${token}`,
            role: safeInviteRole,
            token,
            createdBy: userProfile.uid,
            fromName: userProfile.displayName,
            toUid: resolvedUid,
            toName: resolvedName,
            status: 'active',
            createdAt: new Date(nowMs).toISOString(),
            expiresAt: new Date(nowMs + Math.max(1, guestDays) * 86400_000).toISOString(),
            accepted: false,
          };

          if (!isDemoMode && fbUser && fbUser.emailVerified && ws) {
            try {
              await setDoc(doc(db, 'workspaceInvites', token), {
                id: token,
                workspaceId: ws.id,
                workspaceName: (ws.name.trim() || 'Workspace').slice(0, 100),
                role: safeInviteRole,
                status: 'active',
                createdBy: fbUser.uid,
                fromName: userProfile.displayName.slice(0, 80),
                ...(resolvedUid ? { toUid: resolvedUid, toName: resolvedName || 'Teammate' } : {}),
                expiresAt: Timestamp.fromDate(new Date(nowMs + Math.max(1, guestDays) * 86400_000)),
                createdAt: serverTimestamp(),
              });
            } catch (err) {
              const code =
                err && typeof err === 'object' && 'code' in err ? String(err.code) : '';
              setComplianceBanner(
                code === 'permission-denied'
                  ? 'Permission denied by Firestore. Publish the updated firestore.rules in Firebase Console.'
                  : `Could not save invite link${code ? ` (${code})` : ''}.`,
              );
              return null;
            }
          }

          setEnterprise((prev) => ({
            ...prev,
            invites: [invite, ...prev.invites.filter((i) => i.token !== token)],
          }));
          appendAuditLog('workspace.invite.sent', invite.target, `Role: ${safeInviteRole} via ${channel}`);
          return invite;
        }}
        onOpenFocusMode={() => setFocusModalOpen(true)}
        onOpenSecurityModal={() => setSecurityModalOpen(true)}
        onOpenAdminConsole={() => setAdminModalOpen(true)}
        onOpenIntegrations={() => setIntegrationsModalOpen(true)}
        onOpenBilling={() => openBillingModal()}
        planLabel={getPlanConfig(subscription.tier).name}
        onLockNow={() => setIsAppLocked(true)}
      />

      {activeTab === 'workhub' ? (
        <WorkHubPanel
          activeSubTab={workHubSubTab}
          onChangeSubTab={setWorkHubSubTab}
          currentUid={userProfile.uid}
          currentUserName={userProfile.displayName}
          workspace={enterprise.workspace}
          channels={workspaceChannels}
          members={enterprise.members}
          contacts={contacts}
          tasks={scopedTasks}
          approvals={scopedApprovals}
          documents={scopedDocuments}
          meetings={scopedMeetings}
          scheduledMessages={enterprise.scheduledMessages}
          reminders={enterprise.reminders}
          callHistory={enterprise.callHistory}
          onBack={() => setActiveTab('chats')}
          onOpenTeams={() => setActiveTab('workspaces')}
          onCreateTask={(input) => {
            const nowIso = new Date().toISOString();
            const taskId = makeClientId('task');
            const assignee = enterprise.members.find((m) => m.uid === input.assigneeUid);
            const contactPerson = contacts.find((c) => c.contactUid === input.assigneeUid);
            const resolvedAssigneeName =
              input.assigneeName?.trim() ||
              assignee?.displayName ||
              contactPerson?.displayName ||
              userProfile.displayName;
            const targetWsId = enterprise.workspace?.id || 'personal';
            setEnterprise((prev) => ({
              ...prev,
              tasks: [
                {
                  id: taskId,
                  workspaceId: prev.workspace?.id || 'personal',
                  channelId: input.channelId,
                  title: input.title,
                  description: input.description,
                  assigneeUid: input.assigneeUid,
                  assigneeName: resolvedAssigneeName,
                  createdByUid: userProfile.uid,
                  dueDate: input.dueDate,
                  priority: input.priority as TaskPriority,
                  status: 'todo',
                  ...(input.proofRequired
                    ? {
                        requesterUid: userProfile.uid,
                        proofRequired: true,
                        proofStatus: 'none' as const,
                      }
                    : {}),
                  ...(input.blockedByIds && input.blockedByIds.length > 0
                    ? { blockedByIds: input.blockedByIds }
                    : {}),
                  createdAt: nowIso,
                  updatedAt: nowIso,
                },
                ...prev.tasks,
              ],
            }));
            if (input.channelId) {
              postChannelMessage(
                input.channelId,
                `New task assigned to ${resolvedAssigneeName}: "${input.title}" (Due ${input.dueDate}).`,
                {
                  isBot: true,
                  botButtons: [
                    { id: makeClientId('btn'), label: 'Mark Task Done', action: 'complete_task', targetId: taskId },
                  ],
                },
              );
            }
            appendAuditLog('task.created', input.title, `Assigned to ${resolvedAssigneeName}`);

            if (!isDemoMode && fbUser && fbUser.emailVerified && targetWsId !== 'personal') {
              void setDoc(doc(db, 'workspaces', targetWsId, 'tasks', taskId), {
                id: taskId,
                workspaceId: targetWsId,
                ...(input.channelId ? { channelId: input.channelId } : {}),
                title: input.title.slice(0, 160),
                description: input.description.slice(0, 1000),
                assigneeUid: input.assigneeUid,
                assigneeName: resolvedAssigneeName.slice(0, 80),
                priority: input.priority,
                status: 'todo',
                dueDate: input.dueDate.slice(0, 32),
                ...(input.proofRequired
                  ? {
                      requesterUid: fbUser.uid,
                      proofRequired: true,
                      proofStatus: 'none',
                    }
                  : {}),
                ...(input.blockedByIds && input.blockedByIds.length > 0
                  ? { blockedByIds: input.blockedByIds.slice(0, 10) }
                  : {}),
                createdByUid: fbUser.uid,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }).catch(() => undefined);
            }
          }}
          onUpdateTaskStatus={handleTaskStatusUpdate}
          promises={promises.filter((p) => p.workspaceId === (enterprise.workspace?.id || 'personal'))}
          decisions={decisionReceipts.filter((d) => d.workspaceId === (enterprise.workspace?.id || 'personal'))}
          proofSubmissionsByTaskId={proofSubmissionsByTaskId}
          onOpenProofSheet={(task) => setProofSheetTaskId(task.id)}
          onConfirmPromise={(promiseId) => {
            const target = promises.find((p) => p.id === promiseId);
            if (!target) return;
            const res = confirmPromiseSide(target, userProfile.uid, new Date().toISOString());
            if (!res.ok || !res.promise) {
              setComplianceBanner(res.error || 'Could not confirm promise.');
              return;
            }
            setPromises((prev) => prev.map((p) => (p.id === promiseId ? res.promise! : p)));
            appendAuditLog('promise.confirmed', target.title, `Status: ${res.promise.status}`);
            if (!isDemoMode && fbUser && fbUser.emailVerified && target.workspaceId !== 'personal') {
              void updateDoc(doc(db, 'workspaces', target.workspaceId, 'promises', promiseId), {
                status: res.promise.status,
                ...(res.promise.promiserConfirmedAt ? { promiserConfirmedAt: serverTimestamp() } : {}),
                ...(res.promise.requesterConfirmedAt ? { requesterConfirmedAt: serverTimestamp() } : {}),
                updatedAt: serverTimestamp(),
              }).catch(() => undefined);
            }
          }}
          onOpenReschedulePromise={(p) => setRescheduleTarget(p)}
          onFulfillPromise={(promiseId) => {
            const target = promises.find((p) => p.id === promiseId);
            if (!target) return;
            const nowIso = new Date().toISOString();
            setPromises((prev) =>
              prev.map((p) => (p.id === promiseId ? { ...p, status: 'fulfilled', updatedAt: nowIso } : p)),
            );
            appendAuditLog('promise.fulfilled', target.title, `Completed by ${userProfile.displayName}`);
            if (!isDemoMode && fbUser && fbUser.emailVerified && target.workspaceId !== 'personal') {
              void updateDoc(doc(db, 'workspaces', target.workspaceId, 'promises', promiseId), {
                status: 'fulfilled',
                updatedAt: serverTimestamp(),
              }).catch(() => undefined);
            }
          }}
          onOpenCreateDecision={() => {
            const ch = workspaceChannels[0];
            setDecisionDraftModal({
              channelId: ch?.id || 'general',
              channelName: ch?.name || 'general',
            });
          }}
          onViewDecision={(d) => setViewingDecisionId(d.id)}
          onOpenNeedsMeItem={(item: NeedsMeItem) => {
            if (item.key.startsWith('do:ripple:')) {
              setWorkHubSubTab('ripple');
            } else if (item.key.includes(':expense:')) {
              setExpenseServerMsg(null);
              setViewingExpenseId(item.entityId);
            } else if (item.entityType === 'promise') {
              setWorkHubSubTab('promises');
            } else if (item.entityType === 'proof' || item.entityType === 'task') {
              const found = enterprise.tasks.find((t) => t.id === item.entityId);
              if (found && found.proofRequired) {
                setProofSheetTaskId(found.id);
              } else {
                setWorkHubSubTab('tasks');
              }
            } else if (item.entityType === 'decision') {
              setViewingDecisionId(item.entityId);
            } else if (item.entityType === 'approval') {
              setWorkHubSubTab('approvals');
            }
          }}
          currentRole={
            enterprise.members.find((m) => m.uid === userProfile.uid)?.role || 'owner'
          }
          expenses={expenses.filter((e) => e.workspaceId === (enterprise.workspace?.id || 'personal'))}
          roleExpenseLimits={roleExpenseLimits}
          onOpenCreateExpense={() => {
            const ch = workspaceChannels[0];
            setCreateExpenseModal({
              channelId: ch?.id || 'general',
              channelName: ch?.name || 'general',
            });
          }}
          onOpenExpense={(exp) => {
            setExpenseServerMsg(null);
            setViewingExpenseId(exp.id);
          }}
          onOpenPhase2Settings={() => setPhase2SettingsOpen(true)}
          onSendRippleUpdate={(channelId, body, blockerTaskId) => {
            postChannelMessage(channelId, body, { urgency: 'urgent' });
            appendAuditLog('ripple.update_sent', blockerTaskId, `Posted delay update to #${workspaceChannels.find((c) => c.id === channelId)?.name || channelId}`);
          }}
          handovers={handovers.filter((h) => h.workspaceId === (enterprise.workspace?.id || 'personal'))}
          clientPortals={clientPortals.filter((p) => p.workspaceId === (enterprise.workspace?.id || 'personal'))}
          onExecuteHandover={(input: {
            leavingUid: string;
            leavingName: string;
            reason: string;
            leaveDate: string;
            items: HandoverItem[];
          }) => {
            const nowIso = new Date().toISOString();
            const wsId = enterprise.workspace?.id || 'personal';
            const updated = applyHandoverReassignments({
              leavingUid: input.leavingUid,
              items: input.items,
              promises,
              tasks: enterprise.tasks,
              decisions: decisionReceipts,
              approvals: enterprise.approvals,
              expenses,
              nowIso,
            });
            setPromises(updated.promises);
            setDecisionReceipts(updated.decisions);
            setExpenses(updated.expenses);
            setEnterprise((prev) => ({
              ...prev,
              tasks: updated.tasks,
              approvals: updated.approvals,
            }));
            const planId = makeClientId('ho');
            const plan: HandoverPlan = {
              id: planId,
              workspaceId: wsId,
              leavingUid: input.leavingUid,
              leavingName: input.leavingName,
              reason: input.reason,
              leaveDate: input.leaveDate,
              status: 'completed',
              itemCount: input.items.length,
              items: input.items,
              createdByUid: userProfile.uid,
              createdByName: userProfile.displayName,
              createdAt: nowIso,
            };
            setHandovers((prev) => [plan, ...prev]);
            appendAuditLog(
              'workspace.handover.completed',
              input.leavingName,
              `Transferred ${input.items.length} item${input.items.length === 1 ? '' : 's'} (${input.reason})`,
            );
            if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
              void setDoc(doc(db, 'workspaces', wsId, 'handovers', planId), {
                ...plan,
                createdByUid: fbUser.uid,
                createdAt: serverTimestamp(),
              }).catch(() => undefined);
            }
          }}
          onCreateClientPortal={async (input: {
            clientName: string;
            projectTitle: string;
            welcomeNote: string;
            expiryDays: number;
            approvedTaskIds: string[];
            approvedDocIds: string[];
            approvedExpenseIds: string[];
            snapshot: ClientPortalSnapshot;
          }) => {
            const wsId = enterprise.workspace?.id || 'personal';
            const portalId = makeClientId('cp');
            const expiresAt = new Date(Date.now() + Math.max(1, input.expiryDays) * 86400_000).toISOString();
            try {
              const idToken =
                !isDemoMode && fbUser ? await fbUser.getIdToken().catch(() => null) : null;
              const res = await fetch('/api/client-window/publish', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
                },
                body: JSON.stringify({
                  portalId,
                  expiresAt,
                  originUrl: window.location.origin,
                  snapshot: input.snapshot,
                }),
              });
              const data = (await res.json()) as {
                ok?: boolean;
                error?: string;
                portalId?: string;
                tokenHash?: string;
                previewToken?: string;
                shareUrl?: string;
                expiresAt?: string;
              };
              if (!res.ok || !data.ok || !data.tokenHash || !data.shareUrl) {
                return { ok: false, error: data.error || 'Could not publish client link.' };
              }
              const nowIso = new Date().toISOString();
              const nextPortal: ClientPortal = {
                id: data.portalId || portalId,
                workspaceId: wsId,
                clientName: input.clientName,
                projectTitle: input.projectTitle,
                tokenHash: data.tokenHash,
                shareUrl: data.shareUrl,
                previewToken: data.previewToken,
                expiresAt: data.expiresAt || expiresAt,
                revoked: false,
                createdByUid: userProfile.uid,
                createdByName: userProfile.displayName,
                createdAt: nowIso,
                approvedTaskIds: input.approvedTaskIds,
                approvedDocIds: input.approvedDocIds,
                approvedExpenseIds: input.approvedExpenseIds,
                snapshot: input.snapshot,
              };
              setClientPortals((prev) => [nextPortal, ...prev]);
              appendAuditLog('client_window.published', input.clientName, input.projectTitle);
              if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
                void setDoc(doc(db, 'workspaces', wsId, 'clientPortals', nextPortal.id), {
                  id: nextPortal.id,
                  workspaceId: wsId,
                  clientName: nextPortal.clientName.slice(0, 100),
                  projectTitle: nextPortal.projectTitle.slice(0, 120),
                  tokenHash: nextPortal.tokenHash,
                  revoked: false,
                  expiresAt: Timestamp.fromDate(new Date(expiresAt)),
                  approvedTaskIds: nextPortal.approvedTaskIds.slice(0, 100),
                  approvedDocIds: nextPortal.approvedDocIds.slice(0, 100),
                  approvedExpenseIds: nextPortal.approvedExpenseIds.slice(0, 100),
                  createdByUid: fbUser.uid,
                  createdByName: userProfile.displayName.slice(0, 80),
                  createdAt: serverTimestamp(),
                }).catch(() => undefined);
              }
              return { ok: true };
            } catch {
              return { ok: false, error: 'You appear to be offline. Reconnect to publish a client link.' };
            }
          }}
          onRevokeClientPortal={async (portalId: string) => {
            const revokedAt = new Date().toISOString();
            setClientPortals((prev) =>
              prev.map((p) => (p.id === portalId ? { ...p, revoked: true, revokedAt } : p)),
            );
            try {
              const idToken =
                !isDemoMode && fbUser ? await fbUser.getIdToken().catch(() => null) : null;
              await fetch('/api/client-window/revoke', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
                },
                body: JSON.stringify({ portalId }),
              });
            } catch {
              // ignore offline revoke error
            }
            const wsId = enterprise.workspace?.id || 'personal';
            if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
              void updateDoc(doc(db, 'workspaces', wsId, 'clientPortals', portalId), {
                revoked: true,
                revokedAt: serverTimestamp(),
              }).catch(() => undefined);
            }
            appendAuditLog('client_window.revoked', portalId, 'Revoked external client access link');
          }}
          onPreviewClientPortal={(portal) => setPreviewClientPortal(portal)}
          channelMessages={enterprise.channelMessages}
          silentFirstRounds={silentFirstRounds}
          routines={routines}
          deskRequests={deskRequests}
          shipLinksByTaskId={shipLinksByTaskId}
          reviewedDocsAt={reviewedDocsAt}
          scopeChanges={scopeChanges}
          invoices={invoices}
          bugReports={bugReports}
          releaseRooms={releaseRooms}
          incidentRooms={incidentRooms}
          onOpenWhyTask={(task) => setWhyTask(task)}
          onCreateSilentRound={(input) => {
            const wsId = enterprise.workspace?.id || 'personal';
            const round: SilentFirstRound = {
              id: makeClientId('sf'),
              workspaceId: wsId,
              title: input.title,
              prompt: input.prompt,
              status: 'collecting',
              requiredUids: input.requiredUids,
              submissions: [],
              createdByUid: userProfile.uid,
              createdByName: userProfile.displayName,
              createdAt: new Date().toISOString(),
            };
            setSilentFirstRounds((prev) => [round, ...prev]);
          }}
          onSubmitSilentView={(roundId, position, viewText) => {
            const nowIso = new Date().toISOString();
            setSilentFirstRounds((prev) =>
              prev.map((r) => {
                if (r.id !== roundId) return r;
                const filtered = r.submissions.filter((s) => s.uid !== userProfile.uid);
                const nextSubs = [
                  ...filtered,
                  {
                    uid: userProfile.uid,
                    displayName: userProfile.displayName,
                    position,
                    viewText,
                    submittedAt: nowIso,
                  },
                ];
                return { ...r, submissions: nextSubs };
              }),
            );
          }}
          onRevealSilentRound={(roundId) => {
            const nowIso = new Date().toISOString();
            setSilentFirstRounds((prev) =>
              prev.map((r) =>
                r.id === roundId ? { ...r, status: 'revealed', revealedAt: nowIso } : r,
              ),
            );
          }}
          onPostReportToChannel={(channelId, body) => {
            postChannelMessage(channelId, body);
          }}
          onCreateRoutine={(input) => {
            const wsId = enterprise.workspace?.id || 'personal';
            const nextRoutine: RoutineTemplate = {
              id: makeClientId('rt'),
              workspaceId: wsId,
              title: input.title,
              category: 'custom',
              cadence: input.cadence,
              steps: input.steps.map((s, idx) => ({
                id: `${Date.now()}_${idx}`,
                label: s.label,
                proofRequired: s.proofRequired,
              })),
            };
            setRoutines((prev) => [nextRoutine, ...prev]);
          }}
          onStartRoutineRun={(routineId) => {
            const nowIso = new Date().toISOString();
            setRoutines((prev) =>
              prev.map((r) =>
                r.id === routineId
                  ? {
                      ...r,
                      lastRunAt: nowIso,
                      activeRun: r.steps.map((s) => ({
                        id: s.id,
                        label: s.label,
                        proofRequired: s.proofRequired,
                        done: false,
                        proofRef: '',
                      })),
                    }
                  : r,
              ),
            );
          }}
          onUpdateRoutineStep={(routineId, stepId, nextDone, proofRef) => {
            const nowIso = new Date().toISOString();
            setRoutines((prev) =>
              prev.map((r) => {
                if (r.id !== routineId || !r.activeRun) return r;
                return {
                  ...r,
                  activeRun: r.activeRun.map((s) =>
                    s.id === stepId
                      ? {
                          ...s,
                          done: nextDone,
                          proofRef: proofRef ?? s.proofRef,
                          completedAt: nextDone ? nowIso : undefined,
                          completedBy: nextDone ? userProfile.displayName : undefined,
                        }
                      : s,
                  ),
                };
              }),
            );
          }}
          onCreateDeskRequest={(input) => {
            const wsId = enterprise.workspace?.id || 'personal';
            const nowIso = new Date().toISOString();
            const reqItem: DeskRequest = {
              id: makeClientId('desk'),
              workspaceId: wsId,
              kind: input.kind,
              title: input.title,
              details: input.details,
              requesterUid: userProfile.uid,
              requesterName: userProfile.displayName,
              approverUid: input.approverUid,
              approverName: input.approverName,
              status: 'pending',
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            setDeskRequests((prev) => [reqItem, ...prev]);
          }}
          onDecideDeskRequest={(requestId, status, note) => {
            const nowIso = new Date().toISOString();
            setDeskRequests((prev) =>
              prev.map((r) =>
                r.id === requestId
                  ? { ...r, status, decisionNote: note || undefined, updatedAt: nowIso }
                  : r,
              ),
            );
          }}
          onSaveShipLink={(link) => {
            setShipLinksByTaskId((prev) => ({ ...prev, [link.taskId]: link }));
          }}
          onMarkDocReviewed={(docId) => {
            setReviewedDocsAt((prev) => ({ ...prev, [docId]: new Date().toISOString() }));
          }}
          onCreateScopeChange={(req) => {
            setScopeChanges((prev) => [req, ...prev]);
          }}
          onDecideScopeChange={(id, status) => {
            setScopeChanges((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
          }}
          onCreateInvoice={(inv) => {
            setInvoices((prev) => [inv, ...prev]);
          }}
          onUpdateInvoiceStatus={(id, status) => {
            setInvoices((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));
          }}
          onCreateBugReport={(input) => {
            const wsId = enterprise.workspace?.id || 'personal';
            const nowIso = new Date().toISOString();
            const bug: BugReportItem = {
              id: makeClientId('bug'),
              workspaceId: wsId,
              title: input.title,
              customerName: input.customerName,
              customerContact: input.customerContact,
              complaintExcerpt: input.complaintExcerpt,
              severity: input.severity,
              status: 'reported',
              createdAt: nowIso,
              updatedAt: nowIso,
            };
            setBugReports((prev) => [bug, ...prev]);
          }}
          onUpdateBugStatus={(id, status, linkedPrUrl) => {
            const nowIso = new Date().toISOString();
            setBugReports((prev) =>
              prev.map((b) =>
                b.id === id
                  ? { ...b, status, linkedPrUrl: linkedPrUrl ?? b.linkedPrUrl, updatedAt: nowIso }
                  : b,
              ),
            );
          }}
          onNotifyBugCustomer={(id) => {
            const nowIso = new Date().toISOString();
            setBugReports((prev) =>
              prev.map((b) =>
                b.id === id ? { ...b, customerNotifiedAt: nowIso, updatedAt: nowIso } : b,
              ),
            );
          }}
          onCreateReleaseRoom={(input) => {
            const wsId = enterprise.workspace?.id || 'personal';
            const nowIso = new Date().toISOString();
            const room: ReleaseRoom = {
              id: makeClientId('rel'),
              workspaceId: wsId,
              version: input.version,
              title: input.title,
              status: 'preparing',
              targetDate: input.targetDate,
              rollbackPlan: input.rollbackPlan,
              checklist: [
                { id: 'c1', label: 'Unit & build checks green', done: false },
                { id: 'c2', label: 'Database rules & migrations reviewed', done: false },
                { id: 'c3', label: 'Staging smoke check verified', done: false },
              ],
              signoffs: [],
              createdAt: nowIso,
            };
            setReleaseRooms((prev) => [room, ...prev]);
          }}
          onToggleReleaseChecklist={(releaseId, itemId) => {
            setReleaseRooms((prev) =>
              prev.map((r) =>
                r.id === releaseId
                  ? {
                      ...r,
                      checklist: r.checklist.map((c) =>
                        c.id === itemId ? { ...c, done: !c.done } : c,
                      ),
                    }
                  : r,
              ),
            );
          }}
          onSignOffRelease={(releaseId, roleLabel) => {
            const nowIso = new Date().toISOString();
            setReleaseRooms((prev) =>
              prev.map((r) =>
                r.id === releaseId
                  ? {
                      ...r,
                      signoffs: [
                        ...r.signoffs.filter((s) => s.signedByName !== userProfile.displayName),
                        { roleLabel, signedByName: userProfile.displayName, signedAt: nowIso },
                      ],
                    }
                  : r,
              ),
            );
          }}
          onUpdateReleaseStatus={(releaseId, status) => {
            setReleaseRooms((prev) =>
              prev.map((r) => (r.id === releaseId ? { ...r, status } : r)),
            );
          }}
          onUpdateReleaseRollback={(releaseId, rollbackPlan) => {
            setReleaseRooms((prev) =>
              prev.map((r) => (r.id === releaseId ? { ...r, rollbackPlan } : r)),
            );
          }}
          onCreateIncidentRoom={(input) => {
            const wsId = enterprise.workspace?.id || 'personal';
            const nowIso = new Date().toISOString();
            const room: IncidentRoom = {
              id: makeClientId('inc'),
              workspaceId: wsId,
              title: input.title,
              severity: input.severity,
              status: 'investigating',
              commanderName: userProfile.displayName,
              events: [
                {
                  id: `ev_${Date.now()}`,
                  timestamp: nowIso,
                  text: 'Incident room opened.',
                  authorName: userProfile.displayName,
                },
              ],
              createdAt: nowIso,
            };
            setIncidentRooms((prev) => [room, ...prev]);
          }}
          onAddIncidentEvent={(incidentId, text) => {
            const nowIso = new Date().toISOString();
            setIncidentRooms((prev) =>
              prev.map((i) =>
                i.id === incidentId
                  ? {
                      ...i,
                      events: [
                        ...i.events,
                        {
                          id: `ev_${Date.now()}`,
                          timestamp: nowIso,
                          text,
                          authorName: userProfile.displayName,
                        },
                      ],
                    }
                  : i,
              ),
            );
          }}
          onUpdateIncidentStatus={(incidentId, status) => {
            setIncidentRooms((prev) =>
              prev.map((i) => (i.id === incidentId ? { ...i, status } : i)),
            );
          }}
          onSaveIncidentReport={(incidentId, report) => {
            setIncidentRooms((prev) =>
              prev.map((i) => (i.id === incidentId ? { ...i, followUpReport: report } : i)),
            );
          }}
          onCreateApproval={(input) => {
            const nowIso = new Date().toISOString();
            const apprId = makeClientId('appr');
            const approver = enterprise.members.find((m) => m.uid === input.approverUid);
            const contactApprover = contacts.find((c) => c.contactUid === input.approverUid);
            const resolvedApproverName =
              input.approverName?.trim() ||
              approver?.displayName ||
              contactApprover?.displayName ||
              userProfile.displayName;
            const targetWsId = enterprise.workspace?.id || 'personal';
            setEnterprise((prev) => ({
              ...prev,
              approvals: [
                {
                  id: apprId,
                  workspaceId: prev.workspace?.id || 'personal',
                  channelId: input.channelId,
                  subject: input.subject,
                  details: input.details,
                  fileName: input.fileName,
                  requesterUid: userProfile.uid,
                  requesterName: userProfile.displayName,
                  approverUid: input.approverUid,
                  approverName: resolvedApproverName,
                  status: 'pending',
                  auditTrail: [
                    {
                      id: makeClientId('aud'),
                      actorUid: userProfile.uid,
                      actorName: userProfile.displayName,
                      action: 'requested',
                      timestamp: nowIso,
                    },
                  ],
                  createdAt: nowIso,
                  updatedAt: nowIso,
                },
                ...prev.approvals,
              ],
            }));
            if (input.channelId) {
              postChannelMessage(
                input.channelId,
                `Approval requested: "${input.subject}" (Approver: ${resolvedApproverName}).`,
                {
                  isBot: true,
                  botButtons: [
                    { id: makeClientId('btn'), label: 'Approve', action: 'approve_item', targetId: apprId },
                    { id: makeClientId('btn'), label: 'Reject', action: 'reject_item', targetId: apprId },
                  ],
                },
              );
            }
            appendAuditLog('approval.requested', input.subject, `Approver: ${resolvedApproverName}`);

            if (!isDemoMode && fbUser && fbUser.emailVerified && targetWsId !== 'personal') {
              void setDoc(doc(db, 'workspaces', targetWsId, 'approvals', apprId), {
                id: apprId,
                workspaceId: targetWsId,
                ...(input.channelId ? { channelId: input.channelId } : {}),
                subject: input.subject.slice(0, 160),
                details: input.details.slice(0, 1000),
                ...(input.fileName ? { fileName: input.fileName.slice(0, 200) } : {}),
                requesterUid: fbUser.uid,
                requesterName: userProfile.displayName.slice(0, 80),
                approverUid: input.approverUid,
                approverName: resolvedApproverName.slice(0, 80),
                status: 'pending',
                auditTrail: [
                  {
                    id: makeClientId('aud'),
                    actorUid: fbUser.uid,
                    actorName: userProfile.displayName,
                    action: 'requested',
                    timestamp: nowIso,
                  },
                ],
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }).catch(() => undefined);
            }
          }}
          onDecideApproval={(approvalId, decision, comment) => {
            const nowIso = new Date().toISOString();
            const target = enterprise.approvals.find((a) => a.id === approvalId);
            if (!target) {
              setComplianceBanner('Approval request not found.');
              return;
            }
            const access = canDecideApproval(target, userProfile.uid);
            if (!access.allowed) {
              setComplianceBanner(
                access.reason || 'Only the assigned approver can decide this request.',
              );
              return;
            }
            const nextEntry = {
              id: makeClientId('aud'),
              actorUid: userProfile.uid,
              actorName: userProfile.displayName,
              action: decision,
              ...(comment.trim() ? { comment: comment.trim() } : {}),
              timestamp: nowIso,
            };
            setEnterprise((prev) => ({
              ...prev,
              approvals: prev.approvals.map((a) =>
                a.id === approvalId
                  ? {
                      ...a,
                      status: decision === 'commented' ? a.status : decision,
                      updatedAt: nowIso,
                      auditTrail: [...a.auditTrail, nextEntry],
                    }
                  : a,
              ),
            }));
            if (
              !isDemoMode &&
              fbUser &&
              fbUser.emailVerified &&
              target.workspaceId &&
              target.workspaceId !== 'personal'
            ) {
              void updateDoc(doc(db, 'workspaces', target.workspaceId, 'approvals', approvalId), {
                status: decision === 'commented' ? target.status : decision,
                auditTrail: [...target.auditTrail, nextEntry].slice(-50),
                updatedAt: serverTimestamp(),
              }).catch((err) => {
                console.error('[Approvals] Decision failed to sync:', err);
                setComplianceBanner(
                  'Could not sync approval decision to the workspace. Only the assigned approver can approve.',
                );
              });
            }
            appendAuditLog(`approval.${decision}`, target.subject, comment || 'Recorded in audit trail');
          }}
          onAddDocument={(input) => {
            if (input.sizeBytes > MAX_SHARED_DOC_BYTES) {
              setDocUploadStatus({
                message: '',
                error: 'File is too large. Maximum upload size is 5 MB.',
              });
              return;
            }
            const nowIso = new Date().toISOString();
            const docId = makeClientId('doc');
            const verId = makeClientId('ver');
            const targetWsId = enterprise.workspace?.id || 'personal';
            const resolvedMimeType = inferMimeTypeFromFileName(input.fileName, input.mimeType);
            const chunks = input.dataUrl
              ? splitPayloadIntoChunks(input.dataUrl, SHARED_DOC_CHUNK_SIZE)
              : [];
            if (chunks.length > MAX_SHARED_DOC_CHUNKS) {
              setDocUploadStatus({
                message: '',
                error: 'File exceeds the maximum synced chunk limit (5 MB).',
              });
              return;
            }
            if (input.dataUrl) {
              docDataCacheRef.current.set(`${docId}:${verId}`, input.dataUrl);
              docDataCacheRef.current.set(`${docId}:v1`, input.dataUrl);
            }
            setDocUploadStatus(null);

            setEnterprise((prev) => ({
              ...prev,
              documents: [
                {
                  id: docId,
                  workspaceId: prev.workspace?.id || 'personal',
                  channelId: input.channelId,
                  title: input.title,
                  fileName: input.fileName,
                  mimeType: resolvedMimeType,
                  currentVersion: 1,
                  tags: input.tags,
                  createdByUid: userProfile.uid,
                  updatedAt: nowIso,
                  versions: [
                    {
                      id: verId,
                      version: 1,
                      fileName: input.fileName,
                      mimeType: resolvedMimeType,
                      chunkCount: chunks.length,
                      uploadedByUid: userProfile.uid,
                      uploadedByName: userProfile.displayName,
                      notes: input.notes,
                      sizeBytes: input.sizeBytes,
                      dataUrl: input.dataUrl,
                      createdAt: nowIso,
                    },
                  ],
                },
                ...prev.documents,
              ],
            }));
            appendAuditLog('document.uploaded', input.fileName, `v1 uploaded to library`);

            if (!isDemoMode && fbUser && fbUser.emailVerified && targetWsId !== 'personal' && input.channelId) {
              void (async () => {
                try {
                  setDocUploadStatus({
                    docId,
                    message:
                      chunks.length > 0
                        ? `Uploading ${input.fileName} (0/${chunks.length})…`
                        : 'Saving document to workspace…',
                  });
                  await setDoc(doc(db, 'workspaces', targetWsId, 'documents', docId), {
                    id: docId,
                    workspaceId: targetWsId,
                    channelId: input.channelId,
                    title: input.title.slice(0, 160),
                    fileName: input.fileName.slice(0, 200),
                    mimeType: resolvedMimeType.slice(0, 120),
                    currentVersion: 1,
                    tags: input.tags.slice(0, 10),
                    createdByUid: fbUser.uid,
                    updatedAt: serverTimestamp(),
                  });
                  await setDoc(
                    doc(db, 'workspaces', targetWsId, 'documents', docId, 'versions', verId),
                    {
                      id: verId,
                      documentId: docId,
                      version: 1,
                      fileName: input.fileName.slice(0, 200),
                      mimeType: resolvedMimeType.slice(0, 120),
                      sizeBytes: Math.min(Math.max(0, Math.round(input.sizeBytes)), MAX_SHARED_DOC_BYTES),
                      chunkCount: chunks.length,
                      notes: input.notes.slice(0, 500),
                      uploadedByUid: fbUser.uid,
                      uploadedByName: userProfile.displayName.slice(0, 80),
                      createdAt: serverTimestamp(),
                    },
                  );
                  for (let i = 0; i < chunks.length; i += 1) {
                    const chunkId = `chunk_${i}`;
                    await setDoc(
                      doc(
                        db,
                        'workspaces',
                        targetWsId,
                        'documents',
                        docId,
                        'versions',
                        verId,
                        'chunks',
                        chunkId,
                      ),
                      {
                        id: chunkId,
                        versionId: verId,
                        index: i,
                        chunkData: chunks[i],
                        uploadedByUid: fbUser.uid,
                        createdAt: serverTimestamp(),
                      },
                    );
                    setDocUploadStatus({
                      docId,
                      message: `Uploading ${input.fileName} (${i + 1}/${chunks.length})…`,
                    });
                  }
                  setDocUploadStatus(null);
                } catch (err) {
                  console.error('[DocsLibrary] Failed uploading shared document:', err);
                  const msg = 'Could not sync document to the workspace. Check your connection or permissions.';
                  setDocUploadStatus({ docId, message: '', error: msg });
                  setComplianceBanner(msg);
                }
              })();
            }
          }}
          onUploadDocumentVersion={(docId, notes, sizeBytes, dataUrl, fileInfo) => {
            const existing = enterprise.documents.find((d) => d.id === docId);
            if (!existing) return;
            const currentRole =
              enterprise.members.find((m) => m.uid === userProfile.uid)?.role || 'owner';
            const editAccess = canEditSharedDocument(existing, userProfile.uid, currentRole);
            if (!editAccess.allowed) {
              const reason =
                editAccess.reason ||
                'Only owners, admins, or the uploader can upload new versions or bump.';
              setDocUploadStatus({ docId, message: '', error: reason });
              setComplianceBanner(reason);
              return;
            }
            if (sizeBytes > MAX_SHARED_DOC_BYTES) {
              setDocUploadStatus({
                docId,
                message: '',
                error: 'File is too large. Maximum upload size is 5 MB.',
              });
              return;
            }
            const nextVersion = existing.currentVersion + 1;
            const verId = makeClientId('ver');
            const resolvedFileName = fileInfo?.fileName?.trim() || existing.fileName;
            const resolvedMimeType = inferMimeTypeFromFileName(
              resolvedFileName,
              fileInfo?.mimeType || existing.mimeType,
            );
            const chunks = dataUrl
              ? splitPayloadIntoChunks(dataUrl, SHARED_DOC_CHUNK_SIZE)
              : [];
            if (chunks.length > MAX_SHARED_DOC_CHUNKS) {
              setDocUploadStatus({
                docId,
                message: '',
                error: 'File exceeds the maximum synced chunk limit (5 MB).',
              });
              return;
            }
            if (dataUrl) {
              docDataCacheRef.current.set(`${docId}:${verId}`, dataUrl);
              docDataCacheRef.current.set(`${docId}:v${nextVersion}`, dataUrl);
            }
            setDocUploadStatus(null);

            setEnterprise((prev) => ({
              ...prev,
              documents: prev.documents.map((d) =>
                d.id === docId
                  ? addDocumentVersion(
                      d,
                      userProfile.uid,
                      userProfile.displayName,
                      notes,
                      sizeBytes,
                      dataUrl,
                      new Date().toISOString(),
                      {
                        id: verId,
                        fileName: resolvedFileName,
                        mimeType: resolvedMimeType,
                        chunkCount: chunks.length,
                      },
                    )
                  : d,
              ),
            }));
            if (
              !isDemoMode &&
              fbUser &&
              fbUser.emailVerified &&
              existing.workspaceId &&
              existing.workspaceId !== 'personal'
            ) {
              void (async () => {
                try {
                  setDocUploadStatus({
                    docId,
                    message:
                      chunks.length > 0
                        ? `Uploading v${nextVersion} (0/${chunks.length})…`
                        : `Saving v${nextVersion}…`,
                  });
                  await updateDoc(doc(db, 'workspaces', existing.workspaceId, 'documents', docId), {
                    fileName: resolvedFileName.slice(0, 200),
                    mimeType: resolvedMimeType.slice(0, 120),
                    currentVersion: nextVersion,
                    updatedAt: serverTimestamp(),
                  });
                  await setDoc(
                    doc(
                      db,
                      'workspaces',
                      existing.workspaceId,
                      'documents',
                      docId,
                      'versions',
                      verId,
                    ),
                    {
                      id: verId,
                      documentId: docId,
                      version: nextVersion,
                      fileName: resolvedFileName.slice(0, 200),
                      mimeType: resolvedMimeType.slice(0, 120),
                      sizeBytes: Math.min(Math.max(0, Math.round(sizeBytes)), MAX_SHARED_DOC_BYTES),
                      chunkCount: chunks.length,
                      notes: (notes || `Revision v${nextVersion}`).slice(0, 500),
                      uploadedByUid: fbUser.uid,
                      uploadedByName: userProfile.displayName.slice(0, 80),
                      createdAt: serverTimestamp(),
                    },
                  );
                  for (let i = 0; i < chunks.length; i += 1) {
                    const chunkId = `chunk_${i}`;
                    await setDoc(
                      doc(
                        db,
                        'workspaces',
                        existing.workspaceId,
                        'documents',
                        docId,
                        'versions',
                        verId,
                        'chunks',
                        chunkId,
                      ),
                      {
                        id: chunkId,
                        versionId: verId,
                        index: i,
                        chunkData: chunks[i],
                        uploadedByUid: fbUser.uid,
                        createdAt: serverTimestamp(),
                      },
                    );
                    setDocUploadStatus({
                      docId,
                      message: `Uploading v${nextVersion} (${i + 1}/${chunks.length})…`,
                    });
                  }
                  setDocUploadStatus(null);
                } catch (err) {
                  console.error('[DocsLibrary] Failed uploading document version:', err);
                  const msg =
                    'Could not sync new version. Only owners, admins, or the uploader can update this document.';
                  setDocUploadStatus({ docId, message: '', error: msg });
                  setComplianceBanner(msg);
                }
              })();
            }
            appendAuditLog(
              'document.version.uploaded',
              `${resolvedFileName} (v${nextVersion})`,
              notes || 'New version uploaded',
            );
          }}
          onPreviewDocument={(sharedDoc, ver) => {
            void handlePreviewSharedDocument(sharedDoc, ver);
          }}
          onDownloadDocument={(sharedDoc, ver) => {
            void handleDownloadSharedDocument(sharedDoc, ver);
          }}
          onExpandDocumentVersions={(sharedDoc) => {
            void fetchDocumentVersionsFromFirestore(sharedDoc);
          }}
          docVersionsLoadingById={docVersionsLoadingById}
          docUploadStatus={docUploadStatus}
          onCreateMeeting={(input) => {
            const nowIso = new Date().toISOString();
            const meetId = makeClientId('meet');
            const targetWsId = enterprise.workspace?.id || 'personal';
            const resolvedChannelId =
              input.channelId ||
              (targetWsId !== 'personal' ? pickLiveSyncChannelId(targetWsId) : null) ||
              'general';
            const newMeeting: MeetingItem = {
              id: meetId,
              workspaceId: targetWsId,
              channelId: resolvedChannelId,
              title: input.title,
              agenda: input.agenda,
              startIso: input.startIso,
              endIso: input.endIso,
              organizerUid: userProfile.uid,
              organizerName: userProfile.displayName,
              rsvps: { [userProfile.uid]: 'going' },
              notes: '',
              actionItems: [],
              postedSummaryToChannel: false,
              createdAt: nowIso,
            };
            setEnterprise((prev) => ({
              ...prev,
              meetings: [newMeeting, ...prev.meetings],
            }));
            if (resolvedChannelId && enterprise.channels.some((c) => c.id === resolvedChannelId)) {
              postChannelMessage(
                resolvedChannelId,
                `Meeting scheduled: "${input.title}" at ${new Date(input.startIso).toLocaleString()}. Agenda: ${input.agenda}`,
                {
                  isBot: true,
                  botButtons: [
                    { id: makeClientId('btn'), label: 'RSVP Going', action: 'rsvp_going', targetId: meetId },
                  ],
                },
              );
            }
            const firstTeamId =
              enterprise.channels.find((c) => c.id === resolvedChannelId)?.teamId ||
              enterprise.workspace?.teams[0]?.id;
            if (firstTeamId) {
              emitTeamAlert({
                teamId: firstTeamId,
                kind: 'meeting',
                title: 'Meeting Scheduled',
                body: `${userProfile.displayName} scheduled "${input.title}" (${new Date(input.startIso).toLocaleString()}).`,
                actionRefId: meetId,
              });
            }
            appendAuditLog('meeting.scheduled', input.title, `Meeting scheduled`);
            if (!isDemoMode && fbUser && fbUser.emailVerified && targetWsId !== 'personal') {
              const chTeamId = enterprise.channels.find((c) => c.id === resolvedChannelId)?.teamId;
              publishTeamLiveEvent(
                { kind: 'meeting', meeting: newMeeting, teamId: chTeamId },
                firstTeamId,
              );
              void setDoc(doc(db, 'workspaces', targetWsId, 'meetings', meetId), {
                id: meetId,
                workspaceId: targetWsId,
                channelId: resolvedChannelId,
                title: input.title.slice(0, 160),
                agenda: input.agenda.slice(0, 1000),
                startIso: input.startIso,
                endIso: input.endIso,
                organizerUid: fbUser.uid,
                organizerName: userProfile.displayName.slice(0, 80),
                rsvps: { [fbUser.uid]: 'going' },
                notes: '',
                actionItems: [],
                postedSummaryToChannel: false,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              }).catch((err: unknown) => {
                console.warn('[Meetings] WorkHub setDoc error:', err);
              });
            } else {
              broadcastTeamDemo({ type: 'meeting_add', wsId: targetWsId, meeting: newMeeting });
            }
          }}
          onRsvpMeeting={(meetingId, status: RsvpStatus) => {
            const targetMeeting = enterprise.meetings.find((m) => m.id === meetingId);
            setEnterprise((prev) => ({
              ...prev,
              meetings: prev.meetings.map((m) =>
                m.id === meetingId ? { ...m, rsvps: { ...m.rsvps, [userProfile.uid]: status } } : m,
              ),
            }));
            if (
              !isDemoMode &&
              fbUser &&
              fbUser.emailVerified &&
              targetMeeting?.workspaceId &&
              targetMeeting.workspaceId !== 'personal'
            ) {
              publishTeamLiveEvent({
                kind: 'meeting_rsvp',
                meetingId,
                uid: fbUser.uid,
                status,
              });
              void updateDoc(doc(db, 'workspaces', targetMeeting.workspaceId, 'meetings', meetingId), {
                rsvps: { ...targetMeeting.rsvps, [fbUser.uid]: status },
                updatedAt: serverTimestamp(),
              }).catch(() => undefined);
            } else if (targetMeeting?.workspaceId) {
              broadcastTeamDemo({
                type: 'meeting_rsvp',
                wsId: targetMeeting.workspaceId,
                meetingId,
                uid: userProfile.uid,
                status,
              });
            }
          }}
          onJoinMeeting={(meeting) => {
            handleJoinScheduledMeeting(meeting);
          }}
          onStartInstantMeeting={handleStartInstantMeeting}
          onJoinByCodeOrLink={handleJoinMeetingByCodeOrLink}
          planTier={subscription.tier}
          onOpenBilling={(reason) => openBillingModal(reason)}
          onPostMeetingNotesToChannel={(meetingId, notes, actionItems) => {
            const m = enterprise.meetings.find((item) => item.id === meetingId);
            if (!m) return;
            setEnterprise((prev) => ({
              ...prev,
              meetings: prev.meetings.map((item) =>
                item.id === meetingId
                  ? { ...item, notes, actionItems, postedSummaryToChannel: true }
                  : item,
              ),
            }));
            if (
              !isDemoMode &&
              fbUser &&
              fbUser.emailVerified &&
              m.workspaceId &&
              m.workspaceId !== 'personal'
            ) {
              void updateDoc(doc(db, 'workspaces', m.workspaceId, 'meetings', meetingId), {
                notes: notes.slice(0, 4000),
                actionItems: actionItems.slice(0, 30),
                postedSummaryToChannel: true,
                updatedAt: serverTimestamp(),
              }).catch(() => undefined);
            }
            const actionSummary =
              actionItems.length > 0 ? `\nAction items:\n• ${actionItems.join('\n• ')}` : '';
            if (m.channelId) {
              postChannelMessage(
                m.channelId,
                `Meeting notes for "${m.title}":\n${notes || 'No notes entered.'}${actionSummary}`,
                { isBot: true },
              );
            }
            appendAuditLog('meeting.notes.posted', m.title, 'Posted notes & action items');
          }}
          onSendScheduledNow={(schedId) => {
            const item = enterprise.scheduledMessages.find((s) => s.id === schedId);
            if (!item) return;
            if (item.targetType === 'channel') {
              postChannelMessage(item.targetId, item.body);
            } else {
              const conv = conversations.find((c) => c.id === item.targetId);
              if (conv) {
                void dispatchMessageToConversation(conv.id, conv.peerUid, { body: item.body });
              }
            }
            setEnterprise((prev) => ({
              ...prev,
              scheduledMessages: prev.scheduledMessages.map((s) =>
                s.id === schedId ? { ...s, status: 'sent' } : s,
              ),
            }));
          }}
          onCancelScheduled={(schedId) => {
            setEnterprise((prev) => ({
              ...prev,
              scheduledMessages: prev.scheduledMessages.map((s) =>
                s.id === schedId ? { ...s, status: 'canceled' } : s,
              ),
            }));
          }}
          onCreateReminder={(conditionText, channelId) => {
            const ch = enterprise.channels.find((c) => c.id === channelId);
            const nowIso = new Date().toISOString();
            setEnterprise((prev) => ({
              ...prev,
              reminders: [
                {
                  id: makeClientId('rem'),
                  targetType: 'channel',
                  targetId: channelId,
                  targetLabel: ch ? `#${ch.name}` : 'Personal reminder',
                  messageSnippet: conditionText,
                  ownerUid: userProfile.uid,
                  conditionText,
                  remindAtIso: new Date(Date.now() + 24 * 3600_000).toISOString(),
                  status: 'pending',
                  createdAt: nowIso,
                },
                ...prev.reminders,
              ],
            }));
          }}
          onTriggerReminderNow={(remId) => {
            const rem = enterprise.reminders.find((r) => r.id === remId);
            setEnterprise((prev) => ({
              ...prev,
              reminders: prev.reminders.map((r) =>
                r.id === remId ? { ...r, status: 'triggered' } : r,
              ),
            }));
            if (rem && rem.targetType === 'channel' && rem.targetId) {
              postChannelMessage(
                rem.targetId,
                `Follow-up Reminder triggered: "${rem.conditionText}" (${rem.messageSnippet}).`,
                { isBot: true },
              );
            }
          }}
          onDismissReminder={(remId) => {
            setEnterprise((prev) => ({
              ...prev,
              reminders: prev.reminders.map((r) =>
                r.id === remId ? { ...r, status: 'dismissed' } : r,
              ),
            }));
          }}
          onStartGroupCall={handleStartGroupCall}
          onJumpToChannel={(chId) => {
            setActiveTab('workspaces');
            handleSelectChannel(chId);
          }}
        />
      ) : activeChannel && enterprise.workspace ? (
        <div className="flex-1 flex h-full min-w-0 overflow-hidden">
          <ChannelThreadView
            workspace={enterprise.workspace}
            channel={activeChannel}
            currentUid={userProfile.uid}
            currentMember={currentWorkspaceMember}
            members={enterprise.members}
            messages={activeChannelMessages}
            activeThreadRootId={activeThreadRootId}
            onBack={() => setActiveChannelId(null)}
            onOpenThread={(msgId) => setActiveThreadRootId(msgId)}
            onSendMessage={(body, scheduleAtIso, urgency = 'normal') => {
              if (scheduleAtIso && Date.parse(scheduleAtIso) > Date.now()) {
                setEnterprise((prev) => ({
                  ...prev,
                  scheduledMessages: [
                    {
                      id: makeClientId('sched'),
                      targetType: 'channel',
                      targetId: activeChannel.id,
                      targetName: `#${activeChannel.name}`,
                      senderUid: userProfile.uid,
                      body,
                      sendAtIso: scheduleAtIso,
                      status: 'scheduled',
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.scheduledMessages,
                  ],
                }));
                return;
              }
              if (runSlashCommandInChannel(activeChannel.id, body)) return;
              if (urgency === 'urgent' || urgency === 'safety') {
                const weekKey = getIsoWeekKey(new Date());
                const counterKey = `${userProfile.uid}_${weekKey}`;
                const result = consumeUrgencySlot(
                  urgencyCounters[counterKey],
                  userProfile.uid,
                  urgency,
                  urgencyQuotaDefault,
                  new Date(),
                );
                if (!result.allowed) {
                  setComplianceBanner(result.error || 'Weekly urgent alert budget used.');
                  return;
                }
                if (result.counter) {
                  setUrgencyCounters((prev) => ({ ...prev, [counterKey]: result.counter! }));
                  const wsId = enterprise.workspace?.id || 'personal';
                  if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
                    void setDoc(doc(db, 'workspaces', wsId, 'urgencyCounters', counterKey), {
                      ...result.counter,
                      updatedAt: serverTimestamp(),
                    }).catch(() => undefined);
                  }
                }
                if (urgency === 'safety') {
                  appendAuditLog(
                    'urgency.safety_bypass',
                    `#${activeChannel.name}`,
                    `Safety emergency alert sent by ${userProfile.displayName} (bypasses quota)`,
                  );
                }
              }
              postChannelMessage(activeChannel.id, body, { urgency });
            }}
            onDeleteMessage={(msgId) => {
              const check = canDeleteMessageUnderCompliance(enterprise.workspace!);
              if (!check.allowed) return { ok: false, reason: check.reason };
              const nowIso = new Date().toISOString();
              setEnterprise((prev) => ({
                ...prev,
                channelMessages: {
                  ...prev.channelMessages,
                  [activeChannel.id]: (prev.channelMessages[activeChannel.id] || []).map((m) =>
                    m.id === msgId ? { ...m, deletedAt: nowIso } : m,
                  ),
                },
              }));
              if (!isDemoMode && fbUser && fbUser.emailVerified && enterprise.workspace?.id) {
                void updateDoc(doc(db, 'workspaces', enterprise.workspace.id, 'channelMessages', msgId), {
                  deletedAt: serverTimestamp(),
                }).catch(() => undefined);
              }
              appendAuditLog('channel.message.deleted', `#${activeChannel.name}`, `Message ${msgId} deleted`);
              return { ok: true };
            }}
            onConvertMessageToTask={(msg) => {
              const nowIso = new Date().toISOString();
              const taskId = makeClientId('task');
              const targetWsId = enterprise.workspace?.id || 'personal';
              const dueDate = new Date(Date.now() + 86400_000).toISOString().slice(0, 10);
              setEnterprise((prev) => ({
                ...prev,
                tasks: [
                  {
                    id: taskId,
                    workspaceId: targetWsId,
                    channelId: activeChannel.id,
                    sourceMessageId: msg.id,
                    title: msg.body.slice(0, 72),
                    description: `From ${msg.senderName} in #${activeChannel.name}`,
                    assigneeUid: msg.senderUid,
                    assigneeName: msg.senderName,
                    createdByUid: userProfile.uid,
                    dueDate,
                    priority: 'medium',
                    status: 'todo',
                    createdAt: nowIso,
                    updatedAt: nowIso,
                  },
                  ...prev.tasks,
                ],
              }));
              if (!isDemoMode && fbUser && fbUser.emailVerified && targetWsId !== 'personal') {
                void setDoc(doc(db, 'workspaces', targetWsId, 'tasks', taskId), {
                  id: taskId,
                  workspaceId: targetWsId,
                  channelId: activeChannel.id,
                  sourceMessageId: msg.id,
                  title: msg.body.slice(0, 72),
                  description: `From ${msg.senderName} in #${activeChannel.name}`.slice(0, 1000),
                  assigneeUid: msg.senderUid,
                  assigneeName: msg.senderName.slice(0, 80),
                  priority: 'medium',
                  status: 'todo',
                  dueDate,
                  createdByUid: fbUser.uid,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                }).catch(() => undefined);
              }
              postChannelMessage(
                activeChannel.id,
                `Converted message to task: "${msg.body.slice(0, 64)}" (Assigned to ${msg.senderName}).`,
                {
                  isBot: true,
                  botButtons: [
                    { id: makeClientId('btn'), label: 'Mark Done', action: 'complete_task', targetId: taskId },
                    { id: makeClientId('btn'), label: 'Open Tasks', action: 'open_workhub' },
                  ],
                },
              );
            }}
            onRequestApprovalForMessage={(msg) => {
              const nowIso = new Date().toISOString();
              const apprId = makeClientId('appr');
              const targetWsId = enterprise.workspace?.id || 'personal';
              const approverUid = enterprise.members[0]?.uid || userProfile.uid;
              const approverName = enterprise.members[0]?.displayName || userProfile.displayName;
              const reqEntry = {
                id: makeClientId('aud'),
                actorUid: userProfile.uid,
                actorName: userProfile.displayName,
                action: 'requested' as const,
                timestamp: nowIso,
              };
              setEnterprise((prev) => ({
                ...prev,
                approvals: [
                  {
                    id: apprId,
                    workspaceId: targetWsId,
                    channelId: activeChannel.id,
                    sourceMessageId: msg.id,
                    subject: `Sign-off: ${msg.body.slice(0, 60)}`,
                    details: msg.body,
                    requesterUid: userProfile.uid,
                    requesterName: userProfile.displayName,
                    approverUid,
                    approverName,
                    status: 'pending',
                    auditTrail: [reqEntry],
                    createdAt: nowIso,
                    updatedAt: nowIso,
                  },
                  ...prev.approvals,
                ],
              }));
              if (!isDemoMode && fbUser && fbUser.emailVerified && targetWsId !== 'personal') {
                void setDoc(doc(db, 'workspaces', targetWsId, 'approvals', apprId), {
                  id: apprId,
                  workspaceId: targetWsId,
                  channelId: activeChannel.id,
                  sourceMessageId: msg.id,
                  subject: `Sign-off: ${msg.body.slice(0, 60)}`.slice(0, 160),
                  details: msg.body.slice(0, 1000),
                  requesterUid: fbUser.uid,
                  requesterName: userProfile.displayName.slice(0, 80),
                  approverUid,
                  approverName: approverName.slice(0, 80),
                  status: 'pending',
                  auditTrail: [reqEntry],
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                }).catch(() => undefined);
              }
              postChannelMessage(
                activeChannel.id,
                `Sign-off approval requested for message from ${msg.senderName}.`,
                {
                  isBot: true,
                  botButtons: [
                    { id: makeClientId('btn'), label: 'Approve', action: 'approve_item', targetId: apprId },
                    { id: makeClientId('btn'), label: 'Reject', action: 'reject_item', targetId: apprId },
                  ],
                },
              );
            }}
            onCreateFollowUpReminder={(msg) => {
              const nowIso = new Date().toISOString();
              setEnterprise((prev) => ({
                ...prev,
                reminders: [
                  {
                    id: makeClientId('rem'),
                    targetType: 'channel',
                    targetId: activeChannel.id,
                    targetLabel: `#${activeChannel.name}`,
                    messageId: msg.id,
                    messageSnippet: msg.body.slice(0, 80),
                    ownerUid: userProfile.uid,
                    conditionText: 'Remind me if no reply in 24 hours',
                    remindAtIso: new Date(Date.now() + 24 * 3600_000).toISOString(),
                    status: 'pending',
                    createdAt: nowIso,
                  },
                  ...prev.reminders,
                ],
              }));
            }}
            onBotButtonAction={handleBotButtonAction}
            onUpdateDisappearingTtl={(ttlSec) => {
              setEnterprise((prev) => ({
                ...prev,
                channels: prev.channels.map((c) =>
                  c.id === activeChannel.id ? { ...c, disappearingTtlSec: ttlSec } : c,
                ),
              }));
              if (!isDemoMode && fbUser && fbUser.emailVerified && enterprise.workspace?.id) {
                void updateDoc(doc(db, 'workspaces', enterprise.workspace.id, 'channels', activeChannel.id), {
                  disappearingTtlSec: ttlSec,
                  updatedAt: serverTimestamp(),
                }).catch(() => undefined);
              }
            }}
            onOpenAiSummary={() =>
              setAiSummaryTarget({
                kind: 'channel',
                id: activeChannel.id,
                name: `#${activeChannel.name}`,
              })
            }
            onStartGroupCall={(callType) => handleStartGroupCall(activeChannel.id, callType)}
            promises={promises.filter((p) => p.channelId === activeChannel.id)}
            decisions={decisionReceipts.filter((d) => d.workspaceId === (enterprise.workspace?.id || 'personal'))}
            onTrackPromise={(msg, candidate) => {
              const otherMember = enterprise.members.find((m) => m.uid !== msg.senderUid);
              const defaultRequesterUid =
                msg.senderUid === userProfile.uid
                  ? otherMember?.uid || userProfile.uid
                  : userProfile.uid;
              setPromiseDraftModal({
                sourceMessageId: msg.id,
                sourceMessageText: msg.body,
                channelId: activeChannel.id,
                initialTitle: candidate?.title || msg.body.slice(0, 80),
                initialDueDate:
                  candidate?.dueDate || new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10),
                defaultPromiserUid: msg.senderUid,
                defaultRequesterUid,
                sourceLabel: candidate?.source || 'manual',
              });
            }}
            onConfirmPromise={(promiseId) => {
              const target = promises.find((p) => p.id === promiseId);
              if (!target) return;
              const res = confirmPromiseSide(target, userProfile.uid, new Date().toISOString());
              if (!res.ok || !res.promise) {
                setComplianceBanner(res.error || 'Could not confirm promise.');
                return;
              }
              setPromises((prev) => prev.map((p) => (p.id === promiseId ? res.promise! : p)));
              appendAuditLog('promise.confirmed', target.title, `Status: ${res.promise.status}`);
            }}
            onReschedulePromise={(p) => setRescheduleTarget(p)}
            onCreateDecisionFromMessage={(msg) =>
              setDecisionDraftModal({
                channelId: activeChannel.id,
                channelName: activeChannel.name,
                linkedMessageId: msg.id,
                linkedMessageText: msg.body,
              })
            }
            onViewDecision={(d) => setViewingDecisionId(d.id)}
            urgencyStatus={getUrgencyBudgetStatus(
              urgencyCounters[`${userProfile.uid}_${getIsoWeekKey(new Date())}`],
              urgencyQuotaDefault,
              new Date(),
            )}
            onCreateExpenseFromMessage={(msg) =>
              setCreateExpenseModal({
                channelId: activeChannel.id,
                channelName: activeChannel.name,
                sourceMessageId: msg.id,
                initialJustification: msg.body.slice(0, 300),
              })
            }
          />

          <ThreadDrawer
            rootMessage={activeThreadRootMessage}
            replies={activeThreadReplies}
            channelName={activeChannel.name}
            canPost={canMemberPostInChannel(currentWorkspaceMember, activeChannel)}
            onClose={() => setActiveThreadRootId(null)}
            onSendReply={(parentMessageId, body) =>
              postChannelMessage(activeChannel.id, body, { parentMessageId })
            }
          />
        </div>
      ) : (
        <div className="flex-1 flex flex-col h-full min-w-0 relative">
          {complianceBanner && (
            <div
              role="alert"
              className="px-4 py-2.5 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2 shrink-0"
            >
              <span>{complianceBanner}</span>
              <button
                type="button"
                onClick={() => setComplianceBanner(null)}
                className="font-semibold hover:underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
          <ChatThread
            currentUid={userProfile.uid}
            conversation={activeConversation}
            peerContact={activePeerContact}
            messages={displayActiveMessages}
            isPeerTyping={activeConvId ? Boolean(typingByConv[activeConvId]) : false}
            isOffline={effectiveOffline}
            outboxCountForChat={outboxForActiveChat}
            jumpToMessageId={jumpToMessageId}
            onClearJumpToMessage={() => setJumpToMessageId(null)}
            onBack={() => setActiveConvId(null)}
            onSendMessage={handleSendMessage}
            onEditMessage={handleEditMessage}
            onDeleteForMe={handleDeleteForMe}
            onDeleteForEveryone={handleDeleteForEveryone}
            onToggleReaction={handleToggleReaction}
            onOpenForward={(msg) => setForwardingMessage(msg)}
            onRequestHydrateAttachment={(cid, aid) => void handleRequestHydrateAttachment(cid, aid)}
            attachmentErrors={attachmentErrors}
            onStartCall={(type) => void handleStartCall(type)}
            onTypingChange={handleTypingChange}
            onFlushOutbox={() => void flushOutbox()}
            e2eeEnabled={activeConvId ? Boolean(enterprise.e2eeEnabledByConv[activeConvId]) : false}
            disappearingTtlSec={activeConvId ? enterprise.disappearingTtlByConv[activeConvId] || 0 : 0}
            legalHoldActive={Boolean(enterprise.workspace?.legalHold)}
            isHiddenChat={
              activeConvId ? enterprise.hiddenConversationIds.includes(activeConvId) : false
            }
            onToggleE2ee={() => {
              if (!activeConvId) return;
              setEnterprise((prev) => ({
                ...prev,
                e2eeEnabledByConv: {
                  ...prev.e2eeEnabledByConv,
                  [activeConvId]: !prev.e2eeEnabledByConv[activeConvId],
                },
              }));
            }}
            onChangeDisappearingTtl={(ttlSec) => {
              if (!activeConvId) return;
              setEnterprise((prev) => ({
                ...prev,
                disappearingTtlByConv: {
                  ...prev.disappearingTtlByConv,
                  [activeConvId]: ttlSec,
                },
              }));
            }}
            onOpenAiSummary={() => {
              if (!activeConversation) return;
              setAiSummaryTarget({
                kind: 'conversation',
                id: activeConversation.id,
                name: activeConversation.peerName,
              });
            }}
            onToggleHideChat={() => {
              if (!activeConvId) return;
              const alreadyHidden = enterprise.hiddenConversationIds.includes(activeConvId);
              setEnterprise((prev) => ({
                ...prev,
                hiddenConversationIds: alreadyHidden
                  ? prev.hiddenConversationIds.filter((id) => id !== activeConvId)
                  : [...prev.hiddenConversationIds, activeConvId],
              }));
              if (!alreadyHidden && !hiddenVaultUnlocked) {
                setActiveConvId(null);
              }
            }}
            onConvertMessageToTask={(msg) => {
              if (!activeConversation) return;
              const nowIso = new Date().toISOString();
              setEnterprise((prev) => ({
                ...prev,
                tasks: [
                  {
                    id: makeClientId('task'),
                    workspaceId: prev.workspace?.id || 'personal',
                    sourceConversationId: activeConversation.id,
                    sourceMessageId: msg.id,
                    title: msg.body.slice(0, 72) || 'Direct chat task',
                    description: `From direct chat with ${activeConversation.peerName}`,
                    assigneeUid: activeConversation.peerUid,
                    assigneeName: activeConversation.peerName,
                    createdByUid: userProfile.uid,
                    dueDate: new Date(Date.now() + 86400_000).toISOString().slice(0, 10),
                    priority: 'medium',
                    status: 'todo',
                    createdAt: nowIso,
                    updatedAt: nowIso,
                  },
                  ...prev.tasks,
                ],
              }));
              void dispatchMessageToConversation(activeConversation.id, activeConversation.peerUid, {
                body: `Task created from message: "${msg.body.slice(0, 60)}"`,
              });
            }}
            onRequestApprovalForMessage={(msg) => {
              if (!activeConversation) return;
              const nowIso = new Date().toISOString();
              setEnterprise((prev) => ({
                ...prev,
                approvals: [
                  {
                    id: makeClientId('appr'),
                    workspaceId: prev.workspace?.id || 'personal',
                    conversationId: activeConversation.id,
                    sourceMessageId: msg.id,
                    subject: `Sign-off: ${msg.body.slice(0, 60)}`,
                    details: msg.body,
                    requesterUid: userProfile.uid,
                    requesterName: userProfile.displayName,
                    approverUid: activeConversation.peerUid,
                    approverName: activeConversation.peerName,
                    status: 'pending',
                    auditTrail: [
                      {
                        id: makeClientId('aud'),
                        actorUid: userProfile.uid,
                        actorName: userProfile.displayName,
                        action: 'requested',
                        timestamp: nowIso,
                      },
                    ],
                    createdAt: nowIso,
                    updatedAt: nowIso,
                  },
                  ...prev.approvals,
                ],
              }));
              void dispatchMessageToConversation(activeConversation.id, activeConversation.peerUid, {
                body: `Approval sign-off requested for: "${msg.body.slice(0, 60)}"`,
              });
            }}
            onCreateReminderForMessage={(msg) => {
              if (!activeConversation) return;
              const nowIso = new Date().toISOString();
              setEnterprise((prev) => ({
                ...prev,
                reminders: [
                  {
                    id: makeClientId('rem'),
                    targetType: 'conversation',
                    targetId: activeConversation.id,
                    targetLabel: activeConversation.peerName,
                    messageId: msg.id,
                    messageSnippet: msg.body.slice(0, 80),
                    ownerUid: userProfile.uid,
                    conditionText: 'Remind me if no reply in 24 hours',
                    remindAtIso: new Date(Date.now() + 24 * 3600_000).toISOString(),
                    status: 'pending',
                    createdAt: nowIso,
                  },
                  ...prev.reminders,
                ],
              }));
            }}
          />
        </div>
      )}

      <AISummaryModal
        isOpen={Boolean(aiSummaryTarget)}
        targetName={aiSummaryTarget?.name || ''}
        optInEnabled={aiSummaryOptInEnabled}
        messages={aiSummaryMessages}
        authToken={fbIdToken}
        onToggleOptIn={(enabled) => {
          if (!aiSummaryTarget) return;
          if (aiSummaryTarget.kind === 'channel') {
            setEnterprise((prev) => ({
              ...prev,
              channels: prev.channels.map((c) =>
                c.id === aiSummaryTarget.id ? { ...c, aiSummaryOptIn: enabled } : c,
              ),
            }));
          } else {
            setAiOptInByConv((prev) => ({ ...prev, [aiSummaryTarget.id]: enabled }));
          }
        }}
        onClose={() => setAiSummaryTarget(null)}
      />

      <FocusModeModal
        isOpen={focusModalOpen}
        settings={enterprise.focusMode}
        contacts={contacts}
        onChange={(next: FocusModeSettings) =>
          setEnterprise((prev) => ({ ...prev, focusMode: next }))
        }
        onClose={() => setFocusModalOpen(false)}
      />

      <SecurityComplianceModal
        isOpen={securityModalOpen}
        user={{
          uid: userProfile.uid,
          email: userProfile.email,
          displayName: userProfile.displayName,
          about: userProfile.about,
        }}
        workspace={enterprise.workspace}
        conversations={enrichedConversations}
        hiddenConversationIds={enterprise.hiddenConversationIds}
        hiddenVaultUnlocked={hiddenVaultUnlocked}
        e2eeEnabledByConv={enterprise.e2eeEnabledByConv}
        disappearingTtlByConv={enterprise.disappearingTtlByConv}
        myFingerprint={myFingerprint}
        hasPinConfigured={Boolean(appLockConfig)}
        biometricEnabled={Boolean(appLockConfig?.biometricEnabled ?? true)}
        devices={enterprise.devices}
        auditLogs={enterprise.auditLogs}
        ndpaRequests={enterprise.ndpaRequests}
        tasks={enterprise.tasks}
        approvals={enterprise.approvals}
        meetings={enterprise.meetings}
        totalMessageCount={totalMessageCount}
        onSetPin={async (pin) => {
          const { saltHex, hashHex } = await hashPinWithSalt(pin);
          const next = {
            saltHex,
            hashHex,
            biometricEnabled: appLockConfig?.biometricEnabled ?? true,
          };
          setAppLockConfig(next);
          localStorage.setItem(`chatme_applock_v1_${userProfile.uid}`, JSON.stringify(next));
          appendAuditLog('security.applock.updated', 'App Lock PIN', 'Salted PBKDF2 PIN configured');
        }}
        onDisablePin={() => {
          setAppLockConfig(null);
          setIsAppLocked(false);
          localStorage.removeItem(`chatme_applock_v1_${userProfile.uid}`);
          appendAuditLog('security.applock.disabled', 'App Lock PIN', 'PIN lock disabled');
        }}
        onToggleBiometric={() => {
          if (!appLockConfig) return;
          const next = {
            ...appLockConfig,
            biometricEnabled: !appLockConfig.biometricEnabled,
          };
          setAppLockConfig(next);
          localStorage.setItem(`chatme_applock_v1_${userProfile.uid}`, JSON.stringify(next));
        }}
        onLockNow={() => {
          setSecurityModalOpen(false);
          setIsAppLocked(true);
        }}
        onToggleHiddenVault={() => setHiddenVaultUnlocked((v) => !v)}
        onToggleHideConversation={(convId) => {
          setEnterprise((prev) => ({
            ...prev,
            hiddenConversationIds: prev.hiddenConversationIds.includes(convId)
              ? prev.hiddenConversationIds.filter((id) => id !== convId)
              : [...prev.hiddenConversationIds, convId],
          }));
        }}
        onToggleE2eeForConv={(convId) => {
          setEnterprise((prev) => ({
            ...prev,
            e2eeEnabledByConv: {
              ...prev.e2eeEnabledByConv,
              [convId]: !prev.e2eeEnabledByConv[convId],
            },
          }));
        }}
        onSetConvDisappearingTtl={(convId, ttlSec) => {
          setEnterprise((prev) => ({
            ...prev,
            disappearingTtlByConv: {
              ...prev.disappearingTtlByConv,
              [convId]: ttlSec,
            },
          }));
        }}
        onRevokeDevice={(targetDeviceId) => {
          setEnterprise((prev) => ({
            ...prev,
            devices: prev.devices.map((d) =>
              d.deviceId === targetDeviceId ? { ...d, revoked: true } : d,
            ),
          }));
          appendAuditLog('session.device.revoked', targetDeviceId, 'Remote logout completed');
        }}
        onUpdateRetentionDays={(days) => {
          if (!enterprise.workspace) return;
          const wsId = enterprise.workspace.id;
          setEnterprise((prev) => {
            if (!prev.workspace) return prev;
            const nextWs = { ...prev.workspace, retentionDays: days };
            setWorkspaces((wsList) => wsList.map((w) => (w.id === nextWs.id ? nextWs : w)));
            return { ...prev, workspace: nextWs };
          });
          if (!isDemoMode && fbUser && fbUser.emailVerified) {
            void updateDoc(doc(db, 'workspaces', wsId), {
              retentionDays: days,
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
          }
          appendAuditLog('workspace.retention.updated', enterprise.workspace.name, `Retention set to ${days} days`);
        }}
        onToggleLegalHold={() => {
          if (!enterprise.workspace) return;
          const wsId = enterprise.workspace.id;
          const wsName = enterprise.workspace.name;
          const nextHold = !enterprise.workspace.legalHold;
          setEnterprise((prev) => {
            if (!prev.workspace) return prev;
            const nextWs = { ...prev.workspace, legalHold: nextHold };
            setWorkspaces((wsList) => wsList.map((w) => (w.id === nextWs.id ? nextWs : w)));
            return { ...prev, workspace: nextWs };
          });
          if (!isDemoMode && fbUser && fbUser.emailVerified) {
            void updateDoc(doc(db, 'workspaces', wsId), {
              legalHold: nextHold,
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
          }
          appendAuditLog(
            nextHold ? 'compliance.legal_hold.enabled' : 'compliance.legal_hold.disabled',
            wsName,
            nextHold ? 'Deletion locked across workspace' : 'Legal hold lifted',
          );
        }}
        onRecordNdpaExport={() => {
          setEnterprise((prev) => ({
            ...prev,
            ndpaRequests: [
              {
                id: makeClientId('ndpa'),
                type: 'export',
                requesterUid: userProfile.uid,
                requesterEmail: userProfile.email,
                status: 'completed',
                createdAt: new Date().toISOString(),
              },
              ...prev.ndpaRequests,
            ],
          }));
          appendAuditLog('ndpa.data.exported', userProfile.email, 'Downloaded NDPA JSON portability bundle');
        }}
        onSubmitNdpaDeletion={(reason) => {
          setEnterprise((prev) => ({
            ...prev,
            ndpaRequests: [
              {
                id: makeClientId('ndpa'),
                type: 'deletion',
                requesterUid: userProfile.uid,
                requesterEmail: userProfile.email,
                status: 'queued',
                reason,
                createdAt: new Date().toISOString(),
              },
              ...prev.ndpaRequests,
            ],
          }));
          appendAuditLog('ndpa.deletion.requested', userProfile.email, reason);
        }}
        onClose={() => setSecurityModalOpen(false)}
      />

      <AdminConsoleModal
        isOpen={adminModalOpen}
        workspace={enterprise.workspace}
        members={enterprise.members}
        currentUid={userProfile.uid}
        channelMessages={enterprise.channelMessages}
        taskCount={scopedTasks.length}
        approvalPendingCount={scopedApprovals.filter((a) => a.status === 'pending').length}
        documentCount={scopedDocuments.length}
        onChangeMemberRole={handleChangeMemberRole}
        onExtendGuestExpiry={(uid, days) => {
          const wsId = enterprise.workspace?.id;
          const nextExpiresIso = new Date(Date.now() + days * 86400_000).toISOString();
          setEnterprise((prev) => {
            const nextMembers = prev.members.map((m) =>
              m.uid === uid
                ? {
                    ...m,
                    status: 'active' as const,
                    expiresAt: nextExpiresIso,
                  }
                : m,
            );
            return {
              ...prev,
              members: nextMembers,
              ...(wsId
                ? {
                    membersByWorkspace: {
                      ...(prev.membersByWorkspace || {}),
                      [wsId]: nextMembers,
                    },
                  }
                : {}),
            };
          });
          if (!isDemoMode && fbUser && fbUser.emailVerified && wsId) {
            void updateDoc(doc(db, 'workspaces', wsId, 'members', uid), {
              status: 'active',
              expiresAt: Timestamp.fromDate(new Date(nextExpiresIso)),
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
          }
          appendAuditLog('admin.guest.extended', uid, `Extended guest access by ${days} days`);
        }}
        onExpireGuestNow={(uid) => {
          const wsId = enterprise.workspace?.id;
          const nextExpiresIso = new Date(Date.now() - 1000).toISOString();
          setEnterprise((prev) => {
            const nextMembers = prev.members.map((m) =>
              m.uid === uid
                ? {
                    ...m,
                    status: 'expired' as const,
                    expiresAt: nextExpiresIso,
                  }
                : m,
            );
            return {
              ...prev,
              members: nextMembers,
              ...(wsId
                ? {
                    membersByWorkspace: {
                      ...(prev.membersByWorkspace || {}),
                      [wsId]: nextMembers,
                    },
                  }
                : {}),
            };
          });
          if (!isDemoMode && fbUser && fbUser.emailVerified && wsId) {
            void updateDoc(doc(db, 'workspaces', wsId, 'members', uid), {
              status: 'expired',
              expiresAt: Timestamp.fromDate(new Date(nextExpiresIso)),
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
          }
          appendAuditLog('admin.guest.expired', uid, 'Guest access expired immediately');
        }}
        onModerateDeleteMessage={(channelId, messageId) => {
          if (!enterprise.workspace) return { ok: false, reason: 'No active workspace selected.' };
          const check = canDeleteMessageUnderCompliance(enterprise.workspace);
          if (!check.allowed) return { ok: false, reason: check.reason };
          const nowIso = new Date().toISOString();
          setEnterprise((prev) => ({
            ...prev,
            channelMessages: {
              ...prev.channelMessages,
              [channelId]: (prev.channelMessages[channelId] || []).map((m) =>
                m.id === messageId ? { ...m, deletedAt: nowIso } : m,
              ),
            },
          }));
          if (!isDemoMode && fbUser && fbUser.emailVerified) {
            void updateDoc(doc(db, 'workspaces', enterprise.workspace.id, 'channelMessages', messageId), {
              deletedAt: serverTimestamp(),
            }).catch(() => undefined);
          }
          appendAuditLog('admin.moderation.removed', messageId, `Removed message from #${channelId}`);
          return { ok: true };
        }}
        onClose={() => setAdminModalOpen(false)}
      />

      <IntegrationsModal
        isOpen={integrationsModalOpen}
        workspaceId={enterprise.workspace?.id || 'personal'}
        apiKeys={enterprise.apiKeys}
        webhooks={enterprise.webhooks}
        integrations={enterprise.integrations}
        authToken={fbIdToken}
        onCreateApiKey={(record: ScopedApiKey) => {
          setEnterprise((prev) => ({
            ...prev,
            apiKeys: [record, ...prev.apiKeys],
          }));
          appendAuditLog('api_key.created', record.name, `Scopes: ${record.scopes.join(', ')}`);
        }}
        onRevokeApiKey={(keyId) => {
          setEnterprise((prev) => ({
            ...prev,
            apiKeys: prev.apiKeys.map((k) => (k.id === keyId ? { ...k, revoked: true } : k)),
          }));
          appendAuditLog('api_key.revoked', keyId, 'Scoped API key revoked');
        }}
        onCreateWebhook={(sub) => {
          const wh: WebhookSubscription = {
            id: makeClientId('wh'),
            workspaceId: enterprise.workspace?.id || 'personal',
            name: sub.name,
            url: sub.url,
            events: sub.events,
            secretPreview: `whsec_••••${Math.random().toString(16).slice(2, 6)}`,
            active: true,
            createdAt: new Date().toISOString(),
          };
          setEnterprise((prev) => ({
            ...prev,
            webhooks: [wh, ...prev.webhooks],
          }));
          appendAuditLog('webhook.created', sub.name, sub.url);
        }}
        onUpdateWebhookStatus={(webhookId, statusText) => {
          setEnterprise((prev) => ({
            ...prev,
            webhooks: prev.webhooks.map((w) =>
              w.id === webhookId ? { ...w, lastDeliveryStatus: statusText } : w,
            ),
          }));
        }}
        onToggleConnector={(provider: ExternalToolProvider) => {
          setEnterprise((prev) => ({
            ...prev,
            integrations: prev.integrations.map((tool) =>
              tool.provider === provider
                ? {
                    ...tool,
                    connected: !tool.connected,
                    accountLabel: !tool.connected ? userProfile.email : '',
                    lastSyncedAt: !tool.connected ? new Date().toISOString() : undefined,
                  }
                : tool,
            ),
          }));
          appendAuditLog('integration.toggled', provider, 'Updated external tool connection');
        }}
        onSyncConnector={(provider: ExternalToolProvider) => {
          setEnterprise((prev) => ({
            ...prev,
            integrations: prev.integrations.map((tool) =>
              tool.provider === provider
                ? { ...tool, lastSyncedAt: new Date().toISOString() }
                : tool,
            ),
          }));
          appendAuditLog('integration.synced', provider, 'Manual tool sync completed');
        }}
        onClose={() => setIntegrationsModalOpen(false)}
      />

      <TeamRoomModal
        isOpen={Boolean(selectedTeamIdForHub)}
        workspace={enterprise.workspace}
        team={
          enterprise.workspace?.teams.find((t) => t.id === selectedTeamIdForHub) || null
        }
        channels={workspaceChannels}
        members={enterprise.members}
        tasks={scopedTasks}
        meetings={scopedMeetings}
        standups={teamHubStore.standups}
        polls={teamHubStore.polls}
        decisions={teamHubStore.decisions}
        activeTeamCalls={activeLiveCallsForWs}
        teamAlerts={teamAlerts}
        initialTab={selectedTeamHubTab}
        currentUid={userProfile.uid}
        currentUserName={userProfile.displayName}
        onClose={() => {
          setSelectedTeamIdForHub(null);
          setSelectedTeamHubTab('overview');
        }}
        onOpenChannel={(chId) => {
          setActiveChannelId(chId);
          setActiveConvId(null);
          setActiveTab('chats');
        }}
        onStartTeamCall={(team, mode) => {
          handleStartTeamCall(team, mode);
        }}
        onJoinCall={handleJoinLiveTeamCall}
        onJoinMeeting={(meeting, team) => handleJoinScheduledMeeting(meeting, team)}
        onAssignTask={({ title, assigneeUid, dueDate, priority, channelId }) => {
          const wsId = enterprise.workspace?.id;
          if (!wsId) return;
          const assignee = enterprise.members.find((m) => m.uid === assigneeUid);
          const taskId = makeClientId('task');
          const nowIso = new Date().toISOString();
          const newTask: WorkspaceTask = {
            id: taskId,
            workspaceId: wsId,
            ...(channelId ? { channelId } : {}),
            title,
            description: '',
            assigneeUid,
            assigneeName: assignee?.displayName || userProfile.displayName,
            createdByUid: userProfile.uid,
            status: 'todo',
            priority,
            dueDate,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
          setEnterprise((prev) => ({
            ...prev,
            tasks: [newTask, ...prev.tasks],
          }));
          if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
            publishTeamLiveEvent(
              { kind: 'task', task: newTask },
              selectedTeamIdForHub || undefined,
            );
            void setDoc(doc(db, 'workspaces', wsId, 'tasks', taskId), {
              ...newTask,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
          } else {
            broadcastTeamDemo({ type: 'task_add', wsId, task: newTask });
          }
          if (selectedTeamIdForHub) {
            emitTeamAlert({
              teamId: selectedTeamIdForHub,
              kind: 'task',
              title: 'Task Assigned',
              body: `${userProfile.displayName} assigned "${title}" to ${newTask.assigneeName}.`,
              actionRefId: taskId,
            });
          }
          appendAuditLog('task.created', title, `Assigned to ${newTask.assigneeName}`);
        }}
        onCycleTaskStatus={(taskId) => {
          const existing = enterprise.tasks.find((t) => t.id === taskId);
          if (!existing) return;
          const nextStatus: TaskStatus =
            existing.status === 'todo'
              ? 'in_progress'
              : existing.status === 'in_progress'
              ? 'done'
              : 'todo';
          handleTaskStatusUpdate(taskId, nextStatus);
        }}
        onScheduleMeeting={({ title, agenda, startIso, endIso, channelId }) => {
          const wsId = enterprise.workspace?.id;
          if (!wsId) return;
          const resolvedChannelId =
            channelId ||
            pickLiveSyncChannelId(wsId, selectedTeamIdForHub || undefined) ||
            'general';
          const meetingId = makeClientId('meet');
          const teamIdTag = selectedTeamIdForHub || undefined;
          const safeTitle = title.trim().slice(0, 160);
          const safeAgenda = agenda.trim().slice(0, 1000);
          const safeOrganizerName = userProfile.displayName.slice(0, 80);
          const firestoreMeeting: MeetingItem = {
            id: meetingId,
            workspaceId: wsId,
            channelId: resolvedChannelId,
            title: safeTitle,
            agenda: safeAgenda,
            startIso,
            endIso,
            organizerUid: !isDemoMode && fbUser ? fbUser.uid : userProfile.uid,
            organizerName: safeOrganizerName,
            rsvps: { [!isDemoMode && fbUser ? fbUser.uid : userProfile.uid]: 'going' },
            notes: '',
            actionItems: [],
            postedSummaryToChannel: false,
            createdAt: new Date().toISOString(),
          };
          const localMeeting: MeetingItem = teamIdTag
            ? { ...firestoreMeeting, teamId: teamIdTag }
            : firestoreMeeting;
          setEnterprise((prev) => ({
            ...prev,
            meetings: [localMeeting, ...prev.meetings],
          }));
          if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
            publishTeamLiveEvent(
              { kind: 'meeting', meeting: firestoreMeeting, teamId: teamIdTag },
              teamIdTag,
            );
            void setDoc(doc(db, 'workspaces', wsId, 'meetings', meetingId), {
              ...firestoreMeeting,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }).catch((err: unknown) => {
              console.warn('[Meetings] TeamHub setDoc error:', err);
            });
          } else {
            broadcastTeamDemo({ type: 'meeting_add', wsId, meeting: localMeeting });
          }
          if (selectedTeamIdForHub) {
            emitTeamAlert({
              teamId: selectedTeamIdForHub,
              kind: 'meeting',
              title: 'Meeting Scheduled',
              body: `${userProfile.displayName} scheduled "${title}" (${new Date(startIso).toLocaleString()}).`,
              actionRefId: meetingId,
            });
          }
          appendAuditLog('meeting.scheduled', title, new Date(startIso).toLocaleString());
        }}
        onRsvpMeeting={(meetingId, status) => {
          const targetMeeting = enterprise.meetings.find((m) => m.id === meetingId);
          setEnterprise((prev) => ({
            ...prev,
            meetings: prev.meetings.map((m) =>
              m.id === meetingId
                ? { ...m, rsvps: { ...m.rsvps, [userProfile.uid]: status } }
                : m,
            ),
          }));
          if (
            !isDemoMode &&
            fbUser &&
            fbUser.emailVerified &&
            targetMeeting?.workspaceId &&
            targetMeeting.workspaceId !== 'personal'
          ) {
            publishTeamLiveEvent(
              {
                kind: 'meeting_rsvp',
                meetingId,
                uid: fbUser.uid,
                status,
              },
              selectedTeamIdForHub || undefined,
            );
            void updateDoc(doc(db, 'workspaces', targetMeeting.workspaceId, 'meetings', meetingId), {
              rsvps: { ...targetMeeting.rsvps, [fbUser.uid]: status },
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
          } else if (targetMeeting?.workspaceId) {
            broadcastTeamDemo({
              type: 'meeting_rsvp',
              wsId: targetMeeting.workspaceId,
              meetingId,
              uid: userProfile.uid,
              status,
            });
          }
        }}
        onPostToTeamChat={(channelId, body) => {
          postChannelMessage(channelId, body);
        }}
        onAddStandup={({ teamId, yesterday, today, blockers, status, postToChat, channelId }) => {
          const wsId = enterprise.workspace?.id;
          if (!wsId) return;
          const entryId = makeClientId('standup');
          const entry: TeamStandupEntry = {
            id: entryId,
            workspaceId: wsId,
            teamId,
            authorUid: userProfile.uid,
            authorName: userProfile.displayName,
            yesterday,
            today,
            blockers,
            status: status as StandupStatus,
            createdAt: new Date().toISOString(),
          };
          persistTeamHubStore({
            ...teamHubStore,
            standups: upsertById(teamHubStore.standups, entry, 60),
          });
          if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
            publishTeamLiveEvent({ kind: 'standup', entry }, teamId);
            void setDoc(doc(db, 'workspaces', wsId, 'teamStandups', entryId), {
              ...entry,
              createdAt: serverTimestamp(),
            }).catch(() => undefined);
          } else {
            broadcastTeamDemo({ type: 'standup_add', wsId, entry });
          }
          emitTeamAlert({
            teamId,
            kind: 'standup',
            title: status === 'blocked' ? 'Blocker Raised' : 'Standup Posted',
            body: `${userProfile.displayName}: ${today || blockers || 'Posted a daily update.'}`,
            actionRefId: entryId,
          });
          if (postToChat && channelId) {
            const badge =
              status === 'blocked' ? 'BLOCKED' : status === 'need_help' ? 'NEED HELP' : 'ON TRACK';
            postChannelMessage(
              channelId,
              `Standup [${badge}] — ${userProfile.displayName}\nToday: ${today}${yesterday ? `\nDone: ${yesterday}` : ''}${blockers ? `\nBlocker: ${blockers}` : ''}`,
            );
          }
        }}
        onCreatePoll={({ teamId, question, options }) => {
          const wsId = enterprise.workspace?.id;
          if (!wsId) return;
          const pollId = makeClientId('poll');
          const poll: TeamPoll = {
            id: pollId,
            workspaceId: wsId,
            teamId,
            question,
            options: options.map((label, idx) => ({
              id: `opt_${Date.now()}_${idx}`,
              label,
              voterUids: [],
            })),
            createdByUid: userProfile.uid,
            createdByName: userProfile.displayName,
            createdAt: new Date().toISOString(),
          };
          persistTeamHubStore({
            ...teamHubStore,
            polls: upsertById(teamHubStore.polls, poll, 40),
          });
          if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
            publishTeamLiveEvent({ kind: 'poll', poll }, teamId);
            void setDoc(doc(db, 'workspaces', wsId, 'teamPolls', pollId), {
              ...poll,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
          } else {
            broadcastTeamDemo({ type: 'poll_add', wsId, poll });
          }
          emitTeamAlert({
            teamId,
            kind: 'poll',
            title: 'New Team Poll',
            body: `${userProfile.displayName} asked: ${question}`,
            actionRefId: pollId,
          });
        }}
        onVotePoll={(pollId, optionId) => {
          const wsId = enterprise.workspace?.id;
          const target = teamHubStore.polls.find((p) => p.id === pollId);
          if (!target || !wsId) return;
          const updatedPoll = toggleTeamPollVote(target, optionId, userProfile.uid);
          persistTeamHubStore({
            ...teamHubStore,
            polls: teamHubStore.polls.map((p) => (p.id === pollId ? updatedPoll : p)),
          });
          if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
            publishTeamLiveEvent(
              { kind: 'poll_vote', pollId, optionId, voterUid: userProfile.uid },
              target.teamId,
            );
            void updateDoc(doc(db, 'workspaces', wsId, 'teamPolls', pollId), {
              options: updatedPoll.options,
              updatedAt: serverTimestamp(),
            }).catch(() => undefined);
          } else {
            broadcastTeamDemo({ type: 'poll_vote', wsId, poll: updatedPoll });
          }
        }}
        onAddDecision={({ teamId, title, rationale }) => {
          const wsId = enterprise.workspace?.id;
          if (!wsId) return;
          const decisionId = makeClientId('dec');
          const decision: TeamDecision = {
            id: decisionId,
            workspaceId: wsId,
            teamId,
            title,
            rationale,
            decidedByUid: userProfile.uid,
            decidedByName: userProfile.displayName,
            createdAt: new Date().toISOString(),
          };
          persistTeamHubStore({
            ...teamHubStore,
            decisions: upsertById(teamHubStore.decisions, decision, 50),
          });
          if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
            publishTeamLiveEvent({ kind: 'decision', decision }, teamId);
            void setDoc(doc(db, 'workspaces', wsId, 'teamDecisions', decisionId), {
              ...decision,
              createdAt: serverTimestamp(),
            }).catch(() => undefined);
          } else {
            broadcastTeamDemo({ type: 'decision_add', wsId, decision });
          }
          emitTeamAlert({
            teamId,
            kind: 'decision',
            title: 'Decision Logged',
            body: `${userProfile.displayName} recorded: ${title}`,
            actionRefId: decisionId,
          });
        }}
        onChangeMemberRole={handleChangeMemberRole}
      />

      <GroupCallOverlay
        call={activeGroupCall}
        members={enterprise.members}
        currentUid={userProfile.uid}
        currentUserName={userProfile.displayName}
        meetingId={activeLiveCallDoc?.meetingId || activeLiveCallDoc?.id}
        meetingAgenda={activeLiveCallDoc?.meetingAgenda}
        linkedMeetingNotes={
          activeLiveCallDoc?.meetingId
            ? enterprise.meetings.find((m) => m.id === activeLiveCallDoc.meetingId)?.notes
            : undefined
        }
        linkedMeetingActionItems={
          activeLiveCallDoc?.meetingId
            ? enterprise.meetings.find((m) => m.id === activeLiveCallDoc.meetingId)?.actionItems
            : undefined
        }
        canPostNotesToChannel={Boolean(
          activeLiveCallDoc?.meetingId ||
            workspaceChannels.some((c) => c.teamId === activeLiveCallDoc?.teamId) ||
            workspaceChannels[0],
        )}
        initialScreenShare={groupCallFlags.screenShare}
        initialCoScreen={groupCallFlags.coScreen}
        skipLobby={Boolean(groupCallFlags.skipLobby)}
        remoteCoControlGranted={activeLiveCallDoc?.coControlGranted}
        remoteStrokesJson={activeLiveCallDoc?.strokesJson}
        remotePinsJson={activeLiveCallDoc?.pinsJson}
        roomState={activeLiveCallId ? meetingRoomStates[activeLiveCallId] : undefined}
        joinedParticipantUids={activeLiveCallDoc?.activeParticipantUids}
        scheduledStartIso={
          activeLiveCallDoc?.meetingId
            ? enterprise.meetings.find((m) => m.id === activeLiveCallDoc.meetingId)?.startIso
            : undefined
        }
        planTier={subscription.tier}
        rtcConfig={rtcConfigState}
        incomingSignals={
          activeLiveCallId
            ? meetingSignals.filter((s) => s.callId === activeLiveCallId)
            : []
        }
        isInitiator={Boolean(activeLiveCallDoc && activeLiveCallDoc.initiatorUid === userProfile.uid)}
        onConfirmJoin={handleConfirmJoinActiveCall}
        onUpgradeClick={(reason) => openBillingModal(reason)}
        onCallExpired={(callTitle, limitMinutes) => {
          finalizeGroupCall(true);
          openBillingModal(
            `"${callTitle}" ended after reaching the ${limitMinutes}-minute Starter plan limit. Upgrade to Pro for unlimited meetings.`,
          );
        }}
        onSyncCoScreen={handleSyncCoScreen}
        onToggleScreenShare={(sharing) => {
          if (!activeLiveCallDoc) return;
          emitTeamAlert({
            teamId: activeLiveCallDoc.teamId,
            teamName: activeLiveCallDoc.teamName,
            kind: 'screen',
            title: sharing ? 'Screen Share Started' : 'Screen Share Stopped',
            body: sharing
              ? `${userProfile.displayName} started screen preview on ${activeLiveCallDoc.title}.`
              : `${userProfile.displayName} stopped screen preview on ${activeLiveCallDoc.title}.`,
            actionRefId: activeLiveCallDoc.id,
          });
        }}
        onSendMeetingChat={handleSendMeetingChat}
        onToggleRaiseHand={handleToggleMeetingHand}
        onSendReaction={handleSendMeetingReaction}
        onSyncMediaStatus={handleSyncMeetingMediaStatus}
        onCreatePoll={handleCreateMeetingPoll}
        onVotePoll={handleVoteMeetingPoll}
        onSendSignal={handleSendMeetingSignal}
        onUpdateMeetingControls={handleUpdateMeetingControls}
        onSaveMeetingNotes={(notes, actionItems, postToChannel) => {
          const mId = activeLiveCallDoc?.meetingId;
          if (mId) {
            setEnterprise((prev) => ({
              ...prev,
              meetings: prev.meetings.map((item) =>
                item.id === mId
                  ? {
                      ...item,
                      notes,
                      actionItems,
                      ...(postToChannel ? { postedSummaryToChannel: true } : {}),
                    }
                  : item,
              ),
            }));
            const targetM = enterprise.meetings.find((m) => m.id === mId);
            if (
              !isDemoMode &&
              fbUser &&
              fbUser.emailVerified &&
              targetM?.workspaceId &&
              targetM.workspaceId !== 'personal'
            ) {
              void updateDoc(doc(db, 'workspaces', targetM.workspaceId, 'meetings', mId), {
                notes: notes.slice(0, 4000),
                actionItems: actionItems.slice(0, 30),
                ...(postToChannel ? { postedSummaryToChannel: true } : {}),
                updatedAt: serverTimestamp(),
              }).catch(() => undefined);
            }
          }
          if (postToChannel) {
            const targetChId =
              (mId ? enterprise.meetings.find((m) => m.id === mId)?.channelId : undefined) ||
              workspaceChannels.find((c) => c.teamId === activeLiveCallDoc?.teamId)?.id ||
              workspaceChannels[0]?.id;
            if (targetChId) {
              const actionSummary =
                actionItems.length > 0 ? `\nAction items:\n• ${actionItems.join('\n• ')}` : '';
              postChannelMessage(
                targetChId,
                `Meeting notes for "${activeGroupCall?.title || 'Team Meeting'}":\n${notes || 'No notes entered.'}${actionSummary}`,
                { isBot: true },
              );
            }
          }
        }}
        onEndCall={handleEndGroupCall}
        onEndCallForAll={handleEndGroupCallForAll}
      />

      <AppLockOverlay
        isLocked={isAppLocked}
        biometricAvailable={Boolean(appLockConfig?.biometricEnabled ?? true)}
        onUnlockWithPin={async (pin) => {
          if (!appLockConfig) return false;
          const ok = await verifyPinAgainstHash(pin, appLockConfig.saltHex, appLockConfig.hashHex);
          if (ok) {
            setIsAppLocked(false);
            appendAuditLog('security.applock.unlocked', 'App Lock', 'Unlocked with PIN');
          }
          return ok;
        }}
        onUnlockBiometric={() => {
          setIsAppLocked(false);
          appendAuditLog('security.applock.unlocked', 'App Lock', 'Unlocked with biometric verification');
        }}
      />

      <CallOverlay
        call={activeCall}
        currentUid={userProfile.uid}
        localStream={localStream}
        remoteStream={remoteStream}
        mediaState={callMediaState}
        isMuted={isMuted}
        isCameraOff={isCameraOff}
        callError={callError}
        onAccept={() => void handleAcceptCall()}
        onDecline={() => void handleDeclineCall()}
        onEnd={() => void handleEndCall()}
        onToggleMute={handleToggleMute}
        onToggleCamera={handleToggleCamera}
        onDismissError={() => setCallError(null)}
      />

      <ForwardModal
        message={forwardingMessage}
        conversations={enrichedConversations}
        contacts={contacts}
        onClose={() => setForwardingMessage(null)}
        onConfirmForward={handleConfirmForward}
      />

      <MobileApkModal
        isOpen={mobileModalOpen}
        onClose={() => setMobileModalOpen(false)}
      />

      <PricingUpgradeModal
        isOpen={billingModalOpen}
        workspaceName={enterprise.workspace?.name || 'Personal Workspace'}
        subscription={subscription}
        contextMessage={billingContextMsg}
        isDemoMode={isDemoMode}
        onClose={() => {
          setBillingModalOpen(false);
          setBillingContextMsg(null);
        }}
        onStartCheckout={handleStartBillingCheckout}
        onActivateDemoPlan={(tier: PlanTier, billingCycle: BillingCycle) => {
          applyWorkspaceSubscription({
            tier,
            billingCycle,
            status: 'active',
            provider: 'demo',
            updatedAt: new Date().toISOString(),
          });
        }}
      />

      {/* Strictly Additive Phase 1 Business Workflow Sheets */}
      {(() => {
        const peopleOptions: PersonOption[] = (() => {
          const map = new Map<string, PersonOption>();
          map.set(userProfile.uid, { uid: userProfile.uid, label: `${userProfile.displayName} (Me)` });
          for (const m of enterprise.members) {
            if (!map.has(m.uid)) map.set(m.uid, { uid: m.uid, label: m.displayName });
          }
          for (const c of contacts) {
            if (!map.has(c.contactUid)) map.set(c.contactUid, { uid: c.contactUid, label: c.displayName });
          }
          return Array.from(map.values());
        })();

        const proofTask = proofSheetTaskId
          ? enterprise.tasks.find((t) => t.id === proofSheetTaskId) || null
          : null;
        const viewingDecision = viewingDecisionId
          ? decisionReceipts.find((d) => d.id === viewingDecisionId) || null
          : null;
        const isWsAdmin =
          currentWorkspaceMember?.role === 'owner' || currentWorkspaceMember?.role === 'admin';

        return (
          <>
            {promiseDraftModal && (
              <CreatePromiseSheet
                initialTitle={promiseDraftModal.initialTitle}
                initialDueDate={promiseDraftModal.initialDueDate}
                sourceMessageText={promiseDraftModal.sourceMessageText}
                sourceMessageId={promiseDraftModal.sourceMessageId}
                channelId={promiseDraftModal.channelId}
                defaultPromiserUid={promiseDraftModal.defaultPromiserUid}
                defaultRequesterUid={promiseDraftModal.defaultRequesterUid}
                people={peopleOptions}
                sourceLabel={promiseDraftModal.sourceLabel}
                onClose={() => setPromiseDraftModal(null)}
                onConfirmCreate={(input) => {
                  const nowIso = new Date().toISOString();
                  const promiseId = makeClientId('prom');
                  const wsId = enterprise.workspace?.id || 'personal';
                  const promiserConfirmed = input.promiserUid === userProfile.uid ? nowIso : undefined;
                  const requesterConfirmed = input.requesterUid === userProfile.uid ? nowIso : undefined;
                  const isSelf = input.promiserUid === input.requesterUid;
                  const newPromise: BusinessPromise = {
                    id: promiseId,
                    workspaceId: wsId,
                    channelId: input.channelId,
                    sourceMessageId: input.sourceMessageId,
                    title: input.title,
                    promiserUid: input.promiserUid,
                    promiserName: input.promiserName,
                    requesterUid: input.requesterUid,
                    requesterName: input.requesterName,
                    dueDate: input.dueDate,
                    status: isSelf ? 'active' : 'pending_confirmation',
                    promiserConfirmedAt: promiserConfirmed,
                    requesterConfirmedAt: requesterConfirmed,
                    revisionCount: 0,
                    revisions: [],
                    proofRequired: input.proofRequired || undefined,
                    proofStatus: input.proofRequired ? 'none' : undefined,
                    createdByUid: userProfile.uid,
                    createdAt: nowIso,
                    updatedAt: nowIso,
                  };
                  setPromises((prev) => [newPromise, ...prev]);
                  appendAuditLog('promise.created', input.title, `Due ${input.dueDate}`);
                  if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
                    void setDoc(doc(db, 'workspaces', wsId, 'promises', promiseId), {
                      id: promiseId,
                      workspaceId: wsId,
                      channelId: input.channelId,
                      sourceMessageId: input.sourceMessageId,
                      title: input.title,
                      promiserUid: input.promiserUid,
                      promiserName: input.promiserName,
                      requesterUid: input.requesterUid,
                      requesterName: input.requesterName,
                      dueDate: input.dueDate,
                      status: 'pending_confirmation',
                      ...(promiserConfirmed ? { promiserConfirmedAt: serverTimestamp() } : {}),
                      ...(requesterConfirmed ? { requesterConfirmedAt: serverTimestamp() } : {}),
                      revisionCount: 0,
                      ...(input.proofRequired ? { proofRequired: true, proofStatus: 'none' } : {}),
                      createdByUid: fbUser.uid,
                      createdAt: serverTimestamp(),
                      updatedAt: serverTimestamp(),
                    }).catch(() => undefined);
                  }
                }}
              />
            )}

            {rescheduleTarget && (
              <ReschedulePromiseSheet
                promise={rescheduleTarget}
                onClose={() => setRescheduleTarget(null)}
                onSubmit={(promiseId, newDueDate, reason) => {
                  const target = promises.find((p) => p.id === promiseId);
                  if (!target) return { ok: false, error: 'Promise not found.' };
                  const revId = makeClientId('rev');
                  const nowIso = new Date().toISOString();
                  const res = reschedulePromise(
                    target,
                    userProfile.uid,
                    userProfile.displayName,
                    newDueDate,
                    reason,
                    revId,
                    nowIso,
                  );
                  if (!res.ok || !res.promise || !res.revision) {
                    return { ok: false, error: res.error };
                  }
                  setPromises((prev) => prev.map((p) => (p.id === promiseId ? res.promise! : p)));
                  appendAuditLog('promise.rescheduled', target.title, `${target.dueDate} -> ${newDueDate}`);
                  if (!isDemoMode && fbUser && fbUser.emailVerified && target.workspaceId !== 'personal') {
                    void setDoc(
                      doc(db, 'workspaces', target.workspaceId, 'promises', promiseId, 'revisions', revId),
                      {
                        id: revId,
                        changedByUid: fbUser.uid,
                        changedByName: userProfile.displayName.slice(0, 80),
                        previousDueDate: target.dueDate,
                        newDueDate,
                        reason: reason.trim().slice(0, 500),
                        createdAt: serverTimestamp(),
                      },
                    ).catch(() => undefined);
                    void updateDoc(doc(db, 'workspaces', target.workspaceId, 'promises', promiseId), {
                      dueDate: newDueDate,
                      status: res.promise.status,
                      revisionCount: res.promise.revisionCount,
                      updatedAt: serverTimestamp(),
                    }).catch(() => undefined);
                  }
                  return { ok: true };
                }}
              />
            )}

            {proofTask && (
              <ProofToCloseSheet
                task={proofTask}
                submissions={proofSubmissionsByTaskId[proofTask.id] || []}
                currentUid={userProfile.uid}
                isAdmin={isWsAdmin}
                isLoadingSubmissions={proofLoadState.loading}
                loadError={proofLoadState.error}
                onClose={() => setProofSheetTaskId(null)}
                onSubmitProof={(input) => {
                  const check = validateProofSubmissionInput(input);
                  if (!check.ok) return check;
                  const proofId = makeClientId('prf');
                  const nowIso = new Date().toISOString();
                  const sub: ProofSubmission = {
                    id: proofId,
                    taskId: input.taskId,
                    submittedByUid: userProfile.uid,
                    submittedByName: userProfile.displayName,
                    kind: input.kind,
                    label: input.label,
                    urlOrRef: input.urlOrRef,
                    note: input.note,
                    reviewStatus: 'pending',
                    createdAt: nowIso,
                  };
                  setProofSubmissionsByTaskId((prev) => ({
                    ...prev,
                    [input.taskId]: [sub, ...(prev[input.taskId] || [])],
                  }));
                  setEnterprise((prev) => ({
                    ...prev,
                    tasks: prev.tasks.map((t) =>
                      t.id === input.taskId
                        ? { ...t, proofStatus: 'submitted', updatedAt: nowIso }
                        : t,
                    ),
                  }));
                  appendAuditLog('proof.submitted', proofTask.title, input.label);
                  if (!isDemoMode && fbUser && fbUser.emailVerified && proofTask.workspaceId !== 'personal') {
                    void setDoc(
                      doc(db, 'workspaces', proofTask.workspaceId, 'tasks', proofTask.id, 'proofSubmissions', proofId),
                      {
                        id: proofId,
                        taskId: proofTask.id,
                        submittedByUid: fbUser.uid,
                        submittedByName: userProfile.displayName.slice(0, 80),
                        kind: input.kind,
                        label: input.label.slice(0, 120),
                        urlOrRef: input.urlOrRef.slice(0, 1024),
                        ...(input.note ? { note: input.note.slice(0, 500) } : {}),
                        reviewStatus: 'pending',
                        createdAt: serverTimestamp(),
                      },
                    ).catch((err) => {
                      console.error('[ProofToClose] Failed saving proof submission:', err);
                      setProofLoadState({
                        loading: false,
                        error: 'Proof saved locally, but syncing to the server failed. Check your connection or permissions.',
                      });
                    });
                    void updateDoc(doc(db, 'workspaces', proofTask.workspaceId, 'tasks', proofTask.id), {
                      proofStatus: 'submitted',
                      updatedAt: serverTimestamp(),
                    }).catch((err) => {
                      console.error('[ProofToClose] Failed updating task proofStatus:', err);
                      setComplianceBanner('Could not sync proof status to the team workspace. Please retry.');
                    });
                  }
                  return { ok: true };
                }}
                onReviewProof={(subId, decision, reason) => {
                  const list = proofSubmissionsByTaskId[proofTask.id] || [];
                  const targetSub = list.find((s) => s.id === subId);
                  if (!targetSub) return { ok: false, error: 'Proof submission not found.' };
                  const nowIso = new Date().toISOString();
                  const res = reviewProofSubmission(
                    targetSub,
                    proofTask,
                    userProfile.uid,
                    userProfile.displayName,
                    isWsAdmin,
                    decision,
                    reason,
                    nowIso,
                  );
                  if (!res.ok || !res.submission || !res.task) {
                    return { ok: false, error: res.error };
                  }
                  setProofSubmissionsByTaskId((prev) => ({
                    ...prev,
                    [proofTask.id]: (prev[proofTask.id] || []).map((s) =>
                      s.id === subId ? res.submission! : s,
                    ),
                  }));
                  setEnterprise((prev) => ({
                    ...prev,
                    tasks: prev.tasks.map((t) => (t.id === proofTask.id ? res.task! : t)),
                  }));
                  appendAuditLog(`proof.${decision}`, proofTask.title, reason || 'Reviewed');
                  if (!isDemoMode && fbUser && fbUser.emailVerified && proofTask.workspaceId !== 'personal') {
                    void updateDoc(
                      doc(db, 'workspaces', proofTask.workspaceId, 'tasks', proofTask.id, 'proofSubmissions', subId),
                      {
                        reviewStatus: decision,
                        reviewedByUid: fbUser.uid,
                        reviewedByName: userProfile.displayName.slice(0, 80),
                        ...(reason.trim() ? { reviewReason: reason.trim().slice(0, 500) } : {}),
                        reviewedAt: serverTimestamp(),
                      },
                    ).catch((err) => {
                      console.error('[ProofToClose] Failed saving proof review:', err);
                      setProofLoadState({
                        loading: false,
                        error: 'Review saved locally, but syncing to the server failed. Check your connection or permissions.',
                      });
                    });
                    void updateDoc(doc(db, 'workspaces', proofTask.workspaceId, 'tasks', proofTask.id), {
                      status: res.task.status,
                      proofStatus: res.task.proofStatus,
                      ...(res.task.acceptedProofId ? { acceptedProofId: res.task.acceptedProofId } : {}),
                      updatedAt: serverTimestamp(),
                    }).catch((err) => {
                      console.error('[ProofToClose] Failed updating task after proof review:', err);
                      setComplianceBanner('Could not sync task completion to the team workspace. Please retry.');
                    });
                  }
                  return { ok: true };
                }}
              />
            )}

            {docPreviewState && (
              <DocumentPreviewModal
                document={docPreviewState.doc}
                version={docPreviewState.version}
                dataUrl={docPreviewState.dataUrl}
                loading={docPreviewState.loading}
                error={docPreviewState.error}
                onDownload={() => {
                  if (!docPreviewState.dataUrl) return;
                  const dlName =
                    docPreviewState.version?.fileName ||
                    docPreviewState.doc.fileName ||
                    docPreviewState.doc.title;
                  const dlMime = inferMimeTypeFromFileName(
                    dlName,
                    docPreviewState.version?.mimeType || docPreviewState.doc.mimeType,
                  );
                  triggerDataUrlDownload(docPreviewState.dataUrl, dlName, dlMime);
                }}
                onClose={() => setDocPreviewState(null)}
              />
            )}

            {decisionDraftModal && (
              <CreateDecisionSheet
                channelId={decisionDraftModal.channelId}
                channelName={decisionDraftModal.channelName}
                linkedMessageId={decisionDraftModal.linkedMessageId}
                linkedMessageText={decisionDraftModal.linkedMessageText}
                supersedesDecision={decisionDraftModal.supersedesDecision}
                people={peopleOptions}
                currentUid={userProfile.uid}
                onClose={() => setDecisionDraftModal(null)}
                onCreate={(input) => {
                  const decId = makeClientId('dec');
                  const wsId = enterprise.workspace?.id || 'personal';
                  const nowIso = new Date().toISOString();
                  const keywords = extractDecisionKeywords(`${input.title} ${input.whatWasDecided}`);
                  const newDec: DecisionReceipt = {
                    id: decId,
                    workspaceId: wsId,
                    channelId: input.channelId,
                    title: input.title,
                    whatWasDecided: input.whatWasDecided,
                    why: input.why,
                    linkedMessageIds: input.linkedMessageIds,
                    requiredSigners: input.requiredSigners,
                    signoffs: [],
                    status: 'awaiting_signoff',
                    keywords,
                    createdByUid: userProfile.uid,
                    createdByName: userProfile.displayName,
                    createdAt: nowIso,
                  };
                  setDecisionReceipts((prev) => {
                    const updated = input.supersedesDecisionId
                      ? prev.map((d) =>
                          d.id === input.supersedesDecisionId ? supersedeDecision(d, decId) : d,
                        )
                      : prev;
                    return [newDec, ...updated];
                  });
                  setViewingDecisionId(decId);
                  appendAuditLog('decision.created', input.title, `Signers: ${input.requiredSigners.length}`);
                  if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
                    void setDoc(doc(db, 'workspaces', wsId, 'decisionReceipts', decId), {
                      id: decId,
                      workspaceId: wsId,
                      channelId: input.channelId,
                      title: input.title,
                      whatWasDecided: input.whatWasDecided,
                      why: input.why,
                      linkedMessageIds: input.linkedMessageIds,
                      requiredSigners: input.requiredSigners,
                      status: 'awaiting_signoff',
                      keywords,
                      createdByUid: fbUser.uid,
                      createdByName: userProfile.displayName.slice(0, 80),
                      createdAt: serverTimestamp(),
                    }).catch(() => undefined);
                    if (input.supersedesDecisionId) {
                      void updateDoc(
                        doc(db, 'workspaces', wsId, 'decisionReceipts', input.supersedesDecisionId),
                        { status: 'superseded', supersededById: decId },
                      ).catch(() => undefined);
                    }
                  }
                }}
              />
            )}

            {viewingDecision && (
              <ViewDecisionSheet
                decision={viewingDecision}
                currentUid={userProfile.uid}
                onClose={() => setViewingDecisionId(null)}
                onVote={(decisionId, vote: DecisionVote, note) => {
                  const nowIso = new Date().toISOString();
                  setDecisionReceipts((prev) =>
                    prev.map((d) => {
                      if (d.id !== decisionId) return d;
                      const rest = d.signoffs.filter((s) => s.uid !== userProfile.uid);
                      return {
                        ...d,
                        signoffs: [
                          ...rest,
                          {
                            uid: userProfile.uid,
                            displayName: userProfile.displayName,
                            vote,
                            note: note || undefined,
                            signedAt: nowIso,
                          },
                        ],
                      };
                    }),
                  );
                  if (!isDemoMode && fbUser && fbUser.emailVerified && viewingDecision.workspaceId !== 'personal') {
                    void setDoc(
                      doc(
                        db,
                        'workspaces',
                        viewingDecision.workspaceId,
                        'decisionReceipts',
                        decisionId,
                        'signoffs',
                        fbUser.uid,
                      ),
                      {
                        uid: fbUser.uid,
                        displayName: userProfile.displayName.slice(0, 80),
                        vote,
                        ...(note ? { note: note.slice(0, 500) } : {}),
                        signedAt: serverTimestamp(),
                      },
                    ).catch(() => undefined);
                  }
                }}
                onFinalize={(decisionId) => {
                  const target = decisionReceipts.find((d) => d.id === decisionId);
                  if (!target) return { ok: false, error: 'Decision not found.' };
                  const check = canFinalizeDecision(target);
                  if (!check.allowed) return { ok: false, error: check.reason };
                  const nowIso = new Date().toISOString();
                  setDecisionReceipts((prev) =>
                    prev.map((d) =>
                      d.id === decisionId ? { ...d, status: 'finalized', finalizedAt: nowIso } : d,
                    ),
                  );
                  appendAuditLog('decision.finalized', target.title, `${target.signoffs.length} sign-offs`);
                  if (!isDemoMode && fbUser && fbUser.emailVerified && target.workspaceId !== 'personal') {
                    void updateDoc(doc(db, 'workspaces', target.workspaceId, 'decisionReceipts', decisionId), {
                      status: 'finalized',
                      finalizedAt: serverTimestamp(),
                    }).catch(() => undefined);
                  }
                  return { ok: true };
                }}
                onStartSupersede={(dec) => {
                  setViewingDecisionId(null);
                  const ch = workspaceChannels.find((c) => c.id === dec.channelId);
                  setDecisionDraftModal({
                    channelId: dec.channelId,
                    channelName: ch?.name || 'general',
                    supersedesDecision: dec,
                  });
                }}
              />
            )}

            {/* Strictly Additive Phase 2 Modals */}
            {createExpenseModal && (
              <CreateExpenseSheet
                open={Boolean(createExpenseModal)}
                onClose={() => setCreateExpenseModal(null)}
                members={enterprise.members}
                currentUid={userProfile.uid}
                channelId={createExpenseModal.channelId}
                channelName={createExpenseModal.channelName}
                sourceMessageId={createExpenseModal.sourceMessageId}
                initialJustification={createExpenseModal.initialJustification}
                onSubmit={(draft) => {
                  const nowIso = new Date().toISOString();
                  const expId = makeClientId('exp');
                  const wsId = enterprise.workspace?.id || 'personal';
                  const evId = makeClientId('pev');
                  const newExpense: ExpenseRequest = {
                    id: expId,
                    workspaceId: wsId,
                    channelId: draft.channelId,
                    sourceMessageId: draft.sourceMessageId,
                    title: draft.title,
                    vendor: draft.vendor,
                    category: draft.category,
                    justification: draft.justification,
                    amountMinor: draft.amountMinor,
                    currency: draft.currency,
                    requesterUid: userProfile.uid,
                    requesterName: userProfile.displayName,
                    approverUid: draft.approverUid,
                    approverName: draft.approverName,
                    status: 'requested',
                    receiptUrlOrRef: draft.receiptUrlOrRef,
                    verificationMode: 'unverified',
                    paymentEvents: [
                      {
                        id: evId,
                        actorUidOrSystem: userProfile.uid,
                        actorName: userProfile.displayName,
                        event: 'requested',
                        detail: `Requested ${draft.currency} ${(draft.amountMinor / 100).toLocaleString()} for ${draft.vendor}`,
                        createdAt: nowIso,
                      },
                    ],
                    createdAt: nowIso,
                    updatedAt: nowIso,
                  };
                  setExpenses((prev) => [newExpense, ...prev]);
                  appendAuditLog('expense.requested', draft.title, `${draft.currency} ${(draft.amountMinor / 100).toLocaleString()}`);
                  if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
                    void setDoc(doc(db, 'workspaces', wsId, 'expenses', expId), {
                      id: expId,
                      workspaceId: wsId,
                      channelId: draft.channelId,
                      ...(draft.sourceMessageId ? { sourceMessageId: draft.sourceMessageId } : {}),
                      title: draft.title,
                      vendor: draft.vendor,
                      category: draft.category,
                      justification: draft.justification,
                      amountMinor: draft.amountMinor,
                      currency: draft.currency,
                      requesterUid: fbUser.uid,
                      requesterName: userProfile.displayName.slice(0, 80),
                      approverUid: draft.approverUid,
                      approverName: draft.approverName.slice(0, 80),
                      status: 'requested',
                      ...(draft.receiptUrlOrRef ? { receiptUrlOrRef: draft.receiptUrlOrRef } : {}),
                      verificationMode: 'unverified',
                      createdAt: serverTimestamp(),
                      updatedAt: serverTimestamp(),
                    }).catch(() => undefined);
                    void setDoc(doc(db, 'workspaces', wsId, 'expenses', expId, 'paymentEvents', evId), {
                      id: evId,
                      actorUidOrSystem: fbUser.uid,
                      actorName: userProfile.displayName.slice(0, 80),
                      event: 'requested',
                      detail: `Requested ${draft.currency} ${(draft.amountMinor / 100).toLocaleString()} for ${draft.vendor}`.slice(0, 500),
                      createdAt: serverTimestamp(),
                    }).catch(() => undefined);
                  }
                  setExpenseServerMsg(null);
                  setViewingExpenseId(expId);
                }}
              />
            )}

            <ViewExpenseSheet
              expense={expenses.find((e) => e.id === viewingExpenseId) || null}
              onClose={() => {
                setViewingExpenseId(null);
                setExpenseServerMsg(null);
              }}
              currentUid={userProfile.uid}
              currentRole={
                enterprise.members.find((m) => m.uid === userProfile.uid)?.role || 'owner'
              }
              roleLimits={roleExpenseLimits}
              busy={expenseBusy}
              serverMessage={expenseServerMsg}
              onDecide={(expenseId, decision, comment) => {
                const target = expenses.find((e) => e.id === expenseId);
                if (!target) return { ok: false, error: 'Expense not found.' };
                const actorRole =
                  enterprise.members.find((m) => m.uid === userProfile.uid)?.role || 'owner';
                const evId = makeClientId('pev');
                const res = applyExpenseApproval(
                  target,
                  userProfile.uid,
                  userProfile.displayName,
                  actorRole,
                  decision,
                  comment,
                  roleExpenseLimits,
                  new Date().toISOString(),
                  evId,
                );
                if (!res.ok || !res.expense) {
                  return { ok: false, error: res.error };
                }
                setExpenses((prev) => prev.map((e) => (e.id === expenseId ? res.expense! : e)));
                appendAuditLog(`expense.${decision}`, target.title, res.event?.detail || '');
                if (!isDemoMode && fbUser && fbUser.emailVerified && target.workspaceId !== 'personal') {
                  void updateDoc(doc(db, 'workspaces', target.workspaceId, 'expenses', expenseId), {
                    status: res.expense.status,
                    approverUid: fbUser.uid,
                    approverName: userProfile.displayName.slice(0, 80),
                    ...(res.expense.approvalLimitSnapshot
                      ? { approvalLimitSnapshot: res.expense.approvalLimitSnapshot }
                      : {}),
                    updatedAt: serverTimestamp(),
                  }).catch(() => undefined);
                  if (res.event) {
                    void setDoc(
                      doc(db, 'workspaces', target.workspaceId, 'expenses', expenseId, 'paymentEvents', evId),
                      { ...res.event, createdAt: serverTimestamp() },
                    ).catch(() => undefined);
                  }
                }
                return { ok: true };
              }}
              onStartCheckout={async (exp) => {
                setExpenseBusy(true);
                setExpenseServerMsg(null);
                try {
                  const txRef = `chme_${exp.id}_${Date.now().toString(36)}`.replace(/[^a-zA-Z0-9_-]/g, '');
                  const evId = makeClientId('pev');
                  const started = startExpenseCheckout(
                    exp,
                    txRef,
                    userProfile.uid,
                    userProfile.displayName,
                    new Date().toISOString(),
                    evId,
                  );
                  if (!started.ok || !started.expense) {
                    setExpenseServerMsg(started.error || 'Cannot initialize checkout.');
                    return;
                  }
                  setExpenses((prev) => prev.map((e) => (e.id === exp.id ? started.expense! : e)));
                  const idToken = !isDemoMode && fbUser ? await fbUser.getIdToken().catch(() => null) : null;
                  const resp = await fetch('/api/payments/flw/init', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
                    },
                    body: JSON.stringify({
                      expenseId: exp.id,
                      workspaceId: exp.workspaceId,
                      txRef,
                      amountMinor: exp.amountMinor,
                      currency: exp.currency,
                      email: userProfile.email || undefined,
                      title: exp.title,
                      returnUrl: window.location.origin,
                    }),
                  });
                  const data = (await resp.json()) as {
                    ok?: boolean;
                    mode?: 'unconfigured' | 'checkout';
                    checkoutUrl?: string;
                    message?: string;
                    error?: string;
                  };
                  if (!resp.ok || data.ok === false) {
                    setExpenseServerMsg(data.error || 'Could not start Flutterwave checkout.');
                    return;
                  }
                  if (data.mode === 'unconfigured') {
                    setExpenseServerMsg(
                      data.message ||
                        'Flutterwave is not configured on this server yet. Status remains pending verification.',
                    );
                    return;
                  }
                  if (data.mode === 'checkout' && data.checkoutUrl) {
                    setExpenseServerMsg(
                      `Checkout initialized (${txRef}). Complete payment at Flutterwave, then return and click Check Verification.`,
                    );
                  }
                } catch {
                  setExpenseServerMsg('Could not reach payment server. Expense remains pending verification.');
                } finally {
                  setExpenseBusy(false);
                }
              }}
              onVerifyPayment={async (exp) => {
                if (!exp.flwTxRef) return;
                setExpenseBusy(true);
                setExpenseServerMsg(null);
                try {
                  const idToken = !isDemoMode && fbUser ? await fbUser.getIdToken().catch(() => null) : null;
                  const resp = await fetch('/api/payments/flw/verify', {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                      ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}),
                    },
                    body: JSON.stringify({
                      txRef: exp.flwTxRef,
                      transactionId: exp.flwTransactionId,
                      expectedAmountMinor: exp.amountMinor,
                      expectedCurrency: exp.currency,
                    }),
                  });
                  const data = (await resp.json()) as {
                    ok?: boolean;
                    mode?: 'unconfigured' | 'verified_api' | 'verified_webhook';
                    verified?: boolean;
                    transactionId?: string;
                    amountMinor?: number;
                    currency?: ExpenseCurrency;
                    detail?: string;
                    message?: string;
                    error?: string;
                  };
                  if (!resp.ok || data.ok === false) {
                    setExpenseServerMsg(data.error || 'Could not verify payment right now.');
                    return;
                  }
                  if (data.mode === 'unconfigured') {
                    setExpenseServerMsg(
                      data.message ||
                        'Verification unavailable until FLUTTERWAVE_SECRET_KEY is configured on this server.',
                    );
                    return;
                  }
                  const evId = makeClientId('pev');
                  const applied = applyVerifiedExpensePayment(
                    exp,
                    {
                      verified: Boolean(data.verified),
                      txRef: exp.flwTxRef,
                      transactionId: data.transactionId,
                      amountMinor: data.amountMinor || 0,
                      currency: data.currency || exp.currency,
                      mode: data.mode === 'verified_webhook' ? 'verified_webhook' : 'verified_api',
                      detail: data.detail,
                    },
                    new Date().toISOString(),
                    evId,
                  );
                  if (applied.ok && applied.expense) {
                    setExpenses((prev) => prev.map((e) => (e.id === exp.id ? applied.expense! : e)));
                    setExpenseServerMsg(
                      data.verified
                        ? 'Payment verified by server and locked as Paid.'
                        : data.detail || 'Payment not confirmed yet. Remains pending verification.',
                    );
                  } else {
                    setExpenseServerMsg(applied.error || 'Verification did not match this expense.');
                  }
                } catch {
                  setExpenseServerMsg('Could not reach verification endpoint. Status remains pending verification.');
                } finally {
                  setExpenseBusy(false);
                }
              }}
            />

            <Phase2SettingsSheet
              open={phase2SettingsOpen}
              onClose={() => setPhase2SettingsOpen(false)}
              urgencyQuotaDefault={urgencyQuotaDefault}
              roleExpenseLimits={roleExpenseLimits}
              onSave={(nextQuota, nextLimits) => {
                setUrgencyQuotaDefault(nextQuota);
                setRoleExpenseLimits(nextLimits);
                appendAuditLog(
                  'workspace.phase2_limits_updated',
                  enterprise.workspace?.name || 'Workspace',
                  `Weekly urgent quota set to ${nextQuota}`,
                );
                const wsId = enterprise.workspace?.id || 'personal';
                if (!isDemoMode && fbUser && fbUser.emailVerified && wsId !== 'personal') {
                  void updateDoc(doc(db, 'workspaces', wsId), {
                    urgencyQuotaDefault: nextQuota,
                    roleExpenseLimits: nextLimits,
                    updatedAt: serverTimestamp(),
                  }).catch(() => undefined);
                }
              }}
            />
          </>
        );
      })()}

      <OfflineQueueBar
        isOffline={effectiveOffline}
        queue={offlineQueue}
        onSyncNow={flushOfflineWorkQueue}
        onDiscardItem={(clientId) => setOfflineQueue((prev) => removeQueueItem(prev, clientId))}
        onOpenSmsFallback={() => setSmsFallbackOpen(true)}
      />

      <SmsFallbackSheet
        open={smsFallbackOpen}
        workspaceName={enterprise.workspace?.name || 'ChatMe'}
        senderName={userProfile.displayName}
        onClose={() => setSmsFallbackOpen(false)}
      />

      {previewClientPortal && (
        <ClientPortalPublicView
          previewSnapshot={previewClientPortal.snapshot}
          onClosePreview={() => setPreviewClientPortal(null)}
        />
      )}

      {whyTask && (
        <WhySheet
          task={whyTask}
          shipLink={shipLinksByTaskId[whyTask.id]}
          decisions={decisionReceipts}
          channelMessages={enterprise.channelMessages}
          onClose={() => setWhyTask(null)}
          onJumpToChannel={(chId) => {
            setActiveTab('workspaces');
            handleSelectChannel(chId);
          }}
        />
      )}
    </div>
  );
}

export default function App() {
  const clientPortalToken =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('clientPortal')?.trim() || ''
      : '';
  if (clientPortalToken) {
    return (
      <ErrorBoundary>
        <ClientPortalPublicView token={clientPortalToken} />
      </ErrorBoundary>
    );
  }
  return (
    <ErrorBoundary>
      <ChatMeWorkspace />
    </ErrorBoundary>
  );
}
