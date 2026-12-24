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

const SummaryRequestSchema = z.object({
  channelName: z.string().min(1).max(120),
  optInEnabled: z.boolean().refine((v) => v === true, {
    message: 'AI Catch-Up Summaries must be opted in for this chat or channel.',
  }),
  messages: z
    .array(
      z.object({
        senderName: z.string().min(1).max(80),
        body: z.string().min(1).max(4000),
        createdAt: z.string().max(64).optional(),
      }),
    )
    .min(1)
    .max(60),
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
    // If client supplied a Firebase token, verify it strictly
    const bearer = extractBearerToken(req.headers.authorization);
    if (bearer) {
      await verifyFirebaseIdToken(bearer);
    }

    const rawBody = await readRequestBody(req);
    const parsed = SummaryRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      sendJson(res, 400, {
        error: parsed.error.issues[0]?.message || 'Invalid summary request payload.',
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      sendJson(res, 503, {
        error: 'GEMINI_API_KEY is not configured in Settings -> Secrets. Configure it to run AI Catch-Up Summaries.',
      });
      return;
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
        timeout: 12_000,
      },
    });

    const transcript = parsed.data.messages
      .map(
        (m, idx) =>
          `${idx + 1}. [${m.createdAt || 'recent'}] ${m.senderName}: ${m.body.replace(/\s+/g, ' ').trim()}`,
      )
      .join('\n');

    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    const interactionPromise = ai.interactions.create({
      model: 'gemini-4-hydrogen',
      store: false,
      generation_config: { thinking_level: 'low' },
      system_instruction:
        'You summarize unread team messages in ChatMe. Extract clear decisions, open questions, concrete deadlines, and concise summary bullets. Only report items supported by the messages.',
      input: `Channel or Chat: ${parsed.data.channelName}\n\nUnread Messages:\n${transcript}`,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            decisions: {
              type: 'array',
              items: { type: 'string' },
              description: 'Agreed decisions from the messages.',
            },
            openQuestions: {
              type: 'array',
              items: { type: 'string' },
              description: 'Unresolved questions needing follow-up.',
            },
            deadlines: {
              type: 'array',
              items: { type: 'string' },
              description: 'Explicit dates, times, or due windows mentioned.',
            },
            summaryBullets: {
              type: 'array',
              items: { type: 'string' },
              description: 'Short plain-language highlights of the thread.',
            },
          },
          required: ['decisions', 'openQuestions', 'deadlines', 'summaryBullets'],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutHandle = setTimeout(() => {
        reject(new Error('AI_SUMMARY_TIMEOUT'));
      }, 12_000);
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]).finally(() => {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      sendJson(res, 502, { error: 'Gemini returned an empty summary response.' });
      return;
    }

    const structured = JSON.parse(rawText) as {
      decisions?: string[];
      openQuestions?: string[];
      deadlines?: string[];
      summaryBullets?: string[];
    };

    sendJson(res, 200, {
      ok: true,
      decisions: Array.isArray(structured.decisions) ? structured.decisions : [],
      openQuestions: Array.isArray(structured.openQuestions) ? structured.openQuestions : [],
      deadlines: Array.isArray(structured.deadlines) ? structured.deadlines : [],
      summaryBullets: Array.isArray(structured.summaryBullets) ? structured.summaryBullets : [],
      generatedAt: new Date().toISOString(),
      messageCount: parsed.data.messages.length,
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'AI_SUMMARY_TIMEOUT') {
      sendJson(res, 504, {
        error: 'Gemini summary service timed out. Check network connectivity or retry shortly.',
      });
      return;
    }
    const message = err instanceof Error ? err.message : 'Unable to generate AI catch-up summary.';
    sendJson(res, 502, { error: message });
  }
}
