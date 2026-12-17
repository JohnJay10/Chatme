import { Check, Copy, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { isNativeMobileApp } from '../lib/nativeMobile';

interface MobileApkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STEPS = [
  {
    label: '1. Sync ChatMe into the native Android Capacitor project',
    cmd: 'npm run cap:sync',
  },
  {
    label: '2. Build an installable Android APK (Android Studio or CLI)',
    cmd: 'npm run apk:build\n# Output: android/app/build/outputs/apk/debug/app-debug.apk',
  },
  {
    label: '3. Or open in Android Studio to run on USB / build Play Store AAB',
    cmd: 'npm run cap:android',
  },
  {
    label: '4. Fix [28444] / Google Sign-In: register Android SHA-1 & google-services.json',
    cmd: 'Firebase Console (biodata-504611) → Project Settings → Add Android app:\nPackage: com.chatme.biroblue\nAdd your APK SHA-1 fingerprint (keytool -printcert -jarfile app-debug.apk)\nDownload google-services.json → android/app/google-services.json (or GitHub secret GOOGLE_SERVICES_JSON)',
  },
];

export function MobileApkModal({ isOpen, onClose }: MobileApkModalProps) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const { isInstallable, install } = usePWAInstall();
  const isNative = isNativeMobileApp();

  if (!isOpen) return null;

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-deploy-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-5 sm:p-6 shadow-xl max-h-[90dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 id="mobile-deploy-title" className="font-display text-lg font-bold text-slate-900">
                Native Android APK & Mobile App
              </h2>
              <p className="text-xs text-slate-500">
                Capacitor Android Project (<code className="text-[#0E4DA4]">com.chatme.biroblue</code>) + Standalone PWA
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mobile app guide"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          {isNative ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
              You are running inside the native ChatMe mobile application.
            </div>
          ) : (
            <p className="text-sm text-slate-600 leading-relaxed">
              This project includes a native Android app shell under <code className="text-[#0E4DA4] font-semibold">android/</code> plus a GitHub Actions APK builder (<code className="text-[#0E4DA4] font-semibold">.github/workflows/build-android-apk.yml</code>), so you can install ChatMe as a real standalone Android APK — not a browser tab or extension.
            </p>
          )}

          {STEPS.map((item, idx) => (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-slate-800">{item.label}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(item.cmd, idx)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-[#0E4DA4] hover:bg-[#EBF2FC] transition-colors cursor-pointer shrink-0"
                >
                  {copiedIdx === idx ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedIdx === idx ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="font-mono text-xs text-slate-700 overflow-x-auto whitespace-pre-wrap break-words">
                {item.cmd}
              </pre>
            </div>
          ))}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          {!isNative && isInstallable ? (
            <button
              type="button"
              onClick={() => void install()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] text-sm font-semibold hover:bg-[#DCE8FA] cursor-pointer"
            >
              <Smartphone className="w-4 h-4" />
              Install Standalone App
            </button>
          ) : (
            <span className="text-xs text-slate-500">
              Package ID: <code className="text-[#0E4DA4]">com.chatme.biroblue</code>
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#0E4DA4] text-white text-sm font-semibold hover:bg-[#093575] transition-colors cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
