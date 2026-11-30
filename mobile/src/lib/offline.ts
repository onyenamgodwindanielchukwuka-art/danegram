import * as SQLite from 'expo-sqlite';

export type OfflineConversation = { id: string; title: string | null; is_group: boolean; created_at: string | null };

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
        CREATE TABLE IF NOT EXISTS cached_conversations (
          account_id TEXT NOT NULL,
          conversation_id TEXT NOT NULL,
          title TEXT,
          is_group INTEGER NOT NULL DEFAULT 0,
          created_at TEXT,
          cached_at INTEGER NOT NULL,
          PRIMARY KEY (account_id, conversation_id)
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

export async function clearAccountOfflineData(accountId: string) {
  if (!accountId) return;
  const db = await database();
  await db.withTransactionAsync(async () => { await db.runAsync('DELETE FROM cached_messages WHERE account_id = ?', accountId); await db.runAsync('DELETE FROM cached_conversations WHERE account_id = ?', accountId); });
}
