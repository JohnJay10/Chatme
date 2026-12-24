import type { IncomingMessage, ServerResponse } from 'node:http';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { extractBearerToken, verifyFirebaseIdToken } from './_firebaseAuth';

interface ApiRequest extends IncomingMessage {
  method?: string;
  body?: unknown;
}

interface ApiResponse extends ServerResponse {
  status?: (code: number) => ApiResponse;
  json?: (data: unknown) => void;
}

const ConflictRequestSchema = z.object({
  draftText: z.string().min(6).max(4000),
  decisions: z
    .array(
      z.object({
        id: z.string().min(1).max(128),
        title: z.string().min(1).max(160),
        whatWasDecided: z.string().min(1).max(1000),
      }),
    )
    .min(1)
    .max(25),
});

function sendJson(res: ApiResponse, statusCode: number, data: unknown) {
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    res.status(statusCode);
    res.json(data);
    return;
  }
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

async function readRequestBody(req: ApiRequest): Promise<unknown> {
  if (req.body !== undefined) return req.body;
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  try {
    const bearer = extractBearerToken(req.headers.authorization);
    if (bearer) {
      try {
        await verifyFirebaseIdToken(bearer);
      } catch {
        sendJson(res, 401, { error: 'Invalid authentication token.' });
        return;
      }
    }

    const rawBody = await readRequestBody(req);
    const parsed = ConflictRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      sendJson(res, 400, {
        error: parsed.error.issues[0]?.message || 'Invalid conflict check payload.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      sendJson(res, 200, {
        ok: true,
        mode: 'unconfigured',
        conflicts: [],
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: 8_000,
      },
    });

    const decisionList = parsed.data.decisions
      .map((d) => `- [${d.id}] ${d.title}: ${d.whatWasDecided}`)
      .join('\n');

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    const interactionPromise = ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You compare a draft business chat message or task against active signed Decision Receipts. Flag ONLY genuine contradictions or rule exceptions. Return an empty conflicts array when there is no real conflict. Never block users; only return calm advisory warnings.',
      input: `Active Signed Decisions:\n${decisionList}\n\nDraft Message or Task:\n${parsed.data.draftText}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            conflicts: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  decisionId: { type: 'string' },
                  reason: { type: 'string' },
                },
                required: ['decisionId', 'reason'],
              },
            },
          },
          required: ['conflicts'],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error('CONFLICT_TIMEOUT')), 8_000);
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]).finally(() => {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      sendJson(res, 200, { ok: true, mode: 'fallback', conflicts: [] });
      return;
    }

    const result = JSON.parse(rawText) as {
      conflicts?: Array<{ decisionId?: string; reason?: string }>;
    };

    const byId = new Map(parsed.data.decisions.map((d) => [d.id, d]));
    const validated = (Array.isArray(result.conflicts) ? result.conflicts : [])
      .map((c) => {
        const match = c.decisionId ? byId.get(c.decisionId) : undefined;
        if (!match || !c.reason?.trim()) return null;
        return {
          decisionId: match.id,
          decisionTitle: match.title,
          whatWasDecided: match.whatWasDecided,
          reason: c.reason.trim().slice(0, 240),
          source: 'gemini' as const,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 3);

    sendJson(res, 200, {
      ok: true,
      mode: 'gemini',
      conflicts: validated,
    });
  } catch {
    sendJson(res, 200, {
      ok: true,
      mode: 'fallback',
      conflicts: [],
    });
  }
}
