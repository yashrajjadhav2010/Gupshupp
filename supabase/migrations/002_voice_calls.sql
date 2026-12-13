-- GupShup 1-to-1 Voice Calling Metadata Schema (Zero Audio Recording)
-- Run this migration in Supabase SQL Editor after 001_gupshup_schema.sql

create table if not exists public.call_logs (
  id uuid primary key default gen_random_uuid(),
  caller_id text not null references public.users(id) on delete cascade,
  callee_id text not null references public.users(id) on delete cascade,
  chat_id text,
  status text not null default 'ringing' check (
    status in ('ringing', 'active', 'ended', 'missed', 'declined', 'cancelled', 'failed')
  ),
  ended_reason text,
  started_at timestamptz not null default now(),
  answered_at timestamptz,
  ended_at timestamptz,
  duration_sec integer not null default 0,
  created_at timestamptz not null default now(),
  constraint call_logs_distinct_participants check (caller_id <> callee_id)
);

create index if not exists idx_call_logs_caller_created
  on public.call_logs (caller_id, created_at desc);

create index if not exists idx_call_logs_callee_created
  on public.call_logs (callee_id, created_at desc);

alter table public.call_logs enable row level security;

create policy "call_logs_select"
  on public.call_logs
  for select
  using (
    public.gupshup_sub() is null
    or public.gupshup_sub() = caller_id
    or public.gupshup_sub() = callee_id
  );

create policy "call_logs_insert"
  on public.call_logs
  for insert
  with check (
    coalesce(public.gupshup_sub(), caller_id) = caller_id
    and caller_id <> callee_id
  );

create policy "call_logs_update"
  on public.call_logs
  for update
  using (
    public.gupshup_sub() is null
    or public.gupshup_sub() = caller_id
    or public.gupshup_sub() = callee_id
  );

-- Allow missed_call notifications if desired
do $$
begin
  alter table public.notifications drop constraint if exists notifications_type_check;
  alter table public.notifications add constraint notifications_type_check check (
    type in (
      'follow',
      'follow_request',
      'follow_accepted',
      'spark_like',
      'spark_comment',
      'blink_like',
      'blink_mention',
      'message_request',
      'missed_call'
    )
  );
exception when others then
  null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.call_logs;
exception when duplicate_object then
  null;
end $$;
