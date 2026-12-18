import { Moon, Star, X } from 'lucide-react';
import type { ContactItem } from '../lib/chatLogic';
import { evaluateFocusRouting, type FocusModeSettings } from '../lib/enterpriseLogic';

interface FocusModeModalProps {
  isOpen: boolean;
  settings: FocusModeSettings;
  contacts: ContactItem[];
  onChange: (next: FocusModeSettings) => void;
  onClose: () => void;
}

export function FocusModeModal({
  isOpen,
  settings,
  contacts,
  onChange,
  onClose,
}: FocusModeModalProps) {
  if (!isOpen) return null;

  const standardEval = evaluateFocusRouting(settings, 'non_vip_preview');
  const toggleVip = (uid: string) => {
    const exists = settings.vipUids.includes(uid);
    onChange({
      ...settings,
      vipUids: exists
        ? settings.vipUids.filter((id) => id !== uid)
        : [...settings.vipUids, uid],
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Focus Mode Settings"
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-slate-200 shadow-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
              <Moon className="w-4 h-4 text-[#0E4DA4]" />
              Focus Mode &amp; Work Hours
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Auto-replies, Do-Not-Disturb schedules, and VIP breakthrough contacts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Focus Mode"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Master Toggle */}
          <div className="rounded-2xl border border-slate-200 bg-[#F5F8FC] p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">Enable Focus Mode</p>
              <p className="text-xs text-slate-600 mt-0.5">
                {settings.enabled
                  ? standardEval.allowNotification
                    ? 'Active · Inside scheduled work hours'
                    : 'Active · Non-VIP alerts muted with auto-reply'
                  : 'Off · All alerts arrive normally'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.enabled}
              aria-label="Toggle Focus Mode"
              onClick={() => onChange({ ...settings, enabled: !settings.enabled })}
              className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
                settings.enabled ? 'bg-[#0E4DA4]' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-6 h-6 rounded-full bg-white transition-transform ${
                  settings.enabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Work Hours */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="focus-work-start" className="block text-xs font-semibold text-slate-700 mb-1">
                Work Hours Start
              </label>
              <input
                id="focus-work-start"
                type="time"
                value={settings.workHoursStart}
                onChange={(e) => onChange({ ...settings, workHoursStart: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="focus-work-end" className="block text-xs font-semibold text-slate-700 mb-1">
                Work Hours End
              </label>
              <input
                id="focus-work-end"
                type="time"
                value={settings.workHoursEnd}
                onChange={(e) => onChange({ ...settings, workHoursEnd: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
              />
            </div>
          </div>

          {/* DND Schedule */}
          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">Do-Not-Disturb Window</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.dndEnabled}
                aria-label="Toggle DND schedule"
                onClick={() => onChange({ ...settings, dndEnabled: !settings.dndEnabled })}
                className={`w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                  settings.dndEnabled ? 'bg-[#0E4DA4]' : 'bg-slate-300'
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                    settings.dndEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="focus-dnd-start" className="block text-xs font-semibold text-slate-700 mb-1">
                  DND From
                </label>
                <input
                  id="focus-dnd-start"
                  type="time"
                  value={settings.dndStart}
                  onChange={(e) => onChange({ ...settings, dndStart: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label htmlFor="focus-dnd-end" className="block text-xs font-semibold text-slate-700 mb-1">
                  DND Until
                </label>
                <input
                  id="focus-dnd-end"
                  type="time"
                  value={settings.dndEnd}
                  onChange={(e) => onChange({ ...settings, dndEnd: e.target.value })}
                  className="w-full h-11 px-3 rounded-xl border border-slate-200 text-sm text-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Auto-reply message */}
          <div>
            <label htmlFor="focus-auto-reply" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Automatic Reply Message
            </label>
            <textarea
              id="focus-auto-reply"
              rows={2}
              value={settings.autoReplyText}
              onChange={(e) => onChange({ ...settings, autoReplyText: e.target.value })}
              placeholder="Optional automatic reply while Focus Mode or DND is active..."
              className="w-full p-3 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
            />
          </div>

          {/* VIP Contacts */}
          <div className="space-y-2 border-t border-slate-100 pt-4">
            <h4 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Star className="w-3.5 h-3.5 text-[#0E4DA4]" />
              VIP Contacts (Break Through DND &amp; Off-Hours)
            </h4>
            {contacts.length === 0 ? (
              <p className="text-xs text-slate-500">Add contacts to mark VIP priorities.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                {contacts.map((c) => {
                  const isVip = settings.vipUids.includes(c.contactUid);
                  return (
                    <button
                      key={c.contactUid}
                      type="button"
                      onClick={() => toggleVip(c.contactUid)}
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 truncate">{c.displayName}</p>
                        <p className="text-xs text-slate-500 truncate">{c.email || c.about}</p>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          isVip ? 'text-[#0E4DA4]' : 'text-slate-400'
                        }`}
                      >
                        {isVip ? 'VIP Allowed' : 'Standard'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 bg-[#F8FAFC] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-5 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
