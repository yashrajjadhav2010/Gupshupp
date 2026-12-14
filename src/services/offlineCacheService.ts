import {
  BlinkStory,
  BlockedUser,
  Chat,
  FollowRelation,
  FollowRequest,
  Message,
  MessageRequest,
  NotificationItem,
  SparkPost,
  UserProfile,
} from '../types';

const DB_NAME = 'gupshup_offline_cache_v1';
const DB_VERSION = 1;

const STORE_SNAPSHOTS = 'snapshots';
const STORE_MESSAGES = 'messages';
const STORE_CHAT_SYNC_META = 'chatSyncMeta';
const STORE_OUTBOX = 'outbox';

const MAX_CACHED_MESSAGES_PER_CHAT = 1000;

export interface WorkspaceCacheSnapshot {
  userId: string;
  currentUser: UserProfile | null;
  users: UserProfile[];
  chats: Chat[];
  messageRequests: MessageRequest[];
  notifications: NotificationItem[];
  sparks: SparkPost[];
  blinks: BlinkStory[];
  follows: FollowRelation[];
  followRequests: FollowRequest[];
  blockedUsers: BlockedUser[];
  updatedAt: string;
}

export interface ChatSyncMeta {
  userId: string;
  chatId: string;
  latestMessageAt: string | null;
  oldestMessageAt: string | null;
  lastSyncedAt: string | null;
  hasMoreOnServer: boolean;
}

export interface CachedMessageRecord extends Message {
  __cacheUserId: string;
}

export interface OutboxQueueItem {
  userId: string;
  localId: string;
  chatId: string;
  payload: Record<string, any>;
  optimisticMessage: Message;
  createdAt: string;
  attempts: number;
}

export interface OfflineCacheStats {
  cachedMessagesCount: number;
  cachedChatsCount: number;
  pendingOutboxCount: number;
  estimatedSizeBytes: number;
  lastSyncedAt: string | null;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function isIndexedDbAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && 'indexedDB' in window && Boolean(window.indexedDB);
  } catch {
    return false;
  }
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (!isIndexedDbAvailable()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
          db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'userId' });
        }
        if (!db.objectStoreNames.contains(STORE_MESSAGES)) {
          const msgStore = db.createObjectStore(STORE_MESSAGES, {
            keyPath: ['__cacheUserId', 'id'],
          });
          msgStore.createIndex('by_user', '__cacheUserId', { unique: false });
          msgStore.createIndex('by_user_chat', ['__cacheUserId', 'chat_id'], { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_CHAT_SYNC_META)) {
          const metaStore = db.createObjectStore(STORE_CHAT_SYNC_META, {
            keyPath: ['userId', 'chatId'],
          });
          metaStore.createIndex('by_user', 'userId', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
          const outboxStore = db.createObjectStore(STORE_OUTBOX, {
            keyPath: ['userId', 'localId'],
          });
          outboxStore.createIndex('by_user', 'userId', { unique: false });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          dbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}

function stripCacheField(rec: CachedMessageRecord): Message {
  const { __cacheUserId: _ignored, ...msg } = rec;
  return msg;
}

export async function saveWorkspaceSnapshot(snapshot: WorkspaceCacheSnapshot): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  try {
    const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
    tx.objectStore(STORE_SNAPSHOTS).put({
      ...snapshot,
      sparks: snapshot.sparks.slice(0, 50),
      notifications: snapshot.notifications.slice(0, 60),
      updatedAt: new Date().toISOString(),
    });
    await transactionDone(tx);
  } catch {
    // Ignore quota or storage errors
  }
}

export async function loadWorkspaceSnapshot(
  userId: string
): Promise<WorkspaceCacheSnapshot | null> {
  const db = await openCacheDb();
  if (!db || !userId) return null;
  try {
    const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
    const result = await requestToPromise(tx.objectStore(STORE_SNAPSHOTS).get(userId));
    return (result as WorkspaceCacheSnapshot) || null;
  } catch {
    return null;
  }
}

export async function putCachedMessages(userId: string, messages: Message[]): Promise<void> {
  const db = await openCacheDb();
  if (!db || !userId || messages.length === 0) return;
  try {
    const tx = db.transaction(STORE_MESSAGES, 'readwrite');
    const store = tx.objectStore(STORE_MESSAGES);
    for (const msg of messages) {
      if (!msg?.id || !msg?.chat_id) continue;
      store.put({
        ...msg,
        __cacheUserId: userId,
      } as CachedMessageRecord);
    }
    await transactionDone(tx);

    // Prune per chat gently if a chat grows beyond MAX_CACHED_MESSAGES_PER_CHAT
    const touchedChats = Array.from(new Set(messages.map((m) => m.chat_id).filter(Boolean)));
    for (const chatId of touchedChats) {
      await pruneChatCacheIfNeeded(db, userId, chatId);
    }
  } catch {
    // Ignore storage quota errors
  }
}

async function pruneChatCacheIfNeeded(
  db: IDBDatabase,
  userId: string,
  chatId: string
): Promise<void> {
  try {
    const readTx = db.transaction(STORE_MESSAGES, 'readonly');
    const index = readTx.objectStore(STORE_MESSAGES).index('by_user_chat');
    const all = (await requestToPromise(
      index.getAll(IDBKeyRange.only([userId, chatId]))
    )) as CachedMessageRecord[];

    if (all.length <= MAX_CACHED_MESSAGES_PER_CHAT) return;

    all.sort(
      (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    const toRemove = all.slice(0, all.length - MAX_CACHED_MESSAGES_PER_CHAT);
    const writeTx = db.transaction(STORE_MESSAGES, 'readwrite');
    const store = writeTx.objectStore(STORE_MESSAGES);
    for (const oldRec of toRemove) {
      store.delete([userId, oldRec.id]);
    }
    await transactionDone(writeTx);
  } catch {
    // Best-effort pruning
  }
}

export async function deleteCachedMessage(userId: string, messageId: string): Promise<void> {
  const db = await openCacheDb();
  if (!db || !userId || !messageId) return;
  try {
    const tx = db.transaction(STORE_MESSAGES, 'readwrite');
    tx.objectStore(STORE_MESSAGES).delete([userId, messageId]);
    await transactionDone(tx);
  } catch {
    // Ignore
  }
}

export async function getCachedChatMessages(userId: string, chatId: string): Promise<Message[]> {
  const db = await openCacheDb();
  if (!db || !userId || !chatId) return [];
  try {
    const tx = db.transaction(STORE_MESSAGES, 'readonly');
    const index = tx.objectStore(STORE_MESSAGES).index('by_user_chat');
    const rows = (await requestToPromise(
      index.getAll(IDBKeyRange.only([userId, chatId]))
    )) as CachedMessageRecord[];
    return rows
      .map(stripCacheField)
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  } catch {
    return [];
  }
}

export async function getAllCachedMessagesGrouped(
  userId: string
): Promise<Record<string, Message[]>> {
  const db = await openCacheDb();
  if (!db || !userId) return {};
  try {
    const tx = db.transaction(STORE_MESSAGES, 'readonly');
    const index = tx.objectStore(STORE_MESSAGES).index('by_user');
    const rows = (await requestToPromise(
      index.getAll(IDBKeyRange.only(userId))
    )) as CachedMessageRecord[];

    const grouped: Record<string, Message[]> = {};
    for (const rec of rows) {
      const msg = stripCacheField(rec);
      if (!grouped[msg.chat_id]) grouped[msg.chat_id] = [];
      grouped[msg.chat_id].push(msg);
    }
    for (const cid of Object.keys(grouped)) {
      grouped[cid].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    }
    return grouped;
  } catch {
    return {};
  }
}

export async function getChatSyncMeta(
  userId: string,
  chatId: string
): Promise<ChatSyncMeta | null> {
  const db = await openCacheDb();
  if (!db || !userId || !chatId) return null;
  try {
    const tx = db.transaction(STORE_CHAT_SYNC_META, 'readonly');
    const res = await requestToPromise(
      tx.objectStore(STORE_CHAT_SYNC_META).get([userId, chatId])
    );
    return (res as ChatSyncMeta) || null;
  } catch {
    return null;
  }
}

export async function getAllChatSyncMeta(userId: string): Promise<Record<string, ChatSyncMeta>> {
  const db = await openCacheDb();
  if (!db || !userId) return {};
  try {
    const tx = db.transaction(STORE_CHAT_SYNC_META, 'readonly');
    const index = tx.objectStore(STORE_CHAT_SYNC_META).index('by_user');
    const rows = (await requestToPromise(
      index.getAll(IDBKeyRange.only(userId))
    )) as ChatSyncMeta[];
    const map: Record<string, ChatSyncMeta> = {};
    for (const row of rows) {
      map[row.chatId] = row;
    }
    return map;
  } catch {
    return {};
  }
}

export async function saveChatSyncMeta(meta: ChatSyncMeta): Promise<void> {
  const db = await openCacheDb();
  if (!db || !meta.userId || !meta.chatId) return;
  try {
    const tx = db.transaction(STORE_CHAT_SYNC_META, 'readwrite');
    tx.objectStore(STORE_CHAT_SYNC_META).put(meta);
    await transactionDone(tx);
  } catch {
    // Ignore
  }
}

export async function enqueueOutboxMessage(item: OutboxQueueItem): Promise<void> {
  const db = await openCacheDb();
  if (!db || !item.userId || !item.localId) return;
  try {
    const tx = db.transaction(STORE_OUTBOX, 'readwrite');
    tx.objectStore(STORE_OUTBOX).put(item);
    await transactionDone(tx);
  } catch {
    // Ignore
  }
}

export async function getOutboxMessages(userId: string): Promise<OutboxQueueItem[]> {
  const db = await openCacheDb();
  if (!db || !userId) return [];
  try {
    const tx = db.transaction(STORE_OUTBOX, 'readonly');
    const index = tx.objectStore(STORE_OUTBOX).index('by_user');
    const rows = (await requestToPromise(
      index.getAll(IDBKeyRange.only(userId))
    )) as OutboxQueueItem[];
    return rows.sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
  } catch {
    return [];
  }
}

export async function removeOutboxMessage(userId: string, localId: string): Promise<void> {
  const db = await openCacheDb();
  if (!db || !userId || !localId) return;
  try {
    const tx = db.transaction(STORE_OUTBOX, 'readwrite');
    tx.objectStore(STORE_OUTBOX).delete([userId, localId]);
    await transactionDone(tx);
  } catch {
    // Ignore
  }
}

export async function getOfflineCacheStats(userId: string): Promise<OfflineCacheStats> {
  const db = await openCacheDb();
  if (!db || !userId) {
    return {
      cachedMessagesCount: 0,
      cachedChatsCount: 0,
      pendingOutboxCount: 0,
      estimatedSizeBytes: 0,
      lastSyncedAt: null,
    };
  }
  try {
    const tx = db.transaction(
      [STORE_SNAPSHOTS, STORE_MESSAGES, STORE_OUTBOX],
      'readonly'
    );
    const snapshotReq = tx.objectStore(STORE_SNAPSHOTS).get(userId);
    const msgsReq = tx
      .objectStore(STORE_MESSAGES)
      .index('by_user')
      .getAll(IDBKeyRange.only(userId));
    const outboxReq = tx
      .objectStore(STORE_OUTBOX)
      .index('by_user')
      .getAll(IDBKeyRange.only(userId));

    const [snapshot, msgs, outbox] = await Promise.all([
      requestToPromise(snapshotReq) as Promise<WorkspaceCacheSnapshot | undefined>,
      requestToPromise(msgsReq) as Promise<CachedMessageRecord[]>,
      requestToPromise(outboxReq) as Promise<OutboxQueueItem[]>,
    ]);

    const chatIds = new Set<string>();
    for (const m of msgs) chatIds.add(m.chat_id);
    if (snapshot?.chats) {
      for (const c of snapshot.chats) chatIds.add(c.id);
    }

    let estimatedSizeBytes = 0;
    try {
      estimatedSizeBytes += snapshot ? new Blob([JSON.stringify(snapshot)]).size : 0;
      estimatedSizeBytes += msgs.length > 0 ? new Blob([JSON.stringify(msgs)]).size : 0;
      estimatedSizeBytes += outbox.length > 0 ? new Blob([JSON.stringify(outbox)]).size : 0;
    } catch {
      estimatedSizeBytes = msgs.length * 600 + (snapshot?.chats?.length || 0) * 500;
    }

    return {
      cachedMessagesCount: msgs.length,
      cachedChatsCount: chatIds.size,
      pendingOutboxCount: outbox.length,
      estimatedSizeBytes,
      lastSyncedAt: snapshot?.updatedAt || null,
    };
  } catch {
    return {
      cachedMessagesCount: 0,
      cachedChatsCount: 0,
      pendingOutboxCount: 0,
      estimatedSizeBytes: 0,
      lastSyncedAt: null,
    };
  }
}

export async function clearUserOfflineCache(userId: string): Promise<void> {
  const db = await openCacheDb();
  if (!db || !userId) return;
  try {
    const tx = db.transaction(
      [STORE_SNAPSHOTS, STORE_MESSAGES, STORE_CHAT_SYNC_META, STORE_OUTBOX],
      'readwrite'
    );
    tx.objectStore(STORE_SNAPSHOTS).delete(userId);

    const deleteByUserIndex = (storeName: string) =>
      new Promise<void>((resolve) => {
        const idx = tx.objectStore(storeName).index('by_user');
        const cursorReq = idx.openKeyCursor(IDBKeyRange.only(userId));
        cursorReq.onsuccess = () => {
          const cursor = cursorReq.result;
          if (cursor) {
            tx.objectStore(storeName).delete(cursor.primaryKey);
            cursor.continue();
          } else {
            resolve();
          }
        };
        cursorReq.onerror = () => resolve();
      });

    await Promise.all([
      deleteByUserIndex(STORE_MESSAGES),
      deleteByUserIndex(STORE_CHAT_SYNC_META),
      deleteByUserIndex(STORE_OUTBOX),
    ]);
    await transactionDone(tx);
  } catch {
    // Ignore
  }
}

export function formatBytesCompact(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(1)} MB`;
}
