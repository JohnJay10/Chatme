import { useState } from 'react';
import {
  Check,
  Copy,
  MessageSquareWarning,
  RefreshCw,
  Send,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import {
  formatSmsFallbackDraft,
  getQueuedCountSummary,
  type OfflineQueueItem,
} from '../lib/phase3Workflows';

interface OfflineQueueBarProps {
  isOffline: boolean;
  queue: OfflineQueueItem[];
  onSyncNow: () => void;
  onDiscardItem: (clientId: string) => void;
  onOpenSmsFallback: () => void;
}

export function OfflineQueueBar({
  isOffline,
  queue,
  onSyncNow,
  onDiscardItem,
  onOpenSmsFallback,
}: OfflineQueueBarProps) {
  const [expanded, setExpanded] = useState(false);
  const summary = getQueuedCountSummary(queue);

  if (!isOffline && summary.total === 0) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[46] w-[calc(100%-24px)] max-w-md chatme-sheet-3d">
      <div className="rounded-2xl bg-slate-900 text-white shadow-xl border border-slate-800 overflow-hidden">
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
          >
            <WifiOff className="w-4 h-4 text-amber-300 shrink-0" strokeWidth={1.75} />
            <span className="text-xs font-medium truncate">
              {isOffline
                ? summary.total > 0
                  ? `Offline · ${summary.total} queued`
                  : 'Offline mode · queuing actions'
                : `${summary.total} item${summary.total === 1 ? '' : 's'} ready to sync`}
            </span>
          </button>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenSmsFallback}
              className="min-h-[34px] px-2.5 rounded-lg bg-slate-800 text-[11px] font-medium text-slate-100 hover:bg-slate-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <MessageSquareWarning className="w-3.5 h-3.5" strokeWidth={1.75} />
              SMS
            </button>
            {!isOffline && summary.total > 0 && (
              <button
                type="button"
                onClick={onSyncNow}
                className="min-h-[34px] px-2.5 rounded-lg bg-[#0E4DA4] text-[11px] font-semibold text-white hover:bg-[#093575] inline-flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                Sync
              </button>
            )}
          </div>
        </div>

        {expanded && (
          <div className="border-t border-slate-800 bg-slate-950/90 max-h-56 overflow-y-auto divide-y divide-slate-800/80">
            {queue.length === 0 ? (
              <p className="px-3.5 py-3 text-[11px] text-slate-400">
                New messages, tasks, and approvals will queue here until you reconnect. Payments never mark as paid offline.
              </p>
            ) : (
              queue.map((item) => (
                <div key={item.clientId} className="px-3.5 py-2.5 flex items-start justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-100 truncate">{item.label}</p>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{item.summary}</p>
                    {item.lastError && (
                      <p className="text-[10px] text-amber-300 mt-0.5">{item.lastError}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Discard ${item.label}`}
                    onClick={() => onDiscardItem(item.clientId)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-800 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface SmsFallbackSheetProps {
  open: boolean;
  workspaceName: string;
  senderName: string;
  onClose: () => void;
}

export function SmsFallbackSheet({
  open,
  workspaceName,
  senderName,
  onClose,
}: SmsFallbackSheetProps) {
  const [phone, setPhone] = useState('');
  const [urgency, setUrgency] = useState<'normal' | 'urgent' | 'safety'>('urgent');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ mode: string; sent: boolean; text: string } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const draft = formatSmsFallbackDraft({
    workspaceName,
    senderName,
    urgency,
    message: message || 'Network issue — please check ChatMe when back online.',
  });

  const handleSend = async () => {
    setErrorMsg(null);
    setResult(null);
    if (!phone.trim()) {
      setErrorMsg('Enter a recipient phone number.');
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/alerts/sms-fallback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recipientPhone: phone.trim(),
          message: draft,
          urgency,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        mode?: string;
        sent?: boolean;
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        setErrorMsg(data.error || 'Could not process SMS fallback.');
        return;
      }
      setResult({
        mode: data.mode || 'unconfigured',
        sent: Boolean(data.sent),
        text: data.message || 'Checked SMS gateway status.',
      });
    } catch {
      setErrorMsg('You are offline right now. Copy the SMS draft below to send from your phone.');
    } finally {
      setSending(false);
    }
  };

  const copyDraft = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      role="dialog"
      aria-label="SMS Fallback Alert"
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md rounded-t-[26px] sm:rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden chatme-sheet-3d safe-pb">
        <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5" />
        <header className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900">SMS Fallback Alert</h3>
            <p className="text-[11px] text-slate-500">Reach teammates when data networks are unstable</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close SMS fallback"
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl text-slate-500 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </header>

        <div className="p-5 space-y-3.5">
          <div className="grid grid-cols-3 gap-2">
            {(['normal', 'urgent', 'safety'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => setUrgency(level)}
                className={`min-h-[40px] rounded-xl text-xs font-semibold capitalize cursor-pointer border transition-colors ${
                  urgency === level
                    ? level === 'safety'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-[#0E4DA4] text-white border-[#0E4DA4]'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {level}
              </button>
            ))}
          </div>

          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Recipient phone (+2348012345678)"
            className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 font-mono"
          />

          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Brief critical alert message…"
            className="w-full p-3 rounded-xl border border-slate-200 text-xs text-slate-900 resize-none"
          />

          <div className="rounded-xl bg-[#F5F8FC] border border-slate-200/80 p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-medium text-slate-600">Preview draft ({draft.length}/300)</span>
              <button
                type="button"
                onClick={() => void copyDraft()}
                className="text-[11px] font-semibold text-[#0E4DA4] inline-flex items-center gap-1 cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <p className="text-xs text-slate-800 leading-relaxed">{draft}</p>
          </div>

          {errorMsg && (
            <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2">
              {errorMsg}
            </p>
          )}
          {result && (
            <p
              role="status"
              className={`text-xs rounded-xl px-3 py-2.5 border ${
                result.sent
                  ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                  : 'text-amber-900 bg-amber-50 border-amber-200'
              }`}
            >
              {result.text}
            </p>
          )}

          <button
            type="button"
            disabled={sending}
            onClick={() => void handleSend()}
            className="w-full min-h-[46px] rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 cursor-pointer chatme-press-3d"
          >
            <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
            {sending ? 'Checking gateway…' : 'Send via SMS Gateway'}
          </button>
        </div>
      </div>
    </div>
  );
}
