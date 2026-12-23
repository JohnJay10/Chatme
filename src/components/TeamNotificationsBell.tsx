import { useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCheck,
  ClipboardCheck,
  Monitor,
  PenTool,
  Phone,
  Shield,
  Video,
  Vote,
  X,
} from 'lucide-react';
import {
  countUnreadTeamAlerts,
  isAlertUnreadForUser,
  type LiveTeamCallDoc,
  type TeamActivityAlert,
  type TeamAlertKind,
} from '../lib/enterpriseLogic';

interface TeamNotificationsBellProps {
  alerts: TeamActivityAlert[];
  activeTeamCalls: LiveTeamCallDoc[];
  currentUid: string;
  onMarkAllRead: () => void;
  onMarkAlertRead: (alertId: string) => void;
  onOpenTeam: (teamId: string, alertKind?: TeamAlertKind) => void;
  onJoinCall: (call: LiveTeamCallDoc) => void;
}

function getAlertIcon(kind: TeamAlertKind) {
  switch (kind) {
    case 'call':
      return Phone;
    case 'screen':
      return Monitor;
    case 'coscreen':
      return PenTool;
    case 'meeting':
      return Calendar;
    case 'standup':
      return ClipboardCheck;
    case 'poll':
      return Vote;
    case 'decision':
      return BookOpen;
    case 'role':
      return Shield;
    case 'task':
    default:
      return Video;
  }
}

function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (Number.isNaN(diffSec) || diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const min = Math.floor(diffSec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  return new Date(iso).toLocaleDateString();
}

export function TeamNotificationsBell({
  alerts,
  activeTeamCalls,
  currentUid,
  onMarkAllRead,
  onMarkAlertRead,
  onOpenTeam,
  onJoinCall,
}: TeamNotificationsBellProps) {
  const [open, setOpen] = useState(false);

  const unreadCount = countUnreadTeamAlerts(alerts, currentUid);
  const liveCount = activeTeamCalls.length;
  const totalBadge = unreadCount + liveCount;

  return (
    <div className="fixed bottom-20 right-3 md:bottom-auto md:top-3 md:right-3 z-[45]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={`Team notifications (${totalBadge})`}
        className={`relative h-10 px-3 rounded-full border shadow-md inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors ${
          liveCount > 0
            ? 'bg-emerald-600 text-white border-emerald-500 hover:bg-emerald-700'
            : unreadCount > 0
            ? 'bg-[#0E4DA4] text-white border-[#093575] hover:bg-[#093575]'
            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
        }`}
      >
        <Bell className={`w-4 h-4 ${liveCount > 0 ? 'animate-bounce' : ''}`} />
        <span className="hidden sm:inline">
          {liveCount > 0 ? `${liveCount} Live` : 'Alerts'}
        </span>
        {totalBadge > 0 && (
          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-white text-[#0E4DA4] text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
            {totalBadge > 99 ? '99+' : totalBadge}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Team activity notifications"
          className="absolute bottom-12 right-0 md:bottom-auto md:top-12 w-[320px] sm:w-[360px] max-h-[70vh] rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden flex flex-col"
        >
          <div className="px-4 py-3 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900">Team Live Alerts</p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {liveCount > 0 ? `${liveCount} live now · ` : ''}
                {unreadCount} unread
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="h-7 px-2 rounded-lg text-[11px] font-semibold text-[#0E4DA4] hover:bg-[#EBF2FC] inline-flex items-center gap-1 cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  Read all
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close notifications"
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {activeTeamCalls.length > 0 && (
              <div className="p-3 bg-emerald-50/70 space-y-2">
                <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                  Happening Right Now
                </p>
                {activeTeamCalls.map((call) => (
                  <div
                    key={call.id}
                    className="rounded-xl bg-white border border-emerald-200 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                        {call.title}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        Started by {call.initiatorName} ·{' '}
                        {call.activeParticipantUids.length === 0
                          ? 'Waiting to start'
                          : `${call.activeParticipantUids.length} in call`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onJoinCall(call);
                        setOpen(false);
                      }}
                      className="h-7 px-2.5 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700 cursor-pointer shrink-0"
                    >
                      Join
                    </button>
                  </div>
                ))}
              </div>
            )}

            {alerts.length === 0 && activeTeamCalls.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <Bell className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-semibold text-slate-700">All quiet for now</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Team calls, screen shares, tasks, standups, polls, and decisions appear here live.
                </p>
              </div>
            ) : (
              alerts.slice(0, 30).map((alert) => {
                const Icon = getAlertIcon(alert.kind);
                const unread = isAlertUnreadForUser(alert, currentUid);
                return (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => {
                      if (unread) onMarkAlertRead(alert.id);
                      onOpenTeam(alert.teamId, alert.kind);
                      setOpen(false);
                    }}
                    className={`w-full px-3.5 py-2.5 text-left flex items-start gap-2.5 hover:bg-slate-50 cursor-pointer ${
                      unread ? 'bg-[#F5F8FC]' : 'bg-white'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-lg inline-flex items-center justify-center shrink-0 mt-0.5 ${
                        unread
                          ? 'bg-[#0E4DA4] text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {alert.title}
                        </p>
                        <span className="text-[10px] text-slate-400 shrink-0 tabular-nums">
                          {formatRelativeTime(alert.createdAt)}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 line-clamp-2 mt-0.5">
                        {alert.body}
                      </p>
                      <p className="text-[10px] text-[#0E4DA4] font-medium mt-0.5 truncate">
                        {alert.teamName}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
