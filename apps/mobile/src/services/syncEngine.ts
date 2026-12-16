import NetInfo from '@react-native-community/netinfo';
import { io, type Socket } from 'socket.io-client';
import {
  enqueueLocalOutbox,
  listReadyOutbox,
  markOutboxRetry,
  removeFromOutbox,
  updateMessageStatusByIds,
  upsertConversation,
  upsertMessage,
  type LocalMessage,
} from '../db/sqlite';
import { getApiBaseUrl, getFreshFirebaseIdToken, getOrCreateDeviceKey } from './auth';

export function calculateBackoffDelayMs(attempts: number): number {
  const bounded = Math.max(0, Math.min(attempts, 8));
  return Math.min(1000 * Math.pow(2, bounded), 30000);
}

class SyncEngine {
  private socket: Socket | null = null;
  private isConnected = false;
  private isDraining = false;
  private listeners = new Set<() => void>();

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    for (const fn of this.listeners) fn();
  }

  public async start(): Promise<() => void> {
    await this.connectSocket();
    const unsubNet = NetInfo.addEventListener((state) => {
      if (state.isConnected) {
        void this.connectSocket();
        void this.drainOutbox();
      }
    });
    return () => {
      unsubNet();
      this.socket?.disconnect();
      this.socket = null;
      this.isConnected = false;
    };
  }

  private async connectSocket(): Promise<void> {
    if (this.socket?.connected) return;
    const token = await getFreshFirebaseIdToken();
    if (!token) return;
    const apiUrl = await getApiBaseUrl();

    this.socket = io(apiUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    this.socket.on('connect', () => {
      this.isConnected = true;
      void this.drainOutbox();
      void this.pullDeltaSync();
    });

    this.socket.on('disconnect', () => {
      this.isConnected = false;
    });

    this.socket.on('message:new', async (msg: LocalMessage) => {
      await upsertMessage({
        id: msg.id,
        clientMsgId: msg.clientMsgId,
        conversationId: msg.conversationId,
        senderId: msg.senderId,
        body: msg.body,
        status: 'DELIVERED',
        createdAt: msg.createdAt,
      });
      this.socket?.emit('message:ack', {
        conversationId: msg.conversationId,
        messageIds: [msg.id],
        status: 'DELIVERED',
      });
      this.notify();
    });

    this.socket.on(
      'message:status',
      async (payload: { messageIds: string[]; status: 'DELIVERED' | 'READ' }) => {
        await updateMessageStatusByIds(payload.messageIds, payload.status);
        this.notify();
      },
    );
  }

  public async sendMessageOfflineFirst(params: {
    conversationId: string;
    senderId: string;
    body: string;
  }): Promise<void> {
    const clientMsgId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const nowIso = new Date().toISOString();

    await upsertMessage({
      id: clientMsgId,
      clientMsgId,
      conversationId: params.conversationId,
      senderId: params.senderId,
      body: params.body,
      status: 'PENDING',
      createdAt: nowIso,
    });

    await enqueueLocalOutbox({
      clientMsgId,
      conversationId: params.conversationId,
      body: params.body,
      attempts: 0,
      nextRetryAt: 0,
      createdAt: nowIso,
    });

    this.notify();
    await this.drainOutbox();
  }

  public async drainOutbox(): Promise<void> {
    if (this.isDraining || !this.isConnected || !this.socket) return;
    this.isDraining = true;

    try {
      const deviceKey = await getOrCreateDeviceKey();
      const rows = await listReadyOutbox(Date.now());
      for (const row of rows) {
        const acked = await new Promise<boolean>((resolve) => {
          this.socket!.emit(
            'message:send',
            {
              clientMsgId: row.clientMsgId,
              conversationId: row.conversationId,
              senderDeviceId: deviceKey,
              type: 'TEXT',
              body: row.body,
              encryptionVersion: 0,
            },
            (res: { ok?: boolean; serverMsgId?: string }) => {
              if (res?.ok && res.serverMsgId) {
                void updateMessageStatusByIds([row.clientMsgId], 'DELIVERED' as 'DELIVERED').catch(
                  () => undefined,
                );
                resolve(true);
              } else {
                resolve(false);
              }
            },
          );
          setTimeout(() => resolve(false), 6000);
        });

        if (acked) {
          await removeFromOutbox(row.clientMsgId);
        } else {
          const nextAttempts = row.attempts + 1;
          await markOutboxRetry(
            row.clientMsgId,
            nextAttempts,
            Date.now() + calculateBackoffDelayMs(nextAttempts),
          );
          break;
        }
      }
      this.notify();
    } finally {
      this.isDraining = false;
    }
  }

  public async pullDeltaSync(): Promise<void> {
    const token = await getFreshFirebaseIdToken();
    if (!token) return;
    const apiUrl = await getApiBaseUrl();
    const res = await fetch(`${apiUrl}/api/v1/sync`, {
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => null);
    if (!res || !res.ok) return;

    const data = await res.json();
    for (const conv of data.conversations || []) {
      const other = conv.members?.[0]?.user;
      if (other) {
        await upsertConversation({
          id: conv.id,
          peerUserId: other.id,
          peerName: other.displayName,
          peerEmail: other.email,
          peerPhotoUrl: other.photoUrl || null,
          lastMessageText: '',
          lastMessageAt: conv.lastMessageAt || conv.updatedAt,
          unreadCount: 0,
        });
      }
    }
    for (const msg of data.messages || []) {
      await upsertMessage({
        id: msg.id,
        clientMsgId: msg.clientMsgId,
        conversationId: msg.conversationId,
        senderId: msg.senderId,
        body: msg.body || '',
        status: msg.deliveries?.[0]?.status || 'SENT',
        createdAt: msg.createdAt,
      });
    }
    this.notify();
  }

  public emitTyping(conversationId: string, isTyping: boolean): void {
    this.socket?.emit(isTyping ? 'typing:start' : 'typing:stop', { conversationId });
  }

  public markRead(conversationId: string, messageIds: string[]): void {
    if (messageIds.length === 0) return;
    this.socket?.emit('message:ack', {
      conversationId,
      messageIds,
      status: 'READ',
    });
  }
}

export const syncEngine = new SyncEngine();
