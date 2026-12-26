import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Check, FileCheck2, Link2, Paperclip, Receipt, Camera, X } from 'lucide-react';
import type { ProofKind, ProofSubmission } from '../lib/businessWorkflows';
import { formatTimeShort } from '../lib/chatLogic';
import type { WorkspaceTask } from '../lib/enterpriseLogic';

interface ProofToCloseSheetProps {
  task: WorkspaceTask;
  submissions: ProofSubmission[];
  currentUid: string;
  isAdmin: boolean;
  isLoadingSubmissions?: boolean;
  loadError?: string | null;
  onClose: () => void;
  onSubmitProof: (input: {
    taskId: string;
    kind: ProofKind;
    label: string;
    urlOrRef: string;
    note?: string;
  }) => { ok: boolean; error?: string };
  onReviewProof: (
    submissionId: string,
    decision: 'accepted' | 'rejected',
    reason: string,
  ) => { ok: boolean; error?: string };
}

const PROOF_KINDS: Array<{ id: ProofKind; label: string; icon: typeof Camera }> = [
  { id: 'photo', label: 'Photo', icon: Camera },
  { id: 'file', label: 'File', icon: Paperclip },
  { id: 'receipt', label: 'Receipt', icon: Receipt },
  { id: 'link', label: 'Link', icon: Link2 },
];

export function ProofToCloseSheet({
  task,
  submissions,
  currentUid,
  isAdmin,
  isLoadingSubmissions = false,
  loadError = null,
  onClose,
  onSubmitProof,
  onReviewProof,
}: ProofToCloseSheetProps) {
  const [kind, setKind] = useState<ProofKind>('photo');
  const [label, setLabel] = useState('');
  const [urlOrRef, setUrlOrRef] = useState('');
  const [note, setNote] = useState('');
  const [reviewReasons, setReviewReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const requesterUid = task.requesterUid || task.createdByUid;
  const isOwner = task.assigneeUid === currentUid;
  const isReviewer = requesterUid === currentUid || isAdmin;
  const canSubmit = task.status !== 'done' && (isOwner || isAdmin);

  const handleFilePick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!label.trim()) setLabel(file.name.replace(/\.[^.]+$/, '').slice(0, 120));
    setUrlOrRef(`file://${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
    if (error) setError(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = onSubmitProof({
      taskId: task.id,
      kind,
      label: label.trim(),
      urlOrRef: urlOrRef.trim(),
      note: note.trim() || undefined,
    });
    if (!res.ok) {
      setError(res.error || 'Could not submit proof.');
      return;
    }
    setLabel('');
    setUrlOrRef('');
    setNote('');
    setError(null);
  };

  const handleReview = (subId: string, decision: 'accepted' | 'rejected') => {
    const res = onReviewProof(subId, decision, reviewReasons[subId] || '');
    if (!res.ok) {
      setError(res.error || 'Could not record review.');
      return;
    }
    setError(null);
    if (decision === 'accepted') {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="proof-sheet-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />
        <header className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="proof-sheet-title" className="font-display text-base font-bold text-slate-900">
              Proof to close
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {task.title} · Owner: {task.assigneeName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close proof dialog"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          {/* Submit Proof Form */}
          {canSubmit && (
            <form onSubmit={handleSubmit} className="space-y-3 border-b border-slate-200 pb-5">
              <p className="text-xs font-bold text-slate-800">Attach evidence</p>
              <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Proof type">
                {PROOF_KINDS.map((item) => {
                  const Icon = item.icon;
                  const active = kind === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setKind(item.id)}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                        active
                          ? 'bg-[#EBF2FC] border-[#0E4DA4] text-[#0E4DA4]'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Proof label</span>
                <input
                  type="text"
                  required
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g., Signed delivery note or Invoice receipt"
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
                />
              </label>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700">
                    {kind === 'link' ? 'Evidence URL' : 'File reference or receipt ID'}
                  </span>
                  {kind !== 'link' && (
                    <label className="text-xs font-semibold text-[#0E4DA4] hover:underline cursor-pointer">
                      Pick file
                      <input
                        type="file"
                        accept={kind === 'photo' ? 'image/*' : undefined}
                        className="hidden"
                        onChange={handleFilePick}
                      />
                    </label>
                  )}
                </div>
                <input
                  type={kind === 'link' ? 'url' : 'text'}
                  required
                  value={urlOrRef}
                  onChange={(e) => setUrlOrRef(e.target.value)}
                  placeholder={kind === 'link' ? 'https://...' : 'e.g., REC-4821 or pick a file above'}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
                />
                {kind !== 'link' && (
                  <p className="text-[11px] text-slate-500">
                    Picking a file records its name and size reference. Use Link to share a cloud URL reviewers can open directly.
                  </p>
                )}
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-700">Short note (optional)</span>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Context for the reviewer"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
                />
              </label>

              <button
                type="submit"
                className="w-full min-h-[48px] px-4 rounded-xl bg-[#0E4DA4] hover:bg-[#093575] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4" />
                Submit Proof for Review
              </button>
            </form>
          )}

          {/* Proof Submissions History & Review */}
          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-800">
              Submitted proof ({submissions.length})
            </p>
            {loadError && (
              <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {loadError}
              </p>
            )}
            {isLoadingSubmissions && submissions.length === 0 ? (
              <p className="text-xs text-slate-500">Loading submitted proof…</p>
            ) : submissions.length === 0 ? (
              <p className="text-xs text-slate-500">
                {canSubmit
                  ? 'No proof attached yet. Submit evidence above so the requester can review and close this task.'
                  : `No proof attached yet. Waiting for ${task.assigneeName} to submit proof before this task can be reviewed and closed.`}
              </p>
            ) : (
              submissions.map((sub) => {
                const isSelf = sub.submittedByUid === currentUid && task.assigneeUid !== requesterUid;
                const showReviewControls =
                  sub.reviewStatus === 'pending' && isReviewer && (!isSelf || isAdmin);

                return (
                  <div
                    key={sub.id}
                    className="rounded-xl border border-slate-200 bg-[#F5F8FC] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900">{sub.label}</p>
                        <p className="text-xs text-slate-500 capitalize">
                          {sub.kind} · {sub.submittedByName} · {formatTimeShort(sub.createdAt)} ·{' '}
                          <span
                            className={`font-semibold ${
                              sub.reviewStatus === 'accepted'
                                ? 'text-emerald-700'
                                : sub.reviewStatus === 'rejected'
                                  ? 'text-red-700'
                                  : 'text-amber-800'
                            }`}
                          >
                            {sub.reviewStatus}
                          </span>
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 break-all">
                      {sub.kind === 'link' ? (
                        <a
                          href={sub.urlOrRef}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#0E4DA4] hover:underline"
                        >
                          {sub.urlOrRef}
                        </a>
                      ) : (
                        sub.urlOrRef
                      )}
                    </p>
                    {sub.note && <p className="text-xs text-slate-600">{sub.note}</p>}
                    {sub.reviewReason && (
                      <p className="text-xs text-slate-600">
                        Review note ({sub.reviewedByName}): {sub.reviewReason}
                      </p>
                    )}

                    {showReviewControls ? (
                      <div className="pt-2 border-t border-slate-200 space-y-2">
                        <input
                          type="text"
                          value={reviewReasons[sub.id] || ''}
                          onChange={(e) =>
                            setReviewReasons((prev) => ({ ...prev, [sub.id]: e.target.value }))
                          }
                          placeholder="Note (required if requesting changes)"
                          className="w-full h-10 px-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleReview(sub.id, 'accepted')}
                            className="min-h-[44px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Accept &amp; Close
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReview(sub.id, 'rejected')}
                            className="min-h-[44px] px-3 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                          >
                            Request Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      sub.reviewStatus === 'pending' && (
                        <p className="text-[11px] text-amber-800 pt-1.5 border-t border-slate-200">
                          Waiting for the task requester or a workspace admin to review this proof.
                        </p>
                      )
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
