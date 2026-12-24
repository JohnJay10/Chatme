import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { extractBearerToken, verifyFirebaseIdToken } from './_firebaseAuth.ts';

const safeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid reference identifier.');

const initSchema = z.object({
  expenseId: safeIdSchema,
  workspaceId: safeIdSchema.optional(),
  txRef: safeIdSchema,
  amountMinor: z.number().int().positive().max(100_000_000_000),
  currency: z.enum(['NGN', 'USD']),
  email: z.string().trim().email().max(254).optional(),
  title: z.string().trim().min(1).max(160),
  returnUrl: z.string().trim().max(512).optional(),
});

const verifySchema = z.object({
  txRef: safeIdSchema,
  transactionId: z
    .string()
    .trim()
    .max(128)
    .regex(/^[a-zA-Z0-9_-]+$/)
    .optional(),
  expectedAmountMinor: z.number().int().positive().max(100_000_000_000),
  expectedCurrency: z.enum(['NGN', 'USD']),
});

interface VerifiedWebhookRecord {
  txRef: string;
  transactionId?: string;
  amountMinor: number;
  currency: 'NGN' | 'USD';
  receivedAt: string;
}

// Bounded in-memory cache of signature-verified Flutterwave webhook settlements
const verifiedWebhookCache = new Map<string, VerifiedWebhookRecord>();
const MAX_CACHE_SIZE = 500;

function recordVerifiedWebhook(entry: VerifiedWebhookRecord) {
  if (verifiedWebhookCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = verifiedWebhookCache.keys().next().value;
    if (oldestKey) verifiedWebhookCache.delete(oldestKey);
  }
  verifiedWebhookCache.set(entry.txRef, entry);
}

function sanitizeOrigin(raw: string | undefined): string {
  if (!raw) return 'http://localhost:3000';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // Fallback to default origin
  }
  return 'http://localhost:3000';
}

function constantTimeEquals(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function resolveOptionalAuth(req: Request, res: Response): Promise<{ ok: boolean; email?: string; uid?: string }> {
  const token = extractBearerToken(req.headers.authorization);
  if (!token) return { ok: true };
  try {
    const verified = await verifyFirebaseIdToken(token);
    return { ok: true, email: verified.email, uid: verified.uid };
  } catch {
    res.status(401).json({ ok: false, error: 'Invalid authentication session. Please sign in again.' });
    return { ok: false };
  }
}

export async function flwInitHandler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const parsed = initSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid expense payment payload.',
    });
  }

  const auth = await resolveOptionalAuth(req, res);
  if (!auth.ok) return;

  const secretKey = process.env.FLUTTERWAVE_SECRET_KEY?.trim();
  const data = parsed.data;

  if (!secretKey) {
    return res.status(200).json({
      ok: true,
      mode: 'unconfigured',
      txRef: data.txRef,
      message:
        'Flutterwave is not configured on this server yet. Add FLUTTERWAVE_SECRET_KEY and FLUTTERWAVE_WEBHOOK_HASH to your server environment to process live NGN/USD payouts. Status remains pending verification.',
    });
  }

  const origin = sanitizeOrigin(data.returnUrl || req.headers.origin);
  const amountMajor = Number((data.amountMinor / 100).toFixed(2));
  const customerEmail = auth.email || data.email || 'finance@chatme.app';

  try {
    const flwRes = await fetch('https://api.flutterwave.com/v3/payments', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tx_ref: data.txRef,
        amount: amountMajor,
        currency: data.currency,
        redirect_url: `${origin}/?expenseRef=${encodeURIComponent(data.txRef)}`,
        customer: { email: customerEmail },
        customizations: {
          title: 'ChatMe Expense Payout',
          description: data.title.slice(0, 120),
        },
        meta: {
          expenseId: data.expenseId,
          workspaceId: data.workspaceId || '',
          actorUid: auth.uid || '',
        },
      }),
    });

    const json = (await flwRes.json()) as {
      status?: string;
      message?: string;
      data?: { link?: string };
    };

    const link = json.data?.link;
    if (!flwRes.ok || json.status !== 'success' || !link) {
      return res.status(502).json({
        ok: false,
        error: json.message || 'Could not initialize Flutterwave checkout.',
      });
    }

    let safeLink: string;
    try {
      const parsedLink = new URL(link);
      if (parsedLink.protocol !== 'https:') {
        throw new Error('Unexpected checkout protocol');
      }
      safeLink = parsedLink.toString();
    } catch {
      return res.status(502).json({
        ok: false,
        error: 'Received an invalid checkout link from Flutterwave.',
      });
    }

    return res.status(200).json({
      ok: true,
      mode: 'checkout',
      txRef: data.txRef,
      checkoutUrl: safeLink,
    });
  } catch {
    return res.status(502).json({
      ok: false,
      error: 'Unable to reach Flutterwave right now. Please retry shortly.',
    });
  }
}

export async function flwVerifyHandler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const parsed = verifySchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid verification payload.',
    });
  }

  const auth = await resolveOptionalAuth(req, res);
  if (!auth.ok) return;

  const data = parsed.data;

  // Check signed webhook cache first
  const cached = verifiedWebhookCache.get(data.txRef);
  if (cached) {
    const matches =
      cached.currency === data.expectedCurrency && cached.amountMinor >= data.expectedAmountMinor;
    return res.status(200).json({
      ok: true,
      mode: 'verified_webhook',
      verified: matches,
      txRef: cached.txRef,
      transactionId: cached.transactionId,
      amountMinor: cached.amountMinor,
      currency: cached.currency,
      detail: matches
        ? 'Confirmed via signature-verified Flutterwave webhook.'
        : 'Webhook settlement did not match expected amount or currency.',
    });
  }

  const secretKey = process.env.FLUTTERWAVE_SECRET_KEY?.trim();
  if (!secretKey) {
    return res.status(200).json({
      ok: true,
      mode: 'unconfigured',
      verified: false,
      txRef: data.txRef,
      message:
        'Cannot verify payment settlement because FLUTTERWAVE_SECRET_KEY is not configured on this server yet.',
    });
  }

  try {
    const url = data.transactionId
      ? `https://api.flutterwave.com/v3/transactions/${encodeURIComponent(data.transactionId)}/verify`
      : `https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(data.txRef)}`;

    const flwRes = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
    });

    const json = (await flwRes.json()) as {
      status?: string;
      message?: string;
      data?: {
        id?: number | string;
        tx_ref?: string;
        status?: string;
        amount?: number;
        currency?: string;
      };
    };

    if (!flwRes.ok || json.status !== 'success' || !json.data) {
      return res.status(200).json({
        ok: true,
        mode: 'verified_api',
        verified: false,
        txRef: data.txRef,
        detail: json.message || 'Transaction not confirmed yet on Flutterwave.',
      });
    }

    const tx = json.data;
    const settledMinor = Math.round(Number(tx.amount || 0) * 100);
    const currencyOk = tx.currency === data.expectedCurrency;
    const refOk = tx.tx_ref === data.txRef;
    const amountOk = Number.isFinite(settledMinor) && settledMinor >= data.expectedAmountMinor;
    const statusOk = tx.status === 'successful';

    const verified = statusOk && currencyOk && refOk && amountOk;

    return res.status(200).json({
      ok: true,
      mode: 'verified_api',
      verified,
      txRef: data.txRef,
      transactionId: tx.id !== undefined ? String(tx.id) : undefined,
      amountMinor: Number.isFinite(settledMinor) ? settledMinor : 0,
      currency: currencyOk ? data.expectedCurrency : data.expectedCurrency,
      detail: verified
        ? 'Settlement verified directly against Flutterwave API.'
        : 'Transaction is not yet settled or does not match the approved amount/currency.',
    });
  } catch {
    return res.status(502).json({
      ok: false,
      error: 'Unable to reach Flutterwave verification API right now.',
    });
  }
}

export async function flwWebhookHandler(req: Request, res: Response) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const configuredHash = process.env.FLUTTERWAVE_WEBHOOK_HASH?.trim();
  if (!configuredHash) {
    return res.status(503).json({
      ok: false,
      error: 'Flutterwave webhook handler is not configured (missing FLUTTERWAVE_WEBHOOK_HASH).',
    });
  }

  const headerRaw = req.headers['verif-hash'];
  const providedHash = typeof headerRaw === 'string' ? headerRaw.trim() : '';
  if (!providedHash || !constantTimeEquals(providedHash, configuredHash)) {
    return res.status(401).json({
      ok: false,
      error: 'Invalid webhook verification signature.',
    });
  }

  const body = (req.body || {}) as {
    event?: unknown;
    data?: {
      id?: unknown;
      tx_ref?: unknown;
      status?: unknown;
      amount?: unknown;
      currency?: unknown;
    };
  };

  const payload = body.data;
  if (
    !payload ||
    typeof payload.tx_ref !== 'string' ||
    !/^[a-zA-Z0-9_-]{1,128}$/.test(payload.tx_ref)
  ) {
    return res.status(400).json({ ok: false, error: 'Invalid webhook transaction payload.' });
  }

  const status = typeof payload.status === 'string' ? payload.status : '';
  const currency = payload.currency === 'NGN' || payload.currency === 'USD' ? payload.currency : null;
  const amountMinor = Math.round(Number(payload.amount || 0) * 100);

  if (status === 'successful' && currency && Number.isFinite(amountMinor) && amountMinor > 0) {
    recordVerifiedWebhook({
      txRef: payload.tx_ref,
      transactionId:
        typeof payload.id === 'string' || typeof payload.id === 'number'
          ? String(payload.id)
          : undefined,
      amountMinor,
      currency,
      receivedAt: new Date().toISOString(),
    });
  }

  return res.status(200).json({
    ok: true,
    verified: status === 'successful' && Boolean(currency) && amountMinor > 0,
    txRef: payload.tx_ref,
  });
}
