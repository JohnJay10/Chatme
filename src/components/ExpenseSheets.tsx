import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Plus,
  RefreshCw,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import type { WorkspaceMember, WorkspaceRole } from '../lib/enterpriseLogic';
import {
  canRoleApproveExpense,
  formatExpenseAmount,
  parseAmountToMinor,
  type ExpenseCurrency,
  type ExpenseRequest,
  type ExpenseStatus,
  type RoleExpenseLimits,
} from '../lib/phase2Workflows';

function isSafeHttpUrl(raw?: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function getExpenseStatusLabel(status: ExpenseStatus): string {
  switch (status) {
    case 'requested':
      return 'Awaiting approval';
    case 'approved':
      return 'Approved';
    case 'rejected':
      return 'Rejected';
    case 'pending_verification':
      return 'Pending verification';
    case 'paid':
      return 'Verified paid';
    case 'failed':
      return 'Payment failed';
  }
}

function getExpenseStatusTone(status: ExpenseStatus): string {
  switch (status) {
    case 'paid':
      return 'text-emerald-700';
    case 'approved':
      return 'text-[#0E4DA4]';
    case 'pending_verification':
      return 'text-amber-700';
    case 'rejected':
    case 'failed':
      return 'text-rose-700';
    default:
      return 'text-slate-600';
  }
}

export interface CreateExpenseDraft {
  title: string;
  vendor: string;
  category: string;
  justification: string;
  amountMinor: number;
  currency: ExpenseCurrency;
  approverUid: string;
  approverName: string;
  receiptUrlOrRef?: string;
  channelId: string;
  sourceMessageId?: string;
}

interface CreateExpenseSheetProps {
  open: boolean;
  onClose: () => void;
  members: WorkspaceMember[];
  currentUid: string;
  channelId: string;
  channelName?: string;
  sourceMessageId?: string;
  initialJustification?: string;
  onSubmit: (draft: CreateExpenseDraft) => void;
}

export function CreateExpenseSheet({
  open,
  onClose,
  members,
  currentUid,
  channelId,
  channelName,
  sourceMessageId,
  initialJustification,
  onSubmit,
}: CreateExpenseSheetProps) {
  const approverCandidates = useMemo(() => {
    const eligible = members.filter(
      (m) => m.status === 'active' && (m.role === 'owner' || m.role === 'admin' || m.role === 'moderator'),
    );
    return eligible.length > 0 ? eligible : members.filter((m) => m.status === 'active');
  }, [members]);

  const defaultApprover = useMemo(
    () => approverCandidates.find((m) => m.uid !== currentUid) || approverCandidates[0],
    [approverCandidates, currentUid],
  );

  const [title, setTitle] = useState('');
  const [vendor, setVendor] = useState('');
  const [category, setCategory] = useState('Operations');
  const [currency, setCurrency] = useState<ExpenseCurrency>('NGN');
  const [amountInput, setAmountInput] = useState('');
  const [approverUid, setApproverUid] = useState(defaultApprover?.uid || '');
  const [receiptUrlOrRef, setReceiptUrlOrRef] = useState('');
  const [justification, setJustification] = useState(initialJustification || '');
  const [error, setError] = useState('');

  React.useEffect(() => {
    if (!open) return;
    setError('');
    if (initialJustification) setJustification(initialJustification);
    if (!approverUid && defaultApprover?.uid) setApproverUid(defaultApprover.uid);
  }, [open, initialJustification, approverUid, defaultApprover]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanVendor = vendor.trim();
    const minor = parseAmountToMinor(amountInput);
    if (cleanTitle.length < 3) {
      setError('Enter a short expense title (at least 3 characters).');
      return;
    }
    if (!cleanVendor) {
      setError('Enter the vendor or payee name.');
      return;
    }
    if (!minor) {
      setError(`Enter a valid ${currency} amount greater than zero.`);
      return;
    }
    const chosen = approverCandidates.find((m) => m.uid === approverUid) || defaultApprover;
    if (!chosen) {
      setError('Select an approver for this expense.');
      return;
    }
    onSubmit({
      title: cleanTitle,
      vendor: cleanVendor,
      category: category.trim() || 'Operations',
      justification: justification.trim(),
      amountMinor: minor,
      currency,
      approverUid: chosen.uid,
      approverName: chosen.displayName,
      receiptUrlOrRef: receiptUrlOrRef.trim() || undefined,
      channelId,
      sourceMessageId,
    });
    setTitle('');
    setVendor('');
    setAmountInput('');
    setReceiptUrlOrRef('');
    setJustification('');
    setError('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 p-0 sm:p-4">
      <div className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between rounded-t-2xl">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900">Request Expense</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {channelName ? `In #${channelName} · ` : ''}NGN or USD · Verified via Flutterwave
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close expense request"
            className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">What is this for?</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Office generator diesel refill"
                maxLength={160}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Currency</label>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border border-slate-200 bg-[#F5F8FC]">
                {(['NGN', 'USD'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setCurrency(code)}
                    className={`min-h-[36px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      currency === code ? 'bg-[#0E4DA4] text-white' : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    {code === 'NGN' ? 'NGN (₦)' : 'USD ($)'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Amount ({currency === 'NGN' ? '₦' : '$'})
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder={currency === 'NGN' ? '85000' : '125.00'}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 tabular-nums focus:outline-none focus:border-[#0E4DA4]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Vendor / Payee</label>
              <input
                type="text"
                value={vendor}
                onChange={(e) => setVendor(e.target.value)}
                placeholder="e.g. TotalEnergies"
                maxLength={120}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0E4DA4]"
              >
                <option value="Operations">Operations</option>
                <option value="Logistics">Logistics</option>
                <option value="Software">Software</option>
                <option value="Vendor Payout">Vendor Payout</option>
                <option value="Travel">Travel</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Approver</label>
              <select
                value={approverUid}
                onChange={(e) => setApproverUid(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 bg-white focus:outline-none focus:border-[#0E4DA4]"
              >
                {approverCandidates.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName} · {m.role}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Invoice / receipt link or reference <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                type="text"
                value={receiptUrlOrRef}
                onChange={(e) => setReceiptUrlOrRef(e.target.value)}
                placeholder="https://... or INV-2026-041"
                maxLength={1024}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Justification <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                value={justification}
                onChange={(e) => setJustification(e.target.value)}
                rows={2}
                maxLength={1000}
                placeholder="Brief context for the approver"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4] resize-none"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3.5 py-2.5 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </p>
          )}

          <p className="text-[11px] text-slate-500 leading-relaxed">
            A person confirms every approval. Expenses are never marked Paid until server verification confirms settlement.
          </p>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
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
              Submit Request
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ViewExpenseSheetProps {
  expense: ExpenseRequest | null;
  onClose: () => void;
  currentUid: string;
  currentRole: WorkspaceRole;
  roleLimits: RoleExpenseLimits;
  busy?: boolean;
  serverMessage?: string | null;
  onDecide: (expenseId: string, decision: 'approved' | 'rejected', comment: string) => { ok: boolean; error?: string };
  onStartCheckout: (expense: ExpenseRequest) => Promise<void>;
  onVerifyPayment: (expense: ExpenseRequest) => Promise<void>;
}

export function ViewExpenseSheet({
  expense,
  onClose,
  currentUid,
  currentRole,
  roleLimits,
  busy = false,
  serverMessage,
  onDecide,
  onStartCheckout,
  onVerifyPayment,
}: ViewExpenseSheetProps) {
  const [comment, setComment] = useState('');
  const [localError, setLocalError] = useState('');

  React.useEffect(() => {
    setComment('');
    setLocalError('');
  }, [expense?.id]);

  if (!expense) return null;

  const limitCheck = canRoleApproveExpense(currentRole, expense.amountMinor, expense.currency, roleLimits);
  const canSelfApprove = expense.requesterUid !== currentUid || currentRole === 'owner';
  const showApprovalActions = expense.status === 'requested';
  const canPay =
    expense.status === 'approved' || expense.status === 'failed' || expense.status === 'pending_verification';
  const hasSafeReceiptUrl = isSafeHttpUrl(expense.receiptUrlOrRef);

  const handleDecision = (decision: 'approved' | 'rejected') => {
    setLocalError('');
    const res = onDecide(expense.id, decision, comment);
    if (!res.ok) {
      setLocalError(res.error || 'Could not record decision.');
    } else {
      setComment('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 p-0 sm:p-4">
      <div className="w-full sm:max-w-xl rounded-t-2xl sm:rounded-2xl bg-white border border-slate-200 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between rounded-t-2xl">
          <div className="min-w-0 pr-2">
            <h3 className="font-display text-base font-bold text-slate-900 truncate">{expense.title}</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {expense.vendor} · {expense.category} ·{' '}
              <span className={`font-semibold ${getExpenseStatusTone(expense.status)}`}>
                {getExpenseStatusLabel(expense.status)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close expense detail"
            className="w-11 h-11 rounded-xl flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="rounded-xl bg-[#F5F8FC] border border-slate-200 px-4 py-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-slate-500">Requested amount</p>
              <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
                {formatExpenseAmount(expense.amountMinor, expense.currency)}
              </p>
            </div>
            <div className="text-right text-xs text-slate-500 leading-relaxed">
              <p>Requester: <span className="font-medium text-slate-800">{expense.requesterName}</span></p>
              <p>Approver: <span className="font-medium text-slate-800">{expense.approverName}</span></p>
            </div>
          </div>

          {expense.justification && (
            <div className="text-sm text-slate-700 leading-relaxed">
              <p className="text-xs font-semibold text-slate-500 mb-1">Justification</p>
              <p>{expense.justification}</p>
            </div>
          )}

          {expense.receiptUrlOrRef && (
            <div className="text-xs text-slate-600 flex items-center justify-between gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5">
              <span className="truncate">Reference: {expense.receiptUrlOrRef}</span>
              {hasSafeReceiptUrl && (
                <a
                  href={expense.receiptUrlOrRef}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#0E4DA4] font-semibold shrink-0 hover:underline"
                >
                  Open <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}

          {expense.approvalLimitSnapshot && (
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#0E4DA4] shrink-0" />
              <span>Approval limit check: {expense.approvalLimitSnapshot}</span>
            </p>
          )}

          {serverMessage && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 leading-relaxed">
              {serverMessage}
            </div>
          )}

          {localError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{localError}</span>
            </div>
          )}

          {showApprovalActions && (
            <div className="border-t border-slate-200 pt-4 space-y-3">
              {!limitCheck.allowed && (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5">
                  {limitCheck.reason}
                </p>
              )}
              {!canSelfApprove && limitCheck.allowed && (
                <p className="text-xs text-slate-600 bg-[#F5F8FC] border border-slate-200 rounded-xl px-3.5 py-2.5">
                  Another eligible approver must approve this request before payment can start.
                </p>
              )}
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={2}
                placeholder="Optional approval note (required if rejecting)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-[#0E4DA4] resize-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!limitCheck.allowed || !canSelfApprove}
                  onClick={() => handleDecision('approved')}
                  className="min-h-[44px] flex-1 px-4 rounded-xl bg-[#0E4DA4] hover:bg-[#093575] disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-semibold cursor-pointer disabled:cursor-not-allowed"
                >
                  Approve Expense
                </button>
                <button
                  type="button"
                  onClick={() => handleDecision('rejected')}
                  className="min-h-[44px] px-4 rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50 text-sm font-semibold cursor-pointer"
                >
                  Reject
                </button>
              </div>
            </div>
          )}

          {canPay && (
            <div className="border-t border-slate-200 pt-4 space-y-2.5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void onStartCheckout(expense)}
                  className="min-h-[44px] flex-1 px-4 rounded-xl bg-[#0E4DA4] hover:bg-[#093575] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Wallet className="w-4 h-4" />
                  {expense.status === 'pending_verification' ? 'Restart Flutterwave Checkout' : 'Pay with Flutterwave'}
                </button>
                {expense.flwTxRef && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onVerifyPayment(expense)}
                    className="min-h-[44px] px-4 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-60 text-slate-800 text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                    Check Verification
                  </button>
                )}
              </div>
              {expense.flwTxRef && (
                <p className="text-[11px] text-slate-500 tabular-nums">
                  Ref: {expense.flwTxRef} · Verification: {expense.verificationMode}
                </p>
              )}
            </div>
          )}

          {expense.status === 'paid' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Locked &amp; verified paid ({expense.verificationMode})
                {expense.flwTxRef ? ` · Ref ${expense.flwTxRef}` : ''}
              </span>
            </div>
          )}

          <div className="border-t border-slate-200 pt-4">
            <h4 className="text-xs font-semibold text-slate-700 mb-2.5">Audit trail</h4>
            <div className="space-y-2">
              {(expense.paymentEvents || []).map((ev) => (
                <div key={ev.id} className="text-xs border-b border-slate-100 pb-2 last:border-b-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">{ev.actorName}</span>
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {ev.createdAt.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                  <p className="text-slate-600 mt-0.5 leading-snug">{ev.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface ExpensesListViewProps {
  expenses: ExpenseRequest[];
  currentRole: WorkspaceRole;
  roleLimits: RoleExpenseLimits;
  onCreateExpense: () => void;
  onOpenExpense: (expense: ExpenseRequest) => void;
  onOpenSettings?: () => void;
}

export function ExpensesListView({
  expenses,
  currentRole,
  roleLimits,
  onCreateExpense,
  onOpenExpense,
  onOpenSettings,
}: ExpensesListViewProps) {
  const myNgnLimit = roleLimits[currentRole]?.NGN;
  const myUsdLimit = roleLimits[currentRole]?.USD;

  return (
    <div className="space-y-4">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-slate-900">Money in Chat</h3>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            Your approval limit ({currentRole}):{' '}
            {myNgnLimit === null ? 'Unlimited' : formatExpenseAmount(myNgnLimit, 'NGN')} /{' '}
            {myUsdLimit === null ? 'Unlimited' : formatExpenseAmount(myUsdLimit, 'USD')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {currentRole === 'owner' && onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Limits &amp; Quota
            </button>
          )}
          <button
            type="button"
            onClick={onCreateExpense}
            className="min-h-[44px] px-4 rounded-xl bg-[#0E4DA4] hover:bg-[#093575] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Expense
          </button>
        </div>
      </div>

      {expenses.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <Wallet className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-700">No expense requests yet</p>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
            Request NGN or USD expenses right from a channel message or here. Every payout stays pending until verified by the server.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {expenses.map((exp) => (
            <button
              key={exp.id}
              type="button"
              onClick={() => onOpenExpense(exp)}
              className="w-full text-left px-4 py-3.5 hover:bg-[#F5F8FC] transition-colors flex items-start justify-between gap-3 min-h-[44px] cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 leading-snug">{exp.title}</p>
                <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                  {exp.vendor} · {exp.requesterName} → {exp.approverName} ·{' '}
                  <span className={`font-medium ${getExpenseStatusTone(exp.status)}`}>
                    {getExpenseStatusLabel(exp.status)}
                  </span>
                </p>
              </div>
              <div className="text-right shrink-0">
                <p className="font-display text-sm font-bold text-slate-900 tabular-nums whitespace-nowrap">
                  {formatExpenseAmount(exp.amountMinor, exp.currency)}
                </p>
                <p className="text-[11px] text-slate-400 tabular-nums">{exp.currency}</p>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
