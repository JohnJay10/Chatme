import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { Server as SocketIOServer } from 'socket.io';
import { z } from 'zod';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

// Load Firebase projectId from firebase-applet-config.json if present
let firebaseProjectId = process.env.FIREBASE_PROJECT_ID || '';
try {
  const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
    if (typeof raw.projectId === 'string') {
      firebaseProjectId = raw.projectId;
    }
  }
} catch {
  // Ignore config read errors; verified via env if set
}

// Cache Google public X.509 certs for Firebase ID token verification (no IAM required)
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getFirebaseCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch Firebase certs: ${res.status}`);
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await res.json()) as Record<string, string>;
  certsExpiresAt = Date.now() + maxAgeSec * 1000;
  return cachedCerts;
}

function decodeBase64Url(input: string): Buffer {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

async function verifyFirebaseIdToken(token: string): Promise<{ uid: string; email?: string }> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Malformed JWT');
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid token algorithm');
  }
  if (!payload.sub || !payload.exp || payload.exp * 1000 <= Date.now()) {
    throw new Error('Token expired or missing subject');
  }
  if (firebaseProjectId) {
    if (payload.aud !== firebaseProjectId) {
      throw new Error('Token audience mismatch');
    }
    if (payload.iss !== `https://securetoken.google.com/${firebaseProjectId}`) {
      throw new Error('Token issuer mismatch');
    }
  }

  const certs = await getFirebaseCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown signing key ID');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  const signature = decodeBase64Url(sigB64);
  const valid = verifier.verify(certPem, signature);
  if (!valid) {
    throw new Error('Invalid token signature');
  }
  return { uid: payload.sub, email: payload.email };
}

const SendMessageBody = z.object({
  clientMsgId: z.string().min(1).max(128),
  conversationId: z.string().min(1).max(128),
  senderDeviceId: z.string().min(1).max(128),
  recipientUid: z.string().min(1).max(128),
  type: z.literal('TEXT'),
  body: z.string().trim().min(1).max(4000),
  encryptionVersion: z.literal(0),
});

const AckBody = z.object({
  conversationId: z.string().min(1).max(128),
  messageIds: z.array(z.string().min(1).max(128)).min(1).max(100),
  status: z.enum(['DELIVERED', 'READ']),
  recipientUid: z.string().min(1).max(128).optional(),
});

const TypingBody = z.object({
  conversationId: z.string().min(1).max(128),
  recipientUid: z.string().min(1).max(128).optional(),
});

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'ChatMe',
      realtime: 'socket.io',
      firebaseProjectId: firebaseProjectId || null,
      timestamp: new Date().toISOString(),
    });
  });

  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: { origin: false },
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  // Track online socket counts per userId
  const onlineSockets = new Map<string, Set<string>>();
  const lastSeenMap = new Map<string, string>();

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      const demoUid = socket.handshake.auth?.demoUid;
      if (typeof token === 'string' && token.length > 20) {
        const verified = await verifyFirebaseIdToken(token);
        socket.data.uid = verified.uid;
        socket.data.mode = 'firebase';
        return next();
      }
      if (typeof demoUid === 'string' && /^demo_[a-zA-Z0-9_-]{2,40}$/.test(demoUid)) {
        socket.data.uid = demoUid;
        socket.data.mode = 'demo';
        return next();
      }
      return next(new Error('Unauthorized socket connection'));
    } catch (err) {
      return next(new Error(err instanceof Error ? err.message : 'Auth failed'));
    }
  });

  io.on('connection', (socket) => {
    const uid = String(socket.data.uid);
    socket.join(`user:${uid}`);

    const set = onlineSockets.get(uid) ?? new Set<string>();
    const wasOffline = set.size === 0;
    set.add(socket.id);
    onlineSockets.set(uid, set);

    if (wasOffline) {
      io.emit('presence:update', {
        userId: uid,
        online: true,
        lastSeenAt: new Date().toISOString(),
      });
    }

    socket.on('presence:ping', () => {
      socket.emit('presence:pong', { ok: true, at: new Date().toISOString() });
    });

    socket.on('presence:query', (userIds: unknown, cb?: (res: Record<string, { online: boolean; lastSeenAt: string | null }>) => void) => {
      if (!Array.isArray(userIds) || typeof cb !== 'function') return;
      const out: Record<string, { online: boolean; lastSeenAt: string | null }> = {};
      for (const id of userIds.slice(0, 50)) {
        if (typeof id === 'string') {
          const active = (onlineSockets.get(id)?.size ?? 0) > 0;
          out[id] = { online: active, lastSeenAt: lastSeenMap.get(id) ?? null };
        }
      }
      cb(out);
    });

    socket.on('message:send', (rawPayload: unknown, ack?: (res: unknown) => void) => {
      const parsed = SendMessageBody.safeParse(rawPayload);
      if (!parsed.success) {
        ack?.({ ok: false, error: 'Invalid message payload' });
        return;
      }
      const data = parsed.data;
      const nowIso = new Date().toISOString();
      const message = {
        id: data.clientMsgId,
        clientMsgId: data.clientMsgId,
        conversationId: data.conversationId,
        senderId: uid,
        senderDeviceId: data.senderDeviceId,
        type: data.type,
        body: data.body,
        encryptionVersion: data.encryptionVersion,
        status: 'SENT' as const,
        createdAt: nowIso,
        recipientUid: data.recipientUid,
      };

      // Relay to recipient devices and sender's other devices
      io.to(`user:${data.recipientUid}`).emit('message:new', message);
      socket.to(`user:${uid}`).emit('message:new', message);

      ack?.({ ok: true, serverMsgId: message.id, createdAt: nowIso });
    });

    socket.on('message:ack', (rawPayload: unknown) => {
      const parsed = AckBody.safeParse(rawPayload);
      if (!parsed.success) return;
      const { conversationId, messageIds, status, recipientUid } = parsed.data;
      const payload = {
        conversationId,
        messageIds,
        status,
        updatedBy: uid,
        at: new Date().toISOString(),
      };
      if (recipientUid) {
        io.to(`user:${recipientUid}`).emit('message:status', payload);
      }
    });

    socket.on('typing:start', (rawPayload: unknown) => {
      const parsed = TypingBody.safeParse(rawPayload);
      if (!parsed.success || !parsed.data.recipientUid) return;
      io.to(`user:${parsed.data.recipientUid}`).emit('typing:update', {
        conversationId: parsed.data.conversationId,
        userId: uid,
        isTyping: true,
      });
    });

    socket.on('typing:stop', (rawPayload: unknown) => {
      const parsed = TypingBody.safeParse(rawPayload);
      if (!parsed.success || !parsed.data.recipientUid) return;
      io.to(`user:${parsed.data.recipientUid}`).emit('typing:update', {
        conversationId: parsed.data.conversationId,
        userId: uid,
        isTyping: false,
      });
    });

    socket.on('disconnect', () => {
      const userSockets = onlineSockets.get(uid);
      if (!userSockets) return;
      userSockets.delete(socket.id);
      if (userSockets.size === 0) {
        onlineSockets.delete(uid);
        const nowIso = new Date().toISOString();
        lastSeenMap.set(uid, nowIso);
        io.emit('presence:update', {
          userId: uid,
          online: false,
          lastSeenAt: nowIso,
        });
      }
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, HOST, () => {
    console.log(`ChatMe server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start ChatMe server:', err);
  process.exit(1);
});
