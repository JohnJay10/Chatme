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

const SuggestRequestSchema = z.object({
  text: z.string().min(4).max(4000),
  referenceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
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
    const parsed = SuggestRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      sendJson(res, 400, {
        error: parsed.error.issues[0]?.message || 'Invalid suggestion request payload.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      sendJson(res, 200, {
        ok: true,
        mode: 'unconfigured',
        suggestion: null,
      });
      return;
    }

    const refDate = parsed.data.referenceDate || new Date().toISOString().slice(0, 10);
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: 8_000,
      },
    });

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    const interactionPromise = ai.interactions.create({
      model: 'gemini-helium',
      store: false,
      system_instruction:
        'You analyze a single business chat message to decide whether the speaker is making a concrete commitment/promise to do something by a date. If it is only a question, chit-chat, or completed fact, return isPromise=false. Never invent details not present in the message. AI only suggests; a human always confirms.',
      input: `Reference date: ${refDate}\nMessage: ${parsed.data.text}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            isPromise: { type: 'boolean' },
            title: { type: 'string', description: 'Short action title (max 100 chars).' },
            dueDate: { type: 'string', description: 'ISO YYYY-MM-DD due date relative to reference date.' },
            confidence: { type: 'string', enum: ['high', 'medium', 'low'] },
          },
          required: ['isPromise', 'title', 'dueDate', 'confidence'],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => reject(new Error('SUGGEST_TIMEOUT')), 8_000);
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]).finally(() => {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      sendJson(res, 200, { ok: true, mode: 'fallback', suggestion: null });
      return;
    }

    const result = JSON.parse(rawText) as {
      isPromise?: boolean;
      title?: string;
      dueDate?: string;
      confidence?: 'high' | 'medium' | 'low';
    };

    if (!result.isPromise || !result.title?.trim() || result.confidence === 'low') {
      sendJson(res, 200, { ok: true, mode: 'gemini', suggestion: null });
      return;
    }

    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(result.dueDate || '')
      ? result.dueDate!
      : refDate;

    sendJson(res, 200, {
      ok: true,
      mode: 'gemini',
      suggestion: {
        title: result.title.trim().slice(0, 140),
        dueDate: cleanDate,
        matchedPhrase: parsed.data.text.slice(0, 120),
        source: 'gemini',
        confidence: result.confidence === 'high' ? 'high' : 'medium',
      },
    });
  } catch {
    // Graceful fallback signal — client keeps deterministic rule suggestion
    sendJson(res, 200, {
      ok: true,
      mode: 'fallback',
      suggestion: null,
    });
  }
}
