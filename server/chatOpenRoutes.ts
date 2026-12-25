import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import type { Server as SocketIOServer } from 'socket.io';

export interface ServerChatOpenRecord {
  viewerUserId: string;
  chatId: string;
  targetUserId: string | null;
  targetName?: string;
  isGroup: boolean;
  openCount: number;
  lastOpenedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'chat_opens.json');
const MAX_STORED_RECORDS = 5000;

let memoryRecords: Map<string, ServerChatOpenRecord> | null = null;
let writeQueue: Promise<void> = Promise.resolve();
let supabaseWriteQueue: Promise<void> = Promise.resolve();

function cleanEnvValue(raw: string | undefined): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

function getSupabaseConfig(): { url: string; apiKey: string; authBearer: string } | null {
  const url = cleanEnvValue(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL).replace(
    /\/$/,
    ''
  );
  const anonKey = cleanEnvValue(
    process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_ANON_KEY
  );
  const serviceKey = cleanEnvValue(process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!url || (!anonKey && !serviceKey)) return null;
  return {
    url,
    apiKey: serviceKey || anonKey,
    authBearer: serviceKey || anonKey,
  };
}

function normalizeRecord(raw: Partial<ServerChatOpenRecord>): ServerChatOpenRecord | null {
  const viewerUserId = typeof raw.viewerUserId === 'string' ? raw.viewerUserId.trim().slice(0, 120) : '';
  const chatId = typeof raw.chatId === 'string' ? raw.chatId.trim().slice(0, 140) : '';
  if (!viewerUserId || !chatId) return null;

  const targetUserId =
    typeof raw.targetUserId === 'string' && raw.targetUserId.trim()
      ? raw.targetUserId.trim().slice(0, 120)
      : null;
  const targetName =
    typeof raw.targetName === 'string' && raw.targetName.trim()
      ? raw.targetName.trim().slice(0, 120)
      : undefined;
  const lastOpenedAt =
    typeof raw.lastOpenedAt === 'string' && !Number.isNaN(Date.parse(raw.lastOpenedAt))
      ? raw.lastOpenedAt
      : new Date().toISOString();
  const openCount =
    typeof raw.openCount === 'number' && Number.isFinite(raw.openCount) && raw.openCount >= 1
      ? Math.floor(raw.openCount)
      : 1;

  return {
    viewerUserId,
    chatId,
    targetUserId,
    ...(targetName ? { targetName } : {}),
    isGroup: Boolean(raw.isGroup),
    openCount,
    lastOpenedAt,
  };
}

function loadRecordsSync(): Map<string, ServerChatOpenRecord> {
  if (memoryRecords) return memoryRecords;
  const map = new Map<string, ServerChatOpenRecord>();
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const rec = normalizeRecord(item as Partial<ServerChatOpenRecord>);
          if (rec) {
            map.set(`${rec.viewerUserId}:${rec.chatId}`, rec);
          }
        }
      }
    }
  } catch {
    // start clean
  }
  memoryRecords = map;
  return memoryRecords;
}

function persistRecords(map: Map<string, ServerChatOpenRecord>): Promise<void> {
  memoryRecords = map;
  const list = Array.from(map.values())
    .sort((a, b) => new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime())
    .slice(0, MAX_STORED_RECORDS);
  const snapshot = JSON.stringify(list);
  writeQueue = writeQueue
    .then(async () => {
      await fsp.mkdir(DATA_DIR, { recursive: true });
      await fsp.writeFile(DATA_FILE, snapshot, 'utf8');
    })
    .catch(() => {
      // keep in-memory store intact
    });
  return writeQueue;
}

function mergeIntoMap(
  target: Map<string, ServerChatOpenRecord>,
  incoming: ServerChatOpenRecord[]
): void {
  for (const rec of incoming) {
    const key = `${rec.viewerUserId}:${rec.chatId}`;
    const existing = target.get(key);
    if (!existing) {
      target.set(key, { ...rec });
    } else {
      const recMs = new Date(rec.lastOpenedAt).getTime();
      const exMs = new Date(existing.lastOpenedAt).getTime();
      existing.openCount = Math.max(existing.openCount, rec.openCount);
      if (rec.targetUserId && !existing.targetUserId) existing.targetUserId = rec.targetUserId;
      if (rec.targetName && !existing.targetName) existing.targetName = rec.targetName;
      if (rec.isGroup) existing.isGroup = true;
      if (recMs > exMs) existing.lastOpenedAt = rec.lastOpenedAt;
    }
  }
}

async function fetchAllSupabaseChatOpens(): Promise<ServerChatOpenRecord[]> {
  const cfg = getSupabaseConfig();
  if (!cfg) return [];
  try {
    const res = await fetch(`${cfg.url}/rest/v1/users?select=id,vault_settings&limit=1000`, {
      headers: {
        apikey: cfg.apiKey,
        Authorization: `Bearer ${cfg.authBearer}`,
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) return [];
    const rows = (await res.json()) as Array<{
      id?: string;
      vault_settings?: { chatOpenStats?: Record<string, Partial<ServerChatOpenRecord>> } | null;
    }>;
    if (!Array.isArray(rows)) return [];
    const out: ServerChatOpenRecord[] = [];
    for (const row of rows) {
      const uid = typeof row.id === 'string' ? row.id.trim() : '';
      const stats = row.vault_settings?.chatOpenStats;
      if (!uid || !stats || typeof stats !== 'object') continue;
      for (const entry of Object.values(stats)) {
        if (!entry) continue;
        const rec = normalizeRecord({ ...entry, viewerUserId: uid });
        if (rec) out.push(rec);
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function incrementSupabaseUserChatOpen(
  incoming: ServerChatOpenRecord
): Promise<ServerChatOpenRecord | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  try {
    const getRes = await fetch(
      `${cfg.url}/rest/v1/users?id=eq.${encodeURIComponent(incoming.viewerUserId)}&select=vault_settings&limit=1`,
      {
        headers: {
          apikey: cfg.apiKey,
          Authorization: `Bearer ${cfg.authBearer}`,
        },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!getRes.ok) return null;
    const rows = (await getRes.json()) as Array<{
      vault_settings?: Record<string, unknown> | null;
    }>;
    if (!Array.isArray(rows) || rows.length === 0) return null;

    const currentVault =
      rows[0]?.vault_settings && typeof rows[0].vault_settings === 'object'
        ? rows[0].vault_settings
        : {};
    const currentStats =
      currentVault.chatOpenStats && typeof currentVault.chatOpenStats === 'object'
        ? (currentVault.chatOpenStats as Record<string, Partial<ServerChatOpenRecord>>)
        : {};
    const prev = currentStats[incoming.chatId];
    const prevCount =
      typeof prev?.openCount === 'number' && Number.isFinite(prev.openCount) ? prev.openCount : 0;

    const nextEntry: ServerChatOpenRecord = {
      viewerUserId: incoming.viewerUserId,
      chatId: incoming.chatId,
      targetUserId: incoming.targetUserId ?? prev?.targetUserId ?? null,
      targetName: incoming.targetName || prev?.targetName,
      isGroup: incoming.isGroup || Boolean(prev?.isGroup),
      openCount: Math.max(incoming.openCount, prevCount + 1),
      lastOpenedAt: incoming.lastOpenedAt,
    };

    const nextVault = {
      ...currentVault,
      chatOpenStats: {
        ...currentStats,
        [incoming.chatId]: {
          chatId: nextEntry.chatId,
          targetUserId: nextEntry.targetUserId,
          ...(nextEntry.targetName ? { targetName: nextEntry.targetName } : {}),
          isGroup: nextEntry.isGroup,
          openCount: nextEntry.openCount,
          lastOpenedAt: nextEntry.lastOpenedAt,
        },
      },
    };

    await fetch(
      `${cfg.url}/rest/v1/users?id=eq.${encodeURIComponent(incoming.viewerUserId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          apikey: cfg.apiKey,
          Authorization: `Bearer ${cfg.authBearer}`,
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          vault_settings: nextVault,
          updated_at: incoming.lastOpenedAt,
        }),
        signal: AbortSignal.timeout(4000),
      }
    );

    return nextEntry;
  } catch {
    return null;
  }
}

export function attachChatOpenRoutes(app: Express, io?: SocketIOServer): void {
  app.get('/api/chat-opens', async (_req: Request, res: Response) => {
    const localMap = new Map(loadRecordsSync());
    const remoteRecords = await fetchAllSupabaseChatOpens();
    mergeIntoMap(localMap, remoteRecords);
    if (localMap.size > loadRecordsSync().size) {
      void persistRecords(localMap);
    }
    const records = Array.from(localMap.values()).sort(
      (a, b) =>
        new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime() ||
        b.openCount - a.openCount
    );
    res.json({ records });
  });

  app.post('/api/chat-opens', async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const viewerUserId = String(body.viewerUserId || '').trim().slice(0, 120);
    const chatId = String(body.chatId || '').trim().slice(0, 140);
    if (!viewerUserId || !chatId) {
      res.status(400).json({ error: 'viewerUserId and chatId are required' });
      return;
    }

    const openedAt =
      typeof body.openedAt === 'string' && !Number.isNaN(Date.parse(body.openedAt))
        ? body.openedAt
        : new Date().toISOString();
    const targetUserId =
      typeof body.targetUserId === 'string' && body.targetUserId.trim()
        ? body.targetUserId.trim().slice(0, 120)
        : null;
    const targetName =
      typeof body.targetName === 'string' && body.targetName.trim()
        ? body.targetName.trim().slice(0, 120)
        : undefined;
    const isGroup = Boolean(body.isGroup);
    const hintCount =
      typeof body.openCountHint === 'number' && Number.isFinite(body.openCountHint)
        ? Math.floor(body.openCountHint)
        : 0;

    const map = new Map(loadRecordsSync());
    const key = `${viewerUserId}:${chatId}`;
    const existing = map.get(key);
    const nextRecord: ServerChatOpenRecord = {
      viewerUserId,
      chatId,
      targetUserId: targetUserId ?? existing?.targetUserId ?? null,
      ...(targetName || existing?.targetName
        ? { targetName: targetName || existing?.targetName }
        : {}),
      isGroup: isGroup || Boolean(existing?.isGroup),
      openCount: Math.max((existing?.openCount || 0) + 1, hintCount),
      lastOpenedAt: openedAt,
    };
    map.set(key, nextRecord);
    await persistRecords(map);

    supabaseWriteQueue = supabaseWriteQueue
      .then(async () => {
        const synced = await incrementSupabaseUserChatOpen(nextRecord);
        if (synced) {
          const latest = new Map(loadRecordsSync());
          mergeIntoMap(latest, [synced]);
          await persistRecords(latest);
        }
      })
      .catch(() => {
        // ignore background sync failures
      });

    io?.emit('chat-opens:updated', { viewerUserId, chatId });
    res.status(201).json({ ok: true, record: nextRecord });
  });
}
