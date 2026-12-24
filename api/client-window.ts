import crypto from 'node:crypto';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { extractBearerToken, verifyFirebaseIdToken } from './_firebaseAuth.ts';

const safeIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid identifier.');

const milestoneSchema = z.object({
  id: safeIdSchema,
  title: z.string().trim().min(1).max(160),
  dueDate: z.string().trim().min(1).max(32),
  status: z.enum(['completed', 'in_progress', 'upcoming']),
});

const fileSchema = z.object({
  id: safeIdSchema,
  title: z.string().trim().min(1).max(160),
  fileName: z.string().trim().min(1).max(200),
  version: z.number().int().positive().max(1000),
  updatedAt: z.string().trim().min(1).max(64),
});

const paymentSchema = z.object({
  id: safeIdSchema,
  title: z.string().trim().min(1).max(160),
  vendor: z.string().trim().min(1).max(120),
  amountMinor: z.number().int().positive().max(100_000_000_000),
  currency: z.enum(['NGN', 'USD']),
  status: z.enum(['approved', 'paid']),
});

const publishSchema = z.object({
  portalId: safeIdSchema.optional(),
  expiresAt: z.string().datetime().optional(),
  originUrl: z.string().trim().max(512).optional(),
  snapshot: z.object({
    workspaceName: z.string().trim().min(1).max(100),
    clientName: z.string().trim().min(1).max(100),
    projectTitle: z.string().trim().min(1).max(120),
    welcomeNote: z.string().trim().max(400).optional().default(''),
    publishedAt: z.string().trim().min(1).max(64),
    milestones: z.array(milestoneSchema).max(100),
    files: z.array(fileSchema).max(100),
    payments: z.array(paymentSchema).max(100),
  }),
});

const revokeSchema = z.object({
  portalId: safeIdSchema,
});

interface StoredPortal {
  portalId: string;
  tokenHash: string;
  expiresAt?: string;
  revoked: boolean;
  revokedAt?: string;
  snapshot: z.infer<typeof publishSchema>['snapshot'];
}

const MAX_PORTALS = 300;
const portalsById = new Map<string, StoredPortal>();

function hashTokenHex(raw: string): string {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

function timingSafeHexEquals(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function safeOrigin(raw: string | undefined): string {
  if (!raw) return 'http://localhost:3000';
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin;
    }
  } catch {
    // ignore invalid origin
  }
  return 'http://localhost:3000';
}

function evictOldestIfNeeded() {
  if (portalsById.size < MAX_PORTALS) return;
  const oldestKey = portalsById.keys().next().value;
  if (oldestKey) portalsById.delete(oldestKey);
}

export async function clientWindowPublishHandler(req: Request, res: Response): Promise<void> {
  const bearer = extractBearerToken(req.headers.authorization);
  if (bearer) {
    const authUser = await verifyFirebaseIdToken(bearer);
    if (!authUser) {
      res.status(401).json({ ok: false, error: 'Invalid authentication token.' });
      return;
    }
  }

  const parsed = publishSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: 'Invalid Client Window payload.',
      details: parsed.error.issues.slice(0, 4).map((i) => i.message),
    });
    return;
  }

  const portalId = parsed.data.portalId || `cp_${crypto.randomBytes(8).toString('hex')}`;
  const rawToken = crypto.randomBytes(24).toString('base64url');
  const tokenHash = hashTokenHex(rawToken);
  const origin = safeOrigin(parsed.data.originUrl);

  evictOldestIfNeeded();
  portalsById.set(portalId, {
    portalId,
    tokenHash,
    expiresAt: parsed.data.expiresAt,
    revoked: false,
    snapshot: parsed.data.snapshot,
  });

  res.status(200).json({
    ok: true,
    portalId,
    tokenHash,
    previewToken: rawToken,
    shareUrl: `${origin}/?clientPortal=${encodeURIComponent(rawToken)}`,
    expiresAt: parsed.data.expiresAt,
  });
}

export async function clientWindowRevokeHandler(req: Request, res: Response): Promise<void> {
  const bearer = extractBearerToken(req.headers.authorization);
  if (bearer) {
    const authUser = await verifyFirebaseIdToken(bearer);
    if (!authUser) {
      res.status(401).json({ ok: false, error: 'Invalid authentication token.' });
      return;
    }
  }

  const parsed = revokeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid portal identifier.' });
    return;
  }

  const record = portalsById.get(parsed.data.portalId);
  if (!record) {
    res.status(200).json({ ok: true, revoked: true, portalId: parsed.data.portalId });
    return;
  }

  record.revoked = true;
  record.revokedAt = new Date().toISOString();
  res.status(200).json({ ok: true, revoked: true, portalId: record.portalId, revokedAt: record.revokedAt });
}

export function clientWindowGetHandler(req: Request, res: Response): void {
  const rawToken = typeof req.params.token === 'string' ? req.params.token.trim() : '';
  if (!rawToken || rawToken.length < 16 || rawToken.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(rawToken)) {
    res.status(400).json({ ok: false, error: 'Invalid client access link.' });
    return;
  }

  const incomingHash = hashTokenHex(rawToken);
  let matched: StoredPortal | null = null;
  for (const record of portalsById.values()) {
    if (timingSafeHexEquals(record.tokenHash, incomingHash)) {
      matched = record;
      break;
    }
  }

  if (!matched) {
    res.status(404).json({ ok: false, error: 'This client link is unavailable or has expired.' });
    return;
  }

  if (matched.revoked) {
    res.status(410).json({ ok: false, error: 'This client link has been revoked by the team.' });
    return;
  }

  if (matched.expiresAt) {
    const expMs = Date.parse(matched.expiresAt);
    if (!Number.isNaN(expMs) && expMs <= Date.now()) {
      res.status(410).json({ ok: false, error: 'This client link has expired.' });
      return;
    }
  }

  res.status(200).json({
    ok: true,
    portalId: matched.portalId,
    expiresAt: matched.expiresAt,
    snapshot: matched.snapshot,
  });
}
