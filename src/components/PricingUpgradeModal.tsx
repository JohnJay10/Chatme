import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Clock,
  CreditCard,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  getAnnualTotalUsd,
  getPlanDisplayPrice,
  SAAS_PLANS,
  type BillingCycle,
  type PlanTier,
  type WorkspaceSubscription,
} from '../lib/saasPlans';

interface PricingUpgradeModalProps {
  isOpen: boolean;
  workspaceName: string;
  subscription: WorkspaceSubscription;
  contextMessage?: string | null;
  isDemoMode: boolean;
  onClose: () => void;
  onStartCheckout: (
    tier: 'pro' | 'business',
    cycle: BillingCycle,
  ) => Promise<{ ok: boolean; mode?: 'checkout' | 'unconfigured' | 'demo'; message: string; checkoutUrl?: string }>;
  onActivateDemoPlan?: (tier: PlanTier, cycle: BillingCycle) => void;
}

export function PricingUpgradeModal({
  isOpen,
  workspaceName,
  subscription,
  contextMessage,
  isDemoMode,
  onClose,
  onStartCheckout,
  onActivateDemoPlan,
}: PricingUpgradeModalProps) {
  const [cycle, setCycle] = useState<BillingCycle>(subscription.billingCycle || 'annual');
  const [busyTier, setBusyTier] = useState<'pro' | 'business' | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'info' | 'error' | 'success';
    text: string;
    checkoutUrl?: string;
  } | null>(null);

  if (!isOpen) return null;

  const handleUpgrade = async (tier: 'pro' | 'business') => {
    setBusyTier(tier);
    setFeedback(null);
    try {
      const res = await onStartCheckout(tier, cycle);
      if (res.mode === 'checkout' && res.checkoutUrl) {
        setFeedback({
          tone: 'success',
          text: 'Checkout session ready. Continue securely to complete your subscription.',
          checkoutUrl: res.checkoutUrl,
        });
      } else if (res.mode === 'unconfigured') {
        setFeedback({
          tone: 'info',
          text: res.message,
        });
      } else if (res.ok) {
        setFeedback({
          tone: 'success',
          text: res.message,
        });
      } else {
        setFeedback({
          tone: 'error',
          text: res.message || 'Could not start checkout right now.',
        });
      }
    } catch {
      setFeedback({
        tone: 'error',
        text: 'Unable to reach billing service. Please try again.',
      });
    } finally {
      setBusyTier(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Plans and Billing"
      className="fixed inset-0 z-[85] bg-slate-950/70 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 flex items-start justify-between gap-4 bg-[#F5F8FC]">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0E4DA4]">
              <CreditCard className="w-4 h-4" />
              <span>Plans &amp; Billing · {workspaceName}</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Upgrade for unlimited meetings
            </h2>
            <p className="text-xs sm:text-sm text-slate-600">
              Starter includes 45-minute meetings. Upgrade anytime for unlimited calls, recordings, transcripts, and larger teams.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close billing modal"
            className="h-9 w-9 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-200/70 inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[calc(100dvh-160px)] overflow-y-auto">
          {contextMessage && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-medium text-amber-900 flex items-center gap-2.5">
              <Clock className="w-4 h-4 text-amber-600 shrink-0" />
              <span>{contextMessage}</span>
            </div>
          )}

          {/* Billing cycle toggle */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setCycle('monthly')}
                className={`h-8 px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  cycle === 'monthly'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setCycle('annual')}
                className={`h-8 px-3.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  cycle === 'annual'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Annual · Save 20%
              </button>
            </div>
            <p className="text-xs text-slate-500 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Cancel anytime · Secure checkout via Stripe or Paystack
            </p>
          </div>

          {/* Plan cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {SAAS_PLANS.map((plan) => {
              const price = getPlanDisplayPrice(plan, cycle);
              const isCurrent = subscription.tier === plan.tier;
              const isPaid = plan.tier === 'pro' || plan.tier === 'business';
              return (
                <div
                  key={plan.tier}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-5 ${
                    plan.highlight
                      ? 'border-[#0E4DA4] ring-1 ring-[#0E4DA4]/20 bg-[#F5F8FC]/60'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-display text-base font-bold text-slate-900">
                          {plan.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">{plan.tagline}</p>
                      </div>
                      {isCurrent && (
                        <span className="text-[11px] font-semibold text-emerald-700 whitespace-nowrap">
                          Current
                        </span>
                      )}
                      {!isCurrent && plan.highlight && (
                        <span className="text-[11px] font-semibold text-[#0E4DA4] inline-flex items-center gap-1 whitespace-nowrap">
                          <Sparkles className="w-3.5 h-3.5" />
                          Popular
                        </span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-baseline gap-1">
                        <span className="font-display text-3xl font-bold text-slate-900 tabular-nums">
                          ${price}
                        </span>
                        <span className="text-xs text-slate-500">
                          {price === 0 ? 'forever' : '/ workspace / mo'}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        {price === 0
                          ? '45-minute call limit per meeting'
                          : cycle === 'annual'
                          ? `Billed $${getAnnualTotalUsd(plan)} yearly`
                          : 'Billed monthly'}
                      </p>
                    </div>

                    <ul className="space-y-2">
                      {plan.features.map((feat) => (
                        <li key={feat} className="text-xs text-slate-700 flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-2">
                    {isCurrent ? (
                      <button
                        type="button"
                        disabled
                        className="w-full h-10 rounded-xl bg-slate-100 text-slate-500 text-xs font-semibold cursor-default"
                      >
                        Current Plan
                      </button>
                    ) : isPaid ? (
                      <>
                        <button
                          type="button"
                          disabled={busyTier !== null}
                          onClick={() => void handleUpgrade(plan.tier as 'pro' | 'business')}
                          className={`w-full h-10 rounded-xl text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60 ${
                            plan.highlight
                              ? 'bg-[#0E4DA4] hover:bg-[#093575] text-white'
                              : 'bg-slate-900 hover:bg-slate-800 text-white'
                          }`}
                        >
                          {busyTier === plan.tier
                            ? 'Starting checkout...'
                            : `Upgrade to ${plan.name}`}
                        </button>
                        {isDemoMode && onActivateDemoPlan && (
                          <button
                            type="button"
                            onClick={() => {
                              onActivateDemoPlan(plan.tier, cycle);
                              setFeedback({
                                tone: 'success',
                                text: `Demo preview switched to ${plan.name} (${cycle}). Unlimited meetings are now active in this workspace.`,
                              });
                            }}
                            className="w-full h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer"
                          >
                            Preview {plan.name} (Demo only)
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (isDemoMode && onActivateDemoPlan) {
                            onActivateDemoPlan('free', cycle);
                            setFeedback({
                              tone: 'info',
                              text: 'Switched back to Starter (45-minute call limit).',
                            });
                          }
                        }}
                        disabled={!isDemoMode}
                        className="w-full h-10 rounded-xl border border-slate-200 bg-white text-slate-600 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
                      >
                        {isDemoMode ? 'Switch to Starter' : 'Starter Tier'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {feedback && (
            <div
              role="status"
              className={`rounded-xl border px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 ${
                feedback.tone === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : feedback.tone === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{feedback.text}</span>
              </div>
              {feedback.checkoutUrl && (
                <a
                  href={feedback.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center whitespace-nowrap shrink-0"
                >
                  Open Checkout
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
