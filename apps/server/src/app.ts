import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { allowedOrigins } from './config/env.js';
import { rateLimitMiddleware } from './middleware/auth.js';
import { apiRouter } from './routes/api.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '64kb' }));

  app.get('/health', (_req, res) => {
    res.json({ ok: true, service: 'chatme-server', timestamp: new Date().toISOString() });
  });

  app.use('/api/v1', rateLimitMiddleware, apiRouter);

  return app;
}
