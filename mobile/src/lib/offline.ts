import * as SQLite from 'expo-sqlite';

export type OfflineConversation = { id: string; title: string | null; is_group: boolean; created_at: string | null };

export type PendingTextMessage = { clientMessageId: string; accountId: string; conversationId: string; senderId: string; content: string; createdAt: string; };

export type OfflineMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string | null;
  media_type: string | null;
  created_at: string | null;
  deleted_for_everyone_at?: string | null;
};

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;
async function database() {
  if (!databasePromise) {
    databasePromise = (async () => {
      const db = await SQLite.openDatabaseAsync('danegram-offline.db');
      await db.execAsync(`
        PRAGMA journal_mode = WAL;
        CREATE TABLE IF NOT EXISTS cached_messages (
          account_id TEXT NOT NULL,
          conversation_id TEXT NOT NULL,
          message_id TEXT NOT NULL,
          sender_id TEXT NOT NULL,
          content TEXT,
          media_type TEXT,
          created_at TEXT,
          deleted_for_everyone_at TEXT,
          cached_at INTEGER NOT NULL,
          PRIMARY KEY (account_id, conversation_id, message_id)
        );
        CREATE INDEX IF NOT EXISTS cached_messages_recent
          ON cached_messages(account_id, conversation_id, created_at);
        CREATE TABLE IF NOT EXISTS pending_text_messages (
          client_message_id TEXT PRIMARY KEY,
          account_id TEXT NOT NULL,
          conversation_id TEXT NOT NULL,
          sender_id TEXT NOT NULL,
          content TEXT NOT NULL,
          created_at TEXT NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          last_error TEXT
        );
        CREATE INDEX IF NOT EXISTS pending_text_messages_account_created
          ON pending_text_messages(account_id, created_at);
        CREATE TABLE IF NOT EXISTS cached_conversations (
          account_id TEXT NOT NULL,
          conversation_id TEXT NOT NULL,
          title TEXT,
          is_group INTEGER NOT NULL DEFAULT 0,
          created_at TEXT,
          cached_at INTEGER NOT NULL,
          PRIMARY KEY (account_id, conversation_id)
        );
        CREATE TABLE IF NOT EXISTS cached_records (
          account_id TEXT NOT NULL,
          record_key TEXT NOT NULL,
          payload TEXT NOT NULL,
          cached_at INTEGER NOT NULL,
          PRIMARY KEY (account_id, record_key)
        );
      `);
      return db;
    })().catch((error) => { databasePromise = null; throw error; });
  }
  return databasePromise;
}

export async function saveConversationSnapshot(
  accountId: string,
  conversationId: string,
  messages: OfflineMessage[],
) {
  if (!accountId || !conversationId) return;
  const db = await database();
  const safe = messages.slice(-200);
  await db.withTransactionAsync(async () => {
    for (const message of safe) {
      // Deliberately persist text and safe metadata only. Never store attachment
      // URLs, signed storage paths, voice-note URLs, or call media.
      await db.runAsync(
        `INSERT OR REPLACE INTO cached_messages
         (account_id, conversation_id, message_id, sender_id, content, media_type,
          created_at, deleted_for_everyone_at, cached_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        accountId, conversationId, message.id, message.sender_id,
        message.deleted_for_everyone_at ? 'This message was deleted' : message.content,
        message.media_type, message.created_at, message.deleted_for_everyone_at ?? null,
        Date.now(),
      );
    }
    await db.runAsync(
      `DELETE FROM cached_messages WHERE account_id = ? AND conversation_id = ?
       AND message_id NOT IN (
         SELECT message_id FROM cached_messages
         WHERE account_id = ? AND conversation_id = ?
         ORDER BY created_at DESC LIMIT 200
       )`,
      accountId, conversationId, accountId, conversationId,
    );
  });
}

export async function readConversationSnapshot(accountId: string, conversationId: string) {
  const db = await database();
  return db.getAllAsync<OfflineMessage>(
    `SELECT message_id AS id, conversation_id, sender_id, content, media_type,
            created_at, deleted_for_everyone_at
     FROM cached_messages
     WHERE account_id = ? AND conversation_id = ?
     ORDER BY created_at ASC LIMIT 200`,
    accountId, conversationId,
  );
}

export async function saveConversationList(accountId: string, conversations: OfflineConversation[]) {
  if (!accountId) return;
  const db = await database();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM cached_conversations WHERE account_id = ?', accountId);
    for (const item of conversations) {
      await db.runAsync(
        `INSERT OR REPLACE INTO cached_conversations
         (account_id, conversation_id, title, is_group, created_at, cached_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        accountId, item.id, item.title, item.is_group ? 1 : 0, item.created_at, Date.now(),
      );
    }
  });
}

export async function readConversationList(accountId: string) {
  const db = await database();
  return db.getAllAsync<OfflineConversation>(
    `SELECT conversation_id AS id, title, is_group, created_at
     FROM cached_conversations WHERE account_id = ?
     ORDER BY created_at DESC LIMIT 200`,
    accountId,
  );
}

export function createClientMessageId() {
  // UUID v4 shape generated locally; server uniqueness makes retries idempotent.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export async function enqueueTextMessage(message: PendingTextMessage) {
  if (!message.accountId || !message.conversationId || !message.senderId || !message.content.trim()) {
    throw new Error('A signed-in account, conversation and message text are required.');
  }
  const db = await database();
  await db.runAsync(
    `INSERT OR IGNORE INTO pending_text_messages
     (client_message_id, account_id, conversation_id, sender_id, content, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    message.clientMessageId, message.accountId, message.conversationId,
    message.senderId, message.content.trim(), message.createdAt,
  );
}

export async function readPendingTextMessages(accountId: string) {
  const db = await database();
  return db.getAllAsync<PendingTextMessage & { attempts: number }>(
    `SELECT client_message_id AS clientMessageId, account_id AS accountId,
            conversation_id AS conversationId, sender_id AS senderId,
            content, created_at AS createdAt, attempts
     FROM pending_text_messages WHERE account_id = ?
     ORDER BY created_at ASC LIMIT 100`,
    accountId,
  );
}

export async function markPendingTextAttempt(clientMessageId: string, error: string | null) {
  const db = await database();
  await db.runAsync(
    'UPDATE pending_text_messages SET attempts = attempts + 1, last_error = ? WHERE client_message_id = ?',
    error, clientMessageId,
  );
}

export async function removePendingTextMessage(accountId: string, clientMessageId: string) {
  const db = await database();
  await db.runAsync(
    'DELETE FROM pending_text_messages WHERE account_id = ? AND client_message_id = ?',
    accountId, clientMessageId,
  );
}

export async function clearAccountOfflineData(accountId: string) {
  if (!accountId) return;
  const db = await database();
  await db.withTransactionAsync(async () => { await db.runAsync('DELETE FROM cached_messages WHERE account_id = ?', accountId); await db.runAsync('DELETE FROM cached_conversations WHERE account_id = ?', accountId); await db.runAsync('DELETE FROM cached_records WHERE account_id = ?', accountId); await db.runAsync('DELETE FROM pending_text_messages WHERE account_id = ?', accountId); });
}

export async function saveOfflineRecord<T>(accountId: string, recordKey: string, value: T) {
  if (!accountId || !recordKey) return;
  const db = await database();
  await db.runAsync(
    `INSERT OR REPLACE INTO cached_records (account_id, record_key, payload, cached_at)
     VALUES (?, ?, ?, ?)`,
    accountId, recordKey, JSON.stringify(value), Date.now(),
  );
}

export async function readOfflineRecord<T>(accountId: string, recordKey: string): Promise<T | null> {
  if (!accountId || !recordKey) return null;
  const db = await database();
  const row = await db.getFirstAsync<{ payload: string }>(
    'SELECT payload FROM cached_records WHERE account_id = ? AND record_key = ?',
    accountId, recordKey,
  );
  if (!row?.payload) return null;
  try { return JSON.parse(row.payload) as T; } catch { return null; }
}
