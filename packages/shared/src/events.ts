import type { MessageDeliveryStatus, SendMessagePayload } from './schemas';

export interface ChatMessageRecord {
  id: string;
  clientMsgId: string;
  conversationId: string;
  senderId: string;
  senderDeviceId: string;
  type: 'TEXT';
  body: string;
  encryptionVersion: 0;
  status: MessageDeliveryStatus;
  createdAt: string;
  deliveredAt?: string;
  readAt?: string;
}

export interface SocketSendAck {
  ok: boolean;
  serverMsgId?: string;
  createdAt?: string;
  error?: string;
}

export interface ClientToServerEvents {
  'message:send': (payload: SendMessagePayload, ack: (res: SocketSendAck) => void) => void;
  'message:ack': (payload: {
    conversationId: string;
    messageIds: string[];
    status: 'DELIVERED' | 'READ';
  }) => void;
  'typing:start': (payload: { conversationId: string }) => void;
  'typing:stop': (payload: { conversationId: string }) => void;
  'presence:ping': () => void;
}

export interface ServerToClientEvents {
  'message:new': (message: ChatMessageRecord & { recipientUid: string }) => void;
  'message:status': (payload: {
    conversationId: string;
    messageIds: string[];
    status: 'DELIVERED' | 'READ';
    updatedBy: string;
    at: string;
  }) => void;
  'typing:update': (payload: {
    conversationId: string;
    userId: string;
    isTyping: boolean;
  }) => void;
  'presence:update': (payload: {
    userId: string;
    online: boolean;
    lastSeenAt: string;
  }) => void;
}
