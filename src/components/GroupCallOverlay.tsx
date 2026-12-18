import { useState } from 'react';
import { Mic, MicOff, PhoneOff, Users, Video, VideoOff } from 'lucide-react';
import { Avatar } from './Avatar';
import type { GroupCallRecord, WorkspaceMember } from '../lib/enterpriseLogic';

interface GroupCallOverlayProps {
  call: GroupCallRecord | null;
  members: WorkspaceMember[];
  onEndCall: () => void;
}

export function GroupCallOverlay({ call, members, onEndCall }: GroupCallOverlayProps) {
  const [muted, setMuted] = useState(false);
  const [videoOff, setVideoOff] = useState(false);

  if (!call) return null;

  const participantList = call.participantUids.map((uid) => {
    const found = members.find((m) => m.uid === uid);
    return {
      uid,
      name: found?.displayName || uid,
      role: found?.role || 'member',
    };
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Group Voice & Video Call"
      className="fixed inset-0 z-[70] bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl p-5 sm:p-6 text-white space-y-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-[#60A5FA]" />
              {call.title}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {call.callType === 'VIDEO' ? 'Group Video Call' : 'Group Voice Call'} ·{' '}
              <span className="tabular-nums">{participantList.length}</span> participants connected
            </p>
          </div>
          <span className="text-xs font-mono text-emerald-400 tabular-nums">LIVE</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {participantList.map((p, idx) => (
            <div
              key={p.uid}
              className="rounded-2xl bg-slate-800/80 border border-slate-700 p-4 flex flex-col items-center justify-center gap-2 min-h-[140px]"
            >
              <Avatar name={p.name} size="lg" online />
              <div className="text-center">
                <p className="text-sm font-semibold text-white truncate max-w-[160px]">{p.name}</p>
                <p className="text-[11px] text-slate-400 capitalize">
                  {idx === 0 && muted ? 'Muted' : p.role}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
            className={`min-w-[48px] min-h-[48px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
              muted ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-slate-800 text-white hover:bg-slate-700'
            }`}
          >
            {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {muted ? 'Muted' : 'Mute'}
          </button>

          {call.callType === 'VIDEO' && (
            <button
              type="button"
              onClick={() => setVideoOff((v) => !v)}
              aria-label={videoOff ? 'Turn camera on' : 'Turn camera off'}
              className={`min-w-[48px] min-h-[48px] px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 cursor-pointer ${
                videoOff ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40' : 'bg-slate-800 text-white hover:bg-slate-700'
              }`}
            >
              {videoOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
              {videoOff ? 'Camera Off' : 'Camera On'}
            </button>
          )}

          <button
            type="button"
            onClick={onEndCall}
            aria-label="Leave group call"
            className="min-w-[48px] min-h-[48px] px-5 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 inline-flex items-center gap-2 cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
            Leave Call
          </button>
        </div>
      </div>
    </div>
  );
}
