import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bell,
  Bot,
  CalendarClock,
  Check,
  CheckSquare,
  Clock,
  Eye,
  FileCheck2,
  FileSignature,
  Handshake,
  Hash,
  Lock,
  Megaphone,
  MessageSquare,
  Phone,
  Send,
  ShieldAlert,
  Sparkles,
  Timer,
  Trash2,
  Video,
  Wallet,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { formatTimeShort } from '../lib/chatLogic';
import {
  detectDecisionConflictsLocal,
  detectPromiseCandidate,
  type BusinessPromise,
  type DecisionConflictMatch,
  type DecisionReceipt,
  type PromiseCandidate,
} from '../lib/businessWorkflows';
import type { MessageUrgency } from '../lib/phase2Workflows';
import {
  canDeleteMessageUnderCompliance,
  canMemberPostInChannel,
  countThreadRepliesByParent,
  getAnnouncementReadAnalytics,
  isMemberAccessActive,
  isMessageExpiredByTimer,
  isTeamLiveEventMessage,
  type BotInteractiveButton,
  type ChannelMessage,
  type Workspace,
  type WorkspaceChannel,
  type WorkspaceMember,
} from '../lib/enterpriseLogic';

interface ChannelThreadViewProps {
  workspace: Workspace;
  channel: WorkspaceChannel;
  currentUid: string;
  currentMember: WorkspaceMember | undefined;
  members: WorkspaceMember[];
  messages: ChannelMessage[];
  activeThreadRootId: string | null;
  onBack: () => void;
  onOpenThread: (messageId: string) => void;
  onSendMessage: (body: string, scheduleAtIso?: string, urgency?: MessageUrgency) => void;
  onDeleteMessage: (messageId: string) => { ok: boolean; reason?: string };
  onConvertMessageToTask: (message: ChannelMessage) => void;
  onRequestApprovalForMessage: (message: ChannelMessage) => void;
  onCreateFollowUpReminder: (message: ChannelMessage) => void;
  onBotButtonAction: (btn: BotInteractiveButton) => void;
  onUpdateDisappearingTtl: (ttlSec: number) => void;
  onOpenAiSummary: () => void;
  onStartGroupCall: (callType: 'AUDIO' | 'VIDEO') => void;
  // Strictly additive Phase 1 business workflow props (optional)
  promises?: BusinessPromise[];
  decisions?: DecisionReceipt[];
  onTrackPromise?: (msg: ChannelMessage, candidate: PromiseCandidate | null) => void;
  onConfirmPromise?: (promiseId: string) => void;
  onReschedulePromise?: (promise: BusinessPromise) => void;
  onCreateDecisionFromMessage?: (msg: ChannelMessage) => void;
  onViewDecision?: (decision: DecisionReceipt) => void;
  // Strictly additive Phase 2 props (optional)
  urgencyStatus?: {
    used: number;
    limit: number;
    remaining: number;
    canSendUrgent: boolean;
    resetDate: string;
  };
  onCreateExpenseFromMessage?: (msg: ChannelMessage) => void;
}

const SLASH_HINTS = [
  { cmd: '/task ', desc: 'Create a task from chat' },
  { cmd: '/approve ', desc: 'Start an approval request' },
  { cmd: '/remind ', desc: 'Set a follow-up reminder' },
  { cmd: '/meet ', desc: 'Schedule a channel meeting' },
  { cmd: '/summary', desc: 'Open AI Catch-Up Summary' },
  { cmd: '/help', desc: 'Show bot slash commands' },
];

export function ChannelThreadView({
  workspace,
  channel,
  currentUid,
  currentMember,
  members,
  messages,
  activeThreadRootId,
  onBack,
  onOpenThread,
  onSendMessage,
  onDeleteMessage,
  onConvertMessageToTask,
  onRequestApprovalForMessage,
  onCreateFollowUpReminder,
  onBotButtonAction,
  onUpdateDisappearingTtl,
  onOpenAiSummary,
  onStartGroupCall,
  promises = [],
  decisions = [],
  onTrackPromise,
  onConfirmPromise,
  onReschedulePromise,
  onCreateDecisionFromMessage,
  onViewDecision,
  urgencyStatus,
  onCreateExpenseFromMessage,
}: ChannelThreadViewProps) {
  const [draft, setDraft] = useState('');
  const [selectedUrgency, setSelectedUrgency] = useState<MessageUrgency>('normal');
  const [analyticsMsgId, setAnalyticsMsgId] = useState<string | null>(null);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [dismissedSuggestions, setDismissedSuggestions] = useState<Record<string, boolean>>({});
  const [conflictOverride, setConflictOverride] = useState(false);
  const [remoteConflicts, setRemoteConflicts] = useState<DecisionConflictMatch[]>([]);

  const activeFinalizedDecisions = useMemo(
    () => decisions.filter((d) => d.status === 'finalized'),
    [decisions],
  );

  const localConflicts = useMemo(
    () => detectDecisionConflictsLocal(draft, activeFinalizedDecisions, channel.id),
    [draft, activeFinalizedDecisions, channel.id],
  );

  const activeConflicts = useMemo(() => {
    const map = new Map<string, DecisionConflictMatch>();
    for (const c of [...localConflicts, ...remoteConflicts]) {
      if (!map.has(c.decisionId)) map.set(c.decisionId, c);
    }
    return Array.from(map.values()).slice(0, 2);
  }, [localConflicts, remoteConflicts]);

  // Debounced server Gemini conflict check with silent fallback to deterministic local rules
  useEffect(() => {
    const trimmed = draft.trim();
    if (trimmed.length < 14 || activeFinalizedDecisions.length === 0) {
      setRemoteConflicts([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void fetch('/api/business/conflict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          draftText: trimmed,
          decisions: activeFinalizedDecisions.slice(0, 15).map((d) => ({
            id: d.id,
            title: d.title,
            whatWasDecided: d.whatWasDecided,
          })),
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { conflicts?: DecisionConflictMatch[] } | null) => {
          if (data && Array.isArray(data.conflicts)) {
            setRemoteConflicts(data.conflicts);
          }
        })
        .catch(() => undefined);
    }, 650);
    return () => window.clearTimeout(timer);
  }, [draft, activeFinalizedDecisions]);

  const promiseByMsgId = useMemo(() => {
    const map = new Map<string, BusinessPromise>();
    for (const p of promises) {
      if (p.sourceMessageId && !map.has(p.sourceMessageId)) {
        map.set(p.sourceMessageId, p);
      }
    }
    return map;
  }, [promises]);

  const canPost = canMemberPostInChannel(currentMember, channel);
  const activeMembers = useMemo(
    () => members.filter((m) => isMemberAccessActive(m)),
    [members],
  );

  const rootMessages = useMemo(
    () =>
      messages
        .filter(
          (m) =>
            !m.parentMessageId &&
            !m.deletedAt &&
            !isMessageExpiredByTimer(m.expiresAt) &&
            !isTeamLiveEventMessage(m.body),
        )
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [messages],
  );

  const replyCounts = useMemo(
    () => countThreadRepliesByParent(messages.filter((m) => !isTeamLiveEventMessage(m.body))),
    [messages],
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !canPost) return;

    if (selectedUrgency === 'urgent' && urgencyStatus && !urgencyStatus.canSendUrgent) {
      setNotice({
        ok: false,
        text: `Weekly urgent alert budget used (${urgencyStatus.used}/${urgencyStatus.limit}). Resets Monday (${urgencyStatus.resetDate}). Use Safety Emergency only for real safety issues.`,
      });
      return;
    }

    if (scheduleOpen && scheduleAt) {
      const targetIso = new Date(scheduleAt).toISOString();
      onSendMessage(trimmed, targetIso, selectedUrgency);
      setScheduleAt('');
      setScheduleOpen(false);
      setNotice({ ok: true, text: `Scheduled message for ${new Date(targetIso).toLocaleString()}.` });
    } else {
      onSendMessage(trimmed, undefined, selectedUrgency);
    }
    setDraft('');
    setSelectedUrgency('normal');
    setConflictOverride(false);
    setRemoteConflicts([]);
  };

  const handleDelete = (msgId: string) => {
    const check = canDeleteMessageUnderCompliance(workspace);
    if (!check.allowed) {
      setNotice({ ok: false, text: check.reason || 'Deletion blocked by Legal Hold.' });
      return;
    }
    const res = onDeleteMessage(msgId);
    if (!res.ok && res.reason) {
      setNotice({ ok: false, text: res.reason });
    }
  };

  const showSlashHints = draft.startsWith('/') && !draft.includes(' ');

  return (
    <main className="flex-1 flex flex-col h-full bg-[#F5F8FC] min-w-0 relative animate-chatme-screen-in">
      {/* Header */}
      <header className="min-h-16 px-3 sm:px-5 md:pr-[132px] pt-[env(safe-area-inset-top)] bg-white border-b border-slate-200 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to workspaces"
            className="md:hidden min-w-[44px] min-h-[44px] -ml-2 rounded-xl flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <div className="w-9 h-9 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
            {channel.kind === 'announcement' ? (
              <Megaphone className="w-4 h-4" />
            ) : channel.kind === 'private' ? (
              <Lock className="w-4 h-4" />
            ) : (
              <Hash className="w-4 h-4" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-display text-sm sm:text-base font-bold text-slate-900 truncate">
                #{channel.name}
              </h2>
              <span className="text-[11px] font-medium text-slate-500 capitalize shrink-0">
                {channel.kind}
              </span>
              {workspace.legalHold && (
                <span className="text-[11px] font-semibold text-amber-800 shrink-0">
                  · Legal Hold
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate">
              {workspace.name}
              {(() => {
                const relevantTeams = workspace.teams
                  .filter((t) => !channel.teamId || t.id === channel.teamId)
                  .map((t) => t.name);
                return relevantTeams.length > 0 ? ` · ${relevantTeams.join(', ')}` : '';
              })()}
              {' · '}
              {channel.topic}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <label className="hidden lg:inline-flex items-center gap-1.5 text-xs text-slate-600 mr-1">
            <Timer className="w-3.5 h-3.5 text-[#0E4DA4]" />
            <span className="sr-only">Disappearing message timer</span>
            <select
              aria-label="Channel disappearing message timer"
              value={channel.disappearingTtlSec}
              onChange={(e) => onUpdateDisappearingTtl(Number(e.target.value))}
              className="h-9 px-2 rounded-lg border border-slate-200 bg-[#F5F8FC] text-xs font-medium text-slate-800 focus:outline-none focus:border-[#0E4DA4]"
            >
              <option value={0}>Timer: Off</option>
              <option value={300}>Timer: 5m</option>
              <option value={3600}>Timer: 1h</option>
              <option value={86400}>Timer: 24h</option>
              <option value={604800}>Timer: 7d</option>
            </select>
          </label>

          <button
            type="button"
            onClick={onOpenAiSummary}
            aria-label="AI Catch-Up Summary"
            title="AI Catch-Up Summary"
            className="min-h-[40px] px-2.5 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] hover:bg-[#DCE8FA] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Catch-Up</span>
          </button>

          <button
            type="button"
            onClick={() => onStartGroupCall('AUDIO')}
            aria-label={`Start group voice call in #${channel.name}`}
            title="Group voice call"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#0E4DA4] hover:bg-[#EBF2FC] cursor-pointer"
          >
            <Phone className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onStartGroupCall('VIDEO')}
            aria-label={`Start group video call in #${channel.name}`}
            title="Group video call"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#0E4DA4] hover:bg-[#EBF2FC] cursor-pointer"
          >
            <Video className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Read-only announcement or compliance banner */}
      {channel.kind === 'announcement' && (
        <div className="px-4 py-2 bg-[#EBF2FC] border-b border-[#0E4DA4]/15 text-xs text-[#0E4DA4] flex items-center justify-between gap-2 shrink-0">
          <span>
            Announcement channel · Read-only for standard members and guests, with live read analytics.
          </span>
          <span className="tabular-nums font-semibold shrink-0">
            {activeMembers.length} active members
          </span>
        </div>
      )}

      {notice && (
        <div
          role={notice.ok ? 'status' : 'alert'}
          className={`px-4 py-2.5 border-b text-xs flex items-center justify-between gap-2 shrink-0 ${
            notice.ok
              ? 'bg-[#EBF2FC] border-[#0E4DA4]/20 text-[#0E4DA4]'
              : 'bg-red-50 border-red-200 text-red-800 font-medium'
          }`}
        >
          <span className="flex items-center gap-1.5">
            {!notice.ok && <ShieldAlert className="w-3.5 h-3.5 shrink-0" />}
            {notice.text}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-semibold hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Channel Messages */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-3.5">
        {rootMessages.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-sm font-semibold text-slate-800">Welcome to #{channel.name}</p>
            <p className="text-xs text-slate-500 mt-1">
              Start a discussion, run /task or /meet, or turn any update into an approval.
            </p>
          </div>
        ) : (
          rootMessages.map((msg) => {
            const replyCount = replyCounts[msg.id] || 0;
            const analytics =
              channel.kind === 'announcement'
                ? getAnnouncementReadAnalytics(msg, activeMembers)
                : null;
            const showAnalytics = analyticsMsgId === msg.id;

            return (
              <article
                key={msg.id}
                className={`rounded-2xl bg-white border p-4 shadow-2xs transition-colors ${
                  activeThreadRootId === msg.id
                    ? 'border-[#0E4DA4] ring-1 ring-[#0E4DA4]/20'
                    : 'border-slate-200'
                }`}
              >
                <div className="flex items-start gap-3">
                  {msg.isBot ? (
                    <div className="w-9 h-9 rounded-xl bg-[#0E4DA4] text-white flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4" />
                    </div>
                  ) : (
                    <Avatar name={msg.senderName} size="sm" />
                  )}

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 min-w-0 text-xs">
                        <span className="font-display font-bold text-slate-900 truncate">
                          {msg.senderName}
                        </span>
                        {msg.senderRole && (
                          <span className="text-slate-500 capitalize">
                            · {msg.senderRole}
                          </span>
                        )}
                        {msg.isBot && (
                          <span className="text-[#0E4DA4] font-semibold">· Bot</span>
                        )}
                        {msg.expiresAt && (
                          <span className="text-amber-700 font-medium">· Disappearing</span>
                        )}
                        {msg.urgency === 'urgent' && (
                          <span className="text-amber-800 font-semibold">· Urgent</span>
                        )}
                        {msg.urgency === 'safety' && (
                          <span className="text-rose-700 font-semibold">· Safety emergency</span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 tabular-nums shrink-0">
                        {formatTimeShort(msg.createdAt)}
                      </span>
                    </div>

                    <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-wrap mt-1.5">
                      {msg.body}
                    </p>

                    {/* Bot Interactive Buttons */}
                    {msg.botButtons && msg.botButtons.length > 0 && (
                      <div className="flex flex-wrap gap-2 mt-3">
                        {msg.botButtons.map((btn) => (
                          <button
                            key={btn.id}
                            type="button"
                            onClick={() => onBotButtonAction(btn)}
                            className="min-h-[36px] px-3 rounded-xl border border-[#0E4DA4]/25 bg-[#F5F8FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#EBF2FC] cursor-pointer"
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center flex-wrap gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => onOpenThread(msg.id)}
                        className="min-h-[34px] px-2.5 rounded-lg text-[#0E4DA4] font-semibold hover:bg-[#EBF2FC] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span className="tabular-nums">
                          {replyCount > 0
                            ? `${replyCount} ${replyCount === 1 ? 'reply' : 'replies'} · Thread`
                            : 'Reply in thread'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onConvertMessageToTask(msg)}
                        className="min-h-[34px] px-2.5 rounded-lg text-slate-600 hover:text-[#0E4DA4] hover:bg-slate-100 font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        To Task
                      </button>

                      <button
                        type="button"
                        onClick={() => onRequestApprovalForMessage(msg)}
                        className="min-h-[34px] px-2.5 rounded-lg text-slate-600 hover:text-[#0E4DA4] hover:bg-slate-100 font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" />
                        Approval
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onCreateFollowUpReminder(msg);
                          setNotice({ ok: true, text: 'Follow-up reminder set for 24h if unanswered.' });
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg text-slate-600 hover:text-[#0E4DA4] hover:bg-slate-100 font-medium inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Bell className="w-3.5 h-3.5" />
                        Remind
                      </button>

                      {onTrackPromise && !msg.isBot && !promiseByMsgId.has(msg.id) && (
                        <button
                          type="button"
                          onClick={() =>
                            onTrackPromise(msg, detectPromiseCandidate(msg.body, new Date(msg.createdAt)))
                          }
                          className="min-h-[34px] px-2.5 rounded-lg text-slate-600 hover:text-[#0E4DA4] hover:bg-slate-100 font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Handshake className="w-3.5 h-3.5" />
                          Promise
                        </button>
                      )}

                      {onCreateDecisionFromMessage && !msg.isBot && (
                        <button
                          type="button"
                          onClick={() => onCreateDecisionFromMessage(msg)}
                          className="min-h-[34px] px-2.5 rounded-lg text-slate-600 hover:text-[#0E4DA4] hover:bg-slate-100 font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <FileSignature className="w-3.5 h-3.5" />
                          Decision
                        </button>
                      )}

                      {onCreateExpenseFromMessage && !msg.isBot && (
                        <button
                          type="button"
                          onClick={() => onCreateExpenseFromMessage(msg)}
                          className="min-h-[34px] px-2.5 rounded-lg text-slate-600 hover:text-[#0E4DA4] hover:bg-slate-100 font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          Expense
                        </button>
                      )}

                      {analytics && (
                        <button
                          type="button"
                          onClick={() =>
                            setAnalyticsMsgId((cur) => (cur === msg.id ? null : msg.id))
                          }
                          className="min-h-[34px] px-2.5 rounded-lg text-[#0E4DA4] bg-[#F5F8FC] hover:bg-[#EBF2FC] font-semibold inline-flex items-center gap-1.5 cursor-pointer tabular-nums"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Seen {analytics.seenCount}/{analytics.totalMembers} ({analytics.readRatePct}%)
                        </button>
                      )}

                      {(msg.senderUid === currentUid ||
                        currentMember?.role === 'owner' ||
                        currentMember?.role === 'admin') && (
                        <button
                          type="button"
                          onClick={() => handleDelete(msg.id)}
                          aria-label={`Delete message from ${msg.senderName}`}
                          className="min-h-[34px] px-2 rounded-lg text-slate-400 hover:text-red-700 hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer ml-auto"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      )}
                    </div>

                    {/* Announcement Read Analytics Expander */}
                    {analytics && showAnalytics && (
                      <div className="mt-3 rounded-xl bg-[#F5F8FC] border border-slate-200 p-3 text-xs space-y-1.5">
                        <p className="font-semibold text-slate-800">
                          Read Analytics · <span className="tabular-nums">{analytics.readRatePct}%</span> read
                        </p>
                        <p className="text-slate-600">
                          <span className="font-semibold text-slate-800">Seen by:</span>{' '}
                          {analytics.seenByNames.length > 0 ? analytics.seenByNames.join(', ') : 'None yet'}
                        </p>
                        <p className="text-slate-500">
                          <span className="font-semibold text-slate-700">Not yet seen:</span>{' '}
                          {analytics.unseenNames.length > 0 ? analytics.unseenNames.join(', ') : 'Everyone'}
                        </p>
                      </div>
                    )}

                    {/* Inline Linked Promise Record or Dismissible Suggestion (Additive) */}
                    {(() => {
                      const linkedPromise = promiseByMsgId.get(msg.id);
                      if (linkedPromise) {
                        const isParty =
                          linkedPromise.promiserUid === currentUid ||
                          linkedPromise.requesterUid === currentUid;
                        const myConfirmed =
                          (linkedPromise.promiserUid === currentUid && Boolean(linkedPromise.promiserConfirmedAt)) ||
                          (linkedPromise.requesterUid === currentUid && Boolean(linkedPromise.requesterConfirmedAt));
                        return (
                          <div className="mt-3 rounded-xl bg-[#F5F8FC] border border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2 flex-wrap text-xs">
                            <div className="min-w-0">
                              <p className="font-semibold text-slate-900 truncate">
                                Promise: {linkedPromise.title}
                              </p>
                              <p className="text-slate-500 tabular-nums mt-0.5">
                                {linkedPromise.promiserName} → {linkedPromise.requesterName} · Due {linkedPromise.dueDate} ·{' '}
                                <span className="capitalize">{linkedPromise.status.replace('_', ' ')}</span>
                                {linkedPromise.revisionCount > 0 && ` · ${linkedPromise.revisionCount} rev`}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {onConfirmPromise &&
                                linkedPromise.status === 'pending_confirmation' &&
                                isParty &&
                                !myConfirmed && (
                                  <button
                                    type="button"
                                    onClick={() => onConfirmPromise(linkedPromise.id)}
                                    className="min-h-[34px] px-2.5 rounded-lg bg-[#0E4DA4] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Check className="w-3 h-3" />
                                    Confirm
                                  </button>
                                )}
                              {onReschedulePromise &&
                                (linkedPromise.status === 'pending_confirmation' ||
                                  linkedPromise.status === 'active') &&
                                isParty && (
                                  <button
                                    type="button"
                                    onClick={() => onReschedulePromise(linkedPromise)}
                                    className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <CalendarClock className="w-3 h-3" />
                                    Change date
                                  </button>
                                )}
                            </div>
                          </div>
                        );
                      }

                      if (!onTrackPromise || msg.isBot || dismissedSuggestions[msg.id]) return null;
                      const candidate = detectPromiseCandidate(msg.body, new Date(msg.createdAt));
                      if (!candidate) return null;

                      return (
                        <div className="mt-3 rounded-xl bg-[#F5F8FC] border border-slate-200 px-3 py-2 flex items-center justify-between gap-2 flex-wrap text-xs">
                          <span className="text-slate-700 min-w-0 truncate">
                            Track as a promise?{' '}
                            <strong className="text-slate-900">{candidate.title}</strong> · Due{' '}
                            <span className="tabular-nums">{candidate.dueDate}</span>
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onTrackPromise(msg, candidate)}
                              className="min-h-[32px] px-2.5 rounded-lg bg-[#0E4DA4] text-white font-semibold hover:bg-[#093575] cursor-pointer"
                            >
                              Track promise
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDismissedSuggestions((prev) => ({ ...prev, [msg.id]: true }))
                              }
                              className="min-h-[32px] px-2 text-slate-500 hover:text-slate-800 font-medium cursor-pointer"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Slash command suggestions */}
      {showSlashHints && canPost && (
        <div className="mx-4 mb-2 rounded-2xl bg-white border border-slate-200 shadow-lg p-2 grid grid-cols-1 sm:grid-cols-2 gap-1 shrink-0">
          {SLASH_HINTS.map((item) => (
            <button
              key={item.cmd}
              type="button"
              onClick={() => setDraft(item.cmd)}
              className="px-3 py-2 rounded-xl text-left hover:bg-[#EBF2FC] text-xs flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="font-mono font-semibold text-[#0E4DA4]">{item.cmd.trim()}</span>
              <span className="text-slate-500 truncate">{item.desc}</span>
            </button>
          ))}
        </div>
      )}

      {/* Scheduled message time picker */}
      {scheduleOpen && canPost && (
        <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between gap-3 flex-wrap shrink-0">
          <label htmlFor="channel-schedule-time" className="text-xs font-semibold text-[#0E4DA4]">
            Schedule send for:
          </label>
          <div className="flex items-center gap-2">
            <input
              id="channel-schedule-time"
              type="datetime-local"
              value={scheduleAt}
              onChange={(e) => setScheduleAt(e.target.value)}
              className="h-9 px-2.5 rounded-lg border border-slate-200 text-xs text-slate-900"
            />
            <button
              type="button"
              onClick={() => {
                setScheduleOpen(false);
                setScheduleAt('');
              }}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Decision Conflict Advisory Banner (Non-blocking, Additive) */}
      {activeConflicts.length > 0 && !conflictOverride && canPost && (
        <div
          role="status"
          className="px-4 py-2.5 bg-amber-50 border-t border-amber-200 text-xs text-amber-950 flex items-center justify-between gap-3 flex-wrap shrink-0"
        >
          <span className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span className="min-w-0">
              Possible conflict with signed decision{' '}
              <strong>{activeConflicts[0].decisionTitle}</strong> — {activeConflicts[0].reason}
            </span>
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {onViewDecision && (
              <button
                type="button"
                onClick={() => {
                  const dec = decisions.find((d) => d.id === activeConflicts[0].decisionId);
                  if (dec) onViewDecision(dec);
                }}
                className="font-semibold text-[#0E4DA4] hover:underline cursor-pointer"
              >
                View receipt
              </button>
            )}
            <button
              type="button"
              onClick={() => setConflictOverride(true)}
              className="font-semibold text-amber-900 hover:underline cursor-pointer"
            >
              Send anyway
            </button>
          </div>
        </div>
      )}

      {/* Composer */}
      {!canPost ? (
        <div className="px-4 py-3.5 bg-white border-t border-slate-200 text-xs text-slate-600 text-center shrink-0 safe-pb">
          {!currentMember || !isMemberAccessActive(currentMember)
            ? 'Your workspace guest access has expired. Contact an admin to renew.'
            : 'Only workspace owners, admins, and moderators can post in announcement channels.'}
        </div>
      ) : (
        <div className="bg-white border-t border-slate-200 shrink-0">
          {urgencyStatus && (
            <div className="px-3 sm:px-4 pt-2 flex items-center justify-between gap-2 flex-wrap text-[11px]">
              <div className="flex items-center gap-1.5" role="group" aria-label="Message urgency level">
                {(
                  [
                    { id: 'normal', label: 'Normal' },
                    {
                      id: 'urgent',
                      label: `Urgent (${urgencyStatus.remaining}/${urgencyStatus.limit})`,
                    },
                    { id: 'safety', label: 'Safety' },
                  ] as const
                ).map((opt) => {
                  const active = selectedUrgency === opt.id;
                  const urgentExhausted = opt.id === 'urgent' && !urgencyStatus.canSendUrgent;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSelectedUrgency(opt.id)}
                      className={`min-h-[30px] px-2.5 rounded-lg font-semibold transition-colors cursor-pointer tabular-nums ${
                        active
                          ? opt.id === 'safety'
                            ? 'bg-rose-700 text-white'
                            : opt.id === 'urgent'
                              ? 'bg-amber-600 text-white'
                              : 'bg-[#0E4DA4] text-white'
                          : urgentExhausted
                            ? 'bg-slate-100 text-slate-400 border border-slate-200'
                            : 'bg-[#F5F8FC] text-slate-600 hover:bg-[#EBF2FC]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              {selectedUrgency === 'urgent' && !urgencyStatus.canSendUrgent && (
                <span className="text-amber-800 font-medium">
                  Budget used · resets Monday ({urgencyStatus.resetDate})
                </span>
              )}
              {selectedUrgency === 'safety' && (
                <span className="text-rose-700 font-medium">
                  Safety emergency bypasses weekly quota
                </span>
              )}
            </div>
          )}
          <form
            onSubmit={handleSubmit}
            className="px-3 sm:px-4 py-2.5 sm:py-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] flex items-center gap-2"
          >
          <button
            type="button"
            onClick={() => setScheduleOpen((v) => !v)}
            aria-label="Schedule message send time"
            title="Schedule message"
            className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center cursor-pointer shrink-0 ${
              scheduleOpen
                ? 'bg-[#EBF2FC] border-[#0E4DA4] text-[#0E4DA4]'
                : 'bg-[#F5F8FC] border-slate-200 text-slate-600 hover:text-[#0E4DA4]'
            }`}
          >
            <Clock className="w-4 h-4" />
          </button>

          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label={`Message #${channel.name}`}
            placeholder={`Message #${channel.name} or type /task, /approve, /meet, /remind...`}
            className="flex-1 min-w-0 h-11 px-3.5 rounded-xl bg-[#F5F8FC] border border-slate-200 text-[16px] sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0E4DA4]"
          />

          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label="Send channel message"
            className="min-w-[44px] min-h-[44px] px-4 rounded-xl bg-[#0E4DA4] text-white text-xs sm:text-sm font-semibold hover:bg-[#093575] disabled:opacity-40 inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">
              {scheduleOpen && scheduleAt ? 'Schedule' : 'Send'}
            </span>
          </button>
        </form>
        </div>
      )}
    </main>
  );
}
