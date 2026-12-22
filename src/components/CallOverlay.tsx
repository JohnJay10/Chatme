import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Volume2,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { formatDurationSec, type CallSession } from '../lib/chatLogic';

export type CallMediaState = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'failed';

interface CallOverlayProps {
  call: CallSession | null;
  currentUid: string;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  mediaState: CallMediaState;
  isMuted: boolean;
  isCameraOff: boolean;
  callError: string | null;
  onAccept: () => void;
  onDecline: () => void;
  onEnd: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onDismissError: () => void;
}

export function CallOverlay({
  call,
  currentUid,
  localStream,
  remoteStream,
  mediaState,
  isMuted,
  isCameraOff,
  callError,
  onAccept,
  onDecline,
  onEnd,
  onToggleMute,
  onToggleCamera,
  onDismissError,
}: CallOverlayProps) {
  const [minimized, setMinimized] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [hasRemoteVideo, setHasRemoteVideo] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null);
  const [screenNotice, setScreenNotice] = useState<string | null>(null);

  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);

  const stopScreenShare = () => {
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
    }
    setScreenStream(null);
  };

  const toggleScreenShare = async () => {
    if (screenStreamRef.current) {
      stopScreenShare();
      setScreenNotice(null);
      return;
    }
    setScreenNotice(null);
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getDisplayMedia !== 'function') {
      setScreenNotice('Screen sharing is not supported on this device/browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = stream;
      setScreenStream(stream);
      const [track] = stream.getVideoTracks();
      if (track) {
        track.addEventListener('ended', () => {
          screenStreamRef.current = null;
          setScreenStream(null);
        });
      }
    } catch {
      setScreenNotice('Screen sharing was cancelled or blocked.');
    }
  };

  const isCaller = call ? call.callerUid === currentUid : false;
  const peerName = call ? (isCaller ? call.calleeName : call.callerName) : '';
  const peerPhoto = call ? (isCaller ? call.calleePhotoUrl : call.callerPhotoUrl) : '';
  const isIncomingRinging = Boolean(call && !isCaller && call.status === 'RINGING');
  const isSignalingConnected = Boolean(call && call.status === 'CONNECTED');
  const isMediaConnected = isSignalingConnected && mediaState === 'connected';
  const isVideo = call?.callType === 'VIDEO';
  const useVideoElementForPlayback = Boolean(isVideo && !minimized);

  // Reset state when call changes
  useEffect(() => {
    setMinimized(false);
    setElapsedSec(0);
    setAutoplayBlocked(false);
    setHasRemoteVideo(false);
    setScreenNotice(null);
    stopScreenShare();
    return () => {
      stopScreenShare();
    };
  }, [call?.id]);

  // Call duration timer once media (or demo call) is connected
  useEffect(() => {
    if (!isMediaConnected) return;
    const start = Date.now();
    const timer = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [isMediaConnected, call?.id]);

  // Track remote video availability dynamically as tracks arrive
  useEffect(() => {
    if (!remoteStream) {
      setHasRemoteVideo(false);
      return;
    }
    const syncTrackFlags = () => {
      const videoTracks = remoteStream
        .getVideoTracks()
        .filter((t) => t.readyState === 'live');
      setHasRemoteVideo(videoTracks.length > 0);
    };
    syncTrackFlags();
    remoteStream.addEventListener('addtrack', syncTrackFlags);
    remoteStream.addEventListener('removetrack', syncTrackFlags);
    return () => {
      remoteStream.removeEventListener('addtrack', syncTrackFlags);
      remoteStream.removeEventListener('removetrack', syncTrackFlags);
    };
  }, [remoteStream]);

  // Bind remote MediaStream to a single active media element (video when expanded video call, audio otherwise)
  useEffect(() => {
    const targetEl = useVideoElementForPlayback
      ? remoteVideoRef.current
      : remoteAudioRef.current;

    if (useVideoElementForPlayback && remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }
    if (!useVideoElementForPlayback && remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    if (!targetEl) return;
    targetEl.srcObject = remoteStream;
    targetEl.muted = false;
    targetEl.volume = 1;

    if (remoteStream && remoteStream.getTracks().length > 0) {
      targetEl
        .play()
        .then(() => setAutoplayBlocked(false))
        .catch(() => setAutoplayBlocked(true));
    }
  }, [remoteStream, useVideoElementForPlayback, minimized, call?.status, hasRemoteVideo]);

  // Bind local MediaStream preview
  useEffect(() => {
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = localStream;
      if (localStream) {
        void localVideoRef.current.play().catch(() => undefined);
      }
    }
  }, [localStream, minimized, call?.status, isCameraOff]);

  // Bind local screen share preview
  useEffect(() => {
    if (screenVideoRef.current) {
      screenVideoRef.current.srcObject = screenStream;
      if (screenStream) {
        void screenVideoRef.current.play().catch(() => undefined);
      }
    }
  }, [screenStream, minimized]);

  const handleManualUnmutePlayback = () => {
    const targetEl = useVideoElementForPlayback
      ? remoteVideoRef.current
      : remoteAudioRef.current;
    if (!targetEl) return;
    targetEl.muted = false;
    targetEl.volume = 1;
    void targetEl
      .play()
      .then(() => setAutoplayBlocked(false))
      .catch(() => undefined);
  };

  if (!call && !callError) return null;

  if (!call && callError) {
    return (
      <div
        role="alert"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-md rounded-2xl bg-red-600 text-white px-4 py-3 shadow-xl flex items-center justify-between gap-3"
      >
        <p className="text-xs sm:text-sm font-medium">{callError}</p>
        <button
          type="button"
          onClick={onDismissError}
          className="px-2.5 py-1 rounded-lg bg-white/20 text-xs font-semibold hover:bg-white/30 cursor-pointer shrink-0"
        >
          OK
        </button>
      </div>
    );
  }

  if (!call) return null;

  // Compact floating pill when minimized during active call
  if (minimized && !isIncomingRinging) {
    return (
      <div className="fixed top-3 right-3 left-3 sm:left-auto z-50 sm:w-80 rounded-2xl bg-[#0E4DA4] text-white px-4 py-2.5 shadow-xl flex items-center justify-between gap-3 border border-white/15">
        <audio ref={remoteAudioRef} autoPlay playsInline />
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar name={peerName} photoUrl={peerPhoto} size="sm" online />
          <div className="min-w-0">
            <p className="text-xs font-bold truncate">{peerName}</p>
            <p className="text-[11px] text-white/80 tabular-nums">
              {isMediaConnected
                ? formatDurationSec(elapsedSec)
                : isSignalingConnected
                ? 'Connecting audio...'
                : 'Calling...'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setMinimized(false)}
            aria-label="Expand call"
            className="min-w-[36px] min-h-[36px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onEnd}
            aria-label="End call"
            className="min-w-[36px] min-h-[36px] rounded-xl bg-red-600 hover:bg-red-700 flex items-center justify-center cursor-pointer"
          >
            <PhoneOff className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  const statusLabel = isIncomingRinging
    ? isVideo
      ? 'Incoming video call...'
      : 'Incoming voice call...'
    : call.status === 'RINGING'
    ? 'Ringing...'
    : call.status === 'CONNECTED'
    ? mediaState === 'connected'
      ? formatDurationSec(elapsedSec)
      : mediaState === 'reconnecting'
      ? 'Reconnecting audio & video...'
      : mediaState === 'failed'
      ? 'Connection blocked by network'
      : 'Connecting audio & video...'
    : call.status === 'DECLINED'
    ? 'Call declined'
    : call.status === 'MISSED'
    ? 'No answer'
    : 'Call ended';

  const showRemoteVideoFullscreen = Boolean(
    useVideoElementForPlayback && isSignalingConnected && hasRemoteVideo,
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${isVideo ? 'Video' : 'Voice'} call with ${peerName}`}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center sm:p-4"
    >
      {!useVideoElementForPlayback && <audio ref={remoteAudioRef} autoPlay playsInline />}

      <div className="relative w-full h-full sm:h-[580px] sm:max-w-md bg-gradient-to-b from-[#0E4DA4] to-[#072B5E] text-white sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col justify-between p-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* Remote Video Layer (always mounted during video call so stream binds without delay) */}
        {useVideoElementForPlayback && (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className={`absolute inset-0 w-full h-full object-cover z-0 transition-opacity duration-300 ${
              showRemoteVideoFullscreen ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />
        )}

        {/* Top Bar */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="px-3 py-1 rounded-full bg-black/30 backdrop-blur-xs text-xs font-semibold inline-flex items-center gap-1.5">
            {isVideo ? <Video className="w-3.5 h-3.5" /> : <Phone className="w-3.5 h-3.5" />}
            <span>{isVideo ? 'ChatMe Video' : 'ChatMe Voice'}</span>
          </div>

          {!isIncomingRinging && (
            <button
              type="button"
              onClick={() => setMinimized(true)}
              aria-label="Minimize call"
              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Center Identity / Status */}
        <div
          className={`relative z-10 flex flex-col items-center text-center my-auto px-4 ${
            showRemoteVideoFullscreen
              ? 'bg-black/35 rounded-2xl py-2.5 px-4 backdrop-blur-xs self-center mt-2 mb-auto'
              : ''
          }`}
        >
          {!showRemoteVideoFullscreen && (
            <div className="relative mb-5">
              {call.status === 'RINGING' && (
                <span className="absolute -inset-3 rounded-full border-2 border-white/40 animate-ping" />
              )}
              <div className="w-24 h-24 rounded-full bg-white/15 border-2 border-white/30 flex items-center justify-center overflow-hidden">
                {peerPhoto ? (
                  <img
                    src={peerPhoto}
                    alt={peerName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Avatar name={peerName} size="lg" />
                )}
              </div>
            </div>
          )}

          <h2 className="font-display text-2xl font-bold tracking-tight">{peerName}</h2>
          <p className="text-sm text-white/85 mt-1 tabular-nums">{statusLabel}</p>

          {autoplayBlocked && isSignalingConnected && (
            <button
              type="button"
              onClick={handleManualUnmutePlayback}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold shadow-lg cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
              Tap to enable call audio
            </button>
          )}

          {(callError || screenNotice) && (
            <p className="mt-3 text-xs bg-red-600/90 text-white px-3 py-1.5 rounded-xl max-w-xs">
              {callError || screenNotice}
            </p>
          )}
        </div>

        {/* Local Screen Share Preview */}
        {screenStream && (
          <div className="relative z-10 w-full h-44 rounded-2xl overflow-hidden border border-emerald-400/60 bg-black my-2 shadow-lg">
            <video
              ref={screenVideoRef}
              muted
              autoPlay
              playsInline
              className="w-full h-full object-contain"
            />
            <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-emerald-600/90 text-[10px] font-semibold">
              Sharing Your Screen
            </span>
          </div>
        )}

        {/* Local Video Picture-in-Picture (mirrored selfie preview) */}
        {isVideo && localStream && !isCameraOff && !screenStream && (
          <video
            ref={localVideoRef}
            muted
            autoPlay
            playsInline
            className="absolute bottom-28 right-4 z-20 w-24 h-36 sm:w-28 sm:h-40 rounded-2xl object-cover border-2 border-white/50 shadow-lg bg-slate-900 -scale-x-100"
          />
        )}

        {/* Controls */}
        <div className="relative z-10 flex items-center justify-center gap-4 pt-4">
          {isIncomingRinging ? (
            <>
              <button
                type="button"
                onClick={onDecline}
                aria-label="Decline call"
                className="flex flex-col items-center gap-1.5 cursor-pointer"
              >
                <span className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center shadow-lg transition-colors">
                  <PhoneOff className="w-7 h-7" />
                </span>
                <span className="text-xs font-semibold text-white/90">Decline</span>
              </button>

              <button
                type="button"
                onClick={onAccept}
                aria-label="Accept call"
                className="flex flex-col items-center gap-1.5 cursor-pointer"
              >
                <span className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 flex items-center justify-center shadow-lg animate-pulse transition-colors">
                  {isVideo ? <Video className="w-7 h-7" /> : <Phone className="w-7 h-7" />}
                </span>
                <span className="text-xs font-semibold text-white/90">Answer</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                  isMuted ? 'bg-white text-[#0E4DA4]' : 'bg-white/20 hover:bg-white/30 text-white'
                }`}
              >
                {isMuted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
              </button>

              {isVideo && (
                <button
                  type="button"
                  onClick={onToggleCamera}
                  aria-label={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
                  className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isCameraOff ? 'bg-white text-[#0E4DA4]' : 'bg-white/20 hover:bg-white/30 text-white'
                  }`}
                >
                  {isCameraOff ? <VideoOff className="w-6 h-6" /> : <Video className="w-6 h-6" />}
                </button>
              )}

              {isSignalingConnected && (
                <button
                  type="button"
                  onClick={() => void toggleScreenShare()}
                  aria-label={screenStream ? 'Stop sharing screen' : 'Share screen'}
                  title={screenStream ? 'Stop sharing screen' : 'Share screen'}
                  className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    screenStream
                      ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                      : 'bg-white/20 hover:bg-white/30 text-white'
                  }`}
                >
                  {screenStream ? <MonitorOff className="w-6 h-6" /> : <Monitor className="w-6 h-6" />}
                </button>
              )}

              <button
                type="button"
                onClick={onEnd}
                aria-label="End call"
                className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 flex items-center justify-center shadow-lg transition-colors cursor-pointer"
              >
                <PhoneOff className="w-7 h-7" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
