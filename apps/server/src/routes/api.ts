import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { verifyFirebaseToken } from '../config/firebase.js';
import { prisma } from '../config/prisma.js';
import { redis } from '../config/redis.js';
import {
  extractBearerToken,
  requireFirebaseUser,
  type AuthenticatedRequest,
} from '../middleware/auth.js';

export const EMAIL_HASH_PEPPER = 'chatme_biroblue_contact_v1';

export function computeEmailHash(rawEmail: string): string {
  const normalized = rawEmail.trim().toLowerCase();
  return crypto
    .createHash('sha256')
    .update(`${EMAIL_HASH_PEPPER}:${normalized}`)
    .digest('hex');
}

export function makeDirectPairKey(userIdA: string, userIdB: string): string {
  if (!userIdA || !userIdB || userIdA === userIdB) {
    throw new Error('Direct pair requires two distinct user IDs.');
  }
  return userIdA < userIdB ? `${userIdA}:${userIdB}` : `${userIdB}:${userIdA}`;
}

export function parseSinceCursor(raw: unknown): Date {
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return new Date(parsed);
  }
  return new Date(0);
}

const SessionBodySchema = z.object({
  deviceKey: z.string().min(1).max(128),
  deviceName: z.string().trim().min(1).max(80),
  platform: z.enum(['ANDROID', 'IOS', 'WEB']),
  fcmToken: z.string().max(512).optional(),
});

const ProfilePatchSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  about: z.string().trim().max(160).optional(),
  photoUrl: z.string().trim().max(1024).optional(),
  privacySettings: z
    .object({
      lastSeen: z.enum(['everyone', 'contacts', 'nobody']),
      readReceipts: z.boolean(),
    })
    .optional(),
});

const ContactSyncSchema = z.object({
  emailHashes: z.array(z.string().regex(/^[a-f0-9]{64}$/)).min(1).max(200),
});

const DirectConvSchema = z.object({
  peerUserId: z.string().uuid(),
});

export const apiRouter = Router();

apiRouter.post('/auth/session', async (req, res) => {
  try {
    const token = extractBearerToken(req.headers.authorization);
    if (!token) {
      res.status(401).json({ error: 'Missing Authorization Bearer Firebase ID token' });
      return;
    }

    const parsed = SessionBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid device registration payload' });
      return;
    }

    const decoded = await verifyFirebaseToken(token);
    const emailHash = computeEmailHash(decoded.email);
    const defaultName = decoded.name?.trim() || decoded.email.split('@')[0] || 'ChatMe User';

    const user = await prisma.user.upsert({
      where: { firebaseUid: decoded.uid },
      create: {
        firebaseUid: decoded.uid,
        email: decoded.email,
        emailHash,
        displayName: defaultName.slice(0, 80),
        photoUrl: decoded.picture ?? null,
        lastSeenAt: new Date(),
      },
      update: {
        email: decoded.email,
        emailHash,
        lastSeenAt: new Date(),
      },
    });

    const device = await prisma.device.upsert({
      where: { deviceKey: parsed.data.deviceKey },
      create: {
        userId: user.id,
        deviceKey: parsed.data.deviceKey,
        deviceName: parsed.data.deviceName,
        platform: parsed.data.platform,
        fcmToken: parsed.data.fcmToken ?? null,
        isPrimary: true,
      },
      update: {
        userId: user.id,
        deviceName: parsed.data.deviceName,
        fcmToken: parsed.data.fcmToken ?? undefined,
        lastActiveAt: new Date(),
        revokedAt: null,
      },
    });

    res.json({ user, device });
  } catch (err) {
    res.status(401).json({ error: err instanceof Error ? err.message : 'Auth failed' });
  }
});

apiRouter.get('/users/me', requireFirebaseUser, async (req: AuthenticatedRequest, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
  res.json({ user });
});

apiRouter.patch('/users/me', requireFirebaseUser, async (req: AuthenticatedRequest, res) => {
  const parsed = ProfilePatchSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile update payload' });
    return;
  }

  const updated = await prisma.user.update({
    where: { id: req.user!.id },
    data: {
      ...(parsed.data.displayName ? { displayName: parsed.data.displayName } : {}),
      ...(parsed.data.about !== undefined ? { about: parsed.data.about } : {}),
      ...(parsed.data.photoUrl !== undefined ? { photoUrl: parsed.data.photoUrl } : {}),
      ...(parsed.data.privacySettings ? { privacySettings: parsed.data.privacySettings } : {}),
    },
  });

  res.json({ user: updated });
});

apiRouter.put('/devices/me/push-token', requireFirebaseUser, async (req: AuthenticatedRequest, res) => {
  const body = z
    .object({
      deviceKey: z.string().min(1).max(128),
      fcmToken: z.string().min(1).max(512),
    })
    .safeParse(req.body);

  if (!body.success) {
    res.status(400).json({ error: 'Invalid push token payload' });
    return;
  }

  await prisma.device.updateMany({
    where: { userId: req.user!.id, deviceKey: body.data.deviceKey },
    data: { fcmToken: body.data.fcmToken, lastActiveAt: new Date() },
  });

  res.json({ ok: true });
});

apiRouter.post('/contacts/sync', requireFirebaseUser, async (req: AuthenticatedRequest, res) => {
  const parsed = ContactSyncSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid contact hash list' });
    return;
  }

  const matches = await prisma.user.findMany({
    where: {
      emailHash: { in: parsed.data.emailHashes },
      id: { not: req.user!.id },
      isBanned: false,
    },
    select: {
      id: true,
      displayName: true,
      email: true,
      about: true,
      photoUrl: true,
      lastSeenAt: true,
    },
  });

  const presencePipeline = redis.pipeline();
  for (const m of matches) {
    presencePipeline.get(`presence:${m.id}`);
  }
  const presenceResults = await presencePipeline.exec();

  const contacts = matches.map((m, idx) => ({
    ...m,
    online: Boolean(presenceResults?.[idx]?.[1]),
  }));

  res.json({ contacts });
});

apiRouter.post('/conversations/direct', requireFirebaseUser, async (req: AuthenticatedRequest, res) => {
  const parsed = DirectConvSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid peer user ID' });
    return;
  }

  if (parsed.data.peerUserId === req.user!.id) {
    res.status(400).json({ error: 'Cannot create direct conversation with yourself' });
    return;
  }

  const pairKey = makeDirectPairKey(req.user!.id, parsed.data.peerUserId);

  let conv = await prisma.conversation.findUnique({
    where: { directPairKey: pairKey },
    include: { members: true },
  });

  if (!conv) {
    conv = await prisma.conversation.create({
      data: {
        type: 'DIRECT',
        directPairKey: pairKey,
        createdById: req.user!.id,
        members: {
          create: [
            { userId: req.user!.id, role: 'MEMBER' },
            { userId: parsed.data.peerUserId, role: 'MEMBER' },
          ],
        },
      },
      include: { members: true },
    });
  }

  res.json({ conversation: conv });
});

apiRouter.get('/sync', requireFirebaseUser, async (req: AuthenticatedRequest, res) => {
  const since = parseSinceCursor(req.query.since);
  const userId = req.user!.id;

  const memberships = await prisma.conversationMember.findMany({
    where: { userId },
    include: {
      conversation: {
        include: {
          members: {
            include: {
              user: {
                select: {
                  id: true,
                  displayName: true,
                  email: true,
                  photoUrl: true,
                  lastSeenAt: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const convIds = memberships.map((m) => m.conversationId);

  const messages = convIds.length
    ? await prisma.message.findMany({
        where: {
          conversationId: { in: convIds },
          createdAt: { gt: since },
        },
        include: {
          deliveries: true,
        },
        orderBy: [{ conversationId: 'asc' }, { seq: 'asc' }],
        take: 250,
      })
    : [];

  res.json({
    syncedAt: new Date().toISOString(),
    conversations: memberships.map((m) => m.conversation),
    messages: messages.map((msg) => ({
      ...msg,
      seq: msg.seq.toString(),
    })),
  });
});
