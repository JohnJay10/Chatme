import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, Send } from 'lucide-react';
import type { WorkspaceChannel } from '../lib/enterpriseLogic';
import { draftRippleUpdateMessage, type RippleAlert } from '../lib/phase2Workflows';

interface RippleAlertsViewProps {
  alerts: RippleAlert[];
  channels: WorkspaceChannel[];
  onSendUpdate: (channelId: string, body: string, blockerTaskId: string) => void;
}

export function RippleAlertsView({ alerts, channels, onSendUpdate }: RippleAlertsViewProps) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [targetChannels, setTargetChannels] = useState<Record<string, string>>({});
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});

  if (alerts.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
        <p className="text-sm font-semibold text-slate-800">No ripple alerts right now</p>
        <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
          Link a task with &ldquo;Blocked by&rdquo; when creating it. If a prerequisite task slips past its due date, ChatMe maps affected owners and drafts an update for your review.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3.5">
        <h3 className="font-display text-base font-bold text-slate-900">Ripple Alerts</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          {alerts.length} overdue blocker{alerts.length === 1 ? '' : 's'} · Review and edit before posting — updates are never sent automatically.
        </p>
      </div>

      {alerts.map((alert) => {
        const draftValue = drafts[alert.blockerTaskId] ?? draftRippleUpdateMessage(alert);
        const defaultChannel = alert.channelId || alert.affectedChannelIds[0] || channels[0]?.id || '';
        const selectedChannelId = targetChannels[alert.blockerTaskId] || defaultChannel;
        const alreadySent = Boolean(sentIds[alert.blockerTaskId]);

        return (
          <div key={alert.blockerTaskId} className="bg-white border border-slate-200 rounded-xl p-4 space-y-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="truncate">{alert.blockerTitle}</span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {alert.daysLate} day{alert.daysLate === 1 ? '' : 's'} late · Due {alert.blockerDueDate} · Owner: {alert.blockerOwnerName}
                </p>
              </div>
              <span className="text-xs font-semibold text-amber-800 tabular-nums">
                Blocks {alert.affectedTasks.length} task{alert.affectedTasks.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="rounded-xl bg-[#F5F8FC] border border-slate-200 divide-y divide-slate-200">
              {alert.affectedTasks.map((dep) => (
                <div key={dep.taskId} className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800">
                    {dep.depth > 1 ? `↳ (${dep.depth} hops) ` : '↳ '}
                    {dep.title}
                  </span>
                  <span className="text-slate-500 tabular-nums">
                    {dep.assigneeName} · Due {dep.dueDate}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Draft update for affected team ({alert.affectedOwners.join(', ')})
              </label>
              <textarea
                value={draftValue}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, [alert.blockerTaskId]: e.target.value }))
                }
                rows={4}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 leading-relaxed focus:outline-none focus:border-[#0E4DA4] resize-y"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={selectedChannelId}
                  onChange={(e) =>
                    setTargetChannels((prev) => ({ ...prev, [alert.blockerTaskId]: e.target.value }))
                  }
                  className="min-h-[44px] px-3 rounded-xl border border-slate-200 text-xs text-slate-700 bg-white focus:outline-none focus:border-[#0E4DA4]"
                >
                  {channels.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      Post to #{ch.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!selectedChannelId || !draftValue.trim()}
                  onClick={() => {
                    onSendUpdate(selectedChannelId, draftValue.trim(), alert.blockerTaskId);
                    setSentIds((prev) => ({ ...prev, [alert.blockerTaskId]: true }));
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0E4DA4] hover:bg-[#093575] disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  {alreadySent ? 'Send Again' : 'Send Update'}
                </button>
              </div>
              {alreadySent && (
                <p className="text-[11px] text-emerald-700 font-medium">
                  Update posted to channel.
                </p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
