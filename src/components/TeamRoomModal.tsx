import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  MessageSquare,
  Monitor,
  PenTool,
  Phone,
  Plus,
  Shield,
  Users,
  Video,
  Vote,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import {
  buildMeetingJoinUrl,
  canMemberManageAdmins,
  computeTeamProgress,
  doesMeetingBelongToTeam,
  formatMeetingCode,
  getMeetingJoinWindowStatus,
  type LiveTeamCallDoc,
  type MeetingItem,
  type StandupStatus,
  type TeamActivityAlert,
  type TeamDecision,
  type TeamHubTabId,
  type TeamPoll,
  type TeamStandupEntry,
  type Workspace,
  type WorkspaceChannel,
  type WorkspaceMember,
  type WorkspaceRole,
  type WorkspaceTask,
  type WorkspaceTeam,
} from '../lib/enterpriseLogic';

export type TeamCallLaunchMode = 'VOICE' | 'VIDEO' | 'SCREEN' | 'COSCREEN';
type HubTab = TeamHubTabId;

interface TeamRoomModalProps {
  isOpen: boolean;
  workspace: Workspace | null;
  team: WorkspaceTeam | null;
  channels: WorkspaceChannel[];
  members: WorkspaceMember[];
  tasks: WorkspaceTask[];
  meetings: MeetingItem[];
  standups: TeamStandupEntry[];
  polls: TeamPoll[];
  decisions: TeamDecision[];
  activeTeamCalls?: LiveTeamCallDoc[];
  teamAlerts?: TeamActivityAlert[];
  initialTab?: HubTab;
  currentUid: string;
  currentUserName: string;
  onClose: () => void;
  onOpenChannel: (channelId: string) => void;
  onStartTeamCall: (team: WorkspaceTeam, mode: TeamCallLaunchMode) => void;
  onJoinCall?: (call: LiveTeamCallDoc) => void;
  onJoinMeeting?: (meeting: MeetingItem, team: WorkspaceTeam) => void;
  onAssignTask: (input: {
    title: string;
    assigneeUid: string;
    dueDate: string;
    priority: 'low' | 'medium' | 'high';
    channelId: string;
  }) => void;
  onCycleTaskStatus: (taskId: string) => void;
  onScheduleMeeting: (input: {
    title: string;
    agenda: string;
    startIso: string;
    endIso: string;
    channelId: string;
  }) => void;
  onRsvpMeeting: (meetingId: string, status: 'going' | 'maybe' | 'declined') => void;
  onPostToTeamChat: (channelId: string, body: string) => void;
  onAddStandup: (input: {
    teamId: string;
    yesterday: string;
    today: string;
    blockers: string;
    status: StandupStatus;
    postToChat: boolean;
    channelId: string | null;
  }) => void;
  onCreatePoll: (input: {
    teamId: string;
    question: string;
    options: string[];
  }) => void;
  onVotePoll: (pollId: string, optionId: string) => void;
  onAddDecision: (input: {
    teamId: string;
    title: string;
    rationale: string;
  }) => void;
  onChangeMemberRole: (
    uid: string,
    role: WorkspaceRole,
  ) => Promise<{ ok: boolean; message?: string } | void> | void;
}

export function TeamRoomModal({
  isOpen,
  workspace,
  team,
  channels,
  members,
  tasks,
  meetings,
  standups,
  polls,
  decisions,
  activeTeamCalls = [],
  teamAlerts = [],
  initialTab = 'overview',
  currentUid,
  currentUserName,
  onClose,
  onOpenChannel,
  onStartTeamCall,
  onJoinCall,
  onJoinMeeting,
  onAssignTask,
  onCycleTaskStatus,
  onScheduleMeeting,
  onRsvpMeeting,
  onPostToTeamChat,
  onAddStandup,
  onCreatePoll,
  onVotePoll,
  onAddDecision,
  onChangeMemberRole,
}: TeamRoomModalProps) {
  const [tab, setTab] = useState<HubTab>(initialTab);
  const [roleFeedback, setRoleFeedback] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [clockMs, setClockMs] = useState(() => Date.now());

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
    }
  }, [isOpen, team?.id, initialTab]);

  useEffect(() => {
    if (!isOpen || tab !== 'meetings') return;
    setClockMs(Date.now());
    const id = window.setInterval(() => setClockMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isOpen, tab]);

  const flashNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => {
      setActionNotice((cur) => (cur === msg ? null : cur));
    }, 3500);
  };

  // Assign task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskAssigneeUid, setTaskAssigneeUid] = useState('');
  const [taskDue, setTaskDue] = useState(() => new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10));
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');

  // Schedule meeting form
  const [meetTitle, setMeetTitle] = useState('');
  const [meetAgenda, setMeetAgenda] = useState('');
  const [meetDate, setMeetDate] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  });

  // Standup form
  const [stStatus, setStStatus] = useState<StandupStatus>('on_track');
  const [stYesterday, setStYesterday] = useState('');
  const [stToday, setStToday] = useState('');
  const [stBlockers, setStBlockers] = useState('');
  const [stCrossPost, setStCrossPost] = useState(true);

  // Poll form
  const [pollQ, setPollQ] = useState('');
  const [pollOptA, setPollOptA] = useState('');
  const [pollOptB, setPollOptB] = useState('');
  const [pollOptC, setPollOptC] = useState('');

  // Decision form
  const [decTitle, setDecTitle] = useState('');
  const [decRationale, setDecRationale] = useState('');

  const effectiveMemberUids = useMemo(() => {
    if (!team) return [];
    return Array.from(
      new Set([
        ...team.memberUids,
        ...members.filter((m) => m.teamId === team.id).map((m) => m.uid),
      ]),
    );
  }, [team, members]);

  const teamMembers = useMemo(
    () =>
      effectiveMemberUids.map(
        (uid) =>
          members.find((m) => m.uid === uid) || {
            uid,
            displayName: uid === currentUid ? currentUserName : uid,
            email: '',
            role: 'member' as WorkspaceRole,
            joinedAt: new Date().toISOString(),
            status: 'active' as const,
          },
      ),
    [effectiveMemberUids, members, currentUid, currentUserName],
  );

  const progress = useMemo(
    () => computeTeamProgress(effectiveMemberUids, tasks, members),
    [effectiveMemberUids, tasks, members],
  );

  if (!isOpen || !workspace || !team) return null;

  const actor = members.find((m) => m.uid === currentUid);
  const actorIsOwner = canMemberManageAdmins(actor, workspace);
  const dept = workspace.departments.find((d) => d.id === team.departmentId);
  const ownerOrAdminUids = Array.from(
    new Set([
      workspace.ownerUid,
      ...members
        .filter((m) => m.role === 'owner' || m.role === 'admin')
        .map((m) => m.uid),
    ]),
  );
  const linkedChannel =
    channels.find((c) => c.teamId === team.id && c.kind !== 'announcement') ||
    channels.find((c) => c.teamId === team.id) ||
    channels.find((c) => c.kind !== 'announcement') ||
    channels[0] ||
    null;
  const fallbackChannelId = linkedChannel?.id || `ch_${team.id}`;

  const teamTasks = tasks.filter((t) => effectiveMemberUids.includes(t.assigneeUid));
  const teamMeetings = meetings.filter((m) =>
    doesMeetingBelongToTeam(m, team, channels, effectiveMemberUids, ownerOrAdminUids),
  );
  const teamStandups = standups.filter((s) => s.teamId === team.id);
  const teamPolls = polls.filter((p) => p.teamId === team.id);
  const teamDecisions = decisions.filter((d) => d.teamId === team.id);

  const standupCounts = {
    on_track: teamStandups.filter((s) => s.status === 'on_track').length,
    need_help: teamStandups.filter((s) => s.status === 'need_help').length,
    blocked: teamStandups.filter((s) => s.status === 'blocked').length,
  };

  const handleAssignTask = (e: FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    const title = taskTitle.trim();
    onAssignTask({
      title,
      assigneeUid: taskAssigneeUid || effectiveMemberUids[0] || currentUid,
      dueDate: taskDue,
      priority: taskPriority,
      channelId: fallbackChannelId,
    });
    flashNotice(`Task "${title}" assigned — team notified live.`);
    setTaskTitle('');
  };

  const handleScheduleMeeting = (e: FormEvent) => {
    e.preventDefault();
    if (!meetTitle.trim()) return;
    const title = meetTitle.trim();
    const start = new Date(meetDate);
    const startIso = Number.isNaN(start.getTime()) ? new Date().toISOString() : start.toISOString();
    const endIso = new Date(Date.parse(startIso) + 45 * 60_000).toISOString();
    onScheduleMeeting({
      title,
      agenda: meetAgenda.trim() || `${team.name} sync`,
      startIso,
      endIso,
      channelId: fallbackChannelId,
    });
    flashNotice(`Meeting "${title}" scheduled — team notified live.`);
    setMeetTitle('');
    setMeetAgenda('');
  };

  const handleStandupSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!stToday.trim() && !stYesterday.trim()) return;
    onAddStandup({
      teamId: team.id,
      yesterday: stYesterday.trim(),
      today: stToday.trim(),
      blockers: stBlockers.trim(),
      status: stStatus,
      postToChat: stCrossPost,
      channelId: linkedChannel?.id || null,
    });
    flashNotice('Standup posted — team members notified live.');
    setStYesterday('');
    setStToday('');
    setStBlockers('');
  };

  const handlePollSubmit = (e: FormEvent) => {
    e.preventDefault();
    const options = [pollOptA, pollOptB, pollOptC].map((s) => s.trim()).filter(Boolean);
    if (!pollQ.trim() || options.length < 2) return;
    onCreatePoll({
      teamId: team.id,
      question: pollQ.trim(),
      options,
    });
    flashNotice('Poll launched — team members notified live.');
    setPollQ('');
    setPollOptA('');
    setPollOptB('');
    setPollOptC('');
  };

  const handleDecisionSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!decTitle.trim()) return;
    onAddDecision({
      teamId: team.id,
      title: decTitle.trim(),
      rationale: decRationale.trim(),
    });
    flashNotice('Decision saved — team members notified live.');
    setDecTitle('');
    setDecRationale('');
  };

  const liveCallsForTeam = activeTeamCalls.filter((c) => c.teamId === team.id);
  const recentAlertsForTeam = teamAlerts.filter((a) => a.teamId === team.id).slice(0, 4);

  const tabs: { id: HubTab; label: string; icon: typeof Users }[] = [
    { id: 'overview', label: 'Overview', icon: Users },
    { id: 'progress', label: 'Progress', icon: BarChart3 },
    { id: 'meetings', label: 'Meetings', icon: Calendar },
    { id: 'standups', label: 'Standups', icon: ClipboardCheck },
    { id: 'polls', label: 'Polls', icon: Vote },
    { id: 'decisions', label: 'Decisions', icon: BookOpen },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${team.name} Team Hub`}
      className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-3xl rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-[#F8FAFC]">
          <div className="min-w-0">
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate flex items-center gap-2">
              <Users className="w-4 h-4 text-[#0E4DA4] shrink-0" />
              {team.name}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {workspace.name}
              {dept ? ` · ${dept.name}` : ''} · {teamMembers.length} member{teamMembers.length === 1 ? '' : 's'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Team Hub"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-200/70 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2 border-b border-slate-200 flex items-center gap-1 overflow-x-auto bg-white shrink-0">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            const count =
              t.id === 'progress'
                ? teamTasks.length
                : t.id === 'meetings'
                ? teamMeetings.length
                : t.id === 'standups'
                ? teamStandups.length
                : t.id === 'polls'
                ? teamPolls.length
                : t.id === 'decisions'
                ? teamDecisions.length
                : 0;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`h-9 px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#0E4DA4] text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {t.label}
                {t.id === 'overview' && liveCallsForTeam.length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                )}
                {count > 0 && (
                  <span
                    className={`text-[10px] px-1.5 rounded-full tabular-nums ${
                      active ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {actionNotice && (
          <div
            role="status"
            className="mx-5 mt-3 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800 flex items-center gap-2 shrink-0"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{actionNotice}</span>
          </div>
        )}

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'overview' && (
            <>
              {liveCallsForTeam.length > 0 && (
                <section aria-label="Live sessions for this team" className="space-y-2">
                  {liveCallsForTeam.map((call) => (
                    <div
                      key={call.id}
                      className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-emerald-950 flex items-center gap-1.5 truncate">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                          LIVE NOW · {call.title}
                        </p>
                        <p className="text-[11px] text-emerald-800 mt-0.5 truncate">
                          Started by {call.initiatorName} ·{' '}
                          {call.activeParticipantUids.length === 0
                            ? 'Waiting for host'
                            : `${call.activeParticipantUids.length} joined`}
                        </p>
                      </div>
                      {onJoinCall && (
                        <button
                          type="button"
                          onClick={() => onJoinCall(call)}
                          className="h-9 px-3.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer shrink-0"
                        >
                          Join Now
                        </button>
                      )}
                    </div>
                  ))}
                </section>
              )}

              {/* Quick Actions */}
              <section aria-label="Team quick actions" className="space-y-2.5">
                <h4 className="text-xs font-bold text-slate-800">Team Functions</h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (linkedChannel) {
                        onOpenChannel(linkedChannel.id);
                        onClose();
                      }
                    }}
                    disabled={!linkedChannel}
                    className="p-3 rounded-2xl border border-slate-200 bg-[#F5F8FC] hover:bg-[#EBF2FC] text-left flex items-center gap-2.5 disabled:opacity-50 cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4 text-[#0E4DA4] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">Team Chat</p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {linkedChannel
                          ? `#${linkedChannel.name}`
                          : 'Create a channel first'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onStartTeamCall(team, 'VOICE')}
                    className="p-3 rounded-2xl border border-slate-200 bg-[#F5F8FC] hover:bg-[#EBF2FC] text-left flex items-center gap-2.5 cursor-pointer"
                  >
                    <Phone className="w-4 h-4 text-[#0E4DA4] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">Voice Call</p>
                      <p className="text-[11px] text-slate-500 truncate">Audio huddle</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onStartTeamCall(team, 'VIDEO')}
                    className="p-3 rounded-2xl border border-slate-200 bg-[#F5F8FC] hover:bg-[#EBF2FC] text-left flex items-center gap-2.5 cursor-pointer"
                  >
                    <Video className="w-4 h-4 text-[#0E4DA4] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">Video Call</p>
                      <p className="text-[11px] text-slate-500 truncate">Group video</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onStartTeamCall(team, 'SCREEN')}
                    className="p-3 rounded-2xl border border-slate-200 bg-[#F5F8FC] hover:bg-[#EBF2FC] text-left flex items-center gap-2.5 cursor-pointer"
                  >
                    <Monitor className="w-4 h-4 text-[#0E4DA4] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">Share Screen</p>
                      <p className="text-[11px] text-slate-500 truncate">Present live</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onStartTeamCall(team, 'COSCREEN')}
                    className="p-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-50 text-left flex items-center gap-2.5 cursor-pointer"
                  >
                    <PenTool className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">Co-Screen Board</p>
                      <p className="text-[11px] text-emerald-800 truncate">Work together live</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTab('meetings')}
                    className="p-3 rounded-2xl border border-slate-200 bg-[#F5F8FC] hover:bg-[#EBF2FC] text-left flex items-center gap-2.5 cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 text-[#0E4DA4] shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900">Meetings</p>
                      <p className="text-[11px] text-slate-500 truncate">Schedule &amp; RSVP</p>
                    </div>
                  </button>
                </div>
              </section>

              {/* Snapshot Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="rounded-2xl border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Completion</p>
                  <p className="font-display text-lg font-bold text-[#0E4DA4] tabular-nums">
                    {progress.completionPct}%
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Tasks Done</p>
                  <p className="font-display text-lg font-bold text-slate-900 tabular-nums">
                    {progress.doneTasks} / {progress.totalTasks}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Standups</p>
                  <p className="font-display text-lg font-bold text-slate-900 tabular-nums">
                    {teamStandups.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-slate-200 p-3">
                  <p className="text-[11px] text-slate-500">Decisions</p>
                  <p className="font-display text-lg font-bold text-slate-900 tabular-nums">
                    {teamDecisions.length}
                  </p>
                </div>
              </div>

              {/* Recent Live Activity Feed */}
              {recentAlertsForTeam.length > 0 && (
                <section aria-label="Recent team activity" className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-800">Recent Live Activity</h4>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                    {recentAlertsForTeam.map((a) => (
                      <div key={a.id} className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{a.title}</p>
                          <p className="text-[11px] text-slate-500 truncate">{a.body}</p>
                        </div>
                        <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                          {new Date(a.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Roster + Owner-Only Make/Remove Admin */}
              <section aria-label="Team roster" className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Shield className="w-3.5 h-3.5 text-[#0E4DA4]" />
                    Team Members ({teamMembers.length})
                  </h4>
                  {actorIsOwner && (
                    <span className="text-[11px] text-slate-500">
                      Only you can promote/remove Admins
                    </span>
                  )}
                </div>

                {roleFeedback && (
                  <p className="text-xs rounded-xl px-3 py-2 bg-amber-50 border border-amber-200 text-amber-900">
                    {roleFeedback}
                  </p>
                )}

                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                  {teamMembers.map((m) => {
                    const isOwnerRow = m.role === 'owner' || m.uid === workspace.ownerUid;
                    return (
                      <div
                        key={m.uid}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar name={m.displayName} size="sm" online />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-slate-900 truncate">
                              {m.displayName}
                              {m.uid === currentUid ? ' (You)' : ''}
                            </p>
                            <p className="text-[11px] text-slate-500 capitalize">
                              {isOwnerRow ? 'Owner (Creator)' : m.role}
                            </p>
                          </div>
                        </div>

                        {actorIsOwner && !isOwnerRow && (
                          <button
                            type="button"
                            onClick={async () => {
                              setRoleFeedback(null);
                              const nextRole: WorkspaceRole = m.role === 'admin' ? 'member' : 'admin';
                              const res = await onChangeMemberRole(m.uid, nextRole);
                              if (res && res.ok === false) {
                                setRoleFeedback(res.message || 'Could not update role.');
                              }
                            }}
                            className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0 ${
                              m.role === 'admin'
                                ? 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                : 'bg-[#EBF2FC] text-[#0E4DA4] hover:bg-[#DCE8FA]'
                            }`}
                          >
                            {m.role === 'admin' ? 'Remove Admin' : 'Make Admin'}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {tab === 'progress' && (
            <div className="space-y-5">
              {/* Overall Bar */}
              <div className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-800">Overall Team Progress</p>
                  <p className="text-sm font-bold text-[#0E4DA4] tabular-nums">
                    {progress.completionPct}% complete
                  </p>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-[#0E4DA4] transition-all duration-300"
                    style={{ width: `${progress.completionPct}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-600 tabular-nums">
                  {progress.doneTasks} Done · {progress.inProgressTasks} In Progress · {progress.todoTasks} To Do
                  {progress.overdueTasks > 0 ? ` · ${progress.overdueTasks} Overdue` : ''}
                </p>
              </div>

              {/* Per-Member Progress */}
              <section className="space-y-2">
                <h4 className="text-xs font-bold text-slate-800">Member Progress</h4>
                <div className="space-y-2">
                  {progress.byMember.map((row) => (
                    <div
                      key={row.uid}
                      className="rounded-xl border border-slate-200 p-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-900">
                          {row.displayName}{' '}
                          <span className="text-[11px] text-slate-400 capitalize font-normal">
                            · {row.role}
                          </span>
                        </span>
                        <span className="text-xs font-bold text-[#0E4DA4] tabular-nums">
                          {row.doneTasks}/{row.totalTasks} ({row.completionPct}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${row.completionPct}%` }}
                        />
                      </div>
                      {row.overdueTasks > 0 && (
                        <p className="text-[11px] text-red-700 font-medium">
                          {row.overdueTasks} overdue task{row.overdueTasks === 1 ? '' : 's'}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Inline Assign Task */}
              <form
                onSubmit={handleAssignTask}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2"
              >
                <p className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-[#0E4DA4]" />
                  Assign Task to Member
                </p>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Task title (e.g., Prepare sprint demo)"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    aria-label="Assign task to"
                    value={taskAssigneeUid || teamMembers[0]?.uid || currentUid}
                    onChange={(e) => setTaskAssigneeUid(e.target.value)}
                    className="h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                  >
                    {teamMembers.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.displayName}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    aria-label="Task due date"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                  />
                  <select
                    aria-label="Task priority"
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as 'low' | 'medium' | 'high')}
                    className="h-9 px-2.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                  >
                    <option value="low">Low Priority</option>
                    <option value="medium">Medium Priority</option>
                    <option value="high">High Priority</option>
                  </select>
                </div>
                <button
                  type="submit"
                  className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                >
                  Assign Task
                </button>
              </form>

              {/* Team Tasks List */}
              {teamTasks.length > 0 && (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                  {teamTasks.map((t) => (
                    <div key={t.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p
                          className={`text-xs font-semibold truncate ${
                            t.status === 'done' ? 'line-through text-slate-400' : 'text-slate-900'
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {t.assigneeName} · Due {t.dueDate || 'TBD'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCycleTaskStatus(t.id)}
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer shrink-0 ${
                          t.status === 'done'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : t.status === 'in_progress'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {t.status === 'done'
                          ? 'Done'
                          : t.status === 'in_progress'
                          ? 'In Progress'
                          : 'To Do'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'meetings' && (
            <div className="space-y-4">
              <form
                onSubmit={handleScheduleMeeting}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2"
              >
                <p className="text-xs font-bold text-slate-800">Schedule Team Meeting</p>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={meetTitle}
                  onChange={(e) => setMeetTitle(e.target.value)}
                  placeholder="Meeting title"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
                <input
                  type="text"
                  maxLength={1000}
                  value={meetAgenda}
                  onChange={(e) => setMeetAgenda(e.target.value)}
                  placeholder="Agenda / goals (optional)"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
                <input
                  type="datetime-local"
                  aria-label="Meeting date and time"
                  value={meetDate}
                  onChange={(e) => setMeetDate(e.target.value)}
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
                <button
                  type="submit"
                  className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                >
                  Schedule Meeting
                </button>
              </form>

              {teamMeetings.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  No meetings scheduled for {team.name} yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {teamMeetings.map((m) => {
                    const myRsvp = m.rsvps[currentUid] || 'going';
                    const joinWindow = getMeetingJoinWindowStatus(m.startIso, clockMs);
                    return (
                      <div key={m.id} className="rounded-2xl border border-slate-200 p-3.5 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">{m.title}</p>
                            <p className="text-xs text-slate-500">
                              {new Date(m.startIso).toLocaleString()} · {m.agenda}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                              Scheduled by {m.organizerName} · Code {formatMeetingCode(m.id)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                const url = buildMeetingJoinUrl(m.id);
                                void navigator.clipboard?.writeText(url).catch(() => undefined);
                                flashNotice(`Invite link copied for "${m.title}".`);
                              }}
                              aria-label={`Copy invite link for ${m.title}`}
                              title="Copy invite link"
                              className="h-8 w-8 rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 inline-flex items-center justify-center cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={!joinWindow.canJoin}
                              title={
                                joinWindow.canJoin
                                  ? 'Join meeting'
                                  : `Opens ${new Date(m.startIso).toLocaleString()}`
                              }
                              onClick={() =>
                                onJoinMeeting
                                  ? onJoinMeeting(m, team)
                                  : onStartTeamCall(team, 'VIDEO')
                              }
                              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap tabular-nums ${
                                joinWindow.canJoin
                                  ? 'bg-[#0E4DA4] hover:bg-[#093575] text-white cursor-pointer'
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
                          </div>
                        </div>
                        <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-slate-100">
                          <div className="flex items-center gap-1">
                            {(['going', 'maybe', 'declined'] as const).map((status) => (
                              <button
                                key={status}
                                type="button"
                                onClick={() => {
                                  onRsvpMeeting(m.id, status);
                                  flashNotice(`RSVP updated to "${status}" — synced with team.`);
                                }}
                                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold capitalize cursor-pointer ${
                                  myRsvp === status
                                    ? 'bg-[#EBF2FC] text-[#0E4DA4]'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {status}
                              </button>
                            ))}
                          </div>
                          {linkedChannel && (
                            <button
                              type="button"
                              onClick={() => {
                                onPostToTeamChat(
                                  linkedChannel.id,
                                  `Meeting update — ${m.title} (${new Date(m.startIso).toLocaleString()}): ${m.agenda}`,
                                );
                                flashNotice(`Posted meeting update to #${linkedChannel.name}.`);
                              }}
                              className="text-[11px] font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
                            >
                              Post to #{linkedChannel.name}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'standups' && (
            <div className="space-y-4">
              {/* Pulse Summary */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-2.5 text-center">
                  <p className="text-lg font-bold text-emerald-800 tabular-nums">{standupCounts.on_track}</p>
                  <p className="text-[11px] font-semibold text-emerald-700">On Track</p>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-2.5 text-center">
                  <p className="text-lg font-bold text-amber-800 tabular-nums">{standupCounts.need_help}</p>
                  <p className="text-[11px] font-semibold text-amber-700">Need Help</p>
                </div>
                <div className="rounded-xl bg-red-50 border border-red-200 p-2.5 text-center">
                  <p className="text-lg font-bold text-red-800 tabular-nums">{standupCounts.blocked}</p>
                  <p className="text-[11px] font-semibold text-red-700">Blocked</p>
                </div>
              </div>

              {/* Check-in Form */}
              <form
                onSubmit={handleStandupSubmit}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <p className="text-xs font-bold text-slate-800">Daily Async Standup</p>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        { id: 'on_track', label: 'On Track' },
                        { id: 'need_help', label: 'Need Help' },
                        { id: 'blocked', label: 'Blocked' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStStatus(opt.id)}
                        className={`h-7 px-2 rounded-lg text-[11px] font-semibold cursor-pointer ${
                          stStatus === opt.id
                            ? opt.id === 'blocked'
                              ? 'bg-red-600 text-white'
                              : opt.id === 'need_help'
                              ? 'bg-amber-500 text-white'
                              : 'bg-emerald-600 text-white'
                            : 'bg-white border border-slate-200 text-slate-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  value={stYesterday}
                  onChange={(e) => setStYesterday(e.target.value)}
                  placeholder="Yesterday: what did you complete?"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
                <input
                  type="text"
                  required
                  value={stToday}
                  onChange={(e) => setStToday(e.target.value)}
                  placeholder="Today: what is your focus?"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={stBlockers}
                  onChange={(e) => setStBlockers(e.target.value)}
                  placeholder="Blockers (optional)"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
                {linkedChannel && (
                  <label className="inline-flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stCrossPost}
                      onChange={(e) => setStCrossPost(e.target.checked)}
                    />
                    Also post check-in to #{linkedChannel.name}
                  </label>
                )}
                <button
                  type="submit"
                  className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                >
                  Post Check-In
                </button>
              </form>

              {teamStandups.length > 0 && (
                <div className="space-y-2">
                  {teamStandups.map((s) => (
                    <div key={s.id} className="rounded-xl border border-slate-200 p-3 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">{s.authorName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            s.status === 'blocked'
                              ? 'bg-red-100 text-red-700'
                              : s.status === 'need_help'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          {s.status === 'blocked'
                            ? 'Blocked'
                            : s.status === 'need_help'
                            ? 'Need Help'
                            : 'On Track'}
                        </span>
                      </div>
                      {s.yesterday && <p className="text-xs text-slate-600">Done: {s.yesterday}</p>}
                      <p className="text-xs text-slate-800">Today: {s.today}</p>
                      {s.blockers && <p className="text-xs text-red-700">Blocker: {s.blockers}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'polls' && (
            <div className="space-y-4">
              <form
                onSubmit={handlePollSubmit}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2"
              >
                <p className="text-xs font-bold text-slate-800">Create Quick Team Poll</p>
                <input
                  type="text"
                  required
                  value={pollQ}
                  onChange={(e) => setPollQ(e.target.value)}
                  placeholder="Ask your team a question..."
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={pollOptA}
                    onChange={(e) => setPollOptA(e.target.value)}
                    placeholder="Option 1"
                    className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    required
                    value={pollOptB}
                    onChange={(e) => setPollOptB(e.target.value)}
                    placeholder="Option 2"
                    className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                  />
                  <input
                    type="text"
                    value={pollOptC}
                    onChange={(e) => setPollOptC(e.target.value)}
                    placeholder="Option 3 (optional)"
                    className="h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                >
                  Launch Poll
                </button>
              </form>

              {teamPolls.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  No polls yet. Create one above to collect quick team votes.
                </p>
              ) : (
                <div className="space-y-3">
                  {teamPolls.map((poll) => {
                    const totalVotes = poll.options.reduce((sum, o) => sum + o.voterUids.length, 0);
                    return (
                      <div key={poll.id} className="rounded-2xl border border-slate-200 p-3.5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-slate-900">{poll.question}</p>
                          <span className="text-[11px] text-slate-500 tabular-nums shrink-0">
                            {totalVotes} vote{totalVotes === 1 ? '' : 's'}
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          {poll.options.map((opt) => {
                            const pct = totalVotes > 0 ? Math.round((opt.voterUids.length / totalVotes) * 100) : 0;
                            const voted = opt.voterUids.includes(currentUid);
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => onVotePoll(poll.id, opt.id)}
                                className={`relative w-full text-left rounded-xl border px-3 py-2 overflow-hidden cursor-pointer ${
                                  voted ? 'border-[#0E4DA4] bg-[#F5F8FC]' : 'border-slate-200 bg-white hover:bg-slate-50'
                                }`}
                              >
                                <span
                                  className="absolute inset-y-0 left-0 bg-[#0E4DA4]/10 transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                                <span className="relative flex items-center justify-between gap-2 text-xs">
                                  <span className={`font-semibold ${voted ? 'text-[#0E4DA4]' : 'text-slate-800'}`}>
                                    {voted ? '✓ ' : ''}
                                    {opt.label}
                                  </span>
                                  <span className="text-slate-600 tabular-nums font-medium">
                                    {opt.voterUids.length} ({pct}%)
                                  </span>
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'decisions' && (
            <div className="space-y-4">
              <form
                onSubmit={handleDecisionSubmit}
                className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2"
              >
                <p className="text-xs font-bold text-slate-800">Log a Team Decision</p>
                <input
                  type="text"
                  required
                  value={decTitle}
                  onChange={(e) => setDecTitle(e.target.value)}
                  placeholder="Decision title (e.g., Ship weekly on Fridays)"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
                <input
                  type="text"
                  value={decRationale}
                  onChange={(e) => setDecRationale(e.target.value)}
                  placeholder="Why did we decide this? (optional)"
                  className="w-full h-9 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                />
                <button
                  type="submit"
                  className="w-full h-9 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
                >
                  Save Decision
                </button>
              </form>

              {teamDecisions.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  No decisions logged yet. Record key agreements here so nobody forgets.
                </p>
              ) : (
                <div className="space-y-2">
                  {teamDecisions.map((d) => (
                    <div key={d.id} className="rounded-xl border border-slate-200 p-3 space-y-1">
                      <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        {d.title}
                      </p>
                      {d.rationale && <p className="text-xs text-slate-600">{d.rationale}</p>}
                      <p className="text-[11px] text-slate-400">
                        Decided by {d.decidedByName} · {new Date(d.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
