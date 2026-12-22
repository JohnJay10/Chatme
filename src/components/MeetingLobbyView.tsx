import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  FlipHorizontal2,
  Lock,
  Mic,
  MicOff,
  Shield,
  Sparkles,
  Users,
  Video,
  VideoOff,
  Volume2,
  X,
} from 'lucide-react';
import { Avatar } from './Avatar';
import type { VirtualBackgroundId } from '../lib/enterpriseLogic';

export const VIRTUAL_BG_OPTIONS: Array<{
  id: VirtualBackgroundId;
  label: string;
  swatchClass: string;
  videoFilterClass: string;
  overlayClass: string;
}> = [
  {
    id: 'none',
    label: 'None',
    swatchClass: 'bg-slate-800 border-slate-600',
    videoFilterClass: '',
    overlayClass: '',
  },
  {
    id: 'blur_soft',
    label: 'Soft Blur',
    swatchClass: 'bg-slate-600/80 border-slate-400',
    videoFilterClass: 'blur-[2.5px] brightness-95 saturate-110',
    overlayClass: 'bg-slate-900/15',
  },
  {
    id: 'blur_strong',
    label: 'Privacy Blur',
    swatchClass: 'bg-slate-500 border-slate-300',
    videoFilterClass: 'blur-[8px] brightness-90 saturate-75',
    overlayClass: 'bg-slate-950/25',
  },
  {
    id: 'studio_blue',
    label: 'BiroBlue',
    swatchClass: 'bg-gradient-to-br from-blue-600 to-indigo-950 border-blue-400',
    videoFilterClass: 'contrast-105 saturate-110',
    overlayClass: 'ring-2 ring-inset ring-blue-400/50 shadow-[inset_0_0_90px_rgba(37,99,235,0.45)]',
  },
  {
    id: 'studio_slate',
    label: 'Slate',
    swatchClass: 'bg-gradient-to-br from-slate-700 to-slate-950 border-slate-400',
    videoFilterClass: 'grayscale-[25%] contrast-110 brightness-95',
    overlayClass: 'ring-2 ring-inset ring-slate-400/40 shadow-[inset_0_0_90px_rgba(15,23,42,0.65)]',
  },
  {
    id: 'studio_warm',
    label: 'Warm Glow',
    swatchClass: 'bg-gradient-to-br from-amber-500/80 to-stone-900 border-amber-300',
    videoFilterClass: 'sepia-[18%] brightness-105 contrast-105',
    overlayClass: 'ring-2 ring-inset ring-amber-300/35 shadow-[inset_0_0_90px_rgba(217,119,6,0.32)]',
  },
];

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
  virtualBg: VirtualBackgroundId;
  mirrorVideo: boolean;
  audioLevel: number;
  audioDevices: MediaDeviceInfo[];
  videoDevices: MediaDeviceInfo[];
  outputDevices: MediaDeviceInfo[];
  selectedAudioId: string;
  selectedVideoId: string;
  selectedOutputId: string;
  isLocked: boolean;
  requiresApproval: boolean;
  waitingForAdmission: boolean;
  onToggleMute: () => void;
  onToggleVideo: () => void;
  onSelectVirtualBg: (bg: VirtualBackgroundId) => void;
  onToggleMirror: () => void;
  onSelectAudioDevice: (id: string) => void;
  onSelectVideoDevice: (id: string) => void;
  onSelectOutputDevice: (id: string) => void;
  onJoinNow: () => void;
  onJoinAudioOnly: () => void;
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
  virtualBg,
  mirrorVideo,
  audioLevel,
  audioDevices,
  videoDevices,
  outputDevices,
  selectedAudioId,
  selectedVideoId,
  selectedOutputId,
  isLocked,
  requiresApproval,
  waitingForAdmission,
  onToggleMute,
  onToggleVideo,
  onSelectVirtualBg,
  onToggleMirror,
  onSelectAudioDevice,
  onSelectVideoDevice,
  onSelectOutputDevice,
  onJoinNow,
  onJoinAudioOnly,
  onCancel,
}: MeetingLobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const [showBgPicker, setShowBgPicker] = useState(false);
  const [testingSpeaker, setTestingSpeaker] = useState(false);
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

  const handleTestSpeaker = async () => {
    setTestingSpeaker(true);
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.16);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.42);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.44);
        setTimeout(() => {
          void ctx.close().catch(() => undefined);
        }, 550);
      }
    } catch {
      // Ignore audio test error
    } finally {
      setTimeout(() => setTestingSpeaker(false), 650);
    }
  };

  const activeBg = VIRTUAL_BG_OPTIONS.find((b) => b.id === virtualBg) || VIRTUAL_BG_OPTIONS[0];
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
          <span className="text-xs text-slate-400 truncate hidden sm:inline font-mono">
            {meetingCode}
          </span>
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
                <>
                  <video
                    ref={setVideoEl}
                    autoPlay
                    playsInline
                    muted
                    className={`w-full h-full object-cover transition-[filter] duration-200 ${
                      mirrorVideo ? 'scale-x-[-1]' : ''
                    } ${activeBg.videoFilterClass}`}
                  />
                  {activeBg.overlayClass && (
                    <div className={`pointer-events-none absolute inset-0 ${activeBg.overlayClass}`} />
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center gap-3 text-center px-6">
                  <Avatar name={currentUserName} size="lg" />
                  <p className="text-sm font-medium text-slate-300">
                    {videoOff ? 'Camera is off' : mediaError || 'Camera preview ready'}
                  </p>
                </div>
              )}

              {/* Bottom scrim & name + controls */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent pt-10 pb-4 px-4 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate">
                    {currentUserName}
                  </span>
                  {!muted && (
                    <div aria-label="Microphone level" className="flex items-end gap-0.5 h-3.5">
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

                <div className="flex items-center justify-center gap-2.5 flex-wrap">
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
                    onClick={() => setShowBgPicker((v) => !v)}
                    aria-label="Choose background effect"
                    className={`h-11 px-3.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors border ${
                      virtualBg !== 'none' || showBgPicker
                        ? 'bg-blue-600 border-blue-400 text-white'
                        : 'bg-slate-900/80 hover:bg-slate-800 text-slate-100 border-white/20'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    <span className="hidden sm:inline">Effects</span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleMirror}
                    aria-label={mirrorVideo ? 'Disable mirror preview' : 'Mirror camera preview'}
                    title="Mirror camera"
                    className={`h-11 w-11 rounded-full inline-flex items-center justify-center cursor-pointer transition-colors border ${
                      mirrorVideo
                        ? 'bg-slate-800 border-white/30 text-white'
                        : 'bg-slate-900/80 hover:bg-slate-800 text-slate-300 border-white/20'
                    }`}
                  >
                    <FlipHorizontal2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {showBgPicker && (
              <div className="p-2.5 rounded-xl bg-[#131A26] border border-slate-800 flex items-center gap-2 overflow-x-auto">
                {VIRTUAL_BG_OPTIONS.map((opt) => {
                  const active = opt.id === virtualBg;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSelectVirtualBg(opt.id)}
                      className={`shrink-0 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        active
                          ? 'border-blue-400 bg-blue-500/20 text-white'
                          : 'border-slate-700 bg-[#0B1018] text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className={`w-3.5 h-3.5 rounded-full border ${opt.swatchClass}`} />
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Device selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                aria-label="Select microphone"
                value={selectedAudioId}
                onChange={(e) => onSelectAudioDevice(e.target.value)}
                className="h-9 px-3 rounded-lg bg-[#131A26] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
              >
                {audioDevices.length === 0 ? (
                  <option value="">Default mic</option>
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

              <div className="flex items-center gap-1.5">
                <select
                  aria-label="Select speaker"
                  value={selectedOutputId}
                  onChange={(e) => onSelectOutputDevice(e.target.value)}
                  className="flex-1 min-w-0 h-9 px-2.5 rounded-lg bg-[#131A26] border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-blue-500"
                >
                  {outputDevices.length === 0 ? (
                    <option value="">Default speaker</option>
                  ) : (
                    outputDevices.map((d, idx) => (
                      <option key={d.deviceId || idx} value={d.deviceId}>
                        {d.label || `Speaker ${idx + 1}`}
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="button"
                  onClick={() => void handleTestSpeaker()}
                  aria-label="Test speaker sound"
                  title="Test speaker"
                  className={`h-9 w-9 rounded-lg border inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                    testingSpeaker
                      ? 'bg-emerald-600/25 border-emerald-500 text-emerald-300'
                      : 'bg-[#131A26] border-slate-800 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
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
                {participantCount} participant{participantCount === 1 ? '' : 's'} invited
                <span aria-hidden="true">·</span>
                <span className="font-mono">{meetingCode}</span>
              </p>
            </div>

            {isLocked && (
              <div className="rounded-xl bg-amber-500/15 border border-amber-500/30 px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2 text-left">
                <Lock className="w-4 h-4 shrink-0" />
                <span>The host locked this meeting. You can ask to be admitted once unlocked.</span>
              </div>
            )}

            {requiresApproval && !isLocked && (
              <div className="rounded-xl bg-blue-500/15 border border-blue-500/30 px-3.5 py-2.5 text-xs text-blue-200 flex items-center gap-2 text-left">
                <Shield className="w-4 h-4 shrink-0" />
                <span>
                  {waitingForAdmission
                    ? 'You are in the waiting room. The host has been notified to admit you.'
                    : 'Waiting room is enabled. The host will admit you after you request to join.'}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={waitingForAdmission || isLocked}
                onClick={onJoinNow}
                className="h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-700 disabled:text-slate-400 text-white text-sm font-semibold cursor-pointer transition-colors"
              >
                {waitingForAdmission
                  ? 'Waiting to be admitted...'
                  : requiresApproval
                    ? 'Ask to join'
                    : 'Join now'}
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={waitingForAdmission || isLocked}
                  onClick={onJoinAudioOnly}
                  className="h-10 px-4 rounded-xl bg-[#131A26] hover:bg-[#1C2536] border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                >
                  <Mic className="w-3.5 h-3.5 text-blue-400" />
                  Audio only
                </button>
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="h-10 px-4 rounded-xl bg-[#131A26] hover:bg-[#1C2536] border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-slate-400" />
                      Copy invite
                    </>
                  )}
                </button>
              </div>
            </div>

            {mediaError && (
              <p className="text-[11px] text-slate-500 leading-relaxed">
                You can still join with chat, screen share, polls, Q&amp;A, and live notes even if camera or microphone access is unavailable.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
