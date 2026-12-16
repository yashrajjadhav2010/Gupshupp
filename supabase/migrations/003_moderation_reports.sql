-- GupShup Moderation Reports Table
CREATE TABLE IF NOT EXISTS public.moderation_reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('user', 'spark', 'blink', 'message')),
  target_id TEXT NOT NULL,
  reported_user_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  details TEXT DEFAULT '',
  content_preview TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_moderation_reports_status_created
  ON public.moderation_reports (status, created_at DESC);

ALTER TABLE public.moderation_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated read moderation_reports" ON public.moderation_reports;
CREATE POLICY "Allow authenticated read moderation_reports"
  ON public.moderation_reports FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Allow authenticated insert moderation_reports" ON public.moderation_reports;
CREATE POLICY "Allow authenticated insert moderation_reports"
  ON public.moderation_reports FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow authenticated update moderation_reports" ON public.moderation_reports;
CREATE POLICY "Allow authenticated update moderation_reports"
  ON public.moderation_reports FOR UPDATE
  USING (true);
