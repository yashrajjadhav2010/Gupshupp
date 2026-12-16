import { isSupabaseConfigured, supabase } from '../lib/supabase';

export type ReportTargetType = 'user' | 'spark' | 'blink' | 'message';

export type ReportStatus = 'open' | 'resolved' | 'dismissed';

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
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reports.slice(0, 200)));
  } catch {
    // Ignore storage quota errors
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
  writeLocalReports([record, ...local]);

  if (isSupabaseConfigured) {
    try {
      await supabase.from('moderation_reports').insert({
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
      });
    } catch {
      // Local store preserves report even if table migration has not been run yet
    }
  }

  return record;
}

export async function fetchModerationReports(): Promise<ModerationReportRecord[]> {
  const local = readLocalReports();
  if (!isSupabaseConfigured) return local;

  try {
    const { data, error } = await supabase
      .from('moderation_reports')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(120);

    if (error || !Array.isArray(data)) {
      return local;
    }

    const byId = new Map<string, ModerationReportRecord>();
    for (const row of data as ModerationReportRecord[]) {
      byId.set(row.id, row);
    }
    for (const item of local) {
      if (!byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }
    return Array.from(byId.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  } catch {
    return local;
  }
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

  if (isSupabaseConfigured) {
    try {
      await supabase
        .from('moderation_reports')
        .update({ status, resolved_at: resolvedAt })
        .eq('id', reportId);
    } catch {
      // Ignore if table not provisioned yet
    }
  }
}
