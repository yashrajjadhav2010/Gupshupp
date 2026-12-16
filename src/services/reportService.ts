import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type ReportTargetType = 'user' | 'spark' | 'blink' | 'message';

export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export const REPORTS_UPDATED_EVENT = 'gupshup:reports-updated';

export const REPORT_REASONS = [
  'Spam or scam',
  'Harassment or bullying',
  'Hate speech or discrimination',
  'Nudity or inappropriate content',
  'Violence or dangerous acts',
  'Impersonation or fake account',
  'Copyright or IP concern',
  'Other',
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export interface ModerationReportRecord {
  id: string;
  reporter_id: string;
  target_type: ReportTargetType;
  target_id: string;
  reported_user_id: string;
  reason: string;
  details: string;
  content_preview: string;
  status: ReportStatus;
  created_at: string;
  resolved_at?: string | null;
}

const STORAGE_KEY = 'gupshup_moderation_reports_v1';

function emitReportsUpdated(reportId?: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(REPORTS_UPDATED_EVENT, {
      detail: { reportId: reportId || null },
    })
  );
}

function readLocalReports(): ModerationReportRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalReports(reports: ModerationReportRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reports.slice(0, 300)));
  } catch {
    // Ignore storage quota errors
  }
}

function mergeReportLists(
  authoritativeLists: ModerationReportRecord[][],
  fallbackList: ModerationReportRecord[]
): ModerationReportRecord[] {
  const byId = new Map<string, ModerationReportRecord>();

  for (const item of fallbackList) {
    if (item && item.id) {
      byId.set(item.id, item);
    }
  }

  for (const list of authoritativeLists) {
    for (const item of list) {
      if (!item || !item.id) continue;
      const prev = byId.get(item.id);
      if (!prev) {
        byId.set(item.id, item);
      } else {
        const useIncoming =
          (item.status !== 'open' && prev.status === 'open') ||
          Boolean(item.resolved_at && !prev.resolved_at) ||
          prev.status === item.status;
        byId.set(item.id, useIncoming ? item : prev);
      }
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

async function postReportToServer(record: ModerationReportRecord): Promise<ModerationReportRecord | null> {
  if (typeof fetch === 'undefined') return null;
  try {
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { report?: ModerationReportRecord };
    return data.report || null;
  } catch {
    return null;
  }
}

async function fetchServerReports(): Promise<ModerationReportRecord[]> {
  if (typeof fetch === 'undefined') return [];
  try {
    const res = await fetch('/api/reports', { cache: 'no-store' });
    if (!res.ok) return [];
    const data = (await res.json()) as { reports?: ModerationReportRecord[] };
    return Array.isArray(data.reports) ? data.reports : [];
  } catch {
    return [];
  }
}

async function fetchSupabaseReports(): Promise<ModerationReportRecord[]> {
  if (!isSupabaseConfigured) return [];
  try {
    const { data, error } = await supabase
      .from('moderation_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error || !Array.isArray(data)) return [];
    return data as ModerationReportRecord[];
  } catch {
    return [];
  }
}

export async function submitModerationReport(input: {
  reporterId: string;
  targetType: ReportTargetType;
  targetId: string;
  reportedUserId: string;
  reason: string;
  details?: string;
  contentPreview?: string;
}): Promise<ModerationReportRecord> {
  const record: ModerationReportRecord = {
    id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    reporter_id: input.reporterId,
    target_type: input.targetType,
    target_id: input.targetId,
    reported_user_id: input.reportedUserId,
    reason: input.reason,
    details: (input.details || '').trim().slice(0, 400),
    content_preview: (input.contentPreview || '').trim().slice(0, 180),
    status: 'open',
    created_at: new Date().toISOString(),
    resolved_at: null,
  };

  const local = readLocalReports();
  writeLocalReports(mergeReportLists([[record]], local));

  const serverPromise = postReportToServer(record);
  const supabasePromise = isSupabaseConfigured
    ? supabase
        .from('moderation_reports')
        .upsert(
          {
            id: record.id,
            reporter_id: record.reporter_id,
            target_type: record.target_type,
            target_id: record.target_id,
            reported_user_id: record.reported_user_id,
            reason: record.reason,
            details: record.details,
            content_preview: record.content_preview,
            status: record.status,
            created_at: record.created_at,
          },
          { onConflict: 'id' }
        )
        .then(
          () => undefined,
          () => undefined
        )
    : Promise.resolve();

  const [serverSaved] = await Promise.all([serverPromise, supabasePromise]);
  emitReportsUpdated(record.id);

  return serverSaved || record;
}

export async function fetchModerationReports(): Promise<ModerationReportRecord[]> {
  const local = readLocalReports();
  const [serverRes, supabaseRes] = await Promise.allSettled([
    fetchServerReports(),
    fetchSupabaseReports(),
  ]);

  const serverRows = serverRes.status === 'fulfilled' ? serverRes.value : [];
  const supabaseRows = supabaseRes.status === 'fulfilled' ? supabaseRes.value : [];

  // Backfill any locally cached reports that have not reached the server yet
  const serverIds = new Set(serverRows.map((r) => r.id));
  const missingOnServer = local.filter((r) => !serverIds.has(r.id));
  if (missingOnServer.length > 0) {
    void Promise.allSettled(missingOnServer.map((r) => postReportToServer(r)));
  }

  const merged = mergeReportLists([supabaseRows, serverRows], local);
  writeLocalReports(merged);
  return merged;
}

export async function updateModerationReportStatus(
  reportId: string,
  status: ReportStatus
): Promise<void> {
  const resolvedAt = status === 'open' ? null : new Date().toISOString();
  const local = readLocalReports().map((r) =>
    r.id === reportId ? { ...r, status, resolved_at: resolvedAt } : r
  );
  writeLocalReports(local);

  const serverUpdate =
    typeof fetch !== 'undefined'
      ? fetch(`/api/reports/${encodeURIComponent(reportId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        }).catch(() => undefined)
      : Promise.resolve();

  const supabaseUpdate = isSupabaseConfigured
    ? supabase
        .from('moderation_reports')
        .update({ status, resolved_at: resolvedAt })
        .eq('id', reportId)
        .then(
          () => undefined,
          () => undefined
        )
    : Promise.resolve();

  await Promise.all([serverUpdate, supabaseUpdate]);
  emitReportsUpdated(reportId);
}
