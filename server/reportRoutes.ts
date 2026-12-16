import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import type { Server as SocketIOServer } from 'socket.io';

export type ServerReportTargetType = 'user' | 'spark' | 'blink' | 'message';
export type ServerReportStatus = 'open' | 'resolved' | 'dismissed';

export interface ServerModerationReport {
  id: string;
  reporter_id: string;
  target_type: ServerReportTargetType;
  target_id: string;
  reported_user_id: string;
  reason: string;
  details: string;
  content_preview: string;
  status: ServerReportStatus;
  created_at: string;
  resolved_at: string | null;
}

const VALID_TARGET_TYPES = new Set<ServerReportTargetType>([
  'user',
  'spark',
  'blink',
  'message',
]);
const VALID_STATUSES = new Set<ServerReportStatus>(['open', 'resolved', 'dismissed']);

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'moderation_reports.json');
const MAX_STORED_REPORTS = 500;

let memoryReports: ServerModerationReport[] | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function getSupabaseConfig(): { url: string; apiKey: string; authBearer: string } | null {
  const url = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || (!anonKey && !serviceKey)) return null;
  return {
    url,
    apiKey: serviceKey || anonKey,
    authBearer: serviceKey || anonKey,
  };
}

function normalizeReport(raw: Partial<ServerModerationReport>): ServerModerationReport | null {
  if (
    typeof raw.id !== 'string' ||
    !raw.id.trim() ||
    typeof raw.reporter_id !== 'string' ||
    !raw.reporter_id.trim() ||
    typeof raw.target_id !== 'string' ||
    !raw.target_id.trim() ||
    typeof raw.reported_user_id !== 'string' ||
    !raw.reported_user_id.trim() ||
    typeof raw.reason !== 'string' ||
    !raw.reason.trim()
  ) {
    return null;
  }

  const targetType = VALID_TARGET_TYPES.has(raw.target_type as ServerReportTargetType)
    ? (raw.target_type as ServerReportTargetType)
    : 'user';

  const status = VALID_STATUSES.has(raw.status as ServerReportStatus)
    ? (raw.status as ServerReportStatus)
    : 'open';

  const createdAt =
    typeof raw.created_at === 'string' && !Number.isNaN(Date.parse(raw.created_at))
      ? raw.created_at
      : new Date().toISOString();

  return {
    id: raw.id.trim().slice(0, 80),
    reporter_id: raw.reporter_id.trim().slice(0, 120),
    target_type: targetType,
    target_id: raw.target_id.trim().slice(0, 120),
    reported_user_id: raw.reported_user_id.trim().slice(0, 120),
    reason: raw.reason.trim().slice(0, 160),
    details: typeof raw.details === 'string' ? raw.details.trim().slice(0, 400) : '',
    content_preview:
      typeof raw.content_preview === 'string' ? raw.content_preview.trim().slice(0, 200) : '',
    status,
    created_at: createdAt,
    resolved_at: typeof raw.resolved_at === 'string' ? raw.resolved_at : null,
  };
}

function loadReportsSync(): ServerModerationReport[] {
  if (memoryReports) return memoryReports;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memoryReports = parsed
          .map((item) => normalizeReport(item as Partial<ServerModerationReport>))
          .filter((item): item is ServerModerationReport => Boolean(item));
        return memoryReports;
      }
    }
  } catch {
    // Start fresh if file is missing or unreadable
  }
  memoryReports = [];
  return memoryReports;
}

function persistReports(reports: ServerModerationReport[]): Promise<void> {
  memoryReports = reports.slice(0, MAX_STORED_REPORTS);
  const snapshot = JSON.stringify(memoryReports, null, 2);
  writeQueue = writeQueue
    .then(async () => {
      await fsp.mkdir(DATA_DIR, { recursive: true });
      await fsp.writeFile(DATA_FILE, snapshot, 'utf8');
    })
    .catch(() => {
      // Ignore disk write failure while keeping in-memory store intact
    });
  return writeQueue;
}

async function fetchSupabaseReports(): Promise<ServerModerationReport[]> {
  const cfg = getSupabaseConfig();
  if (!cfg) return [];
  try {
    const res = await fetch(
      `${cfg.url}/rest/v1/moderation_reports?select=*&order=created_at.desc&limit=200`,
      {
        headers: {
          apikey: cfg.apiKey,
          Authorization: `Bearer ${cfg.authBearer}`,
        },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return [];
    const data = await res.json();
    if (!Array.isArray(data)) return [];
    return data
      .map((row) => normalizeReport(row as Partial<ServerModerationReport>))
      .filter((item): item is ServerModerationReport => Boolean(item));
  } catch {
    return [];
  }
}

async function upsertSupabaseReport(record: ServerModerationReport): Promise<void> {
  const cfg = getSupabaseConfig();
  if (!cfg) return;
  try {
    await fetch(`${cfg.url}/rest/v1/moderation_reports?on_conflict=id`, {
      method: 'POST',
      headers: {
        apikey: cfg.apiKey,
        Authorization: `Bearer ${cfg.authBearer}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(record),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Graceful no-op when Supabase table has not been provisioned yet
  }
}

async function updateSupabaseReportStatus(
  reportId: string,
  status: ServerReportStatus,
  resolvedAt: string | null
): Promise<void> {
  const cfg = getSupabaseConfig();
  if (!cfg) return;
  try {
    await fetch(
      `${cfg.url}/rest/v1/moderation_reports?id=eq.${encodeURIComponent(reportId)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: cfg.apiKey,
          Authorization: `Bearer ${cfg.authBearer}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ status, resolved_at: resolvedAt }),
        signal: AbortSignal.timeout(4000),
      }
    );
  } catch {
    // Ignore if table not provisioned yet
  }
}

function mergeReports(
  primary: ServerModerationReport[],
  secondary: ServerModerationReport[]
): ServerModerationReport[] {
  const byId = new Map<string, ServerModerationReport>();
  for (const r of secondary) {
    byId.set(r.id, r);
  }
  for (const r of primary) {
    const existing = byId.get(r.id);
    if (!existing) {
      byId.set(r.id, r);
    } else {
      // Keep whichever record has a resolved/dismissed update or newer resolved_at
      const preferPrimary =
        (r.status !== 'open' && existing.status === 'open') ||
        Boolean(r.resolved_at && !existing.resolved_at);
      byId.set(r.id, preferPrimary ? r : existing);
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

export function attachReportRoutes(app: Express, io?: SocketIOServer): void {
  app.get('/api/reports', async (_req: Request, res: Response) => {
    const localServer = loadReportsSync();
    const remote = await fetchSupabaseReports();
    const merged = mergeReports(remote, localServer);
    if (merged.length > localServer.length) {
      void persistReports(merged);
    }
    res.json({ reports: merged });
  });

  app.post('/api/reports', async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const candidate = normalizeReport({
      id:
        typeof body.id === 'string' && body.id.trim()
          ? body.id
          : `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      reporter_id: String(body.reporter_id || body.reporterId || ''),
      target_type: (body.target_type || body.targetType) as ServerReportTargetType,
      target_id: String(body.target_id || body.targetId || ''),
      reported_user_id: String(body.reported_user_id || body.reportedUserId || ''),
      reason: String(body.reason || ''),
      details: typeof body.details === 'string' ? body.details : '',
      content_preview:
        typeof body.content_preview === 'string'
          ? body.content_preview
          : typeof body.contentPreview === 'string'
          ? body.contentPreview
          : '',
      status: 'open',
      created_at:
        typeof body.created_at === 'string' ? body.created_at : new Date().toISOString(),
      resolved_at: null,
    });

    if (!candidate) {
      res.status(400).json({ error: 'Invalid report payload' });
      return;
    }

    const current = loadReportsSync();
    const next = mergeReports([candidate], current);
    await persistReports(next);
    void upsertSupabaseReport(candidate);
    io?.emit('reports:updated', { reportId: candidate.id });

    res.status(201).json({ report: candidate });
  });

  app.patch('/api/reports/:id', async (req: Request, res: Response) => {
    const reportId = String(req.params.id || '').trim();
    const status = (req.body as Record<string, unknown> | undefined)?.status as ServerReportStatus;
    if (!reportId || !VALID_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid report status update' });
      return;
    }

    const resolvedAt = status === 'open' ? null : new Date().toISOString();
    const current = loadReportsSync();
    let updated: ServerModerationReport | null = null;
    const next = current.map((item) => {
      if (item.id === reportId) {
        updated = { ...item, status, resolved_at: resolvedAt };
        return updated;
      }
      return item;
    });

    if (updated) {
      await persistReports(next);
    }
    await updateSupabaseReportStatus(reportId, status, resolvedAt);
    io?.emit('reports:updated', { reportId });

    res.json({ ok: true, report: updated });
  });
}
