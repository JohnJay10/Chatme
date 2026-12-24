import { useState, type FormEvent } from 'react';
import { Check, FileSignature, X } from 'lucide-react';
import type { DecisionReceipt, DecisionVote } from '../lib/businessWorkflows';
import { formatTimeShort } from '../lib/chatLogic';
import type { PersonOption } from './PromiseSheets';

interface CreateDecisionSheetProps {
  channelId: string;
  channelName: string;
  linkedMessageId?: string;
  linkedMessageText?: string;
  supersedesDecision?: DecisionReceipt | null;
  people: PersonOption[];
  currentUid: string;
  onClose: () => void;
  onCreate: (input: {
    channelId: string;
    title: string;
    whatWasDecided: string;
    why: string;
    linkedMessageIds: string[];
    requiredSigners: string[];
    supersedesDecisionId?: string;
  }) => void;
}

export function CreateDecisionSheet({
  channelId,
  channelName,
  linkedMessageId,
  linkedMessageText,
  supersedesDecision,
  people,
  currentUid,
  onClose,
  onCreate,
}: CreateDecisionSheetProps) {
  const [title, setTitle] = useState(
    supersedesDecision ? `Update: ${supersedesDecision.title}` : '',
  );
  const [whatWasDecided, setWhatWasDecided] = useState(
    linkedMessageText ? linkedMessageText.slice(0, 260) : '',
  );
  const [why, setWhy] = useState('');
  const [selectedSigners, setSelectedSigners] = useState<string[]>(() =>
    people.slice(0, 4).map((p) => p.uid).includes(currentUid)
      ? people.slice(0, 4).map((p) => p.uid)
      : [currentUid],
  );
  const [error, setError] = useState<string | null>(null);

  const toggleSigner = (uid: string) => {
    setSelectedSigners((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !whatWasDecided.trim() || !why.trim()) {
      setError('Fill in the decision title, what was decided, and why.');
      return;
    }
    if (selectedSigners.length === 0) {
      setError('Select at least one person to sign off on this decision.');
      return;
    }
    onCreate({
      channelId,
      title: title.trim().slice(0, 160),
      whatWasDecided: whatWasDecided.trim().slice(0, 1000),
      why: why.trim().slice(0, 1500),
      linkedMessageIds: linkedMessageId ? [linkedMessageId] : [],
      requiredSigners: selectedSigners,
      supersedesDecisionId: supersedesDecision?.id,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-decision-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />
        <header className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="create-decision-title" className="font-display text-base font-bold text-slate-900">
              {supersedesDecision ? 'Supersede decision receipt' : 'Create decision receipt'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              #{channelName} · People sign off explicitly before it locks
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close decision receipt dialog"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          {supersedesDecision && (
            <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Supersedes: <strong>{supersedesDecision.title}</strong>
            </p>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Decision headline</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Vendor discount cap at 5%"
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">What was decided</span>
            <textarea
              rows={2}
              required
              value={whatWasDecided}
              onChange={(e) => setWhatWasDecided(e.target.value)}
              placeholder="State the clear outcome the team is committing to..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Why this choice</span>
            <textarea
              rows={2}
              required
              value={why}
              onChange={(e) => setWhy(e.target.value)}
              placeholder="Capture the rationale or trade-off behind this decision..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
            />
          </label>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700">Required sign-offs</span>
            <div className="flex flex-wrap gap-2">
              {people.map((p) => {
                const checked = selectedSigners.includes(p.uid);
                return (
                  <label
                    key={p.uid}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-2 cursor-pointer ${
                      checked
                        ? 'bg-[#EBF2FC] border-[#0E4DA4] text-[#0E4DA4]'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSigner(p.uid)}
                      className="accent-[#0E4DA4]"
                    />
                    {p.label}
                  </label>
                );
              })}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          <div className="pt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[48px] px-4 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#0E4DA4] hover:bg-[#093575] text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileSignature className="w-4 h-4" />
              Request Sign-Off
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ViewDecisionSheetProps {
  decision: DecisionReceipt;
  currentUid: string;
  onClose: () => void;
  onVote: (decisionId: string, vote: DecisionVote, note: string) => void;
  onFinalize: (decisionId: string) => { ok: boolean; error?: string };
  onStartSupersede: (decision: DecisionReceipt) => void;
}

export function ViewDecisionSheet({
  decision,
  currentUid,
  onClose,
  onVote,
  onFinalize,
  onStartSupersede,
}: ViewDecisionSheetProps) {
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  const myVote = decision.signoffs.find((s) => s.uid === currentUid);
  const agreed = decision.signoffs.filter((s) => s.vote === 'agreed');
  const objected = decision.signoffs.filter((s) => s.vote === 'objected');
  const isLocked = decision.status === 'finalized' || decision.status === 'superseded';

  const handleVote = (vote: DecisionVote) => {
    if (vote === 'objected' && note.trim().length < 5) {
      setError('Add a short note explaining your objection (at least 5 characters).');
      return;
    }
    setError(null);
    onVote(decision.id, vote, note.trim());
    setNote('');
  };

  const handleFinalize = () => {
    const res = onFinalize(decision.id);
    if (!res.ok) {
      setError(res.error || 'Could not finalize receipt.');
      return;
    }
    setError(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="view-decision-title"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />
        <header className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="view-decision-title" className="font-display text-base font-bold text-slate-900">
              {decision.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 capitalize">
              Decision receipt · {decision.status.replace('_', ' ')} · By {decision.createdByName}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close decision receipt"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">What was decided</p>
            <p className="text-sm text-slate-900 leading-relaxed">{decision.whatWasDecided}</p>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Why</p>
            <p className="text-sm text-slate-700 leading-relaxed">{decision.why}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-emerald-800 tabular-nums">
                Agreed ({agreed.length})
              </p>
              {agreed.length === 0 ? (
                <p className="text-xs text-slate-400">None yet</p>
              ) : (
                agreed.map((s) => (
                  <p key={s.uid} className="text-xs text-slate-700">
                    {s.displayName} · <span className="text-slate-400">{formatTimeShort(s.signedAt)}</span>
                    {s.note && <span className="block text-slate-500">{s.note}</span>}
                  </p>
                ))
              )}
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-bold text-red-800 tabular-nums">
                Objected ({objected.length})
              </p>
              {objected.length === 0 ? (
                <p className="text-xs text-slate-400">No objections</p>
              ) : (
                objected.map((s) => (
                  <p key={s.uid} className="text-xs text-slate-700">
                    {s.displayName} · <span className="text-slate-400">{formatTimeShort(s.signedAt)}</span>
                    {s.note && <span className="block text-slate-600">{s.note}</span>}
                  </p>
                ))
              )}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {error}
            </p>
          )}

          {!isLocked && (
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={
                  myVote
                    ? 'Update your sign-off note (required to object)...'
                    : 'Optional note (required if objecting)...'
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
              />
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleVote('agreed')}
                  className="min-h-[44px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Agree
                </button>
                <button
                  type="button"
                  onClick={() => handleVote('objected')}
                  className="min-h-[44px] px-3 rounded-xl border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                >
                  Object
                </button>
              </div>
              <button
                type="button"
                onClick={handleFinalize}
                className="w-full min-h-[46px] px-4 rounded-xl bg-[#0E4DA4] hover:bg-[#093575] text-white text-xs font-semibold cursor-pointer"
              >
                Finalize &amp; Lock Receipt
              </button>
            </div>
          )}

          {decision.status === 'finalized' && (
            <div className="pt-3 border-t border-slate-200 flex justify-end">
              <button
                type="button"
                onClick={() => onStartSupersede(decision)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 bg-[#F5F8FC] hover:bg-[#EBF2FC] text-[#0E4DA4] text-xs font-semibold cursor-pointer"
              >
                Issue Superseding Receipt
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
