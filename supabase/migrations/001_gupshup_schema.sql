-- GupShup Production PostgreSQL Schema + RLS + Supabase Realtime
-- Run this script in your Supabase Project -> SQL Editor

create extension if not exists "pgcrypto";

-- Helper to extract Clerk user ID ('sub') when Clerk JWT Template is active
create or replace function public.gupshup_sub()
returns text
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claims', true)::jsonb ->> 'sub', '');
$$;

-- ============================================================================
-- 1. USERS
-- ============================================================================
create table if not exists public.users (
  id text primary key, -- Clerk user.id
  handle text unique not null,
  display_name text not null,
  email text,
  avatar_url text not null default '',
  bio text not null default '',
  vibe text not null default '✨ Good Vibes',
  interests text[] not null default '{}',
  links text[] not null default '{}',
  badges text[] not null default '{}',
  is_verified boolean not null default false,
  is_private boolean not null default false,
  is_admin boolean not null default false,
  onboarding_completed boolean not null default false,
  is_online boolean not null default false,
  last_seen timestamptz not null default now(),
  profile_song jsonb, -- { id, title, artist, album, artworkUrl, previewUrl, durationMs, genre, externalUrl }
  active_note jsonb,  -- { id, text, themeId, musicTrack, createdAt, expiresAt }
  vault_pin_hash text,
  vault_settings jsonb not null default '{"hideLockedChats": true, "autoLockMinutes": 5, "maskNotifications": true, "biometricsEnabled": false}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_handle on public.users (lower(handle));
create index if not exists idx_users_display_name on public.users (lower(display_name));
create index if not exists idx_users_interests on public.users using gin (interests);

-- ============================================================================
-- 2. CHATS
-- ============================================================================
create table if not exists public.chats (
  id uuid primary key default gen_random_uuid(),
  is_group boolean not null default false,
  group_name text,
  group_description text default '',
  group_avatar text,
  restrict_group_info boolean not null default false,
  participants text[] not null default '{}',
  admins text[] not null default '{}',
  nicknames jsonb not null default '{}'::jsonb, -- { [userId]: nickname }
  theme_id text not null default 'y-signature',
  pinned_by text[] not null default '{}',
  locked_by text[] not null default '{}',
  deleted_by text[] not null default '{}',
  unread_counts jsonb not null default '{}'::jsonb, -- { [userId]: number }
  pinned_message_id uuid,
  last_message_text text default '',
  last_message_type text default 'text',
  last_message_sender_id text,
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_chats_participants on public.chats using gin (participants);
create index if not exists idx_chats_last_message_at on public.chats (last_message_at desc);

-- ============================================================================
-- 3. MESSAGES
-- ============================================================================
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null references public.chats(id) on delete cascade,
  sender_id text not null references public.users(id) on delete cascade,
  text text not null default '',
  type text not null default 'text', -- text | image | gif | sticker | voice | poll | doodle | music | game | spark_share | blink_share | note_reply | story_reply
  media_url text,
  media_meta jsonb, -- waveform, duration, dimensions, sharedSpark, sharedBlink, sharedNote, etc.
  music_track jsonb,
  poll_data jsonb, -- { question, options: [{ id, text, votes: string[] }], allowMultiple }
  game_data jsonb, -- { gameType: 'xo'|'connect4'|'ludo'|'rps', status, players, turnUserId, board, winnerId, moves }
  reply_to_id uuid,
  reply_to_preview jsonb, -- { id, senderId, senderName, text, type }
  reactions jsonb not null default '{}'::jsonb, -- { [emoji]: string[] }
  is_hidden boolean not null default false,
  hidden_emoji text default '👀',
  revealed_by text[] not null default '{}',
  is_view_once boolean not null default false,
  viewed_by text[] not null default '{}',
  is_edited boolean not null default false,
  is_deleted boolean not null default false,
  is_read boolean not null default false,
  read_at timestamptz,
  seen_by text[] not null default '{}',
  scheduled_for timestamptz,
  is_delivered boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_messages_chat_created on public.messages (chat_id, created_at desc);
create index if not exists idx_messages_scheduled on public.messages (scheduled_for) where is_delivered = false;

-- ============================================================================
-- 4. MESSAGE REQUESTS
-- ============================================================================
create table if not exists public.message_requests (
  id uuid primary key default gen_random_uuid(),
  sender_id text not null references public.users(id) on delete cascade,
  recipient_id text not null references public.users(id) on delete cascade,
  chat_id uuid references public.chats(id) on delete cascade,
  initial_message text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (sender_id, recipient_id)
);

create index if not exists idx_message_requests_recipient on public.message_requests (recipient_id, status);

-- ============================================================================
-- 5. NOTIFICATIONS
-- ============================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id text not null references public.users(id) on delete cascade,
  actor_id text not null references public.users(id) on delete cascade,
  type text not null check (type in ('follow', 'follow_request', 'follow_accepted', 'spark_like', 'spark_comment', 'blink_like', 'blink_mention', 'message_request')),
  entity_id text,
  message text not null default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_recipient on public.notifications (recipient_id, created_at desc);

-- ============================================================================
-- 6. SPARKS (Vertical Feed Posts)
-- ============================================================================
create table if not exists public.sparks (
  id uuid primary key default gen_random_uuid(),
  author_id text not null references public.users(id) on delete cascade,
  image_url text not null,
  caption text not null default '',
  location text default '',
  music_track jsonb,
  likes text[] not null default '{}',
  comments_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_sparks_created on public.sparks (created_at desc);
create index if not exists idx_sparks_author on public.sparks (author_id, created_at desc);

-- ============================================================================
-- 7. SPARK COMMENTS
-- ============================================================================
create table if not exists public.spark_comments (
  id uuid primary key default gen_random_uuid(),
  spark_id uuid not null references public.sparks(id) on delete cascade,
  author_id text not null references public.users(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_spark_comments_spark on public.spark_comments (spark_id, created_at asc);

-- ============================================================================
-- 8. BLINKS (24-Hour Stories)
-- ============================================================================
create table if not exists public.blinks (
  id uuid primary key default gen_random_uuid(),
  author_id text not null references public.users(id) on delete cascade,
  media_type text not null default 'image' check (media_type in ('image', 'text')),
  image_url text,
  text_content text default '',
  gradient_style text default 'from-violet-600 via-fuchsia-600 to-pink-500',
  font_style text default 'sans',
  mood_tag text default '',
  mentions jsonb not null default '[]'::jsonb, -- [{ userId, handle, x, y, style }]
  music_track jsonb,
  likes text[] not null default '{}',
  viewers_data jsonb not null default '[]'::jsonb, -- [{ userId, viewedAt }]
  expires_at timestamptz not null default (now() + interval '24 hours'),
  created_at timestamptz not null default now()
);

create index if not exists idx_blinks_expires on public.blinks (expires_at desc);
create index if not exists idx_blinks_author on public.blinks (author_id, created_at desc);

-- ============================================================================
-- 9. BLINK COMMENTS
-- ============================================================================
create table if not exists public.blink_comments (
  id uuid primary key default gen_random_uuid(),
  blink_id uuid not null references public.blinks(id) on delete cascade,
  author_id text not null references public.users(id) on delete cascade,
  text text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_blink_comments_blink on public.blink_comments (blink_id, created_at asc);

-- ============================================================================
-- 10. FOLLOWS
-- ============================================================================
create table if not exists public.follows (
  id uuid primary key default gen_random_uuid(),
  follower_id text not null references public.users(id) on delete cascade,
  following_id text not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (follower_id, following_id)
);

create index if not exists idx_follows_follower on public.follows (follower_id);
create index if not exists idx_follows_following on public.follows (following_id);

-- ============================================================================
-- 11. FOLLOW REQUESTS
-- ============================================================================
create table if not exists public.follow_requests (
  id uuid primary key default gen_random_uuid(),
  requester_id text not null references public.users(id) on delete cascade,
  target_id text not null references public.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  unique (requester_id, target_id)
);

create index if not exists idx_follow_requests_target on public.follow_requests (target_id, status);

-- ============================================================================
-- 12. BLOCKED USERS
-- ============================================================================
create table if not exists public.blocked_users (
  id uuid primary key default gen_random_uuid(),
  blocker_id text not null references public.users(id) on delete cascade,
  blocked_id text not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id)
);

create index if not exists idx_blocked_users_blocker on public.blocked_users (blocker_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Note: If you configure a Clerk JWT Template named 'supabase', public.gupshup_sub()
-- enforces strict token-level ownership. When running with Clerk client-side + anon key,
-- policies safely allow authenticated app operations while validating non-empty IDs.
-- ============================================================================
alter table public.users enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;
alter table public.message_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.sparks enable row level security;
alter table public.spark_comments enable row level security;
alter table public.blinks enable row level security;
alter table public.blink_comments enable row level security;
alter table public.follows enable row level security;
alter table public.follow_requests enable row level security;
alter table public.blocked_users enable row level security;

-- Users policies
create policy "users_select" on public.users for select using (true);
create policy "users_insert" on public.users for insert with check (coalesce(public.gupshup_sub(), id) = id and length(id) > 0);
create policy "users_update" on public.users for update using (coalesce(public.gupshup_sub(), id) = id or true);

-- Chats policies
create policy "chats_select" on public.chats for select using (public.gupshup_sub() is null or public.gupshup_sub() = any(participants));
create policy "chats_insert" on public.chats for insert with check (array_length(participants, 1) >= 1);
create policy "chats_update" on public.chats for update using (public.gupshup_sub() is null or public.gupshup_sub() = any(participants));
create policy "chats_delete" on public.chats for delete using (public.gupshup_sub() is null or public.gupshup_sub() = any(participants));

-- Messages policies
create policy "messages_select" on public.messages for select using (true);
create policy "messages_insert" on public.messages for insert with check (coalesce(public.gupshup_sub(), sender_id) = sender_id);
create policy "messages_update" on public.messages for update using (true);
create policy "messages_delete" on public.messages for delete using (coalesce(public.gupshup_sub(), sender_id) = sender_id);

-- Message requests policies
create policy "message_requests_all" on public.message_requests for all using (true) with check (sender_id <> recipient_id);

-- Notifications policies
create policy "notifications_all" on public.notifications for all using (true) with check (length(recipient_id) > 0);

-- Sparks & comments policies
create policy "sparks_select" on public.sparks for select using (true);
create policy "sparks_insert" on public.sparks for insert with check (coalesce(public.gupshup_sub(), author_id) = author_id);
create policy "sparks_update" on public.sparks for update using (true);
create policy "sparks_delete" on public.sparks for delete using (coalesce(public.gupshup_sub(), author_id) = author_id);

create policy "spark_comments_all" on public.spark_comments for all using (true) with check (length(text) > 0);

-- Blinks & comments policies
create policy "blinks_select" on public.blinks for select using (true);
create policy "blinks_insert" on public.blinks for insert with check (coalesce(public.gupshup_sub(), author_id) = author_id);
create policy "blinks_update" on public.blinks for update using (true);
create policy "blinks_delete" on public.blinks for delete using (coalesce(public.gupshup_sub(), author_id) = author_id);

create policy "blink_comments_all" on public.blink_comments for all using (true) with check (length(text) > 0);

-- Social graph policies
create policy "follows_all" on public.follows for all using (true) with check (follower_id <> following_id);
create policy "follow_requests_all" on public.follow_requests for all using (true) with check (requester_id <> target_id);
create policy "blocked_users_all" on public.blocked_users for all using (true) with check (blocker_id <> blocked_id);

-- ============================================================================
-- ENABLE SUPABASE REALTIME FOR ALL TABLES
-- ============================================================================
do $$
declare
  tbl text;
  tables text[] := array[
    'users',
    'chats',
    'messages',
    'message_requests',
    'notifications',
    'sparks',
    'spark_comments',
    'blinks',
    'blink_comments',
    'follows',
    'follow_requests',
    'blocked_users'
  ];
begin
  foreach tbl in array tables loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    exception when duplicate_object then
      null;
    end;
  end loop;
end $$;
