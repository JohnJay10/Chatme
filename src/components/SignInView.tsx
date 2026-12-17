import { useRef, useState, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ChatMeLogo } from './ChatMeLogo';
import { OnboardingStage } from './OnboardingStage';
import { PWAInstallButton } from './PWAInstallButton';
import {
  ONBOARDING_SLIDES,
  clampOnboardingStep,
  nextOnboardingStep,
  prevOnboardingStep,
  resolveSwipeDeltaStep,
} from '../lib/onboardingSlides';

interface SignInViewProps {
  onGoogleSignIn: () => void;
  onGoogleRedirectSignIn?: () => void;
  isSigningIn: boolean;
  authError: string | null;
}

export function SignInView({
  onGoogleSignIn,
  onGoogleRedirectSignIn,
  isSigningIn,
  authError,
}: SignInViewProps) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState<'next' | 'prev'>('next');
  const swipeStartXRef = useRef<number | null>(null);

  const slide = ONBOARDING_SLIDES[step];
  const isFirst = step === 0;
  const isLast = step === ONBOARDING_SLIDES.length - 1;

  const goToStep = (target: number) => {
    const clamped = clampOnboardingStep(target);
    if (clamped === step) return;
    setDirection(clamped > step ? 'next' : 'prev');
    setStep(clamped);
  };

  const handleNext = () => {
    if (isLast) return;
    setDirection('next');
    setStep((cur) => nextOnboardingStep(cur));
  };

  const handlePrev = () => {
    if (isFirst) return;
    setDirection('prev');
    setStep((cur) => prevOnboardingStep(cur));
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    swipeStartXRef.current = e.clientX;
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    if (swipeStartXRef.current === null) return;
    const deltaX = e.clientX - swipeStartXRef.current;
    swipeStartXRef.current = null;
    const next = resolveSwipeDeltaStep(deltaX, step);
    if (next !== step) {
      setDirection(next > step ? 'next' : 'prev');
      setStep(next);
    }
  };

  const copyAnimClass =
    direction === 'next' ? 'animate-chatme-slide-next' : 'animate-chatme-slide-prev';

  return (
    <div className="min-h-dvh lg:min-h-dvh h-dvh lg:h-auto bg-[#F5F8FC] flex flex-col overflow-hidden lg:overflow-visible">
      {/* App Header Bar */}
      <header className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2.5 sm:py-4 flex items-center justify-between gap-4 shrink-0 bg-white lg:bg-transparent border-b border-slate-100 lg:border-none">
        <ChatMeLogo size={36} />
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton compact />
          {!isLast && (
            <button
              type="button"
              onClick={() => goToStep(ONBOARDING_SLIDES.length - 1)}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#0E4DA4] hover:bg-[#EBF2FC] transition-colors cursor-pointer whitespace-nowrap"
            >
              Skip
            </button>
          )}
        </div>
      </header>

      {/* Main Mobile-App Onboarding & Auth Surface */}
      <main className="flex-1 min-h-0 w-full max-w-6xl mx-auto lg:px-6 lg:py-6 flex flex-col lg:justify-center">
        <div className="flex-1 min-h-0 lg:flex-none grid grid-cols-1 lg:grid-cols-12 lg:gap-8 lg:items-stretch bg-white lg:bg-transparent">
          {/* Interactive Visual Stage (Full-Bleed Native Card on Mobile, Left Showcase on Desktop) */}
          <div
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            className="lg:col-span-6 px-4 pt-3 pb-2 lg:p-0 flex flex-col min-h-0 select-none touch-pan-y animate-chatme-fade-up"
          >
            <div className="flex-1 min-h-[240px] lg:min-h-[540px] rounded-3xl lg:rounded-[32px] bg-gradient-to-br from-[#0E4DA4] via-[#0B428F] to-[#072B5E] p-5 sm:p-7 lg:p-8 shadow-lg shadow-[#0E4DA4]/15 flex flex-col justify-between overflow-hidden">
              <OnboardingStage slideId={slide.id} direction={direction} />
            </div>
          </div>

          {/* Onboarding Copy + Touch Pager + Thumb-Zone Google Sign-In */}
          <section
            aria-label="Welcome to ChatMe"
            className="lg:col-span-6 flex flex-col justify-between px-4 sm:px-6 pt-2 pb-4 lg:p-10 lg:bg-white lg:border lg:border-slate-200 lg:rounded-[32px] lg:shadow-xs shrink-0 lg:shrink"
          >
            {/* Dynamic Slide Copy */}
            <div key={`copy-${slide.id}`} className={`space-y-2.5 lg:space-y-4 ${copyAnimClass}`}>
              <div className="flex items-center justify-between gap-2 text-xs text-[#0E4DA4] font-semibold">
                <span>{slide.kicker}</span>
                <span className="text-slate-400 font-medium tabular-nums">
                  {step + 1} / {ONBOARDING_SLIDES.length}
                </span>
              </div>

              <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-[-0.01em] leading-tight text-balance">
                {slide.title}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-xl">
                {slide.description}
              </p>

              {/* Clean unboxed highlights on larger screens */}
              <div className="hidden sm:flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs font-medium text-slate-600">
                {slide.highlights.map((item, idx) => (
                  <span key={item} className="inline-flex items-center gap-3">
                    {idx > 0 && (
                      <span className="text-slate-300" aria-hidden="true">
                        ·
                      </span>
                    )}
                    <span>{item}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Pager Controls + Auth Errors + Primary Action */}
            <div className="mt-4 lg:mt-8 space-y-3.5 safe-pb lg:pb-0">
              {/* Interactive Step Indicator & Prev/Next */}
              <div className="flex items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label="Onboarding steps"
                  className="flex items-center gap-1.5"
                >
                  {ONBOARDING_SLIDES.map((s, idx) => {
                    const active = idx === step;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => goToStep(idx)}
                        aria-label={`Slide ${idx + 1} of ${ONBOARDING_SLIDES.length}: ${s.title}`}
                        aria-current={active ? 'step' : undefined}
                        className="min-h-[36px] min-w-[24px] flex items-center justify-center cursor-pointer"
                      >
                        <span
                          className={`block h-2 rounded-full transition-all duration-200 ${
                            active ? 'w-7 bg-[#0E4DA4]' : 'w-2 bg-slate-300 hover:bg-slate-400'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handlePrev}
                    disabled={isFirst}
                    aria-label="Previous onboarding slide"
                    className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-35 flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    disabled={isLast}
                    aria-label="Next onboarding slide"
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] hover:bg-[#DCE8FA] disabled:opacity-40 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{isLast ? 'Ready' : 'Next'}</span>
                    {!isLast && <ChevronRight className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-800 space-y-2 animate-chatme-fade-up"
                >
                  <p>{authError}</p>
                  {onGoogleRedirectSignIn && (
                    <button
                      type="button"
                      onClick={onGoogleRedirectSignIn}
                      className="text-xs font-semibold text-[#0E4DA4] underline cursor-pointer"
                    >
                      Popup blocked on phone? Tap here to sign in via full-page redirect
                    </button>
                  )}
                </div>
              )}

              {/* Primary Thumb-Zone CTA */}
              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={isSigningIn}
                className="w-full min-h-[52px] px-6 py-3.5 rounded-2xl bg-[#0E4DA4] text-white font-semibold text-sm hover:bg-[#093575] active:scale-[0.985] disabled:opacity-60 transition-all shadow-md shadow-[#0E4DA4]/20 inline-flex items-center justify-center gap-3 whitespace-nowrap cursor-pointer"
              >
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#FFFFFF"
                    d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.48-1.69 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.8 4.18 14.7 3.25 12.18 3.25 7.21 3.25 3.18 7.29 3.18 12.25s4.03 9 9 9c5.19 0 8.64-3.65 8.64-8.79 0-.59-.06-1.04-.17-1.36z"
                  />
                </svg>
                <span>{isSigningIn ? 'Signing in with Google...' : 'Continue with Google'}</span>
              </button>

              <p className="text-center text-xs text-slate-500">
                100% Firebase Google Sign-In · Built for fast &amp; slow networks
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
