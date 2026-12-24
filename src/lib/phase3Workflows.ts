import type { ApprovalRequest, SharedDocument, WorkspaceTask } from './enterpriseLogic';
import type { BusinessPromise, DecisionReceipt } from './businessWorkflows';
import type { ExpenseRequest, ExpenseCurrency } from './phase2Workflows';

/* -------------------------------------------------------------------------- */
/*                           1. Handover Mode                                 */
/* -------------------------------------------------------------------------- */

export type HandoverItemKind = 'promise' | 'task' | 'decision' | 'approval' | 'expense';

export interface HandoverItem {
  id: string;
  kind: HandoverItemKind;
  refId: string;
  title: string;
  subtitle: string;
  roleLabel: string;
  currentOwnerUid: string;
  currentOwnerName: string;
  assignedToUid: string;
  assignedToName: string;
  status: string;
}

export interface HandoverPlan {
  id: string;
  workspaceId: string;
  leavingUid: string;
  leavingName: string;
  reason: string;
  leaveDate: string;
  status: 'completed';
  itemCount: number;
  items: HandoverItem[];
  createdByUid: string;
  createdByName: string;
  createdAt: string;
}

export function buildHandoverChecklist(input: {
  leavingUid: string;
  leavingName: string;
  promises: BusinessPromise[];
  tasks: WorkspaceTask[];
  decisions: DecisionReceipt[];
  approvals: ApprovalRequest[];
  expenses: ExpenseRequest[];
}): HandoverItem[] {
  const { leavingUid, leavingName, promises, tasks, decisions, approvals, expenses } = input;
  const items: HandoverItem[] = [];

  for (const p of promises) {
    if (p.status === 'fulfilled' || p.status === 'cancelled') continue;
    const isPromiser = p.promiserUid === leavingUid;
    const isRequester = p.requesterUid === leavingUid;
    if (!isPromiser && !isRequester) continue;
    items.push({
      id: `ho_promise_${p.id}`,
      kind: 'promise',
      refId: p.id,
      title: p.title,
      subtitle: `Due ${p.dueDate} · ${p.status.replace(/_/g, ' ')}`,
      roleLabel: isPromiser ? 'Owner' : 'Requester',
      currentOwnerUid: leavingUid,
      currentOwnerName: leavingName,
      assignedToUid: '',
      assignedToName: '',
      status: p.status,
    });
  }

  for (const t of tasks) {
    if (t.status === 'done') continue;
    if (t.assigneeUid !== leavingUid) continue;
    items.push({
      id: `ho_task_${t.id}`,
      kind: 'task',
      refId: t.id,
      title: t.title,
      subtitle: `Due ${t.dueDate} · ${t.priority} priority`,
      roleLabel: 'Assignee',
      currentOwnerUid: leavingUid,
      currentOwnerName: leavingName,
      assignedToUid: '',
      assignedToName: '',
      status: t.status,
    });
  }

  for (const d of decisions) {
    if (d.status !== 'awaiting_signoff') continue;
    const isRequired = d.requiredSigners.includes(leavingUid);
    const alreadySigned = d.signoffs.some((s) => s.uid === leavingUid);
    if (!isRequired || alreadySigned) continue;
    items.push({
      id: `ho_decision_${d.id}`,
      kind: 'decision',
      refId: d.id,
      title: d.title,
      subtitle: 'Pending sign-off vote',
      roleLabel: 'Required signer',
      currentOwnerUid: leavingUid,
      currentOwnerName: leavingName,
      assignedToUid: '',
      assignedToName: '',
      status: d.status,
    });
  }

  for (const a of approvals) {
    if (a.status !== 'pending') continue;
    if (a.approverUid !== leavingUid) continue;
    items.push({
      id: `ho_approval_${a.id}`,
      kind: 'approval',
      refId: a.id,
      title: a.subject,
      subtitle: `Requested by ${a.requesterName}`,
      roleLabel: 'Approver',
      currentOwnerUid: leavingUid,
      currentOwnerName: leavingName,
      assignedToUid: '',
      assignedToName: '',
      status: a.status,
    });
  }

  for (const e of expenses) {
    if (e.status !== 'requested' && e.status !== 'approved') continue;
    if (e.approverUid !== leavingUid) continue;
    items.push({
      id: `ho_expense_${e.id}`,
      kind: 'expense',
      refId: e.id,
      title: e.title,
      subtitle: `${e.vendor} · ${e.currency}`,
      roleLabel: 'Expense approver',
      currentOwnerUid: leavingUid,
      currentOwnerName: leavingName,
      assignedToUid: '',
      assignedToName: '',
      status: e.status,
    });
  }

  return items;
}

export function validateHandoverAssignments(
  items: HandoverItem[],
  leavingUid: string,
): { ok: boolean; error?: string } {
  if (items.length === 0) {
    return { ok: false, error: 'There are no open items to hand over for this teammate.' };
  }
  for (const item of items) {
    if (!item.assignedToUid.trim()) {
      return { ok: false, error: `Choose a new owner for "${item.title}".` };
    }
    if (item.assignedToUid === leavingUid) {
      return { ok: false, error: `"${item.title}" cannot be handed over to the departing person.` };
    }
  }
  return { ok: true };
}

export function applyHandoverReassignments(input: {
  leavingUid: string;
  items: HandoverItem[];
  promises: BusinessPromise[];
  tasks: WorkspaceTask[];
  decisions: DecisionReceipt[];
  approvals: ApprovalRequest[];
  expenses: ExpenseRequest[];
  nowIso: string;
}): {
  promises: BusinessPromise[];
  tasks: WorkspaceTask[];
  decisions: DecisionReceipt[];
  approvals: ApprovalRequest[];
  expenses: ExpenseRequest[];
  summary: string[];
} {
  const { leavingUid, items, nowIso } = input;
  const byKindRef = new Map<string, HandoverItem>();
  for (const item of items) {
    byKindRef.set(`${item.kind}:${item.refId}`, item);
  }

  const summary: string[] = [];

  const promises = input.promises.map((p) => {
    const match = byKindRef.get(`promise:${p.id}`);
    if (!match || !match.assignedToUid) return p;
    summary.push(`Promise "${p.title}" → ${match.assignedToName}`);
    return {
      ...p,
      ...(p.promiserUid === leavingUid
        ? { promiserUid: match.assignedToUid, promiserName: match.assignedToName }
        : {}),
      ...(p.requesterUid === leavingUid
        ? { requesterUid: match.assignedToUid, requesterName: match.assignedToName }
        : {}),
      updatedAt: nowIso,
    };
  });

  const tasks = input.tasks.map((t) => {
    const match = byKindRef.get(`task:${t.id}`);
    if (!match || !match.assignedToUid) return t;
    summary.push(`Task "${t.title}" → ${match.assignedToName}`);
    return {
      ...t,
      assigneeUid: match.assignedToUid,
      assigneeName: match.assignedToName,
      updatedAt: nowIso,
    };
  });

  const decisions = input.decisions.map((d) => {
    const match = byKindRef.get(`decision:${d.id}`);
    if (!match || !match.assignedToUid) return d;
    const nextSigners = Array.from(
      new Set(
        d.requiredSigners.map((uid) => (uid === leavingUid ? match.assignedToUid : uid)),
      ),
    );
    summary.push(`Decision "${d.title}" sign-off → ${match.assignedToName}`);
    return {
      ...d,
      requiredSigners: nextSigners,
    };
  });

  const approvals = input.approvals.map((a) => {
    const match = byKindRef.get(`approval:${a.id}`);
    if (!match || !match.assignedToUid) return a;
    summary.push(`Approval "${a.subject}" → ${match.assignedToName}`);
    return {
      ...a,
      approverUid: match.assignedToUid,
      approverName: match.assignedToName,
      updatedAt: nowIso,
    };
  });

  const expenses = input.expenses.map((e) => {
    const match = byKindRef.get(`expense:${e.id}`);
    if (!match || !match.assignedToUid) return e;
    summary.push(`Expense "${e.title}" approver → ${match.assignedToName}`);
    return {
      ...e,
      approverUid: match.assignedToUid,
      approverName: match.assignedToName,
      updatedAt: nowIso,
    };
  });

  return { promises, tasks, decisions, approvals, expenses, summary };
}

/* -------------------------------------------------------------------------- */
/*                           2. Client Window                                 */
/* -------------------------------------------------------------------------- */

export interface ClientMilestone {
  id: string;
  title: string;
  dueDate: string;
  status: 'completed' | 'in_progress' | 'upcoming';
  sourceTaskId?: string;
}

export interface ClientSharedFile {
  id: string;
  title: string;
  fileName: string;
  version: number;
  updatedAt: string;
  sourceDocId?: string;
}

export interface ClientPaymentSummary {
  id: string;
  title: string;
  vendor: string;
  amountMinor: number;
  currency: ExpenseCurrency;
  status: 'approved' | 'paid';
  sourceExpenseId?: string;
}

export interface ClientPortalSnapshot {
  workspaceName: string;
  clientName: string;
  projectTitle: string;
  welcomeNote: string;
  publishedAt: string;
  milestones: ClientMilestone[];
  files: ClientSharedFile[];
  payments: ClientPaymentSummary[];
}

export interface ClientPortal {
  id: string;
  workspaceId: string;
  clientName: string;
  projectTitle: string;
  tokenHash: string;
  shareUrl: string;
  /** Only kept in local creator state for convenience preview; never stored in Firestore rules */
  previewToken?: string;
  expiresAt?: string;
  revoked: boolean;
  revokedAt?: string;
  createdByUid: string;
  createdByName: string;
  createdAt: string;
  approvedTaskIds: string[];
  approvedDocIds: string[];
  approvedExpenseIds: string[];
  snapshot: ClientPortalSnapshot;
}

/**
 * Strictly allow-lists ONLY explicitly approved milestones, shared files, and
 * approved or server-verified paid expense summaries. Never includes internal
 * messages, DMs, private notes, justifications, audit trails, or unverified payments.
 */
export function buildClientSafeSnapshot(input: {
  workspaceName: string;
  clientName: string;
  projectTitle: string;
  welcomeNote?: string;
  tasks: WorkspaceTask[];
  documents: SharedDocument[];
  expenses: ExpenseRequest[];
  approvedTaskIds: string[];
  approvedDocIds: string[];
  approvedExpenseIds: string[];
  nowIso: string;
}): ClientPortalSnapshot {
  const taskSet = new Set(input.approvedTaskIds);
  const docSet = new Set(input.approvedDocIds);
  const expSet = new Set(input.approvedExpenseIds);

  const milestones: ClientMilestone[] = input.tasks
    .filter((t) => taskSet.has(t.id))
    .map((t) => ({
      id: `ms_${t.id}`,
      title: t.title.slice(0, 160),
      dueDate: t.dueDate,
      status:
        t.status === 'done'
          ? 'completed'
          : t.status === 'in_progress'
            ? 'in_progress'
            : 'upcoming',
      sourceTaskId: t.id,
    }));

  const files: ClientSharedFile[] = input.documents
    .filter((d) => docSet.has(d.id))
    .map((d) => ({
      id: `cf_${d.id}`,
      title: d.title.slice(0, 160),
      fileName: d.fileName.slice(0, 200),
      version: d.currentVersion,
      updatedAt: d.updatedAt,
      sourceDocId: d.id,
    }));

  // Only explicitly selected expenses that are approved or server-verified paid may appear.
  const payments: ClientPaymentSummary[] = input.expenses
    .filter(
      (e) =>
        expSet.has(e.id) &&
        (e.status === 'approved' || (e.status === 'paid' && e.verificationMode !== 'unverified')),
    )
    .map((e) => ({
      id: `cp_${e.id}`,
      title: e.title.slice(0, 160),
      vendor: e.vendor.slice(0, 120),
      amountMinor: e.amountMinor,
      currency: e.currency,
      status: e.status === 'paid' ? 'paid' : 'approved',
      sourceExpenseId: e.id,
    }));

  return {
    workspaceName: input.workspaceName.trim().slice(0, 100) || 'Workspace',
    clientName: input.clientName.trim().slice(0, 100) || 'Client',
    projectTitle: input.projectTitle.trim().slice(0, 120) || 'Project Update',
    welcomeNote: (input.welcomeNote || '').trim().slice(0, 400),
    publishedAt: input.nowIso,
    milestones,
    files,
    payments,
  };
}

export function isPortalTokenActive(
  portal: { revoked: boolean; expiresAt?: string },
  nowMs: number = Date.now(),
): boolean {
  if (portal.revoked) return false;
  if (portal.expiresAt) {
    const expMs = Date.parse(portal.expiresAt);
    if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
  }
  return true;
}

export function formatPortalExpiryLabel(
  portal: { revoked: boolean; expiresAt?: string },
  nowMs: number = Date.now(),
): string {
  if (portal.revoked) return 'Revoked';
  if (!portal.expiresAt) return 'No expiry';
  const expMs = Date.parse(portal.expiresAt);
  if (Number.isNaN(expMs)) return 'Active';
  if (expMs <= nowMs) return 'Expired';
  return `Expires ${portal.expiresAt.slice(0, 10)}`;
}

/* -------------------------------------------------------------------------- */
/*                           3. Bad Network Mode                              */
/* -------------------------------------------------------------------------- */

export type OfflineQueueKind = 'channel_message' | 'task' | 'approval' | 'promise_update';
export type OfflineQueueStatus = 'queued' | 'syncing' | 'failed';

export interface OfflineQueueItem {
  clientId: string;
  kind: OfflineQueueKind;
  label: string;
  summary: string;
  channelId?: string;
  payload: Record<string, unknown>;
  status: OfflineQueueStatus;
  attempts: number;
  lastError?: string;
  createdAt: string;
}

export function enqueueOfflineItem(
  queue: OfflineQueueItem[],
  item: Omit<OfflineQueueItem, 'status' | 'attempts'>,
): OfflineQueueItem[] {
  if (queue.some((existing) => existing.clientId === item.clientId)) {
    return queue;
  }
  return [
    ...queue,
    {
      ...item,
      status: 'queued',
      attempts: 0,
    },
  ];
}

export function markQueueItemSyncing(
  queue: OfflineQueueItem[],
  clientId: string,
): OfflineQueueItem[] {
  return queue.map((item) =>
    item.clientId === clientId
      ? { ...item, status: 'syncing', attempts: item.attempts + 1, lastError: undefined }
      : item,
  );
}

export function markQueueItemFailed(
  queue: OfflineQueueItem[],
  clientId: string,
  error: string,
): OfflineQueueItem[] {
  return queue.map((item) =>
    item.clientId === clientId
      ? { ...item, status: 'failed', lastError: error.slice(0, 200) }
      : item,
  );
}

export function removeQueueItem(
  queue: OfflineQueueItem[],
  clientId: string,
): OfflineQueueItem[] {
  return queue.filter((item) => item.clientId !== clientId);
}

export function canMarkPaymentSuccessOffline(): false {
  return false;
}

export function getQueuedCountSummary(queue: OfflineQueueItem[]): {
  total: number;
  queued: number;
  failed: number;
} {
  let queued = 0;
  let failed = 0;
  for (const item of queue) {
    if (item.status === 'failed') failed += 1;
    else queued += 1;
  }
  return { total: queue.length, queued, failed };
}

export function formatSmsFallbackDraft(input: {
  workspaceName: string;
  senderName: string;
  urgency: 'normal' | 'urgent' | 'safety';
  message: string;
}): string {
  const prefix =
    input.urgency === 'safety'
      ? '[SAFETY]'
      : input.urgency === 'urgent'
        ? '[URGENT]'
        : '[ChatMe]';
  const body = input.message.trim().replace(/\s+/g, ' ');
  const full = `${prefix} ${input.workspaceName.trim()}: ${body} — ${input.senderName.trim()}`;
  return full.length > 300 ? `${full.slice(0, 297)}...` : full;
}
