import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  CheckCircle2,
  ClipboardCheck,
  FileCheck2,
  Handshake,
  Receipt,
  Scale,
  UserMinus,
} from 'lucide-react';
import type { ApprovalRequest, WorkspaceMember, WorkspaceTask } from '../lib/enterpriseLogic';
import type { BusinessPromise, DecisionReceipt } from '../lib/businessWorkflows';
import type { ExpenseRequest } from '../lib/phase2Workflows';
import {
  buildHandoverChecklist,
  validateHandoverAssignments,
  type HandoverItem,
  type HandoverItemKind,
  type HandoverPlan,
} from '../lib/phase3Workflows';

interface HandoverViewProps {
  currentUid: string;
  members: WorkspaceMember[];
  promises: BusinessPromise[];
  tasks: WorkspaceTask[];
  decisions: DecisionReceipt[];
  approvals: ApprovalRequest[];
  expenses: ExpenseRequest[];
  handovers: HandoverPlan[];
  onExecuteHandover: (input: {
    leavingUid: string;
    leavingName: string;
    reason: string;
    leaveDate: string;
    items: HandoverItem[];
  }) => void;
}

const KIND_META: Record<HandoverItemKind, { label: string; icon: typeof Handshake }> = {
  promise: { label: 'Promise', icon: Handshake },
  task: { label: 'Task', icon: ClipboardCheck },
  decision: { label: 'Decision', icon: Scale },
  approval: { label: 'Approval', icon: FileCheck2 },
  expense: { label: 'Expense', icon: Receipt },
};

export function HandoverView({
  currentUid,
  members,
  promises,
  tasks,
  decisions,
  approvals,
  expenses,
  handovers,
  onExecuteHandover,
}: HandoverViewProps) {
  const defaultLeaving =
    members.find((m) => m.uid !== currentUid)?.uid || members[0]?.uid || currentUid;

  const [leavingUid, setLeavingUid] = useState(defaultLeaving);
  const [reason, setReason] = useState('Planned annual leave');
  const [leaveDate, setLeaveDate] = useState(
    new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
  );
  const [bulkOwnerUid, setBulkOwnerUid] = useState('');
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const leavingMember = members.find((m) => m.uid === leavingUid);
  const leavingName = leavingMember?.displayName || 'Teammate';

  const eligibleRecipients = useMemo(
    () => members.filter((m) => m.uid !== leavingUid && m.status === 'active'),
    [members, leavingUid],
  );

  const baseChecklist = useMemo(
    () =>
      buildHandoverChecklist({
        leavingUid,
        leavingName,
        promises,
        tasks,
        decisions,
        approvals,
        expenses,
      }),
    [leavingUid, leavingName, promises, tasks, decisions, approvals, expenses],
  );

  const hydratedItems: HandoverItem[] = useMemo(
    () =>
      baseChecklist.map((item) => {
        const chosenUid = assignments[item.id] || '';
        const chosen = eligibleRecipients.find((m) => m.uid === chosenUid);
        return {
          ...item,
          assignedToUid: chosen ? chosen.uid : '',
          assignedToName: chosen ? chosen.displayName : '',
        };
      }),
    [baseChecklist, assignments, eligibleRecipients],
  );

  const groupedCounts = useMemo(() => {
    const counts: Record<HandoverItemKind, number> = {
      promise: 0,
      task: 0,
      decision: 0,
      approval: 0,
      expense: 0,
    };
    for (const item of baseChecklist) {
      counts[item.kind] += 1;
    }
    return counts;
  }, [baseChecklist]);

  const handleBulkAssign = (uid: string) => {
    setBulkOwnerUid(uid);
    if (!uid) return;
    const next: Record<string, string> = {};
    for (const item of baseChecklist) {
      next[item.id] = uid;
    }
    setAssignments(next);
    setErrorMsg(null);
  };

  const handleSubmit = () => {
    const check = validateHandoverAssignments(hydratedItems, leavingUid);
    if (!check.ok) {
      setErrorMsg(check.error || 'Assign a new owner for every item.');
      return;
    }
    setErrorMsg(null);
    onExecuteHandover({
      leavingUid,
      leavingName,
      reason: reason.trim() || 'Team handover',
      leaveDate,
      items: hydratedItems,
    });
    setAssignments({});
    setBulkOwnerUid('');
    setSuccessMsg(`Handed over ${hydratedItems.length} item${hydratedItems.length === 1 ? '' : 's'} from ${leavingName}.`);
    window.setTimeout(() => setSuccessMsg(null), 5000);
  };

  return (
    <div className="max-w-3xl space-y-5 chatme-perspective">
      <section className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 space-y-4 chatme-card-3d">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
              <UserMinus className="w-4 h-4 text-[#0E4DA4] shrink-0" strokeWidth={1.75} />
              Handover Mode
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Gather open commitments, tasks, sign-offs, and pending approvals before a teammate steps away.
            </p>
          </div>
          <span className="font-mono text-xs tabular-nums text-slate-600 shrink-0 pt-0.5">
            {baseChecklist.length} open
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 block">Departing teammate</span>
            <select
              aria-label="Departing teammate"
              value={leavingUid}
              onChange={(e) => {
                setLeavingUid(e.target.value);
                setAssignments({});
                setBulkOwnerUid('');
                setErrorMsg(null);
              }}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900"
            >
              {members.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.displayName} ({m.role})
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 block">Handover reason</span>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Leave, rotation, or exit"
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs text-slate-900"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-slate-600 block">Effective date</span>
            <input
              type="date"
              value={leaveDate}
              onChange={(e) => setLeaveDate(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-slate-200 text-xs text-slate-900 font-mono tabular-nums"
            />
          </label>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
          <p className="text-xs text-slate-600 tabular-nums">
            {groupedCounts.promise} promises · {groupedCounts.task} tasks · {groupedCounts.decision} sign-offs ·{' '}
            {groupedCounts.approval + groupedCounts.expense} approvals
          </p>
          {baseChecklist.length > 0 && eligibleRecipients.length > 0 && (
            <select
              aria-label="Assign all items to"
              value={bulkOwnerUid}
              onChange={(e) => handleBulkAssign(e.target.value)}
              className="h-10 px-3 rounded-xl border border-[#0E4DA4]/25 bg-[#EBF2FC] text-xs font-semibold text-[#0E4DA4]"
            >
              <option value="">Assign all to…</option>
              {eligibleRecipients.map((m) => (
                <option key={m.uid} value={m.uid}>
                  {m.displayName}
                </option>
              ))}
            </select>
          )}
        </div>

        {errorMsg && (
          <p role="alert" className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
            {errorMsg}
          </p>
        )}
        {successMsg && (
          <p role="status" className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2.5 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" strokeWidth={1.75} />
            {successMsg}
          </p>
        )}

        {baseChecklist.length === 0 ? (
          <div className="py-8 text-center border border-dashed border-slate-200 rounded-xl">
            <p className="text-sm font-semibold text-slate-700">No open items for {leavingName}</p>
            <p className="text-xs text-slate-500 mt-1">
              Everything assigned to this teammate is closed or already handed over.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200/80 rounded-xl overflow-hidden">
            {hydratedItems.map((item) => {
              const meta = KIND_META[item.kind];
              const Icon = meta.icon;
              return (
                <div
                  key={item.id}
                  className="p-3.5 bg-white hover:bg-[#F8FAFC] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#EBF2FC] text-[#0E4DA4] flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4" strokeWidth={1.75} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 leading-snug">
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {meta.label} · {item.roleLabel} · {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <select
                    aria-label={`Reassign ${item.title}`}
                    value={assignments[item.id] || ''}
                    onChange={(e) => {
                      setAssignments((prev) => ({ ...prev, [item.id]: e.target.value }));
                      setErrorMsg(null);
                    }}
                    className="h-11 sm:h-10 sm:w-48 px-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-900 shrink-0"
                  >
                    <option value="">Choose new owner…</option>
                    {eligibleRecipients.map((m) => (
                      <option key={m.uid} value={m.uid}>
                        {m.displayName} ({m.role})
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        )}

        {baseChecklist.length > 0 && (
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-slate-500">
              All reassignments are logged in the workspace audit trail.
            </span>
            <button
              type="button"
              onClick={handleSubmit}
              className="min-h-[44px] px-4 rounded-xl bg-[#0E4DA4] text-white text-xs font-semibold hover:bg-[#093575] inline-flex items-center gap-1.5 cursor-pointer chatme-press-3d shrink-0"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" strokeWidth={1.75} />
              Complete Handover
            </button>
          </div>
        )}
      </section>

      {handovers.length > 0 && (
        <section className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
          <div className="px-4 sm:px-5 py-3 border-b border-slate-100">
            <h4 className="font-display text-xs font-bold text-slate-800">Completed Handovers</h4>
          </div>
          <div className="divide-y divide-slate-100">
            {handovers.map((plan) => (
              <div key={plan.id} className="px-4 sm:px-5 py-3.5 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {plan.leavingName}
                    </p>
                    <p className="text-xs text-slate-500">
                      {plan.reason} · Effective {plan.leaveDate} · by {plan.createdByName}
                    </p>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-emerald-700 shrink-0 whitespace-nowrap">
                    {plan.itemCount} transferred
                  </span>
                </div>
                <p className="text-xs text-slate-600">
                  {plan.items
                    .slice(0, 3)
                    .map((i) => `${i.title} → ${i.assignedToName}`)
                    .join(' · ')}
                  {plan.items.length > 3 ? ` · +${plan.items.length - 3} more` : ''}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
