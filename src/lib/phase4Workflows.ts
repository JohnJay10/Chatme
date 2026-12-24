import type {
  ChannelMessage,
  SharedDocument,
  WorkspaceChannel,
  WorkspaceMember,
  WorkspaceRole,
  WorkspaceTask,
} from './enterpriseLogic';
import type { BusinessPromise, DecisionReceipt, ProofSubmission } from './businessWorkflows';
import type { ExpenseCurrency, ExpenseRequest } from './phase2Workflows';

/* -------------------------------------------------------------------------- */
/*                     11. Voice to Task (Multilingual)                       */
/* -------------------------------------------------------------------------- */

export type SupportedVoiceLanguage = 'en' | 'pcm' | 'ha' | 'ig' | 'yo';

export const VOICE_LANGUAGE_LABELS: Record<SupportedVoiceLanguage, string> = {
  en: 'English',
  pcm: 'Nigerian Pidgin',
  ha: 'Hausa',
  ig: 'Igbo',
  yo: 'Yoruba',
};

export interface VoiceTaskDraft {
  title: string;
  language: SupportedVoiceLanguage;
  suggestedOwnerUid?: string;
  suggestedOwnerName?: string;
  suggestedDueDate: string;
  transcript: string;
  source: 'gemini' | 'rule';
}

function addDaysIso(baseDateIso: string, days: number): string {
  const baseMs = Date.parse(`${baseDateIso}T12:00:00.000Z`);
  const ms = Number.isNaN(baseMs) ? Date.now() : baseMs;
  return new Date(ms + days * 86400_000).toISOString().slice(0, 10);
}

export function detectVoiceLanguage(text: string): SupportedVoiceLanguage {
  const lower = text.toLowerCase();
  if (/\b(abeg|make we|go send|go fix|go check|wahala|sharply|dis|dat|una|dey|wetin)\b/.test(lower)) {
    return 'pcm';
  }
  if (/\b(don allah|gobe|yau|turo|gyara|duba|muna|zuwa|lokaci|aiki)\b/.test(lower)) {
    return 'ha';
  }
  if (/\b(biko|echi|taa|ziga|rụọ|mee|hụ|ọnụ|anyị|mgbe)\b/.test(lower)) {
    return 'ig';
  }
  if (/\b(ejowo|e jowo|ọla|ola|oni|ranse|ranṣẹ|ṣe|se|gbogbo|jowo|aburo)\b/.test(lower)) {
    return 'yo';
  }
  return 'en';
}

export function parseVoiceTranscriptRule(input: {
  transcript: string;
  members: WorkspaceMember[];
  referenceDate: string;
  preferredLanguage?: SupportedVoiceLanguage;
}): VoiceTaskDraft {
  const clean = input.transcript.trim().replace(/\s+/g, ' ');
  const lower = clean.toLowerCase();
  const language = input.preferredLanguage || detectVoiceLanguage(clean);

  // Relative date detection across English, Pidgin, Hausa, Igbo, and Yoruba
  let offsetDays = 1;
  if (/\b(tomorrow|next day|gobe|echi|ọla|ola|tmrw)\b/.test(lower)) {
    offsetDays = 1;
  } else if (/\b(today|dis day|yau|taa|oni|this afternoon|tonight|sharply)\b/.test(lower)) {
    offsetDays = 0;
  } else if (/\b(next week|mako mai zuwa|izu ọzọ|ọsẹ to n bo|ose to n bo)\b/.test(lower)) {
    offsetDays = 7;
  } else if (/\b(friday|jumma|juma'a|fraide)\b/.test(lower)) {
    const ref = new Date(`${input.referenceDate}T12:00:00.000Z`);
    const diff = (5 - ref.getUTCDay() + 7) % 7;
    offsetDays = diff === 0 ? 7 : diff;
  } else if (/\b(monday|litinin|mọnde)\b/.test(lower)) {
    const ref = new Date(`${input.referenceDate}T12:00:00.000Z`);
    const diff = (1 - ref.getUTCDay() + 7) % 7;
    offsetDays = diff === 0 ? 7 : diff;
  }

  let matchedMember: WorkspaceMember | undefined;
  for (const member of input.members) {
    const firstName = member.displayName.split(/\s+/)[0]?.toLowerCase() || '';
    if (firstName.length >= 2 && lower.includes(firstName)) {
      matchedMember = member;
      break;
    }
  }

  // Strip polite filler prefixes to form a crisp draft task title
  const stripped = clean
    .replace(/^(abeg|please|don allah|biko|e jowo|ejowo|jowo)[,\s]+/i, '')
    .replace(/\b(make|telling|tell)\s+/i, '')
    .slice(0, 120);

  return {
    title: stripped.charAt(0).toUpperCase() + stripped.slice(1) || 'Follow up on voice note',
    language,
    suggestedOwnerUid: matchedMember?.uid,
    suggestedOwnerName: matchedMember?.displayName,
    suggestedDueDate: addDaysIso(input.referenceDate, offsetDays),
    transcript: clean,
    source: 'rule',
  };
}

/* -------------------------------------------------------------------------- */
/*                      12. Silent First Decisions                            */
/* -------------------------------------------------------------------------- */

export interface SilentFirstSubmission {
  uid: string;
  displayName: string;
  position: 'support' | 'concern' | 'alternative';
  viewText: string;
  submittedAt: string;
}

export interface SilentFirstRound {
  id: string;
  workspaceId: string;
  title: string;
  prompt: string;
  status: 'collecting' | 'revealed';
  requiredUids: string[];
  submissions: SilentFirstSubmission[];
  createdByUid: string;
  createdByName: string;
  createdAt: string;
  revealedAt?: string;
}

export function getVisibleSilentSubmissions(
  round: SilentFirstRound,
  viewerUid: string,
): { revealed: boolean; visibleSubmissions: SilentFirstSubmission[]; hiddenCount: number } {
  const allSubmitted =
    round.requiredUids.length > 0 &&
    round.requiredUids.every((uid) => round.submissions.some((s) => s.uid === uid));
  const revealed = round.status === 'revealed' || allSubmitted;
  if (revealed) {
    return { revealed: true, visibleSubmissions: round.submissions, hiddenCount: 0 };
  }
  const own = round.submissions.filter((s) => s.uid === viewerUid);
  return {
    revealed: false,
    visibleSubmissions: own,
    hiddenCount: Math.max(0, round.submissions.length - own.length),
  };
}

/* -------------------------------------------------------------------------- */
/*                          13. Load Check                                    */
/* -------------------------------------------------------------------------- */

export interface MemberLoadSnapshot {
  uid: string;
  displayName: string;
  openTasks: number;
  openPromises: number;
  dueSoonCount: number;
  overdueCount: number;
  loadScore: number;
  level: 'light' | 'balanced' | 'heavy';
}

export function computeMemberLoad(input: {
  uid: string;
  displayName: string;
  tasks: WorkspaceTask[];
  promises: BusinessPromise[];
  todayIso?: string;
}): MemberLoadSnapshot {
  const today = input.todayIso || new Date().toISOString().slice(0, 10);
  const soonIso = addDaysIso(today, 3);

  const openTasksList = input.tasks.filter(
    (t) => t.assigneeUid === input.uid && t.status !== 'done',
  );
  const openPromisesList = input.promises.filter(
    (p) =>
      p.promiserUid === input.uid &&
      p.status !== 'fulfilled' &&
      p.status !== 'cancelled',
  );

  let dueSoonCount = 0;
  let overdueCount = 0;
  for (const t of openTasksList) {
    if (t.dueDate < today) overdueCount += 1;
    else if (t.dueDate <= soonIso) dueSoonCount += 1;
  }
  for (const p of openPromisesList) {
    if (p.dueDate < today) overdueCount += 1;
    else if (p.dueDate <= soonIso) dueSoonCount += 1;
  }

  const loadScore =
    openTasksList.length + openPromisesList.length + dueSoonCount + overdueCount * 2;
  const level: MemberLoadSnapshot['level'] =
    loadScore >= 7 ? 'heavy' : loadScore >= 3 ? 'balanced' : 'light';

  return {
    uid: input.uid,
    displayName: input.displayName,
    openTasks: openTasksList.length,
    openPromises: openPromisesList.length,
    dueSoonCount,
    overdueCount,
    loadScore,
    level,
  };
}

/* -------------------------------------------------------------------------- */
/*                          14. Daily Close Report                            */
/* -------------------------------------------------------------------------- */

export interface DailyCloseReport {
  dateIso: string;
  finishedTasks: Array<{ id: string; title: string; assigneeName: string }>;
  slippedTasks: Array<{ id: string; title: string; assigneeName: string; dueDate: string }>;
  slippedPromises: Array<{ id: string; title: string; promiserName: string; dueDate: string }>;
  spentTotals: Record<ExpenseCurrency, number>;
  attentionTomorrow: Array<{ label: string; owner: string; reason: string }>;
}

export function buildDailyCloseReport(input: {
  dateIso?: string;
  tasks: WorkspaceTask[];
  promises: BusinessPromise[];
  expenses: ExpenseRequest[];
}): DailyCloseReport {
  const dateIso = input.dateIso || new Date().toISOString().slice(0, 10);
  const tomorrowIso = addDaysIso(dateIso, 1);

  const finishedTasks = input.tasks
    .filter((t) => t.status === 'done' && (t.updatedAt || '').slice(0, 10) === dateIso)
    .map((t) => ({ id: t.id, title: t.title, assigneeName: t.assigneeName }));

  const slippedTasks = input.tasks
    .filter((t) => t.status !== 'done' && t.dueDate < dateIso)
    .map((t) => ({ id: t.id, title: t.title, assigneeName: t.assigneeName, dueDate: t.dueDate }));

  const slippedPromises = input.promises
    .filter(
      (p) =>
        p.status !== 'fulfilled' && p.status !== 'cancelled' && p.dueDate < dateIso,
    )
    .map((p) => ({
      id: p.id,
      title: p.title,
      promiserName: p.promiserName,
      dueDate: p.dueDate,
    }));

  const spentTotals: Record<ExpenseCurrency, number> = { NGN: 0, USD: 0 };
  for (const e of input.expenses) {
    if (
      (e.status === 'approved' || (e.status === 'paid' && e.verificationMode !== 'unverified')) &&
      e.updatedAt.slice(0, 10) === dateIso
    ) {
      spentTotals[e.currency] += e.amountMinor;
    }
  }

  const attentionTomorrow: DailyCloseReport['attentionTomorrow'] = [];
  for (const t of input.tasks) {
    if (t.status !== 'done' && (t.dueDate === tomorrowIso || t.priority === 'urgent')) {
      attentionTomorrow.push({
        label: t.title,
        owner: t.assigneeName,
        reason: t.dueDate === tomorrowIso ? 'Due tomorrow' : 'Urgent priority',
      });
    }
  }
  for (const p of input.promises) {
    if (p.status !== 'fulfilled' && p.status !== 'cancelled' && p.dueDate === tomorrowIso) {
      attentionTomorrow.push({
        label: p.title,
        owner: p.promiserName,
        reason: 'Promise due tomorrow',
      });
    }
  }

  return { dateIso, finishedTasks, slippedTasks, slippedPromises, spentTotals, attentionTomorrow };
}

/* -------------------------------------------------------------------------- */
/*                          15. Routine Runs                                  */
/* -------------------------------------------------------------------------- */

export type RoutineCadence = 'daily' | 'weekly' | 'monthly';

export interface RoutineStep {
  id: string;
  label: string;
  proofRequired: boolean;
  done: boolean;
  proofRef?: string;
  completedAt?: string;
  completedBy?: string;
}

export interface RoutineTemplate {
  id: string;
  workspaceId: string;
  title: string;
  category: 'open_shop' | 'close_site' | 'month_end' | 'custom';
  cadence: RoutineCadence;
  steps: Array<{ id: string; label: string; proofRequired: boolean }>;
  lastRunAt?: string;
  activeRun?: RoutineStep[];
}

export function canCompleteRoutineStep(
  step: Pick<RoutineStep, 'proofRequired' | 'proofRef'>,
  nextDone: boolean,
): { ok: boolean; error?: string } {
  if (!nextDone) return { ok: true };
  if (step.proofRequired && !step.proofRef?.trim()) {
    return { ok: false, error: 'Attach proof (link, receipt, or note reference) before checking off this step.' };
  }
  return { ok: true };
}

/* -------------------------------------------------------------------------- */
/*                          16. Request Desk                                  */
/* -------------------------------------------------------------------------- */

export type DeskRequestKind = 'leave' | 'supplies' | 'repairs';

export interface DeskRequest {
  id: string;
  workspaceId: string;
  kind: DeskRequestKind;
  title: string;
  details: string;
  requesterUid: string;
  requesterName: string;
  approverUid: string;
  approverName: string;
  status: 'pending' | 'approved' | 'rejected';
  decisionNote?: string;
  createdAt: string;
  updatedAt: string;
}

export function routeDeskRequestApprover(
  kind: DeskRequestKind,
  members: WorkspaceMember[],
  requesterUid: string,
): WorkspaceMember | null {
  const active = members.filter((m) => m.status === 'active' && m.uid !== requesterUid);
  const preferredRoles: WorkspaceRole[] =
    kind === 'leave' ? ['owner', 'admin'] : ['moderator', 'admin', 'owner'];
  for (const role of preferredRoles) {
    const match = active.find((m) => m.role === role);
    if (match) return match;
  }
  return members.find((m) => m.role === 'owner') || members[0] || null;
}

/* -------------------------------------------------------------------------- */
/*                         17. Ask the Company                                */
/* -------------------------------------------------------------------------- */

export interface CompanyCitation {
  kind: 'message' | 'decision' | 'promise' | 'task';
  id: string;
  channelId?: string;
  label: string;
  excerpt: string;
}

export function searchCompanyKnowledge(input: {
  query: string;
  viewerUid: string;
  viewerRole: WorkspaceRole;
  channels: WorkspaceChannel[];
  channelMessages: Record<string, ChannelMessage[]>;
  decisions: DecisionReceipt[];
  promises: BusinessPromise[];
  tasks: WorkspaceTask[];
}): { citations: CompanyCitation[]; answer: string } {
  const tokens = input.query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const isPrivileged = input.viewerRole === 'owner' || input.viewerRole === 'admin';
  const allowedChannelIds = new Set(
    input.channels
      .filter((c) => c.kind !== 'private' || isPrivileged)
      .map((c) => c.id),
  );

  const matches: Array<{ score: number; citation: CompanyCitation }> = [];
  const scoreText = (text: string) => {
    if (tokens.length === 0) return 0;
    const lower = text.toLowerCase();
    return tokens.reduce((acc, tok) => (lower.includes(tok) ? acc + 1 : acc), 0);
  };

  for (const d of input.decisions) {
    if (!allowedChannelIds.has(d.channelId) && !isPrivileged) continue;
    const score = scoreText(`${d.title} ${d.whatWasDecided} ${d.why}`);
    if (score > 0) {
      matches.push({
        score: score + 1.5,
        citation: {
          kind: 'decision',
          id: d.id,
          channelId: d.channelId,
          label: `Decision · ${d.title}`,
          excerpt: d.whatWasDecided.slice(0, 140),
        },
      });
    }
  }

  for (const p of input.promises) {
    if (!allowedChannelIds.has(p.channelId) && !isPrivileged) continue;
    const score = scoreText(`${p.title} ${p.promiserName} ${p.dueDate}`);
    if (score > 0) {
      matches.push({
        score: score + 1,
        citation: {
          kind: 'promise',
          id: p.id,
          channelId: p.channelId,
          label: `Promise · ${p.title}`,
          excerpt: `${p.promiserName} · Due ${p.dueDate} (${p.status.replace(/_/g, ' ')})`,
        },
      });
    }
  }

  for (const t of input.tasks) {
    if (t.channelId && !allowedChannelIds.has(t.channelId) && !isPrivileged) continue;
    const score = scoreText(`${t.title} ${t.description} ${t.assigneeName}`);
    if (score > 0) {
      matches.push({
        score,
        citation: {
          kind: 'task',
          id: t.id,
          channelId: t.channelId,
          label: `Task · ${t.title}`,
          excerpt: `${t.assigneeName} · Due ${t.dueDate} (${t.status.replace(/_/g, ' ')})`,
        },
      });
    }
  }

  for (const [channelId, msgs] of Object.entries(input.channelMessages)) {
    if (!allowedChannelIds.has(channelId)) continue;
    const ch = input.channels.find((c) => c.id === channelId);
    for (const m of msgs) {
      if (m.deletedAt) continue;
      const score = scoreText(`${m.body} ${m.senderName}`);
      if (score > 0) {
        matches.push({
          score,
          citation: {
            kind: 'message',
            id: m.id,
            channelId,
            label: `#${ch?.name || 'channel'} · ${m.senderName}`,
            excerpt: m.body.slice(0, 140),
          },
        });
      }
    }
  }

  const top = matches
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((m) => m.citation);

  if (top.length === 0) {
    return {
      citations: [],
      answer:
        'No matching messages, decisions, promises, or tasks were found within the channels you have permission to view.',
    };
  }

  const topLines = top
    .slice(0, 3)
    .map((c) => `${c.label}: "${c.excerpt}"`)
    .join(' ');

  return {
    citations: top,
    answer: `Based on ${top.length} record${top.length === 1 ? '' : 's'} you can access: ${topLines}`,
  };
}

/* -------------------------------------------------------------------------- */
/*                      Tech 1 & 2: Chat to Ship & Why                        */
/* -------------------------------------------------------------------------- */

export type ShipStage = 'backlog' | 'branch' | 'pr_open' | 'in_review' | 'deployed';

export interface ShipLink {
  taskId: string;
  branchName: string;
  prUrl: string;
  prNumber: string;
  environment: 'dev' | 'staging' | 'production';
  stage: ShipStage;
  decisionId?: string;
  sourceMessageId?: string;
  updatedAt: string;
}

/* -------------------------------------------------------------------------- */
/*                         Tech 3: Living Docs                                */
/* -------------------------------------------------------------------------- */

export interface DocHealthFlag {
  docId: string;
  stale: boolean;
  reasons: string[];
}

export function evaluateLivingDocs(input: {
  documents: SharedDocument[];
  decisions: DecisionReceipt[];
  shipLinks: ShipLink[];
  reviewedAtByDocId: Record<string, string>;
}): DocHealthFlag[] {
  return input.documents.map((doc) => {
    const baselineIso = input.reviewedAtByDocId[doc.id] || doc.updatedAt;
    const baselineMs = Date.parse(baselineIso) || 0;
    const keywords = [
      ...doc.tags.map((t) => t.toLowerCase()),
      ...doc.title
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 4),
    ];

    const reasons: string[] = [];

    for (const d of input.decisions) {
      if (d.status === 'superseded' || Date.parse(d.createdAt) > baselineMs) {
        const hay = `${d.title} ${d.whatWasDecided}`.toLowerCase();
        if (keywords.some((k) => hay.includes(k))) {
          reasons.push(
            d.status === 'superseded'
              ? `Related decision "${d.title}" was superseded`
              : `Newer decision "${d.title}" posted after doc update`,
          );
        }
      }
    }

    for (const link of input.shipLinks) {
      if (link.stage === 'deployed' && Date.parse(link.updatedAt) > baselineMs) {
        const branchLower = link.branchName.toLowerCase();
        if (keywords.some((k) => branchLower.includes(k))) {
          reasons.push(`Branch "${link.branchName}" deployed after last review`);
        }
      }
    }

    return { docId: doc.id, stale: reasons.length > 0, reasons: Array.from(new Set(reasons)) };
  });
}

/* -------------------------------------------------------------------------- */
/*                         Tech 4: Scope Guard                                */
/* -------------------------------------------------------------------------- */

export interface ScopeChangeRequest {
  id: string;
  workspaceId: string;
  clientName: string;
  agreedScope: string;
  requestText: string;
  isOutOfScope: boolean;
  reason: string;
  extraDays: number;
  extraCostMinor: number;
  currency: ExpenseCurrency;
  status: 'pending_approval' | 'approved' | 'declined';
  createdByUid: string;
  createdAt: string;
}

export function evaluateScopeChangeRule(input: {
  agreedScope: string;
  requestText: string;
  currency: ExpenseCurrency;
}): { isOutOfScope: boolean; reason: string; extraDays: number; extraCostMinor: number } {
  const scopeWords = new Set(
    input.agreedScope
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4),
  );
  const reqWords = input.requestText
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4);

  const expansionTriggers = ['also add', 'extra', 'custom', 'new integration', 'redesign', 'migrate', 'plus', 'separate', 'admin portal', 'mobile app'];
  const hitTrigger = expansionTriggers.find((t) => input.requestText.toLowerCase().includes(t));
  const novelCount = reqWords.filter((w) => !scopeWords.has(w)).length;
  const isOutOfScope = Boolean(hitTrigger) || (scopeWords.size > 0 && novelCount >= Math.max(3, Math.ceil(reqWords.length * 0.6)));

  const extraDays = isOutOfScope ? Math.max(2, Math.min(20, Math.ceil(novelCount / 2))) : 0;
  const dailyRateMinor = input.currency === 'NGN' ? 15000000 : 35000; // ₦150,000 or $350 per day
  return {
    isOutOfScope,
    reason: isOutOfScope
      ? hitTrigger
        ? `Matches expansion cue "${hitTrigger}" outside the agreed baseline.`
        : `Introduces ${novelCount} requirement terms not covered in the agreed scope.`
      : 'Appears aligned with the agreed baseline scope.',
    extraDays,
    extraCostMinor: extraDays * dailyRateMinor,
  };
}

/* -------------------------------------------------------------------------- */
/*                       Tech 5: Ship to Invoice                              */
/* -------------------------------------------------------------------------- */

export interface MilestoneInvoice {
  id: string;
  invoiceNumber: string;
  workspaceId: string;
  clientName: string;
  milestoneTitle: string;
  taskId?: string;
  amountMinor: number;
  currency: ExpenseCurrency;
  proofRefs: string[];
  status: 'draft' | 'sent' | 'paid';
  issuedAt: string;
}

export function buildInvoiceFromMilestone(input: {
  id: string;
  invoiceSequence: number;
  workspaceId: string;
  clientName: string;
  task: WorkspaceTask;
  proofs: ProofSubmission[];
  amountMinor: number;
  currency: ExpenseCurrency;
  nowIso: string;
}): MilestoneInvoice {
  const seq = String(input.invoiceSequence).padStart(4, '0');
  const acceptedRefs = input.proofs
    .filter((p) => p.reviewStatus === 'accepted' || p.reviewStatus === 'pending')
    .map((p) => `${p.label}: ${p.urlOrRef}`);
  return {
    id: input.id,
    invoiceNumber: `INV-${seq}`,
    workspaceId: input.workspaceId,
    clientName: input.clientName.trim() || 'Client',
    milestoneTitle: input.task.title,
    taskId: input.task.id,
    amountMinor: input.amountMinor,
    currency: input.currency,
    proofRefs: acceptedRefs,
    status: 'draft',
    issuedAt: input.nowIso,
  };
}

/* -------------------------------------------------------------------------- */
/*                      Tech 6: Honest Deadlines                              */
/* -------------------------------------------------------------------------- */

export interface DeadlineForecast {
  taskId: string;
  title: string;
  promisedDueDate: string;
  forecastDate: string;
  slipDays: number;
  riskLevel: 'on_track' | 'watch' | 'at_risk';
  reasons: string[];
}

export function forecastTaskDeadlines(input: {
  tasks: WorkspaceTask[];
  promises: BusinessPromise[];
  todayIso?: string;
}): DeadlineForecast[] {
  const today = input.todayIso || new Date().toISOString().slice(0, 10);
  const doneCount = input.tasks.filter((t) => t.status === 'done').length;
  const slippedPromises = input.promises.filter((p) => p.revisionCount > 0).length;
  const historicalSlipRate =
    input.promises.length > 0 ? slippedPromises / input.promises.length : 0;

  return input.tasks
    .filter((t) => t.status !== 'done')
    .map((t) => {
      const reasons: string[] = [];
      let extraDays = 0;

      if (t.dueDate < today) {
        const daysLate = Math.max(1, Math.round((Date.parse(today) - Date.parse(t.dueDate)) / 86400_000));
        extraDays += daysLate;
        reasons.push(`Already ${daysLate}d past due date`);
      }

      const assigneeOpen = input.tasks.filter(
        (x) => x.assigneeUid === t.assigneeUid && x.status !== 'done',
      ).length;
      if (assigneeOpen >= 3) {
        extraDays += assigneeOpen - 2;
        reasons.push(`${t.assigneeName} has ${assigneeOpen} open tasks`);
      }

      const openBlockers = (t.blockedByIds || []).filter((bid) =>
        input.tasks.some((x) => x.id === bid && x.status !== 'done'),
      ).length;
      if (openBlockers > 0) {
        extraDays += openBlockers * 2;
        reasons.push(`Waiting on ${openBlockers} unfinished blocker${openBlockers === 1 ? '' : 's'}`);
      }

      if (historicalSlipRate >= 0.35 && doneCount < 10) {
        extraDays += 2;
        reasons.push(`Team rescheduled ${Math.round(historicalSlipRate * 100)}% of recent promises`);
      }

      const baseDate = t.dueDate < today ? today : t.dueDate;
      const forecastDate = addDaysIso(baseDate, extraDays);
      const riskLevel: DeadlineForecast['riskLevel'] =
        extraDays >= 3 ? 'at_risk' : extraDays >= 1 ? 'watch' : 'on_track';

      return {
        taskId: t.id,
        title: t.title,
        promisedDueDate: t.dueDate,
        forecastDate,
        slipDays: extraDays,
        riskLevel,
        reasons: reasons.length > 0 ? reasons : ['Clear path based on current workload'],
      };
    });
}

/* -------------------------------------------------------------------------- */
/*                         Tech 7: Bug Loop                                   */
/* -------------------------------------------------------------------------- */

export interface BugReportItem {
  id: string;
  workspaceId: string;
  title: string;
  customerName: string;
  customerContact: string;
  complaintExcerpt: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'reported' | 'triaged' | 'fixing' | 'live';
  linkedPrUrl?: string;
  customerNotifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/* -------------------------------------------------------------------------- */
/*                        Tech 8: Release Room                                */
/* -------------------------------------------------------------------------- */

export interface ReleaseRoom {
  id: string;
  workspaceId: string;
  version: string;
  title: string;
  status: 'preparing' | 'ready' | 'shipped';
  checklist: Array<{ id: string; label: string; done: boolean }>;
  signoffs: Array<{ roleLabel: string; signedByName: string; signedAt: string }>;
  rollbackPlan: string;
  targetDate: string;
  createdAt: string;
}

/* -------------------------------------------------------------------------- */
/*                       Tech 9: Incident Room                                */
/* -------------------------------------------------------------------------- */

export interface IncidentRoom {
  id: string;
  workspaceId: string;
  title: string;
  severity: 'sev1' | 'sev2' | 'sev3';
  status: 'investigating' | 'identified' | 'mitigated' | 'resolved';
  commanderName: string;
  events: Array<{ id: string; timestamp: string; text: string; authorName: string }>;
  followUpReport?: string;
  createdAt: string;
}

export function generateIncidentFollowUpDraft(room: IncidentRoom): string {
  const timeline = room.events
    .map((e) => `- ${e.timestamp.slice(11, 16)} UTC (${e.authorName}): ${e.text}`)
    .join('\n');
  return [
    `Post-Incident Report: ${room.title}`,
    `Severity: ${room.severity.toUpperCase()} · Status: ${room.status} · Commander: ${room.commanderName}`,
    '',
    'Timeline:',
    timeline || '- No events recorded yet.',
    '',
    'Next Actions:',
    '- Confirm root cause and add regression monitoring.',
    '- Share summary with impacted teams and stakeholders.',
  ].join('\n');
}

/* -------------------------------------------------------------------------- */
/*                      Tech 10: New Hire Replay                              */
/* -------------------------------------------------------------------------- */

export interface NewHireBrief {
  keyPeople: Array<{ uid: string; name: string; role: WorkspaceRole }>;
  keyDecisions: Array<{ id: string; title: string; summary: string; status: string }>;
  openWork: Array<{ id: string; title: string; owner: string; dueDate: string }>;
  readingList: Array<{ id: string; title: string; fileName: string; version: number }>;
}

export function buildNewHireBrief(input: {
  members: WorkspaceMember[];
  decisions: DecisionReceipt[];
  tasks: WorkspaceTask[];
  documents: SharedDocument[];
}): NewHireBrief {
  return {
    keyPeople: input.members
      .filter((m) => m.status === 'active')
      .map((m) => ({ uid: m.uid, name: m.displayName, role: m.role })),
    keyDecisions: input.decisions.slice(0, 6).map((d) => ({
      id: d.id,
      title: d.title,
      summary: d.whatWasDecided,
      status: d.status,
    })),
    openWork: input.tasks
      .filter((t) => t.status !== 'done')
      .slice(0, 8)
      .map((t) => ({ id: t.id, title: t.title, owner: t.assigneeName, dueDate: t.dueDate })),
    readingList: input.documents.slice(0, 6).map((d) => ({
      id: d.id,
      title: d.title,
      fileName: d.fileName,
      version: d.currentVersion,
    })),
  };
}
