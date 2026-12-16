import { Check, Copy, Smartphone, X } from 'lucide-react';
import { useState } from 'react';

interface MobileApkModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const COMMANDS = [
  {
    label: '1. Start Postgres & Redis locally',
    cmd: 'docker compose up -d postgres redis',
  },
  {
    label: '2. Run ChatMe Backend & Prisma',
    cmd: 'cd apps/server && npm install && npx prisma migrate dev && npm run dev',
  },
  {
    label: '3. Build Installable Android APK (Expo EAS)',
    cmd: 'cd apps/mobile && npm install && npx eas-cli build -p android --profile preview',
  },
];

export function MobileApkModal({ isOpen, onClose }: MobileApkModalProps) {
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  if (!isOpen) return null;

  const handleCopy = async (text: string, idx: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mobile-apk-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 id="mobile-apk-title" className="font-display text-lg font-bold text-slate-900">
                ChatMe Mobile App & Android APK
              </h2>
              <p className="text-xs text-slate-500">
                Expo React Native Development Build + SQLite + FCM + Google Sign-In
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mobile guide"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <p className="text-sm text-slate-600 leading-relaxed">
            The complete React Native mobile app lives in <code className="text-[#0E4DA4] font-semibold">apps/mobile</code> and the dedicated Postgres/Redis/Socket.IO server lives in <code className="text-[#0E4DA4] font-semibold">apps/server</code>. Run these commands on your machine to start the stack and generate an installable Android APK:
          </p>

          {COMMANDS.map((item, idx) => (
            <div key={item.label} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold text-slate-700">{item.label}</span>
                <button
                  type="button"
                  onClick={() => handleCopy(item.cmd, idx)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-[#0E4DA4] hover:bg-[#EBF2FC] transition-colors cursor-pointer"
                >
                  {copiedIdx === idx ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedIdx === idx ? 'Copied' : 'Copy'}
                </button>
              </div>
              <pre className="font-mono text-xs text-slate-800 overflow-x-auto whitespace-pre-wrap break-all">
                {item.cmd}
              </pre>
            </div>
          ))}
        </div>

        <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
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
