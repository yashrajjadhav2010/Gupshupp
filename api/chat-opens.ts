import process from 'node:process';

interface ServerlessReq {
  method?: string;
  body?: unknown;
}

interface ServerlessRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ServerlessRes;
  json: (body: unknown) => void;
  end: (body?: string) => void;
}

interface ChatOpenRecord {
  viewerUserId: string;
  chatId: string;
  targetUserId: string | null;
  targetName?: string;
  isGroup: boolean;
  openCount: number;
  lastOpenedAt: string;
}

const memoryFallbackRecords = new Map<string, ChatOpenRecord>();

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

function normalizeRecord(raw: Partial<ChatOpenRecord>): ChatOpenRecord | null {
  const viewerUserId =
    typeof raw.viewerUserId === 'string' ? raw.viewerUserId.trim().slice(0, 120) : '';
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

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const cfg = getSupabaseConfig();

  if (req.method === 'GET') {
    const merged = new Map<string, ChatOpenRecord>(memoryFallbackRecords);

    if (cfg) {
      try {
        const resp = await fetch(
          `${cfg.url}/rest/v1/users?select=id,vault_settings&limit=1000`,
          {
            headers: {
              apikey: cfg.apiKey,
              Authorization: `Bearer ${cfg.authBearer}`,
            },
            signal: AbortSignal.timeout(4500),
          }
        );
        if (resp.ok) {
          const rows = (await resp.json()) as Array<{
            id?: string;
            vault_settings?: { chatOpenStats?: Record<string, Partial<ChatOpenRecord>> } | null;
          }>;
          if (Array.isArray(rows)) {
            for (const row of rows) {
              const uid = typeof row.id === 'string' ? row.id.trim() : '';
              const stats = row.vault_settings?.chatOpenStats;
              if (!uid || !stats || typeof stats !== 'object') continue;
              for (const entry of Object.values(stats)) {
                if (!entry) continue;
                const rec = normalizeRecord({ ...entry, viewerUserId: uid });
                if (!rec) continue;
                const key = `${rec.viewerUserId}:${rec.chatId}`;
                const prev = merged.get(key);
                if (!prev) {
                  merged.set(key, rec);
                } else {
                  prev.openCount = Math.max(prev.openCount, rec.openCount);
                  if (new Date(rec.lastOpenedAt).getTime() > new Date(prev.lastOpenedAt).getTime()) {
                    prev.lastOpenedAt = rec.lastOpenedAt;
                  }
                }
              }
            }
          }
        }
      } catch {
        // fallback to memory map
      }
    }

    const records = Array.from(merged.values()).sort(
      (a, b) =>
        new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime() ||
        b.openCount - a.openCount
    );
    res.status(200).json({ records });
    return;
  }

  if (req.method === 'POST') {
    let body: Record<string, unknown> = {};
    if (typeof req.body === 'string') {
      try {
        body = JSON.parse(req.body) as Record<string, unknown>;
      } catch {
        body = {};
      }
    } else if (req.body && typeof req.body === 'object') {
      body = req.body as Record<string, unknown>;
    }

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

    const key = `${viewerUserId}:${chatId}`;
    const existing = memoryFallbackRecords.get(key);
    let finalRecord: ChatOpenRecord = {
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

    if (cfg) {
      try {
        const getRes = await fetch(
          `${cfg.url}/rest/v1/users?id=eq.${encodeURIComponent(viewerUserId)}&select=vault_settings&limit=1`,
          {
            headers: {
              apikey: cfg.apiKey,
              Authorization: `Bearer ${cfg.authBearer}`,
            },
            signal: AbortSignal.timeout(4000),
          }
        );
        if (getRes.ok) {
          const rows = (await getRes.json()) as Array<{
            vault_settings?: Record<string, unknown> | null;
          }>;
          if (Array.isArray(rows) && rows.length > 0) {
            const currentVault =
              rows[0]?.vault_settings && typeof rows[0].vault_settings === 'object'
                ? rows[0].vault_settings
                : {};
            const currentStats =
              currentVault.chatOpenStats && typeof currentVault.chatOpenStats === 'object'
                ? (currentVault.chatOpenStats as Record<string, Partial<ChatOpenRecord>>)
                : {};
            const prev = currentStats[chatId];
            const prevCount =
              typeof prev?.openCount === 'number' && Number.isFinite(prev.openCount)
                ? prev.openCount
                : 0;

            finalRecord = {
              viewerUserId,
              chatId,
              targetUserId: finalRecord.targetUserId ?? prev?.targetUserId ?? null,
              targetName: finalRecord.targetName || prev?.targetName,
              isGroup: finalRecord.isGroup || Boolean(prev?.isGroup),
              openCount: Math.max(finalRecord.openCount, prevCount + 1),
              lastOpenedAt: openedAt,
            };

            const nextVault = {
              ...currentVault,
              chatOpenStats: {
                ...currentStats,
                [chatId]: {
                  chatId: finalRecord.chatId,
                  targetUserId: finalRecord.targetUserId,
                  ...(finalRecord.targetName ? { targetName: finalRecord.targetName } : {}),
                  isGroup: finalRecord.isGroup,
                  openCount: finalRecord.openCount,
                  lastOpenedAt: finalRecord.lastOpenedAt,
                },
              },
            };

            await fetch(
              `${cfg.url}/rest/v1/users?id=eq.${encodeURIComponent(viewerUserId)}`,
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
                  updated_at: openedAt,
                }),
                signal: AbortSignal.timeout(4000),
              }
            );
          }
        }
      } catch {
        // keep memory fallback
      }
    }

    memoryFallbackRecords.set(key, finalRecord);
    res.status(201).json({ ok: true, record: finalRecord });
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
