export type OnboardingSlideId =
  | 'instant-chat'
  | 'voice-video'
  | 'original-media'
  | 'trusted-contacts';

export interface OnboardingSlide {
  id: OnboardingSlideId;
  kicker: string;
  title: string;
  description: string;
  highlights: string[];
}

export const ONBOARDING_SLIDES: OnboardingSlide[] = [
  {
    id: 'instant-chat',
    kicker: 'Built for everyday messaging',
    title: 'Fast chats that never drop a word',
    description:
      'Messages queue offline automatically when network drops and deliver in order with live BiroBlue read ticks the second signal returns.',
    highlights: ['Offline outbox queue', 'Sent, delivered & read ticks', 'Instant typing state'],
  },
  {
    id: 'voice-video',
    kicker: 'Crystal-clear calling',
    title: 'One-tap voice and video calls',
    description:
      'Start face-to-face video or crisp voice calls directly from any chat with ringtone alerts and quick mute or camera controls.',
    highlights: ['Incoming call ringtone', 'Speaker & mic controls', 'Picture-in-picture video'],
  },
  {
    id: 'original-media',
    kicker: 'Full resolution, zero guesswork',
    title: 'Share original photos and voice notes',
    description:
      'Send uncompressed original photos up to 10 MB, short videos, documents, and voice notes with unread sound alerts and counters.',
    highlights: ['Uncompressed photos', 'Voice notes up to 1 min', 'Unread badge & sound alerts'],
  },
  {
    id: 'trusted-contacts',
    kicker: 'Your circle on your terms',
    title: 'Discover people and start chatting',
    description:
      'Browse registered ChatMe users, send or accept contact requests in one tap, and sign in effortlessly with your verified Google account.',
    highlights: ['One-tap Google Sign-In', 'Contact requests directory', 'Android app & PWA ready'],
  },
];

export function clampOnboardingStep(step: number, total = ONBOARDING_SLIDES.length): number {
  if (total <= 0) return 0;
  if (!Number.isFinite(step)) return 0;
  return Math.max(0, Math.min(Math.trunc(step), total - 1));
}

export function nextOnboardingStep(step: number, total = ONBOARDING_SLIDES.length): number {
  return clampOnboardingStep(step + 1, total);
}

export function prevOnboardingStep(step: number, total = ONBOARDING_SLIDES.length): number {
  return clampOnboardingStep(step - 1, total);
}

export function resolveSwipeDeltaStep(
  deltaX: number,
  currentStep: number,
  thresholdPx = 44,
  total = ONBOARDING_SLIDES.length,
): number {
  if (deltaX <= -thresholdPx) {
    return nextOnboardingStep(currentStep, total);
  }
  if (deltaX >= thresholdPx) {
    return prevOnboardingStep(currentStep, total);
  }
  return clampOnboardingStep(currentStep, total);
}
