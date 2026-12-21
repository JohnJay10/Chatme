import { useState, type FormEvent } from 'react';
import {
  Building2,
  FolderPlus,
  Hash,
  Link2,
  Lock,
  Megaphone,
  Moon,
  Plus,
  Shield,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
  Webhook,
} from 'lucide-react';
import type { ContactItem, DirectoryUser } from '../lib/chatLogic';
import {
  canMemberManageWorkspace,
  isMemberAccessActive,
  type ChannelKind,
  type FocusModeSettings,
  type Workspace,
  type WorkspaceChannel,
  type WorkspaceInvite,
  type WorkspaceMember,
  type WorkspaceRole,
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
  ) => void;
  onCreateChannel: (
    name: string,
    topic: string,
    kind: ChannelKind,
    departmentId?: string,
    teamId?: string,
  ) => void;
  onCreateDepartment: (name: string, leadUid?: string) => void;
  onCreateTeam: (departmentId: string, name: string, memberUids: string[]) => void;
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
  onSendInvite: (
    channel: 'link' | 'email' | 'phone',
    target: string,
    role: WorkspaceRole,
    guestDays: number,
  ) => WorkspaceInvite;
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
  onSendInvite,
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
  const [peopleTab, setPeopleTab] = useState<'create' | 'contacts' | 'invite'>('create');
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

  const currentMember = members.find((m) => m.uid === currentUid);
  const isManager = canMemberManageWorkspace(currentMember);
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

  const handleWsSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!wsName.trim()) return;
    onCreateWorkspace(
      wsName.trim(),
      wsDesc.trim(),
      wsDept.trim(),
      wsTeam.trim(),
    );
    setWsName('');
    setWsDesc('');
    setWsDept('');
    setWsTeam('');
    setShowNewWs(false);
  };

  const handleChannelSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!chName.trim()) return;
    onCreateChannel(chName.trim(), chTopic.trim(), chKind, chDeptId || undefined);
    setChName('');
    setChTopic('');
    setChKind('standard');
    setChDeptId('');
    setShowNewChannel(false);
  };

  const handleAddPersonSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!personName.trim() || addingPerson) return;
    setAddingPerson(true);
    setAddFeedback(null);
    try {
      const res = await onAddMember({
        displayName: personName.trim(),
        email: personEmail.trim() || undefined,
        phone: personPhone.trim() || undefined,
        role: personRole,
        departmentId: personDeptId || undefined,
        teamId: personTeamId || undefined,
        guestDays: personGuestDays,
      });
      setPersonName('');
      setPersonEmail('');
      setPersonPhone('');
      setPersonRole('member');
      setPersonDeptId('');
      setPersonTeamId('');
      if (res && res.message) {
        setAddFeedback({ kind: res.matchedAccount ? 'ok' : 'warn', text: res.message });
        if (res.matchedAccount) {
          setShowPeopleDrawer(false);
        }
      } else {
        setShowPeopleDrawer(false);
      }
    } finally {
      setAddingPerson(false);
    }
  };

  const handleInviteSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (inviteMethod !== 'link' && !inviteTarget.trim()) return;
    const inv = onSendInvite(
      inviteMethod,
      inviteMethod === 'link' ? 'Shareable workspace link' : inviteTarget.trim(),
      inviteRole,
      guestDays,
    );
    setLastInviteToken(inv.token);
    setInviteTarget('');
  };

  const handleCreateDepartmentSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!deptName.trim()) return;
    onCreateDepartment(deptName.trim(), deptLeadUid || currentUid);
    setDeptName('');
    setDeptLeadUid('');
    setShowNewDept(false);
  };

  const handleCreateTeamSubmit = (e: FormEvent) => {
    e.preventDefault();
    const targetDeptId = teamDeptId || workspace?.departments[0]?.id || '';
    if (!teamName.trim() || !targetDeptId) return;
    onCreateTeam(
      targetDeptId,
      teamName.trim(),
      teamMemberUids.length > 0 ? teamMemberUids : [currentUid],
    );
    setTeamName('');
    setTeamMemberUids([]);
    setShowNewTeam(false);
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

  // Clean Empty State when real user has not created an organization yet
  if (!workspace || workspaces.length === 0) {
    return (
      <div className="p-4 space-y-5">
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
            <button
              type="submit"
              className="w-full h-10 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Create Workspace
            </button>
          </form>
        </section>

        {controlsSection}
      </div>
    );
  }

  return (
    <div className="p-4 space-y-5">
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
              className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
            >
              Create Organization
            </button>
          </form>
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
                { id: 'create', label: 'Create Person' },
                { id: 'contacts', label: 'From Contacts' },
                { id: 'invite', label: 'Invite Link' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPeopleTab(t.id)}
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
                type="text"
                required
                aria-label="Person full name"
                value={personName}
                onChange={(e) => setPersonName(e.target.value)}
                placeholder="Full name"
                className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="email"
                  aria-label="Person email"
                  value={personEmail}
                  onChange={(e) => setPersonEmail(e.target.value)}
                  placeholder="Email (optional)"
                  className="h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
                />
                <input
                  type="tel"
                  aria-label="Person phone"
                  value={personPhone}
                  onChange={(e) => setPersonPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="h-9 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="New member role"
                  value={personRole}
                  onChange={(e) => setPersonRole(e.target.value as WorkspaceRole)}
                  className="h-9 px-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
                >
                  <option value="member">Member</option>
                  <option value="moderator">Moderator</option>
                  <option value="admin">Admin</option>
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
                Enter their ChatMe Gmail to link their account so they see this workspace, teams, and work live.
              </p>
              <button
                type="submit"
                disabled={addingPerson}
                className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {addingPerson ? 'Linking account...' : 'Add Person to Workspace'}
              </button>
            </form>
          )}

          {peopleTab === 'contacts' && (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {availableContacts.length === 0 && availableDirectory.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  No additional ChatMe contacts available. Add contacts in People or use &quot;Create Person&quot;.
                </p>
              ) : (
                <>
                  {availableContacts.map((c) => (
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
                        onClick={async () => {
                          const res = await onAddMember({
                            uid: c.contactUid,
                            displayName: c.displayName,
                            email: c.email,
                            role: 'member',
                          });
                          if (res && res.message) {
                            setAddFeedback({ kind: res.matchedAccount ? 'ok' : 'warn', text: res.message });
                          }
                        }}
                        className="h-8 px-2.5 rounded-lg bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] shrink-0 cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  ))}
                  {availableDirectory.map((d) => (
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
                        onClick={async () => {
                          const res = await onAddMember({
                            uid: d.uid,
                            displayName: d.displayName,
                            role: 'member',
                          });
                          if (res && res.message) {
                            setAddFeedback({ kind: res.matchedAccount ? 'ok' : 'warn', text: res.message });
                          }
                        }}
                        className="h-8 px-2.5 rounded-lg bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] shrink-0 cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  ))}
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
                <p className="text-[11px] text-[#0E4DA4] font-mono break-all bg-[#F5F8FC] p-2 rounded-lg">
                  Invite ready: {window.location.origin}/?invite={lastInviteToken} ({invites.length} sent)
                </p>
              )}
            </form>
          )}
        </section>
      )}

      {/* Channels List */}
      <section aria-label="Workspace channels" className="space-y-2">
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
                setPeopleTab('create');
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
          {members.map((m) => (
            <div
              key={m.uid}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 flex items-center justify-between gap-2"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {m.displayName}
                  {m.uid === currentUid && ' (You)'}
                </p>
                <p className="text-[11px] text-slate-500 truncate">
                  <span className="capitalize">{m.role}</span>
                  {(m.email || m.phone) && ` · ${m.email || m.phone}`}
                </p>
              </div>
              {isManager && m.role !== 'owner' && m.uid !== currentUid && (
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
          ))}
        </div>
      </section>

      {/* Departments & Teams (Interactive Creation & Assignment) */}
      <section aria-label="Departments and teams" className="space-y-2 border-t border-slate-100 pt-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-slate-800">Departments &amp; Teams</h3>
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
              {workspace.departments.length > 0 && (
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
              )}
            </div>
          )}
        </div>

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
              className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
            >
              Create Department
            </button>
          </form>
        )}

        {showNewTeam && workspace.departments.length > 0 && (
          <form onSubmit={handleCreateTeamSubmit} className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-2">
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
              className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
            >
              Create Team
            </button>
          </form>
        )}

        {workspace.departments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-3 text-center">
            <p className="text-xs text-slate-500">
              No departments or teams yet. Click &quot;+ Dept&quot; above to structure your organization.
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
                        const names = team.memberUids
                          .map((uid) => memberNameByUid.get(uid))
                          .filter(Boolean);
                        return (
                          <div key={team.id} className="rounded-lg bg-[#F5F8FC] px-2.5 py-2 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-slate-800 truncate">
                                  {team.name} ({team.memberUids.length})
                                </p>
                                <p className="text-[11px] text-slate-500 truncate">
                                  {names.length > 0 ? names.join(', ') : 'No members assigned'}
                                </p>
                              </div>
                              {isManager && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingTeamId((cur) => (cur === team.id ? null : team.id))
                                  }
                                  className="text-[11px] font-semibold text-[#0E4DA4] hover:underline shrink-0 cursor-pointer"
                                >
                                  {isEditing ? 'Done' : 'Members'}
                                </button>
                              )}
                            </div>
                            {isEditing && (
                              <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-200/80">
                                {members.map((m) => {
                                  const inTeam = team.memberUids.includes(m.uid);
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
          </div>
        )}
      </section>

      {controlsSection}
    </div>
  );
}
