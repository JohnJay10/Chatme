import { useMemo, useState } from 'react';
import { CalendarClock, Check, FileSignature, History, Plus } from 'lucide-react';
import {
  classifyNeedsMeItems,
  isDateOverdue,
  type BusinessPromise,
  type DecisionReceipt,
  type NeedsMeBucket,
  type NeedsMeItem,
} from '../lib/businessWorkflows';
import { formatTimeShort } from '../lib/chatLogic';
import type { ApprovalRequest, WorkspaceChannel, WorkspaceTask } from '../lib/enterpriseLogic';

interface NeedsMeViewProps {
  currentUid: string;
  promises: BusinessPromise[];
  tasks: WorkspaceTask[];
  decisions: DecisionReceipt[];
  approvals: ApprovalRequest[];
  channels: WorkspaceChannel[];
  onOpenItem: (item: NeedsMeItem) => void;
  extraItems?: { decide: NeedsMeItem[]; doItems: NeedsMeItem[]; know: NeedsMeItem[] };
}

export function NeedsMeView({
  currentUid,
  promises,
  tasks,
  decisions,
  approvals,
  channels,
  onOpenItem,
  extraItems,
}: NeedsMeViewProps) {
  const [bucket, setBucket] = useState<NeedsMeBucket>('decide');
  const channelMap = useMemo(
    () => new Map(channels.map((c) => [c.id, `#${c.name}`])),
    [channels],
  );

  const summary = useMemo(() => {
    const base = classifyNeedsMeItems({
      currentUid,
      promises,
      tasks,
      decisions,
      approvals,
    });
    if (!extraItems) return base;
    return {
      decide: [...extraItems.decide, ...base.decide],
      doItems: [...extraItems.doItems, ...base.doItems],
      know: [...extraItems.know, ...base.know],
    };
  }, [currentUid, promises, tasks, decisions, approvals, extraItems]);

  const activeItems =
    bucket === 'decide' ? summary.decide : bucket === 'do' ? summary.doItems : summary.know;

  const tabs: Array<{ id: NeedsMeBucket; label: string; count: number; hint: string }> = [
    { id: 'decide', label: 'Decide', count: summary.decide.length, hint: 'Waiting on your confirmation, vote, or review' },
    { id: 'do', label: 'Do', count: summary.doItems.length, hint: 'Promises and tasks you own' },
    { id: 'know', label: 'Know', count: summary.know.length, hint: 'Signed decisions, closed proof, and updates' },
  ];

  const activeTab = tabs.find((t) => t.id === bucket)!;

  return (
    <div className="max-w-3xl space-y-5">
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900">Needs Me</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Calm action queues added alongside your normal unread counts.
          </p>
        </div>

        <div role="tablist" aria-label="Needs Me queues" className="grid grid-cols-3 gap-2">
          {tabs.map((tab) => {
            const active = tab.id === bucket;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setBucket(tab.id)}
                className={`min-h-[48px] px-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EBF2FC] border-[#0E4DA4] text-[#0E4DA4]'
                    : 'bg-[#F5F8FC] border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="block text-xs font-semibold">{tab.label}</span>
                <span className="block text-lg font-bold tabular-nums leading-tight">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-slate-500">{activeTab.hint}</p>
      </div>

      {activeItems.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-200 p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            Nothing in {activeTab.label} right now
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {bucket === 'decide'
              ? 'Pending promise confirmations, proof reviews, decision sign-offs, and approvals will appear here.'
              : bucket === 'do'
                ? 'Active promises and tasks assigned to you will appear here.'
                : 'Finalized decision receipts, fulfilled promises, and accepted proof will collect here.'}
          </p>
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200 divide-y divide-slate-100 overflow-hidden">
          {activeItems.map((item) => {
            const chLabel = item.channelId ? channelMap.get(item.channelId) : undefined;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => onOpenItem(item)}
                className="w-full min-h-[64px] px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-[#F5F8FC] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 leading-snug">
                    {item.title}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5 tabular-nums leading-snug">
                    <span className={item.overdue ? 'text-red-700 font-semibold' : ''}>
                      {item.subtitle}
                    </span>
                    {chLabel && ` · ${chLabel}`}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-semibold text-[#0E4DA4] whitespace-nowrap">
                  {item.actionLabel}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface PromisesListViewProps {
  currentUid: string;
  promises: BusinessPromise[];
  channels: WorkspaceChannel[];
  onConfirm: (promiseId: string) => void;
  onOpenReschedule: (promise: BusinessPromise) => void;
  onFulfill: (promiseId: string) => void;
  onJumpToChannel: (channelId: string) => void;
}

export function PromisesListView({
  currentUid,
  promises,
  channels,
  onConfirm,
  onOpenReschedule,
  onFulfill,
  onJumpToChannel,
}: PromisesListViewProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const channelMap = useMemo(
    () => new Map(channels.map((c) => [c.id, `#${c.name}`])),
    [channels],
  );
  const nowIso = new Date().toISOString();

  return (
    <div className="max-w-3xl space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200 p-4">
        <h3 className="font-display text-sm font-bold text-slate-900">Promise Tracker</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Track commitments straight from messages. Both people confirm, and every date change keeps its reason and history.
        </p>
      </div>

      {promises.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-200 p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">No promises tracked yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Write a commitment in any channel (like &quot;I&apos;ll send it Friday&quot;) or tap Promise on a message to start tracking.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {promises.map((p) => {
            const overdue =
              p.status !== 'fulfilled' && p.status !== 'cancelled' && isDateOverdue(p.dueDate, nowIso);
            const mySideConfirmed =
              (p.promiserUid === currentUid && Boolean(p.promiserConfirmedAt)) ||
              (p.requesterUid === currentUid && Boolean(p.requesterConfirmedAt));
            const isParty = p.promiserUid === currentUid || p.requesterUid === currentUid;
            const canConfirm = p.status === 'pending_confirmation' && isParty && !mySideConfirmed;
            const canReschedule =
              (p.status === 'pending_confirmation' || p.status === 'active') && isParty;
            const canFulfill = p.status === 'active' && isParty;
            const expanded = expandedId === p.id;

            return (
              <article
                key={p.id}
                className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-slate-900">{p.title}</h4>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {p.promiserName} → {p.requesterName} ·{' '}
                      <span className={overdue ? 'text-red-700 font-semibold' : ''}>
                        Due {p.dueDate}
                        {overdue ? ' (Overdue)' : ''}
                      </span>{' '}
                      ·{' '}
                      <span
                        className={`font-semibold capitalize ${
                          p.status === 'fulfilled'
                            ? 'text-emerald-700'
                            : p.status === 'active'
                              ? 'text-[#0E4DA4]'
                              : 'text-amber-800'
                        }`}
                      >
                        {p.status.replace('_', ' ')}
                      </span>
                      {channelMap.get(p.channelId) && ` · ${channelMap.get(p.channelId)}`}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Promiser: {p.promiserConfirmedAt ? 'Confirmed' : 'Pending'} · Requester:{' '}
                      {p.requesterConfirmedAt ? 'Confirmed' : 'Pending'}
                    </p>
                  </div>

                  {p.revisions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setExpandedId((cur) => (cur === p.id ? null : p.id))}
                      className="min-h-[36px] px-2 text-xs font-semibold text-[#0E4DA4] hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer tabular-nums"
                    >
                      <History className="w-3.5 h-3.5" />
                      {p.revisions.length} rev
                    </button>
                  )}
                </div>

                {expanded && p.revisions.length > 0 && (
                  <ul className="rounded-xl bg-[#F5F8FC] border border-slate-200 p-3 space-y-1.5">
                    {p.revisions.map((rev) => (
                      <li key={rev.id} className="text-xs text-slate-700">
                        <span className="tabular-nums font-semibold">
                          {rev.previousDueDate} → {rev.newDueDate}
                        </span>{' '}
                        · {rev.changedByName} · {formatTimeShort(rev.createdAt)} — {rev.reason}
                      </li>
                    ))}
                  </ul>
                )}

                <div className="flex items-center flex-wrap gap-2 pt-2 border-t border-slate-100">
                  {canConfirm && (
                    <button
                      type="button"
                      onClick={() => onConfirm(p.id)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#0E4DA4] hover:bg-[#093575] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Confirm Promise
                    </button>
                  )}
                  {canReschedule && (
                    <button
                      type="button"
                      onClick={() => onOpenReschedule(p)}
                      className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CalendarClock className="w-3.5 h-3.5" />
                      Change Date
                    </button>
                  )}
                  {canFulfill && (
                    <button
                      type="button"
                      onClick={() => onFulfill(p.id)}
                      className="min-h-[40px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Fulfilled
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onJumpToChannel(p.channelId)}
                    className="min-h-[40px] px-2.5 text-xs font-semibold text-[#0E4DA4] hover:underline cursor-pointer ml-auto"
                  >
                    Open channel
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface DecisionsListViewProps {
  decisions: DecisionReceipt[];
  channels: WorkspaceChannel[];
  onCreateNew: () => void;
  onViewDecision: (decision: DecisionReceipt) => void;
}

export function DecisionsListView({
  decisions,
  channels,
  onCreateNew,
  onViewDecision,
}: DecisionsListViewProps) {
  const channelMap = useMemo(
    () => new Map(channels.map((c) => [c.id, `#${c.name}`])),
    [channels],
  );

  return (
    <div className="max-w-3xl space-y-4">
      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900">Decision Receipts</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Signed records showing what was decided, why, who agreed, and who objected.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateNew}
          className="min-h-[44px] px-4 rounded-xl bg-[#0E4DA4] hover:bg-[#093575] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          New Receipt
        </button>
      </div>

      {decisions.length === 0 ? (
        <div className="rounded-2xl bg-white border border-dashed border-slate-200 p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">No decision receipts yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Turn any important channel discussion into a signed receipt to prevent repeat debates and conflicts.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {decisions.map((d) => {
            const agreedCount = d.signoffs.filter((s) => s.vote === 'agreed').length;
            const objectedCount = d.signoffs.filter((s) => s.vote === 'objected').length;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => onViewDecision(d)}
                className="w-full rounded-2xl bg-white border border-slate-200 p-4 text-left hover:bg-[#F5F8FC] transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-bold text-slate-900">{d.title}</p>
                  <FileSignature className="w-4 h-4 text-[#0E4DA4] shrink-0 mt-0.5" />
                </div>
                <p className="text-xs text-slate-700 line-clamp-2">{d.whatWasDecided}</p>
                <p className="text-xs text-slate-500 tabular-nums capitalize">
                  <span
                    className={`font-semibold ${
                      d.status === 'finalized'
                        ? 'text-emerald-700'
                        : d.status === 'superseded'
                          ? 'text-slate-500'
                          : 'text-amber-800'
                    }`}
                  >
                    {d.status.replace('_', ' ')}
                  </span>
                  {' · '}
                  {agreedCount} agreed · {objectedCount} objected
                  {channelMap.get(d.channelId) && ` · ${channelMap.get(d.channelId)}`}
                </p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
