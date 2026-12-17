import { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Pause,
  Play,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  formatBytes,
  formatDurationSec,
  validateSafeMediaUrl,
  type ChatMessage,
} from '../lib/chatLogic';

interface MediaMessageContentProps {
  message: ChatMessage;
  isMine: boolean;
  attachmentStatus?: 'loading' | 'loaded' | 'error';
  attachmentError?: string;
  onRequestHydrate?: (conversationId: string, attachmentId: string, forceRetry?: boolean) => void;
}

export function MediaMessageContent({
  message,
  isMine,
  attachmentStatus,
  attachmentError,
  onRequestHydrate,
}: MediaMessageContentProps) {
  const safeUrl = validateSafeMediaUrl(message.mediaDataUrl);
  const hasError = attachmentStatus === 'error' || Boolean(attachmentError);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  // Voice note playback state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);
  const [progress, setProgress] = useState(0);
  const [currentSec, setCurrentSec] = useState(0);

  useEffect(() => {
    if (!safeUrl && message.attachmentId && onRequestHydrate && !hasError) {
      onRequestHydrate(message.conversationId, message.attachmentId, false);
    }
  }, [safeUrl, message.attachmentId, message.conversationId, onRequestHydrate, hasError]);

  const toggleVoicePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => undefined);
    } else {
      el.pause();
    }
  };

  const cycleRate = () => {
    const next: 1 | 1.5 | 2 = playbackRate === 1 ? 1.5 : playbackRate === 1.5 ? 2 : 1;
    setPlaybackRate(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = next;
    }
  };

  if (message.type === 'IMAGE') {
    return (
      <div className="space-y-1.5 mb-1.5">
        {safeUrl ? (
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label={`View image ${message.mediaName || 'photo'}`}
            className="block rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100 cursor-pointer max-w-full"
          >
            <img
              src={safeUrl}
              alt={message.mediaName || 'Shared photo'}
              referrerPolicy="no-referrer"
              className="max-h-72 w-auto max-w-full object-contain bg-slate-100"
            />
          </button>
        ) : hasError ? (
          <button
            type="button"
            onClick={() =>
              message.attachmentId &&
              onRequestHydrate?.(message.conversationId, message.attachmentId, true)
            }
            className="h-36 w-52 max-w-full rounded-xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center gap-2 px-3 text-center text-xs text-slate-600 hover:bg-slate-200/70 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-[#0E4DA4]" />
            <span>{attachmentError || 'Tap to load original photo'}</span>
          </button>
        ) : (
          <div className="h-36 w-52 max-w-full rounded-xl bg-slate-100 border border-slate-200 flex flex-col items-center justify-center gap-1.5 text-xs text-slate-500">
            <ImageIcon className="w-4 h-4 text-[#0E4DA4] animate-pulse" />
            <span>Loading full photo...</span>
          </div>
        )}

        {Boolean(message.mediaSize) && (
          <p className="text-[11px] text-slate-500 tabular-nums">
            Original · {formatBytes(message.mediaSize)}
          </p>
        )}

        {lightboxOpen && safeUrl && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Image preview"
            className="fixed inset-0 z-50 bg-slate-950/90 flex flex-col items-center justify-center p-4 safe-pt safe-pb"
            onClick={() => setLightboxOpen(false)}
          >
            <div className="w-full max-w-3xl flex items-center justify-between gap-3 mb-3">
              <a
                href={safeUrl}
                download={message.mediaName || 'chatme-photo.jpg'}
                onClick={(e) => e.stopPropagation()}
                aria-label="Download original photo"
                className="min-h-[44px] px-3.5 rounded-xl bg-white/15 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-white/25"
              >
                <Download className="w-4 h-4" />
                Save Photo
              </a>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                aria-label="Close image preview"
                className="min-w-[44px] min-h-[44px] rounded-xl bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={safeUrl}
              alt={message.mediaName || 'Shared photo'}
              referrerPolicy="no-referrer"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[80dvh] max-w-full rounded-2xl object-contain"
            />
          </div>
        )}
      </div>
    );
  }

  if (message.type === 'VIDEO') {
    return (
      <div className="space-y-1.5 mb-1.5">
        {safeUrl ? (
          <video
            controls
            playsInline
            preload="metadata"
            src={safeUrl}
            className="max-h-64 w-full rounded-xl border border-slate-200 bg-slate-950"
          />
        ) : (
          <div className="h-32 w-56 max-w-full rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Film className="w-4 h-4" />
            Loading video clip...
          </div>
        )}
        <p className="text-[11px] text-slate-500 tabular-nums">
          {message.mediaName || 'Video'} · {formatBytes(message.mediaSize)}
          {message.mediaDurationSec ? ` · ${formatDurationSec(message.mediaDurationSec)}` : ''}
        </p>
      </div>
    );
  }

  if (message.type === 'DOCUMENT') {
    return (
      <div
        className={`mb-1.5 rounded-xl border px-3 py-2.5 flex items-center gap-3 ${
          isMine ? 'bg-white/80 border-[#0E4DA4]/20' : 'bg-[#F8FAFC] border-slate-200'
        }`}
      >
        <div className="w-9 h-9 rounded-lg bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
          <FileText className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-slate-900 truncate">
            {message.mediaName || 'Document'}
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {formatBytes(message.mediaSize)}
          </p>
        </div>
        {safeUrl ? (
          <a
            href={safeUrl}
            download={message.mediaName || 'document'}
            aria-label={`Download ${message.mediaName || 'document'}`}
            className="min-w-[36px] min-h-[36px] rounded-lg bg-[#0E4DA4] text-white flex items-center justify-center hover:bg-[#093575] shrink-0"
          >
            <Download className="w-4 h-4" />
          </a>
        ) : (
          <span className="text-[11px] text-slate-400">Syncing</span>
        )}
      </div>
    );
  }

  if (message.type === 'VOICE') {
    return (
      <div className="mb-1 min-w-[200px] sm:min-w-[250px] flex items-center gap-2.5">
        {safeUrl && (
          <audio
            ref={audioRef}
            src={safeUrl}
            preload="metadata"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setIsPlaying(false);
              setProgress(0);
              setCurrentSec(0);
            }}
            onTimeUpdate={(e) => {
              const el = e.currentTarget;
              setCurrentSec(el.currentTime);
              const dur =
                el.duration && Number.isFinite(el.duration)
                  ? el.duration
                  : message.mediaDurationSec || 1;
              setProgress(Math.min(100, Math.round((el.currentTime / Math.max(1, dur)) * 100)));
            }}
          />
        )}

        <button
          type="button"
          onClick={toggleVoicePlay}
          disabled={!safeUrl}
          aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
          className="w-9 h-9 rounded-full bg-[#0E4DA4] text-white flex items-center justify-center hover:bg-[#093575] disabled:opacity-40 cursor-pointer shrink-0"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
            <div
              className="h-full bg-[#0E4DA4] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
            <span>{formatDurationSec(isPlaying ? currentSec : message.mediaDurationSec)}</span>
            <span>{formatBytes(message.mediaSize)}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={cycleRate}
          aria-label="Change voice playback speed"
          className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-slate-700 tabular-nums cursor-pointer shrink-0"
        >
          {playbackRate}x
        </button>
      </div>
    );
  }

  return null;
}
