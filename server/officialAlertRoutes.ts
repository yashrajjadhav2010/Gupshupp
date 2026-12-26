import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { sendPushToUsers } from './pushRoutes.ts';
import {
  containsRestrictedEmoji,
  getRestrictedEmojiError,
  RESTRICTED_EMOJI_ERROR,
} from './restrictedContent.ts';

export type ServerOfficialAlertCategory = 'feature' | 'update' | 'announcement' | 'security';
export type ServerOfficialAlertTab = 'chats' | 'sparks' | 'explore' | 'profile';

export interface ServerOfficialAlertHighlight {
  id: string;
  title: string;
  detail?: string;
  actionTab?: ServerOfficialAlertTab;
}

export interface ServerOfficialAlertRecord {
  id: string;
  senderId: string;
  senderHandle: string;
  senderName: string;
  senderAvatar: string;
  actorUserId: string;
  category: ServerOfficialAlertCategory;
  title: string;
  message: string;
  bannerUrl?: string;
  highlights?: ServerOfficialAlertHighlight[];
  pollQuestion?: string;
  pollOptions?: string[];
  actionTab?: ServerOfficialAlertTab;
  ctaLabel?: string;
  recipientCount: number;
  pushSentCount: number;
  createdAt: string;
}

interface SupabaseUserRow {
  id: string;
  handle: string;
  display_name: string;
  email?: string | null;
  avatar_url?: string | null;
  badges?: string[] | null;
  is_admin?: boolean | null;
  vault_settings?: { candleEmojiRestricted?: boolean } | null;
}

interface SupabaseChatRow {
  id: string;
  is_group: boolean;
  participants: string[];
  admins: string[];
  nicknames: Record<string, string> | null;
  theme_id: string;
  pinned_by: string[];
  locked_by: string[];
  deleted_by: string[];
  unread_counts: Record<string, number> | null;
  last_message_text?: string | null;
  last_message_type?: string | null;
  last_message_sender_id?: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
}

const VALID_CATEGORIES = new Set<ServerOfficialAlertCategory>([
  'feature',
  'update',
  'announcement',
  'security',
]);
const VALID_TABS = new Set<ServerOfficialAlertTab>(['chats', 'sparks', 'explore', 'profile']);

const TASHAAN_BADGE_MARKER = 'Tashaan Official';
const LEGACY_TASHAN_BADGE_MARKER = 'Tashan Official';
const LEGACY_GUPSHUP_BADGE_MARKER = 'GupShup Official';
const OFFICIAL_CHAT_KEY = '__official_channel__';
const GUPSHUP_CHAT_VALUE = 'gupshup';
const BROADCAST_CHAT_KEY = '__broadcast_mode__';
const OFFICIAL_UPDATES_THREAD_KEY = '__official_updates_thread__';
const OFFICIAL_ALERT_NOTIF_PREFIX = 'gupshup:official_alert:v1:';
const PREVIEW_ALLOWED_ACTORS = new Set<string>(['preview_me', 'u_gupshup']);

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'official_alerts.json');
const MAX_HISTORY_RECORDS = 150;

let memoryHistory: ServerOfficialAlertRecord[] | null = null;
let writeQueue: Promise<void> = Promise.resolve();

const DEFAULT_OWNER_ADMIN_EMAILS = [
  'yashrajart1999@gmail.com',
  'joshipari186@gmail.com',
];

function getOwnerAdminEmails(): string[] {
  const raw = (process.env.OWNER_ADMIN_EMAIL || '').trim();
  if (!raw) return DEFAULT_OWNER_ADMIN_EMAILS;
  const fromEnv = raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return Array.from(new Set([...DEFAULT_OWNER_ADMIN_EMAILS, ...fromEnv]));
}

function isOwnerAdminEmailServer(email?: string | null): boolean {
  if (!email) return false;
  return getOwnerAdminEmails().includes(email.trim().toLowerCase());
}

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

function sanitizeHighlights(raw: unknown): ServerOfficialAlertHighlight[] {
  if (!Array.isArray(raw)) return [];
  const out: ServerOfficialAlertHighlight[] = [];
  for (let i = 0; i < raw.length && out.length < 4; i++) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 72) : '';
    if (!title) continue;
    const detail = typeof obj.detail === 'string' ? obj.detail.trim().slice(0, 180) : undefined;
    const rawTab = obj.actionTab as ServerOfficialAlertTab;
    const actionTab = VALID_TABS.has(rawTab) ? rawTab : undefined;
    out.push({
      id: typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim().slice(0, 40) : `hl_${i}`,
      title,
      ...(detail ? { detail } : {}),
      ...(actionTab ? { actionTab } : {}),
    });
  }
  return out;
}

function sanitizePollOptions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = item.trim().slice(0, 48);
    if (clean && !out.includes(clean)) {
      out.push(clean);
    }
    if (out.length >= 4) break;
  }
  return out.length >= 2 ? out : [];
}

function sanitizeBannerUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return undefined;
  return trimmed.slice(0, 500);
}

function normalizeRecord(raw: unknown): ServerOfficialAlertRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === 'string' ? r.id.trim().slice(0, 80) : '';
  const senderId = typeof r.senderId === 'string' ? r.senderId.trim().slice(0, 120) : '';
  const title = typeof r.title === 'string' ? r.title.trim().slice(0, 100) : '';
  const message = typeof r.message === 'string' ? r.message.trim().slice(0, 1000) : '';
  if (!id || !senderId || !title || !message) return null;

  const category = VALID_CATEGORIES.has(r.category as ServerOfficialAlertCategory)
    ? (r.category as ServerOfficialAlertCategory)
    : 'announcement';
  const actionTab = VALID_TABS.has(r.actionTab as ServerOfficialAlertTab)
    ? (r.actionTab as ServerOfficialAlertTab)
    : undefined;
  const bannerUrl = sanitizeBannerUrl(r.bannerUrl);
  const highlights = sanitizeHighlights(r.highlights);
  const pollOptions = sanitizePollOptions(r.pollOptions);
  const pollQuestion =
    pollOptions.length >= 2 && typeof r.pollQuestion === 'string' && r.pollQuestion.trim()
      ? r.pollQuestion.trim().slice(0, 120)
      : undefined;

  return {
    id,
    senderId,
    senderHandle: typeof r.senderHandle === 'string' ? r.senderHandle.slice(0, 40) : 'tashaan',
    senderName: typeof r.senderName === 'string' ? r.senderName.slice(0, 80) : 'Tashaan',
    senderAvatar: typeof r.senderAvatar === 'string' ? r.senderAvatar.slice(0, 400) : '',
    actorUserId: typeof r.actorUserId === 'string' ? r.actorUserId.slice(0, 120) : senderId,
    category,
    title,
    message,
    ...(bannerUrl ? { bannerUrl } : {}),
    ...(highlights.length > 0 ? { highlights } : {}),
    ...(pollQuestion && pollOptions.length >= 2 ? { pollQuestion, pollOptions } : {}),
    ...(actionTab ? { actionTab } : {}),
    ...(typeof r.ctaLabel === 'string' && r.ctaLabel.trim()
      ? { ctaLabel: r.ctaLabel.trim().slice(0, 36) }
      : {}),
    recipientCount: Math.max(0, Number(r.recipientCount) || 0),
    pushSentCount: Math.max(0, Number(r.pushSentCount) || 0),
    createdAt:
      typeof r.createdAt === 'string' && !Number.isNaN(Date.parse(r.createdAt))
        ? r.createdAt
        : new Date().toISOString(),
  };
}

function loadHistorySync(): ServerOfficialAlertRecord[] {
  if (memoryHistory) return memoryHistory;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (Array.isArray(parsed)) {
        memoryHistory = parsed
          .map((item) => normalizeRecord(item))
          .filter((item): item is ServerOfficialAlertRecord => Boolean(item))
          .slice(0, MAX_HISTORY_RECORDS);
        return memoryHistory;
      }
    }
  } catch {
    // Ignore corrupt cache and start fresh
  }
  memoryHistory = [];
  return memoryHistory;
}

function persistHistory(records: ServerOfficialAlertRecord[]): Promise<void> {
  memoryHistory = records.slice(0, MAX_HISTORY_RECORDS);
  const snapshot = JSON.stringify(memoryHistory, null, 2);
  writeQueue = writeQueue
    .then(async () => {
      await fsp.mkdir(DATA_DIR, { recursive: true });
      await fsp.writeFile(DATA_FILE, snapshot, 'utf8');
    })
    .catch(() => {
      // Keep memory store intact if disk write fails
    });
  return writeQueue;
}

async function fetchSupabaseUser(
  cfg: { url: string; apiKey: string; authBearer: string },
  userId: string
): Promise<SupabaseUserRow | null> {
  const res = await fetch(
    `${cfg.url}/rest/v1/users?id=eq.${encodeURIComponent(
      userId
    )}&select=id,handle,display_name,email,avatar_url,badges,is_admin,vault_settings`,
    {
      headers: {
        apikey: cfg.apiKey,
        Authorization: `Bearer ${cfg.authBearer}`,
      },
      signal: AbortSignal.timeout(10000),
    }
  );
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Could not verify sender account (${res.status}). ${detail.slice(0, 120)}`);
  }
  const rows = (await res.json()) as unknown;
  if (!Array.isArray(rows) || rows.length === 0) return null;
  return rows[0] as SupabaseUserRow;
}

async function fetchAllSupabaseUsers(cfg: {
  url: string;
  apiKey: string;
  authBearer: string;
}): Promise<SupabaseUserRow[]> {
  const pageSize = 1000;
  const maxPages = 5;
  const allRows: SupabaseUserRow[] = [];

  for (let page = 0; page < maxPages; page++) {
    const offset = page * pageSize;
    const res = await fetch(
      `${cfg.url}/rest/v1/users?select=id,handle,display_name,email,avatar_url,badges,is_admin&limit=${pageSize}&offset=${offset}`,
      {
        headers: {
          apikey: cfg.apiKey,
          Authorization: `Bearer ${cfg.authBearer}`,
        },
        signal: AbortSignal.timeout(12000),
      }
    );
    if (!res.ok) {
      if (allRows.length > 0) break;
      const detail = await res.text().catch(() => '');
      throw new Error(`Could not load recipients (${res.status}). ${detail.slice(0, 120)}`);
    }
    const rows = (await res.json()) as unknown;
    if (!Array.isArray(rows) || rows.length === 0) break;
    allRows.push(...(rows as SupabaseUserRow[]));
    if (rows.length < pageSize) break;
  }

  return allRows;
}

async function fetchSenderDirectChats(
  cfg: { url: string; apiKey: string; authBearer: string },
  senderId: string
): Promise<SupabaseChatRow[]> {
  const safePgMember = senderId.replace(/[{},"\\]/g, '');
  try {
    const primaryRes = await fetch(
      `${cfg.url}/rest/v1/chats?select=*&is_group=eq.false&participants=cs.${encodeURIComponent(
        `{${safePgMember}}`
      )}&limit=1000`,
      {
        headers: {
          apikey: cfg.apiKey,
          Authorization: `Bearer ${cfg.authBearer}`,
        },
        signal: AbortSignal.timeout(12000),
      }
    );
    if (primaryRes.ok) {
      const rows = (await primaryRes.json()) as unknown;
      if (Array.isArray(rows)) return rows as SupabaseChatRow[];
    }
  } catch {
    // Fall through to filtered fallback query
  }

  const fallbackRes = await fetch(
    `${cfg.url}/rest/v1/chats?select=*&is_group=eq.false&limit=1000`,
    {
      headers: {
        apikey: cfg.apiKey,
        Authorization: `Bearer ${cfg.authBearer}`,
      },
      signal: AbortSignal.timeout(12000),
    }
  );
  if (!fallbackRes.ok) return [];
  const rows = (await fallbackRes.json()) as unknown;
  if (!Array.isArray(rows)) return [];
  return (rows as SupabaseChatRow[]).filter(
    (c) => Array.isArray(c.participants) && c.participants.includes(senderId)
  );
}

async function dispatchBatchedPush(
  recipientIds: string[],
  input: Parameters<typeof sendPushToUsers>[1]
): Promise<number> {
  let sentTotal = 0;
  for (let i = 0; i < recipientIds.length; i += 30) {
    const chunk = recipientIds.slice(i, i + 30);
    const result = await sendPushToUsers(chunk, input);
    sentTotal += result.sent;
  }
  return sentTotal;
}

export function attachOfficialAlertRoutes(app: Express, io?: SocketIOServer): void {
  app.get('/api/official-alerts/history', (_req: Request, res: Response) => {
    const broadcasts = loadHistorySync();
    res.json({ broadcasts });
  });

  app.post('/api/official-alerts/broadcast', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const actorUserId =
        typeof body.actorUserId === 'string' ? body.actorUserId.trim().slice(0, 120) : '';
      const actorEmail =
        typeof body.actorEmail === 'string' ? body.actorEmail.trim().slice(0, 160) : '';
      const requestedSenderId =
        typeof body.senderUserId === 'string' ? body.senderUserId.trim().slice(0, 120) : '';
      const rawCategory = body.category as ServerOfficialAlertCategory;
      const category: ServerOfficialAlertCategory = VALID_CATEGORIES.has(rawCategory)
        ? rawCategory
        : 'announcement';
      const title = typeof body.title === 'string' ? body.title.trim().slice(0, 100) : '';
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1000) : '';
      const rawTab = body.actionTab as ServerOfficialAlertTab;
      const actionTab = VALID_TABS.has(rawTab) ? rawTab : undefined;
      const ctaLabel =
        typeof body.ctaLabel === 'string' && body.ctaLabel.trim()
          ? body.ctaLabel.trim().slice(0, 36)
          : undefined;
      const bannerUrl = sanitizeBannerUrl(body.bannerUrl);
      const highlights = sanitizeHighlights(body.highlights);
      const pollOptions = sanitizePollOptions(body.pollOptions);
      const pollQuestion =
        pollOptions.length >= 2 && typeof body.pollQuestion === 'string' && body.pollQuestion.trim()
          ? body.pollQuestion.trim().slice(0, 120)
          : undefined;
      const sendPush = body.sendPush !== false;

      if (!actorUserId || !title || !message) {
        res.status(400).json({ error: 'actorUserId, title, and message are required.' });
        return;
      }
      if (
        containsRestrictedEmoji([title, message, pollQuestion, pollOptions, highlights, ctaLabel])
      ) {
        res.status(400).json({ error: RESTRICTED_EMOJI_ERROR });
        return;
      }

      const nowIso = new Date().toISOString();
      const alertId = `alert_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;
      const previewText = `${title}: ${message}`.slice(0, 140);
      const formattedMessageText = `${title}\n\n${message}`;
      const officialAlertMeta = {
        alertId,
        category,
        title,
        ...(bannerUrl ? { bannerUrl } : {}),
        ...(highlights.length > 0 ? { highlights } : {}),
        ...(pollQuestion && pollOptions.length >= 2 ? { pollQuestion, pollOptions } : {}),
        ...(actionTab ? { actionTab } : {}),
        ...(ctaLabel ? { ctaLabel } : {}),
        sentAt: nowIso,
      };
      const encodedNotifMessage = `${OFFICIAL_ALERT_NOTIF_PREFIX}${JSON.stringify({
        alertId,
        category,
        title,
        body: message.slice(0, 260),
        ...(actionTab ? { actionTab } : {}),
        ...(ctaLabel ? { ctaLabel } : {}),
      })}`;

      const cfg = getSupabaseConfig();

      if (!cfg) {
        // Preview mode authorization check
        const previewAuthorized =
          PREVIEW_ALLOWED_ACTORS.has(actorUserId) || isOwnerAdminEmailServer(actorEmail);
        if (!previewAuthorized) {
          res.status(403).json({
            error: 'Only Tashaan Official accounts or the platform owner admin can send alerts.',
          });
          return;
        }

        const effectiveSenderId = requestedSenderId || actorUserId;
        const senderIsOfficialPreview =
          effectiveSenderId === 'u_gupshup' || Boolean(body.senderHasOfficialBadge);
        if (!senderIsOfficialPreview) {
          res.status(403).json({
            error:
              'Official alerts can only be sent from an account with our special Tashaan Official badge (blue-tick verified IDs cannot be used as official senders).',
          });
          return;
        }
        const previewRecipients = Array.isArray(body.previewRecipientIds)
          ? Array.from(
              new Set(
                body.previewRecipientIds
                  .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
                  .map((id) => id.trim().slice(0, 120))
                  .filter((id) => id !== effectiveSenderId)
              )
            ).slice(0, 200)
          : [];

        const pushSentCount = sendPush
          ? await dispatchBatchedPush(previewRecipients, {
              category: 'social',
              title: `${title} · Tashaan`,
              body: message.slice(0, 160),
              maskedTitle: 'Tashaan',
              maskedBody: 'New official Tashaan update',
              tab: 'chats',
              tag: `tashaan-official-${alertId}`,
            })
          : 0;

        const record: ServerOfficialAlertRecord = {
          id: alertId,
          senderId: effectiveSenderId,
          senderHandle:
            typeof body.senderHandle === 'string' ? body.senderHandle.slice(0, 40) : 'tashaan',
          senderName:
            typeof body.senderName === 'string' ? body.senderName.slice(0, 80) : 'Tashaan',
          senderAvatar:
            typeof body.senderAvatar === 'string' ? body.senderAvatar.slice(0, 400) : '',
          actorUserId,
          category,
          title,
          message,
          ...(bannerUrl ? { bannerUrl } : {}),
          ...(highlights.length > 0 ? { highlights } : {}),
          ...(pollQuestion && pollOptions.length >= 2 ? { pollQuestion, pollOptions } : {}),
          ...(actionTab ? { actionTab } : {}),
          ...(ctaLabel ? { ctaLabel } : {}),
          recipientCount: previewRecipients.length,
          pushSentCount,
          createdAt: nowIso,
        };

        await persistHistory([record, ...loadHistorySync()]);
        io?.emit('official:alert', {
          alert: record,
          senderId: effectiveSenderId,
          previewText,
        });
        res.status(201).json({
          ok: true,
          mode: 'preview',
          alert: record,
          recipientCount: previewRecipients.length,
          pushSentCount,
        });
        return;
      }

      // Live Supabase authorization strictly from database row
      const actorRow = await fetchSupabaseUser(cfg, actorUserId);
      if (!actorRow) {
        res.status(403).json({ error: 'Authorized account record not found.' });
        return;
      }

      const actorCandleRestricted = Boolean(actorRow.vault_settings?.candleEmojiRestricted);
      const alertCheckValues = [title, message, pollQuestion, pollOptions, highlights, ctaLabel];
      if (containsRestrictedEmoji(alertCheckValues, { candleRestricted: actorCandleRestricted })) {
        res
          .status(400)
          .json({
            error: getRestrictedEmojiError(alertCheckValues, {
              candleRestricted: actorCandleRestricted,
            }),
          });
        return;
      }

      const actorIsOfficial =
        Array.isArray(actorRow.badges) &&
        (actorRow.badges.includes(TASHAAN_BADGE_MARKER) ||
          actorRow.badges.includes(LEGACY_TASHAN_BADGE_MARKER) ||
          actorRow.badges.includes(LEGACY_GUPSHUP_BADGE_MARKER));
      const actorIsOwner = Boolean(actorRow.is_admin) || isOwnerAdminEmailServer(actorRow.email);

      if (!actorIsOfficial && !actorIsOwner) {
        res.status(403).json({
          error: 'Only Tashaan Official accounts or the platform owner admin can send official alerts.',
        });
        return;
      }

      const hasSpecialOfficialBadge = (row: SupabaseUserRow): boolean =>
        Array.isArray(row.badges) &&
        (row.badges.includes(TASHAAN_BADGE_MARKER) ||
          row.badges.includes(LEGACY_TASHAN_BADGE_MARKER) ||
          row.badges.includes(LEGACY_GUPSHUP_BADGE_MARKER));

      let senderRow: SupabaseUserRow = actorRow;
      if (requestedSenderId && requestedSenderId !== actorRow.id) {
        if (!actorIsOwner) {
          res.status(403).json({
            error: 'Only the owner admin can broadcast on behalf of another official account.',
          });
          return;
        }
        const chosen = await fetchSupabaseUser(cfg, requestedSenderId);
        if (!chosen) {
          res.status(404).json({ error: 'Selected official sender account was not found.' });
          return;
        }
        senderRow = chosen;
      }

      if (!hasSpecialOfficialBadge(senderRow)) {
        res.status(403).json({
          error:
            'This account only has a regular verified/user status and does not hold our special Tashaan Official badge. Assign the special Tashaan Official badge before broadcasting.',
        });
        return;
      }

      const allUsers = await fetchAllSupabaseUsers(cfg);
      const recipients = allUsers.filter((u) => u.id !== senderRow.id);
      const existingChats = await fetchSenderDirectChats(cfg, senderRow.id);

      const newChatRows: Record<string, unknown>[] = [];
      const messageRows: Record<string, unknown>[] = [];
      const notificationRows: Record<string, unknown>[] = [];
      const chatPatchTasks: Array<{ chatId: string; payload: Record<string, unknown> }> = [];

      for (const recipient of recipients) {
        const matches = existingChats.filter(
          (c) =>
            !c.is_group &&
            Array.isArray(c.participants) &&
            c.participants.includes(senderRow.id) &&
            c.participants.includes(recipient.id) &&
            c.participants.length === 2
        );
        const existingThread = matches.find(
          (c) => c.nicknames?.[OFFICIAL_UPDATES_THREAD_KEY] === '1'
        );

        const mergedNicknames: Record<string, string> = {
          ...(existingThread?.nicknames || {}),
          [OFFICIAL_CHAT_KEY]: GUPSHUP_CHAT_VALUE,
          [BROADCAST_CHAT_KEY]: '1',
          [OFFICIAL_UPDATES_THREAD_KEY]: '1',
        };

        let chatId: string;
        if (existingThread) {
          chatId = existingThread.id;
          const nextUnreads = { ...(existingThread.unread_counts || {}) };
          nextUnreads[recipient.id] = (Number(nextUnreads[recipient.id]) || 0) + 1;
          const nextDeleted = Array.isArray(existingThread.deleted_by)
            ? existingThread.deleted_by.filter((id) => id !== recipient.id)
            : [];
          const nextAdmins = Array.from(
            new Set([...(existingThread.admins || []), senderRow.id])
          );
          chatPatchTasks.push({
            chatId,
            payload: {
              admins: nextAdmins,
              nicknames: mergedNicknames,
              deleted_by: nextDeleted,
              unread_counts: nextUnreads,
              last_message_text: previewText,
              last_message_type: 'text',
              last_message_sender_id: senderRow.id,
              last_message_at: nowIso,
              updated_at: nowIso,
            },
          });
        } else {
          chatId = crypto.randomUUID();
          newChatRows.push({
            id: chatId,
            is_group: false,
            restrict_group_info: false,
            participants: [senderRow.id, recipient.id],
            admins: [senderRow.id],
            nicknames: mergedNicknames,
            theme_id: 'live-nebula',
            pinned_by: [],
            locked_by: [],
            deleted_by: [],
            unread_counts: { [recipient.id]: 1 },
            last_message_text: previewText,
            last_message_type: 'text',
            last_message_sender_id: senderRow.id,
            last_message_at: nowIso,
            created_at: nowIso,
            updated_at: nowIso,
          });
        }

        messageRows.push({
          id: crypto.randomUUID(),
          chat_id: chatId,
          sender_id: senderRow.id,
          text: formattedMessageText,
          type: 'text',
          media_meta: {
            officialAlert: officialAlertMeta,
          },
          reactions: {},
          is_hidden: false,
          hidden_emoji: '👀',
          revealed_by: [],
          is_view_once: false,
          viewed_by: [],
          is_edited: false,
          is_deleted: false,
          is_read: false,
          seen_by: [],
          is_delivered: true,
          created_at: nowIso,
          updated_at: nowIso,
        });

        notificationRows.push({
          id: crypto.randomUUID(),
          recipient_id: recipient.id,
          actor_id: senderRow.id,
          // Uses existing CHECK-constraint allowed type with official alert encoded payload
          type: 'follow_accepted',
          entity_id: chatId,
          message: `${OFFICIAL_ALERT_NOTIF_PREFIX}${JSON.stringify({
            alertId,
            category,
            title,
            body: message.slice(0, 260),
            chatId,
            ...(actionTab ? { actionTab } : {}),
            ...(ctaLabel ? { ctaLabel } : {}),
          })}`,
          is_read: false,
          created_at: nowIso,
        });
      }

      const supabaseHeaders = {
        apikey: cfg.apiKey,
        Authorization: `Bearer ${cfg.authBearer}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      };

      // 1. Insert new 1:1 official chats in batches
      for (let i = 0; i < newChatRows.length; i += 50) {
        const chunk = newChatRows.slice(i, i + 50);
        const insertChatRes = await fetch(`${cfg.url}/rest/v1/chats`, {
          method: 'POST',
          headers: supabaseHeaders,
          body: JSON.stringify(chunk),
          signal: AbortSignal.timeout(10000),
        });
        if (!insertChatRes.ok) {
          const detail = await insertChatRes.text().catch(() => '');
          res.status(502).json({
            error: `Could not create official update threads (${insertChatRes.status}). ${detail.slice(0, 140)}`,
          });
          return;
        }
      }

      // 2. Patch existing threads in small parallel batches (best-effort per thread)
      for (let i = 0; i < chatPatchTasks.length; i += 10) {
        const batch = chatPatchTasks.slice(i, i + 10);
        await Promise.allSettled(
          batch.map((task) =>
            fetch(`${cfg.url}/rest/v1/chats?id=eq.${encodeURIComponent(task.chatId)}`, {
              method: 'PATCH',
              headers: supabaseHeaders,
              body: JSON.stringify(task.payload),
              signal: AbortSignal.timeout(12000),
            })
          )
        );
      }

      // 3. Insert messages in batches
      for (let i = 0; i < messageRows.length; i += 50) {
        const chunk = messageRows.slice(i, i + 50);
        const insertMsgRes = await fetch(`${cfg.url}/rest/v1/messages`, {
          method: 'POST',
          headers: supabaseHeaders,
          body: JSON.stringify(chunk),
          signal: AbortSignal.timeout(12000),
        });
        if (!insertMsgRes.ok) {
          const detail = await insertMsgRes.text().catch(() => '');
          res.status(502).json({
            error: `Could not deliver official messages (${insertMsgRes.status}). ${detail.slice(0, 140)}`,
          });
          return;
        }
      }

      // 4. Insert notifications in batches (best-effort)
      for (let i = 0; i < notificationRows.length; i += 50) {
        const chunk = notificationRows.slice(i, i + 50);
        await fetch(`${cfg.url}/rest/v1/notifications`, {
          method: 'POST',
          headers: supabaseHeaders,
          body: JSON.stringify(chunk),
          signal: AbortSignal.timeout(10000),
        }).catch(() => {});
      }

      const recipientIds = recipients.map((u) => u.id);
      let pushSentCount = 0;
      if (sendPush) {
        try {
          pushSentCount = await dispatchBatchedPush(recipientIds, {
            category: 'social',
            title: `${title} · ${senderRow.display_name}`,
            body: message.slice(0, 160),
            maskedTitle: 'Tashaan',
            maskedBody: 'New official Tashaan update',
            tab: 'chats',
            tag: `tashaan-official-${alertId}`,
          });
        } catch (pushErr) {
          console.warn('[official-alerts] Non-fatal push error:', pushErr);
        }
      }

      const record: ServerOfficialAlertRecord = {
        id: alertId,
        senderId: senderRow.id,
        senderHandle: senderRow.handle,
        senderName: senderRow.display_name,
        senderAvatar: senderRow.avatar_url || '',
        actorUserId: actorRow.id,
        category,
        title,
        message,
        ...(bannerUrl ? { bannerUrl } : {}),
        ...(highlights.length > 0 ? { highlights } : {}),
        ...(pollQuestion && pollOptions.length >= 2 ? { pollQuestion, pollOptions } : {}),
        ...(actionTab ? { actionTab } : {}),
        ...(ctaLabel ? { ctaLabel } : {}),
        recipientCount: recipients.length,
        pushSentCount,
        createdAt: nowIso,
      };

      await persistHistory([record, ...loadHistorySync()]);
      io?.emit('official:alert', {
        alert: record,
        senderId: senderRow.id,
        previewText,
        encodedNotifMessage,
      });

      res.status(201).json({
        ok: true,
        mode: 'live',
        alert: record,
        recipientCount: recipients.length,
        pushSentCount,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to send official alert broadcast.',
      });
    }
  });
}
