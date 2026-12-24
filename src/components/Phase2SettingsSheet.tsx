import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { WorkspaceRole } from '../lib/enterpriseLogic';
import {
  DEFAULT_WEEKLY_URGENT_QUOTA,
  parseAmountToMinor,
  type RoleExpenseLimits,
} from '../lib/phase2Workflows';

interface Phase2SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  urgencyQuotaDefault: number;
  roleExpenseLimits: RoleExpenseLimits;
  onSave: (nextQuota: number, nextLimits: RoleExpenseLimits) => void;
}

const EDITABLE_ROLES: WorkspaceRole[] = ['admin', 'moderator', 'member'];

function minorToMajorInput(value: number | null): string {
  if (value === null) return '';
  return String(value / 100);
}

export function Phase2SettingsSheet({
  open,
  onClose,
  urgencyQuotaDefault,
  roleExpenseLimits,
  onSave,
}: Phase2SettingsSheetProps) {
  const [quota, setQuota] = useState(String(urgencyQuotaDefault || DEFAULT_WEEKLY_URGENT_QUOTA));
  const [ngnInputs, setNgnInputs] = useState<Record<string, string>>({});
  const [usdInputs, setUsdInputs] = useState<Record<string, string>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setQuota(String(urgencyQuotaDefault || DEFAULT_WEEKLY_URGENT_QUOTA));
    const nextNgn: Record<string, string> = {};
    const nextUsd: Record<string, string> = {};
    for (const role of EDITABLE_ROLES) {
      nextNgn[role] = minorToMajorInput(roleExpenseLimits[role]?.NGN ?? 0);
      nextUsd[role] = minorToMajorInput(roleExpenseLimits[role]?.USD ?? 0);
    }
    setNgnInputs(nextNgn);
    setUsdInputs(nextUsd);
    setError('');
  }, [open, urgencyQuotaDefault, roleExpenseLimits]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const q = Math.round(Number(quota));
    if (!Number.isFinite(q) || q < 1 || q > 25) {
      setError('Weekly urgent quota must be between 1 and 25.');
      return;
    }
    const updated: RoleExpenseLimits = {
      owner: { NGN: null, USD: null },
      admin: { ...roleExpenseLimits.admin },
      moderator: { ...roleExpenseLimits.moderator },
      member: { ...roleExpenseLimits.member },
      guest: { NGN: 0, USD: 0 },
    };

    for (const role of EDITABLE_ROLES) {
      const nRaw = (ngnInputs[role] ?? '').trim();
      const uRaw = (usdInputs[role] ?? '').trim();
      updated[role].NGN = nRaw === '' || nRaw === '0' ? 0 : parseAmountToMinor(nRaw) ?? 0;
      updated[role].USD = uRaw === '' || uRaw === '0' ? 0 : parseAmountToMinor(uRaw) ?? 0;
    }

    onSave(q, updated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between rounded-t-2xl">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">Approval Limits &amp; Urgency Quota</h3>
            <p className="text-xs text-slate-500 mt-0.5">Owner controls · Safety emergencies are never limited</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Weekly &ldquo;Urgent&rdquo; alert quota per member
            </label>
            <input
              type="number"
              min={1}
              max={25}
              value={quota}
              onChange={(e) => setQuota(e.target.value)}
              className="w-28 min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:border-[#0E4DA4]"
            />
            <p className="text-[11px] text-slate-500 mt-1">Resets every Monday at 00:00 UTC.</p>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <p className="text-xs font-semibold text-slate-700">Role expense approval limits (Owner is unlimited)</p>
            <div className="grid grid-cols-3 gap-2 text-[11px] font-semibold text-slate-500 px-1">
              <span>Role</span>
              <span>Max NGN (₦)</span>
              <span>Max USD ($)</span>
            </div>
            {EDITABLE_ROLES.map((role) => (
              <div key={role} className="grid grid-cols-3 gap-2 items-center">
                <span className="text-xs font-semibold text-slate-800 capitalize px-1">{role}</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={ngnInputs[role] ?? ''}
                  onChange={(e) => setNgnInputs((prev) => ({ ...prev, [role]: e.target.value }))}
                  placeholder="0"
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs text-slate-900 tabular-nums focus:outline-none focus:border-[#0E4DA4]"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  value={usdInputs[role] ?? ''}
                  onChange={(e) => setUsdInputs((prev) => ({ ...prev, [role]: e.target.value }))}
                  placeholder="0"
                  className="min-h-[40px] px-3 rounded-xl border border-slate-200 text-xs text-slate-900 tabular-nums focus:outline-none focus:border-[#0E4DA4]"
                />
              </div>
            ))}
          </div>

          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-[#0E4DA4] hover:bg-[#093575] text-white text-sm font-semibold cursor-pointer"
            >
              Save Limits
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
