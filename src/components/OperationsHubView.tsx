import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Eye,
  EyeOff,
  HelpCircle,
  Inbox,
  Lock,
  Mic,
  Plus,
  Send,
  SunMedium,
  Upload,
} from 'lucide-react';
import type {
  ChannelMessage,
  TaskPriority,
  WorkspaceChannel,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceTask,
} from '../lib/enterpriseLogic';
import type { BusinessPromise, DecisionReceipt } from '../lib/businessWorkflows';
import { formatExpenseAmount, type ExpenseRequest } from '../lib/phase2Workflows';
import {
  buildDailyCloseReport,
  canCompleteRoutineStep,
  getVisibleSilentSubmissions,
  parseVoiceTranscriptRule,
  routeDeskRequestApprover,
  searchCompanyKnowledge,
  VOICE_LANGUAGE_LABELS,
  type CompanyCitation,
  type DeskRequest,
  type DeskRequestKind,
  type RoutineCadence,
  type RoutineTemplate,
  type SilentFirstRound,
  type SupportedVoiceLanguage,
  type VoiceTaskDraft,
} from '../lib/phase4Workflows';

export type OperationsSubSection =
  | 'voice'
  | 'silent'
  | 'daily_close'
  | 'routines'
  | 'desk'
  | 'ask';

interface OperationsHubViewProps {
  currentUid: string;
  currentUserName: string;
  currentRole: WorkspaceRole;
  workspaceId: string;
  members: WorkspaceMember[];
  channels: WorkspaceChannel[];
  channelMessages: Record<string, ChannelMessage[]>;
  tasks: WorkspaceTask[];
  promises: BusinessPromise[];
  decisions: DecisionReceipt[];
  expenses: ExpenseRequest[];
  silentFirstRounds: SilentFirstRound[];
  routines: RoutineTemplate[];
  deskRequests: DeskRequest[];
  onCreateTaskFromVoice: (input: {
    title: string;
    description: string;
    assigneeUid: string;
    assigneeName?: string;
    dueDate: string;
    priority: TaskPriority;
    channelId?: string;
  }) => void;
  onCreateSilentRound: (input: { title: string; prompt: string; requiredUids: string[] }) => void;
  onSubmitSilentView: (
    roundId: string,
    position: 'support' | 'concern' | 'alternative',
    viewText: string,
  ) => void;
  onRevealSilentRound: (roundId: string) => void;
  onPostDailyCloseToChannel: (channelId: string, body: string) => void;
  onCreateRoutine: (input: {
    title: string;
    cadence: RoutineCadence;
    steps: Array<{ label: string; proofRequired: boolean }>;
  }) => void;
  onStartRoutineRun: (routineId: string) => void;
  onUpdateRoutineStep: (
    routineId: string,
    stepId: string,
    nextDone: boolean,
    proofRef?: string,
  ) => void;
  onCreateDeskRequest: (input: {
    kind: DeskRequestKind;
    title: string;
    details: string;
    approverUid: string;
    approverName: string;
  }) => void;
  onDecideDeskRequest: (
    requestId: string,
    status: 'approved' | 'rejected',
    note: string,
  ) => void;
  onJumpToChannel: (channelId: string) => void;
}

const OPS_SECTIONS: Array<{ id: OperationsSubSection; label: string; icon: typeof Mic }> = [
  { id: 'voice', label: 'Voice to Task', icon: Mic },
  { id: 'silent', label: 'Silent First', icon: EyeOff },
  { id: 'daily_close', label: 'Daily Close', icon: SunMedium },
  { id: 'routines', label: 'Routines', icon: ClipboardCheck },
  { id: 'desk', label: 'Request Desk', icon: Inbox },
  { id: 'ask', label: 'Ask Company', icon: HelpCircle },
];

export function OperationsHubView({
  currentUid,
  currentUserName,
  currentRole,
  members,
  channels,
  channelMessages,
  tasks,
  promises,
  decisions,
  expenses,
  silentFirstRounds,
  routines,
  deskRequests,
  onCreateTaskFromVoice,
  onCreateSilentRound,
  onSubmitSilentView,
  onRevealSilentRound,
  onPostDailyCloseToChannel,
  onCreateRoutine,
  onStartRoutineRun,
  onUpdateRoutineStep,
  onCreateDeskRequest,
  onDecideDeskRequest,
  onJumpToChannel,
}: OperationsHubViewProps) {
  const [section, setSection] = useState<OperationsSubSection>('voice');
  const [feedback, setFeedback] = useState<string | null>(null);

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 3200);
  };

  // --- 11. Voice to Task state ---
  const [voiceLang, setVoiceLang] = useState<SupportedVoiceLanguage>('pcm');
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [uploadedAudioName, setUploadedAudioName] = useState<string | null>(null);
  const [voiceParsing, setVoiceParsing] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState<VoiceTaskDraft | null>(null);
  const [voiceModeLabel, setVoiceModeLabel] = useState<string | null>(null);
  const [confirmTitle, setConfirmTitle] = useState('');
  const [confirmOwnerUid, setConfirmOwnerUid] = useState(currentUid);
  const [confirmDueDate, setConfirmDueDate] = useState(() =>
    new Date(Date.now() + 86400_000).toISOString().slice(0, 10),
  );

  // --- 12. Silent First state ---
  const [roundTitle, setRoundTitle] = useState('');
  const [roundPrompt, setRoundPrompt] = useState('');
  const [roundDraftViews, setRoundDraftViews] = useState<
    Record<string, { position: 'support' | 'concern' | 'alternative'; text: string }>
  >({});

  // --- 14. Daily Close state ---
  const [closeChannelId, setCloseChannelId] = useState(channels[0]?.id || '');
  const dailyClose = useMemo(
    () => buildDailyCloseReport({ tasks, promises, expenses }),
    [tasks, promises, expenses],
  );

  // --- 15. Routines state ---
  const [newRoutineTitle, setNewRoutineTitle] = useState('');
  const [newRoutineCadence, setNewRoutineCadence] = useState<RoutineCadence>('daily');
  const [newRoutineStepsText, setNewRoutineStepsText] = useState('');
  const [stepProofDrafts, setStepProofDrafts] = useState<Record<string, string>>({});
  const [stepErrors, setStepErrors] = useState<Record<string, string>>({});

  // --- 16. Request Desk state ---
  const [deskKind, setDeskKind] = useState<DeskRequestKind>('leave');
  const [deskTitle, setDeskTitle] = useState('');
  const [deskDetails, setDeskDetails] = useState('');
  const [deskNotes, setDeskNotes] = useState<Record<string, string>>({});
  const routedApprover = useMemo(
    () => routeDeskRequestApprover(deskKind, members, currentUid),
    [deskKind, members, currentUid],
  );

  // --- 17. Ask the Company state ---
  const [askQuery, setAskQuery] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askResult, setAskResult] = useState<{
    answer: string;
    citations: CompanyCitation[];
    modeLabel: string;
  } | null>(null);

  const handleParseVoice = async (e: FormEvent) => {
    e.preventDefault();
    const clean = voiceTranscript.trim();
    if (!clean) return;
    setVoiceParsing(true);
    const todayIso = new Date().toISOString().slice(0, 10);
    const ruleDraft = parseVoiceTranscriptRule({
      transcript: clean,
      members,
      referenceDate: todayIso,
      preferredLanguage: voiceLang,
    });

    let finalDraft = ruleDraft;
    let modeLabel = 'Local language rules (review before saving)';
    try {
      const resp = await fetch('/api/phase4/voice-to-task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: clean,
          languageHint: voiceLang,
          members: members.map((m) => ({ uid: m.uid, displayName: m.displayName })),
          referenceDate: todayIso,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { mode?: string; draft?: VoiceTaskDraft | null };
        if (data.mode === 'gemini' && data.draft) {
          finalDraft = data.draft;
          modeLabel = 'AI suggestion (confirm before creating)';
        }
      }
    } catch {
      // Offline / fallback keeps deterministic rule draft
    } finally {
      setVoiceParsing(false);
    }

    setVoiceDraft(finalDraft);
    setVoiceModeLabel(modeLabel);
    setConfirmTitle(finalDraft.title);
    setConfirmOwnerUid(finalDraft.suggestedOwnerUid || currentUid);
    setConfirmDueDate(finalDraft.suggestedDueDate);
  };

  const handleConfirmVoiceTask = () => {
    if (!confirmTitle.trim()) return;
    const owner = members.find((m) => m.uid === confirmOwnerUid);
    onCreateTaskFromVoice({
      title: confirmTitle.trim(),
      description: `From ${VOICE_LANGUAGE_LABELS[voiceDraft?.language || voiceLang]} voice note: "${voiceTranscript.trim()}"`,
      assigneeUid: confirmOwnerUid || currentUid,
      assigneeName: owner?.displayName || currentUserName,
      dueDate: confirmDueDate,
      priority: 'medium',
      channelId: channels[0]?.id,
    });
    setVoiceDraft(null);
    setVoiceTranscript('');
    setUploadedAudioName(null);
    flash('Draft task confirmed and added to Tasks.');
  };

  const handleCreateSilent = (e: FormEvent) => {
    e.preventDefault();
    if (!roundTitle.trim() || !roundPrompt.trim()) return;
    const requiredUids = members.filter((m) => m.status === 'active').map((m) => m.uid);
    onCreateSilentRound({
      title: roundTitle.trim(),
      prompt: roundPrompt.trim(),
      requiredUids: requiredUids.length > 0 ? requiredUids : [currentUid],
    });
    setRoundTitle('');
    setRoundPrompt('');
    flash('Silent First round opened. Views stay hidden until reveal.');
  };

  const formatDailyCloseText = () => {
    const lines = [
      `Daily Close — ${dailyClose.dateIso}`,
      `Finished today: ${dailyClose.finishedTasks.length}`,
      ...dailyClose.finishedTasks.slice(0, 5).map((t) => `• ${t.title} (${t.assigneeName})`),
      `Slipped / overdue: ${dailyClose.slippedTasks.length} tasks, ${dailyClose.slippedPromises.length} promises`,
      ...dailyClose.slippedTasks.slice(0, 5).map((t) => `• ${t.title} — due ${t.dueDate} (${t.assigneeName})`),
      `Spent today: ${formatExpenseAmount(dailyClose.spentTotals.NGN, 'NGN')} · ${formatExpenseAmount(dailyClose.spentTotals.USD, 'USD')}`,
      `Attention tomorrow: ${dailyClose.attentionTomorrow.length}`,
      ...dailyClose.attentionTomorrow.slice(0, 5).map((a) => `• ${a.label} (${a.owner}) — ${a.reason}`),
    ];
    return lines.join('\n');
  };

  const handleCopyDailyClose = async () => {
    try {
      await navigator.clipboard.writeText(formatDailyCloseText());
      flash('Daily Close report copied.');
    } catch {
      flash('Select text to copy.');
    }
  };

  const handleCreateRoutine = (e: FormEvent) => {
    e.preventDefault();
    if (!newRoutineTitle.trim()) return;
    const parsedSteps = newRoutineStepsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const proofRequired = line.endsWith('*') || line.toLowerCase().includes('[proof]');
        return {
          label: line.replace(/\*$/, '').replace(/\[proof\]/i, '').trim(),
          proofRequired,
        };
      })
      .filter((s) => s.label.length > 0);
    if (parsedSteps.length === 0) return;
    onCreateRoutine({
      title: newRoutineTitle.trim(),
      cadence: newRoutineCadence,
      steps: parsedSteps,
    });
    setNewRoutineTitle('');
    setNewRoutineStepsText('');
    flash('Routine checklist saved.');
  };

  const handleDeskSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!deskTitle.trim() || !routedApprover) return;
    onCreateDeskRequest({
      kind: deskKind,
      title: deskTitle.trim(),
      details: deskDetails.trim(),
      approverUid: routedApprover.uid,
      approverName: routedApprover.displayName,
    });
    setDeskTitle('');
    setDeskDetails('');
    flash(`Request routed to ${routedApprover.displayName}.`);
  };

  const handleAskSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const q = askQuery.trim();
    if (!q) return;
    setAskLoading(true);
    const localResult = searchCompanyKnowledge({
      query: q,
      viewerUid: currentUid,
      viewerRole: currentRole,
      channels,
      channelMessages,
      decisions,
      promises,
      tasks,
    });
    let answer = localResult.answer;
    let modeLabel = 'Permission-filtered local search';
    if (localResult.citations.length > 0) {
      try {
        const resp = await fetch('/api/phase4/ask-company', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: q,
            snippets: localResult.citations.map((c) => ({
              kind: c.kind,
              id: c.id,
              label: c.label,
              excerpt: c.excerpt,
            })),
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { mode?: string; answer?: string | null };
          if (data.mode === 'gemini' && data.answer) {
            answer = data.answer;
            modeLabel = 'Grounded AI summary (permission-filtered)';
          }
        }
      } catch {
        // Keep local grounded answer
      }
    }
    setAskResult({ answer, citations: localResult.citations, modeLabel });
    setAskLoading(false);
  };

  const isAdmin = currentRole === 'owner' || currentRole === 'admin';

  return (
    <div className="space-y-4 chatme-screen-3d">
      <div className="flex flex-col gap-1">
        <h3 className="font-display text-lg font-bold tracking-tight text-slate-900">
          Operations
        </h3>
        <p className="text-xs text-slate-500">
          Voice notes, blind decisions, daily close reports, checklists, staff requests, and permission-safe Q&amp;A.
        </p>
      </div>

      {/* Horizontal editorial sub-nav */}
      <div
        className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
        role="tablist"
        aria-label="Operations sections"
      >
        {OPS_SECTIONS.map(({ id, label, icon: Icon }) => {
          const active = section === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSection(id)}
              className={`shrink-0 min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border transition-colors chatme-press-3d ${
                active
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role="status"
          className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
          <span>{feedback}</span>
        </div>
      )}

      {/* ---------------- 11. VOICE TO TASK ---------------- */}
      {section === 'voice' && (
        <div className="space-y-4">
          <form
            onSubmit={handleParseVoice}
            className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-slate-900">Turn a voice note into a draft task</div>
              <select
                aria-label="Voice note language"
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value as SupportedVoiceLanguage)}
                className="min-h-[38px] text-xs border border-slate-200 rounded-lg px-2.5 bg-slate-50 text-slate-800"
              >
                {(Object.keys(VOICE_LANGUAGE_LABELS) as SupportedVoiceLanguage[]).map((code) => (
                  <option key={code} value={code}>
                    {VOICE_LANGUAGE_LABELS[code]}
                  </option>
                ))}
              </select>
            </div>

            <label className="flex items-center gap-2 min-h-[44px] px-3 py-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/70 text-xs text-slate-600 cursor-pointer hover:border-slate-400">
              <Upload className="w-4 h-4 text-slate-500 shrink-0" strokeWidth={1.75} />
              <span className="truncate">
                {uploadedAudioName
                  ? `Audio attached: ${uploadedAudioName}`
                  : 'Attach voice note audio (optional — paste or review transcript below)'}
              </span>
              <input
                type="file"
                accept="audio/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  setUploadedAudioName(file ? file.name : null);
                }}
              />
            </label>
            {uploadedAudioName && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                Automatic audio-to-text transcription is not enabled on this server yet. Enter or edit the spoken words below and we will draft the task for you to confirm.
              </p>
            )}

            <textarea
              value={voiceTranscript}
              onChange={(e) => setVoiceTranscript(e.target.value)}
              rows={3}
              placeholder='Example: "Abeg make Tunde send the invoice sharply tomorrow"'
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2.5 focus:outline-none focus:border-slate-400"
            />
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setVoiceLang('pcm');
                  setVoiceTranscript('Abeg make Tunde send the supplier invoice sharply tomorrow');
                }}
                className="text-[11px] text-slate-600 underline underline-offset-2 hover:text-slate-900"
              >
                Try Pidgin sample
              </button>
              <span className="text-slate-300">·</span>
              <button
                type="button"
                onClick={() => {
                  setVoiceLang('ha');
                  setVoiceTranscript('Don Allah turo rahoton gobe');
                }}
                className="text-[11px] text-slate-600 underline underline-offset-2 hover:text-slate-900"
              >
                Hausa
              </button>
              <span className="text-slate-300">·</span>
              <button
                type="button"
                onClick={() => {
                  setVoiceLang('ig');
                  setVoiceTranscript('Biko ziga invoice echi');
                }}
                className="text-[11px] text-slate-600 underline underline-offset-2 hover:text-slate-900"
              >
                Igbo
              </button>
              <span className="text-slate-300">·</span>
              <button
                type="button"
                onClick={() => {
                  setVoiceLang('yo');
                  setVoiceTranscript('E jowo ranse iwe owo ola');
                }}
                className="text-[11px] text-slate-600 underline underline-offset-2 hover:text-slate-900"
              >
                Yoruba
              </button>
            </div>

            <button
              type="submit"
              disabled={!voiceTranscript.trim() || voiceParsing}
              className="min-h-[44px] w-full sm:w-auto px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-50 chatme-press-3d"
            >
              {voiceParsing ? 'Drafting...' : 'Parse draft task'}
            </button>
          </form>

          {voiceDraft && (
            <div className="bg-white border border-emerald-200 rounded-xl p-4 space-y-3 chatme-card-3d">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900">Confirm draft task</h4>
                <span className="text-[11px] text-slate-500 font-mono">
                  {VOICE_LANGUAGE_LABELS[voiceDraft.language]}
                </span>
              </div>
              {voiceModeLabel && (
                <p className="text-[11px] text-slate-500">{voiceModeLabel}</p>
              )}
              <input
                type="text"
                value={confirmTitle}
                onChange={(e) => setConfirmTitle(e.target.value)}
                aria-label="Draft task title"
                className="w-full min-h-[42px] text-sm border border-slate-200 rounded-lg px-3"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <label className="block text-[11px] text-slate-500 space-y-1">
                  <span>Owner</span>
                  <select
                    value={confirmOwnerUid}
                    onChange={(e) => setConfirmOwnerUid(e.target.value)}
                    className="w-full min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white text-slate-800"
                  >
                    {members.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.displayName} ({m.role})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-[11px] text-slate-500 space-y-1">
                  <span>Due date</span>
                  <input
                    type="date"
                    value={confirmDueDate}
                    onChange={(e) => setConfirmDueDate(e.target.value)}
                    className="w-full min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 font-mono text-slate-800"
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleConfirmVoiceTask}
                  className="min-h-[44px] px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 chatme-press-3d"
                >
                  Confirm &amp; create task
                </button>
                <button
                  type="button"
                  onClick={() => setVoiceDraft(null)}
                  className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-xs font-medium hover:bg-slate-50"
                >
                  Discard
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------------- 12. SILENT FIRST ---------------- */}
      {section === 'silent' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateSilent}
            className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
          >
            <div className="text-sm font-semibold text-slate-900">Start a Silent First decision round</div>
            <p className="text-xs text-slate-500">
              Everyone shares their honest view before seeing others&apos;, so senior opinions do not anchor the room.
            </p>
            <input
              type="text"
              value={roundTitle}
              onChange={(e) => setRoundTitle(e.target.value)}
              placeholder="Decision topic (e.g., Launch pricing tier)"
              className="w-full min-h-[42px] text-sm border border-slate-200 rounded-lg px-3"
            />
            <textarea
              value={roundPrompt}
              onChange={(e) => setRoundPrompt(e.target.value)}
              rows={2}
              placeholder="Question for the team to answer independently"
              className="w-full text-sm border border-slate-200 rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              disabled={!roundTitle.trim() || !roundPrompt.trim()}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5 chatme-press-3d"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
              Open blind round
            </button>
          </form>

          {silentFirstRounds.length === 0 ? (
            <div className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl p-6 text-center">
              No Silent First rounds yet. Open one above before a big call.
            </div>
          ) : (
            silentFirstRounds.map((round) => {
              const vis = getVisibleSilentSubmissions(round, currentUid);
              const mySubmission = round.submissions.find((s) => s.uid === currentUid);
              const draft = roundDraftViews[round.id] || { position: 'support' as const, text: '' };
              const canReveal = round.createdByUid === currentUid || isAdmin;
              return (
                <div
                  key={round.id}
                  className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">{round.title}</h4>
                      <p className="text-xs text-slate-600 mt-0.5">{round.prompt}</p>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500 shrink-0 inline-flex items-center gap-1">
                      {vis.revealed ? (
                        <Eye className="w-3.5 h-3.5 text-emerald-700" strokeWidth={1.75} />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-amber-700" strokeWidth={1.75} />
                      )}
                      {vis.revealed ? 'Revealed' : `${round.submissions.length} submitted`}
                    </span>
                  </div>

                  {!vis.revealed && vis.hiddenCount > 0 && (
                    <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                      {vis.hiddenCount} teammate {vis.hiddenCount === 1 ? 'view is' : 'views are'} hidden until everyone submits or the facilitator reveals.
                    </div>
                  )}

                  {!mySubmission && !vis.revealed && (
                    <div className="space-y-2 border-t border-slate-100 pt-3">
                      <select
                        value={draft.position}
                        onChange={(e) =>
                          setRoundDraftViews((prev) => ({
                            ...prev,
                            [round.id]: {
                              ...draft,
                              position: e.target.value as 'support' | 'concern' | 'alternative',
                            },
                          }))
                        }
                        className="min-h-[40px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
                      >
                        <option value="support">Support</option>
                        <option value="concern">Raise concern</option>
                        <option value="alternative">Propose alternative</option>
                      </select>
                      <textarea
                        value={draft.text}
                        onChange={(e) =>
                          setRoundDraftViews((prev) => ({
                            ...prev,
                            [round.id]: { ...draft, text: e.target.value },
                          }))
                        }
                        rows={2}
                        placeholder="Write your independent view..."
                        className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={!draft.text.trim()}
                          onClick={() => {
                            onSubmitSilentView(round.id, draft.position, draft.text.trim());
                            setRoundDraftViews((prev) => ({
                              ...prev,
                              [round.id]: { position: 'support', text: '' },
                            }));
                            flash('Your view was recorded privately.');
                          }}
                          className="min-h-[42px] px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
                        >
                          Submit hidden view
                        </button>
                        {canReveal && (
                          <button
                            type="button"
                            onClick={() => onRevealSilentRound(round.id)}
                            className="min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-300 text-slate-800 text-xs font-medium hover:bg-slate-50"
                          >
                            Reveal all views now
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {mySubmission && !vis.revealed && canReveal && (
                    <div>
                      <button
                        type="button"
                        onClick={() => onRevealSilentRound(round.id)}
                        className="min-h-[42px] px-3.5 py-2 rounded-lg border border-slate-300 text-slate-800 text-xs font-medium hover:bg-slate-50"
                      >
                        Reveal all views now
                      </button>
                    </div>
                  )}

                  {vis.visibleSubmissions.length > 0 && (
                    <div className="space-y-2 border-t border-slate-100 pt-3">
                      {vis.visibleSubmissions.map((sub) => (
                        <div key={sub.uid} className="text-xs border-l-2 border-slate-300 pl-3 py-1">
                          <div className="font-semibold text-slate-900">
                            {sub.displayName}{' '}
                            <span className="font-normal text-slate-500">· {sub.position}</span>
                          </div>
                          <p className="text-slate-700 mt-0.5">{sub.viewText}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ---------------- 14. DAILY CLOSE ---------------- */}
      {section === 'daily_close' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="bg-white border border-slate-200/80 rounded-xl p-3 chatme-card-3d">
              <div className="text-[11px] text-slate-500">Finished today</div>
              <div className="text-xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                {dailyClose.finishedTasks.length}
              </div>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-xl p-3 chatme-card-3d">
              <div className="text-[11px] text-slate-500">Slipped</div>
              <div className="text-xl font-bold font-mono tabular-nums text-rose-700 mt-1">
                {dailyClose.slippedTasks.length + dailyClose.slippedPromises.length}
              </div>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-xl p-3 chatme-card-3d">
              <div className="text-[11px] text-slate-500">Spent (NGN)</div>
              <div className="text-sm font-bold font-mono tabular-nums text-slate-900 mt-1.5">
                {formatExpenseAmount(dailyClose.spentTotals.NGN, 'NGN')}
              </div>
            </div>
            <div className="bg-white border border-slate-200/80 rounded-xl p-3 chatme-card-3d">
              <div className="text-[11px] text-slate-500">Watch tomorrow</div>
              <div className="text-xl font-bold font-mono tabular-nums text-amber-700 mt-1">
                {dailyClose.attentionTomorrow.length}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-sm font-semibold text-slate-900 font-mono">
                {dailyClose.dateIso} Close Brief
              </h4>
              <span className="text-[11px] font-mono text-slate-500">
                USD {formatExpenseAmount(dailyClose.spentTotals.USD, 'USD')}
              </span>
            </div>

            {dailyClose.slippedTasks.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                  Slipped tasks
                </div>
                {dailyClose.slippedTasks.map((t) => (
                  <div key={t.id} className="text-xs text-slate-700 flex justify-between gap-2">
                    <span className="truncate">{t.title}</span>
                    <span className="font-mono text-slate-500 shrink-0">{t.dueDate}</span>
                  </div>
                ))}
              </div>
            )}

            {dailyClose.attentionTomorrow.length > 0 && (
              <div className="space-y-1">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                  Attention tomorrow
                </div>
                {dailyClose.attentionTomorrow.map((a, idx) => (
                  <div key={idx} className="text-xs text-slate-700">
                    <span className="font-medium">{a.label}</span> — {a.owner} ({a.reason})
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={handleCopyDailyClose}
                className="min-h-[44px] px-3.5 py-2 rounded-lg border border-slate-300 text-slate-800 text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-slate-50"
              >
                <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                Copy report
              </button>
              <div className="flex flex-1 gap-2">
                <select
                  aria-label="Channel for daily close report"
                  value={closeChannelId}
                  onChange={(e) => setCloseChannelId(e.target.value)}
                  className="flex-1 min-h-[44px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
                >
                  {channels.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!closeChannelId}
                  onClick={() => {
                    if (!closeChannelId) return;
                    onPostDailyCloseToChannel(closeChannelId, formatDailyCloseText());
                    flash('Daily Close posted to channel.');
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Post
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 15. ROUTINE RUNS ---------------- */}
      {section === 'routines' && (
        <div className="space-y-4">
          {routines.map((routine) => (
            <div
              key={routine.id}
              className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">{routine.title}</h4>
                  <p className="text-[11px] text-slate-500 capitalize">
                    {routine.cadence} · {routine.steps.length} steps
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onStartRoutineRun(routine.id);
                    flash(`Started run for ${routine.title}.`);
                  }}
                  className="min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold shrink-0"
                >
                  {routine.activeRun ? 'Restart run' : 'Start run'}
                </button>
              </div>

              {routine.activeRun ? (
                <div className="space-y-2.5 border-t border-slate-100 pt-3">
                  {routine.activeRun.map((step) => {
                    const key = `${routine.id}:${step.id}`;
                    const proofVal = stepProofDrafts[key] ?? step.proofRef ?? '';
                    const err = stepErrors[key];
                    return (
                      <div key={step.id} className="space-y-1.5">
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={step.done}
                            onChange={(e) => {
                              const nextDone = e.target.checked;
                              const check = canCompleteRoutineStep(
                                { proofRequired: step.proofRequired, proofRef: proofVal },
                                nextDone,
                              );
                              if (!check.ok) {
                                setStepErrors((prev) => ({
                                  ...prev,
                                  [key]: check.error || 'Proof required.',
                                }));
                                return;
                              }
                              setStepErrors((prev) => {
                                const copy = { ...prev };
                                delete copy[key];
                                return copy;
                              });
                              onUpdateRoutineStep(routine.id, step.id, nextDone, proofVal);
                            }}
                            className="mt-0.5 w-4 h-4 accent-slate-900"
                          />
                          <div className="text-xs flex-1">
                            <span className={step.done ? 'line-through text-slate-400' : 'text-slate-800'}>
                              {step.label}
                            </span>
                            {step.proofRequired && (
                              <span className="ml-1.5 text-[10px] font-mono text-amber-700">
                                Proof required
                              </span>
                            )}
                          </div>
                        </label>
                        {step.proofRequired && (
                          <input
                            type="text"
                            value={proofVal}
                            onChange={(e) =>
                              setStepProofDrafts((prev) => ({ ...prev, [key]: e.target.value }))
                            }
                            placeholder="Receipt link, photo ref, or sign-off note"
                            className="w-full min-h-[38px] text-xs border border-slate-200 rounded-lg px-2.5 ml-6 max-w-[calc(100%-1.5rem)]"
                          />
                        )}
                        {err && <p className="text-[11px] text-rose-700 ml-6">{err}</p>}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <ul className="text-xs text-slate-600 space-y-1 border-t border-slate-100 pt-2">
                  {routine.steps.map((s) => (
                    <li key={s.id}>
                      • {s.label}
                      {s.proofRequired ? ' (proof required)' : ''}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          <form
            onSubmit={handleCreateRoutine}
            className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3"
          >
            <div className="text-sm font-semibold text-slate-900">Create custom routine</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={newRoutineTitle}
                onChange={(e) => setNewRoutineTitle(e.target.value)}
                placeholder="Routine title"
                className="sm:col-span-2 min-h-[42px] text-xs border border-slate-200 rounded-lg px-3"
              />
              <select
                value={newRoutineCadence}
                onChange={(e) => setNewRoutineCadence(e.target.value as RoutineCadence)}
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>
            <textarea
              value={newRoutineStepsText}
              onChange={(e) => setNewRoutineStepsText(e.target.value)}
              rows={3}
              placeholder="One step per line. Add * at the end if proof is required."
              className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              disabled={!newRoutineTitle.trim() || !newRoutineStepsText.trim()}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-slate-300 text-slate-900 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50"
            >
              Save routine template
            </button>
          </form>
        </div>
      )}

      {/* ---------------- 16. REQUEST DESK ---------------- */}
      {section === 'desk' && (
        <div className="space-y-4">
          <form
            onSubmit={handleDeskSubmit}
            className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
          >
            <div className="text-sm font-semibold text-slate-900">Submit staff request</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                aria-label="Request category"
                value={deskKind}
                onChange={(e) => setDeskKind(e.target.value as DeskRequestKind)}
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
              >
                <option value="leave">Leave</option>
                <option value="supplies">Supplies</option>
                <option value="repairs">Repairs</option>
              </select>
              <input
                type="text"
                value={deskTitle}
                onChange={(e) => setDeskTitle(e.target.value)}
                placeholder="Short request title"
                className="sm:col-span-2 min-h-[42px] text-xs border border-slate-200 rounded-lg px-3"
              />
            </div>
            <textarea
              value={deskDetails}
              onChange={(e) => setDeskDetails(e.target.value)}
              rows={2}
              placeholder="Dates, quantities, or repair details"
              className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">
                Routes to: <strong className="text-slate-800">{routedApprover?.displayName || 'Workspace Owner'}</strong>
              </span>
              <button
                type="submit"
                disabled={!deskTitle.trim() || !routedApprover}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
              >
                Send request
              </button>
            </div>
          </form>

          {deskRequests.length === 0 ? (
            <div className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl p-6 text-center">
              No leave, supplies, or repair requests yet.
            </div>
          ) : (
            deskRequests.map((req) => {
              const canDecide =
                req.status === 'pending' && (req.approverUid === currentUid || isAdmin);
              return (
                <div
                  key={req.id}
                  className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2 chatme-card-3d"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{req.title}</div>
                      <div className="text-[11px] text-slate-500 capitalize">
                        {req.kind} · {req.requesterName} → {req.approverName}
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-mono capitalize ${
                        req.status === 'approved'
                          ? 'text-emerald-700'
                          : req.status === 'rejected'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {req.status}
                    </span>
                  </div>
                  {req.details && <p className="text-xs text-slate-700">{req.details}</p>}
                  {req.decisionNote && (
                    <p className="text-[11px] text-slate-500 italic">Note: {req.decisionNote}</p>
                  )}
                  {canDecide && (
                    <div className="space-y-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        value={deskNotes[req.id] || ''}
                        onChange={(e) =>
                          setDeskNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Optional decision note"
                        className="w-full min-h-[38px] text-xs border border-slate-200 rounded-lg px-2.5"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onDecideDeskRequest(req.id, 'approved', deskNotes[req.id] || '')}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => onDecideDeskRequest(req.id, 'rejected', deskNotes[req.id] || '')}
                          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ---------------- 17. ASK THE COMPANY ---------------- */}
      {section === 'ask' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAskSubmit}
            className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
          >
            <div className="text-sm font-semibold text-slate-900">Ask the Company</div>
            <p className="text-xs text-slate-500">
              Searches messages, decisions, promises, and tasks strictly limited to channels you have permission to see.
            </p>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={askQuery}
                onChange={(e) => setAskQuery(e.target.value)}
                placeholder='e.g. "What did we agree with the supplier?"'
                className="flex-1 min-h-[44px] text-sm border border-slate-200 rounded-lg px-3"
              />
              <button
                type="submit"
                disabled={!askQuery.trim() || askLoading}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
              >
                {askLoading ? 'Searching...' : 'Ask'}
              </button>
            </div>
          </form>

          {askResult && (
            <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d">
              <div className="text-[11px] font-mono text-slate-500">{askResult.modeLabel}</div>
              <p className="text-sm text-slate-900 leading-relaxed">{askResult.answer}</p>
              {askResult.citations.length > 0 && (
                <div className="space-y-2 border-t border-slate-100 pt-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Sources
                  </div>
                  {askResult.citations.map((cite) => (
                    <button
                      key={`${cite.kind}-${cite.id}`}
                      type="button"
                      onClick={() => cite.channelId && onJumpToChannel(cite.channelId)}
                      className="w-full text-left p-2.5 rounded-lg border border-slate-200 hover:border-slate-300 hover:bg-slate-50 transition-colors"
                    >
                      <div className="text-xs font-semibold text-slate-900">{cite.label}</div>
                      <div className="text-xs text-slate-600 line-clamp-2 mt-0.5">{cite.excerpt}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
