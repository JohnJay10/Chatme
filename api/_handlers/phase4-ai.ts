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

async function verifyOptionalAuth(req: ApiRequest, res: ApiResponse): Promise<boolean> {
  const bearer = extractBearerToken(req.headers.authorization);
  if (!bearer) return true;
  try {
    await verifyFirebaseIdToken(bearer);
    return true;
  } catch {
    sendJson(res, 401, { error: 'Invalid authentication token.' });
    return false;
  }
}

async function callGeminiJson<T>(
  apiKey: string,
  systemInstruction: string,
  input: string,
  schema: Record<string, unknown>,
): Promise<T | null> {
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
    system_instruction: systemInstruction,
    input,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema,
    },
  });

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => reject(new Error('GEMINI_TIMEOUT')), 8_000);
  });

  const interaction = await Promise.race([interactionPromise, timeoutPromise]).finally(() => {
    if (timeoutHandle) clearTimeout(timeoutHandle);
  });

  const rawText = interaction.output_text?.trim();
  if (!rawText) return null;
  return JSON.parse(rawText) as T;
}

/* -------------------------------------------------------------------------- */
/*                    11. POST /api/phase4/voice-to-task                      */
/* -------------------------------------------------------------------------- */

const VoiceToTaskSchema = z.object({
  transcript: z.string().min(3).max(4000),
  languageHint: z.enum(['en', 'pcm', 'ha', 'ig', 'yo']).optional(),
  members: z
    .array(z.object({ uid: z.string().min(1).max(128), displayName: z.string().min(1).max(120) }))
    .max(60)
    .optional(),
  referenceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export async function voiceToTaskHandler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    if (!(await verifyOptionalAuth(req, res))) return;
    const parsed = VoiceToTaskSchema.safeParse(await readRequestBody(req));
    if (!parsed.success) {
      sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid voice-to-task payload.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      sendJson(res, 200, { ok: true, mode: 'unconfigured', draft: null });
      return;
    }

    const refDate = parsed.data.referenceDate || new Date().toISOString().slice(0, 10);
    const memberList = (parsed.data.members || [])
      .map((m) => `${m.displayName} (${m.uid})`)
      .join(', ');

    const result = await callGeminiJson<{
      title?: string;
      language?: 'en' | 'pcm' | 'ha' | 'ig' | 'yo';
      ownerUid?: string;
      dueDate?: string;
    }>(
      apiKey,
      'You turn a spoken voice note transcript in English (en), Nigerian Pidgin (pcm), Hausa (ha), Igbo (ig), or Yoruba (yo) into a concise draft business task in English for a human to review and confirm. Match ownerUid only if a named team member appears clearly in the provided roster; otherwise return empty string. Compute dueDate as YYYY-MM-DD relative to referenceDate. Never invent facts.',
      `Reference date: ${refDate}\nLanguage hint: ${parsed.data.languageHint || 'auto'}\nTeam members: ${memberList || 'none'}\nTranscript: ${parsed.data.transcript}`,
      {
        type: 'object',
        properties: {
          title: { type: 'string' },
          language: { type: 'string', enum: ['en', 'pcm', 'ha', 'ig', 'yo'] },
          ownerUid: { type: 'string' },
          dueDate: { type: 'string' },
        },
        required: ['title', 'language', 'ownerUid', 'dueDate'],
      },
    );

    if (!result?.title?.trim()) {
      sendJson(res, 200, { ok: true, mode: 'fallback', draft: null });
      return;
    }

    const matchedMember = parsed.data.members?.find((m) => m.uid === result.ownerUid);
    const cleanDate = /^\d{4}-\d{2}-\d{2}$/.test(result.dueDate || '') ? result.dueDate! : refDate;

    sendJson(res, 200, {
      ok: true,
      mode: 'gemini',
      draft: {
        title: result.title.trim().slice(0, 140),
        language: result.language || parsed.data.languageHint || 'en',
        suggestedOwnerUid: matchedMember?.uid,
        suggestedOwnerName: matchedMember?.displayName,
        suggestedDueDate: cleanDate,
        transcript: parsed.data.transcript.trim(),
        source: 'gemini',
      },
    });
  } catch {
    sendJson(res, 200, { ok: true, mode: 'fallback', draft: null });
  }
}

/* -------------------------------------------------------------------------- */
/*                     17. POST /api/phase4/ask-company                       */
/* -------------------------------------------------------------------------- */

const AskCompanySchema = z.object({
  query: z.string().min(2).max(600),
  snippets: z
    .array(
      z.object({
        kind: z.enum(['message', 'decision', 'promise', 'task']),
        id: z.string().min(1).max(128),
        label: z.string().min(1).max(160),
        excerpt: z.string().min(1).max(400),
      }),
    )
    .max(20),
});

export async function askCompanyHandler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    if (!(await verifyOptionalAuth(req, res))) return;
    const parsed = AskCompanySchema.safeParse(await readRequestBody(req));
    if (!parsed.success) {
      sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid ask-company payload.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || parsed.data.snippets.length === 0) {
      sendJson(res, 200, { ok: true, mode: 'unconfigured', answer: null });
      return;
    }

    const formattedSnippets = parsed.data.snippets
      .map((s, i) => `[${i + 1}] (${s.kind}) ${s.label}: ${s.excerpt}`)
      .join('\n');

    const result = await callGeminiJson<{ answer?: string }>(
      apiKey,
      'Answer the employee question strictly using ONLY the provided permission-filtered workspace snippets. Cite snippet labels briefly in plain prose. If the snippets do not answer the question, state that honestly. Never invent policies, dates, or names.',
      `Question: ${parsed.data.query}\n\nAllowed snippets:\n${formattedSnippets}`,
      {
        type: 'object',
        properties: { answer: { type: 'string' } },
        required: ['answer'],
      },
    );

    if (!result?.answer?.trim()) {
      sendJson(res, 200, { ok: true, mode: 'fallback', answer: null });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      mode: 'gemini',
      answer: result.answer.trim().slice(0, 1200),
    });
  } catch {
    sendJson(res, 200, { ok: true, mode: 'fallback', answer: null });
  }
}

/* -------------------------------------------------------------------------- */
/*                     Tech 4: POST /api/phase4/scope-guard                   */
/* -------------------------------------------------------------------------- */

const ScopeGuardSchema = z.object({
  agreedScope: z.string().min(4).max(3000),
  requestText: z.string().min(4).max(3000),
  currency: z.enum(['NGN', 'USD']).default('NGN'),
});

export async function scopeGuardHandler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    if (!(await verifyOptionalAuth(req, res))) return;
    const parsed = ScopeGuardSchema.safeParse(await readRequestBody(req));
    if (!parsed.success) {
      sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid scope-guard payload.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      sendJson(res, 200, { ok: true, mode: 'unconfigured', assessment: null });
      return;
    }

    const dailyRate = parsed.data.currency === 'NGN' ? 150000 : 350;
    const result = await callGeminiJson<{
      isOutOfScope?: boolean;
      reason?: string;
      extraDays?: number;
    }>(
      apiKey,
      'You are a pragmatic project scope reviewer. Compare a client request against the agreed baseline scope. Decide if it is out of scope, explain briefly why, and estimate extra engineering days (0 if in scope, 1-30 if out of scope). A human always approves or declines before work starts.',
      `Agreed scope: ${parsed.data.agreedScope}\nClient request: ${parsed.data.requestText}`,
      {
        type: 'object',
        properties: {
          isOutOfScope: { type: 'boolean' },
          reason: { type: 'string' },
          extraDays: { type: 'number' },
        },
        required: ['isOutOfScope', 'reason', 'extraDays'],
      },
    );

    if (!result || typeof result.isOutOfScope !== 'boolean' || !result.reason?.trim()) {
      sendJson(res, 200, { ok: true, mode: 'fallback', assessment: null });
      return;
    }

    const extraDays = result.isOutOfScope
      ? Math.max(1, Math.min(30, Math.round(Number(result.extraDays) || 2)))
      : 0;

    sendJson(res, 200, {
      ok: true,
      mode: 'gemini',
      assessment: {
        isOutOfScope: result.isOutOfScope,
        reason: result.reason.trim().slice(0, 400),
        extraDays,
        extraCostMinor: extraDays * dailyRate * 100,
      },
    });
  } catch {
    sendJson(res, 200, { ok: true, mode: 'fallback', assessment: null });
  }
}

/* -------------------------------------------------------------------------- */
/*                  Tech 9: POST /api/phase4/incident-report                  */
/* -------------------------------------------------------------------------- */

const IncidentReportSchema = z.object({
  title: z.string().min(2).max(200),
  severity: z.enum(['sev1', 'sev2', 'sev3']),
  status: z.enum(['investigating', 'identified', 'mitigated', 'resolved']),
  commanderName: z.string().min(1).max(120),
  events: z
    .array(
      z.object({
        timestamp: z.string().min(4).max(64),
        authorName: z.string().min(1).max(120),
        text: z.string().min(1).max(600),
      }),
    )
    .max(50),
});

export async function incidentReportHandler(req: ApiRequest, res: ApiResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }
  try {
    if (!(await verifyOptionalAuth(req, res))) return;
    const parsed = IncidentReportSchema.safeParse(await readRequestBody(req));
    if (!parsed.success) {
      sendJson(res, 400, { error: parsed.error.issues[0]?.message || 'Invalid incident-report payload.' });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      sendJson(res, 200, { ok: true, mode: 'unconfigured', report: null });
      return;
    }

    const timeline = parsed.data.events
      .map((e) => `- ${e.timestamp} (${e.authorName}): ${e.text}`)
      .join('\n');

    const result = await callGeminiJson<{ report?: string }>(
      apiKey,
      'Draft a crisp, blameless post-incident follow-up report based strictly on the provided incident metadata and timeline. Use clean plain text sections: Summary, Timeline, Root Cause (mark as TBD if not stated in timeline), and Follow-Up Actions.',
      `Incident: ${parsed.data.title}\nSeverity: ${parsed.data.severity.toUpperCase()}\nStatus: ${parsed.data.status}\nCommander: ${parsed.data.commanderName}\n\nEvents:\n${timeline || '- None logged yet.'}`,
      {
        type: 'object',
        properties: { report: { type: 'string' } },
        required: ['report'],
      },
    );

    if (!result?.report?.trim()) {
      sendJson(res, 200, { ok: true, mode: 'fallback', report: null });
      return;
    }

    sendJson(res, 200, {
      ok: true,
      mode: 'gemini',
      report: result.report.trim().slice(0, 4000),
    });
  } catch {
    sendJson(res, 200, { ok: true, mode: 'fallback', report: null });
  }
}
