import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Bug,
  CalendarClock,
  CheckCircle2,
  ExternalLink,
  FileWarning,
  GitBranch,
  HelpCircle,
  Receipt,
  Rocket,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import type {
  ChannelMessage,
  SharedDocument,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceTask,
} from '../lib/enterpriseLogic';
import type { BusinessPromise, DecisionReceipt, ProofSubmission } from '../lib/businessWorkflows';
import { formatExpenseAmount, type ExpenseCurrency } from '../lib/phase2Workflows';
import {
  buildInvoiceFromMilestone,
  buildNewHireBrief,
  evaluateLivingDocs,
  evaluateScopeChangeRule,
  forecastTaskDeadlines,
  generateIncidentFollowUpDraft,
  type BugReportItem,
  type IncidentRoom,
  type MilestoneInvoice,
  type ReleaseRoom,
  type ScopeChangeRequest,
  type ShipLink,
  type ShipStage,
} from '../lib/phase4Workflows';

export type EngineeringSubSection =
  | 'ship'
  | 'living_docs'
  | 'scope'
  | 'invoices'
  | 'forecast'
  | 'bugs'
  | 'releases'
  | 'incidents'
  | 'onboarding';

const ENG_SECTIONS: Array<{ id: EngineeringSubSection; label: string; icon: typeof GitBranch }> = [
  { id: 'ship', label: 'Chat to Ship', icon: GitBranch },
  { id: 'living_docs', label: 'Living Docs', icon: FileWarning },
  { id: 'scope', label: 'Scope Guard', icon: ShieldAlert },
  { id: 'invoices', label: 'Invoices', icon: Receipt },
  { id: 'forecast', label: 'Forecast', icon: CalendarClock },
  { id: 'bugs', label: 'Bug Loop', icon: Bug },
  { id: 'releases', label: 'Releases', icon: Rocket },
  { id: 'incidents', label: 'Incidents', icon: AlertTriangle },
  { id: 'onboarding', label: 'New Hire', icon: Users },
];

const SHIP_STAGES: ShipStage[] = ['backlog', 'branch', 'pr_open', 'in_review', 'deployed'];

interface EngineeringHubViewProps {
  currentUid: string;
  currentUserName: string;
  currentRole: WorkspaceRole;
  workspaceId: string;
  members: WorkspaceMember[];
  tasks: WorkspaceTask[];
  promises: BusinessPromise[];
  decisions: DecisionReceipt[];
  documents: SharedDocument[];
  proofSubmissionsByTaskId: Record<string, ProofSubmission[]>;
  shipLinksByTaskId: Record<string, ShipLink>;
  reviewedDocsAt: Record<string, string>;
  scopeChanges: ScopeChangeRequest[];
  invoices: MilestoneInvoice[];
  bugReports: BugReportItem[];
  releaseRooms: ReleaseRoom[];
  incidentRooms: IncidentRoom[];
  onSaveShipLink: (link: ShipLink) => void;
  onOpenWhy: (task: WorkspaceTask) => void;
  onMarkDocReviewed: (docId: string) => void;
  onCreateScopeChange: (req: ScopeChangeRequest) => void;
  onDecideScopeChange: (id: string, status: 'approved' | 'declined') => void;
  onCreateInvoice: (invoice: MilestoneInvoice) => void;
  onUpdateInvoiceStatus: (id: string, status: MilestoneInvoice['status']) => void;
  onCreateBugReport: (input: {
    title: string;
    customerName: string;
    customerContact: string;
    complaintExcerpt: string;
    severity: BugReportItem['severity'];
  }) => void;
  onUpdateBugStatus: (
    id: string,
    status: BugReportItem['status'],
    linkedPrUrl?: string,
  ) => void;
  onNotifyBugCustomer: (id: string) => void;
  onCreateReleaseRoom: (input: {
    version: string;
    title: string;
    targetDate: string;
    rollbackPlan: string;
  }) => void;
  onToggleReleaseChecklist: (releaseId: string, itemId: string) => void;
  onSignOffRelease: (releaseId: string, roleLabel: string) => void;
  onUpdateReleaseStatus: (releaseId: string, status: ReleaseRoom['status']) => void;
  onUpdateReleaseRollback: (releaseId: string, rollbackPlan: string) => void;
  onCreateIncidentRoom: (input: { title: string; severity: IncidentRoom['severity'] }) => void;
  onAddIncidentEvent: (incidentId: string, text: string) => void;
  onUpdateIncidentStatus: (incidentId: string, status: IncidentRoom['status']) => void;
  onSaveIncidentReport: (incidentId: string, report: string) => void;
}

export function EngineeringHubView({
  currentUid,
  currentUserName,
  currentRole,
  workspaceId,
  members,
  tasks,
  promises,
  decisions,
  documents,
  proofSubmissionsByTaskId,
  shipLinksByTaskId,
  reviewedDocsAt,
  scopeChanges,
  invoices,
  bugReports,
  releaseRooms,
  incidentRooms,
  onSaveShipLink,
  onOpenWhy,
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
}: EngineeringHubViewProps) {
  const [section, setSection] = useState<EngineeringSubSection>('ship');
  const [feedback, setFeedback] = useState<string | null>(null);
  const isAdmin = currentRole === 'owner' || currentRole === 'admin';

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 3200);
  };

  // --- Tech 1: Chat to Ship ---
  const [shipTaskId, setShipTaskId] = useState(tasks[0]?.id || '');
  const [branchDraft, setBranchDraft] = useState('');
  const [prNumberDraft, setPrNumberDraft] = useState('');
  const [prUrlDraft, setPrUrlDraft] = useState('');
  const [envDraft, setEnvDraft] = useState<ShipLink['environment']>('staging');
  const [stageDraft, setStageDraft] = useState<ShipStage>('branch');
  const [shipDecisionId, setShipDecisionId] = useState('');

  // --- Tech 3: Living Docs ---
  const docFlags = useMemo(
    () =>
      evaluateLivingDocs({
        documents,
        decisions,
        shipLinks: Object.values(shipLinksByTaskId),
        reviewedAtByDocId: reviewedDocsAt,
      }),
    [documents, decisions, shipLinksByTaskId, reviewedDocsAt],
  );

  // --- Tech 4: Scope Guard ---
  const [scopeClient, setScopeClient] = useState('');
  const [agreedScope, setAgreedScope] = useState('');
  const [clientRequestText, setClientRequestText] = useState('');
  const [scopeCurrency, setScopeCurrency] = useState<ExpenseCurrency>('NGN');
  const [scopeAnalyzing, setScopeAnalyzing] = useState(false);

  // --- Tech 5: Ship to Invoice ---
  const [invTaskId, setInvTaskId] = useState(tasks[0]?.id || '');
  const [invClientName, setInvClientName] = useState('');
  const [invAmountMajor, setInvAmountMajor] = useState('');
  const [invCurrency, setInvCurrency] = useState<ExpenseCurrency>('NGN');

  // --- Tech 6: Honest Deadlines ---
  const forecasts = useMemo(
    () => forecastTaskDeadlines({ tasks, promises }),
    [tasks, promises],
  );

  // --- Tech 7: Bug Loop ---
  const [bugTitle, setBugTitle] = useState('');
  const [bugCustomer, setBugCustomer] = useState('');
  const [bugContact, setBugContact] = useState('');
  const [bugExcerpt, setBugExcerpt] = useState('');
  const [bugSeverity, setBugSeverity] = useState<BugReportItem['severity']>('medium');
  const [bugPrDrafts, setBugPrDrafts] = useState<Record<string, string>>({});

  // --- Tech 8: Release Room ---
  const [relVersion, setRelVersion] = useState('');
  const [relTitle, setRelTitle] = useState('');
  const [relDate, setRelDate] = useState(() =>
    new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
  );
  const [relRollback, setRelRollback] = useState('Revert deployment tag and restore previous config snapshot.');

  // --- Tech 9: Incident Room ---
  const [incTitle, setIncTitle] = useState('');
  const [incSeverity, setIncSeverity] = useState<IncidentRoom['severity']>('sev2');
  const [incEventDrafts, setIncEventDrafts] = useState<Record<string, string>>({});
  const [incReportLoadingId, setIncReportLoadingId] = useState<string | null>(null);

  // --- Tech 10: New Hire Replay ---
  const newHireBrief = useMemo(
    () => buildNewHireBrief({ members, decisions, tasks, documents }),
    [members, decisions, tasks, documents],
  );

  const handleSaveShip = (e: FormEvent) => {
    e.preventDefault();
    const targetId = shipTaskId || tasks[0]?.id;
    if (!targetId) return;
    onSaveShipLink({
      taskId: targetId,
      branchName: branchDraft.trim(),
      prNumber: prNumberDraft.trim(),
      prUrl: prUrlDraft.trim(),
      environment: envDraft,
      stage: stageDraft,
      decisionId: shipDecisionId || undefined,
      sourceMessageId: tasks.find((t) => t.id === targetId)?.sourceMessageId,
      updatedAt: new Date().toISOString(),
    });
    setBranchDraft('');
    setPrNumberDraft('');
    setPrUrlDraft('');
    flash('Delivery timeline updated.');
  };

  const handleAnalyzeScope = async (e: FormEvent) => {
    e.preventDefault();
    if (!scopeClient.trim() || !agreedScope.trim() || !clientRequestText.trim()) return;
    setScopeAnalyzing(true);
    let assessment = evaluateScopeChangeRule({
      agreedScope: agreedScope.trim(),
      requestText: clientRequestText.trim(),
      currency: scopeCurrency,
    });
    try {
      const resp = await fetch('/api/phase4/scope-guard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agreedScope: agreedScope.trim(),
          requestText: clientRequestText.trim(),
          currency: scopeCurrency,
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          mode?: string;
          assessment?: typeof assessment | null;
        };
        if (data.mode === 'gemini' && data.assessment) {
          assessment = data.assessment;
        }
      }
    } catch {
      // Offline fallback uses deterministic rule estimate
    } finally {
      setScopeAnalyzing(false);
    }

    onCreateScopeChange({
      id: `scope_${Date.now()}`,
      workspaceId,
      clientName: scopeClient.trim(),
      agreedScope: agreedScope.trim(),
      requestText: clientRequestText.trim(),
      isOutOfScope: assessment.isOutOfScope,
      reason: assessment.reason,
      extraDays: assessment.extraDays,
      extraCostMinor: assessment.extraCostMinor,
      currency: scopeCurrency,
      status: 'pending_approval',
      createdByUid: currentUid,
      createdAt: new Date().toISOString(),
    });
    setClientRequestText('');
    flash('Scope assessment ready for human approval.');
  };

  const handleCreateInvoice = (e: FormEvent) => {
    e.preventDefault();
    const task = tasks.find((t) => t.id === (invTaskId || tasks[0]?.id));
    const major = Number(invAmountMajor);
    if (!task || !invClientName.trim() || Number.isNaN(major) || major <= 0) return;
    const invoice = buildInvoiceFromMilestone({
      id: `inv_${Date.now()}`,
      invoiceSequence: invoices.length + 1,
      workspaceId,
      clientName: invClientName.trim(),
      task,
      proofs: proofSubmissionsByTaskId[task.id] || [],
      amountMinor: Math.round(major * 100),
      currency: invCurrency,
      nowIso: new Date().toISOString(),
    });
    onCreateInvoice(invoice);
    setInvAmountMajor('');
    flash(`${invoice.invoiceNumber} drafted with proof attached.`);
  };

  const handleDraftIncidentReport = async (room: IncidentRoom) => {
    setIncReportLoadingId(room.id);
    let report = generateIncidentFollowUpDraft(room);
    try {
      const resp = await fetch('/api/phase4/incident-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: room.title,
          severity: room.severity,
          status: room.status,
          commanderName: room.commanderName,
          events: room.events.map((ev) => ({
            timestamp: ev.timestamp,
            authorName: ev.authorName,
            text: ev.text,
          })),
        }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { mode?: string; report?: string | null };
        if (data.mode === 'gemini' && data.report) {
          report = data.report;
        }
      }
    } catch {
      // Local draft fallback
    } finally {
      setIncReportLoadingId(null);
    }
    onSaveIncidentReport(room.id, report);
    flash('Follow-up report drafted for review.');
  };

  return (
    <div className="space-y-4 chatme-screen-3d">
      <div className="flex flex-col gap-1">
        <h3 className="font-display text-lg font-bold tracking-tight text-slate-900">
          Engineering &amp; Delivery
        </h3>
        <p className="text-xs text-slate-500">
          Ship timelines, decision context, living docs, scope checks, invoices, forecasts, bugs, releases, incidents, and onboarding.
        </p>
      </div>

      <div
        className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1"
        role="tablist"
        aria-label="Engineering sections"
      >
        {ENG_SECTIONS.map(({ id, label, icon: Icon }) => {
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

      {/* ---------------- TECH 1 & 2: CHAT TO SHIP + WHY ---------------- */}
      {section === 'ship' && (
        <div className="space-y-4">
          <form
            onSubmit={handleSaveShip}
            className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
          >
            <div className="text-sm font-semibold text-slate-900">Link task to branch &amp; pull request</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                aria-label="Task to link"
                value={shipTaskId || tasks[0]?.id || ''}
                onChange={(e) => setShipTaskId(e.target.value)}
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
              >
                {tasks.length === 0 ? (
                  <option value="">No tasks yet</option>
                ) : (
                  tasks.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))
                )}
              </select>
              <input
                type="text"
                value={branchDraft}
                onChange={(e) => setBranchDraft(e.target.value)}
                placeholder="Branch (e.g. feat/checkout-v2)"
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-3 font-mono"
              />
              <input
                type="text"
                value={prNumberDraft}
                onChange={(e) => setPrNumberDraft(e.target.value)}
                placeholder="PR # (e.g. 142)"
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-3 font-mono"
              />
              <input
                type="url"
                value={prUrlDraft}
                onChange={(e) => setPrUrlDraft(e.target.value)}
                placeholder="PR URL (https://...)"
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-3"
              />
              <select
                value={envDraft}
                onChange={(e) => setEnvDraft(e.target.value as ShipLink['environment'])}
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
              >
                <option value="dev">Dev</option>
                <option value="staging">Staging</option>
                <option value="production">Production</option>
              </select>
              <select
                value={stageDraft}
                onChange={(e) => setStageDraft(e.target.value as ShipStage)}
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
              >
                {SHIP_STAGES.map((st) => (
                  <option key={st} value={st}>
                    Stage: {st.replace('_', ' ')}
                  </option>
                ))}
              </select>
            </div>
            {decisions.length > 0 && (
              <select
                aria-label="Linked decision receipt"
                value={shipDecisionId}
                onChange={(e) => setShipDecisionId(e.target.value)}
                className="w-full min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
              >
                <option value="">Optional: link originating decision receipt</option>
                {decisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            )}
            <button
              type="submit"
              disabled={tasks.length === 0}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
            >
              Save delivery link
            </button>
          </form>

          {tasks.length === 0 ? (
            <div className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl p-6 text-center">
              Create a task first to follow its branch, PR, and deployment timeline.
            </div>
          ) : (
            <div className="space-y-2.5">
              {tasks.map((task) => {
                const link = shipLinksByTaskId[task.id];
                const activeIdx = link ? SHIP_STAGES.indexOf(link.stage) : 0;
                return (
                  <div
                    key={task.id}
                    className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2.5 chatme-card-3d"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{task.title}</div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {link?.branchName || 'No branch linked'}
                          {link?.prNumber ? ` · PR #${link.prNumber}` : ''}
                          {link ? ` · ${link.environment}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenWhy(task)}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1 shrink-0"
                      >
                        <HelpCircle className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Why
                      </button>
                    </div>
                    <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                      {SHIP_STAGES.map((st, idx) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            onSaveShipLink({
                              taskId: task.id,
                              branchName: link?.branchName || '',
                              prNumber: link?.prNumber || '',
                              prUrl: link?.prUrl || '',
                              environment: link?.environment || 'staging',
                              stage: st,
                              decisionId: link?.decisionId,
                              sourceMessageId: link?.sourceMessageId || task.sourceMessageId,
                              updatedAt: new Date().toISOString(),
                            })
                          }
                          className={`text-[10px] font-mono px-2 py-1 rounded border shrink-0 transition-colors ${
                            idx <= activeIdx
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-500 border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </button>
                      ))}
                      {link?.prUrl && (
                        <a
                          href={link.prUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-auto text-[11px] text-slate-700 hover:text-slate-900 inline-flex items-center gap-1 shrink-0"
                        >
                          PR <ExternalLink className="w-3 h-3" strokeWidth={1.75} />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ---------------- TECH 3: LIVING DOCS ---------------- */}
      {section === 'living_docs' && (
        <div className="space-y-2.5">
          {documents.length === 0 ? (
            <div className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl p-6 text-center">
              No shared documents uploaded yet.
            </div>
          ) : (
            documents.map((doc) => {
              const flag = docFlags.find((f) => f.docId === doc.id);
              return (
                <div
                  key={doc.id}
                  className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2 chatme-card-3d"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">{doc.title}</div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {doc.fileName} · v{doc.currentVersion}
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-mono shrink-0 ${
                        flag?.stale ? 'text-amber-700 font-semibold' : 'text-emerald-700'
                      }`}
                    >
                      {flag?.stale ? 'Possibly outdated' : 'Current'}
                    </span>
                  </div>
                  {flag?.stale && (
                    <ul className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 space-y-1">
                      {flag.reasons.map((r, i) => (
                        <li key={i}>• {r}</li>
                      ))}
                    </ul>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-400 font-mono">
                      Last reviewed {(reviewedDocsAt[doc.id] || doc.updatedAt).slice(0, 10)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onMarkDocReviewed(doc.id);
                        flash(`Marked "${doc.title}" as reviewed.`);
                      }}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      Mark reviewed
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* ---------------- TECH 4: SCOPE GUARD ---------------- */}
      {section === 'scope' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAnalyzeScope}
            className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
          >
            <div className="text-sm font-semibold text-slate-900">Check a client request against agreed scope</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={scopeClient}
                onChange={(e) => setScopeClient(e.target.value)}
                placeholder="Client name"
                className="sm:col-span-2 min-h-[42px] text-xs border border-slate-200 rounded-lg px-3"
              />
              <select
                value={scopeCurrency}
                onChange={(e) => setScopeCurrency(e.target.value as ExpenseCurrency)}
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
              >
                <option value="NGN">NGN (₦)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
            <textarea
              value={agreedScope}
              onChange={(e) => setAgreedScope(e.target.value)}
              rows={2}
              placeholder="Agreed baseline scope (e.g. Web checkout page and receipt PDF)"
              className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2"
            />
            <textarea
              value={clientRequestText}
              onChange={(e) => setClientRequestText(e.target.value)}
              rows={2}
              placeholder="New client request (e.g. Can you also add a separate mobile app and admin portal?)"
              className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              disabled={!scopeClient.trim() || !agreedScope.trim() || !clientRequestText.trim() || scopeAnalyzing}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
            >
              {scopeAnalyzing ? 'Analyzing...' : 'Analyze scope change'}
            </button>
          </form>

          {scopeChanges.map((sc) => (
            <div
              key={sc.id}
              className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2 chatme-card-3d"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{sc.clientName}</div>
                  <div className="text-[11px] font-mono text-slate-500">
                    {sc.isOutOfScope ? 'Out of scope' : 'Within scope'} · +{sc.extraDays}d ·{' '}
                    {formatExpenseAmount(sc.extraCostMinor, sc.currency)}
                  </div>
                </div>
                <span className="text-[11px] font-mono capitalize text-slate-600">
                  {sc.status.replace('_', ' ')}
                </span>
              </div>
              <p className="text-xs text-slate-700">{sc.requestText}</p>
              <p className="text-[11px] text-slate-500">{sc.reason}</p>
              {sc.status === 'pending_approval' && isAdmin && (
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onDecideScopeChange(sc.id, 'approved')}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Approve change order
                  </button>
                  <button
                    type="button"
                    onClick={() => onDecideScopeChange(sc.id, 'declined')}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700 text-xs font-semibold"
                  >
                    Decline
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ---------------- TECH 5: SHIP TO INVOICE ---------------- */}
      {section === 'invoices' && (
        <div className="space-y-4">
          <form
            onSubmit={handleCreateInvoice}
            className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
          >
            <div className="text-sm font-semibold text-slate-900">Draft invoice from milestone with proof</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={invTaskId || tasks[0]?.id || ''}
                onChange={(e) => setInvTaskId(e.target.value)}
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
              >
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.status})
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={invClientName}
                onChange={(e) => setInvClientName(e.target.value)}
                placeholder="Client name"
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-3"
              />
              <input
                type="number"
                min="1"
                step="0.01"
                value={invAmountMajor}
                onChange={(e) => setInvAmountMajor(e.target.value)}
                placeholder="Amount"
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-3 font-mono"
              />
              <select
                value={invCurrency}
                onChange={(e) => setInvCurrency(e.target.value as ExpenseCurrency)}
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
              >
                <option value="NGN">NGN (₦)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={tasks.length === 0 || !invClientName.trim() || !invAmountMajor}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
            >
              Draft invoice
            </button>
          </form>

          {invoices.map((inv) => (
            <div
              key={inv.id}
              className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2 chatme-card-3d"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900 font-mono">
                    {inv.invoiceNumber} · {inv.clientName}
                  </div>
                  <div className="text-xs text-slate-600">{inv.milestoneTitle}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                    {formatExpenseAmount(inv.amountMinor, inv.currency)}
                  </div>
                  <div className="text-[11px] font-mono capitalize text-slate-500">{inv.status}</div>
                </div>
              </div>
              <div className="text-[11px] text-slate-500">
                Proof attached: {inv.proofRefs.length > 0 ? inv.proofRefs.join(' · ') : 'None yet'}
              </div>
              {isAdmin && inv.status !== 'paid' && (
                <div className="flex gap-2 pt-1">
                  {inv.status === 'draft' && (
                    <button
                      type="button"
                      onClick={() => onUpdateInvoiceStatus(inv.id, 'sent')}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-800"
                    >
                      Mark sent
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onUpdateInvoiceStatus(inv.id, 'paid')}
                    className="min-h-[38px] px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                  >
                    Confirm payment received
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ---------------- TECH 6: HONEST DEADLINES ---------------- */}
      {section === 'forecast' && (
        <div className="space-y-2.5">
          {forecasts.length === 0 ? (
            <div className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl p-6 text-center">
              All open tasks are finished — no deadline risks right now.
            </div>
          ) : (
            forecasts.map((fc) => (
              <div
                key={fc.taskId}
                className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-1.5 chatme-card-3d"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900">{fc.title}</div>
                  <span
                    className={`text-[11px] font-mono shrink-0 ${
                      fc.riskLevel === 'at_risk'
                        ? 'text-rose-700 font-semibold'
                        : fc.riskLevel === 'watch'
                          ? 'text-amber-700'
                          : 'text-emerald-700'
                    }`}
                  >
                    {fc.riskLevel.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-xs font-mono text-slate-600">
                  Promised {fc.promisedDueDate} → Forecast {fc.forecastDate}
                  {fc.slipDays > 0 ? ` (+${fc.slipDays}d)` : ''}
                </div>
                <ul className="text-xs text-slate-600 space-y-0.5 pt-1">
                  {fc.reasons.map((r, i) => (
                    <li key={i}>• {r}</li>
                  ))}
                </ul>
              </div>
            ))
          )}
        </div>
      )}

      {/* ---------------- TECH 7: BUG LOOP ---------------- */}
      {section === 'bugs' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!bugTitle.trim() || !bugCustomer.trim() || !bugExcerpt.trim()) return;
              onCreateBugReport({
                title: bugTitle.trim(),
                customerName: bugCustomer.trim(),
                customerContact: bugContact.trim(),
                complaintExcerpt: bugExcerpt.trim(),
                severity: bugSeverity,
              });
              setBugTitle('');
              setBugCustomer('');
              setBugContact('');
              setBugExcerpt('');
              flash('Customer bug logged.');
            }}
            className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
          >
            <div className="text-sm font-semibold text-slate-900">Turn a customer complaint into a tracked bug</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={bugTitle}
                onChange={(e) => setBugTitle(e.target.value)}
                placeholder="Bug title"
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-3"
              />
              <select
                value={bugSeverity}
                onChange={(e) => setBugSeverity(e.target.value as BugReportItem['severity'])}
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
              <input
                type="text"
                value={bugCustomer}
                onChange={(e) => setBugCustomer(e.target.value)}
                placeholder="Customer name"
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-3"
              />
              <input
                type="text"
                value={bugContact}
                onChange={(e) => setBugContact(e.target.value)}
                placeholder="Contact (email or phone)"
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-3"
              />
            </div>
            <textarea
              value={bugExcerpt}
              onChange={(e) => setBugExcerpt(e.target.value)}
              rows={2}
              placeholder="Paste the customer complaint"
              className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              disabled={!bugTitle.trim() || !bugCustomer.trim() || !bugExcerpt.trim()}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
            >
              Log bug
            </button>
          </form>

          {bugReports.map((bug) => (
            <div
              key={bug.id}
              className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2.5 chatme-card-3d"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{bug.title}</div>
                  <div className="text-[11px] text-slate-500">
                    {bug.customerName} · {bug.severity} · {bug.status}
                  </div>
                </div>
                {bug.customerNotifiedAt && (
                  <span className="text-[11px] font-mono text-emerald-700">Customer notified</span>
                )}
              </div>
              <p className="text-xs text-slate-700">{bug.complaintExcerpt}</p>
              <div className="flex flex-wrap gap-1.5 items-center">
                {(['reported', 'triaged', 'fixing', 'live'] as BugReportItem['status'][]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => onUpdateBugStatus(bug.id, st, bugPrDrafts[bug.id] || bug.linkedPrUrl)}
                    className={`min-h-[34px] px-2.5 rounded border text-[11px] font-mono ${
                      bug.status === st
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    {st}
                  </button>
                ))}
                <input
                  type="url"
                  value={bugPrDrafts[bug.id] ?? bug.linkedPrUrl ?? ''}
                  onChange={(e) => setBugPrDrafts((p) => ({ ...p, [bug.id]: e.target.value }))}
                  placeholder="Fix PR URL"
                  className="flex-1 min-w-[140px] min-h-[34px] text-xs border border-slate-200 rounded px-2"
                />
              </div>
              {bug.status === 'live' && !bug.customerNotifiedAt && (
                <button
                  type="button"
                  onClick={() => {
                    onNotifyBugCustomer(bug.id);
                    flash(`Marked ${bug.customerName} notified that fix is live.`);
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                >
                  Confirm customer notified
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ---------------- TECH 8: RELEASE ROOM ---------------- */}
      {section === 'releases' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!relVersion.trim() || !relTitle.trim()) return;
              onCreateReleaseRoom({
                version: relVersion.trim(),
                title: relTitle.trim(),
                targetDate: relDate,
                rollbackPlan: relRollback.trim(),
              });
              setRelVersion('');
              setRelTitle('');
              flash(`Release room ${relVersion.trim()} created.`);
            }}
            className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
          >
            <div className="text-sm font-semibold text-slate-900">Open a Release Room</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={relVersion}
                onChange={(e) => setRelVersion(e.target.value)}
                placeholder="v2.4.0"
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-3 font-mono"
              />
              <input
                type="text"
                value={relTitle}
                onChange={(e) => setRelTitle(e.target.value)}
                placeholder="Release name"
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-3"
              />
              <input
                type="date"
                value={relDate}
                onChange={(e) => setRelDate(e.target.value)}
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-3 font-mono"
              />
            </div>
            <textarea
              value={relRollback}
              onChange={(e) => setRelRollback(e.target.value)}
              rows={2}
              placeholder="Rollback plan"
              className="w-full text-xs border border-slate-200 rounded-lg px-3 py-2"
            />
            <button
              type="submit"
              disabled={!relVersion.trim() || !relTitle.trim()}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
            >
              Create release room
            </button>
          </form>

          {releaseRooms.map((rel) => (
            <div
              key={rel.id}
              className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    <span className="font-mono">{rel.version}</span> · {rel.title}
                  </div>
                  <div className="text-[11px] font-mono text-slate-500">
                    Target {rel.targetDate} · {rel.status}
                  </div>
                </div>
                <select
                  value={rel.status}
                  onChange={(e) =>
                    onUpdateReleaseStatus(rel.id, e.target.value as ReleaseRoom['status'])
                  }
                  className="min-h-[34px] text-[11px] border border-slate-200 rounded px-2 bg-white font-mono"
                >
                  <option value="preparing">preparing</option>
                  <option value="ready">ready</option>
                  <option value="shipped">shipped</option>
                </select>
              </div>
              <div className="space-y-1.5">
                {rel.checklist.map((item) => (
                  <label key={item.id} className="flex items-center gap-2 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.done}
                      onChange={() => onToggleReleaseChecklist(rel.id, item.id)}
                      className="w-4 h-4 accent-slate-900"
                    />
                    <span className={item.done ? 'line-through text-slate-400' : 'text-slate-800'}>
                      {item.label}
                    </span>
                  </label>
                ))}
              </div>
              <label className="block text-[11px] text-slate-500 space-y-1">
                <span>Rollback plan</span>
                <textarea
                  value={rel.rollbackPlan}
                  onChange={(e) => onUpdateReleaseRollback(rel.id, e.target.value)}
                  rows={2}
                  className="w-full text-xs text-slate-800 border border-slate-200 rounded-lg px-2.5 py-1.5"
                />
              </label>
              <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => onSignOffRelease(rel.id, currentRole)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 hover:bg-slate-50"
                >
                  Sign off as {currentUserName}
                </button>
                {rel.signoffs.map((s, idx) => (
                  <span key={idx} className="text-[11px] font-mono text-emerald-700">
                    ✓ {s.signedByName} ({s.roleLabel})
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ---------------- TECH 9: INCIDENT ROOM ---------------- */}
      {section === 'incidents' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!incTitle.trim()) return;
              onCreateIncidentRoom({ title: incTitle.trim(), severity: incSeverity });
              setIncTitle('');
              flash('Incident room opened.');
            }}
            className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
          >
            <div className="text-sm font-semibold text-slate-900">Open an Incident Room</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={incTitle}
                onChange={(e) => setIncTitle(e.target.value)}
                placeholder="Incident summary"
                className="sm:col-span-2 min-h-[42px] text-xs border border-slate-200 rounded-lg px-3"
              />
              <select
                value={incSeverity}
                onChange={(e) => setIncSeverity(e.target.value as IncidentRoom['severity'])}
                className="min-h-[42px] text-xs border border-slate-200 rounded-lg px-2.5 bg-white font-mono"
              >
                <option value="sev1">SEV1</option>
                <option value="sev2">SEV2</option>
                <option value="sev3">SEV3</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={!incTitle.trim()}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              Open incident room
            </button>
          </form>

          {incidentRooms.map((room) => (
            <div
              key={room.id}
              className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-3 chatme-card-3d"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{room.title}</div>
                  <div className="text-[11px] font-mono text-slate-500 uppercase">
                    {room.severity} · {room.status} · Commander {room.commanderName}
                  </div>
                </div>
                <select
                  value={room.status}
                  onChange={(e) =>
                    onUpdateIncidentStatus(room.id, e.target.value as IncidentRoom['status'])
                  }
                  className="min-h-[34px] text-[11px] border border-slate-200 rounded px-2 bg-white font-mono"
                >
                  <option value="investigating">investigating</option>
                  <option value="identified">identified</option>
                  <option value="mitigated">mitigated</option>
                  <option value="resolved">resolved</option>
                </select>
              </div>
              <div className="space-y-1.5 text-xs">
                {room.events.map((ev) => (
                  <div key={ev.id} className="border-l-2 border-slate-200 pl-2.5">
                    <span className="font-mono text-slate-400">{ev.timestamp.slice(11, 16)}</span>{' '}
                    <strong className="text-slate-800">{ev.authorName}:</strong> {ev.text}
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={incEventDrafts[room.id] || ''}
                  onChange={(e) =>
                    setIncEventDrafts((p) => ({ ...p, [room.id]: e.target.value }))
                  }
                  placeholder="Log timeline update..."
                  className="flex-1 min-h-[40px] text-xs border border-slate-200 rounded-lg px-2.5"
                />
                <button
                  type="button"
                  disabled={!incEventDrafts[room.id]?.trim()}
                  onClick={() => {
                    onAddIncidentEvent(room.id, incEventDrafts[room.id].trim());
                    setIncEventDrafts((p) => ({ ...p, [room.id]: '' }));
                  }}
                  className="min-h-[40px] px-3 rounded-lg bg-slate-900 text-white text-xs font-semibold disabled:opacity-50"
                >
                  Log
                </button>
              </div>
              <button
                type="button"
                disabled={incReportLoadingId === room.id}
                onClick={() => void handleDraftIncidentReport(room)}
                className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                {incReportLoadingId === room.id ? 'Drafting...' : 'Draft follow-up report'}
              </button>
              {room.followUpReport && (
                <pre className="whitespace-pre-wrap text-[11px] font-mono bg-slate-50 border border-slate-200 rounded-lg p-3 text-slate-800">
                  {room.followUpReport}
                </pre>
              )}
            </div>
          ))}
        </div>
      )}

      {/* ---------------- TECH 10: NEW HIRE REPLAY ---------------- */}
      {section === 'onboarding' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2 chatme-card-3d">
            <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <Users className="w-4 h-4" strokeWidth={1.75} />
              Key people
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {newHireBrief.keyPeople.map((p) => (
                <div key={p.uid} className="text-xs border border-slate-100 rounded-lg p-2.5 flex justify-between">
                  <span className="font-medium text-slate-900">{p.name}</span>
                  <span className="font-mono text-slate-500 capitalize">{p.role}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2 chatme-card-3d">
            <h4 className="text-sm font-semibold text-slate-900">Key decisions</h4>
            {newHireBrief.keyDecisions.length === 0 ? (
              <p className="text-xs text-slate-500">No finalized decision receipts yet.</p>
            ) : (
              newHireBrief.keyDecisions.map((d) => (
                <div key={d.id} className="text-xs border-l-2 border-slate-300 pl-3 py-1">
                  <div className="font-semibold text-slate-900">{d.title}</div>
                  <p className="text-slate-600">{d.summary}</p>
                </div>
              ))
            )}
          </div>

          <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2 chatme-card-3d">
            <h4 className="text-sm font-semibold text-slate-900">Open work</h4>
            {newHireBrief.openWork.length === 0 ? (
              <p className="text-xs text-slate-500">No open tasks at the moment.</p>
            ) : (
              newHireBrief.openWork.map((w) => (
                <div key={w.id} className="text-xs flex justify-between gap-2">
                  <span className="text-slate-800 truncate">{w.title}</span>
                  <span className="font-mono text-slate-500 shrink-0">{w.owner} · {w.dueDate}</span>
                </div>
              ))
            )}
          </div>

          <div className="bg-white border border-slate-200/80 rounded-xl p-4 space-y-2 chatme-card-3d">
            <h4 className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
              <BookOpen className="w-4 h-4" strokeWidth={1.75} />
              Reading list
            </h4>
            {newHireBrief.readingList.length === 0 ? (
              <p className="text-xs text-slate-500">No shared documents yet.</p>
            ) : (
              newHireBrief.readingList.map((doc) => (
                <div key={doc.id} className="text-xs flex justify-between gap-2">
                  <span className="text-slate-800 truncate">{doc.title}</span>
                  <span className="font-mono text-slate-500 shrink-0">v{doc.version}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                           Tech 2: The Why Sheet                            */
/* -------------------------------------------------------------------------- */

interface WhySheetProps {
  task: WorkspaceTask;
  shipLink?: ShipLink;
  decisions: DecisionReceipt[];
  channelMessages: Record<string, ChannelMessage[]>;
  onClose: () => void;
  onJumpToChannel: (channelId: string) => void;
}

export function WhySheet({
  task,
  shipLink,
  decisions,
  channelMessages,
  onClose,
  onJumpToChannel,
}: WhySheetProps) {
  const sourceMessage = useMemo(() => {
    const msgId = shipLink?.sourceMessageId || task.sourceMessageId;
    if (!msgId) return undefined;
    for (const list of Object.values(channelMessages)) {
      const hit = list.find((m) => m.id === msgId);
      if (hit) return hit;
    }
    return undefined;
  }, [task.sourceMessageId, shipLink?.sourceMessageId, channelMessages]);

  const linkedDecision = useMemo(() => {
    if (shipLink?.decisionId) {
      return decisions.find((d) => d.id === shipLink.decisionId);
    }
    const taskWords = task.title
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 4);
    return decisions.find((d) =>
      taskWords.some((w) => `${d.title} ${d.whatWasDecided}`.toLowerCase().includes(w)),
    );
  }, [decisions, shipLink?.decisionId, task.title]);

  return (
    <div
      className="fixed inset-0 z-[90] bg-slate-900/45 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Why this task exists"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl border border-slate-200 p-5 space-y-4 chatme-sheet-3d max-h-[85vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wide text-slate-500">
              The Why Context
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 mt-0.5">
              {task.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Why sheet"
            className="min-w-[40px] min-h-[40px] rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-600"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div className="border border-slate-200 rounded-xl p-3 space-y-1">
            <div className="font-semibold text-slate-900">Originating discussion</div>
            {sourceMessage ? (
              <>
                <p className="text-slate-700">&ldquo;{sourceMessage.body}&rdquo;</p>
                <div className="text-[11px] text-slate-500">
                  {sourceMessage.senderName} · {sourceMessage.createdAt.slice(0, 10)}
                </div>
              </>
            ) : (
              <p className="text-slate-500">
                Created directly in Work Hub ({task.description || 'No extra description'}).
              </p>
            )}
          </div>

          <div className="border border-slate-200 rounded-xl p-3 space-y-1">
            <div className="font-semibold text-slate-900">Related decision receipt</div>
            {linkedDecision ? (
              <>
                <div className="font-medium text-slate-800">{linkedDecision.title}</div>
                <p className="text-slate-700">{linkedDecision.whatWasDecided}</p>
                <p className="text-[11px] text-slate-500">Why: {linkedDecision.why}</p>
              </>
            ) : (
              <p className="text-slate-500">No Decision Receipt linked yet.</p>
            )}
          </div>

          {shipLink && (
            <div className="border border-slate-200 rounded-xl p-3 space-y-1">
              <div className="font-semibold text-slate-900">Delivery link</div>
              <div className="font-mono text-slate-700">
                {shipLink.branchName || '—'} · Stage: {shipLink.stage.replace('_', ' ')} ({shipLink.environment})
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
          {task.channelId && (
            <button
              type="button"
              onClick={() => {
                onJumpToChannel(task.channelId!);
                onClose();
              }}
              className="min-h-[42px] px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
            >
              Open source channel
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 py-2 rounded-lg border border-slate-300 text-slate-800 text-xs font-medium"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
