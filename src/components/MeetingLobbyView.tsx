import { useEffect, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Lock,
  Mic,
  MicOff,
  Shield,
  Sparkles,
  Users,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';

interface MeetingLobbyViewProps {
  title: string;
  agenda?: string;
  meetingCode: string;
  joinUrl: string;
  currentUserName: string;
  participantCount: number;
  previewStream: MediaStream | null;
  mediaError: string | null;
  muted: boolean;
  videoOff: boolean;
  blurEnabled: boolean;
  audioLevel: number;
  audioDevices: MediaDeviceInfo[];
  videoDevices: MediaDeviceInfo[];
  selectedAudioId: string;
  selectedVideoId: string;
  isLocked: boolean;
  requiresApproval: boolean;
  waitingForAdmission: boolean;
  notStartedMessage?: string | null;
  notStartedCountdown?: string | null;
  onToggleMute: () => void;
  onToggleVideo: () => void;
  onToggleBlur: () => void;
  onSelectAudioDevice: (id: string) => void;
  onSelectVideoDevice: (id: string) => void;
  onJoinNow: () => void;
  onCancel: () => void;
}

export function MeetingLobbyView({
  title,
  agenda,
  meetingCode,
  joinUrl,
  currentUserName,
  participantCount,
  previewStream,
  mediaError,
  muted,
  videoOff,
  blurEnabled,
  audioLevel,
  audioDevices,
  videoDevices,
  selectedAudioId,
  selectedVideoId,
  isLocked,
  requiresApproval,
  waitingForAdmission,
  notStartedMessage,
  notStartedCountdown,
  onToggleMute,
  onToggleVideo,
  onToggleBlur,
  onSelectAudioDevice,
  onSelectVideoDevice,
  onJoinNow,
  onCancel,
}: MeetingLobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const [videoEl, setVideoEl] = useState<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (videoEl) {
      videoEl.srcObject = !videoOff ? previewStream : null;
      if (previewStream && !videoOff) {
        void videoEl.play().catch(() => undefined);
      }
    }
  }, [videoEl, previewStream, videoOff]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const hasVideoTrack = Boolean(
    previewStream && previewStream.getVideoTracks().some((t) => t.readyState === 'live') && !videoOff,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Join ${title}`}
      className="fixed inset-0 z-[70] bg-[#0B1018] text-white flex flex-col overflow-y-auto"
    >
      {/* Top bar */}
      <div className="px-5 py-3.5 border-b border-slate-800/80 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-base font-bold tracking-tight whitespace-nowrap">
            ChatMe Meet
          </span>
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="text-xs text-slate-400 truncate hidden sm:inline">{meetingCode}</span>
        </div>
        <button
          type="button"
          onClick={onCancel}
          aria-label="Leave pre-join lobby"
          className="h-9 w-9 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 inline-flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main split */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          {/* Camera preview */}
          <div className="lg:col-span-7 space-y-3">
            <div className="relative aspect-video w-full rounded-2xl bg-[#131A26] border border-slate-800 overflow-hidden flex items-center justify-center">
              {hasVideoTrack ? (
                <video
                  ref={setVideoEl}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover scale-x-[-1] transition-[filter] duration-200 ${
                    blurEnabled ? 'blur-[2px] brightness-95' : ''
                  }`}
                />
              ) : (
                <div className="flex flex-col items-center gap-3 text-center px-6">
                  <Avatar name={currentUserName} size="lg" />
                  <p className="text-sm font-medium text-slate-300">
                    {videoOff ? 'Camera is off' : mediaError || 'Camera preview ready'}
                  </p>
                </div>
              )}

              {/* Bottom scrim & name + controls */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent pt-10 pb-4 px-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate">
                    {currentUserName}
                  </span>
                  {!muted && (
                    <div
                      aria-label="Microphone level"
                      className="flex items-end gap-0.5 h-3.5"
                    >
                      {[0.18, 0.35, 0.55, 0.78].map((threshold, idx) => (
                        <span
                          key={idx}
                          className={`w-1 rounded-full transition-colors ${
                            audioLevel >= threshold ? 'bg-emerald-400' : 'bg-white/30'
                          }`}
                          style={{ height: `${45 + idx * 18}%` }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={onToggleMute}
                    aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
                    className={`h-11 w-11 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
                      muted
                        ? 'bg-red-600 hover:bg-red-700 text-white'
                        : 'bg-slate-900/80 hover:bg-slate-800 text-white border border-white/20'
                    }`}
                  >
                    {muted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleVideo}
                    aria-label={videoOff ? 'Turn camera on' : 'Turn camera off'}
                    className={`h-11 w-11 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors ${
                      videoOff
                        ? 'bg-red-600 hover:bg-red-700 text-white'
                        : 'bg-slate-900/80 hover:bg-slate-800 text-white border border-white/20'
                    }`}
                  >
                    {videoOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                  </button>

                  <button
                    type="button"
                    onClick={onToggleBlur}
                    aria-label={blurEnabled ? 'Disable soft focus' : 'Enable soft focus'}
                    title={blurEnabled ? 'Soft focus on' : 'Soft focus off'}
                    className={`h-11 px-3.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors border ${
                      blurEnabled
                        ? 'bg-blue-600 border-blue-400 text-white'
                        : 'bg-slate-900/80 hover:bg-slate-800 text-slate-100 border-white/20'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    <span className="hidden sm:inline">Soft focus</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Device selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                aria-label="Select microphone"
                value={selectedAudioId}
                onChange={(e) => onSelectAudioDevice(e.target.value)}
                className="h-9 px-3 rounded-lg bg-[#131A26] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              >
                {audioDevices.length === 0 ? (
                  <option value="">Default microphone</option>
                ) : (
                  audioDevices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Microphone ${idx + 1}`}
                    </option>
                  ))
                )}
              </select>

              <select
                aria-label="Select camera"
                value={selectedVideoId}
                onChange={(e) => onSelectVideoDevice(e.target.value)}
                className="h-9 px-3 rounded-lg bg-[#131A26] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              >
                {videoDevices.length === 0 ? (
                  <option value="">Default camera</option>
                ) : (
                  videoDevices.map((d, idx) => (
                    <option key={d.deviceId || idx} value={d.deviceId}>
                      {d.label || `Camera ${idx + 1}`}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {/* Join card */}
          <div className="lg:col-span-5 space-y-5 text-center lg:text-left">
            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white [text-wrap:balance]">
                {waitingForAdmission ? 'Waiting for host' : 'Ready to join?'}
              </h2>
              <p className="text-sm font-semibold text-slate-200">{title}</p>
              {agenda && <p className="text-xs text-slate-400 leading-relaxed">{agenda}</p>}
              <p className="text-xs text-slate-400 flex items-center justify-center lg:justify-start gap-1.5 tabular-nums pt-1">
                <Users className="w-3.5 h-3.5 text-slate-500" />
                {participantCount === 0
                  ? 'No one has joined yet'
                  : `${participantCount} participant${participantCount === 1 ? '' : 's'} in call`}
                <span aria-hidden="true">·</span>
                <span>{meetingCode}</span>
              </p>
            </div>

            {notStartedMessage && (
              <div className="rounded-xl bg-amber-500/15 border border-amber-500/30 px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2 text-left">
                <Clock className="w-4 h-4 shrink-0" />
                <span>{notStartedMessage}</span>
              </div>
            )}

            {isLocked && !notStartedMessage && (
              <div className="rounded-xl bg-amber-500/15 border border-amber-500/30 px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2 text-left">
                <Lock className="w-4 h-4 shrink-0" />
                <span>The host locked this meeting. You can ask to be admitted once unlocked.</span>
              </div>
            )}

            {requiresApproval && !isLocked && !notStartedMessage && (
              <div className="rounded-xl bg-blue-500/15 border border-blue-500/30 px-3.5 py-2.5 text-xs text-blue-200 flex items-center gap-2 text-left">
                <Shield className="w-4 h-4 shrink-0" />
                <span>
                  {waitingForAdmission
                    ? 'You are in the waiting room. The host has been notified to admit you.'
                    : 'Waiting room is enabled. The host will admit you after you request to join.'}
                </span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5">
              <button
                type="button"
                disabled={waitingForAdmission || isLocked || Boolean(notStartedMessage)}
                onClick={onJoinNow}
                className="h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 disabled:text-slate-400 text-white text-sm font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
              >
                {notStartedMessage
                  ? notStartedCountdown || 'Not started yet'
                  : waitingForAdmission
                  ? 'Waiting to be admitted...'
                  : requiresApproval
                  ? 'Ask to join'
                  : 'Join now'}
              </button>

              <button
                type="button"
                onClick={() => void handleCopy()}
                className="h-11 px-5 rounded-xl bg-[#131A26] hover:bg-[#1C2536] border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" />
                    Invite link copied
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-slate-400" />
                    Copy invite link
                  </>
                )}
              </button>
            </div>

            {mediaError && (
              <p className="text-[11px] text-slate-500 leading-relaxed">
                You can still join with chat, screen share, live notes, and Co-Screen tools even if camera or microphone access is unavailable.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
