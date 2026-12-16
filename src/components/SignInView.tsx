import { ArrowRight, CheckCheck, Smartphone, WifiOff } from 'lucide-react';
import { ChatMeLogo } from './ChatMeLogo';

interface SignInViewProps {
  onGoogleSignIn: () => void;
  onStartDemo: () => void;
  isSigningIn: boolean;
  authError: string | null;
}

export function SignInView({
  onGoogleSignIn,
  onStartDemo,
  isSigningIn,
  authError,
}: SignInViewProps) {
  return (
    <div className="min-h-screen bg-[#F5F8FC] flex flex-col">
      <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
        <ChatMeLogo size={40} />
        <button
          type="button"
          onClick={onStartDemo}
          className="text-sm font-medium text-[#0E4DA4] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
        >
          Open Demo Workspace
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-8 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0E4DA4] mb-3">
                BiroBlue Edition
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight text-balance mb-4">
                Crisp, reliable messaging built for fast and slow networks.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
                Sign in with your Gmail account in one tap. Your chats stay stored locally first, queue cleanly when data drops, and sync live the moment signal returns.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                  {authError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={isSigningIn}
                  className="inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl bg-[#0E4DA4] text-white font-semibold text-sm hover:bg-[#093575] disabled:opacity-60 transition-colors min-h-[48px] whitespace-nowrap cursor-pointer"
                >
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#FFFFFF"
                      d="M21.35 11.1h-9.17v2.98h5.27c-.23 1.48-1.69 4.35-5.27 4.35-3.17 0-5.76-2.63-5.76-5.87s2.59-5.87 5.76-5.87c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.8 4.18 14.7 3.25 12.18 3.25 7.21 3.25 3.18 7.29 3.18 12.25s4.03 9 9 9c5.19 0 8.64-3.65 8.64-8.79 0-.59-.06-1.04-.17-1.36z"
                    />
                  </svg>
                  {isSigningIn ? 'Connecting Gmail...' : 'Continue with Google'}
                </button>

                <button
                  type="button"
                  onClick={onStartDemo}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl border border-slate-200 bg-white text-slate-800 font-semibold text-sm hover:bg-slate-50 transition-colors min-h-[48px] whitespace-nowrap cursor-pointer"
                >
                  Try Offline Demo
                  <ArrowRight className="w-4 h-4 text-[#0E4DA4]" />
                </button>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500">
              <span>Firebase Gmail Auth</span>
              <span aria-hidden="true">·</span>
              <span>Offline Outbox Queue</span>
              <span aria-hidden="true">·</span>
              <span>Live Delivery & Read Ticks</span>
              <span aria-hidden="true">·</span>
              <span>Expo Android APK Ready</span>
            </div>
          </section>

          <aside className="lg:col-span-5 bg-[#0E4DA4] text-white rounded-3xl p-8 sm:p-10 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-8">
                <ChatMeLogo size={48} inverted />
              </div>

              <h2 className="font-display text-xl font-bold mb-6">
                Built for everyday reliability
              </h2>

              <ul className="space-y-5 text-sm text-white/90">
                <li className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <WifiOff className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-white">Offline-First Queue</p>
                    <p className="text-white/75 mt-0.5">
                      Messages save locally right away and flush in order once your connection returns.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <CheckCheck className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-white">Real-Time Ticks & Typing</p>
                    <p className="text-white/75 mt-0.5">
                      Instant sent, delivered, and BiroBlue read ticks paired with live typing indicators.
                    </p>
                  </div>
                </li>
                <li className="flex items-start gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Smartphone className="w-4 h-4 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-white">Installable Android APK</p>
                    <p className="text-white/75 mt-0.5">
                      Includes the Expo React Native project with SQLite, FCM push, and Express backend.
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            <div className="mt-8 pt-6 border-t border-white/15 text-xs text-white/75">
              Zero SMS OTP fees · Sign in securely with Google
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
