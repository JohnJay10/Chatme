import { useState, type FormEvent } from 'react';
import { CalendarClock, Check, History, X } from 'lucide-react';
import type { BusinessPromise } from '../lib/businessWorkflows';
import { formatTimeShort } from '../lib/chatLogic';

export interface PersonOption {
  uid: string;
  label: string;
}

interface CreatePromiseSheetProps {
  initialTitle: string;
  initialDueDate: string;
  sourceMessageText: string;
  sourceMessageId: string;
  channelId: string;
  defaultPromiserUid: string;
  defaultRequesterUid: string;
  people: PersonOption[];
  sourceLabel?: 'gemini' | 'rule' | 'manual';
  onClose: () => void;
  onConfirmCreate: (input: {
    title: string;
    dueDate: string;
    promiserUid: string;
    promiserName: string;
    requesterUid: string;
    requesterName: string;
    channelId: string;
    sourceMessageId: string;
    proofRequired: boolean;
  }) => void;
}

export function CreatePromiseSheet({
  initialTitle,
  initialDueDate,
  sourceMessageText,
  sourceMessageId,
  channelId,
  defaultPromiserUid,
  defaultRequesterUid,
  people,
  sourceLabel = 'manual',
  onClose,
  onConfirmCreate,
}: CreatePromiseSheetProps) {
  const [title, setTitle] = useState(initialTitle);
  const [dueDate, setDueDate] = useState(initialDueDate);
  const [promiserUid, setPromiserUid] = useState(defaultPromiserUid);
  const [requesterUid, setRequesterUid] = useState(defaultRequesterUid);
  const [proofRequired, setProofRequired] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (cleanTitle.length < 3) {
      setError('Enter a clear promise description.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) {
      setError('Pick a valid due date.');
      return;
    }
    const promiser = people.find((p) => p.uid === promiserUid);
    const requester = people.find((p) => p.uid === requesterUid);
    onConfirmCreate({
      title: cleanTitle.slice(0, 200),
      dueDate,
      promiserUid,
      promiserName: (promiser?.label || 'Member').replace(/\s+\(Me\)$/, ''),
      requesterUid,
      requesterName: (requester?.label || 'Member').replace(/\s+\(Me\)$/, ''),
      channelId,
      sourceMessageId,
      proofRequired,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-promise-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />
        <header className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="create-promise-title" className="font-display text-base font-bold text-slate-900">
              Track as a promise
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {sourceLabel === 'gemini'
                ? 'Suggested from chat · Both people must confirm'
                : sourceLabel === 'rule'
                  ? 'Detected from chat · Both people must confirm'
                  : 'Both people confirm before it becomes active'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close promise dialog"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="rounded-xl bg-[#F5F8FC] border border-slate-200 px-3.5 py-2.5">
            <p className="text-[11px] font-medium text-slate-500">From message</p>
            <p className="text-xs text-slate-800 mt-0.5 line-clamp-3">{sourceMessageText}</p>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Commitment</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (error) setError(null);
              }}
              placeholder="What will be delivered?"
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">Due date</span>
            <input
              type="date"
              required
              value={dueDate}
              onChange={(e) => {
                setDueDate(e.target.value);
                if (error) setError(null);
              }}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:border-[#0E4DA4]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Who promised</span>
              <select
                value={promiserUid}
                onChange={(e) => setPromiserUid(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
              >
                {people.map((p) => (
                  <option key={p.uid} value={p.uid}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700">Confirmed with</span>
              <select
                value={requesterUid}
                onChange={(e) => setRequesterUid(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
              >
                {people.map((p) => (
                  <option key={p.uid} value={p.uid}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex items-start gap-3 py-2 cursor-pointer">
            <input
              type="checkbox"
              checked={proofRequired}
              onChange={(e) => setProofRequired(e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#0E4DA4]"
            />
            <span className="text-xs text-slate-700 leading-relaxed">
              Require proof (photo, file, receipt, or link) before closing this commitment.
            </span>
          </label>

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
              <Check className="w-4 h-4" />
              Create Promise
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ReschedulePromiseSheetProps {
  promise: BusinessPromise;
  onClose: () => void;
  onSubmit: (promiseId: string, newDueDate: string, reason: string) => { ok: boolean; error?: string };
}

export function ReschedulePromiseSheet({
  promise,
  onClose,
  onSubmit,
}: ReschedulePromiseSheetProps) {
  const [newDueDate, setNewDueDate] = useState(promise.dueDate);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const res = onSubmit(promise.id, newDueDate, reason);
    if (!res.ok) {
      setError(res.error || 'Could not update the due date.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reschedule-promise-title"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-3 shrink-0" />
        <header className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="reschedule-promise-title" className="font-display text-base font-bold text-slate-900">
              Change due date
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">
              {promise.title} · Currently {promise.dueDate}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close date change dialog"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto flex-1">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">New due date</span>
            <input
              type="date"
              required
              value={newDueDate}
              onChange={(e) => {
                setNewDueDate(e.target.value);
                if (error) setError(null);
              }}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:border-[#0E4DA4]"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700">
              Reason for date change (required, kept in history)
            </span>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Explain why this deadline is shifting (at least 10 characters)..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
            />
            <span className="text-[11px] text-slate-500 tabular-nums">
              {reason.trim().length}/10 min characters
            </span>
          </label>

          {promise.revisions.length > 0 && (
            <div className="rounded-xl bg-[#F5F8FC] border border-slate-200 p-3 space-y-2">
              <p className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-[#0E4DA4]" />
                Revision history ({promise.revisions.length})
              </p>
              <ul className="space-y-1.5">
                {promise.revisions.map((rev) => (
                  <li key={rev.id} className="text-xs text-slate-600 border-b border-slate-200/70 pb-1.5 last:border-b-0 last:pb-0">
                    <span className="tabular-nums font-semibold text-slate-800">
                      {rev.previousDueDate} → {rev.newDueDate}
                    </span>{' '}
                    · {rev.changedByName} · {formatTimeShort(rev.createdAt)}
                    <p className="text-slate-600 mt-0.5">{rev.reason}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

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
              <CalendarClock className="w-4 h-4" />
              Save Date Change
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
