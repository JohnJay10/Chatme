import * as SQLite from 'expo-sqlite';

export type LocalMessageStatus = 'PENDING' | 'SENT' | 'DELIVERED' | 'READ';

export interface LocalConversation {
  id: string;
  peerUserId: string;
  peerName: string;
  peerEmail: string;
  peerPhotoUrl: string | null;
  lastMessageText: string;
  lastMessageAt: string;
  unreadCount: number;
}

export interface LocalMessage {
  id: string;
  clientMsgId: string;
  conversationId: string;
  senderId: string;
  body: string;
  status: LocalMessageStatus;
  createdAt: string;
}

export interface LocalOutboxRow {
  clientMsgId: string;
  conversationId: string;
  body: string;
  attempts: number;
  nextRetryAt: number;
  createdAt: string;
}

export interface LocalContact {
  userId: string;
  displayName: string;
  email: string;
  about: string;
  photoUrl: string | null;
  online: number;
  lastSeenAt: string | null;
}

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('chatme_local.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS conversations (
          id TEXT PRIMARY KEY NOT NULL,
          peer_user_id TEXT NOT NULL,
          peer_name TEXT NOT NULL,
          peer_email TEXT NOT NULL,
          peer_photo_url TEXT,
          last_message_text TEXT DEFAULT '',
          last_message_at TEXT NOT NULL,
          unread_count INTEGER DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS messages (
          id TEXT PRIMARY KEY NOT NULL,
          client_msg_id TEXT UNIQUE NOT NULL,
          conversation_id TEXT NOT NULL,
          sender_id TEXT NOT NULL,
          body TEXT NOT NULL,
          status TEXT NOT NULL,
          created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_messages_conv_time
          ON messages (conversation_id, created_at ASC);

        CREATE TABLE IF NOT EXISTS outbox_queue (
          client_msg_id TEXT PRIMARY KEY NOT NULL,
          conversation_id TEXT NOT NULL,
          body TEXT NOT NULL,
          attempts INTEGER DEFAULT 0,
          next_retry_at INTEGER DEFAULT 0,
          created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS contacts (
          user_id TEXT PRIMARY KEY NOT NULL,
          display_name TEXT NOT NULL,
          email TEXT NOT NULL,
          about TEXT DEFAULT '',
          photo_url TEXT,
          online INTEGER DEFAULT 0,
          last_seen_at TEXT
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

export async function upsertConversation(conv: LocalConversation): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO conversations (id, peer_user_id, peer_name, peer_email, peer_photo_url, last_message_text, last_message_at, unread_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       peer_name = excluded.peer_name,
       peer_photo_url = excluded.peer_photo_url,
       last_message_text = excluded.last_message_text,
       last_message_at = excluded.last_message_at,
       unread_count = excluded.unread_count`,
    [
      conv.id,
      conv.peerUserId,
      conv.peerName,
      conv.peerEmail,
      conv.peerPhotoUrl,
      conv.lastMessageText,
      conv.lastMessageAt,
      conv.unreadCount,
    ],
  );
}

export async function listConversations(): Promise<LocalConversation[]> {
  const db = await getDb();
  return db.getAllAsync<LocalConversation>(
    `SELECT id, peer_user_id AS peerUserId, peer_name AS peerName, peer_email AS peerEmail,
            peer_photo_url AS peerPhotoUrl, last_message_text AS lastMessageText,
            last_message_at AS lastMessageAt, unread_count AS unreadCount
     FROM conversations
     ORDER BY last_message_at DESC`,
  );
}

export async function upsertMessage(msg: LocalMessage): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO messages (id, client_msg_id, conversation_id, sender_id, body, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(client_msg_id) DO UPDATE SET
       id = excluded.id,
       status = CASE
         WHEN messages.status = 'READ' THEN 'READ'
         WHEN messages.status = 'DELIVERED' AND excluded.status IN ('PENDING', 'SENT') THEN 'DELIVERED'
         WHEN messages.status = 'SENT' AND excluded.status = 'PENDING' THEN 'SENT'
         ELSE excluded.status
       END`,
    [msg.id, msg.clientMsgId, msg.conversationId, msg.senderId, msg.body, msg.status, msg.createdAt],
  );
}

export async function listMessagesForConversation(conversationId: string): Promise<LocalMessage[]> {
  const db = await getDb();
  return db.getAllAsync<LocalMessage>(
    `SELECT id, client_msg_id AS clientMsgId, conversation_id AS conversationId,
            sender_id AS senderId, body, status, created_at AS createdAt
     FROM messages
     WHERE conversation_id = ?
     ORDER BY created_at ASC`,
    [conversationId],
  );
}

export async function updateMessageStatusByIds(
  messageIds: string[],
  status: 'DELIVERED' | 'READ',
): Promise<void> {
  if (messageIds.length === 0) return;
  const db = await getDb();
  const placeholders = messageIds.map(() => '?').join(',');
  await db.runAsync(
    `UPDATE messages SET status = ? WHERE id IN (${placeholders})`,
    [status, ...messageIds],
  );
}

export async function enqueueLocalOutbox(row: LocalOutboxRow): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR IGNORE INTO outbox_queue (client_msg_id, conversation_id, body, attempts, next_retry_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [row.clientMsgId, row.conversationId, row.body, row.attempts, row.nextRetryAt, row.createdAt],
  );
}

export async function listReadyOutbox(nowMs = Date.now()): Promise<LocalOutboxRow[]> {
  const db = await getDb();
  return db.getAllAsync<LocalOutboxRow>(
    `SELECT client_msg_id AS clientMsgId, conversation_id AS conversationId, body,
            attempts, next_retry_at AS nextRetryAt, created_at AS createdAt
     FROM outbox_queue
     WHERE next_retry_at <= ?
     ORDER BY created_at ASC`,
    [nowMs],
  );
}

export async function removeFromOutbox(clientMsgId: string): Promise<void> {
  const db = await getDb();
  await db.runAsync(`DELETE FROM outbox_queue WHERE client_msg_id = ?`, [clientMsgId]);
}

export async function markOutboxRetry(clientMsgId: string, attempts: number, nextRetryAt: number): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `UPDATE outbox_queue SET attempts = ?, next_retry_at = ? WHERE client_msg_id = ?`,
    [attempts, nextRetryAt, clientMsgId],
  );
}

export async function upsertContact(contact: LocalContact): Promise<void> {
  const db = await getDb();
  await db.runAsync(
    `INSERT INTO contacts (user_id, display_name, email, about, photo_url, online, last_seen_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       display_name = excluded.display_name,
       about = excluded.about,
       photo_url = excluded.photo_url,
       online = excluded.online,
       last_seen_at = excluded.last_seen_at`,
    [
      contact.userId,
      contact.displayName,
      contact.email,
      contact.about,
      contact.photoUrl,
      contact.online,
      contact.lastSeenAt,
    ],
  );
}

export async function listContacts(): Promise<LocalContact[]> {
  const db = await getDb();
  return db.getAllAsync<LocalContact>(
    `SELECT user_id AS userId, display_name AS displayName, email, about,
            photo_url AS photoUrl, online, last_seen_at AS lastSeenAt
     FROM contacts
     ORDER BY display_name ASC`,
  );
}
