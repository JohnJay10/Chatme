import type { IncomingMessage, ServerResponse } from 'node:http';
import healthHandler from './_handlers/health.ts';
import iceServersHandler from './_handlers/ice-servers.ts';
import sessionHandler from './_handlers/session.ts';
import aiSummaryHandler from './_handlers/ai-summary.ts';
import billingCheckoutHandler from './_handlers/billing-checkout.ts';
import v1PublicHandler from './_handlers/v1-public.ts';
import businessSuggestHandler from './_handlers/business-suggest.ts';
import businessConflictHandler from './_handlers/business-conflict.ts';
import { flwInitHandler, flwVerifyHandler, flwWebhookHandler } from './_handlers/payments-flw.ts';
import {
  clientWindowGetHandler,
  clientWindowPublishHandler,
  clientWindowRevokeHandler,
} from './_handlers/client-window.ts';
import { smsFallbackHandler } from './_handlers/sms-fallback.ts';
import {
  askCompanyHandler,
  incidentReportHandler,
  scopeGuardHandler,
  voiceToTaskHandler,
} from './_handlers/phase4-ai.ts';

type ApiRequest = IncomingMessage & {
  method?: string;
  url?: string;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
  params?: Record<string, string>;
};

type ApiResponse = ServerResponse & {
  status?: (code: number) => ApiResponse;
  json?: (data: unknown) => void;
};

function ensureResponseHelpers(res: ApiResponse): ApiResponse {
  if (typeof res.status !== 'function') {
    res.status = (code: number) => {
      res.statusCode = code;
      return res;
    };
  }
  if (typeof res.json !== 'function') {
    res.json = (data: unknown) => {
      if (!res.headersSent) {
        res.setHeader('Content-Type', 'application/json');
      }
      res.end(JSON.stringify(data));
    };
  }
  return res;
}

function sendNotFound(res: ApiResponse, path: string) {
  const statusFn = res.status;
  const jsonFn = res.json;
  if (typeof statusFn === 'function' && typeof jsonFn === 'function') {
    statusFn.call(res, 404);
    jsonFn.call(res, { error: `API route not found: ${path}` });
    return;
  }
  res.statusCode = 404;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ error: `API route not found: ${path}` }));
}

function resolveApiPath(req: ApiRequest): { pathname: string; cleanUrl: string } {
  const rawUrl = req.url || '/api';
  const parsed = new URL(rawUrl, 'http://localhost');
  const forwarded = parsed.searchParams.get('__path');

  let pathname: string;
  if (forwarded !== null) {
    parsed.searchParams.delete('__path');
    const trimmed = forwarded.replace(/^\/+/, '');
    pathname = trimmed ? `/api/${trimmed}` : '/api';
  } else {
    pathname = parsed.pathname || '/api';
  }

  pathname = pathname.replace(/\/+$/, '') || '/api';
  const search = parsed.searchParams.toString();
  const cleanUrl = search ? `${pathname}?${search}` : pathname;
  return { pathname, cleanUrl };
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  ensureResponseHelpers(res);
  const { pathname, cleanUrl } = resolveApiPath(req);
  req.url = cleanUrl;

  if (pathname === '/api/health') {
    await healthHandler(req, res);
    return;
  }

  if (pathname === '/api/ice-servers') {
    await iceServersHandler(req, res);
    return;
  }

  if (pathname === '/api/session') {
    await sessionHandler(req, res);
    return;
  }

  if (pathname === '/api/ai-summary') {
    await aiSummaryHandler(req, res);
    return;
  }

  if (pathname === '/api/billing-checkout') {
    await billingCheckoutHandler(req as never, res as never);
    return;
  }

  if (pathname === '/api/v1-public' || pathname === '/api/v1' || pathname.startsWith('/api/v1/')) {
    await v1PublicHandler(req as never, res as never);
    return;
  }

  if (pathname === '/api/business/suggest' || pathname === '/api/business-suggest') {
    await businessSuggestHandler(req, res);
    return;
  }

  if (pathname === '/api/business/conflict' || pathname === '/api/business-conflict') {
    await businessConflictHandler(req, res);
    return;
  }

  if (pathname === '/api/payments/flw/init') {
    await flwInitHandler(req as never, res as never);
    return;
  }

  if (pathname === '/api/payments/flw/verify') {
    await flwVerifyHandler(req as never, res as never);
    return;
  }

  if (pathname === '/api/payments/flw/webhook') {
    await flwWebhookHandler(req as never, res as never);
    return;
  }

  if (pathname === '/api/client-window/publish') {
    await clientWindowPublishHandler(req as never, res as never);
    return;
  }

  if (pathname === '/api/client-window/revoke') {
    await clientWindowRevokeHandler(req as never, res as never);
    return;
  }

  const clientTokenMatch = pathname.match(/^\/api\/client-window\/([^/]+)$/);
  if (clientTokenMatch) {
    req.params = { ...(req.params || {}), token: decodeURIComponent(clientTokenMatch[1]) };
    clientWindowGetHandler(req as never, res as never);
    return;
  }

  if (pathname === '/api/alerts/sms-fallback' || pathname === '/api/sms-fallback') {
    await smsFallbackHandler(req as never, res as never);
    return;
  }

  if (pathname === '/api/phase4/voice-to-task') {
    await voiceToTaskHandler(req, res);
    return;
  }

  if (pathname === '/api/phase4/ask-company') {
    await askCompanyHandler(req, res);
    return;
  }

  if (pathname === '/api/phase4/scope-guard') {
    await scopeGuardHandler(req, res);
    return;
  }

  if (pathname === '/api/phase4/incident-report') {
    await incidentReportHandler(req, res);
    return;
  }

  sendNotFound(res, pathname);
}
