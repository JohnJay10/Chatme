import type { WorkspaceRole, WorkspaceTask } from './enterpriseLogic';
import { isDateOverdue, type BusinessPromise, type NeedsMeItem } from './businessWorkflows';

/* -------------------------------------------------------------------------- */
/*                           1. Ripple Alerts                                 */
/* -------------------------------------------------------------------------- */

export interface RippleAffectedTask {
  taskId: string;
  title: string;
  assigneeUid: string;
  assigneeName: string;
  dueDate: string;
  channelId?: string;
  depth: number;
}

export interface RippleAlert {
  blockerTaskId: string;
  blockerTitle: string;
  blockerOwnerUid: string;
  blockerOwnerName: string;
  blockerDueDate: string;
  daysLate: number;
  channelId?: string;
  affectedTasks: RippleAffectedTask[];
  affectedOwners: string[];
  affectedChannelIds: string[];
}

function diffDaysLate(dueDate: string, nowIso: string): number {
  const todayStr = nowIso.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || !/^\d{4}-\d{2}-\d{2}$/.test(todayStr)) {
    return 0;
  }
  const due = Date.parse(`${dueDate}T00:00:00Z`);
  const today = Date.parse(`${todayStr}T00:00:00Z`);
  if (!Number.isFinite(due) || !Number.isFinite(today) || today <= due) return 0;
  return Math.floor((today - due) / 86_400_000);
}

/**
 * Computes transitive downstream impact for overdue tasks using optional `blockedByIds`.
 * Legacy tasks without `blockedByIds` remain completely unaffected.
 */
export function computeRippleAlerts(
  tasks: WorkspaceTask[],
  _promises: BusinessPromise[] = [],
  nowIso: string = new Date().toISOString(),
): RippleAlert[] {
  const byId = new Map<string, WorkspaceTask>();
  const dependents = new Map<string, string[]>();

  for (const task of tasks) {
    byId.set(task.id, task);
  }

  for (const task of tasks) {
    if (task.status === 'done') continue;
    const blockers = Array.isArray(task.blockedByIds) ? task.blockedByIds : [];
    for (const blockerId of blockers) {
      if (!blockerId || blockerId === task.id) continue;
      if (!byId.has(blockerId)) continue;
      const list = dependents.get(blockerId) || [];
      if (!list.includes(task.id)) list.push(task.id);
      dependents.set(blockerId, list);
    }
  }

  const alerts: RippleAlert[] = [];

  for (const task of tasks) {
    if (task.status === 'done') continue;
    if (!isDateOverdue(task.dueDate, nowIso)) continue;
    const direct = dependents.get(task.id) || [];
    if (direct.length === 0) continue;

    // Cycle-safe BFS to collect transitive downstream tasks
    const visited = new Set<string>([task.id]);
    const queue: Array<{ id: string; depth: number }> = direct.map((id) => ({ id, depth: 1 }));
    const affectedTasks: RippleAffectedTask[] = [];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current.id)) continue;
      visited.add(current.id);
      const depTask = byId.get(current.id);
      if (!depTask || depTask.status === 'done') continue;

      affectedTasks.push({
        taskId: depTask.id,
        title: depTask.title,
        assigneeUid: depTask.assigneeUid,
        assigneeName: depTask.assigneeName,
        dueDate: depTask.dueDate,
        channelId: depTask.channelId,
        depth: current.depth,
      });

      const nextLevel = dependents.get(depTask.id) || [];
      for (const nextId of nextLevel) {
        if (!visited.has(nextId)) {
          queue.push({ id: nextId, depth: current.depth + 1 });
        }
      }
    }

    if (affectedTasks.length === 0) continue;

    const ownerSet = new Set<string>(affectedTasks.map((t) => t.assigneeName).filter(Boolean));
    const channelSet = new Set<string>();
    if (task.channelId) channelSet.add(task.channelId);
    for (const t of affectedTasks) {
      if (t.channelId) channelSet.add(t.channelId);
    }

    alerts.push({
      blockerTaskId: task.id,
      blockerTitle: task.title,
      blockerOwnerUid: task.assigneeUid,
      blockerOwnerName: task.assigneeName,
      blockerDueDate: task.dueDate,
      daysLate: diffDaysLate(task.dueDate, nowIso),
      channelId: task.channelId,
      affectedTasks,
      affectedOwners: Array.from(ownerSet),
      affectedChannelIds: Array.from(channelSet),
    });
  }

  return alerts.sort((a, b) => {
    if (b.affectedTasks.length !== a.affectedTasks.length) {
      return b.affectedTasks.length - a.affectedTasks.length;
    }
    return b.daysLate - a.daysLate;
  });
}

export function draftRippleUpdateMessage(alert: RippleAlert): string {
  const lateLabel = alert.daysLate === 1 ? '1 day late' : `${alert.daysLate} days late`;
  const downstreamList = alert.affectedTasks
    .slice(0, 5)
    .map((t) => `• ${t.title} (${t.assigneeName}, due ${t.dueDate})`)
    .join('\n');
  const people = alert.affectedOwners.length > 0 ? alert.affectedOwners.join(', ') : 'the team';
  return `Update on delayed task "${alert.blockerTitle}" (due ${alert.blockerDueDate}, ${lateLabel}, owner: ${alert.blockerOwnerName}).\n\nHeads up ${people} — this currently blocks:\n${downstreamList}\n\nNext step: confirm a revised date or unblock handoff today.`;
}

/* -------------------------------------------------------------------------- */
/*                  2. Money in Chat (Flutterwave NGN / USD)                  */
/* -------------------------------------------------------------------------- */

export type ExpenseCurrency = 'NGN' | 'USD';

export type ExpenseStatus =
  | 'requested'
  | 'approved'
  | 'rejected'
  | 'pending_verification'
  | 'paid'
  | 'failed';

export type VerificationMode = 'unverified' | 'verified_api' | 'verified_webhook';

export type PaymentEventType =
  | 'requested'
  | 'approved'
  | 'rejected'
  | 'checkout_started'
  | 'callback_received'
  | 'verified_paid'
  | 'failed';

export interface PaymentEvent {
  id: string;
  actorUidOrSystem: string;
  actorName: string;
  event: PaymentEventType;
  detail: string;
  txRef?: string;
  createdAt: string;
}

export interface ExpenseRequest {
  id: string;
  workspaceId: string;
  channelId: string;
  sourceMessageId?: string;
  title: string;
  vendor: string;
  category: string;
  justification: string;
  amountMinor: number; // kobo (NGN) or cents (USD)
  currency: ExpenseCurrency;
  requesterUid: string;
  requesterName: string;
  approverUid: string;
  approverName: string;
  status: ExpenseStatus;
  receiptUrlOrRef?: string;
  approvalLimitSnapshot?: string;
  flwTxRef?: string;
  flwTransactionId?: string;
  verificationMode: VerificationMode;
  paymentEvents: PaymentEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface CurrencyRoleLimit {
  NGN: number | null; // kobo; null = unlimited
  USD: number | null; // cents; null = unlimited
}

export type RoleExpenseLimits = Record<WorkspaceRole, CurrencyRoleLimit>;

export const DEFAULT_ROLE_EXPENSE_LIMITS: RoleExpenseLimits = {
  owner: { NGN: null, USD: null },
  admin: { NGN: 100_000_000, USD: 100_000 }, // ₦1,000,000 / $1,000
  moderator: { NGN: 10_000_000, USD: 10_000 }, // ₦100,000 / $100
  member: { NGN: 0, USD: 0 }, // Request only
  guest: { NGN: 0, USD: 0 },
};

export function normalizeRoleExpenseLimits(
  override?: Partial<Record<WorkspaceRole, Partial<CurrencyRoleLimit>>>,
): RoleExpenseLimits {
  const result: RoleExpenseLimits = {
    owner: { ...DEFAULT_ROLE_EXPENSE_LIMITS.owner },
    admin: { ...DEFAULT_ROLE_EXPENSE_LIMITS.admin },
    moderator: { ...DEFAULT_ROLE_EXPENSE_LIMITS.moderator },
    member: { ...DEFAULT_ROLE_EXPENSE_LIMITS.member },
    guest: { ...DEFAULT_ROLE_EXPENSE_LIMITS.guest },
  };
  if (!override) return result;
  for (const role of Object.keys(result) as WorkspaceRole[]) {
    const entry = override[role];
    if (!entry) continue;
    if (entry.NGN === null || (typeof entry.NGN === 'number' && Number.isFinite(entry.NGN) && entry.NGN >= 0)) {
      result[role].NGN = entry.NGN === null ? null : Math.round(entry.NGN);
    }
    if (entry.USD === null || (typeof entry.USD === 'number' && Number.isFinite(entry.USD) && entry.USD >= 0)) {
      result[role].USD = entry.USD === null ? null : Math.round(entry.USD);
    }
  }
  return result;
}

export function formatExpenseAmount(amountMinor: number, currency: ExpenseCurrency): string {
  const major = amountMinor / 100;
  try {
    return new Intl.NumberFormat(currency === 'NGN' ? 'en-NG' : 'en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: major % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return currency === 'NGN' ? `₦${major.toLocaleString()}` : `$${major.toLocaleString()}`;
  }
}

export function parseAmountToMinor(raw: string): number | null {
  const cleaned = raw.replace(/[,\s₦$]/g, '').trim();
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num <= 0) return null;
  const minor = Math.round(num * 100);
  if (!Number.isSafeInteger(minor) || minor <= 0 || minor > 100_000_000_000) return null;
  return minor;
}

export function canRoleApproveExpense(
  role: WorkspaceRole,
  amountMinor: number,
  currency: ExpenseCurrency,
  limits: RoleExpenseLimits = DEFAULT_ROLE_EXPENSE_LIMITS,
): { allowed: boolean; limitMinor: number | null; reason?: string } {
  const roleLimits = limits[role];
  const limitMinor = roleLimits && roleLimits[currency] !== undefined ? roleLimits[currency] : 0;
  if (limitMinor === null) {
    return { allowed: true, limitMinor: null };
  }
  if (limitMinor === 0) {
    return {
      allowed: false,
      limitMinor: 0,
      reason: `Your role (${role}) can request expenses but cannot approve payouts.`,
    };
  }
  if (amountMinor > limitMinor) {
    return {
      allowed: false,
      limitMinor,
      reason: `Amount exceeds your ${role} limit (${formatExpenseAmount(limitMinor, currency)}). Escalate to a higher approver.`,
    };
  }
  return { allowed: true, limitMinor };
}

export function applyExpenseApproval(
  expense: ExpenseRequest,
  actorUid: string,
  actorName: string,
  actorRole: WorkspaceRole,
  decision: 'approved' | 'rejected',
  comment: string,
  limits: RoleExpenseLimits,
  nowIso: string,
  eventId: string,
): { ok: boolean; expense?: ExpenseRequest; event?: PaymentEvent; error?: string } {
  if (expense.status !== 'requested') {
    return { ok: false, error: 'Only requested expenses can be approved or rejected.' };
  }

  const check = canRoleApproveExpense(actorRole, expense.amountMinor, expense.currency, limits);
  if (decision === 'approved' && !check.allowed) {
    return { ok: false, error: check.reason || 'Amount exceeds your approval limit.' };
  }
  if (decision === 'approved' && actorUid === expense.requesterUid && actorRole !== 'owner') {
    return { ok: false, error: 'You cannot approve your own expense request. Ask an eligible approver.' };
  }
  const cleanComment = comment.trim();
  if (decision === 'rejected' && cleanComment.length < 5) {
    return { ok: false, error: 'Give a brief reason when rejecting an expense (at least 5 characters).' };
  }

  const limitSnapshot =
    check.limitMinor === null
      ? `${actorRole}: unlimited`
      : `${actorRole}: max ${formatExpenseAmount(check.limitMinor, expense.currency)}`;

  const event: PaymentEvent = {
    id: eventId,
    actorUidOrSystem: actorUid,
    actorName,
    event: decision,
    detail:
      cleanComment ||
      (decision === 'approved'
        ? `Approved ${formatExpenseAmount(expense.amountMinor, expense.currency)} (${limitSnapshot})`
        : 'Expense request rejected'),
    createdAt: nowIso,
  };

  return {
    ok: true,
    event,
    expense: {
      ...expense,
      status: decision,
      approverUid: actorUid,
      approverName: actorName,
      approvalLimitSnapshot: limitSnapshot,
      paymentEvents: [...(expense.paymentEvents || []), event],
      updatedAt: nowIso,
    },
  };
}

export function startExpenseCheckout(
  expense: ExpenseRequest,
  txRef: string,
  actorUid: string,
  actorName: string,
  nowIso: string,
  eventId: string,
): { ok: boolean; expense?: ExpenseRequest; event?: PaymentEvent; error?: string } {
  if (expense.status === 'paid') {
    return { ok: false, error: 'This expense is already verified as paid.' };
  }
  if (expense.status !== 'approved' && expense.status !== 'failed' && expense.status !== 'pending_verification') {
    return { ok: false, error: 'Approve this expense before starting Flutterwave payment.' };
  }
  if (!txRef.trim()) {
    return { ok: false, error: 'Missing transaction reference.' };
  }

  const event: PaymentEvent = {
    id: eventId,
    actorUidOrSystem: actorUid,
    actorName,
    event: 'checkout_started',
    detail: `Flutterwave checkout initialized (${formatExpenseAmount(expense.amountMinor, expense.currency)}). Waiting for server verification.`,
    txRef: txRef.trim(),
    createdAt: nowIso,
  };

  return {
    ok: true,
    event,
    expense: {
      ...expense,
      status: 'pending_verification',
      flwTxRef: txRef.trim(),
      verificationMode: 'unverified',
      paymentEvents: [...(expense.paymentEvents || []), event],
      updatedAt: nowIso,
    },
  };
}

export function applyVerifiedExpensePayment(
  expense: ExpenseRequest,
  verification: {
    verified: boolean;
    txRef: string;
    transactionId?: string;
    amountMinor: number;
    currency: ExpenseCurrency;
    mode: 'verified_api' | 'verified_webhook';
    detail?: string;
  },
  nowIso: string,
  eventId: string,
): { ok: boolean; expense?: ExpenseRequest; event?: PaymentEvent; error?: string } {
  if (expense.status === 'paid') {
    return { ok: false, error: 'Payment is already verified and locked.' };
  }
  if (!verification.verified) {
    const failEvent: PaymentEvent = {
      id: eventId,
      actorUidOrSystem: 'system',
      actorName: 'Server verification',
      event: 'failed',
      detail: verification.detail || 'Server could not confirm payment settlement.',
      txRef: verification.txRef,
      createdAt: nowIso,
    };
    return {
      ok: true,
      event: failEvent,
      expense: {
        ...expense,
        status: 'pending_verification',
        verificationMode: 'unverified',
        paymentEvents: [...(expense.paymentEvents || []), failEvent],
        updatedAt: nowIso,
      },
    };
  }

  if (expense.flwTxRef && verification.txRef !== expense.flwTxRef) {
    return { ok: false, error: 'Transaction reference does not match this expense.' };
  }
  if (verification.currency !== expense.currency) {
    return { ok: false, error: `Currency mismatch (expected ${expense.currency}, got ${verification.currency}).` };
  }
  if (verification.amountMinor < expense.amountMinor) {
    return { ok: false, error: 'Settled amount is less than the approved expense amount.' };
  }

  const event: PaymentEvent = {
    id: eventId,
    actorUidOrSystem: 'system',
    actorName: verification.mode === 'verified_webhook' ? 'Flutterwave webhook' : 'Flutterwave verify API',
    event: 'verified_paid',
    detail:
      verification.detail ||
      `Verified ${formatExpenseAmount(verification.amountMinor, verification.currency)} via ${verification.mode}.`,
    txRef: verification.txRef,
    createdAt: nowIso,
  };

  return {
    ok: true,
    event,
    expense: {
      ...expense,
      status: 'paid',
      flwTxRef: verification.txRef,
      flwTransactionId: verification.transactionId,
      verificationMode: verification.mode,
      paymentEvents: [...(expense.paymentEvents || []), event],
      updatedAt: nowIso,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                         3. Urgency Budget                                  */
/* -------------------------------------------------------------------------- */

export type MessageUrgency = 'normal' | 'urgent' | 'safety';

export const DEFAULT_WEEKLY_URGENT_QUOTA = 3;

export interface UrgencyCounter {
  id: string; // `${uid}_${weekKey}`
  uid: string;
  weekKey: string; // YYYY-Www (ISO week, Monday reset UTC)
  usedCount: number;
  quotaLimit: number;
  safetyBypassCount: number;
  updatedAt: string;
}

export function getIsoWeekKey(date: Date = new Date()): string {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function getNextMondayResetLabel(date: Date = new Date()): string {
  const next = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = next.getUTCDay() || 7;
  const daysUntilMonday = 8 - dayNum;
  next.setUTCDate(next.getUTCDate() + daysUntilMonday);
  return next.toISOString().slice(0, 10);
}

export function getUrgencyBudgetStatus(
  counter: UrgencyCounter | null | undefined,
  quotaLimit: number = DEFAULT_WEEKLY_URGENT_QUOTA,
  now: Date = new Date(),
): {
  weekKey: string;
  used: number;
  limit: number;
  remaining: number;
  safetyBypassCount: number;
  canSendUrgent: boolean;
  resetDate: string;
} {
  const weekKey = getIsoWeekKey(now);
  const effectiveLimit = Math.max(1, Math.min(25, Math.round(quotaLimit)));
  const activeCounter = counter && counter.weekKey === weekKey ? counter : null;
  const used = activeCounter ? activeCounter.usedCount : 0;
  const safetyBypassCount = activeCounter ? activeCounter.safetyBypassCount : 0;
  const remaining = Math.max(0, effectiveLimit - used);
  return {
    weekKey,
    used,
    limit: effectiveLimit,
    remaining,
    safetyBypassCount,
    canSendUrgent: remaining > 0,
    resetDate: getNextMondayResetLabel(now),
  };
}

export function consumeUrgencySlot(
  existingCounter: UrgencyCounter | null | undefined,
  uid: string,
  urgency: MessageUrgency,
  quotaLimit: number = DEFAULT_WEEKLY_URGENT_QUOTA,
  now: Date = new Date(),
): { allowed: boolean; counter?: UrgencyCounter; error?: string } {
  const weekKey = getIsoWeekKey(now);
  const nowIso = now.toISOString();
  const effectiveLimit = Math.max(1, Math.min(25, Math.round(quotaLimit)));
  const base: UrgencyCounter =
    existingCounter && existingCounter.weekKey === weekKey
      ? existingCounter
      : {
          id: `${uid}_${weekKey}`,
          uid,
          weekKey,
          usedCount: 0,
          quotaLimit: effectiveLimit,
          safetyBypassCount: 0,
          updatedAt: nowIso,
        };

  if (urgency === 'normal') {
    return { allowed: true, counter: base };
  }

  // Safety emergencies are never limited
  if (urgency === 'safety') {
    return {
      allowed: true,
      counter: {
        ...base,
        quotaLimit: effectiveLimit,
        safetyBypassCount: base.safetyBypassCount + 1,
        updatedAt: nowIso,
      },
    };
  }

  if (base.usedCount >= effectiveLimit) {
    return {
      allowed: false,
      error: `Weekly urgent alert budget used (${base.usedCount}/${effectiveLimit}). Resets Monday (${getNextMondayResetLabel(now)}). Use Safety Emergency only for real safety issues.`,
    };
  }

  return {
    allowed: true,
    counter: {
      ...base,
      quotaLimit: effectiveLimit,
      usedCount: base.usedCount + 1,
      updatedAt: nowIso,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                     4. Phase 2 Needs Me Additions                          */
/* -------------------------------------------------------------------------- */

export function classifyPhase2NeedsMeItems(input: {
  currentUid: string;
  currentRole: WorkspaceRole;
  expenses: ExpenseRequest[];
  rippleAlerts: RippleAlert[];
  limits?: RoleExpenseLimits;
}): { decide: NeedsMeItem[]; doItems: NeedsMeItem[]; know: NeedsMeItem[] } {
  const limits = input.limits || DEFAULT_ROLE_EXPENSE_LIMITS;
  const decide: NeedsMeItem[] = [];
  const doItems: NeedsMeItem[] = [];
  const know: NeedsMeItem[] = [];

  for (const exp of input.expenses) {
    const amountLabel = formatExpenseAmount(exp.amountMinor, exp.currency);
    if (exp.status === 'requested') {
      const check = canRoleApproveExpense(input.currentRole, exp.amountMinor, exp.currency, limits);
      const isTargetOrEligible =
        exp.approverUid === input.currentUid ||
        (check.allowed && exp.requesterUid !== input.currentUid);
      if (isTargetOrEligible) {
        decide.push({
          key: `decide:expense:${exp.id}`,
          bucket: 'decide',
          entityType: 'approval',
          entityId: exp.id,
          channelId: exp.channelId,
          sourceMessageId: exp.sourceMessageId,
          title: `Expense: ${exp.title} (${amountLabel})`,
          subtitle: `${exp.requesterName} · ${exp.vendor}${check.allowed ? '' : ' · Over your limit'}`,
          overdue: false,
          timestamp: exp.updatedAt,
          actionLabel: check.allowed ? 'Review' : 'View',
        });
      }
    } else if (exp.status === 'approved' || exp.status === 'pending_verification') {
      if (exp.requesterUid === input.currentUid || input.currentRole === 'owner' || input.currentRole === 'admin') {
        doItems.push({
          key: `do:expense:${exp.id}`,
          bucket: 'do',
          entityType: 'approval',
          entityId: exp.id,
          channelId: exp.channelId,
          sourceMessageId: exp.sourceMessageId,
          title:
            exp.status === 'pending_verification'
              ? `Verify payment: ${exp.title}`
              : `Pay approved expense: ${exp.title}`,
          subtitle: `${amountLabel} · ${exp.status === 'pending_verification' ? 'Pending server verification' : 'Approved'}`,
          overdue: false,
          timestamp: exp.updatedAt,
          actionLabel: exp.status === 'pending_verification' ? 'Verify' : 'Pay',
        });
      }
    } else if (exp.status === 'paid' || exp.status === 'rejected') {
      know.push({
        key: `know:expense:${exp.id}`,
        bucket: 'know',
        entityType: 'approval',
        entityId: exp.id,
        channelId: exp.channelId,
        sourceMessageId: exp.sourceMessageId,
        title:
          exp.status === 'paid'
            ? `Expense verified paid: ${exp.title}`
            : `Expense rejected: ${exp.title}`,
        subtitle: `${amountLabel} · ${exp.vendor}`,
        overdue: false,
        timestamp: exp.updatedAt,
        actionLabel: 'Receipt',
      });
    }
  }

  for (const alert of input.rippleAlerts) {
    doItems.push({
      key: `do:ripple:${alert.blockerTaskId}`,
      bucket: 'do',
      entityType: 'task',
      entityId: alert.blockerTaskId,
      channelId: alert.channelId,
      title: `Ripple alert: ${alert.blockerTitle}`,
      subtitle: `${alert.daysLate}d late · Blocks ${alert.affectedTasks.length} task${alert.affectedTasks.length === 1 ? '' : 's'} (${alert.affectedOwners.join(', ')})`,
      dueDate: alert.blockerDueDate,
      overdue: true,
      timestamp: `${alert.blockerDueDate}T00:00:00Z`,
      actionLabel: 'Draft update',
    });
  }

  return { decide, doItems, know };
}
