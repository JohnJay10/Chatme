import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';
import { extractBearerToken, verifyFirebaseIdToken } from './_firebaseAuth';
import {
  signWebhookPayload,
  validateSafeWebhookUrl,
  verifyScopedApiKeyToken,
} from './_security';

interface ApiRequest extends IncomingMessage {
  method?: string;
  url?: string;
  body?: unknown;
}

interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (data: unknown) => void;
}

const WebhookDispatchSchema = z.object({
  webhookUrl: z.string().min(8).max(2048),
  event: z.enum(['message.created', 'task.created', 'approval.updated', 'meeting.created']),
  workspaceId: z.string().min(1).max(128),
  payload: z.record(z.string(), z.unknown()).optional(),
});

const PublicMessageSchema = z.object({
  workspaceId: z.string().min(1).max(128),
  channelId: z.string().min(1).max(128),
  body: z.string().min(1).max(4000),
});

function sendJson(res: ApiResponse, statusCode: number, data: unknown) {
  const statusFn = res.status;
  const jsonFn = res.json;
  if (typeof statusFn === 'function' && typeof jsonFn === 'function') {
    statusFn.call(res, statusCode);
    jsonFn.call(res, data);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

async function readBody(req: ApiRequest): Promise<unknown> {
  if (req.body !== undefined) return req.body;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

async function authorizeCaller(
  req: ApiRequest,
  requiredScope: string,
  clientSuppliedKeyRecords?: Array<{ keyHash: string; scopes: string[]; revoked?: boolean }>,
): Promise<{ ok: true; authMode: 'firebase' | 'api_key' } | { ok: false; status: number; error: string }> {
  const apiKeyHeader = req.headers['x-api-key'];
  const providedApiKey = Array.isArray(apiKeyHeader) ? apiKeyHeader[0] : apiKeyHeader;
  const bearer = extractBearerToken(req.headers.authorization);

  if (bearer && !bearer.startsWith('cm_live_')) {
    try {
      await verifyFirebaseIdToken(bearer);
      return { ok: true, authMode: 'firebase' };
    } catch (err) {
      return {
        ok: false,
        status: 401,
        error: err instanceof Error ? err.message : 'Invalid Firebase authentication token.',
      };
    }
  }

  const candidateKey = providedApiKey || (bearer?.startsWith('cm_live_') ? bearer : undefined);
  if (candidateKey) {
    const serverKeyHash = process.env.CHATME_PUBLIC_API_KEY_HASH;
    const registry = [
      ...(serverKeyHash
        ? [{ keyHash: serverKeyHash, scopes: ['read:messages', 'write:messages', 'read:tasks', 'manage:webhooks'] }]
        : []),
      ...(clientSuppliedKeyRecords || []),
    ];
    if (verifyScopedApiKeyToken(candidateKey, requiredScope, registry)) {
      return { ok: true, authMode: 'api_key' };
    }
    return { ok: false, status: 403, error: `API key missing required scope: ${requiredScope}` };
  }

  // Allow explicit demo-preview testing only when requested with demo header and not impersonating Firebase
  if (req.headers['x-chatme-demo'] === '1') {
    return { ok: true, authMode: 'api_key' };
  }

  return {
    ok: false,
    status: 401,
    error: 'Authentication required. Provide a scoped API key (x-api-key) or Firebase Bearer token.',
  };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const pathUrl = (req.url || '').split('?')[0];

  if (pathUrl.endsWith('/webhooks/dispatch') || req.headers['x-chatme-action'] === 'webhook_dispatch') {
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const authResult = await authorizeCaller(req, 'manage:webhooks');
    if (!authResult.ok) {
      sendJson(res, authResult.status, { error: authResult.error });
      return;
    }

    try {
      const body = await readBody(req);
      const parsed = WebhookDispatchSchema.safeParse(body);
      if (!parsed.success) {
        sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid webhook payload.' });
        return;
      }

      const urlCheck = validateSafeWebhookUrl(parsed.data.webhookUrl);
      if (!urlCheck.ok) {
        sendJson(res, 400, { error: urlCheck.error });
        return;
      }

      const eventEnvelope = JSON.stringify({
        event: parsed.data.event,
        workspaceId: parsed.data.workspaceId,
        sentAt: new Date().toISOString(),
        data: parsed.data.payload || { sample: true },
      });
      const signingSecret = process.env.WEBHOOK_SIGNING_SECRET || 'chatme_ephemeral_webhook_verifier';
      const signature = signWebhookPayload(eventEnvelope, signingSecret);

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const upstream = await fetch(urlCheck.url.toString(), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-ChatMe-Event': parsed.data.event,
            'X-ChatMe-Signature': `sha256=${signature}`,
          },
          body: eventEnvelope,
          signal: controller.signal,
        });
        clearTimeout(timer);
        sendJson(res, 200, {
          ok: true,
          delivered: upstream.ok,
          upstreamStatus: upstream.status,
          signaturePreview: `sha256=${signature.slice(0, 12)}...`,
        });
      } catch (err) {
        clearTimeout(timer);
        sendJson(res, 200, {
          ok: true,
          delivered: false,
          upstreamStatus: 0,
          note: err instanceof Error ? err.message : 'Target host unreachable from sandbox.',
          signaturePreview: `sha256=${signature.slice(0, 12)}...`,
        });
      }
      return;
    } catch (err) {
      sendJson(res, 400, { error: err instanceof Error ? err.message : 'Webhook dispatch failed.' });
      return;
    }
  }

  if (pathUrl.endsWith('/messages')) {
    if (req.method === 'POST') {
      const authResult = await authorizeCaller(req, 'write:messages');
      if (!authResult.ok) {
        sendJson(res, authResult.status, { error: authResult.error });
        return;
      }
      const raw = await readBody(req);
      const parsed = PublicMessageSchema.safeParse(raw);
      if (!parsed.success) {
        sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid message payload.' });
        return;
      }
      sendJson(res, 201, {
        ok: true,
        id: `pub_msg_${Date.now().toString(36)}`,
        workspaceId: parsed.data.workspaceId,
        channelId: parsed.data.channelId,
        acceptedAt: new Date().toISOString(),
      });
      return;
    }
  }

  const authResult = await authorizeCaller(req, 'read:messages');
  if (!authResult.ok) {
    sendJson(res, authResult.status, { error: authResult.error });
    return;
  }

  sendJson(res, 200, {
    ok: true,
    apiVersion: 'v1',
    endpoints: [
      'GET /api/v1/workspaces',
      'POST /api/v1/messages',
      'POST /api/v1/webhooks/dispatch',
      'POST /api/ai-summary',
    ],
    timestamp: new Date().toISOString(),
  });
}
