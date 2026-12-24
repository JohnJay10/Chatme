import { useState, type FormEvent } from 'react';
import {
  Bell,
  Briefcase,
  Building2,
  Check,
  Clock,
  CreditCard,
  Hash,
  Lock,
  LogOut,
  Megaphone,
  MessageSquare,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  Smartphone,
  User,
  UserCheck,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Webhook,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ChatMeLogo } from './ChatMeLogo';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';
import { WorkspacesPanel } from './WorkspacesPanel';
import {
  formatMessagePreview,
  formatPresenceText,
  formatTimeShort,
  getContactRelationship,
  isMessageVisibleToUser,
  type ChatMessage,
  type ContactItem,
  type ContactRequestItem,
  type ConversationSummary,
  type DirectoryUser,
  type UserProfile,
} from '../lib/chatLogic';
import type {
  ChannelKind,
  FocusModeSettings,
  LiveTeamCallDoc,
  Workspace,
  WorkspaceChannel,
  WorkspaceInvite,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceTeam,
} from '../lib/enterpriseLogic';

export type SidebarTab = 'chats' | 'workspaces' | 'workhub' | 'contacts' | 'profile';

interface SidebarProps {
  user: UserProfile;
  discoverable: boolean;
  activeTab: SidebarTab;
  onChangeTab: (tab: SidebarTab) => void;
  conversations: ConversationSummary[];
  hiddenConversationIds: string[];
  hiddenVaultUnlocked: boolean;
  messagesByConv: Record<string, ChatMessage[]>;
  contacts: ContactItem[];
  directoryUsers: DirectoryUser[];
  contactRequests: ContactRequestItem[];
  activeConversationId: string | null;
  activeChannelId: string | null;
  totalUnreadMessages: number;
  totalReceivedMessages: number;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onSelectConversation: (convId: string, jumpToMessageId?: string) => void;
  onStartChatWithContact: (contact: ContactItem) => void;
  onSyncContactEmail: (email: string) => Promise<{ ok: boolean; message: string }>;
  onSendContactRequest: (target: DirectoryUser) => Promise<{ ok: boolean; message: string }>;
  onRespondContactRequest: (
    request: ContactRequestItem,
    accept: boolean,
  ) => Promise<{ ok: boolean; message: string }>;
  onCancelContactRequest: (request: ContactRequestItem) => Promise<{ ok: boolean; message: string }>;
  onSaveProfile: (updates: Partial<UserProfile>, discoverable: boolean) => Promise<void>;
  isOfflineSimulated: boolean;
  onToggleOffline: () => void;
  outboxCount: number;
  pushEnabled: boolean;
  onTogglePush: () => Promise<void>;
  onOpenMobileModal: () => void;
  onSignOut: () => void;
  isDemoMode: boolean;
  // Enterprise props
  workspace: Workspace | null;
  workspaces: Workspace[];
  channels: WorkspaceChannel[];
  members: WorkspaceMember[];
  invites: WorkspaceInvite[];
  focusMode: FocusModeSettings;
  hasPinConfigured: boolean;
  openWorkItemsCount: number;
  onSelectWorkspace: (workspaceId: string) => void;
  onSelectChannel: (channelId: string) => void;
  onCreateWorkspace: (
    name: string,
    description: string,
    departmentName: string,
    teamName: string,
  ) => Promise<{ ok: boolean; message?: string } | void> | void;
  onCreateChannel: (
    name: string,
    topic: string,
    kind: ChannelKind,
    departmentId?: string,
    teamId?: string,
  ) => Promise<{ ok: boolean; message?: string } | void> | void;
  onCreateDepartment: (
    name: string,
    leadUid?: string,
  ) => Promise<{ ok: boolean; message?: string } | void> | void;
  onCreateTeam: (
    departmentId: string,
    name: string,
    memberUids: string[],
  ) => Promise<{ ok: boolean; message?: string } | void> | void;
  onToggleTeamMember: (teamId: string, memberUid: string) => void;
  onAddMember: (input: {
    uid?: string;
    displayName: string;
    email?: string;
    phone?: string;
    role: WorkspaceRole;
    departmentId?: string;
    teamId?: string;
    guestDays?: number;
  }) => Promise<{ ok: boolean; matchedAccount?: boolean; message?: string } | void> | void;
  onRemoveMember: (memberUid: string) => void;
  onChangeMemberRole?: (
    uid: string,
    role: WorkspaceRole,
  ) => Promise<{ ok: boolean; message?: string } | void> | void;
  onOpenTeamHub?: (team: WorkspaceTeam) => void;
  onStartTeamCall?: (team: WorkspaceTeam, mode: 'VOICE' | 'VIDEO' | 'SCREEN' | 'COSCREEN') => void;
  activeTeamCalls?: LiveTeamCallDoc[];
  onJoinTeamCall?: (call: LiveTeamCallDoc) => void;
  onSendInvite: (
    channel: 'link' | 'email' | 'phone',
    target: string,
    role: WorkspaceRole,
    guestDays: number,
  ) => Promise<WorkspaceInvite | null> | WorkspaceInvite;
  incomingTeamInvites?: WorkspaceInvite[];
  onRespondTeamInvite?: (
    invite: WorkspaceInvite,
    accept: boolean,
  ) => Promise<{ ok: boolean; message: string } | void> | void;
  onRevokeTeamInvite?: (invite: WorkspaceInvite) => Promise<void> | void;
  onOpenFocusMode: () => void;
  onOpenSecurityModal: () => void;
  onOpenAdminConsole: () => void;
  onOpenIntegrations: () => void;
  onOpenBilling?: () => void;
  planLabel?: string;
  onLockNow: () => void;
}

export function Sidebar({
  user,
  discoverable: initialDiscoverable,
  activeTab,
  onChangeTab,
  conversations,
  hiddenConversationIds,
  hiddenVaultUnlocked,
  messagesByConv,
  contacts,
  directoryUsers,
  contactRequests,
  activeConversationId,
  activeChannelId,
  totalUnreadMessages,
  totalReceivedMessages,
  soundEnabled,
  onToggleSound,
  onSelectConversation,
  onStartChatWithContact,
  onSyncContactEmail,
  onSendContactRequest,
  onRespondContactRequest,
  onCancelContactRequest,
  onSaveProfile,
  isOfflineSimulated,
  onToggleOffline,
  outboxCount,
  pushEnabled,
  onTogglePush,
  onOpenMobileModal,
  onSignOut,
  isDemoMode,
  workspace,
  workspaces,
  channels,
  members,
  invites,
  focusMode,
  hasPinConfigured,
  openWorkItemsCount,
  onSelectWorkspace,
  onSelectChannel,
  onCreateWorkspace,
  onCreateChannel,
  onCreateDepartment,
  onCreateTeam,
  onToggleTeamMember,
  onAddMember,
  onRemoveMember,
  onChangeMemberRole,
  onOpenTeamHub,
  onStartTeamCall,
  activeTeamCalls = [],
  onJoinTeamCall,
  onSendInvite,
  incomingTeamInvites = [],
  onRespondTeamInvite,
  onRevokeTeamInvite,
  onOpenFocusMode,
  onOpenSecurityModal,
  onOpenAdminConsole,
  onOpenIntegrations,
  onOpenBilling,
  planLabel,
  onLockNow,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [syncEmail, setSyncEmail] = useState('');
  const [syncFeedback, setSyncFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [requestFeedback, setRequestFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [busyTeamInviteToken, setBusyTeamInviteToken] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(user.displayName);
  const [about, setAbout] = useState(user.about);
  const [privacyLastSeen, setPrivacyLastSeen] = useState(user.privacyLastSeen);
  const [privacyReadReceipts, setPrivacyReadReceipts] = useState(user.privacyReadReceipts);
  const [discoverable, setDiscoverable] = useState(initialDiscoverable);
  const [profileSaved, setProfileSaved] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const q = searchQuery.trim().toLowerCase();

  const incomingPendingRequests = contactRequests.filter(
    (r) => r.status === 'PENDING' && r.toUid === user.uid,
  );

  const visibleConversations = conversations.filter(
    (c) => hiddenVaultUnlocked || !hiddenConversationIds.includes(c.id),
  );

  const filteredConversations = visibleConversations.filter(
    (c) =>
      !q ||
      c.peerName.toLowerCase().includes(q) ||
      c.peerEmail.toLowerCase().includes(q) ||
      c.lastMessageText.toLowerCase().includes(q),
  );

  // Global message search hits when searching in Chats tab
  const matchingMessages =
    q && activeTab === 'chats'
      ? conversations.flatMap((conv) => {
          const msgs = messagesByConv[conv.id] || [];
          return msgs
            .filter(
              (m) =>
                isMessageVisibleToUser(m, user.uid) &&
                !m.deletedForEveryone &&
                (m.body.toLowerCase().includes(q) ||
                  (m.mediaName && m.mediaName.toLowerCase().includes(q))),
            )
            .map((m) => ({ conv, msg: m }));
        })
      : [];

  const filteredContacts = contacts.filter(
    (c) =>
      !q ||
      c.displayName.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      c.about.toLowerCase().includes(q),
  );

  const filteredDirectory = directoryUsers.filter(
    (d) =>
      d.uid !== user.uid &&
      d.discoverable &&
      (!q ||
        d.displayName.toLowerCase().includes(q) ||
        d.about.toLowerCase().includes(q)),
  );

  const contactByUid = new Map(contacts.map((c) => [c.contactUid, c]));

  const handleSyncSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!syncEmail.trim()) return;
    setIsSyncing(true);
    setSyncFeedback(null);
    const res = await onSyncContactEmail(syncEmail);
    setSyncFeedback({ ok: res.ok, text: res.message });
    if (res.ok) setSyncEmail('');
    setIsSyncing(false);
  };

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    setIsSavingProfile(true);
    setProfileSaved(false);
    await onSaveProfile(
      {
        displayName: displayName.trim(),
        about: about.trim(),
        privacyLastSeen,
        privacyReadReceipts,
      },
      discoverable,
    );
    setIsSavingProfile(false);
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2500);
  };

  const findRequestWithUser = (otherUid: string) =>
    contactRequests.find(
      (r) => r.participantIds.includes(otherUid) && r.participantIds.includes(user.uid),
    );

  return (
    <aside
      className={`${
        activeConversationId || activeChannelId || activeTab === 'workhub' ? 'hidden md:flex' : 'flex'
      } w-full md:w-[376px] lg:w-[408px] h-full flex-col bg-white border-r border-slate-200 shrink-0`}
    >
      {/* Top Bar */}
      <div className="px-3 sm:px-4 py-2.5 sm:py-3 safe-pt border-b border-slate-200 flex items-center justify-between gap-1.5">
        <div className="shrink-0">
          <ChatMeLogo size={32} />
        </div>

        <div className="flex items-center gap-1 min-w-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundEnabled ? 'Mute notification sounds' : 'Enable notification sounds'}
            title={soundEnabled ? 'Sound notifications on' : 'Sound notifications muted'}
            className={`min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              soundEnabled
                ? 'bg-[#EBF2FC] text-[#0E4DA4] hover:bg-[#DCE8FA]'
                : 'bg-slate-100 text-slate-400 hover:bg-slate-200'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleOffline}
            aria-label={isOfflineSimulated ? 'Go back online' : 'Simulate offline mode'}
            title={
              isOfflineSimulated
                ? 'Offline mode active — click to reconnect'
                : 'Online — click to test offline queue'
            }
            className={`min-h-[36px] sm:min-h-[40px] px-2 sm:px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer ${
              isOfflineSimulated
                ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                : 'bg-[#EBF2FC] text-[#0E4DA4] hover:bg-[#DCE8FA]'
            }`}
          >
            {isOfflineSimulated ? (
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Wifi className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="hidden xs:inline sm:inline whitespace-nowrap">
              {isOfflineSimulated ? 'Offline' : 'Online'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenMobileModal}
            aria-label="Vercel and phone install guide"
            title="Vercel & Phone Install"
            className="min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <Smartphone className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign out"
            title="Sign out"
            className="min-w-[36px] min-h-[36px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl flex items-center justify-center text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* General Message Counter Strip */}
      <div
        data-testid="general-message-counts"
        className="px-4 py-2 bg-[#F5F8FC] border-b border-slate-200/80 flex items-center justify-between gap-2 text-xs"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold ${
              totalUnreadMessages > 0 ? 'text-[#0E4DA4]' : 'text-slate-600'
            }`}
          >
            {totalUnreadMessages > 0 && (
              <span className="w-2 h-2 rounded-full bg-[#0E4DA4] animate-pulse shrink-0" />
            )}
            <span className="tabular-nums">
              {totalUnreadMessages} unread
            </span>
          </span>
          <span className="text-slate-400" aria-hidden="true">·</span>
          <span className="text-slate-600 tabular-nums truncate">
            {totalReceivedMessages} total received
          </span>
        </div>
        <span className="text-[11px] font-medium text-slate-500 shrink-0">
          {soundEnabled ? 'Sound On' : 'Muted'}
        </span>
      </div>

      {/* Mode / Outbox strip if offline or queued */}
      {(isOfflineSimulated || outboxCount > 0) && (
        <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-xs text-amber-900 flex items-center justify-between gap-2">
          <span>
            {isOfflineSimulated
              ? 'Offline mode: messages queue locally'
              : 'Reconnecting outbox...'}
          </span>
          {outboxCount > 0 && (
            <span className="font-semibold tabular-nums whitespace-nowrap">
              {outboxCount} queued
            </span>
          )}
        </div>
      )}

      {/* Search */}
      {(activeTab === 'chats' || activeTab === 'contacts') && (
        <div className="px-4 pt-3 pb-2">
          <label className="relative block">
            <span className="sr-only">Search chats, messages, or registered users</span>
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'chats'
                  ? 'Search chats and messages...'
                  : 'Search contacts or registered users...'
              }
              className="w-full h-10 pl-10 pr-3 rounded-xl bg-[#F5F8FC] border border-slate-200 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0E4DA4]"
            />
          </label>
        </div>
      )}

      {/* Desktop Segmented Tabs */}
      <div className="hidden md:block px-3 py-2 border-b border-slate-100">
        <div
          role="tablist"
          aria-label="ChatMe navigation"
          className="grid grid-cols-5 gap-1 p-1 bg-[#F5F8FC] rounded-xl"
        >
          <button
            type="button"
            role="tab"
            aria-label="Chats"
            aria-selected={activeTab === 'chats'}
            onClick={() => onChangeTab('chats')}
            className={`min-h-[38px] px-1 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'chats'
                ? 'bg-white text-[#0E4DA4] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span>Chats</span>
            {totalUnreadMessages > 0 && (
              <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#0E4DA4] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                {totalUnreadMessages > 99 ? '99+' : totalUnreadMessages}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-label="Workspaces"
            aria-selected={activeTab === 'workspaces'}
            onClick={() => onChangeTab('workspaces')}
            className={`min-h-[38px] px-1 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'workspaces'
                ? 'bg-white text-[#0E4DA4] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-3.5 h-3.5 shrink-0" />
            <span>Teams</span>
            {activeTeamCalls.length > 0 ? (
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" title={`${activeTeamCalls.length} live team call`} />
            ) : (
              incomingTeamInvites.length > 0 && (
                <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#0E4DA4] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                  {incomingTeamInvites.length}
                </span>
              )
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-label="Work Hub"
            aria-selected={activeTab === 'workhub'}
            onClick={() => onChangeTab('workhub')}
            className={`min-h-[38px] px-1 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'workhub'
                ? 'bg-white text-[#0E4DA4] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            <span>Work</span>
            {openWorkItemsCount > 0 && (
              <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#0E4DA4] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                {openWorkItemsCount > 99 ? '99+' : openWorkItemsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-label="Contacts"
            aria-selected={activeTab === 'contacts'}
            onClick={() => onChangeTab('contacts')}
            className={`min-h-[38px] px-1 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'contacts'
                ? 'bg-white text-[#0E4DA4] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span>People</span>
            {incomingPendingRequests.length > 0 && (
              <span className="min-w-[16px] h-[16px] px-1 rounded-full bg-[#0E4DA4] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                {incomingPendingRequests.length}
              </span>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-label="Profile"
            aria-selected={activeTab === 'profile'}
            onClick={() => onChangeTab('profile')}
            className={`min-h-[38px] px-1 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'profile'
                ? 'bg-white text-[#0E4DA4] shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <User className="w-3.5 h-3.5 shrink-0" />
            <span>Me</span>
          </button>
        </div>
      </div>

      {/* Tab Body */}
      <div key={activeTab} className="flex-1 overflow-y-auto chatme-screen-3d">
        {activeTab === 'workspaces' && (
          <WorkspacesPanel
            workspace={workspace}
            workspaces={workspaces}
            channels={channels}
            members={members}
            invites={invites}
            contacts={contacts}
            directoryUsers={directoryUsers}
            currentUid={user.uid}
            activeChannelId={activeChannelId}
            focusMode={focusMode}
            onSelectWorkspace={onSelectWorkspace}
            onSelectChannel={onSelectChannel}
            onCreateWorkspace={onCreateWorkspace}
            onCreateChannel={onCreateChannel}
            onCreateDepartment={onCreateDepartment}
            onCreateTeam={onCreateTeam}
            onToggleTeamMember={onToggleTeamMember}
            onAddMember={onAddMember}
            onRemoveMember={onRemoveMember}
            onChangeMemberRole={onChangeMemberRole}
            onOpenTeamHub={onOpenTeamHub}
            onStartTeamCall={onStartTeamCall}
            activeTeamCalls={activeTeamCalls}
            onJoinTeamCall={onJoinTeamCall}
            onSendInvite={onSendInvite}
            incomingTeamInvites={incomingTeamInvites}
            onRespondTeamInvite={onRespondTeamInvite}
            onRevokeTeamInvite={onRevokeTeamInvite}
            onOpenFocusMode={onOpenFocusMode}
            onOpenSecurityModal={onOpenSecurityModal}
            onOpenAdminConsole={onOpenAdminConsole}
            onOpenIntegrations={onOpenIntegrations}
            onLockNow={onLockNow}
            hasPinConfigured={hasPinConfigured}
          />
        )}

        {activeTab === 'workhub' && (
          <div className="p-4 space-y-3">
            <div className="rounded-2xl border border-[#0E4DA4]/20 bg-[#F5F8FC] p-4 space-y-2">
              <p className="text-sm font-bold text-slate-900">Work Hub Active</p>
              <p className="text-xs text-slate-600">
                Manage Tasks, Approvals, Shared Documents, Meetings, Reminders, and Group Call Logs in the workspace pane.
              </p>
              <div className="pt-1 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenFocusMode}
                  className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-[#EBF2FC] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Moon className="w-3.5 h-3.5 text-[#0E4DA4]" />
                  Focus Mode
                </button>
                <button
                  type="button"
                  onClick={onOpenSecurityModal}
                  className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800 hover:bg-[#EBF2FC] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0E4DA4]" />
                  Security &amp; NDPA
                </button>
              </div>
            </div>
          </div>
        )}
        {activeTab === 'chats' && (() => {
          const matchingTeams = workspaces.flatMap((ws) =>
            ws.teams
              .filter(
                (t) =>
                  !q ||
                  t.name.toLowerCase().includes(q) ||
                  ws.name.toLowerCase().includes(q),
              )
              .map((team) => ({ ws, team })),
          );
          const matchingChannels = channels.filter((ch) => {
            if (!q) return true;
            const wsName = workspaces.find((w) => w.id === ch.workspaceId)?.name || workspace?.name || '';
            const teamNames = (workspaces.find((w) => w.id === ch.workspaceId)?.teams || [])
              .map((t) => t.name)
              .join(' ');
            return (
              ch.name.toLowerCase().includes(q) ||
              ch.topic.toLowerCase().includes(q) ||
              wsName.toLowerCase().includes(q) ||
              teamNames.toLowerCase().includes(q)
            );
          });
          const matchingOtherWorkspaces = workspaces.filter((ws) => {
            if (workspace && ws.id === workspace.id && matchingChannels.length > 0) return false;
            if (ws.teams.length > 0) return false;
            if (!q) return true;
            return ws.name.toLowerCase().includes(q);
          });
          const hasTeamsSection =
            workspaces.length > 0 &&
            (matchingTeams.length > 0 ||
              matchingChannels.length > 0 ||
              matchingOtherWorkspaces.length > 0 ||
              !q);

          return (
          <div>
            {incomingTeamInvites.length > 0 && (
              <div className="p-3 border-b border-[#0E4DA4]/15 bg-[#F5F8FC] space-y-2">
                <p className="text-[11px] font-bold text-[#0E4DA4]">
                  Team Invite Requests ({incomingTeamInvites.length})
                </p>
                {incomingTeamInvites.map((inv) => (
                  <div
                    key={inv.token}
                    className="rounded-xl border border-[#0E4DA4]/20 bg-white p-2.5 space-y-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {inv.workspaceName || 'Team Workspace'}
                      </p>
                      <p className="text-[11px] text-slate-600 truncate">
                        {inv.fromName ? `${inv.fromName} invited you as ` : 'Invited as '}
                        <span className="capitalize font-semibold">{inv.role}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyTeamInviteToken === inv.token}
                        onClick={async () => {
                          if (!onRespondTeamInvite) return;
                          setBusyTeamInviteToken(inv.token);
                          try {
                            await onRespondTeamInvite(inv, true);
                          } finally {
                            setBusyTeamInviteToken(null);
                          }
                        }}
                        className="flex-1 h-8 rounded-lg bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 cursor-pointer"
                      >
                        {busyTeamInviteToken === inv.token ? 'Joining...' : 'Accept'}
                      </button>
                      <button
                        type="button"
                        disabled={busyTeamInviteToken === inv.token}
                        onClick={async () => {
                          if (!onRespondTeamInvite) return;
                          setBusyTeamInviteToken(inv.token);
                          try {
                            await onRespondTeamInvite(inv, false);
                          } finally {
                            setBusyTeamInviteToken(null);
                          }
                        }}
                        className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {hasTeamsSection && (
              <section aria-label="Teams and channels" className="border-b border-slate-200/80">
                <div className="px-4 py-2 flex items-center justify-between bg-[#F8FAFC]">
                  <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#0E4DA4]" />
                    Teams &amp; Channels
                  </span>
                  <button
                    type="button"
                    onClick={() => onChangeTab('workspaces')}
                    className="text-[11px] font-semibold text-[#0E4DA4] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Manage
                  </button>
                </div>
                <div className="divide-y divide-slate-100">
                  {matchingTeams.map(({ ws, team }) => {
                    const isActiveWs = workspace?.id === ws.id;
                    const linkedCh = isActiveWs
                      ? channels.find((c) => c.teamId === team.id) || channels[0] || null
                      : null;
                    const liveCall = activeTeamCalls.find((c) => c.teamId === team.id);
                    return (
                      <button
                        key={`${ws.id}__${team.id}`}
                        type="button"
                        onClick={() => {
                          if (!isActiveWs) onSelectWorkspace(ws.id);
                          if (linkedCh) {
                            onSelectChannel(linkedCh.id);
                          } else {
                            onChangeTab('workspaces');
                          }
                        }}
                        className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer min-h-[54px]"
                      >
                        <span
                          className={`w-9 h-9 rounded-xl inline-flex items-center justify-center shrink-0 ${
                            liveCall
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-[#0E4DA4]/10 text-[#0E4DA4]'
                          }`}
                        >
                          <Users className="w-4 h-4" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-semibold text-slate-900 truncate flex items-center gap-1.5">
                              <span className="truncate">{team.name}</span>
                              {liveCall && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold shrink-0">
                                  <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                  LIVE
                                </span>
                              )}
                            </span>
                            <span className="text-[10px] font-medium text-[#0E4DA4] truncate max-w-[110px]">
                              {ws.name}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {liveCall
                              ? `${liveCall.initiatorName} started ${liveCall.title}`
                              : `Team · ${team.memberUids.length} member${team.memberUids.length === 1 ? '' : 's'}`}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                  {matchingChannels.map((ch) => {
                    const isSelected = ch.id === activeChannelId;
                    const wsName = workspace?.name || 'Workspace';
                    const teamLabels = workspace?.teams
                      .filter((t) => !ch.teamId || t.id === ch.teamId)
                      .map((t) => t.name)
                      .slice(0, 2);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => onSelectChannel(ch.id)}
                        className={`w-full px-4 py-2.5 flex items-center gap-3 text-left transition-colors cursor-pointer min-h-[54px] ${
                          isSelected ? 'bg-[#EBF2FC]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <span className="w-9 h-9 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] inline-flex items-center justify-center shrink-0">
                          {ch.kind === 'announcement' ? (
                            <Megaphone className="w-4 h-4" />
                          ) : ch.kind === 'private' ? (
                            <Lock className="w-4 h-4" />
                          ) : (
                            <Hash className="w-4 h-4" />
                          )}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-sm font-semibold text-slate-900 truncate">
                              #{ch.name}
                            </span>
                            <span className="text-[10px] font-medium text-[#0E4DA4] truncate max-w-[110px]">
                              {wsName}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {teamLabels && teamLabels.length > 0
                              ? `Teams: ${teamLabels.join(', ')}`
                              : ch.topic || 'Team channel'}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                  {matchingOtherWorkspaces.map((ws) => (
                    <button
                      key={ws.id}
                      type="button"
                      onClick={() => {
                        onSelectWorkspace(ws.id);
                        onChangeTab('workspaces');
                      }}
                      className="w-full px-4 py-2.5 flex items-center gap-3 text-left hover:bg-slate-50 transition-colors cursor-pointer min-h-[54px]"
                    >
                      <span className="w-9 h-9 rounded-xl bg-slate-100 text-[#0E4DA4] inline-flex items-center justify-center shrink-0">
                        <Building2 className="w-4 h-4" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <span className="font-display text-sm font-semibold text-slate-900 truncate block">
                          {ws.name}
                        </span>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {ws.departments.length} dept · Open workspace
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {(filteredConversations.length > 0 || hasTeamsSection) && (
              <div className="px-4 py-2 bg-[#F8FAFC] flex items-center justify-between border-b border-slate-100">
                <span className="text-[11px] font-bold text-slate-600">Direct Messages</span>
              </div>
            )}

            <div className="divide-y divide-slate-100">
              {filteredConversations.length === 0 &&
              matchingMessages.length === 0 &&
              matchingChannels.length === 0 &&
              matchingOtherWorkspaces.length === 0 ? (
                <div className="px-6 py-12 text-center">
                  <p className="text-sm font-semibold text-slate-700 mb-1">
                    {q ? 'No matching chats or teams' : 'No conversations yet'}
                  </p>
                  <p className="text-xs text-slate-500 mb-4">
                    {q
                      ? 'Try another keyword or clear your search.'
                      : 'Open People to start a chat or Teams to create your first workspace.'}
                  </p>
                  {!q && (
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => onChangeTab('contacts')}
                        className="px-3.5 py-2 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] transition-colors cursor-pointer"
                      >
                        Discover Users
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeTab('workspaces')}
                        className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-[#0E4DA4] text-xs font-semibold hover:bg-[#F5F8FC] transition-colors cursor-pointer"
                      >
                        Create Team
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const peer = contactByUid.get(conv.peerUid);
                  const isActive = conv.id === activeConversationId;
                  return (
                    <button
                      key={conv.id}
                      type="button"
                      onClick={() => onSelectConversation(conv.id)}
                      className={`w-full px-4 py-3.5 flex items-center gap-3 text-left transition-colors cursor-pointer min-h-[68px] ${
                        isActive ? 'bg-[#EBF2FC]' : 'hover:bg-slate-50'
                      }`}
                    >
                      <Avatar
                        name={conv.peerName}
                        photoUrl={conv.peerPhotoUrl}
                        online={peer?.online}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`font-display text-sm truncate ${
                              conv.unreadCount > 0
                                ? 'font-bold text-slate-950'
                                : 'font-semibold text-slate-900'
                            }`}
                          >
                            {conv.peerName}
                          </span>
                          <span
                            className={`text-[11px] tabular-nums shrink-0 ${
                              conv.unreadCount > 0
                                ? 'font-bold text-[#0E4DA4]'
                                : 'text-slate-500'
                            }`}
                          >
                            {formatTimeShort(conv.lastMessageAt)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className={`text-xs truncate ${
                              conv.unreadCount > 0
                                ? 'font-semibold text-slate-800'
                                : 'text-slate-600'
                            }`}
                          >
                            {conv.lastMessageText || 'Start a conversation'}
                          </p>
                          {conv.unreadCount > 0 && (
                            <span
                              aria-label={`${conv.unreadCount} unread messages`}
                              className="min-w-[22px] h-[22px] px-1.5 rounded-full bg-[#0E4DA4] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 tabular-nums shrink-0 shadow-2xs"
                            >
                              <Bell className="w-2.5 h-2.5 fill-current" />
                              {conv.unreadCount > 99 ? '99+' : conv.unreadCount}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {matchingMessages.length > 0 && (
              <div className="border-t border-slate-200 mt-2">
                <p className="px-4 py-2 text-xs font-semibold text-slate-500 bg-[#F8FAFC]">
                  Messages ({matchingMessages.length})
                </p>
                <div className="divide-y divide-slate-100">
                  {matchingMessages.slice(0, 20).map(({ conv, msg }) => (
                    <button
                      key={msg.id}
                      type="button"
                      onClick={() => onSelectConversation(conv.id, msg.id)}
                      className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#0E4DA4] truncate">
                          {conv.peerName}
                        </span>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {formatTimeShort(msg.createdAt)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-700 truncate mt-0.5">
                        {formatMessagePreview(msg)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          );
        })()}

        {activeTab === 'contacts' && (
          <div className="p-4 space-y-5">
            {requestFeedback && (
              <div
                role="status"
                className={`rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 border ${
                  requestFeedback.ok
                    ? 'bg-[#EBF2FC] border-[#0E4DA4]/20 text-[#0E4DA4] font-medium'
                    : 'bg-red-50 border-red-200 text-red-700 font-medium'
                }`}
              >
                <span>{requestFeedback.text}</span>
                <button
                  type="button"
                  aria-label="Dismiss request status"
                  onClick={() => setRequestFeedback(null)}
                  className="p-1 rounded-lg hover:bg-black/5 shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Incoming Requests */}
            {incomingPendingRequests.length > 0 && (
              <section aria-label="Contact requests" className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-800">
                    Contact Requests ({incomingPendingRequests.length})
                  </h3>
                </div>
                <div className="space-y-2">
                  {incomingPendingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-2xl border border-[#0E4DA4]/20 bg-[#F5F8FC] p-3 flex items-center gap-3"
                    >
                      <Avatar name={req.fromName} photoUrl={req.fromPhotoUrl} size="sm" />
                      <div className="flex-1 min-w-0">
                        <p className="font-display text-sm font-semibold text-slate-900 truncate">
                          {req.fromName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {req.fromAbout || 'Wants to connect on ChatMe'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={busyUid === req.fromUid}
                          aria-label={`Add ${req.fromName}`}
                          onClick={async () => {
                            setBusyUid(req.fromUid);
                            setRequestFeedback(null);
                            try {
                              const res = await onRespondContactRequest(req, true);
                              setRequestFeedback({ ok: res.ok, text: res.message });
                            } finally {
                              setBusyUid(null);
                            }
                          }}
                          className="min-h-[36px] px-3 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Add
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === req.fromUid}
                          aria-label={`Decline ${req.fromName}`}
                          onClick={async () => {
                            setBusyUid(req.fromUid);
                            setRequestFeedback(null);
                            try {
                              const res = await onRespondContactRequest(req, false);
                              setRequestFeedback({ ok: res.ok, text: res.message });
                            } finally {
                              setBusyUid(null);
                            }
                          }}
                          className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <X className="w-3.5 h-3.5" />
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Saved Contacts */}
            <section aria-label="Saved contacts" className="space-y-2">
              <h3 className="text-xs font-bold text-slate-800">
                My Contacts ({filteredContacts.length})
              </h3>
              {filteredContacts.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  No contacts yet. Add someone from Registered Users below.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredContacts.map((contact) => (
                    <button
                      key={contact.contactUid}
                      type="button"
                      onClick={() => onStartChatWithContact(contact)}
                      className="w-full py-3 px-2 flex items-center gap-3 text-left hover:bg-slate-50 rounded-xl transition-colors cursor-pointer min-h-[60px]"
                    >
                      <Avatar
                        name={contact.displayName}
                        photoUrl={contact.photoUrl}
                        online={contact.online}
                      />
                      <div className="flex-1 min-w-0">
                        <p className="font-display text-sm font-semibold text-slate-900 truncate">
                          {contact.displayName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {contact.about || contact.email || 'ChatMe Contact'}
                        </p>
                      </div>
                      <span className="text-[11px] font-medium text-[#0E4DA4] shrink-0">
                        {formatPresenceText(contact.online, contact.lastSeenAt)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Registered Users Directory */}
            <section aria-label="Registered users" className="space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-800">
                  Registered Users ({filteredDirectory.length})
                </h3>
                <span className="text-[11px] text-slate-500">Send request to connect</span>
              </div>

              {filteredDirectory.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  No other registered users match your filter yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {filteredDirectory.map((dirUser) => {
                    const rel = getContactRelationship(
                      dirUser.uid,
                      user.uid,
                      contacts,
                      contactRequests,
                    );
                    const existingReq = findRequestWithUser(dirUser.uid);
                    const contactObj = contactByUid.get(dirUser.uid);

                    return (
                      <div
                        key={dirUser.uid}
                        className="py-3 px-1 flex items-center gap-3 min-h-[60px]"
                      >
                        <Avatar name={dirUser.displayName} photoUrl={dirUser.photoUrl} size="sm" />
                        <div className="flex-1 min-w-0">
                          <p className="font-display text-sm font-semibold text-slate-900 truncate">
                            {dirUser.displayName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            {dirUser.about || 'Registered on ChatMe'}
                          </p>
                        </div>

                        {rel === 'contact' && (
                          <button
                            type="button"
                            onClick={() =>
                              onStartChatWithContact(
                                contactObj || {
                                  contactUid: dirUser.uid,
                                  displayName: dirUser.displayName,
                                  email: '',
                                  about: dirUser.about,
                                  photoUrl: dirUser.photoUrl,
                                  online: false,
                                  lastSeenAt: null,
                                },
                              )
                            }
                            aria-label={`Message ${dirUser.displayName}`}
                            className="min-h-[36px] px-3 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Chat
                          </button>
                        )}

                        {rel === 'incoming_pending' && existingReq && (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={busyUid === dirUser.uid}
                              aria-label={`Add ${dirUser.displayName}`}
                              onClick={async () => {
                                setBusyUid(dirUser.uid);
                                setRequestFeedback(null);
                                try {
                                  const res = await onRespondContactRequest(existingReq, true);
                                  setRequestFeedback({ ok: res.ok, text: res.message });
                                } finally {
                                  setBusyUid(null);
                                }
                              }}
                              className="min-h-[36px] px-2.5 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer disabled:opacity-50"
                            >
                              Add
                            </button>
                            <button
                              type="button"
                              disabled={busyUid === dirUser.uid}
                              aria-label={`Decline ${dirUser.displayName}`}
                              onClick={async () => {
                                setBusyUid(dirUser.uid);
                                setRequestFeedback(null);
                                try {
                                  const res = await onRespondContactRequest(existingReq, false);
                                  setRequestFeedback({ ok: res.ok, text: res.message });
                                } finally {
                                  setBusyUid(null);
                                }
                              }}
                              className="min-h-[36px] px-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-100 cursor-pointer disabled:opacity-50"
                            >
                              Decline
                            </button>
                          </div>
                        )}

                        {rel === 'outgoing_pending' && existingReq && (
                          <button
                            type="button"
                            disabled={busyUid === dirUser.uid}
                            aria-label={`Cancel request to ${dirUser.displayName}`}
                            onClick={async () => {
                              setBusyUid(dirUser.uid);
                              setRequestFeedback(null);
                              try {
                                const res = await onCancelContactRequest(existingReq);
                                setRequestFeedback({ ok: res.ok, text: res.message });
                              } finally {
                                setBusyUid(null);
                              }
                            }}
                            className="min-h-[36px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold hover:bg-slate-100 inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            <Clock className="w-3.5 h-3.5" />
                            Requested
                          </button>
                        )}

                        {(rel === 'none' || rel === 'declined') && (
                          <button
                            type="button"
                            disabled={busyUid === dirUser.uid}
                            aria-label={`Send request to ${dirUser.displayName}`}
                            onClick={async () => {
                              setBusyUid(dirUser.uid);
                              setRequestFeedback(null);
                              try {
                                const res = await onSendContactRequest(dirUser);
                                setRequestFeedback({ ok: res.ok, text: res.message });
                              } finally {
                                setBusyUid(null);
                              }
                            }}
                            className="min-h-[36px] px-3 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            {busyUid === dirUser.uid
                              ? 'Sending...'
                              : rel === 'declined'
                                ? 'Send Again'
                                : 'Request'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Sync by Gmail */}
            <form
              onSubmit={handleSyncSubmit}
              className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2.5"
            >
              <label
                htmlFor="sync-gmail-input"
                className="block text-xs font-semibold text-slate-800"
              >
                Or add directly by Gmail address
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="sync-gmail-input"
                  type="email"
                  value={syncEmail}
                  onChange={(e) => setSyncEmail(e.target.value)}
                  placeholder={isDemoMode ? 'Try ada.nwosu@gmail.com' : 'friend@gmail.com'}
                  className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-white border border-slate-200 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0E4DA4]"
                />
                <button
                  type="submit"
                  disabled={isSyncing}
                  className="h-10 px-3.5 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {isSyncing ? 'Syncing' : 'Add'}
                </button>
              </div>
              {syncFeedback && (
                <p
                  className={`text-xs ${
                    syncFeedback.ok ? 'text-[#0E4DA4] font-medium' : 'text-red-700'
                  }`}
                >
                  {syncFeedback.text}
                </p>
              )}
            </form>
          </div>
        )}

        {activeTab === 'profile' && (
          <form onSubmit={handleProfileSubmit} className="p-5 pb-8 safe-pb space-y-5">
            <div className="flex items-center gap-3.5 pb-4 border-b border-slate-100">
              <Avatar name={displayName || user.displayName} photoUrl={user.photoUrl} size="lg" online />
              <div className="min-w-0">
                <p className="font-display font-bold text-slate-900 truncate">
                  {displayName || user.displayName}
                </p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
                <p className="text-[11px] text-[#0E4DA4] mt-0.5">
                  {isDemoMode ? 'Preview Workspace' : 'Verified Google Account'}
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="profile-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Display Name
              </label>
              <input
                id="profile-name"
                type="text"
                maxLength={80}
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
              />
            </div>

            <div>
              <label htmlFor="profile-about" className="block text-xs font-semibold text-slate-700 mb-1.5">
                About
              </label>
              <input
                id="profile-about"
                type="text"
                maxLength={160}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-base sm:text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
              />
            </div>

            <div>
              <label htmlFor="privacy-lastseen" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Last Seen & Online Visibility
              </label>
              <select
                id="privacy-lastseen"
                value={privacyLastSeen}
                onChange={(e) =>
                  setPrivacyLastSeen(e.target.value as 'everyone' | 'contacts' | 'nobody')
                }
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-base sm:text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
              >
                <option value="everyone">Everyone</option>
                <option value="contacts">My Contacts</option>
                <option value="nobody">Nobody</option>
              </select>
            </div>

            <div className="flex items-center justify-between gap-3 py-1">
              <div>
                <p className="text-sm font-medium text-slate-800">Discoverable in Registered Users</p>
                <p className="text-xs text-slate-500">Allow others to find you and send requests</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={discoverable}
                aria-label="Toggle directory discoverability"
                onClick={() => setDiscoverable((v) => !v)}
                className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                  discoverable ? 'bg-[#0E4DA4]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`block w-6 h-6 rounded-full bg-white transition-transform ${
                    discoverable ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 py-1">
              <div>
                <p className="text-sm font-medium text-slate-800">Read Receipts</p>
                <p className="text-xs text-slate-500">Show BiroBlue double ticks when read</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={privacyReadReceipts}
                aria-label="Toggle read receipts"
                onClick={() => setPrivacyReadReceipts((v) => !v)}
                className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                  privacyReadReceipts ? 'bg-[#0E4DA4]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`block w-6 h-6 rounded-full bg-white transition-transform ${
                    privacyReadReceipts ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 py-2 border-t border-slate-100 pt-4">
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 text-[#0E4DA4]" />
                <div>
                  <p className="text-sm font-medium text-slate-800">Push Notifications</p>
                  <p className="text-xs text-slate-500">
                    {pushEnabled ? 'Enabled for new messages' : 'Tap to allow browser/FCM alerts'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onTogglePush}
                className="px-3 py-1.5 rounded-lg bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] cursor-pointer"
              >
                {pushEnabled ? 'Active' : 'Enable'}
              </button>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-2">
              <p className="text-xs font-bold text-slate-800">Focus, Security &amp; Integrations</p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenFocusMode}
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-[#F5F8FC] text-xs font-semibold text-slate-800 hover:bg-[#EBF2FC] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Moon className="w-3.5 h-3.5 text-[#0E4DA4]" />
                  Focus Mode
                </button>
                <button
                  type="button"
                  onClick={onOpenSecurityModal}
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-[#F5F8FC] text-xs font-semibold text-slate-800 hover:bg-[#EBF2FC] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0E4DA4]" />
                  Security &amp; NDPA
                </button>
                <button
                  type="button"
                  onClick={onOpenIntegrations}
                  className="h-10 px-3 rounded-xl border border-slate-200 bg-[#F5F8FC] text-xs font-semibold text-slate-800 hover:bg-[#EBF2FC] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Webhook className="w-3.5 h-3.5 text-[#0E4DA4]" />
                  Integrations
                </button>
                {onOpenBilling && (
                  <button
                    type="button"
                    onClick={onOpenBilling}
                    className="h-10 px-3 rounded-xl border border-[#0E4DA4]/30 bg-[#EBF2FC] text-xs font-semibold text-[#0E4DA4] hover:bg-[#DCE8FA] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{planLabel ? `Plan: ${planLabel}` : 'Plans & Billing'}</span>
                  </button>
                )}
                {hasPinConfigured && (
                  <button
                    type="button"
                    onClick={onLockNow}
                    className="h-10 px-3 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Lock App
                  </button>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={isSavingProfile}
              className="w-full h-11 rounded-xl bg-[#0E4DA4] text-white text-sm font-semibold hover:bg-[#093575] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isSavingProfile ? 'Saving...' : profileSaved ? 'Profile Saved' : 'Save Profile'}
            </button>
          </form>
        )}
      </div>

      {/* Sleek Frosted Mobile Bottom Navigation Dock */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden shrink-0 border-t border-slate-200/80 chatme-nav-glass pb-[max(0.45rem,env(safe-area-inset-bottom))] grid grid-cols-5"
      >
        <button
          type="button"
          onClick={() => onChangeTab('chats')}
          aria-label="Chats"
          aria-current={activeTab === 'chats' ? 'page' : undefined}
          className={`relative min-h-[60px] pt-2.5 pb-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-tight transition-colors cursor-pointer chatme-press-3d ${
            activeTab === 'chats' ? 'text-[#0E4DA4]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {activeTab === 'chats' && (
            <span aria-hidden="true" className="absolute top-0 w-7 h-[2.5px] rounded-full bg-[#0E4DA4]" />
          )}
          <span
            className={`relative inline-flex items-center justify-center chatme-tab-icon ${
              activeTab === 'chats' ? 'chatme-tab-icon-active' : ''
            }`}
          >
            <MessageSquare className="w-[21px] h-[21px]" strokeWidth={activeTab === 'chats' ? 2.15 : 1.7} />
            {totalUnreadMessages > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#0E4DA4] text-white text-[9px] font-bold inline-flex items-center justify-center tabular-nums shadow-xs">
                {totalUnreadMessages > 99 ? '99+' : totalUnreadMessages}
              </span>
            )}
          </span>
          <span>Chats</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('workspaces')}
          aria-label="Workspaces"
          aria-current={activeTab === 'workspaces' ? 'page' : undefined}
          className={`relative min-h-[60px] pt-2.5 pb-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-tight transition-colors cursor-pointer chatme-press-3d ${
            activeTab === 'workspaces' ? 'text-[#0E4DA4]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {activeTab === 'workspaces' && (
            <span aria-hidden="true" className="absolute top-0 w-7 h-[2.5px] rounded-full bg-[#0E4DA4]" />
          )}
          <span
            className={`relative inline-flex items-center justify-center chatme-tab-icon ${
              activeTab === 'workspaces' ? 'chatme-tab-icon-active' : ''
            }`}
          >
            <Building2 className="w-[21px] h-[21px]" strokeWidth={activeTab === 'workspaces' ? 2.15 : 1.7} />
            {incomingTeamInvites.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#0E4DA4] text-white text-[9px] font-bold inline-flex items-center justify-center tabular-nums shadow-xs">
                {incomingTeamInvites.length}
              </span>
            )}
          </span>
          <span>Teams</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('workhub')}
          aria-label="Work Hub"
          aria-current={activeTab === 'workhub' ? 'page' : undefined}
          className={`relative min-h-[60px] pt-2.5 pb-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-tight transition-colors cursor-pointer chatme-press-3d ${
            activeTab === 'workhub' ? 'text-[#0E4DA4]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {activeTab === 'workhub' && (
            <span aria-hidden="true" className="absolute top-0 w-7 h-[2.5px] rounded-full bg-[#0E4DA4]" />
          )}
          <span
            className={`relative inline-flex items-center justify-center chatme-tab-icon ${
              activeTab === 'workhub' ? 'chatme-tab-icon-active' : ''
            }`}
          >
            <Briefcase className="w-[21px] h-[21px]" strokeWidth={activeTab === 'workhub' ? 2.15 : 1.7} />
            {openWorkItemsCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#0E4DA4] text-white text-[9px] font-bold inline-flex items-center justify-center tabular-nums shadow-xs">
                {openWorkItemsCount > 99 ? '99+' : openWorkItemsCount}
              </span>
            )}
          </span>
          <span>Work</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('contacts')}
          aria-label="Contacts"
          aria-current={activeTab === 'contacts' ? 'page' : undefined}
          className={`relative min-h-[60px] pt-2.5 pb-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-tight transition-colors cursor-pointer chatme-press-3d ${
            activeTab === 'contacts' ? 'text-[#0E4DA4]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {activeTab === 'contacts' && (
            <span aria-hidden="true" className="absolute top-0 w-7 h-[2.5px] rounded-full bg-[#0E4DA4]" />
          )}
          <span
            className={`relative inline-flex items-center justify-center chatme-tab-icon ${
              activeTab === 'contacts' ? 'chatme-tab-icon-active' : ''
            }`}
          >
            <Users className="w-[21px] h-[21px]" strokeWidth={activeTab === 'contacts' ? 2.15 : 1.7} />
            {incomingPendingRequests.length > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#0E4DA4] text-white text-[9px] font-bold inline-flex items-center justify-center tabular-nums shadow-xs">
                {incomingPendingRequests.length}
              </span>
            )}
          </span>
          <span>People</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeTab('profile')}
          aria-label="Profile"
          aria-current={activeTab === 'profile' ? 'page' : undefined}
          className={`relative min-h-[60px] pt-2.5 pb-1 flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold tracking-tight transition-colors cursor-pointer chatme-press-3d ${
            activeTab === 'profile' ? 'text-[#0E4DA4]' : 'text-slate-500 hover:text-slate-800'
          }`}
        >
          {activeTab === 'profile' && (
            <span aria-hidden="true" className="absolute top-0 w-7 h-[2.5px] rounded-full bg-[#0E4DA4]" />
          )}
          <span
            className={`relative inline-flex items-center justify-center chatme-tab-icon ${
              activeTab === 'profile' ? 'chatme-tab-icon-active' : ''
            }`}
          >
            <User className="w-[21px] h-[21px]" strokeWidth={activeTab === 'profile' ? 2.15 : 1.7} />
          </span>
          <span>Me</span>
        </button>
      </nav>
    </aside>
  );
}
