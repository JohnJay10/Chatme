import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import healthHandler from './api/_handlers/health.ts';
import iceServersHandler from './api/_handlers/ice-servers.ts';
import sessionHandler from './api/_handlers/session.ts';
import aiSummaryHandler from './api/_handlers/ai-summary.ts';
import billingCheckoutHandler from './api/_handlers/billing-checkout.ts';
import v1PublicHandler from './api/_handlers/v1-public.ts';
import businessSuggestHandler from './api/_handlers/business-suggest.ts';
import businessConflictHandler from './api/_handlers/business-conflict.ts';
import { flwInitHandler, flwVerifyHandler, flwWebhookHandler } from './api/_handlers/payments-flw.ts';
import {
  clientWindowGetHandler,
  clientWindowPublishHandler,
  clientWindowRevokeHandler,
} from './api/_handlers/client-window.ts';
import { smsFallbackHandler } from './api/_handlers/sms-fallback.ts';
import {
  askCompanyHandler,
  incidentReportHandler,
  scopeGuardHandler,
  voiceToTaskHandler,
} from './api/_handlers/phase4-ai.ts';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '128kb' }));

  app.get('/api/health', (req, res) => {
    void healthHandler(req, res);
  });

  app.get('/api/ice-servers', (req, res) => {
    void iceServersHandler(req, res);
  });

  app.post('/api/session', (req, res) => {
    void sessionHandler(req, res);
  });

  app.post('/api/ai-summary', (req, res) => {
    void aiSummaryHandler(req, res);
  });

  app.post('/api/billing-checkout', (req, res) => {
    void billingCheckoutHandler(req, res);
  });

  app.all('/api/v1/*', (req, res) => {
    void v1PublicHandler(req, res);
  });

  app.all('/api/v1-public', (req, res) => {
    void v1PublicHandler(req, res);
  });

  app.post('/api/business/suggest', (req, res) => {
    void businessSuggestHandler(req, res);
  });

  app.post('/api/business/conflict', (req, res) => {
    void businessConflictHandler(req, res);
  });

  app.post('/api/payments/flw/init', (req, res) => {
    void flwInitHandler(req, res);
  });

  app.post('/api/payments/flw/verify', (req, res) => {
    void flwVerifyHandler(req, res);
  });

  app.post('/api/payments/flw/webhook', (req, res) => {
    void flwWebhookHandler(req, res);
  });

  app.post('/api/client-window/publish', (req, res) => {
    void clientWindowPublishHandler(req, res);
  });

  app.post('/api/client-window/revoke', (req, res) => {
    void clientWindowRevokeHandler(req, res);
  });

  app.get('/api/client-window/:token', (req, res) => {
    clientWindowGetHandler(req, res);
  });

  app.post('/api/alerts/sms-fallback', (req, res) => {
    void smsFallbackHandler(req, res);
  });

  app.post('/api/phase4/voice-to-task', (req, res) => {
    void voiceToTaskHandler(req, res);
  });

  app.post('/api/phase4/ask-company', (req, res) => {
    void askCompanyHandler(req, res);
  });

  app.post('/api/phase4/scope-guard', (req, res) => {
    void scopeGuardHandler(req, res);
  });

  app.post('/api/phase4/incident-report', (req, res) => {
    void incidentReportHandler(req, res);
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, HOST, () => {
    console.log(`ChatMe unified server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ChatMe server:', err);
  process.exit(1);
});
