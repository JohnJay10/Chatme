export type PlanTier = 'free' | 'pro' | 'business';
export type BillingCycle = 'monthly' | 'annual';

export interface SaasPlanConfig {
  tier: PlanTier;
  name: string;
  tagline: string;
  monthlyPriceUsd: number;
  annualPriceUsdPerMonth: number;
  maxCallMinutes: number | null; // null = unlimited (soft safety cap 24h)
  maxParticipantsPerMeeting: number;
  maxWorkspaceMembers: number | null; // null = unlimited
  storageGb: number;
  highlight?: boolean;
  features: string[];
}

export interface WorkspaceSubscription {
  tier: PlanTier;
  billingCycle: BillingCycle;
  status: 'active' | 'canceled';
  updatedAt: string;
  provider?: 'stripe' | 'paystack' | 'demo';
  checkoutRef?: string;
  currentPeriodEnd?: string;
}

export const SAAS_PLANS: SaasPlanConfig[] = [
  {
    tier: 'free',
    name: 'Starter',
    tagline: 'For small teams getting started',
    monthlyPriceUsd: 0,
    annualPriceUsdPerMonth: 0,
    maxCallMinutes: 45,
    maxParticipantsPerMeeting: 10,
    maxWorkspaceMembers: 5,
    storageGb: 1,
    features: [
      'Up to 45 minutes per meeting',
      'Up to 10 participants per call',
      'HD video, audio & screen sharing',
      'Live chat, reactions & whiteboard',
      'Up to 5 workspace members',
    ],
  },
  {
    tier: 'pro',
    name: 'Pro',
    tagline: 'For growing teams running daily meetings',
    monthlyPriceUsd: 15,
    annualPriceUsdPerMonth: 12,
    maxCallMinutes: null,
    maxParticipantsPerMeeting: 100,
    maxWorkspaceMembers: 50,
    storageGb: 100,
    highlight: true,
    features: [
      'Unlimited meeting duration',
      'Up to 100 participants per call',
      'Recording (.webm) & downloadable transcripts',
      'Waiting room, co-hosts & live polls',
      'Up to 50 workspace members',
    ],
  },
  {
    tier: 'business',
    name: 'Business',
    tagline: 'For organizations needing governance & scale',
    monthlyPriceUsd: 39,
    annualPriceUsdPerMonth: 31,
    maxCallMinutes: null,
    maxParticipantsPerMeeting: 250,
    maxWorkspaceMembers: null,
    storageGb: 1000,
    features: [
      'Unlimited meeting duration & members',
      'Up to 250 participants per call',
      'Legal hold, retention policies & audit logs',
      'Scoped API keys & outbound webhooks',
      'Priority support & custom billing',
    ],
  },
];

export const DEFAULT_SUBSCRIPTION: WorkspaceSubscription = {
  tier: 'free',
  billingCycle: 'monthly',
  status: 'active',
  updatedAt: '',
};

export function getPlanConfig(tier: PlanTier | undefined): SaasPlanConfig {
  const safe = tier || 'free';
  return SAAS_PLANS.find((p) => p.tier === safe) || SAAS_PLANS[0];
}

export function getPlanDisplayPrice(plan: SaasPlanConfig, cycle: BillingCycle): number {
  return cycle === 'annual' ? plan.annualPriceUsdPerMonth : plan.monthlyPriceUsd;
}

export function getAnnualTotalUsd(plan: SaasPlanConfig): number {
  return plan.annualPriceUsdPerMonth * 12;
}

export interface CallTimeLimitStatus {
  hasLimit: boolean;
  limitMinutes: number | null;
  limitSec: number | null;
  elapsedSec: number;
  remainingSec: number | null;
  warningLevel: 'none' | 'soon' | 'final' | 'expired';
  expired: boolean;
  formattedRemaining: string;
}

function padTwo(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export function formatRemainingClock(totalSec: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSec) ? totalSec : 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return hrs > 0 ? `${hrs}:${padTwo(mins)}:${padTwo(secs)}` : `${padTwo(mins)}:${padTwo(secs)}`;
}

export function getCallTimeLimitStatus(
  startedAtIso: string | undefined,
  tier: PlanTier | undefined,
  nowMs = Date.now(),
): CallTimeLimitStatus {
  const plan = getPlanConfig(tier);
  const startMs = startedAtIso ? Date.parse(startedAtIso) : NaN;
  const elapsedSec = Number.isNaN(startMs)
    ? 0
    : Math.max(0, Math.floor((nowMs - startMs) / 1000));

  if (plan.maxCallMinutes === null) {
    return {
      hasLimit: false,
      limitMinutes: null,
      limitSec: null,
      elapsedSec,
      remainingSec: null,
      warningLevel: 'none',
      expired: false,
      formattedRemaining: 'Unlimited',
    };
  }

  const limitSec = plan.maxCallMinutes * 60;
  const remainingSec = Math.max(0, limitSec - elapsedSec);
  const expired = remainingSec <= 0;
  let warningLevel: CallTimeLimitStatus['warningLevel'] = 'none';
  if (expired) {
    warningLevel = 'expired';
  } else if (remainingSec <= 5 * 60) {
    warningLevel = 'final';
  } else if (remainingSec <= 10 * 60) {
    warningLevel = 'soon';
  }

  return {
    hasLimit: true,
    limitMinutes: plan.maxCallMinutes,
    limitSec,
    elapsedSec,
    remainingSec,
    warningLevel,
    expired,
    formattedRemaining: formatRemainingClock(remainingSec),
  };
}

export function isValidPlanTier(val: unknown): val is PlanTier {
  return val === 'free' || val === 'pro' || val === 'business';
}

export function isValidBillingCycle(val: unknown): val is BillingCycle {
  return val === 'monthly' || val === 'annual';
}

export function parseStoredSubscription(raw: string | null | undefined): WorkspaceSubscription {
  if (!raw) return DEFAULT_SUBSCRIPTION;
  try {
    const parsed = JSON.parse(raw) as Partial<WorkspaceSubscription>;
    if (!parsed || !isValidPlanTier(parsed.tier)) return DEFAULT_SUBSCRIPTION;
    return {
      tier: parsed.tier,
      billingCycle: isValidBillingCycle(parsed.billingCycle) ? parsed.billingCycle : 'monthly',
      status: parsed.status === 'canceled' ? 'canceled' : 'active',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      ...(parsed.provider === 'stripe' || parsed.provider === 'paystack' || parsed.provider === 'demo'
        ? { provider: parsed.provider }
        : {}),
      ...(typeof parsed.checkoutRef === 'string' ? { checkoutRef: parsed.checkoutRef } : {}),
      ...(typeof parsed.currentPeriodEnd === 'string'
        ? { currentPeriodEnd: parsed.currentPeriodEnd }
        : {}),
    };
  } catch {
    return DEFAULT_SUBSCRIPTION;
  }
}
