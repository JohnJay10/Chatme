import { useState, type FormEvent } from 'react';
import {
  Building2,
  FolderPlus,
  Hash,
  Link2,
  Lock,
  Megaphone,
  Monitor,
  Moon,
  Phone,
  Plus,
  Shield,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  Video,
  Webhook,
} from 'lucide-react';
import type { ContactItem, DirectoryUser } from '../lib/chatLogic';
import {
  canMemberManageAdmins,
  canMemberManageWorkspace,
  isMemberAccessActive,
  type ChannelKind,
  type FocusModeSettings,
  type LiveTeamCallDoc,
  type Workspace,
  type WorkspaceChannel,
  type WorkspaceInvite,
  type WorkspaceMember,
  type WorkspaceRole,
  type WorkspaceTeam,
} from '../lib/enterpriseLogic';

interface WorkspacesPanelProps {
  workspace: Workspace | null;
  workspaces: Workspace[];
  channels: WorkspaceChannel[];
  members: WorkspaceMember[];
  invites: WorkspaceInvite[];
  contacts: ContactItem[];
  directoryUsers: DirectoryUser[];
  currentUid: string;
  activeChannelId: string | null;
  focusMode: FocusModeSettings;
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
  onLockNow: () => void;
  hasPinConfigured: boolean;
}

export function WorkspacesPanel({
  workspace,
  workspaces,
  channels,
  members,
  invites,
  contacts,
  directoryUsers,
  currentUid,
  activeChannelId,
  focusMode,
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
  onLockNow,
  hasPinConfigured,
}: WorkspacesPanelProps) {
  const [showNewWs, setShowNewWs] = useState(false);
  const [wsName, setWsName] = useState('');
  const [wsDesc, setWsDesc] = useState('');
  const [wsDept, setWsDept] = useState('');
  const [wsTeam, setWsTeam] = useState('');

  const [showNewChannel, setShowNewChannel] = useState(false);
  const [chName, setChName] = useState('');
  const [chTopic, setChTopic] = useState('');
  const [chKind, setChKind] = useState<ChannelKind>('standard');
  const [chDeptId, setChDeptId] = useState('');

  const [showPeopleDrawer, setShowPeopleDrawer] = useState(false);
  const [peopleTab, setPeopleTab] = useState<'create' | 'contacts' | 'invite'>('contacts');
  const [personName, setPersonName] = useState('');
  const [personEmail, setPersonEmail] = useState('');
  const [personPhone, setPersonPhone] = useState('');
  const [personRole, setPersonRole] = useState<WorkspaceRole>('member');
  const [personDeptId, setPersonDeptId] = useState('');
  const [personTeamId, setPersonTeamId] = useState('');
  const [personGuestDays, setPersonGuestDays] = useState(7);

  const [inviteMethod, setInviteMethod] = useState<'link' | 'email' | 'phone'>('link');
  const [inviteTarget, setInviteTarget] = useState('');
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>('member');
  const [guestDays, setGuestDays] = useState(7);
  const [lastInviteToken, setLastInviteToken] = useState<string | null>(null);
  const [addingPerson, setAddingPerson] = useState(false);
  const [busyInviteId, setBusyInviteId] = useState<string | null>(null);
  const [addFeedback, setAddFeedback] = useState<{
    kind: 'ok' | 'warn';
    text: string;
  } | null>(null);

  const [showNewDept, setShowNewDept] = useState(false);
  const [deptName, setDeptName] = useState('');
  const [deptLeadUid, setDeptLeadUid] = useState('');

  const [showNewTeam, setShowNewTeam] = useState(false);
  const [teamDeptId, setTeamDeptId] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamMemberUids, setTeamMemberUids] = useState<string[]>([]);
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [creatingWs, setCreatingWs] = useState(false);
  const [wsFeedback, setWsFeedback] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null);
  const [creatingStructure, setCreatingStructure] = useState(false);
  const [structureFeedback, setStructureFeedback] = useState<{
    kind: 'ok' | 'warn';
    text: string;
  } | null>(null);

  const currentMember = members.find((m) => m.uid === currentUid);
  const isManager = canMemberManageWorkspace(currentMember);
  const isOwner = canMemberManageAdmins(currentMember, workspace);
  const activeMembersCount = members.filter((m) => isMemberAccessActive(m)).length;

  const memberUidSet = new Set(members.map((m) => m.uid));
  const memberNameByUid = new Map(members.map((m) => [m.uid, m.displayName]));

  const availableContacts = contacts.filter((c) => !memberUidSet.has(c.contactUid));
  const availableDirectory = directoryUsers.filter(
    (d) =>
      d.uid !== currentUid &&
      !memberUidSet.has(d.uid) &&
      !availableContacts.some((c) => c.contactUid === d.uid),
  );

  const handleWsSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!wsName.trim() || creatingWs) return;
    setCreatingWs(true);
    setWsFeedback(null);
    try {
      const res = await onCreateWorkspace(
        wsName.trim(),
        wsDesc.trim(),
        wsDept.trim(),
        wsTeam.trim(),
      );
      if (res && res.ok === false) {
        setWsFeedback({
          kind: 'warn',
          text: res.message || 'Could not create workspace. Please try again.',
        });
        return;
      }
      setWsName('');
      setWsDesc('');
      setWsDept('');
      setWsTeam('');
      setShowNewWs(false);
      if (res && res.message) {
        setWsFeedback({ kind: 'ok', text: res.message });
      }
    } finally {
      setCreatingWs(false);
    }
  };

  const handleChannelSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!chName.trim()) return;
    setStructureFeedback(null);
    const res = await onCreateChannel(chName.trim(), chTopic.trim(), chKind, chDeptId || undefined);
    if (res && res.ok === false) {
      setStructureFeedback({
        kind: 'warn',
        text: res.message || 'Could not create channel.',
      });
      return;
    }
    setChName('');
    setChTopic('');
    setChKind('standard');
    setChDeptId('');
    setShowNewChannel(false);
  };

  const handleAddPersonSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if ((!personEmail.trim() && !personName.trim()) || addingPerson) return;
    setAddingPerson(true);
    setAddFeedback(null);
    try {
      const res = await onAddMember({
        displayName: personName.trim() || personEmail.trim().split('@')[0] || 'Teammate',
        email: personEmail.trim() || undefined,
        phone: personPhone.trim() || undefined,
        role: personRole === 'admin' ? 'member' : personRole,
        departmentId: personDeptId || undefined,
        teamId: personTeamId || undefined,
        guestDays: personGuestDays,
      });
      if (res && res.ok) {
        setPersonName('');
        setPersonEmail('');
        setPersonPhone('');
        setPersonRole('member');
        setPersonDeptId('');
        setPersonTeamId('');
      }
      if (res && res.message) {
        setAddFeedback({ kind: res.ok ? 'ok' : 'warn', text: res.message });
      }
    } finally {
      setAddingPerson(false);
    }
  };

  const handleInviteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (inviteMethod !== 'link' && !inviteTarget.trim()) return;
    setAddFeedback(null);
    const inv = await onSendInvite(
      inviteMethod,
      inviteMethod === 'link' ? 'Shareable workspace link' : inviteTarget.trim(),
      inviteRole,
      guestDays,
    );
    if (inv) {
      setLastInviteToken(inv.token);
      setInviteTarget('');
      if (inv.toUid) {
        setAddFeedback({
          kind: 'ok',
          text: `Invite request sent to ${inv.toName || 'your teammate'}! They'll see Accept / Decline right on their dashboard.`,
        });
      } else if (inviteMethod === 'email') {
        setAddFeedback({
          kind: 'warn',
          text: 'No ChatMe account matched that email yet — copy and share the invite link below so they can join.',
        });
      } else {
        setAddFeedback({
          kind: 'ok',
          text: 'Invite link created. Copy and share it so your teammate can join.',
        });
      }
    } else {
      setAddFeedback({
        kind: 'warn',
        text: 'Could not send invite. Make sure the user is not already a member and that the latest Firestore rules are deployed.',
      });
    }
  };

  const handleCreateDepartmentSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!deptName.trim() || creatingStructure) return;
    setCreatingStructure(true);
    setStructureFeedback(null);
    try {
      const res = await onCreateDepartment(deptName.trim(), deptLeadUid || currentUid);
      if (res && res.ok === false) {
        setStructureFeedback({
          kind: 'warn',
          text: res.message || 'Could not create department.',
        });
        return;
      }
      setDeptName('');
      setDeptLeadUid('');
      setShowNewDept(false);
      if (res && res.message) {
        setStructureFeedback({ kind: 'ok', text: res.message });
      }
    } finally {
      setCreatingStructure(false);
    }
  };

  const handleCreateTeamSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!teamName.trim() || creatingStructure) return;
    setCreatingStructure(true);
    setStructureFeedback(null);
    try {
      const targetDeptId = teamDeptId || workspace?.departments[0]?.id || '';
      const res = await onCreateTeam(
        targetDeptId,
        teamName.trim(),
        teamMemberUids.length > 0 ? teamMemberUids : [currentUid],
      );
      if (res && res.ok === false) {
        setStructureFeedback({
          kind: 'warn',
          text: res.message || 'Could not create team.',
        });
        return;
      }
      setTeamName('');
      setTeamMemberUids([]);
      setShowNewTeam(false);
      if (res && res.message) {
        setStructureFeedback({ kind: 'ok', text: res.message });
      }
    } finally {
      setCreatingStructure(false);
    }
  };

  const toggleNewTeamMember = (uid: string) => {
    setTeamMemberUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const controlsSection = (
    <section aria-label="Workspace controls" className="space-y-2 border-t border-slate-100 pt-3">
      <h3 className="text-xs font-bold text-slate-800">Governance, Focus &amp; Integrations</h3>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={onOpenFocusMode}
          className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FC] text-left flex items-center gap-2 cursor-pointer"
        >
          <Moon className="w-4 h-4 text-[#0E4DA4] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">Focus Mode</p>
            <p className="text-[10px] text-slate-500 truncate">
              {focusMode.enabled ? 'Active' : 'Off'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenSecurityModal}
          className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FC] text-left flex items-center gap-2 cursor-pointer"
        >
          <ShieldAlert className="w-4 h-4 text-[#0E4DA4] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">Security &amp; NDPA</p>
            <p className="text-[10px] text-slate-500 truncate">
              {workspace?.legalHold ? 'Legal Hold On' : 'E2EE · Lock · Audit'}
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={onOpenIntegrations}
          className="min-h-[42px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-[#F5F8FC] text-left flex items-center gap-2 cursor-pointer"
        >
          <Webhook className="w-4 h-4 text-[#0E4DA4] shrink-0" />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 truncate">Integrations</p>
            <p className="text-[10px] text-slate-500 truncate">API · Webhooks · Tools</p>
          </div>
        </button>

        {hasPinConfigured && (
          <button
            type="button"
            onClick={onLockNow}
            className="min-h-[42px] px-3 rounded-xl border border-[#0E4DA4]/25 bg-[#EBF2FC] hover:bg-[#DCE8FA] text-left flex items-center gap-2 cursor-pointer"
          >
            <Lock className="w-4 h-4 text-[#0E4DA4] shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#0E4DA4] truncate">Lock App</p>
              <p className="text-[10px] text-[#0E4DA4]/80 truncate">PIN Protected</p>
            </div>
          </button>
        )}
      </div>
    </section>
  );

  const sentPendingInvites = workspace
    ? invites.filter(
        (inv) =>
          inv.workspaceId === workspace.id &&
          !inv.accepted &&
          (inv.status === 'active' || inv.status === undefined),
      )
    : [];

  const pendingToUids = new Set(
    sentPendingInvites.map((inv) => inv.toUid).filter((x): x is string => Boolean(x)),
  );

  const renderIncomingInvites = () =>
    incomingTeamInvites.length > 0 ? (
      <section aria-label="Incoming team invites" className="space-y-2">
        <h3 className="text-xs font-bold text-[#0E4DA4]">
          Team Invite Requests ({incomingTeamInvites.length})
        </h3>
        {incomingTeamInvites.map((inv) => (
          <div
            key={inv.token}
            className="rounded-2xl border border-[#0E4DA4]/25 bg-[#F5F8FC] p-3 space-y-2"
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
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={busyInviteId === inv.token}
                onClick={async () => {
                  if (!onRespondTeamInvite) return;
                  setBusyInviteId(inv.token);
                  try {
                    await onRespondTeamInvite(inv, true);
                  } finally {
                    setBusyInviteId(null);
                  }
                }}
                className="flex-1 h-8 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 cursor-pointer"
              >
                {busyInviteId === inv.token ? 'Joining...' : 'Accept'}
              </button>
              <button
                type="button"
                disabled={busyInviteId === inv.token}
                onClick={async () => {
                  if (!onRespondTeamInvite) return;
                  setBusyInviteId(inv.token);
                  try {
                    await onRespondTeamInvite(inv, false);
                  } finally {
                    setBusyInviteId(null);
                  }
                }}
                className="h-8 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
              >
                Decline
              </button>
            </div>
          </div>
        ))}
      </section>
    ) : null;

  // Clean Empty State when real user has not created an organization yet
  if (!workspace || workspaces.length === 0) {
    return (
      <div className="p-4 space-y-5">
        {renderIncomingInvites()}
        <section
          aria-label="Create your first organization"
          className="rounded-2xl border border-[#0E4DA4]/20 bg-[#F5F8FC] p-4 space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0E4DA4] text-white flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900">
                Create Your Team Workspace
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Build your own organization with custom departments, teams, channels, and people.
              </p>
            </div>
          </div>

          <form onSubmit={handleWsSubmit} className="space-y-2.5 pt-1">
            <input
              type="text"
              required
              aria-label="Organization name"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="Organization name (e.g., Acme Studio)"
              className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
            />
            <input
              type="text"
              aria-label="Organization description"
              value={wsDesc}
              onChange={(e) => setWsDesc(e.target.value)}
              placeholder="Description (optional)"
              className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                aria-label="First department"
                value={wsDept}
                onChange={(e) => setWsDept(e.target.value)}
                placeholder="First department (optional)"
                className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
              />
              <input
                type="text"
                aria-label="First team"
                value={wsTeam}
                onChange={(e) => setWsTeam(e.target.value)}
                placeholder="First team (optional)"
                className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
              />
            </div>
            {wsFeedback && (
              <p
                role="status"
                className={`text-[11px] rounded-lg px-2.5 py-2 ${
                  wsFeedback.kind === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}
              >
                {wsFeedback.text}
              </p>
            )}
            <button
              type="submit"
              disabled={creatingWs}
              className="w-full h-10 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              {creatingWs ? 'Creating Workspace...' : 'Create Workspace'}
            </button>
          </form>
        </section>

        {controlsSection}
      </div>
    );
  }

  return (
    <div className="p-4 space-y-5">
      {renderIncomingInvites()}
      {/* Workspace Header & Switcher */}
      <section aria-label="Organization workspace" className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-3.5 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Building2 className="w-4 h-4 text-[#0E4DA4] shrink-0" />
              <select
                aria-label="Select workspace"
                value={workspace.id}
                onChange={(e) => onSelectWorkspace(e.target.value)}
                className="font-display text-sm font-bold text-slate-900 bg-transparent focus:outline-none truncate cursor-pointer"
              >
                {workspaces.map((ws) => (
                  <option key={ws.id} value={ws.id}>
                    {ws.name}
                  </option>
                ))}
              </select>
            </div>
            {workspace.description && (
              <p className="text-xs text-slate-500 mt-0.5 truncate">{workspace.description}</p>
            )}
            <p className="text-[11px] text-slate-600 mt-1 tabular-nums">
              {workspace.departments.length} depts · {workspace.teams.length} teams · {activeMembersCount} active
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowNewWs((v) => !v)}
            aria-label="Create new workspace"
            title="Create Workspace"
            className="min-w-[34px] min-h-[34px] rounded-xl bg-white border border-slate-200 text-[#0E4DA4] hover:bg-[#EBF2FC] flex items-center justify-center cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {showNewWs && (
          <form onSubmit={handleWsSubmit} className="pt-2 border-t border-slate-200 space-y-2">
            <input
              type="text"
              required
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              placeholder="Organization name"
              className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
            />
            <input
              type="text"
              value={wsDesc}
              onChange={(e) => setWsDesc(e.target.value)}
              placeholder="Description (optional)"
              className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={wsDept}
                onChange={(e) => setWsDept(e.target.value)}
                placeholder="First department"
                className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
              />
              <input
                type="text"
                value={wsTeam}
                onChange={(e) => setWsTeam(e.target.value)}
                placeholder="First team"
                className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
              />
            </div>
            <button
              type="submit"
              disabled={creatingWs}
              className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 cursor-pointer"
            >
              {creatingWs ? 'Creating...' : 'Create Organization'}
            </button>
          </form>
        )}

        {wsFeedback && (
          <p
            role="status"
            className={`text-[11px] rounded-lg px-2.5 py-2 ${
              wsFeedback.kind === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-amber-50 text-amber-900 border border-amber-200'
            }`}
          >
            {wsFeedback.text}
          </p>
        )}

        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => setShowPeopleDrawer((v) => !v)}
            className="flex-1 min-h-[36px] px-3 rounded-xl bg-white border border-slate-200 text-[#0E4DA4] text-xs font-semibold hover:bg-[#EBF2FC] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add / Invite People
          </button>
          {isManager && (
            <button
              type="button"
              onClick={onOpenAdminConsole}
              className="flex-1 min-h-[36px] px-3 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Shield className="w-3.5 h-3.5" />
              Admin Console
            </button>
          )}
        </div>
      </section>

      {/* Add / Invite People Drawer */}
      {showPeopleDrawer && (
        <section
          aria-label="Add or invite workspace people"
          className="rounded-2xl border border-[#0E4DA4]/25 bg-white p-3.5 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-800">Add People to {workspace.name}</h3>
            <button
              type="button"
              onClick={() => setShowPeopleDrawer(false)}
              className="text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F5F8FC] rounded-xl">
            {(
              [
                { id: 'contacts', label: 'Contacts' },
                { id: 'create', label: 'By Email' },
                { id: 'invite', label: 'Invite Link' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setPeopleTab(t.id);
                  setAddFeedback(null);
                }}
                className={`h-8 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  peopleTab === t.id ? 'bg-white text-[#0E4DA4] shadow-2xs' : 'text-slate-600'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {addFeedback && (
            <p
              role="status"
              className={`text-[11px] rounded-lg px-2.5 py-2 ${
                addFeedback.kind === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-amber-50 text-amber-900 border border-amber-200'
              }`}
            >
              {addFeedback.text}
            </p>
          )}

          {peopleTab === 'create' && (
            <form onSubmit={handleAddPersonSubmit} className="space-y-2">
              <input
                type="email"
                required
                aria-label="Person email"
                value={personEmail}
                onChange={(e) => setPersonEmail(e.target.value)}
                placeholder="Teammate's ChatMe Gmail"
                className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
              />
              <input
                type="text"
                aria-label="Person full name"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="Name (optional)"
                className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="New member role"
                  value={personRole === 'admin' ? 'member' : personRole}
                  onChange={(e) => setPersonRole(e.target.value as WorkspaceRole)}
                  className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                >
                  <option value="member">Member</option>
                  <option value="moderator">Moderator</option>
                  <option value="guest">Guest (Auto-Expires)</option>
                </select>
                {personRole === 'guest' ? (
                  <select
                    aria-label="New guest expiry days"
                    value={personGuestDays}
                    onChange={(e) => setPersonGuestDays(Number(e.target.value))}
                    className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                  >
                    <option value={1}>Expires in 1 day</option>
                    <option value={7}>Expires in 7 days</option>
                    <option value={30}>Expires in 30 days</option>
                  </select>
                ) : (
                  <select
                    aria-label="New member department"
                    value={personDeptId}
                    onChange={(e) => setPersonDeptId(e.target.value)}
                    className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                  >
                    <option value="">No department</option>
                    {workspace.departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {workspace.teams.length > 0 && (
                <select
                  aria-label="New member team"
                  value={personTeamId}
                  onChange={(e) => setPersonTeamId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                >
                  <option value="">Assign to team (optional)</option>
                  {workspace.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              )}
              <p className="text-[11px] text-slate-500">
                Enter their ChatMe Gmail to send an invite request. They join as soon as they tap Accept.
              </p>
              <button
                type="submit"
                disabled={addingPerson}
                className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {addingPerson ? 'Sending invite...' : 'Send Invite Request'}
              </button>
            </form>
          )}

          {peopleTab === 'contacts' && (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {availableContacts.length === 0 && availableDirectory.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  No additional ChatMe contacts available. Add contacts in People or switch to &quot;By Email&quot;.
                </p>
              ) : (
                <>
                  {availableContacts.map((c) => {
                    const isPending = pendingToUids.has(c.contactUid);
                    return (
                      <div
                        key={c.contactUid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">{c.displayName}</p>
                          <p className="text-[11px] text-slate-500 truncate">{c.email || c.about || 'Contact'}</p>
                        </div>
                        <button
                          type="button"
                          disabled={isPending || busyInviteId === c.contactUid}
                          onClick={async () => {
                            setBusyInviteId(c.contactUid);
                            setAddFeedback(null);
                            try {
                              const res = await onAddMember({
                                uid: c.contactUid,
                                displayName: c.displayName,
                                email: c.email,
                                role: 'member',
                              });
                              if (res && res.message) {
                                setAddFeedback({ kind: res.ok ? 'ok' : 'warn', text: res.message });
                              }
                            } finally {
                              setBusyInviteId(null);
                            }
                          }}
                          className={`h-8 px-2.5 rounded-lg text-xs font-semibold shrink-0 ${
                            isPending
                              ? 'bg-slate-100 text-slate-500 cursor-default'
                              : 'bg-[#EBF2FC] text-[#0E4DA4] hover:bg-[#DCE8FA] cursor-pointer'
                          }`}
                        >
                          {isPending
                            ? 'Invited'
                            : busyInviteId === c.contactUid
                              ? 'Sending...'
                              : 'Send Invite'}
                        </button>
                      </div>
                    );
                  })}
                  {availableDirectory.map((d) => {
                    const isPending = pendingToUids.has(d.uid);
                    return (
                      <div
                        key={d.uid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-slate-900 truncate">{d.displayName}</p>
                          <p className="text-[11px] text-slate-500 truncate">{d.about || 'Registered user'}</p>
                        </div>
                        <button
                          type="button"
                          disabled={isPending || busyInviteId === d.uid}
                          onClick={async () => {
                            setBusyInviteId(d.uid);
                            setAddFeedback(null);
                            try {
                              const res = await onAddMember({
                                uid: d.uid,
                                displayName: d.displayName,
                                role: 'member',
                              });
                              if (res && res.message) {
                                setAddFeedback({ kind: res.ok ? 'ok' : 'warn', text: res.message });
                              }
                            } finally {
                              setBusyInviteId(null);
                            }
                          }}
                          className={`h-8 px-2.5 rounded-lg text-xs font-semibold shrink-0 ${
                            isPending
                              ? 'bg-slate-100 text-slate-500 cursor-default'
                              : 'bg-[#EBF2FC] text-[#0E4DA4] hover:bg-[#DCE8FA] cursor-pointer'
                          }`}
                        >
                          {isPending
                            ? 'Invited'
                            : busyInviteId === d.uid
                              ? 'Sending...'
                              : 'Send Invite'}
                        </button>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          )}

          {peopleTab === 'invite' && (
            <form onSubmit={handleInviteSubmit} className="space-y-2.5">
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#F5F8FC] rounded-xl">
                {(['link', 'email', 'phone'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setInviteMethod(m)}
                    className={`h-8 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                      inviteMethod === m ? 'bg-white text-[#0E4DA4] shadow-2xs' : 'text-slate-600'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              {inviteMethod !== 'link' && (
                <input
                  type={inviteMethod === 'email' ? 'email' : 'tel'}
                  required
                  value={inviteTarget}
                  onChange={(e) => setInviteTarget(e.target.value)}
                  placeholder={inviteMethod === 'email' ? 'teammate@company.com' : '+234 800 000 0000'}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
                />
              )}
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Invite role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                  className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                >
                  <option value="member">Member</option>
                  <option value="moderator">Moderator</option>
                  <option value="guest">Guest (Auto-Expires)</option>
                </select>
                {inviteRole === 'guest' && (
                  <select
                    aria-label="Guest expiry days"
                    value={guestDays}
                    onChange={(e) => setGuestDays(Number(e.target.value))}
                    className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                  >
                    <option value={1}>Expires in 1 day</option>
                    <option value={7}>Expires in 7 days</option>
                    <option value={30}>Expires in 30 days</option>
                  </select>
                )}
              </div>
              <button
                type="submit"
                className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                {inviteMethod === 'link' ? 'Generate Invite Link' : `Send ${inviteMethod} Invite`}
              </button>
              {lastInviteToken && (
                <div className="rounded-lg bg-[#F5F8FC] border border-slate-200 p-2 space-y-1.5">
                  <p className="text-[11px] text-[#0E4DA4] font-mono break-all">
                    {window.location.origin}/?invite={lastInviteToken}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/?invite=${lastInviteToken}`;
                      void navigator.clipboard?.writeText(url);
                      setAddFeedback({ kind: 'ok', text: 'Invite link copied to clipboard.' });
                    }}
                    className="h-7 px-2.5 rounded-lg bg-white border border-slate-200 text-[11px] font-semibold text-[#0E4DA4] hover:bg-[#EBF2FC] cursor-pointer"
                  >
                    Copy Link
                  </button>
                </div>
              )}
            </form>
          )}
        </section>
      )}

      {/* Departments & Teams (Immediately visible at top after workspace card) */}
      <section aria-label="Departments and teams" className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-800">
            Departments &amp; Teams ({workspace.teams.length})
          </h3>
          {isManager && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowNewDept((v) => !v);
                  setShowNewTeam(false);
                }}
                className="text-xs font-semibold text-[#0E4DA4] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Dept
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowNewTeam((v) => !v);
                  setShowNewDept(false);
                }}
                className="text-xs font-semibold text-[#0E4DA4] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Team
              </button>
            </div>
          )}
        </div>

        {structureFeedback && (
          <p
            role="status"
            className={`text-[11px] rounded-lg px-2.5 py-2 ${
              structureFeedback.kind === 'ok'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-amber-50 text-amber-900 border border-amber-200'
            }`}
          >
            {structureFeedback.text}
          </p>
        )}

        {showNewDept && (
          <form onSubmit={handleCreateDepartmentSubmit} className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2">
            <input
              type="text"
              required
              aria-label="Department name"
              value={deptName}
              onChange={(e) => setDeptName(e.target.value)}
              placeholder="New department name"
              className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
            />
            <select
              aria-label="Department lead"
              value={deptLeadUid}
              onChange={(e) => setDeptLeadUid(e.target.value)}
              className="w-full h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
            >
              <option value="">Lead: Myself</option>
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>
                  Lead: {m.displayName}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={creatingStructure}
              className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 cursor-pointer"
            >
              {creatingStructure ? 'Saving...' : 'Create Department'}
            </button>
          </form>
        )}

        {showNewTeam && (
          <form onSubmit={handleCreateTeamSubmit} className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2">
            {workspace.departments.length > 0 && (
              <select
                aria-label="Team department"
                value={teamDeptId || workspace.departments[0]?.id || ''}
                onChange={(e) => setTeamDeptId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
              >
                {workspace.departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    Department: {d.name}
                  </option>
                ))}
              </select>
            )}
            <input
              type="text"
              required
              aria-label="Team name"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="New team name"
              className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
            />
            {members.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-slate-600">Select team members:</p>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => {
                    const selected = teamMemberUids.includes(m.uid);
                    return (
                      <button
                        key={m.uid}
                        type="button"
                        onClick={() => toggleNewTeamMember(m.uid)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                          selected
                            ? 'bg-[#0E4DA4] text-white border-[#0E4DA4]'
                            : 'bg-white text-slate-700 border-slate-200'
                        }`}
                      >
                        {m.displayName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <button
              type="submit"
              disabled={creatingStructure}
              className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 cursor-pointer"
            >
              {creatingStructure ? 'Saving...' : 'Create Team'}
            </button>
          </form>
        )}

        {workspace.departments.length === 0 && workspace.teams.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-3 text-center">
            <p className="text-xs text-slate-500">
              No departments or teams yet. Click &quot;+ Team&quot; or &quot;+ Dept&quot; above to add one.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {workspace.departments.map((dept) => {
              const deptTeams = workspace.teams.filter((t) => t.departmentId === dept.id);
              const leadName = memberNameByUid.get(dept.leadUid);
              return (
                <div key={dept.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-slate-900">{dept.name}</p>
                    {leadName && (
                      <span className="text-[11px] text-slate-500 truncate">Lead: {leadName}</span>
                    )}
                  </div>

                  {deptTeams.length === 0 ? (
                    <p className="text-[11px] text-slate-500">No teams in this department yet.</p>
                  ) : (
                    <div className="space-y-1.5 pt-1">
                      {deptTeams.map((team) => {
                        const isEditing = editingTeamId === team.id;
                        const effectiveMemberUids = Array.from(
                          new Set([
                            ...team.memberUids,
                            ...members.filter((m) => m.teamId === team.id).map((m) => m.uid),
                          ]),
                        );
                        const names = effectiveMemberUids
                          .map((uid) => memberNameByUid.get(uid))
                          .filter(Boolean);
                        const linkedCh =
                          channels.find((c) => c.teamId === team.id) || channels[0] || null;
                        const liveCall = activeTeamCalls.find((c) => c.teamId === team.id);
                        return (
                          <div key={team.id} className="rounded-lg bg-[#F5F8FC] px-2.5 py-2 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-800 truncate flex items-center gap-1.5">
                                  <span className="truncate">
                                    {team.name} ({effectiveMemberUids.length})
                                  </span>
                                  {liveCall && (
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold shrink-0">
                                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                      LIVE
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {liveCall
                                    ? `${liveCall.initiatorName} started ${liveCall.title}`
                                    : names.length > 0
                                    ? names.join(', ')
                                    : 'No members assigned'}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {liveCall && onJoinTeamCall && (
                                  <button
                                    type="button"
                                    onClick={() => onJoinTeamCall(liveCall)}
                                    className="h-7 px-2 rounded-md bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 cursor-pointer"
                                  >
                                    Join
                                  </button>
                                )}
                                {onOpenTeamHub && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenTeamHub(team)}
                                    className="h-7 px-2 rounded-md bg-[#0E4DA4] text-white text-[11px] font-semibold hover:bg-[#093575] cursor-pointer"
                                  >
                                    Open Hub
                                  </button>
                                )}
                                {isManager && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setEditingTeamId((cur) => (cur === team.id ? null : team.id))
                                    }
                                    className="text-[11px] font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
                                  >
                                    {isEditing ? 'Done' : 'Members'}
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-200/70">
                              {linkedCh && (
                                <button
                                  type="button"
                                  onClick={() => onSelectChannel(linkedCh.id)}
                                  className="h-6 px-2 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700 hover:text-[#0E4DA4] hover:border-[#0E4DA4]/40 cursor-pointer"
                                >
                                  Chat
                                </button>
                              )}
                              {onStartTeamCall && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => onStartTeamCall(team, 'VOICE')}
                                    className="h-6 px-2 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700 hover:text-[#0E4DA4] hover:border-[#0E4DA4]/40 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Phone className="w-2.5 h-2.5" />
                                    Call
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onStartTeamCall(team, 'VIDEO')}
                                    className="h-6 px-2 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700 hover:text-[#0E4DA4] hover:border-[#0E4DA4]/40 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Video className="w-2.5 h-2.5" />
                                    Video
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onStartTeamCall(team, 'SCREEN')}
                                    className="h-6 px-2 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700 hover:text-[#0E4DA4] hover:border-[#0E4DA4]/40 inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Monitor className="w-2.5 h-2.5" />
                                    Screen
                                  </button>
                                </>
                              )}
                            </div>
                            {isEditing && (
                              <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-200/80">
                                {members.map((m) => {
                                  const inTeam = effectiveMemberUids.includes(m.uid);
                                  return (
                                    <button
                                      key={m.uid}
                                      type="button"
                                      onClick={() => onToggleTeamMember(team.id, m.uid)}
                                      className={`px-2 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                                        inTeam
                                          ? 'bg-[#0E4DA4] text-white border-[#0E4DA4]'
                                          : 'bg-white text-slate-700 border-slate-200'
                                      }`}
                                    >
                                      {inTeam ? `✓ ${m.displayName}` : `+ ${m.displayName}`}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
            {(() => {
              const deptIds = new Set(workspace.departments.map((d) => d.id));
              const orphanTeams = workspace.teams.filter((t) => !deptIds.has(t.departmentId));
              if (orphanTeams.length === 0) return null;
              return (
                <div className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 space-y-1.5">
                  <p className="text-xs font-bold text-slate-900">Teams</p>
                  <div className="space-y-1.5 pt-1">
                    {orphanTeams.map((team) => {
                      const effectiveMemberUids = Array.from(
                        new Set([
                          ...team.memberUids,
                          ...members.filter((m) => m.teamId === team.id).map((m) => m.uid),
                        ]),
                      );
                      const names = effectiveMemberUids
                        .map((uid) => memberNameByUid.get(uid))
                        .filter(Boolean);
                      const linkedCh =
                        channels.find((c) => c.teamId === team.id) || channels[0] || null;
                      const liveCall = activeTeamCalls.find((c) => c.teamId === team.id);
                      return (
                        <div key={team.id} className="rounded-lg bg-[#F5F8FC] px-2.5 py-2 space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-slate-800 truncate flex items-center gap-1.5">
                                <span className="truncate">
                                  {team.name} ({effectiveMemberUids.length})
                                </span>
                                {liveCall && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold shrink-0">
                                    <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                                    LIVE
                                  </span>
                                )}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate">
                                {liveCall
                                  ? `${liveCall.initiatorName} started ${liveCall.title}`
                                  : names.length > 0
                                  ? names.join(', ')
                                  : 'No members assigned'}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {liveCall && onJoinTeamCall && (
                                <button
                                  type="button"
                                  onClick={() => onJoinTeamCall(liveCall)}
                                  className="h-7 px-2 rounded-md bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 cursor-pointer"
                                >
                                  Join
                                </button>
                              )}
                              {onOpenTeamHub && (
                                <button
                                  type="button"
                                  onClick={() => onOpenTeamHub(team)}
                                  className="h-7 px-2 rounded-md bg-[#0E4DA4] text-white text-[11px] font-semibold hover:bg-[#093575] shrink-0 cursor-pointer"
                                >
                                  Open Hub
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-200/70">
                            {linkedCh && (
                              <button
                                type="button"
                                onClick={() => onSelectChannel(linkedCh.id)}
                                className="h-6 px-2 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700 hover:text-[#0E4DA4] hover:border-[#0E4DA4]/40 cursor-pointer"
                              >
                                Chat
                              </button>
                            )}
                            {onStartTeamCall && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onStartTeamCall(team, 'VOICE')}
                                  className="h-6 px-2 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700 hover:text-[#0E4DA4] hover:border-[#0E4DA4]/40 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Phone className="w-2.5 h-2.5" />
                                  Call
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onStartTeamCall(team, 'VIDEO')}
                                  className="h-6 px-2 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700 hover:text-[#0E4DA4] hover:border-[#0E4DA4]/40 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Video className="w-2.5 h-2.5" />
                                  Video
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onStartTeamCall(team, 'SCREEN')}
                                  className="h-6 px-2 rounded-md bg-white border border-slate-200 text-[10px] font-semibold text-slate-700 hover:text-[#0E4DA4] hover:border-[#0E4DA4]/40 inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Monitor className="w-2.5 h-2.5" />
                                  Screen
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </section>

      {/* Channels List */}
      <section aria-label="Workspace channels" className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800">
            Channels ({channels.length})
          </h3>
          {isManager && (
            <button
              type="button"
              onClick={() => setShowNewChannel((v) => !v)}
              className="text-xs font-semibold text-[#0E4DA4] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              New Channel
            </button>
          )}
        </div>

        {showNewChannel && (
          <form onSubmit={handleChannelSubmit} className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2">
            <input
              type="text"
              required
              value={chName}
              onChange={(e) => setChName(e.target.value)}
              placeholder="channel-name"
              className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
            />
            <input
              type="text"
              value={chTopic}
              onChange={(e) => setChTopic(e.target.value)}
              placeholder="Channel topic or purpose"
              className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
            />
            <div className="grid grid-cols-1 gap-2">
              <select
                aria-label="Channel type"
                value={chKind}
                onChange={(e) => setChKind(e.target.value as ChannelKind)}
                className="w-full h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
              >
                <option value="standard">Standard Channel</option>
                <option value="announcement">Announcement (Read-Only for Members)</option>
                <option value="private">Private Team Channel</option>
              </select>
              {workspace.departments.length > 0 && (
                <select
                  aria-label="Channel department"
                  value={chDeptId}
                  onChange={(e) => setChDeptId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                >
                  <option value="">All Departments</option>
                  {workspace.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <button
              type="submit"
              className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
            >
              Create Channel
            </button>
          </form>
        )}

        {channels.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-3 text-center">
            <p className="text-xs text-slate-500">
              No channels yet. Create a channel to start team discussions.
            </p>
          </div>
        ) : (
          <div className="space-y-1">
            {channels.map((ch) => {
              const isSelected = ch.id === activeChannelId;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onSelectChannel(ch.id)}
                  className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-2.5 text-left transition-colors cursor-pointer min-h-[48px] ${
                    isSelected
                      ? 'bg-[#EBF2FC] text-[#0E4DA4]'
                      : 'hover:bg-slate-50 text-slate-800'
                  }`}
                >
                  {ch.kind === 'announcement' ? (
                    <Megaphone className="w-4 h-4 shrink-0 text-[#0E4DA4]" />
                  ) : ch.kind === 'private' ? (
                    <Lock className="w-4 h-4 shrink-0 text-slate-500" />
                  ) : (
                    <Hash className="w-4 h-4 shrink-0 text-slate-500" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">#{ch.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {ch.kind === 'announcement' ? 'Announcement · ' : ch.kind === 'private' ? 'Private · ' : ''}
                      {ch.topic}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Workspace People / Members */}
      <section aria-label="Workspace people" className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#0E4DA4]" />
            People ({members.length})
          </h3>
          {isManager && (
            <button
              type="button"
              onClick={() => {
                setPeopleTab('contacts');
                setAddFeedback(null);
                setShowPeopleDrawer(true);
              }}
              className="text-xs font-semibold text-[#0E4DA4] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Person
            </button>
          )}
        </div>

        <div className="space-y-1.5">
          {members.map((m) => {
            const isOwnerRow = m.role === 'owner' || m.uid === workspace.ownerUid;
            const canRemove =
              isManager &&
              !isOwnerRow &&
              m.uid !== currentUid &&
              (isOwner || m.role !== 'admin');
            return (
              <div
                key={m.uid}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate flex items-center gap-1.5">
                    <span className="truncate">
                      {m.displayName}
                      {m.uid === currentUid && ' (You)'}
                    </span>
                    {isOwnerRow ? (
                      <span className="px-1.5 py-0.5 rounded bg-[#0E4DA4] text-white text-[9px] font-bold shrink-0">
                        Owner
                      </span>
                    ) : m.role === 'admin' ? (
                      <span className="px-1.5 py-0.5 rounded bg-[#EBF2FC] text-[#0E4DA4] text-[9px] font-bold shrink-0">
                        Admin
                      </span>
                    ) : null}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    <span className="capitalize">{isOwnerRow ? 'creator' : m.role}</span>
                    {(m.email || m.phone) && ` · ${m.email || m.phone}`}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {isOwner && !isOwnerRow && onChangeMemberRole && (
                    <button
                      type="button"
                      onClick={async () => {
                        const nextRole: WorkspaceRole = m.role === 'admin' ? 'member' : 'admin';
                        const res = await onChangeMemberRole(m.uid, nextRole);
                        if (res && res.ok === false) {
                          setStructureFeedback({
                            kind: 'warn',
                            text: res.message || 'Could not update role.',
                          });
                        } else if (res && res.message) {
                          setStructureFeedback({ kind: 'ok', text: res.message });
                        }
                      }}
                      className={`h-7 px-2 rounded-lg text-[10px] font-semibold cursor-pointer ${
                        m.role === 'admin'
                          ? 'bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100'
                          : 'bg-[#EBF2FC] text-[#0E4DA4] hover:bg-[#DCE8FA]'
                      }`}
                    >
                      {m.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                    </button>
                  )}
                  {canRemove && (
                    <button
                      type="button"
                      onClick={() => onRemoveMember(m.uid)}
                      aria-label={`Remove ${m.displayName}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {sentPendingInvites.length > 0 && (
          <div className="pt-2 space-y-1.5">
            <p className="text-[11px] font-semibold text-amber-800">
              Pending Invites ({sentPendingInvites.length})
            </p>
            {sentPendingInvites.map((inv) => (
              <div
                key={inv.token}
                className="rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">
                    {inv.toName || (inv.channel === 'link' ? 'Invite Link' : inv.target)}
                  </p>
                  <p className="text-[11px] text-amber-900/80 truncate">
                    Pending · <span className="capitalize">{inv.role}</span>
                  </p>
                </div>
                {isManager && onRevokeTeamInvite && (
                  <button
                    type="button"
                    onClick={() => void onRevokeTeamInvite(inv)}
                    className="h-7 px-2 rounded-lg text-[11px] font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer shrink-0"
                  >
                    Cancel
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {controlsSection}
    </div>
  );
}
