import type { Request, Response } from 'express';
import { extractBearerToken, verifyFirebaseIdToken } from './_firebaseAuth.ts';

const PLAN_PRICES_CENTS: Record<'pro' | 'business', { monthly: number; annual: number; name: string }> = {
  pro: { monthly: 1500, annual: 14400, name: 'ChatMe Pro' },
  business: { monthly: 3900, annual: 37200, name: 'ChatMe Business' },
};

function sanitizeOrigin(raw: string | undefined): string {
  if (!raw) return 'http://localhost:3000';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fall back to default origin
  }
  return 'http://localhost:3000';
}

export default async function billingCheckoutHandler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const body = (req.body || {}) as {
    tier?: unknown;
    billingCycle?: unknown;
    workspaceId?: unknown;
    returnUrl?: unknown;
    email?: unknown;
  };

  const tier = body.tier === 'pro' || body.tier === 'business' ? body.tier : null;
  const billingCycle = body.billingCycle === 'annual' ? 'annual' : 'monthly';
  const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId.slice(0, 128) : 'personal';

  if (!tier) {
    return res.status(400).json({ error: 'Select a valid paid plan (pro or business).' });
  }

  const token = extractBearerToken(req.headers.authorization);
  let verifiedEmail = typeof body.email === 'string' ? body.email.trim().slice(0, 254) : '';
  let verifiedUid = '';
  if (token) {
    try {
      const verified = await verifyFirebaseIdToken(token);
      verifiedUid = verified.uid;
      verifiedEmail = verified.email || verifiedEmail;
    } catch {
      return res.status(401).json({ error: 'Invalid authentication session. Please sign in again.' });
    }
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY?.trim();
  const paystackKey = process.env.PAYSTACK_SECRET_KEY?.trim();
  const plan = PLAN_PRICES_CENTS[tier];
  const amountCents = billingCycle === 'annual' ? plan.annual : plan.monthly;
  const origin = sanitizeOrigin(typeof body.returnUrl === 'string' ? body.returnUrl : req.headers.origin);

  // 1) Real Stripe Checkout Session when STRIPE_SECRET_KEY is configured
  if (stripeKey) {
    try {
      const form = new URLSearchParams({
        mode: 'subscription',
        success_url: `${origin}/?billing=success&tier=${encodeURIComponent(tier)}&cycle=${encodeURIComponent(billingCycle)}`,
        cancel_url: `${origin}/?billing=canceled`,
        'line_items[0][quantity]': '1',
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][unit_amount]': String(amountCents),
        'line_items[0][price_data][recurring][interval]': billingCycle === 'annual' ? 'year' : 'month',
        'line_items[0][price_data][product_data][name]': `${plan.name} (${billingCycle})`,
        'metadata[workspaceId]': workspaceId,
        'metadata[uid]': verifiedUid,
        'metadata[tier]': tier,
      });
      if (verifiedEmail) form.set('customer_email', verifiedEmail);

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const data = (await stripeRes.json()) as { url?: string; id?: string; error?: { message?: string } };
      if (!stripeRes.ok || !data.url) {
        return res.status(502).json({
          error: data.error?.message || 'Could not start Stripe checkout session.',
        });
      }
      return res.status(200).json({
        mode: 'checkout',
        provider: 'stripe',
        checkoutUrl: data.url,
        reference: data.id,
      });
    } catch {
      return res.status(502).json({ error: 'Unable to reach Stripe checkout right now.' });
    }
  }

  // 2) Real Paystack Transaction when PAYSTACK_SECRET_KEY is configured
  if (paystackKey) {
    try {
      const amountNgnKobo = Math.round(amountCents * 16); // Approximate USD->NGN display rate for initialization
      const psRes = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${paystackKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: verifiedEmail || 'billing@chatme.app',
          amount: amountNgnKobo,
          callback_url: `${origin}/?billing=success&tier=${encodeURIComponent(tier)}&cycle=${encodeURIComponent(billingCycle)}`,
          metadata: { workspaceId, uid: verifiedUid, tier, billingCycle },
        }),
      });
      const data = (await psRes.json()) as {
        status?: boolean;
        message?: string;
        data?: { authorization_url?: string; reference?: string };
      };
      if (!psRes.ok || !data.status || !data.data?.authorization_url) {
        return res.status(502).json({
          error: data.message || 'Could not start Paystack payment session.',
        });
      }
      return res.status(200).json({
        mode: 'checkout',
        provider: 'paystack',
        checkoutUrl: data.data.authorization_url,
        reference: data.data.reference,
      });
    } catch {
      return res.status(502).json({ error: 'Unable to reach Paystack right now.' });
    }
  }

  // 3) Honest unconfigured status — never fake a real card charge
  return res.status(200).json({
    mode: 'unconfigured',
    message:
      'Live payment checkout is not configured on this server yet. Add STRIPE_SECRET_KEY or PAYSTACK_SECRET_KEY in your server environment to accept real subscription payments.',
  });
}
