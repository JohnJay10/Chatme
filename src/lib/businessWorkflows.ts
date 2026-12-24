import type { ApprovalRequest, WorkspaceTask } from './enterpriseLogic';

/* -------------------------------------------------------------------------- */
/*                                 Types                                      */
/* -------------------------------------------------------------------------- */

export type PromiseStatus =
  | 'pending_confirmation'
  | 'active'
  | 'proof_submitted'
  | 'fulfilled'
  | 'cancelled';

export interface PromiseRevision {
  id: string;
  changedByUid: string;
  changedByName: string;
  previousDueDate: string;
  newDueDate: string;
  reason: string;
  createdAt: string;
}

export interface BusinessPromise {
  id: string;
  workspaceId: string;
  channelId: string;
  sourceMessageId: string;
  title: string;
  promiserUid: string;
  promiserName: string;
  requesterUid: string;
  requesterName: string;
  dueDate: string; // YYYY-MM-DD
  status: PromiseStatus;
  promiserConfirmedAt?: string;
  requesterConfirmedAt?: string;
  revisionCount: number;
  revisions: PromiseRevision[];
  proofRequired?: boolean;
  proofStatus?: ProofReviewState;
  acceptedProofId?: string;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface PromiseCandidate {
  title: string;
  dueDate: string; // YYYY-MM-DD
  matchedPhrase: string;
  source: 'gemini' | 'rule';
  confidence: 'high' | 'medium';
}

export type ProofKind = 'photo' | 'file' | 'receipt' | 'link';
export type ProofReviewState = 'none' | 'submitted' | 'accepted' | 'rejected';

export interface ProofSubmission {
  id: string;
  taskId: string;
  submittedByUid: string;
  submittedByName: string;
  kind: ProofKind;
  label: string;
  urlOrRef: string;
  note?: string;
  reviewStatus: 'pending' | 'accepted' | 'rejected';
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewReason?: string;
  createdAt: string;
  reviewedAt?: string;
}

export type DecisionReceiptStatus = 'draft' | 'awaiting_signoff' | 'finalized' | 'superseded';
export type DecisionVote = 'agreed' | 'objected';

export interface DecisionSignoff {
  uid: string;
  displayName: string;
  vote: DecisionVote;
  note?: string;
  signedAt: string;
}

export interface DecisionReceipt {
  id: string;
  workspaceId: string;
  channelId: string;
  title: string;
  whatWasDecided: string;
  why: string;
  linkedMessageIds: string[];
  requiredSigners: string[];
  signoffs: DecisionSignoff[];
  status: DecisionReceiptStatus;
  supersededById?: string;
  keywords: string[];
  createdByUid: string;
  createdByName: string;
  createdAt: string;
  finalizedAt?: string;
}

export interface DecisionConflictMatch {
  decisionId: string;
  decisionTitle: string;
  whatWasDecided: string;
  reason: string;
  source: 'gemini' | 'rule';
}

export type NeedsMeBucket = 'decide' | 'do' | 'know';
export type NeedsMeEntityType = 'promise' | 'task' | 'proof' | 'decision' | 'approval';

export interface NeedsMeItem {
  key: string; // Unique key: `${bucket}:${entityType}:${entityId}`
  bucket: NeedsMeBucket;
  entityType: NeedsMeEntityType;
  entityId: string;
  channelId?: string;
  sourceMessageId?: string;
  title: string;
  subtitle: string;
  dueDate?: string;
  overdue: boolean;
  timestamp: string;
  actionLabel: string;
}

export interface NeedsMeSummary {
  decide: NeedsMeItem[];
  doItems: NeedsMeItem[];
  know: NeedsMeItem[];
}

/* -------------------------------------------------------------------------- */
/*                            Date & Text Helpers                             */
/* -------------------------------------------------------------------------- */

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'will', 'would', 'should',
  'could', 'have', 'has', 'had', 'are', 'was', 'were', 'been', 'being', 'about', 'after',
  'before', 'between', 'during', 'under', 'over', 'again', 'further', 'then', 'once', 'here',
  'there', 'when', 'where', 'why', 'how', 'all', 'any', 'both', 'each', 'more', 'most',
  'other', 'some', 'such', 'only', 'own', 'same', 'than', 'too', 'very', 'just', 'can',
  'our', 'your', 'their', 'they', 'them', 'you', 'she', 'him', 'his', 'her', 'its', 'but',
  'not', 'also', 'via', 'per', 'use', 'new', 'get', 'set', 'put', 'let', 'may', 'must',
  'team', 'make', 'made', 'keep', 'kept', 'send', 'give', 'take', 'need', 'needs', 'want',
]);

function toIsoDate(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function resolveRelativeDueDate(phrase: string, referenceNow: Date = new Date()): string {
  const lower = phrase.toLowerCase();
  const base = new Date(referenceNow.getFullYear(), referenceNow.getMonth(), referenceNow.getDate());

  if (/\b(today|tonight|eod|end of day|this afternoon|this evening)\b/.test(lower)) {
    return toIsoDate(base);
  }

  if (/\btomorrow\b/.test(lower)) {
    base.setDate(base.getDate() + 1);
    return toIsoDate(base);
  }

  if (/\b(end of week|eow|this week)\b/.test(lower)) {
    const day = base.getDay();
    const diff = day <= 5 ? 5 - day : 7 - day + 5;
    base.setDate(base.getDate() + diff);
    return toIsoDate(base);
  }

  if (/\bnext week\b/.test(lower)) {
    base.setDate(base.getDate() + 7);
    return toIsoDate(base);
  }

  const isoMatch = lower.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    return isoMatch[1];
  }

  const isNext = /\bnext\s+/.test(lower);
  for (let i = 0; i < WEEKDAYS.length; i += 1) {
    const name = WEEKDAYS[i];
    const re = new RegExp(`\\b${name}(?:s)?\\b`);
    if (re.test(lower)) {
      const currentDay = base.getDay();
      let delta = (i - currentDay + 7) % 7;
      if (delta === 0) delta = 7;
      if (isNext && delta <= 7) delta += 7;
      base.setDate(base.getDate() + delta);
      return toIsoDate(base);
    }
  }

  // Fallback: 2 days from reference date
  base.setDate(base.getDate() + 2);
  return toIsoDate(base);
}

export function isDateOverdue(dueDate: string | undefined, nowIso: string): boolean {
  if (!dueDate) return false;
  const today = nowIso.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(dueDate) && dueDate < today;
}

/* -------------------------------------------------------------------------- */
/*                       1. Promise Tracker Logic                             */
/* -------------------------------------------------------------------------- */

const COMMITMENT_PATTERNS = [
  /\b(i['’]ll|i will|we['’]ll|we will|i can|let me|going to|gonna)\s+(send|share|deliver|submit|finish|complete|review|update|prepare|pay|upload|fix|deploy|call|confirm|draft|email|forward|ship|provide|handle|post|file|close|get)\b[^.!?\n]*/i,
  /\b(promise to|commit to|will have .+ ready)\b[^.!?\n]*/i,
];

const DUE_HINT_PATTERN =
  /\b(today|tonight|eod|end of day|this afternoon|this evening|tomorrow|eow|end of week|this week|next week|next\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|by\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{4}-\d{2}-\d{2})|on\s+(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|\d{4}-\d{2}-\d{2})\b/i;

export function detectPromiseCandidate(
  text: string,
  referenceNow: Date = new Date(),
): PromiseCandidate | null {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 8 || cleaned.endsWith('?')) return null;

  for (const pattern of COMMITMENT_PATTERNS) {
    const match = cleaned.match(pattern);
    if (!match) continue;
    const matchedPhrase = match[0].trim();
    const dueMatch = cleaned.match(DUE_HINT_PATTERN);
    const hasExplicitDue = Boolean(dueMatch);
    const dueDate = dueMatch
      ? resolveRelativeDueDate(dueMatch[0], referenceNow)
      : resolveRelativeDueDate('', referenceNow);

    // Build concise title stripping leading pronoun/modal and trailing deadline preposition
    let title = matchedPhrase
      .replace(/^(i['’]ll|i will|we['’]ll|we will|i can|let me|going to|gonna|promise to|commit to)\s+/i, '')
      .replace(/\s+(by|on|before|this|next)?\s*(today|tonight|eod|end of day|tomorrow|eow|end of week|this week|next week|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{4}-\d{2}-\d{2}).*$/i, '')
      .trim();

    if (title.length < 3) title = matchedPhrase;
    if (title.length > 140) title = `${title.slice(0, 137)}...`;
    title = title.charAt(0).toUpperCase() + title.slice(1);

    return {
      title,
      dueDate,
      matchedPhrase,
      source: 'rule',
      confidence: hasExplicitDue ? 'high' : 'medium',
    };
  }

  return null;
}

export function confirmPromiseSide(
  promise: BusinessPromise,
  actorUid: string,
  nowIso: string,
): { ok: boolean; promise?: BusinessPromise; error?: string } {
  if (promise.status === 'fulfilled' || promise.status === 'cancelled') {
    return { ok: false, error: 'This promise is already closed.' };
  }
  const isPromiser = actorUid === promise.promiserUid;
  const isRequester = actorUid === promise.requesterUid;
  if (!isPromiser && !isRequester) {
    return { ok: false, error: 'Only the promiser or requester can confirm this promise.' };
  }

  const nextPromiserConfirmed = isPromiser ? nowIso : promise.promiserConfirmedAt;
  const nextRequesterConfirmed = isRequester ? nowIso : promise.requesterConfirmedAt;
  const bothConfirmed = Boolean(nextPromiserConfirmed && nextRequesterConfirmed);

  // If the same person is both promiser and requester, one confirmation suffices
  const selfConfirmed = promise.promiserUid === promise.requesterUid && (isPromiser || isRequester);

  const nextStatus: PromiseStatus =
    promise.status === 'pending_confirmation' && (bothConfirmed || selfConfirmed)
      ? 'active'
      : promise.status;

  return {
    ok: true,
    promise: {
      ...promise,
      promiserConfirmedAt: nextPromiserConfirmed,
      requesterConfirmedAt: nextRequesterConfirmed,
      status: nextStatus,
      updatedAt: nowIso,
    },
  };
}

export function reschedulePromise(
  promise: BusinessPromise,
  actorUid: string,
  actorName: string,
  newDueDate: string,
  reason: string,
  revisionId: string,
  nowIso: string,
): { ok: boolean; promise?: BusinessPromise; revision?: PromiseRevision; error?: string } {
  if (promise.status === 'fulfilled' || promise.status === 'cancelled') {
    return { ok: false, error: 'Cannot change the date of a closed promise.' };
  }
  if (actorUid !== promise.promiserUid && actorUid !== promise.requesterUid) {
    return { ok: false, error: 'Only the promiser or requester can change this date.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(newDueDate)) {
    return { ok: false, error: 'Pick a valid target date (YYYY-MM-DD).' };
  }
  if (newDueDate === promise.dueDate) {
    return { ok: false, error: 'New due date must be different from the current due date.' };
  }
  const cleanReason = reason.trim();
  if (cleanReason.length < 10) {
    return { ok: false, error: 'Please explain why the date is changing (at least 10 characters).' };
  }

  const movedLater = newDueDate > promise.dueDate;
  const revision: PromiseRevision = {
    id: revisionId,
    changedByUid: actorUid,
    changedByName: actorName,
    previousDueDate: promise.dueDate,
    newDueDate,
    reason: cleanReason.slice(0, 500),
    createdAt: nowIso,
  };

  // Moving a deadline later resets the counterparty's confirmation so both stay aligned
  const isPromiser = actorUid === promise.promiserUid;
  const nextPromiserConfirmed =
    movedLater && !isPromiser && promise.promiserUid !== promise.requesterUid
      ? undefined
      : promise.promiserConfirmedAt || (isPromiser ? nowIso : undefined);
  const nextRequesterConfirmed =
    movedLater && isPromiser && promise.promiserUid !== promise.requesterUid
      ? undefined
      : promise.requesterConfirmedAt || (!isPromiser ? nowIso : undefined);

  const nextStatus: PromiseStatus =
    movedLater && promise.promiserUid !== promise.requesterUid && promise.status === 'active'
      ? 'pending_confirmation'
      : promise.status;

  return {
    ok: true,
    revision,
    promise: {
      ...promise,
      dueDate: newDueDate,
      status: nextStatus,
      promiserConfirmedAt: nextPromiserConfirmed,
      requesterConfirmedAt: nextRequesterConfirmed,
      revisionCount: (promise.revisionCount || 0) + 1,
      revisions: [...(promise.revisions || []), revision],
      updatedAt: nowIso,
    },
  };
}

/* -------------------------------------------------------------------------- */
/*                     2. Proof to Close (Opt-In Gate)                        */
/* -------------------------------------------------------------------------- */

export function canTransitionTaskStatusWithProof(
  task: Pick<WorkspaceTask, 'proofRequired' | 'proofStatus' | 'acceptedProofId'>,
  nextStatus: WorkspaceTask['status'],
): { allowed: boolean; reason?: string } {
  // Backwards compatibility: legacy tasks without proofRequired keep closing normally
  if (!task.proofRequired) {
    return { allowed: true };
  }
  if (nextStatus === 'done') {
    if (task.proofStatus !== 'accepted' || !task.acceptedProofId) {
      return {
        allowed: false,
        reason:
          'This task requires proof to close. Attach proof and have the requester accept it before marking Done.',
      };
    }
  }
  return { allowed: true };
}

export function validateProofSubmissionInput(input: {
  kind: ProofKind;
  label: string;
  urlOrRef: string;
  note?: string;
}): { ok: boolean; error?: string } {
  if (!input.label.trim() || input.label.trim().length < 2) {
    return { ok: false, error: 'Give this proof a short label (e.g., Signed receipt or Screenshot).' };
  }
  const ref = input.urlOrRef.trim();
  if (!ref) {
    return { ok: false, error: 'Provide a file, photo, receipt reference, or link.' };
  }
  if (input.kind === 'link') {
    try {
      const parsed = new URL(ref);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { ok: false, error: 'Proof link must start with https:// or http://.' };
      }
    } catch {
      return { ok: false, error: 'Enter a valid proof URL starting with https:// or http://.' };
    }
  }
  if (input.note && input.note.length > 500) {
    return { ok: false, error: 'Proof note must be 500 characters or fewer.' };
  }
  return { ok: true };
}

export function reviewProofSubmission(
  submission: ProofSubmission,
  task: WorkspaceTask,
  reviewerUid: string,
  reviewerName: string,
  isAdmin: boolean,
  decision: 'accepted' | 'rejected',
  reason: string,
  nowIso: string,
): { ok: boolean; submission?: ProofSubmission; task?: WorkspaceTask; error?: string } {
  if (submission.reviewStatus !== 'pending') {
    return { ok: false, error: 'This proof submission has already been reviewed.' };
  }

  const requesterUid = task.requesterUid || task.createdByUid;
  const isSelfOwned = task.assigneeUid === requesterUid;
  const canReview = reviewerUid === requesterUid || isAdmin;
  if (!canReview) {
    return { ok: false, error: 'Only the requester or a workspace admin can review proof.' };
  }
  if (!isSelfOwned && reviewerUid === submission.submittedByUid && !isAdmin) {
    return { ok: false, error: 'You cannot accept your own proof — ask the requester to review it.' };
  }

  const cleanReason = reason.trim();
  if (decision === 'rejected' && cleanReason.length < 5) {
    return { ok: false, error: 'Provide a short reason when requesting changes (at least 5 characters).' };
  }

  const nextSubmission: ProofSubmission = {
    ...submission,
    reviewStatus: decision,
    reviewedByUid: reviewerUid,
    reviewedByName: reviewerName,
    reviewReason: cleanReason || undefined,
    reviewedAt: nowIso,
  };

  const nextTask: WorkspaceTask =
    decision === 'accepted'
      ? {
          ...task,
          proofStatus: 'accepted',
          acceptedProofId: submission.id,
          status: 'done',
          updatedAt: nowIso,
        }
      : {
          ...task,
          proofStatus: 'rejected',
          status: task.status === 'done' ? 'in_progress' : task.status,
          updatedAt: nowIso,
        };

  return { ok: true, submission: nextSubmission, task: nextTask };
}

/* -------------------------------------------------------------------------- */
/*                 3. Decision Receipts & Conflict Warnings                   */
/* -------------------------------------------------------------------------- */

export function extractDecisionKeywords(text: string): string[] {
  const tokens = text
    .toLowerCase()
    .replace(/[^a-z0-9%₦$]+/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t));
  return Array.from(new Set(tokens)).slice(0, 15);
}

const CONFLICT_INTENT_WORDS =
  /\b(override|waive|exception|instead|ignore|bypass|skip|cancel|drop|delay|postpone|exceed|above|more than|increase|raise|lower|cut|remove|change|switch|stop|no longer|never mind|let['’]s do|go ahead with|discount|free)\b/i;

function extractNumericTokens(text: string): string[] {
  const matches = text.match(/(?:₦|\$)?\d+(?:,\d{3})*(?:\.\d+)?%?/g) || [];
  return Array.from(new Set(matches.map((m) => m.replace(/,/g, ''))));
}

export function detectDecisionConflictsLocal(
  draftText: string,
  decisions: DecisionReceipt[],
  channelId?: string,
): DecisionConflictMatch[] {
  const trimmed = draftText.trim();
  if (trimmed.length < 8) return [];

  const draftLower = trimmed.toLowerCase();
  const draftKeywords = new Set(extractDecisionKeywords(trimmed));
  const draftNumbers = extractNumericTokens(trimmed);
  const hasConflictCue = CONFLICT_INTENT_WORDS.test(draftLower);
  const hasNegation = /\b(no|not|never|don['’]t|won['’]t|cannot|can['’]t|without)\b/.test(draftLower);

  const matches: DecisionConflictMatch[] = [];

  for (const dec of decisions) {
    // Only warn against active finalized decisions (never drafts or superseded receipts)
    if (dec.status !== 'finalized') continue;
    // Prefer same channel or workspace-wide relevance
    const decKeywords = dec.keywords.length > 0
      ? dec.keywords
      : extractDecisionKeywords(`${dec.title} ${dec.whatWasDecided}`);
    const overlap = decKeywords.filter((kw) => draftKeywords.has(kw));
    const minOverlap = channelId && dec.channelId === channelId ? 2 : 3;

    if (overlap.length < minOverlap && !(overlap.length >= 1 && draftNumbers.length > 0)) {
      continue;
    }

    const decNumbers = extractNumericTokens(`${dec.title} ${dec.whatWasDecided}`);
    const numericConflict =
      draftNumbers.length > 0 &&
      decNumbers.length > 0 &&
      draftNumbers.some((n) => !decNumbers.includes(n)) &&
      overlap.length >= 1;

    const decHasNegation = /\b(no|not|never|cap|max|maximum|only|forbid|ban|block|freeze|limit|stop)\b/i.test(
      `${dec.title} ${dec.whatWasDecided}`,
    );

    const polarityConflict =
      overlap.length >= minOverlap && (hasConflictCue || (decHasNegation !== hasNegation));

    if (numericConflict || polarityConflict) {
      matches.push({
        decisionId: dec.id,
        decisionTitle: dec.title,
        whatWasDecided: dec.whatWasDecided,
        reason: numericConflict
          ? `Mentions different figures (${draftNumbers.join(', ')}) related to "${overlap.slice(0, 3).join(', ')}".`
          : `Touches "${overlap.slice(0, 3).join(', ')}" and may conflict with the signed decision.`,
        source: 'rule',
      });
    }
  }

  return matches.slice(0, 3);
}

export function canFinalizeDecision(
  decision: DecisionReceipt,
): { allowed: boolean; reason?: string } {
  if (decision.status === 'finalized' || decision.status === 'superseded') {
    return { allowed: false, reason: 'This decision receipt is already locked.' };
  }
  if (!decision.title.trim() || !decision.whatWasDecided.trim()) {
    return { allowed: false, reason: 'Decision title and outcome are required.' };
  }
  if (decision.signoffs.length === 0) {
    return {
      allowed: false,
      reason: 'At least one participant must explicitly sign off before finalizing.',
    };
  }
  return { allowed: true };
}

export function supersedeDecision(
  oldDecision: DecisionReceipt,
  newDecisionId: string,
): DecisionReceipt {
  return {
    ...oldDecision,
    status: 'superseded',
    supersededById: newDecisionId,
  };
}

/* -------------------------------------------------------------------------- */
/*                       4. Needs Me Inbox Classifier                         */
/* -------------------------------------------------------------------------- */

export function classifyNeedsMeItems(input: {
  currentUid: string;
  promises: BusinessPromise[];
  tasks: WorkspaceTask[];
  decisions: DecisionReceipt[];
  approvals: ApprovalRequest[];
  nowIso?: string;
}): NeedsMeSummary {
  const nowIso = input.nowIso || new Date().toISOString();
  const uid = input.currentUid;
  const decide: NeedsMeItem[] = [];
  const doItems: NeedsMeItem[] = [];
  const know: NeedsMeItem[] = [];
  const seen = new Set<string>();

  const pushUnique = (target: NeedsMeItem[], item: NeedsMeItem) => {
    if (seen.has(item.key)) return;
    seen.add(item.key);
    target.push(item);
  };

  // 1. Promises
  for (const p of input.promises) {
    const overdue = p.status !== 'fulfilled' && p.status !== 'cancelled' && isDateOverdue(p.dueDate, nowIso);
    const needsMyConfirm =
      p.status === 'pending_confirmation' &&
      ((p.promiserUid === uid && !p.promiserConfirmedAt) ||
        (p.requesterUid === uid && !p.requesterConfirmedAt));

    if (needsMyConfirm) {
      pushUnique(decide, {
        key: `decide:promise:${p.id}`,
        bucket: 'decide',
        entityType: 'promise',
        entityId: p.id,
        channelId: p.channelId,
        sourceMessageId: p.sourceMessageId,
        title: `Confirm promise: ${p.title}`,
        subtitle: `${p.promiserName} → ${p.requesterName} · Due ${p.dueDate}${p.revisionCount > 0 ? ` · ${p.revisionCount} rev` : ''}`,
        dueDate: p.dueDate,
        overdue,
        timestamp: p.updatedAt,
        actionLabel: 'Confirm',
      });
    } else if (
      (p.status === 'active' || p.status === 'proof_submitted') &&
      p.promiserUid === uid
    ) {
      pushUnique(doItems, {
        key: `do:promise:${p.id}`,
        bucket: 'do',
        entityType: 'promise',
        entityId: p.id,
        channelId: p.channelId,
        sourceMessageId: p.sourceMessageId,
        title: p.title,
        subtitle: `Promised to ${p.requesterName} · Due ${p.dueDate}${overdue ? ' · Overdue' : ''}`,
        dueDate: p.dueDate,
        overdue,
        timestamp: p.updatedAt,
        actionLabel: 'Open',
      });
    } else if (p.status === 'fulfilled' || p.revisionCount > 0) {
      pushUnique(know, {
        key: `know:promise:${p.id}`,
        bucket: 'know',
        entityType: 'promise',
        entityId: p.id,
        channelId: p.channelId,
        sourceMessageId: p.sourceMessageId,
        title: p.status === 'fulfilled' ? `Promise fulfilled: ${p.title}` : `Promise updated: ${p.title}`,
        subtitle: `${p.promiserName} → ${p.requesterName} · Due ${p.dueDate}`,
        dueDate: p.dueDate,
        overdue: false,
        timestamp: p.updatedAt,
        actionLabel: 'View',
      });
    }
  }

  // 2. Tasks & Opt-In Proof Reviews
  for (const t of input.tasks) {
    const overdue = t.status !== 'done' && isDateOverdue(t.dueDate, nowIso);
    const requesterUid = t.requesterUid || t.createdByUid;

    if (t.proofRequired && t.proofStatus === 'submitted' && requesterUid === uid && t.status !== 'done') {
      pushUnique(decide, {
        key: `decide:proof:${t.id}`,
        bucket: 'decide',
        entityType: 'proof',
        entityId: t.id,
        channelId: t.channelId,
        sourceMessageId: t.sourceMessageId,
        title: `Review proof: ${t.title}`,
        subtitle: `Submitted by ${t.assigneeName} · Due ${t.dueDate}`,
        dueDate: t.dueDate,
        overdue,
        timestamp: t.updatedAt,
        actionLabel: 'Review',
      });
    } else if (t.status !== 'done' && t.assigneeUid === uid) {
      pushUnique(doItems, {
        key: `do:task:${t.id}`,
        bucket: 'do',
        entityType: 'task',
        entityId: t.id,
        channelId: t.channelId,
        sourceMessageId: t.sourceMessageId,
        title: t.title,
        subtitle: `${t.proofRequired ? 'Proof required · ' : ''}Due ${t.dueDate}${overdue ? ' · Overdue' : ''}`,
        dueDate: t.dueDate,
        overdue,
        timestamp: t.updatedAt,
        actionLabel: t.proofRequired ? 'Submit proof' : 'Open',
      });
    } else if (t.status === 'done' && t.proofRequired) {
      pushUnique(know, {
        key: `know:proof:${t.id}`,
        bucket: 'know',
        entityType: 'proof',
        entityId: t.id,
        channelId: t.channelId,
        sourceMessageId: t.sourceMessageId,
        title: `Proof accepted: ${t.title}`,
        subtitle: `Completed by ${t.assigneeName}`,
        overdue: false,
        timestamp: t.updatedAt,
        actionLabel: 'View',
      });
    }
  }

  // 3. Decision Receipts
  for (const d of input.decisions) {
    const hasSigned = d.signoffs.some((s) => s.uid === uid);
    if (d.status === 'awaiting_signoff' && d.requiredSigners.includes(uid) && !hasSigned) {
      pushUnique(decide, {
        key: `decide:decision:${d.id}`,
        bucket: 'decide',
        entityType: 'decision',
        entityId: d.id,
        channelId: d.channelId,
        sourceMessageId: d.linkedMessageIds[0],
        title: `Sign decision: ${d.title}`,
        subtitle: `Drafted by ${d.createdByName} · ${d.signoffs.length}/${d.requiredSigners.length} signed`,
        overdue: false,
        timestamp: d.createdAt,
        actionLabel: 'Sign off',
      });
    } else if (d.status === 'finalized' || d.status === 'superseded') {
      const agreedCount = d.signoffs.filter((s) => s.vote === 'agreed').length;
      const objectedCount = d.signoffs.filter((s) => s.vote === 'objected').length;
      pushUnique(know, {
        key: `know:decision:${d.id}`,
        bucket: 'know',
        entityType: 'decision',
        entityId: d.id,
        channelId: d.channelId,
        sourceMessageId: d.linkedMessageIds[0],
        title: d.status === 'superseded' ? `Superseded: ${d.title}` : `Decision signed: ${d.title}`,
        subtitle: `${agreedCount} agreed · ${objectedCount} objected`,
        overdue: false,
        timestamp: d.finalizedAt || d.createdAt,
        actionLabel: 'Receipt',
      });
    }
  }

  // 4. Existing Approvals (read-only surface in Needs Me without modifying approvals workflow)
  for (const a of input.approvals) {
    if (a.status === 'pending' && a.approverUid === uid) {
      pushUnique(decide, {
        key: `decide:approval:${a.id}`,
        bucket: 'decide',
        entityType: 'approval',
        entityId: a.id,
        channelId: a.channelId,
        sourceMessageId: a.sourceMessageId,
        title: `Approve: ${a.subject}`,
        subtitle: `Requested by ${a.requesterName}`,
        overdue: false,
        timestamp: a.updatedAt,
        actionLabel: 'Decide',
      });
    } else if (a.status !== 'pending' && (a.requesterUid === uid || a.approverUid === uid)) {
      pushUnique(know, {
        key: `know:approval:${a.id}`,
        bucket: 'know',
        entityType: 'approval',
        entityId: a.id,
        channelId: a.channelId,
        sourceMessageId: a.sourceMessageId,
        title: `Approval ${a.status}: ${a.subject}`,
        subtitle: `By ${a.approverName}`,
        overdue: false,
        timestamp: a.updatedAt,
        actionLabel: 'View',
      });
    }
  }

  const sortUrgentFirst = (a: NeedsMeItem, b: NeedsMeItem) => {
    if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
    return b.timestamp.localeCompare(a.timestamp);
  };

  decide.sort(sortUrgentFirst);
  doItems.sort(sortUrgentFirst);
  know.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  return { decide, doItems, know };
}
