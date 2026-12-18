import { useState, type FormEvent } from 'react';
import { Fingerprint, Lock, ShieldCheck } from 'lucide-react';
import { ChatMeLogo } from './ChatMeLogo';

interface AppLockOverlayProps {
  isLocked: boolean;
  biometricAvailable: boolean;
  onUnlockWithPin: (pin: string) => Promise<boolean>;
  onUnlockBiometric: () => void;
}

export function AppLockOverlay({
  isLocked,
  biometricAvailable,
  onUnlockWithPin,
  onUnlockBiometric,
}: AppLockOverlayProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  if (!isLocked) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setChecking(true);
    try {
      const ok = await onUnlockWithPin(pin);
      if (!ok) {
        setError('Incorrect App Lock PIN. Please try again.');
      } else {
        setPin('');
      }
    } finally {
      setChecking(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ChatMe App Lock"
      className="fixed inset-0 z-[80] bg-[#F5F8FC] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-slate-200 rounded-3xl shadow-xl w-full max-w-sm p-6 space-y-5 text-center">
        <div className="flex justify-center">
          <ChatMeLogo size={44} />
        </div>
        <div className="space-y-1">
          <div className="w-11 h-11 rounded-2xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center mx-auto mb-2">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="font-display text-lg font-bold text-slate-900">ChatMe is Locked</h2>
          <p className="text-xs text-slate-500">
            Enter your security PIN or use biometric verification to reveal chats and hidden threads.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-left">
          <label htmlFor="applock-pin-input" className="block text-xs font-semibold text-slate-700">
            Security PIN
          </label>
          <input
            id="applock-pin-input"
            type="password"
            inputMode="numeric"
            autoFocus
            maxLength={8}
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter 4–8 digit PIN"
            className="w-full h-11 px-3.5 rounded-xl border border-slate-200 text-center tracking-widest text-base font-mono text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
          />

          {error && (
            <p role="alert" className="text-xs text-red-700 font-medium">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={checking || pin.trim().length < 4}
            className="w-full h-11 rounded-xl bg-[#0E4DA4] text-white text-sm font-semibold hover:bg-[#093575] disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {checking ? 'Verifying...' : 'Unlock ChatMe'}
          </button>
        </form>

        {biometricAvailable && (
          <button
            type="button"
            onClick={onUnlockBiometric}
            className="w-full h-11 rounded-xl border border-slate-200 bg-[#F5F8FC] text-[#0E4DA4] text-xs font-semibold hover:bg-[#EBF2FC] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Fingerprint className="w-4 h-4" />
            Unlock with Biometrics / Passkey
          </button>
        )}
      </div>
    </div>
  );
}
