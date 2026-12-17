import { useState } from 'react';
import {
  Bell,
  Check,
  CheckCheck,
  Image as ImageIcon,
  Mic,
  Phone,
  ShieldCheck,
  UserPlus,
  Video,
  Wifi,
} from 'lucide-react';
import type { OnboardingSlideId } from '../lib/onboardingSlides';

interface OnboardingStageProps {
  slideId: OnboardingSlideId;
  direction: 'next' | 'prev';
}

export function OnboardingStage({ slideId, direction }: OnboardingStageProps) {
  const [previewMuted, setPreviewMuted] = useState(false);
  const [previewVideoOn, setPreviewVideoOn] = useState(true);
  const [previewAccepted, setPreviewAccepted] = useState(false);

  const animClass =
    direction === 'next' ? 'animate-chatme-slide-next' : 'animate-chatme-slide-prev';

  if (slideId === 'instant-chat') {
    return (
      <div
        key={slideId}
        className={`w-full h-full flex flex-col justify-between text-white ${animClass}`}
      >
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-white/15">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-white text-[#0E4DA4] font-display font-bold text-sm flex items-center justify-center shrink-0">
              TA
            </div>
            <div className="min-w-0">
              <p className="font-display font-bold text-sm truncate">Tunde Adebayo</p>
              <p className="text-xs text-white/75 truncate">typing...</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-white/80 shrink-0">
            <Phone className="w-4 h-4" />
            <Video className="w-4 h-4 ml-2" />
          </div>
        </div>

        <div className="py-4 space-y-3 my-auto">
          <div
            className="animate-chatme-bubble-pop max-w-[85%] rounded-2xl rounded-bl-sm bg-white/15 backdrop-blur-xs px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed"
            style={{ animationDelay: '60ms' }}
          >
            <p>Just got to Victoria Island. Network flickered on the bridge.</p>
            <span className="block text-[10px] text-white/65 mt-1 text-right tabular-nums">
              09:41 AM
            </span>
          </div>

          <div
            className="animate-chatme-bubble-pop ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-white text-slate-900 px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed shadow-md"
            style={{ animationDelay: '150ms' }}
          >
            <p className="font-medium">No worries! ChatMe queued everything offline and synced it live.</p>
            <div className="flex items-center justify-end gap-1 mt-1 text-[10px] text-slate-500 tabular-nums">
              <span>09:42 AM</span>
              <CheckCheck className="w-3.5 h-3.5 text-[#0E4DA4]" />
            </div>
          </div>

          <div
            className="animate-chatme-bubble-pop max-w-[78%] rounded-2xl rounded-bl-sm bg-white/15 backdrop-blur-xs px-3.5 py-2.5 text-xs sm:text-sm"
            style={{ animationDelay: '240ms' }}
          >
            <p>Those BiroBlue read ticks are instant.</p>
          </div>
        </div>

        <div className="pt-3 border-t border-white/15 flex items-center justify-between text-xs text-white/80">
          <span className="inline-flex items-center gap-1.5">
            <Wifi className="w-3.5 h-3.5" />
            <span>Offline Queue Ready</span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-white">
            <Bell className="w-3.5 h-3.5" />
            <span>Sound Alerts On</span>
          </span>
        </div>
      </div>
    );
  }

  if (slideId === 'voice-video') {
    return (
      <div
        key={slideId}
        className={`w-full h-full flex flex-col justify-between text-white ${animClass}`}
      >
        <div className="flex items-center justify-between text-xs text-white/80">
          <span className="font-semibold">ChatMe Voice &amp; Video</span>
          <span className="tabular-nums">02:18 HD</span>
        </div>

        <div className="my-auto py-5 flex flex-col items-center text-center">
          <div className="relative mb-5 flex items-center justify-center">
            <span className="absolute -inset-4 rounded-full border border-white/30 animate-chatme-ripple" />
            <span
              className="absolute -inset-7 rounded-full border border-white/20 animate-chatme-ripple"
              style={{ animationDelay: '700ms' }}
            />
            <div className="w-20 h-20 rounded-full bg-white text-[#0E4DA4] font-display font-extrabold text-2xl flex items-center justify-center shadow-lg">
              CO
            </div>
          </div>

          <h3 className="font-display text-lg sm:text-xl font-bold">Chidinma Okafor</h3>
          <p className="text-xs text-white/80 mt-1">
            {previewMuted
              ? 'Microphone muted in preview'
              : previewVideoOn
              ? 'Connected · HD voice & video'
              : 'Connected · Voice-only mode'}
          </p>

          <div
            className="mt-5 h-7 flex items-center justify-center gap-1.5"
            aria-hidden="true"
          >
            {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
              <span
                key={idx}
                className={`w-1 rounded-full bg-white/85 ${
                  previewMuted ? 'h-1.5 opacity-40' : 'h-6 animate-chatme-wave'
                }`}
                style={{ animationDelay: `${idx * 110}ms` }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setPreviewMuted((v) => !v)}
            aria-label={previewMuted ? 'Unmute call preview' : 'Mute call preview'}
            className={`min-h-[44px] px-4 rounded-2xl text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer ${
              previewMuted
                ? 'bg-white text-[#0E4DA4]'
                : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
          >
            <Mic className="w-4 h-4" />
            <span>{previewMuted ? 'Muted' : 'Mic On'}</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewVideoOn((v) => !v)}
            aria-label={previewVideoOn ? 'Turn off video preview' : 'Turn on video preview'}
            className={`min-h-[44px] px-4 rounded-2xl text-xs font-semibold inline-flex items-center gap-2 transition-colors shadow-md cursor-pointer ${
              previewVideoOn
                ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>{previewVideoOn ? 'Video On' : 'Audio Only'}</span>
          </button>
        </div>
      </div>
    );
  }

  if (slideId === 'original-media') {
    return (
      <div
        key={slideId}
        className={`w-full h-full flex flex-col justify-between text-white ${animClass}`}
      >
        <div className="flex items-center justify-between text-xs text-white/80 pb-3 border-b border-white/15">
          <span className="font-semibold">Original Quality Media</span>
          <span>Up to 10 MB · Zero Compression</span>
        </div>

        <div className="my-auto py-4 space-y-3">
          <div className="animate-chatme-float rounded-2xl bg-white text-slate-900 p-3 shadow-lg">
            <div className="h-28 sm:h-32 rounded-xl bg-gradient-to-br from-[#0E4DA4] via-[#1B68D2] to-[#08306B] flex flex-col items-center justify-center text-white relative overflow-hidden">
              <ImageIcon className="w-8 h-8 mb-1.5 opacity-95" />
              <span className="text-xs font-semibold">Lagos_Skyline_Original.jpg</span>
              <span className="text-[11px] text-white/80 tabular-nums mt-0.5">
                4.8 MB · 100% Full Resolution
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600 px-1">
              <span className="font-semibold text-slate-900">Ready on mobile &amp; desktop</span>
              <CheckCheck className="w-4 h-4 text-[#0E4DA4]" />
            </div>
          </div>

          <div className="rounded-2xl bg-white/15 px-3.5 py-2.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-white text-[#0E4DA4] flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="h-1.5 rounded-full bg-white/25 overflow-hidden">
                <div className="h-full w-2/3 bg-white rounded-full" />
              </div>
              <div className="flex items-center justify-between text-[11px] text-white/80 mt-1 tabular-nums">
                <span>Voice note</span>
                <span>0:18 · 1.5x</span>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between text-xs text-white/80">
          <span>Unread counters synced live</span>
          <span className="font-semibold text-white">3 unread · 12 received</span>
        </div>
      </div>
    );
  }

  return (
    <div
      key={slideId}
      className={`w-full h-full flex flex-col justify-between text-white ${animClass}`}
    >
      <div className="flex items-center justify-between text-xs text-white/80 pb-3 border-b border-white/15">
        <span className="font-semibold">Registered ChatMe Directory</span>
        <span>One-tap add</span>
      </div>

      <div className="my-auto py-4 space-y-3">
        <div className="rounded-2xl bg-white text-slate-900 p-4 shadow-lg space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#EBF2FC] text-[#0E4DA4] font-display font-bold text-sm flex items-center justify-center shrink-0">
              MI
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-display font-bold text-sm text-slate-900 truncate">
                Musa Ibrahim
              </p>
              <p className="text-xs text-slate-500 truncate">Abuja · Sent you a contact request</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPreviewAccepted((v) => !v)}
              className="flex-1 min-h-[40px] rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              {previewAccepted ? <Check className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
              <span>{previewAccepted ? 'Connected in Contacts' : 'Add to Contacts'}</span>
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-white/15 px-3.5 py-3 flex items-center gap-3 text-xs">
          <ShieldCheck className="w-5 h-5 text-white shrink-0" />
          <p className="text-white/90 leading-snug">
            Verified Google Sign-In keeps your account portable between Android app and web.
          </p>
        </div>
      </div>

      <div className="pt-2 flex items-center justify-between text-xs text-white/80">
        <span>Android Native Shell</span>
        <span className="font-semibold text-white">Ready to launch</span>
      </div>
    </div>
  );
}
