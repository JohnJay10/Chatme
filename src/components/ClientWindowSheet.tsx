import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Lock,
  Plus,
  Receipt,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { SharedDocument, WorkspaceTask } from '../lib/enterpriseLogic';
import { formatExpenseAmount, type ExpenseRequest } from '../lib/phase2Workflows';
import {
  buildClientSafeSnapshot,
  formatPortalExpiryLabel,
  isPortalTokenActive,
  type ClientPortal,
  type ClientPortalSnapshot,
} from '../lib/phase3Workflows';

interface ClientWindowManagerViewProps {
  workspaceName: string;
  tasks: WorkspaceTask[];
  documents: SharedDocument[];
  expenses: ExpenseRequest[];
  portals: ClientPortal[];
  onCreatePortal: (input: {
    clientName: string;
    projectTitle: string;
    welcomeNote: string;
    expiryDays: number;
    approvedTaskIds: string[];
    approvedDocIds: string[];
    approvedExpenseIds: string[];
    snapshot: ClientPortalSnapshot;
  }) => Promise<{ ok: boolean; error?: string }>;
  onRevokePortal: (portalId: string) => Promise<void>;
  onPreviewPortal: (portal: ClientPortal) => void;
}

export function ClientWindowManagerView({
  workspaceName,
  tasks,
  documents,
  expenses,
  portals,
  onCreatePortal,
  onRevokePortal,
  onPreviewPortal,
}: ClientWindowManagerViewProps) {
  const [clientName, setClientName] = useState('');
  const [projectTitle, setProjectTitle] = useState('');
  const [welcomeNote, setWelcomeNote] = useState('Here is the latest approved progress for your review.');
  const [expiryDays, setExpiryDays] = useState(30);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [selectedExpenseIds, setSelectedExpenseIds] = useState<string[]>([]);
  const [isPublishing, setIsPublishing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Only approved or server-verified paid expenses can ever be shared with a client.
  const shareableExpenses = useMemo(
    () =>
      expenses.filter(
        (e) => e.status === 'approved' || (e.status === 'paid' && e.verificationMode !== 'unverified'),
      ),
    [expenses],
  );

  const toggleId = (list: string[], id: string, setter: (next: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handlePublish = async () => {
    if (!clientName.trim() || !projectTitle.trim()) {
      setErrorMsg('Enter both a client name and project title.');
      return;
    }
    if (
      selectedTaskIds.length === 0 &&
      selectedDocIds.length === 0 &&
      selectedExpenseIds.length === 0
    ) {
      setErrorMsg('Select at least one milestone, file, or payment to share.');
      return;
    }
    setErrorMsg(null);
    setIsPublishing(true);
    try {
      const snapshot = buildClientSafeSnapshot({
        workspaceName,
        clientName: clientName.trim(),
        projectTitle: projectTitle.trim(),
        welcomeNote: welcomeNote.trim(),
        tasks,
        documents,
        expenses: shareableExpenses,
        approvedTaskIds: selectedTaskIds,
        approvedDocIds: selectedDocIds,
        approvedExpenseIds: selectedExpenseIds,
        nowIso: new Date().toISOString(),
      });
      const res = await onCreatePortal({
        clientName: clientName.trim(),
        projectTitle: projectTitle.trim(),
        welcomeNote: welcomeNote.trim(),
        expiryDays,
        approvedTaskIds: selectedTaskIds,
        approvedDocIds: selectedDocIds,
        approvedExpenseIds: selectedExpenseIds,
        snapshot,
      });
      if (!res.ok) {
        setErrorMsg(res.error || 'Could not publish client link.');
        return;
      }
      setClientName('');
      setProjectTitle('');
      setSelectedTaskIds([]);
      setSelectedDocIds([]);
      setSelectedExpenseIds([]);
    } finally {
      setIsPublishing(false);
    }
  };

  const copyLink = async (portal: ClientPortal) => {
    try {
      await navigator.clipboard.writeText(portal.shareUrl);
      setCopiedId(portal.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === portal.id ? null : prev)), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="max-w-3xl space-y-5 chatme-perspective">
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4 chatme-card-3d">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#0E4DA4] shrink-0" strokeWidth={1.75} />
              Client Window
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Share a read-only link containing only approved milestones, files, and verified payments. Internal chats stay hidden.
            </p>
          </div>
          <Lock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" strokeWidth={1.75} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="Client organization"
            className="h-11 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
          />
          <input
            type="text"
            value={projectTitle}
            onChange={(e) => setProjectTitle(e.target.value)}
            placeholder="Project or milestone title"
            className="h-11 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
          />
          <select
            aria-label="Link expiry"
            value={expiryDays}
            onChange={(e) => setExpiryDays(Number(e.target.value))}
            className="h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
          >
            <option value={7}>Expires in 7 days</option>
            <option value={30}>Expires in 30 days</option>
            <option value={90}>Expires in 90 days</option>
          </select>
        </div>

        <input
          type="text"
          value={welcomeNote}
          onChange={(e) => setWelcomeNote(e.target.value)}
          placeholder="Short client-facing note"
          className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
        />

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200/80 p-3 space-y-2">
            <p className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#0E4DA4]" strokeWidth={1.75} />
              Milestones ({selectedTaskIds.length})
            </p>
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {tasks.length === 0 ? (
                <p className="text-[11px] text-slate-400">No tasks available.</p>
              ) : (
                tasks.map((t) => (
                  <label key={t.id} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedTaskIds.includes(t.id)}
                      onChange={() => toggleId(selectedTaskIds, t.id, setSelectedTaskIds)}
                      className="mt-0.5 rounded accent-[#0E4DA4]"
                    />
                    <span className="truncate">{t.title}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 p-3 space-y-2">
            <p className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#0E4DA4]" strokeWidth={1.75} />
              Files ({selectedDocIds.length})
            </p>
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {documents.length === 0 ? (
                <p className="text-[11px] text-slate-400">No documents yet.</p>
              ) : (
                documents.map((d) => (
                  <label key={d.id} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedDocIds.includes(d.id)}
                      onChange={() => toggleId(selectedDocIds, d.id, setSelectedDocIds)}
                      className="mt-0.5 rounded accent-[#0E4DA4]"
                    />
                    <span className="truncate">{d.title}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 p-3 space-y-2">
            <p className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
              <Receipt className="w-3.5 h-3.5 text-[#0E4DA4]" strokeWidth={1.75} />
              Payments ({selectedExpenseIds.length})
            </p>
            <div className="max-h-36 overflow-y-auto space-y-1.5 pr-1">
              {shareableExpenses.length === 0 ? (
                <p className="text-[11px] text-slate-400">No approved payments yet.</p>
              ) : (
                shareableExpenses.map((e) => (
                  <label key={e.id} className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedExpenseIds.includes(e.id)}
                      onChange={() => toggleId(selectedExpenseIds, e.id, setSelectedExpenseIds)}
                      className="mt-0.5 rounded accent-[#0E4DA4]"
                    />
                    <span className="truncate">
                      {e.title} · <span className="font-mono">{formatExpenseAmount(e.amountMinor, e.currency)}</span>
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
            {errorMsg}
          </p>
        )}

        <div className="flex items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-slate-500">
            Tokens are stored hashed and can be revoked immediately.
          </p>
          <button
            type="button"
            disabled={isPublishing}
            onClick={() => void handlePublish()}
            className="min-h-[44px] px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 inline-flex items-center gap-1.5 cursor-pointer chatme-press-3d shrink-0"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.75} />
            {isPublishing ? 'Publishing…' : 'Create Client Link'}
          </button>
        </div>
      </section>

      {portals.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-4 sm:px-5 py-3 border-b border-slate-100">
            <h4 className="font-display text-xs font-bold text-slate-800">Active &amp; Past Client Links</h4>
          </div>
          <div className="divide-y divide-slate-100">
            {portals.map((portal) => {
              const active = isPortalTokenActive(portal);
              return (
                <div key={portal.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {portal.clientName} · {portal.projectTitle}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {portal.snapshot.milestones.length} milestones · {portal.snapshot.files.length} files ·{' '}
                      {portal.snapshot.payments.length} payments ·{' '}
                      <span className={active ? 'text-emerald-700 font-medium' : 'text-rose-700 font-medium'}>
                        {formatPortalExpiryLabel(portal)}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onPreviewPortal(portal)}
                      className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Preview
                    </button>
                    {active && (
                      <>
                        <button
                          type="button"
                          onClick={() => void copyLink(portal)}
                          className="min-h-[40px] px-3 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#DCE8FA] inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedId === portal.id ? (
                            <Check className="w-3.5 h-3.5" strokeWidth={2} />
                          ) : (
                            <Copy className="w-3.5 h-3.5" strokeWidth={1.75} />
                          )}
                          {copiedId === portal.id ? 'Copied' : 'Copy'}
                        </button>
                        <button
                          type="button"
                          aria-label={`Revoke link for ${portal.clientName}`}
                          onClick={() => void onRevokePortal(portal.id)}
                          className="min-h-[40px] min-w-[40px] rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 inline-flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

interface ClientPortalPublicViewProps {
  token?: string;
  previewSnapshot?: ClientPortalSnapshot | null;
  onClosePreview?: () => void;
}

export function ClientPortalPublicView({
  token,
  previewSnapshot,
  onClosePreview,
}: ClientPortalPublicViewProps) {
  const [snapshot, setSnapshot] = useState<ClientPortalSnapshot | null>(previewSnapshot || null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(!previewSnapshot && Boolean(token));

  useEffect(() => {
    if (previewSnapshot) {
      setSnapshot(previewSnapshot);
      setErrorMsg(null);
      setLoading(false);
      return;
    }
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setErrorMsg(null);
    fetch(`/api/client-window/${encodeURIComponent(token)}`)
      .then(async (res) => {
        const data = (await res.json()) as {
          ok?: boolean;
          error?: string;
          snapshot?: ClientPortalSnapshot;
        };
        if (cancelled) return;
        if (!res.ok || !data.ok || !data.snapshot) {
          setErrorMsg(data.error || 'This client portal link is unavailable.');
          setSnapshot(null);
          return;
        }
        setSnapshot(data.snapshot);
      })
      .catch(() => {
        if (!cancelled) setErrorMsg('Could not load this client window right now.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, previewSnapshot]);

  return (
    <div className={onClosePreview ? 'fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm overflow-y-auto p-3 sm:p-6' : 'min-h-screen bg-[#F5F8FC]'}>
      <div className={onClosePreview ? 'max-w-3xl mx-auto rounded-3xl bg-[#F5F8FC] border border-slate-200 overflow-hidden shadow-2xl chatme-sheet-3d' : 'max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12'}>
        <header className="px-5 sm:px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#0E4DA4] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              Client Window · Read-only
            </p>
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 truncate mt-0.5">
              {snapshot ? snapshot.projectTitle : 'Shared Project View'}
            </h1>
          </div>
          {onClosePreview ? (
            <button
              type="button"
              onClick={onClosePreview}
              aria-label="Close client preview"
              className="min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" strokeWidth={1.75} />
            </button>
          ) : (
            <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" strokeWidth={1.75} />
          )}
        </header>

        <main className="p-5 sm:p-6 space-y-5">
          {loading ? (
            <div className="py-16 text-center text-sm text-slate-500">Loading approved project summary…</div>
          ) : errorMsg ? (
            <div className="rounded-2xl bg-white border border-rose-200 p-8 text-center space-y-2">
              <Lock className="w-6 h-6 text-rose-600 mx-auto" strokeWidth={1.75} />
              <p className="font-display text-base font-bold text-slate-900">Link unavailable</p>
              <p className="text-sm text-slate-600">{errorMsg}</p>
            </div>
          ) : snapshot ? (
            <>
              <section className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1.5">
                <p className="text-xs text-slate-500">
                  Prepared by <span className="font-semibold text-slate-800">{snapshot.workspaceName}</span> for{' '}
                  <span className="font-semibold text-slate-800">{snapshot.clientName}</span>
                </p>
                {snapshot.welcomeNote && (
                  <p className="text-sm text-slate-700 leading-relaxed pt-1">{snapshot.welcomeNote}</p>
                )}
              </section>

              <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-slate-900">Approved Milestones</h2>
                  <span className="font-mono text-xs tabular-nums text-slate-500">{snapshot.milestones.length}</span>
                </div>
                {snapshot.milestones.length === 0 ? (
                  <p className="p-5 text-xs text-slate-500">No milestones shared yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {snapshot.milestones.map((m) => (
                      <div key={m.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900">{m.title}</p>
                          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">Due {m.dueDate}</p>
                        </div>
                        <span className="text-xs font-medium capitalize text-slate-700 whitespace-nowrap">
                          {m.status.replace('_', ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-slate-900">Shared Files</h2>
                  <span className="font-mono text-xs tabular-nums text-slate-500">{snapshot.files.length}</span>
                </div>
                {snapshot.files.length === 0 ? (
                  <p className="p-5 text-xs text-slate-500">No files shared yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {snapshot.files.map((f) => (
                      <div key={f.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{f.title}</p>
                          <p className="text-xs text-slate-500 truncate mt-0.5">{f.fileName}</p>
                        </div>
                        <span className="font-mono text-xs tabular-nums text-slate-600 shrink-0">v{f.version}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
                <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-slate-900">Approved Payments</h2>
                  <span className="font-mono text-xs tabular-nums text-slate-500">{snapshot.payments.length}</span>
                </div>
                {snapshot.payments.length === 0 ? (
                  <p className="p-5 text-xs text-slate-500">No payments shared yet.</p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {snapshot.payments.map((p) => (
                      <div key={p.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900">{p.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {p.vendor} · <span className="capitalize">{p.status}</span>
                          </p>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                          {formatExpenseAmount(p.amountMinor, p.currency)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : null}
        </main>
      </div>
    </div>
  );
}
