import { createAdapter } from '@socket.io/redis-adapter';
import type http from 'node:http';
import { Server } from 'socket.io';
import { z } from 'zod';
import { verifyFirebaseToken } from '../config/firebase.js';
import { prisma } from '../config/prisma.js';
import { redis, redisPub, redisSub } from '../config/redis.js';
import { allowedOrigins } from '../config/env.js';
import { sendOfflineMessagePush } from '../services/push.js';

const SendMessageSchema = z.object({
  clientMsgId: z.string().min(1).max(128),
  conversationId: z.string().uuid(),
  senderDeviceId: z.string().min(1).max(128),
  type: z.literal('TEXT'),
  body: z.string().trim().min(1).max(4000),
  encryptionVersion: z.literal(0),
});

const AckSchema = z.object({
  conversationId: z.string().uuid(),
  messageIds: z.array(z.string().uuid()).min(1).max(100),
  status: z.enum(['DELIVERED', 'READ']),
});

const TypingSchema = z.object({
  conversationId: z.string().uuid(),
});

const PRESENCE_TTL_SECONDS = 45;

export function attachSocketServer(httpServer: http.Server): Server {
  const io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
    adapter: createAdapter(redisPub, redisSub),
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== 'string' || !token) {
        return next(new Error('Missing Firebase ID token'));
      }
      const decoded = await verifyFirebaseToken(token);
      const user = await prisma.user.findUnique({
        where: { firebaseUid: decoded.uid },
        select: { id: true, displayName: true, isBanned: true },
      });
      if (!user || user.isBanned) {
        return next(new Error('User not found or suspended'));
      }
      socket.data.userId = user.id;
      socket.data.displayName = user.displayName;
      next();
    } catch (err) {
      next(new Error(err instanceof Error ? err.message : 'Socket auth failed'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = String(socket.data.userId);
    const displayName = String(socket.data.displayName);

    socket.join(`user:${userId}`);
    await redis.set(`presence:${userId}`, '1', 'EX', PRESENCE_TTL_SECONDS);
    io.emit('presence:update', {
      userId,
      online: true,
      lastSeenAt: new Date().toISOString(),
    });

    socket.on('presence:ping', async () => {
      await redis.set(`presence:${userId}`, '1', 'EX', PRESENCE_TTL_SECONDS);
    });

    socket.on('message:send', async (rawPayload: unknown, ack?: (res: unknown) => void) => {
      try {
        const parsed = SendMessageSchema.safeParse(rawPayload);
        if (!parsed.success) {
          ack?.({ ok: false, error: 'Invalid message payload' });
          return;
        }
        const data = parsed.data;

        const membership = await prisma.conversationMember.findUnique({
          where: {
            conversationId_userId: {
              conversationId: data.conversationId,
              userId,
            },
          },
        });
        if (!membership) {
          ack?.({ ok: false, error: 'Not a member of this conversation' });
          return;
        }

        // Idempotency check for offline queue retries
        const existing = await prisma.message.findUnique({
          where: {
            senderDeviceId_clientMsgId: {
              senderDeviceId: data.senderDeviceId,
              clientMsgId: data.clientMsgId,
            },
          },
        });

        if (existing) {
          ack?.({
            ok: true,
            serverMsgId: existing.id,
            seq: existing.seq.toString(),
            createdAt: existing.createdAt.toISOString(),
          });
          return;
        }

        const otherMembers = await prisma.conversationMember.findMany({
          where: {
            conversationId: data.conversationId,
            userId: { not: userId },
          },
          select: { userId: true },
        });

        const seqCounter = await redis.incr(`conv:seq:${data.conversationId}`);

        const created = await prisma.$transaction(async (tx) => {
          const msg = await tx.message.create({
            data: {
              conversationId: data.conversationId,
              seq: BigInt(seqCounter),
              senderId: userId,
              senderDeviceId: data.senderDeviceId,
              clientMsgId: data.clientMsgId,
              type: data.type,
              body: data.body,
              encryptionVersion: data.encryptionVersion,
            },
          });

          await tx.conversation.update({
            where: { id: data.conversationId },
            data: { lastMessageAt: msg.createdAt },
          });

          for (const member of otherMembers) {
            await tx.messageDelivery.create({
              data: {
                messageId: msg.id,
                recipientUserId: member.userId,
                recipientDeviceId: 'primary',
                status: 'SENT',
              },
            });
          }

          return msg;
        });

        const outbound = {
          id: created.id,
          clientMsgId: created.clientMsgId,
          conversationId: created.conversationId,
          seq: created.seq.toString(),
          senderId: created.senderId,
          senderDeviceId: created.senderDeviceId,
          type: created.type,
          body: created.body,
          encryptionVersion: created.encryptionVersion,
          status: 'SENT',
          createdAt: created.createdAt.toISOString(),
        };

        for (const member of otherMembers) {
          io.to(`user:${member.userId}`).emit('message:new', outbound);
          const isOnline = await redis.get(`presence:${member.userId}`);
          if (!isOnline) {
            void sendOfflineMessagePush({
              recipientUserId: member.userId,
              senderName: displayName,
              conversationId: data.conversationId,
              messageId: created.id,
              previewText: data.body,
            });
          }
        }

        ack?.({
          ok: true,
          serverMsgId: created.id,
          seq: created.seq.toString(),
          createdAt: created.createdAt.toISOString(),
        });
      } catch (err) {
        ack?.({
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to persist message',
        });
      }
    });

    socket.on('message:ack', async (rawPayload: unknown) => {
      const parsed = AckSchema.safeParse(rawPayload);
      if (!parsed.success) return;

      const { conversationId, messageIds, status } = parsed.data;
      const now = new Date();

      await prisma.messageDelivery.updateMany({
        where: {
          messageId: { in: messageIds },
          recipientUserId: userId,
        },
        data: {
          status,
          ...(status === 'DELIVERED' ? { deliveredAt: now } : { deliveredAt: now, readAt: now }),
        },
      });

      const members = await prisma.conversationMember.findMany({
        where: { conversationId, userId: { not: userId } },
        select: { userId: true },
      });

      for (const m of members) {
        io.to(`user:${m.userId}`).emit('message:status', {
          conversationId,
          messageIds,
          status,
          updatedBy: userId,
          at: now.toISOString(),
        });
      }
    });

    socket.on('typing:start', async (rawPayload: unknown) => {
      const parsed = TypingSchema.safeParse(rawPayload);
      if (!parsed.success) return;
      const members = await prisma.conversationMember.findMany({
        where: { conversationId: parsed.data.conversationId, userId: { not: userId } },
        select: { userId: true },
      });
      for (const m of members) {
        io.to(`user:${m.userId}`).emit('typing:update', {
          conversationId: parsed.data.conversationId,
          userId,
          isTyping: true,
        });
      }
    });

    socket.on('typing:stop', async (rawPayload: unknown) => {
      const parsed = TypingSchema.safeParse(rawPayload);
      if (!parsed.success) return;
      const members = await prisma.conversationMember.findMany({
        where: { conversationId: parsed.data.conversationId, userId: { not: userId } },
        select: { userId: true },
      });
      for (const m of members) {
        io.to(`user:${m.userId}`).emit('typing:update', {
          conversationId: parsed.data.conversationId,
          userId,
          isTyping: false,
        });
      }
    });

    socket.on('disconnect', async () => {
      const now = new Date();
      await redis.del(`presence:${userId}`);
      await prisma.user.update({
        where: { id: userId },
        data: { lastSeenAt: now },
      });
      io.emit('presence:update', {
        userId,
        online: false,
        lastSeenAt: now.toISOString(),
      });
    });
  });

  return io;
}
