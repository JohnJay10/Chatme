import { useState } from 'react';
import { Calendar, CheckCircle2, HelpCircle, Sparkles, X } from 'lucide-react';
import type { AISummaryResult } from '../lib/enterpriseLogic';

interface AISummaryModalProps {
  isOpen: boolean;
  targetName: string;
  optInEnabled: boolean;
  messages: Array<{ senderName: string; body: string; createdAt?: string }>;
  authToken?: string | null;
  onToggleOptIn: (enabled: boolean) => void;
  onClose: () => void;
}

export function AISummaryModal({
  isOpen,
  targetName,
  optInEnabled,
  messages,
  authToken,
  onToggleOptIn,
  onClose,
}: AISummaryModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AISummaryResult | null>(null);

  if (!isOpen) return null;

  const handleGenerate = async () => {
    if (!optInEnabled) {
      setError('Opt-in must be enabled for this chat or channel before summarizing.');
      return;
    }
    const textMessages = messages.filter((m) => m.body && m.body.trim().length > 0).slice(-40);
    if (textMessages.length === 0) {
      setError('No unread or recent text messages to summarize.');
      return;
    }

    setLoading(true);
    setError(null);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await fetch('/api/ai-summary', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          channelName: targetName,
          optInEnabled,
          messages: textMessages,
        }),
        signal: controller.signal,
      });
      const data = (await res.json()) as Partial<AISummaryResult> & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || `Summary request failed (${res.status})`);
      }
      setResult({
        decisions: data.decisions || [],
        openQuestions: data.openQuestions || [],
        deadlines: data.deadlines || [],
        summaryBullets: data.summaryBullets || [],
        generatedAt: data.generatedAt || new Date().toISOString(),
        messageCount: data.messageCount || textMessages.length,
      });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        setError('AI Catch-Up Summary request timed out. Please try again.');
      } else {
        setError(err instanceof Error ? err.message : 'Unable to generate AI catch-up summary.');
      }
    } finally {
      window.clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AI Catch-Up Summary"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-xl rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0E4DA4]" />
              AI Catch-Up Summary
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {targetName} · <span className="tabular-nums">{messages.length}</span> recent messages
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Catch-Up Summary"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Per-chat Opt-in toggle */}
          <div className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Opt-in for this chat
              </p>
              <p className="text-xs text-slate-600 mt-0.5">
                Messages are only processed on-demand when AI Catch-Up is enabled here.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={optInEnabled}
              aria-label="Enable AI Catch-Up Summary for this chat"
              onClick={() => onToggleOptIn(!optInEnabled)}
              className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                optInEnabled ? 'bg-[#0E4DA4]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-6 h-6 rounded-full bg-white transition-transform ${
                  optInEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Extracts decisions, open questions, and deadlines from unread history.
            </p>
            <button
              type="button"
              disabled={!optInEnabled || loading}
              onClick={() => void handleGenerate()}
              className="h-10 px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {loading ? 'Summarizing...' : 'Summarize Unread'}
            </button>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
              {error}
            </div>
          )}

          {result && (
            <div className="space-y-4 border-t border-slate-100 pt-4">
              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                  Decisions ({result.decisions.length})
                </h4>
                {result.decisions.length === 0 ? (
                  <p className="text-xs text-slate-500">No explicit decisions identified.</p>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-5">
                    {result.decisions.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <HelpCircle className="w-3.5 h-3.5 text-[#0E4DA4]" />
                  Open Questions ({result.openQuestions.length})
                </h4>
                {result.openQuestions.length === 0 ? (
                  <p className="text-xs text-slate-500">No open questions detected.</p>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-5">
                    {result.openQuestions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-700" />
                  Deadlines ({result.deadlines.length})
                </h4>
                {result.deadlines.length === 0 ? (
                  <p className="text-xs text-slate-500">No deadlines mentioned.</p>
                ) : (
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-5">
                    {result.deadlines.map((dl, i) => (
                      <li key={i}>{dl}</li>
                    ))}
                  </ul>
                )}
              </div>

              {result.summaryBullets.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-1.5">
                  <h4 className="text-xs font-bold text-slate-800">Key Highlights</h4>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-5">
                    {result.summaryBullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
