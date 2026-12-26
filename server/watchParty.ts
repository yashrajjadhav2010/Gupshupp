import crypto from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import {
  authenticateBearerRequest,
  checkSupabaseBlockedPair,
  fetchSupabaseUserProfile,
  isLiveAuthConfigured,
  type ServerCallParticipant,
} from './callSignaling.ts';
import { sendPushToUsers } from './pushRoutes.ts';
import {
  containsRestrictedEmoji,
  getEffectiveRestrictedEmojis,
  getRestrictedEmojiError,
  RESTRICTED_EMOJI_ERROR,
  type VaultEmojiRestrictionFields,
} from './restrictedContent.ts';

export type WatchPartyVisibility = 'public' | 'private';
export type WatchPartyRoomStatus = 'active' | 'closed';

export interface ServerWatchPartyParticipant {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string;
  is_verified?: boolean;
  isHost: boolean;
  online: boolean;
  joinedAt: string;
  lastSeenAt: string;
}

export interface ServerWatchPartyVideo {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  setById: string;
  setByName: string;
  setAt: string;
}

export interface ServerWatchPartyPlayback {
  isPlaying: boolean;
  positionSec: number;
  updatedAt: string;
  updatedAtMs: number;
  updatedById: string;
  rev: number;
}

export interface ServerWatchPartyChatReplyPreview {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
}

export interface ServerWatchPartyChatMessage {
  id: string;
  senderId: string;
  senderHandle: string;
  senderName: string;
  senderAvatar: string;
  senderVerified?: boolean;
  text: string;
  mentions: string[];
  replyTo?: ServerWatchPartyChatReplyPreview | null;
  reactions: Record<string, string[]>;
  isSystem?: boolean;
  createdAt: string;
}

export interface ServerWatchPartyRoom {
  code: string;
  name: string;
  visibility: WatchPartyVisibility;
  hasPassword: boolean;
  passwordHash: string | null;
  allowParticipantControl: boolean;
  maxParticipants: number;
  hostId: string;
  status: WatchPartyRoomStatus;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  closedAt: string | null;
  currentVideo: ServerWatchPartyVideo | null;
  playback: ServerWatchPartyPlayback;
  participants: ServerWatchPartyParticipant[];
  invitedUserIds: string[];
  kickedUserIds: string[];
  messages: ServerWatchPartyChatMessage[];
}

export interface PublicWatchPartySummary {
  code: string;
  name: string;
  visibility: WatchPartyVisibility;
  hasPassword: boolean;
  allowParticipantControl: boolean;
  maxParticipants: number;
  status: WatchPartyRoomStatus;
  host: {
    id: string;
    handle: string;
    display_name: string;
    avatar_url: string;
    is_verified?: boolean;
  };
  participantCount: number;
  onlineCount: number;
  participants: Array<{
    id: string;
    handle: string;
    display_name: string;
    avatar_url: string;
    is_verified?: boolean;
    isHost: boolean;
    online: boolean;
  }>;
  currentVideo: ServerWatchPartyVideo | null;
  isPlaying: boolean;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'watch_parties.json');
const MAX_STORED_ROOMS = 300;
const MAX_ROOM_MESSAGES = 160;
const DEFAULT_MAX_PARTICIPANTS = 24;
const ROOM_IDLE_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const MAX_POSITION_SEC = 86_400; // 24 hours
const ROOM_CODE_REGEX = /^[A-Z0-9]{4,12}$/;
const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const ALLOWED_CHAT_REACTIONS = new Set(['❤️', '😂', '😮', '🔥', '👏', '🎉', '💜', '👀', '🍿']);
const ALLOWED_LIVE_REACTIONS = new Set(['❤️', '😂', '😮', '🔥', '👏', '🎉', '😭', '🤯', '🍿', '💜']);
const CHAT_RATE_WINDOW_MS = 5_000;
const CHAT_RATE_MAX = 12;
const REACTION_RATE_WINDOW_MS = 3_000;
const REACTION_RATE_MAX = 24;
const PASSWORD_FAIL_WINDOW_MS = 5 * 60 * 1000;
const PASSWORD_FAIL_MAX = 6;
const WATCH_PARTY_NOTIF_ENTITY_ID = 'tashan:watch_party:v1';
const WATCH_PARTY_NOTIF_PREFIX = 'tashan:watch_party:v1:';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

let memoryRooms: Map<string, ServerWatchPartyRoom> | null = null;
let writeQueue: Promise<void> = Promise.resolve();
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function generateRoomCode(existing: Map<string, ServerWatchPartyRoom>): string {
  for (let attempt = 0; attempt < 25; attempt++) {
    const bytes = crypto.randomBytes(8);
    let out = '';
    for (let i = 0; i < 8; i++) {
      out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!existing.has(out)) return out;
  }
  return `WP${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function hashRoomPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyRoomPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash) return true;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const expected = Buffer.from(hexHash, 'hex');
    const actual = crypto.scryptSync(password, salt, 32);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function sanitizePlainText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function safeYouTubeThumbnail(raw: unknown, videoId: string): string {
  const fallback = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  if (typeof raw !== 'string') return fallback;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'i.ytimg.com' || parsed.hostname.endsWith('.ytimg.com'))
    ) {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function safeAvatarUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeProfileSummary(
  userId: string,
  raw?: Partial<ServerCallParticipant> | null
): {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string;
  is_verified: boolean;
} {
  return {
    id: userId,
    handle: sanitizePlainText(raw?.handle, 40) || userId.slice(0, 40),
    display_name:
      sanitizePlainText(raw?.display_name || raw?.handle, 80) || 'Tashaan User',
    avatar_url: safeAvatarUrl(raw?.avatar_url),
    is_verified: Boolean(raw?.is_verified),
  };
}

function sanitizeVideoInput(
  raw: unknown,
  actorId: string,
  actorName: string
): ServerWatchPartyVideo | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const videoId = typeof obj.videoId === 'string' ? obj.videoId.trim() : '';
  if (!YOUTUBE_ID_REGEX.test(videoId)) return null;
  const title =
    sanitizePlainText(obj.title, 160) || `YouTube Video (${videoId})`;
  const channel = sanitizePlainText(obj.channel, 90) || 'YouTube';
  return {
    videoId,
    title,
    channel,
    thumbnail: safeYouTubeThumbnail(obj.thumbnail, videoId),
    setById: actorId,
    setByName: sanitizePlainText(actorName, 80) || 'Friend',
    setAt: new Date().toISOString(),
  };
}

function extractMentions(text: string): string[] {
  const matches = text.match(/@([a-zA-Z0-9_.-]{2,40})/g) || [];
  const unique = new Set<string>();
  for (const m of matches) {
    unique.add(m.slice(1).toLowerCase());
    if (unique.size >= 10) break;
  }
  return Array.from(unique);
}

function isRoomExpired(room: ServerWatchPartyRoom, nowMs = Date.now()): boolean {
  if (room.status === 'closed') return false;
  const expMs = Date.parse(room.expiresAt);
  return Number.isFinite(expMs) && nowMs > expMs;
}

function refreshRoomExpiry(room: ServerWatchPartyRoom): void {
  const nowIso = new Date().toISOString();
  room.updatedAt = nowIso;
  room.expiresAt = new Date(Date.now() + ROOM_IDLE_TTL_MS).toISOString();
}

function computeLivePosition(playback: ServerWatchPartyPlayback, nowMs = Date.now()): number {
  if (!playback.isPlaying) return Math.max(0, playback.positionSec);
  const elapsedSec = Math.max(0, (nowMs - playback.updatedAtMs) / 1000);
  return Math.min(MAX_POSITION_SEC, Math.max(0, playback.positionSec + elapsedSec));
}

function toSummary(room: ServerWatchPartyRoom): PublicWatchPartySummary {
  const hostPart = room.participants.find((p) => p.id === room.hostId) || room.participants[0];
  const onlineCount = room.participants.filter((p) => p.online).length;
  return {
    code: room.code,
    name: room.name,
    visibility: room.visibility,
    hasPassword: room.hasPassword,
    allowParticipantControl: room.allowParticipantControl,
    maxParticipants: room.maxParticipants,
    status: room.status,
    host: hostPart
      ? {
          id: hostPart.id,
          handle: hostPart.handle,
          display_name: hostPart.display_name,
          avatar_url: hostPart.avatar_url,
          is_verified: hostPart.is_verified,
        }
      : {
          id: room.hostId,
          handle: 'host',
          display_name: 'Host',
          avatar_url: '',
        },
    participantCount: room.participants.length,
    onlineCount,
    participants: room.participants.slice(0, 24).map((p) => ({
      id: p.id,
      handle: p.handle,
      display_name: p.display_name,
      avatar_url: p.avatar_url,
      is_verified: p.is_verified,
      isHost: p.isHost,
      online: p.online,
    })),
    currentVideo: room.currentVideo,
    isPlaying: room.playback.isPlaying,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
    expiresAt: room.expiresAt,
  };
}

function toClientRoom(room: ServerWatchPartyRoom) {
  return {
    code: room.code,
    name: room.name,
    visibility: room.visibility,
    hasPassword: room.hasPassword,
    allowParticipantControl: room.allowParticipantControl,
    maxParticipants: room.maxParticipants,
    hostId: room.hostId,
    status: room.status,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
    expiresAt: room.expiresAt,
    closedAt: room.closedAt,
    currentVideo: room.currentVideo,
    playback: room.playback,
    participants: room.participants,
    messages: room.messages,
  };
}

function loadRoomsSync(): Map<string, ServerWatchPartyRoom> {
  if (memoryRooms) return memoryRooms;
  const map = new Map<string, ServerWatchPartyRoom>();
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (!item || typeof item !== 'object') continue;
          const r = item as Partial<ServerWatchPartyRoom>;
          if (!r.code || !ROOM_CODE_REGEX.test(r.code) || !r.hostId || !r.name) continue;
          const normalized: ServerWatchPartyRoom = {
            code: r.code,
            name: sanitizePlainText(r.name, 80) || 'Watch Party',
            visibility: r.visibility === 'private' ? 'private' : 'public',
            hasPassword: Boolean(r.passwordHash),
            passwordHash: typeof r.passwordHash === 'string' ? r.passwordHash : null,
            allowParticipantControl: Boolean(r.allowParticipantControl),
            maxParticipants:
              typeof r.maxParticipants === 'number' && Number.isFinite(r.maxParticipants)
                ? Math.min(30, Math.max(2, Math.round(r.maxParticipants)))
                : DEFAULT_MAX_PARTICIPANTS,
            hostId: String(r.hostId),
            status: r.status === 'closed' ? 'closed' : 'active',
            createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
            updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
            expiresAt:
              typeof r.expiresAt === 'string'
                ? r.expiresAt
                : new Date(Date.now() + ROOM_IDLE_TTL_MS).toISOString(),
            closedAt: typeof r.closedAt === 'string' ? r.closedAt : null,
            currentVideo: r.currentVideo || null,
            playback: r.playback || {
              isPlaying: false,
              positionSec: 0,
              updatedAt: new Date().toISOString(),
              updatedAtMs: Date.now(),
              updatedById: String(r.hostId),
              rev: 1,
            },
            participants: Array.isArray(r.participants)
              ? r.participants.map((p) => ({
                  ...p,
                  online: false, // Reset online flags cleanly on server restart until sockets reconnect
                }))
              : [],
            invitedUserIds: Array.isArray(r.invitedUserIds) ? r.invitedUserIds : [],
            kickedUserIds: Array.isArray(r.kickedUserIds) ? r.kickedUserIds : [],
            messages: Array.isArray(r.messages) ? r.messages.slice(-MAX_ROOM_MESSAGES) : [],
          };
          // Pause playback on cold boot so videos don't silently advance while server was offline
          normalized.playback.isPlaying = false;
          map.set(normalized.code, normalized);
          if (map.size >= MAX_STORED_ROOMS) break;
        }
      }
    }
  } catch {
    // Start fresh if unreadable
  }
  memoryRooms = map;
  return memoryRooms;
}

function persistRooms(rooms: Map<string, ServerWatchPartyRoom>): Promise<void> {
  if (persistTimer) return writeQueue;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    if (rooms.size > MAX_STORED_ROOMS) {
      const sorted = Array.from(rooms.values()).sort(
        (a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt)
      );
      for (const old of sorted) {
        if (rooms.size <= MAX_STORED_ROOMS) break;
        if (old.status === 'closed' || isRoomExpired(old)) {
          rooms.delete(old.code);
        }
      }
    }

    const snapshot = JSON.stringify(Array.from(rooms.values()).slice(-MAX_STORED_ROOMS));
    writeQueue = writeQueue
      .then(async () => {
        await fsp.mkdir(DATA_DIR, { recursive: true });
        await fsp.writeFile(DATA_FILE, snapshot, 'utf8');
      })
      .catch((err) => {
        console.error('Failed to persist watch parties:', err);
      });
  }, 1500);
  return writeQueue;
}

async function resolveAuthenticatedUser(req: Request): Promise<{
  userId: string;
  authMode: 'clerk' | 'preview';
  profile: {
    id: string;
    handle: string;
    display_name: string;
    avatar_url: string;
    is_verified: boolean;
  };
  token: string;
}> {
  const auth = await authenticateBearerRequest(req);
  const liveMode = isLiveAuthConfigured();
  let resolved = sanitizeProfileSummary(auth.userId, auth.profile);
  const readFallbackProfile = (): Partial<ServerCallParticipant> | null => {
    const bodyProfile = (req.body as Record<string, unknown> | undefined)?.profile as
      | Partial<ServerCallParticipant>
      | undefined;
    if (bodyProfile && typeof bodyProfile === 'object') {
      return bodyProfile;
    }
    const headerProfileRaw = req.headers['x-tashan-profile'];
    if (typeof headerProfileRaw === 'string' && headerProfileRaw.trim()) {
      try {
        const raw = headerProfileRaw.trim();
        const decoded = raw.startsWith('{') ? raw : decodeURIComponent(raw);
        return JSON.parse(decoded) as Partial<ServerCallParticipant>;
      } catch {
        return null;
      }
    }
    return null;
  };

  if (liveMode) {
    const dbProfile = await fetchSupabaseUserProfile(auth.userId, auth.token);
    if (dbProfile) {
      resolved = sanitizeProfileSummary(auth.userId, dbProfile);
    } else {
      const fallback = readFallbackProfile();
      if (fallback) {
        resolved = sanitizeProfileSummary(auth.userId, fallback);
      }
    }
  } else {
    const fallback = readFallbackProfile();
    if (fallback) {
      resolved = sanitizeProfileSummary(auth.userId, { ...resolved, ...fallback });
    }
  }
  return {
    userId: auth.userId,
    authMode: auth.authMode,
    profile: resolved,
    token: auth.token,
  };
}

async function insertSupabaseWatchPartyNotifications(params: {
  recipientIds: string[];
  actorId: string;
  kind: 'invite' | 'public_live';
  room: ServerWatchPartyRoom;
  hostName: string;
  bearerToken?: string;
}): Promise<void> {
  const sbUrl = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!sbUrl || (!serviceKey && !anonKey)) return;
  const targets = Array.from(new Set(params.recipientIds)).filter((id) => id && id !== params.actorId);
  if (targets.length === 0) return;

  const payloadMessage = `${WATCH_PARTY_NOTIF_PREFIX}${JSON.stringify({
    kind: params.kind,
    code: params.room.code,
    roomName: params.room.name.slice(0, 80),
    hostId: params.room.hostId,
    hostName: params.hostName.slice(0, 60),
    ...(params.room.currentVideo?.title
      ? { videoTitle: params.room.currentVideo.title.slice(0, 90) }
      : {}),
  })}`;

  try {
    const rows = targets.slice(0, 50).map((recipientId) => ({
      recipient_id: recipientId,
      actor_id: params.actorId,
      type: 'blink_mention',
      entity_id: WATCH_PARTY_NOTIF_ENTITY_ID,
      message: payloadMessage,
      is_read: false,
    }));

    await fetch(`${sbUrl}/rest/v1/notifications`, {
      method: 'POST',
      headers: {
        apikey: serviceKey || anonKey,
        Authorization: `Bearer ${serviceKey || params.bearerToken || anonKey}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(rows),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Non-fatal: Socket.IO and Web Push still deliver in real time
  }
}

async function filterFriendsOptedIntoPublicAlerts(
  candidateIds: string[],
  bearerToken?: string
): Promise<string[]> {
  const clean = Array.from(new Set(candidateIds.filter((id) => typeof id === 'string' && id.trim())));
  if (clean.length === 0) return [];
  if (!isLiveAuthConfigured()) return clean;

  const sbUrl = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!sbUrl || (!serviceKey && !anonKey)) return clean;

  try {
    const inList = clean
      .slice(0, 60)
      .map((id) => `"${id.replace(/"/g, '')}"`)
      .join(',');
    const res = await fetch(
      `${sbUrl}/rest/v1/users?id=in.(${encodeURIComponent(inList)})&select=id,vault_settings`,
      {
        headers: {
          apikey: serviceKey || anonKey,
          Authorization: `Bearer ${serviceKey || bearerToken || anonKey}`,
        },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return clean;
    const rows = (await res.json()) as Array<{
      id: string;
      vault_settings?: { watchPartyAlerts?: boolean } | null;
    }>;
    const map = new Map(rows.map((r) => [r.id, r.vault_settings]));
    return clean.filter((id) => {
      const settings = map.get(id);
      return settings?.watchPartyAlerts !== false;
    });
  } catch {
    return clean;
  }
}

const emojiRestrictionCache = new Map<string, { emojis: string[]; checkedAt: number }>();
const EMOJI_RESTRICTION_CACHE_MS = 15_000;

async function getUserRestrictedEmojis(
  userId: string,
  bearerToken?: string | null
): Promise<string[]> {
  if (!userId || !isLiveAuthConfigured()) return [];
  const cached = emojiRestrictionCache.get(userId);
  if (cached && Date.now() - cached.checkedAt < EMOJI_RESTRICTION_CACHE_MS) {
    return cached.emojis;
  }
  const sbUrl = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!sbUrl || (!serviceKey && !anonKey)) return [];
  try {
    const res = await fetch(
      `${sbUrl}/rest/v1/users?id=eq.${encodeURIComponent(userId)}&select=vault_settings&limit=1`,
      {
        headers: {
          apikey: serviceKey || anonKey,
          Authorization: `Bearer ${serviceKey || bearerToken || anonKey}`,
        },
        signal: AbortSignal.timeout(3500),
      }
    );
    if (!res.ok) return cached?.emojis ?? [];
    const rows = (await res.json()) as Array<{
      vault_settings?: VaultEmojiRestrictionFields | null;
    }>;
    const emojis = getEffectiveRestrictedEmojis(rows[0]?.vault_settings);
    emojiRestrictionCache.set(userId, { emojis, checkedAt: Date.now() });
    return emojis;
  } catch {
    return cached?.emojis ?? [];
  }
}

export function attachWatchParty(app: Express, io: SocketIOServer): void {
  const rooms = loadRoomsSync();
  const passwordFailures = new Map<string, number[]>();
  const liveMode = isLiveAuthConfigured();

  const wpRoomChannel = (code: string) => `wp:${code}`;

  let lobbyBroadcastTimer: ReturnType<typeof setTimeout> | null = null;
  function emitLobbyUpdated(): void {
    if (lobbyBroadcastTimer) return;
    lobbyBroadcastTimer = setTimeout(() => {
      lobbyBroadcastTimer = null;
      io.emit('wp:lobby_updated', { atMs: Date.now() });
    }, 2500);
  }

  function emitNotificationToUsers(
    recipientIds: string[],
    payload: {
      id: string;
      actorId: string;
      actorName: string;
      kind: 'invite' | 'public_live';
      room: ServerWatchPartyRoom;
    }
  ): void {
    const message = `${WATCH_PARTY_NOTIF_PREFIX}${JSON.stringify({
      kind: payload.kind,
      code: payload.room.code,
      roomName: payload.room.name.slice(0, 80),
      hostId: payload.room.hostId,
      hostName: payload.actorName.slice(0, 60),
      ...(payload.room.currentVideo?.title
        ? { videoTitle: payload.room.currentVideo.title.slice(0, 90) }
        : {}),
    })}`;

    const createdAt = new Date().toISOString();
    const uniqueRecipients = new Set(recipientIds);
    for (const uid of uniqueRecipients) {
      if (!uid) continue;
      io.to(`user:${uid}`).emit('wp:notification', {
        notification: {
          id: payload.id,
          recipient_id: uid,
          actor_id: payload.actorId,
          type: 'blink_mention',
          entity_id: WATCH_PARTY_NOTIF_ENTITY_ID,
          message,
          is_read: false,
          created_at: createdAt,
        },
        code: payload.room.code,
        roomName: payload.room.name,
        kind: payload.kind,
      });
    }
  }

  async function dispatchRoomAlerts(params: {
    room: ServerWatchPartyRoom;
    actorId: string;
    actorName: string;
    inviteUserIds: string[];
    publicAlertFriendIds: string[];
    bearerToken?: string;
  }): Promise<void> {
    const { room, actorId, actorName, inviteUserIds, publicAlertFriendIds, bearerToken } = params;
    const invitedUnique = Array.from(new Set(inviteUserIds)).filter(
      (id) => id && id !== actorId && !room.kickedUserIds.includes(id)
    );

    if (invitedUnique.length > 0) {
      emitNotificationToUsers(invitedUnique, {
        id: `wpnotif_inv_${room.code}_${Date.now()}`,
        actorId,
        actorName,
        kind: 'invite',
        room,
      });

      void insertSupabaseWatchPartyNotifications({
        recipientIds: invitedUnique,
        actorId,
        kind: 'invite',
        room,
        hostName: actorName,
        bearerToken,
      });

      void sendPushToUsers(invitedUnique, {
        category: 'social',
        title: `${actorName} invited you to Watch Party`,
        body: `Join "${room.name}"${room.currentVideo ? ` · ${room.currentVideo.title}` : ''}`,
        maskedTitle: 'Tashaan Watch Party Invite',
        maskedBody: 'A friend invited you to watch together on Tashaan',
        url: `/watch/${encodeURIComponent(room.code)}`,
        tab: 'watch',
        tag: `tashan-wp-invite-${room.code}`,
      });
    }

    if (room.visibility === 'public' && publicAlertFriendIds.length > 0) {
      const invitedSet = new Set(invitedUnique);
      const candidates = publicAlertFriendIds.filter(
        (id) => id && id !== actorId && !invitedSet.has(id)
      );
      const optedIn = await filterFriendsOptedIntoPublicAlerts(candidates, bearerToken);
      if (optedIn.length > 0) {
        emitNotificationToUsers(optedIn, {
          id: `wpnotif_pub_${room.code}_${Date.now()}`,
          actorId,
          actorName,
          kind: 'public_live',
          room,
        });

        void insertSupabaseWatchPartyNotifications({
          recipientIds: optedIn,
          actorId,
          kind: 'public_live',
          room,
          hostName: actorName,
          bearerToken,
        });

        void sendPushToUsers(optedIn, {
          category: 'social',
          title: `${actorName} started a Watch Party`,
          body: `"${room.name}" is live now on Tashaan`,
          maskedTitle: 'Live Watch Party',
          maskedBody: 'A friend is watching live on Tashaan',
          url: `/watch/${encodeURIComponent(room.code)}`,
          tab: 'watch',
          tag: `tashan-wp-live-${room.code}`,
        });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // REST Endpoints
  // ---------------------------------------------------------------------------

  // Lobby: discoverable public rooms + friends currently watching + recently joined rooms
  app.get('/api/watch-party/rooms', async (req: Request, res: Response) => {
    let auth: Awaited<ReturnType<typeof resolveAuthenticatedUser>>;
    try {
      auth = await resolveAuthenticatedUser(req);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication required';
      console.warn('[watch-party] Lobby auth failed:', msg);
      res.status(401).json({ error: 'Authentication required to browse Watch Parties.' });
      return;
    }

    try {
      const rawFriends = typeof req.query.friendIds === 'string' ? req.query.friendIds : '';
      const friendSet = new Set(
        rawFriends
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 200)
      );

      const nowMs = Date.now();
      const publicRooms: PublicWatchPartySummary[] = [];
      const friendsWatching: PublicWatchPartySummary[] = [];
      const recentRooms: Array<PublicWatchPartySummary & { canRejoin: boolean }> = [];

      for (const room of rooms.values()) {
        const expired = isRoomExpired(room, nowMs);
        const isClosed = room.status === 'closed' || expired;
        const isParticipant = room.participants.some((p) => p.id === auth.userId);
        const isKicked = room.kickedUserIds.includes(auth.userId);

        if (isParticipant) {
          recentRooms.push({
            ...toSummary(room),
            canRejoin: !isClosed && !isKicked,
          });
        }

        if (isClosed || isKicked) continue;

        // Strict privacy rule: private rooms NEVER appear in public discovery or friends watching
        if (room.visibility === 'public') {
          const summary = toSummary(room);
          publicRooms.push(summary);

          const hasFriendInside =
            friendSet.has(room.hostId) ||
            room.participants.some((p) => friendSet.has(p.id) && p.id !== auth.userId);
          if (hasFriendInside) {
            friendsWatching.push(summary);
          }
        }
      }

      publicRooms.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
      friendsWatching.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
      recentRooms.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

      res.json({
        publicRooms: publicRooms.slice(0, 40),
        friendsWatching: friendsWatching.slice(0, 20),
        recentRooms: recentRooms.slice(0, 12),
        serverNowMs: nowMs,
      });
    } catch (err) {
      console.error('[watch-party] Lobby error:', err);
      res.status(500).json({ error: 'Unable to load Watch Party rooms right now.' });
    }
  });

  // Create a Watch Party room
  app.post('/api/watch-party/create', async (req: Request, res: Response) => {
    let auth: Awaited<ReturnType<typeof resolveAuthenticatedUser>>;
    try {
      auth = await resolveAuthenticatedUser(req);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication required';
      console.warn('[watch-party] Create auth failed:', msg);
      res.status(401).json({ error: 'Authentication required to create a Watch Party.' });
      return;
    }

    try {
      const body = (req.body || {}) as Record<string, unknown>;

      const name = sanitizePlainText(body.name, 80);
      if (!name || name.length < 2) {
        res.status(400).json({ error: 'Please enter a room name (at least 2 characters).' });
        return;
      }
      const restrictedEmojis = await getUserRestrictedEmojis(auth.userId, auth.token);
      if (restrictedEmojis.length > 0 && containsRestrictedEmoji(name, { restrictedEmojis })) {
        res
          .status(400)
          .json({ error: getRestrictedEmojiError(name, { restrictedEmojis }) || RESTRICTED_EMOJI_ERROR });
        return;
      }

      const visibility: WatchPartyVisibility =
        body.visibility === 'private' ? 'private' : 'public';
      const rawPassword = typeof body.password === 'string' ? body.password.trim() : '';
      if (rawPassword && (rawPassword.length < 3 || rawPassword.length > 64)) {
        res.status(400).json({
          error: 'Room password must be between 3 and 64 characters (or leave blank).',
        });
        return;
      }

      const allowParticipantControl = Boolean(body.allowParticipantControl);
      const maxParticipantsRaw = Number(body.maxParticipants);
      const maxParticipants =
        Number.isFinite(maxParticipantsRaw) && maxParticipantsRaw >= 2
          ? Math.min(30, Math.round(maxParticipantsRaw))
          : DEFAULT_MAX_PARTICIPANTS;

      const initialVideo = sanitizeVideoInput(
        body.initialVideo,
        auth.userId,
        auth.profile.display_name
      );

      const inviteUserIds = Array.isArray(body.inviteUserIds)
        ? body.inviteUserIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 120))
            .slice(0, 40)
        : [];

      const publicAlertFriendIds = Array.isArray(body.publicAlertFriendIds)
        ? body.publicAlertFriendIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 120))
            .slice(0, 60)
        : [];

      const code = generateRoomCode(rooms);
      const nowIso = new Date().toISOString();
      const nowMs = Date.now();

      const room: ServerWatchPartyRoom = {
        code,
        name,
        visibility,
        hasPassword: Boolean(rawPassword),
        passwordHash: rawPassword ? hashRoomPassword(rawPassword) : null,
        allowParticipantControl,
        maxParticipants,
        hostId: auth.userId,
        status: 'active',
        createdAt: nowIso,
        updatedAt: nowIso,
        expiresAt: new Date(nowMs + ROOM_IDLE_TTL_MS).toISOString(),
        closedAt: null,
        currentVideo: initialVideo,
        playback: {
          isPlaying: Boolean(initialVideo),
          positionSec: 0,
          updatedAt: nowIso,
          updatedAtMs: nowMs,
          updatedById: auth.userId,
          rev: 1,
        },
        participants: [
          {
            ...auth.profile,
            isHost: true,
            online: true,
            joinedAt: nowIso,
            lastSeenAt: nowIso,
          },
        ],
        invitedUserIds: Array.from(new Set(inviteUserIds)),
        kickedUserIds: [],
        messages: [
          {
            id: `wpm_sys_${nowMs}`,
            senderId: auth.userId,
            senderHandle: auth.profile.handle,
            senderName: auth.profile.display_name,
            senderAvatar: auth.profile.avatar_url,
            senderVerified: auth.profile.is_verified,
            text: `${auth.profile.display_name} created "${name}"${
              initialVideo ? ` and queued "${initialVideo.title}"` : ''
            }.`,
            mentions: [],
            replyTo: null,
            reactions: {},
            isSystem: true,
            createdAt: nowIso,
          },
        ],
      };

      rooms.set(code, room);
      void persistRooms(rooms);
      emitLobbyUpdated();

      void dispatchRoomAlerts({
        room,
        actorId: auth.userId,
        actorName: auth.profile.display_name,
        inviteUserIds,
        publicAlertFriendIds,
        bearerToken: auth.token,
      });

      res.status(201).json({
        room: toClientRoom(room),
        serverNowMs: nowMs,
      });
    } catch (err) {
      console.error('[watch-party] Create error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to create Watch Party room.',
      });
    }
  });

  // Pre-join preview lookup by room code (supports public & code/invite lookup for private rooms without exposing passwordHash)
  app.get('/api/watch-party/lookup/:code', async (req: Request, res: Response) => {
    const code = String(req.params.code || '')
      .trim()
      .toUpperCase();
    if (!ROOM_CODE_REGEX.test(code)) {
      res.status(400).json({
        errorCode: 'INVALID_CODE',
        error: 'Enter a valid Watch Party room code (4–12 letters or numbers).',
      });
      return;
    }

    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({
        errorCode: 'NOT_FOUND',
        error: 'No Watch Party room exists with this code. Check the code and try again.',
      });
      return;
    }

    let viewerId = '';
    try {
      const auth = await authenticateBearerRequest(req);
      viewerId = auth.userId;
    } catch {
      // Optional anonymous preflight for public share preview cards
    }

    if (room.status === 'closed') {
      res.status(410).json({
        errorCode: 'CLOSED',
        error: 'This Watch Party has ended and is now closed.',
      });
      return;
    }

    if (isRoomExpired(room)) {
      res.status(410).json({
        errorCode: 'EXPIRED',
        error: 'This Watch Party room has expired due to inactivity.',
      });
      return;
    }

    if (viewerId && room.kickedUserIds.includes(viewerId)) {
      res.status(403).json({
        errorCode: 'KICKED',
        error: 'You were removed from this Watch Party by the host.',
      });
      return;
    }

    const alreadyJoined = Boolean(viewerId && room.participants.some((p) => p.id === viewerId));
    const isInvited = Boolean(viewerId && room.invitedUserIds.includes(viewerId));
    const isFull = room.participants.length >= room.maxParticipants && !alreadyJoined;
    const baseSummary = toSummary(room);
    const hidePrivateRoster = room.visibility === 'private' && !alreadyJoined && !isInvited;

    res.json({
      preview: {
        ...baseSummary,
        participants: hidePrivateRoster ? [] : baseSummary.participants,
        currentVideo: hidePrivateRoster ? null : baseSummary.currentVideo,
        alreadyJoined,
        isFull,
        isInvited,
      },
      ...(isFull
        ? {
            errorCode: 'FULL',
            error: `This Watch Party is full (${room.maxParticipants}/${room.maxParticipants} participants).`,
          }
        : {}),
    });
  });

  // Join a Watch Party room (validates password, capacity, blocks, expiry, kicks)
  app.post('/api/watch-party/:code/join', async (req: Request, res: Response) => {
    let auth: Awaited<ReturnType<typeof resolveAuthenticatedUser>>;
    try {
      auth = await resolveAuthenticatedUser(req);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication required';
      console.warn('[watch-party] Join auth failed:', msg);
      res.status(401).json({ error: 'Authentication required to join a Watch Party.' });
      return;
    }

    try {
      const code = String(req.params.code || '')
        .trim()
        .toUpperCase();
      if (!ROOM_CODE_REGEX.test(code)) {
        res.status(400).json({
          errorCode: 'INVALID_CODE',
          error: 'Invalid room code format.',
        });
        return;
      }

      const room = rooms.get(code);
      if (!room) {
        res.status(404).json({
          errorCode: 'NOT_FOUND',
          error: 'Watch Party room not found.',
        });
        return;
      }

      if (room.status === 'closed') {
        res.status(410).json({
          errorCode: 'CLOSED',
          error: 'This Watch Party has already ended.',
        });
        return;
      }

      if (isRoomExpired(room)) {
        res.status(410).json({
          errorCode: 'EXPIRED',
          error: 'This Watch Party room has expired.',
        });
        return;
      }

      if (room.kickedUserIds.includes(auth.userId)) {
        res.status(403).json({
          errorCode: 'KICKED',
          error: 'You were removed from this Watch Party by the host.',
        });
        return;
      }

      // Prevent joining if host and caller blocked each other
      if (liveMode && room.hostId !== auth.userId) {
        const blocked = await checkSupabaseBlockedPair(auth.userId, room.hostId, auth.token);
        if (blocked) {
          res.status(403).json({
            errorCode: 'BLOCKED',
            error: 'You cannot join this Watch Party due to block settings.',
          });
          return;
        }
      }

      const existingIdx = room.participants.findIndex((p) => p.id === auth.userId);
      const alreadyJoined = existingIdx !== -1;

      if (!alreadyJoined && room.participants.length >= room.maxParticipants) {
        res.status(409).json({
          errorCode: 'FULL',
          error: `This Watch Party is full (${room.maxParticipants}/${room.maxParticipants}).`,
        });
        return;
      }

      // Password validation (host or already-admitted participant bypasses re-entering password on reconnect)
      if (room.hasPassword && room.hostId !== auth.userId && !alreadyJoined) {
        const failKey = `${auth.userId}:${code}`;
        const now = Date.now();
        const recentFails = (passwordFailures.get(failKey) || []).filter(
          (ts) => now - ts < PASSWORD_FAIL_WINDOW_MS
        );
        if (recentFails.length >= PASSWORD_FAIL_MAX) {
          res.status(429).json({
            errorCode: 'RATE_LIMITED',
            error: 'Too many incorrect password attempts. Please try again in a few minutes.',
          });
          return;
        }

        const body = (req.body || {}) as Record<string, unknown>;
        const password = typeof body.password === 'string' ? body.password.trim() : '';
        if (!password) {
          res.status(403).json({
            errorCode: 'PASSWORD_REQUIRED',
            error: 'This room is password protected. Enter the room password to join.',
          });
          return;
        }

        if (!verifyRoomPassword(password, room.passwordHash)) {
          recentFails.push(now);
          passwordFailures.set(failKey, recentFails);
          res.status(403).json({
            errorCode: 'WRONG_PASSWORD',
            error: 'Incorrect room password. Please check and try again.',
          });
          return;
        }
        passwordFailures.delete(failKey);
      }

      const nowIso = new Date().toISOString();
      if (alreadyJoined) {
        room.participants[existingIdx] = {
          ...room.participants[existingIdx],
          ...auth.profile,
          isHost: room.hostId === auth.userId,
          online: true,
          lastSeenAt: nowIso,
        };
      } else {
        room.participants.push({
          ...auth.profile,
          isHost: room.hostId === auth.userId,
          online: true,
          joinedAt: nowIso,
          lastSeenAt: nowIso,
        });
        room.messages.push({
          id: `wpm_sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: auth.userId,
          senderHandle: auth.profile.handle,
          senderName: auth.profile.display_name,
          senderAvatar: auth.profile.avatar_url,
          senderVerified: auth.profile.is_verified,
          text: `${auth.profile.display_name} joined the Watch Party.`,
          mentions: [],
          replyTo: null,
          reactions: {},
          isSystem: true,
          createdAt: nowIso,
        });
        if (room.messages.length > MAX_ROOM_MESSAGES) {
          room.messages = room.messages.slice(-MAX_ROOM_MESSAGES);
        }
      }

      refreshRoomExpiry(room);
      void persistRooms(rooms);

      const nowMs = Date.now();
      io.to(wpRoomChannel(code)).emit('wp:state', {
        room: toClientRoom(room),
        serverNowMs: nowMs,
      });
      emitLobbyUpdated();

      res.json({
        room: toClientRoom(room),
        serverNowMs: nowMs,
      });
    } catch (err) {
      console.error('[watch-party] Join error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to join Watch Party.',
      });
    }
  });

  // Invite additional TASHAN friends to an existing Watch Party
  app.post('/api/watch-party/:code/invite', async (req: Request, res: Response) => {
    let auth: Awaited<ReturnType<typeof resolveAuthenticatedUser>>;
    try {
      auth = await resolveAuthenticatedUser(req);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication required';
      console.warn('[watch-party] Invite auth failed:', msg);
      res.status(401).json({ error: 'Authentication required to send invites.' });
      return;
    }

    try {
      const code = String(req.params.code || '')
        .trim()
        .toUpperCase();
      const room = rooms.get(code);
      if (!room || room.status === 'closed' || isRoomExpired(room)) {
        res.status(404).json({ error: 'Watch Party is unavailable.' });
        return;
      }

      const isMember = room.hostId === auth.userId || room.participants.some((p) => p.id === auth.userId);
      if (!isMember) {
        res.status(403).json({ error: 'Only room participants can send invites.' });
        return;
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const rawIds = Array.isArray(body.userIds) ? body.userIds : [];
      const userIds = Array.from(
        new Set(
          rawIds
            .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
            .map((id) => id.trim().slice(0, 120))
        )
      )
        .filter((id) => id !== auth.userId && !room.kickedUserIds.includes(id))
        .slice(0, 30);

      if (userIds.length === 0) {
        res.status(400).json({ error: 'Select at least one friend to invite.' });
        return;
      }

      room.invitedUserIds = Array.from(new Set([...room.invitedUserIds, ...userIds])).slice(0, 100);
      refreshRoomExpiry(room);
      void persistRooms(rooms);

      void dispatchRoomAlerts({
        room,
        actorId: auth.userId,
        actorName: auth.profile.display_name,
        inviteUserIds: userIds,
        publicAlertFriendIds: [],
        bearerToken: auth.token,
      });

      res.json({ ok: true, invitedCount: userIds.length });
    } catch (err) {
      console.error('[watch-party] Invite error:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Unable to send Watch Party invites.',
      });
    }
  });

  // ---------------------------------------------------------------------------
  // Socket.IO Real-Time Sync & Messaging
  // ---------------------------------------------------------------------------
  io.on('connection', (socket: Socket) => {
    const authData = socket.data as
      | { userId?: string; profile?: ServerCallParticipant; bearerToken?: string }
      | undefined;
    const userId = authData?.userId || '';
    if (!userId) return;

    const getActorProfile = () =>
      sanitizeProfileSummary(userId, authData?.profile);
    const chatTimestamps: number[] = [];
    const reactionTimestamps: number[] = [];
    const joinedWatchCodes = new Set<string>();

    const verifyMembership = (codeRaw: unknown): ServerWatchPartyRoom | null => {
      const code = typeof codeRaw === 'string' ? codeRaw.trim().toUpperCase() : '';
      if (!ROOM_CODE_REGEX.test(code)) return null;
      const room = rooms.get(code);
      if (!room || room.status === 'closed' || isRoomExpired(room)) return null;
      if (room.kickedUserIds.includes(userId)) return null;
      const isMember = room.participants.some((p) => p.id === userId);
      if (!isMember) return null;
      return room;
    };

    // Join Socket.IO room after REST authorization
    socket.on(
      'wp:join_room',
      (payload: { code?: unknown }, ack?: (resp: Record<string, unknown>) => void) => {
        const code = typeof payload?.code === 'string' ? payload.code.trim().toUpperCase() : '';
        const room = rooms.get(code);
        if (!room) {
          ack?.({ ok: false, errorCode: 'NOT_FOUND', error: 'Watch Party room not found.' });
          return;
        }
        if (room.status === 'closed') {
          ack?.({ ok: false, errorCode: 'CLOSED', error: 'This Watch Party has ended.' });
          return;
        }
        if (isRoomExpired(room)) {
          ack?.({ ok: false, errorCode: 'EXPIRED', error: 'This Watch Party has expired.' });
          return;
        }
        if (room.kickedUserIds.includes(userId)) {
          ack?.({ ok: false, errorCode: 'KICKED', error: 'You were removed from this room.' });
          return;
        }

        const idx = room.participants.findIndex((p) => p.id === userId);
        if (idx === -1) {
          ack?.({
            ok: false,
            errorCode: 'MEMBERSHIP_REQUIRED',
            error: 'Please join the room first before subscribing.',
          });
          return;
        }

        const profile = getActorProfile();
        const nowIso = new Date().toISOString();
        room.participants[idx] = {
          ...room.participants[idx],
          ...profile,
          isHost: room.hostId === userId,
          online: true,
          lastSeenAt: nowIso,
        };

        void socket.join(wpRoomChannel(code));
        joinedWatchCodes.add(code);
        refreshRoomExpiry(room);

        const nowMs = Date.now();
        io.to(wpRoomChannel(code)).emit('wp:state', {
          room: toClientRoom(room),
          serverNowMs: nowMs,
        });
        ack?.({ ok: true, room: toClientRoom(room), serverNowMs: nowMs });
      }
    );

    // Explicit leave room
    socket.on('wp:leave_room', (payload: { code?: unknown }) => {
      const code = typeof payload?.code === 'string' ? payload.code.trim().toUpperCase() : '';
      const room = rooms.get(code);
      joinedWatchCodes.delete(code);
      void socket.leave(wpRoomChannel(code));
      if (!room) return;

      const leaving = room.participants.find((p) => p.id === userId);
      if (!leaving) return;

      // Keep host registered as offline if host didn't explicitly close, or remove non-host participant
      if (room.hostId === userId) {
        leaving.online = false;
        leaving.lastSeenAt = new Date().toISOString();
      } else {
        room.participants = room.participants.filter((p) => p.id !== userId);
        room.messages.push({
          id: `wpm_sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: userId,
          senderHandle: leaving.handle,
          senderName: leaving.display_name,
          senderAvatar: leaving.avatar_url,
          senderVerified: leaving.is_verified,
          text: `${leaving.display_name} left the Watch Party.`,
          mentions: [],
          replyTo: null,
          reactions: {},
          isSystem: true,
          createdAt: new Date().toISOString(),
        });
      }

      refreshRoomExpiry(room);
      void persistRooms(rooms);

      io.to(wpRoomChannel(code)).emit('wp:state', {
        room: toClientRoom(room),
        serverNowMs: Date.now(),
      });
      emitLobbyUpdated();
    });

    // Synchronized Playback (play, pause, seek) with strict backend permission check
    socket.on(
      'wp:playback',
      (
        payload: {
          code?: unknown;
          isPlaying?: unknown;
          positionSec?: unknown;
          action?: unknown;
        },
        ack?: (resp: Record<string, unknown>) => void
      ) => {
        const room = verifyMembership(payload?.code);
        if (!room) {
          ack?.({ ok: false, error: 'Room unavailable or you are not a participant.' });
          return;
        }

        const isHost = room.hostId === userId;
        if (!isHost && !room.allowParticipantControl) {
          // Reject unauthorized playback change and re-sync caller back to authoritative server state
          socket.emit('wp:state', {
            room: toClientRoom(room),
            serverNowMs: Date.now(),
          });
          socket.emit('wp:error', {
            code: room.code,
            error: 'Only the host can control playback in this room.',
          });
          ack?.({ ok: false, error: 'Only the host can control playback in this room.' });
          return;
        }

        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        const rawPos = Number(payload?.positionSec);
        const positionSec =
          Number.isFinite(rawPos) && rawPos >= 0
            ? Math.min(MAX_POSITION_SEC, rawPos)
            : computeLivePosition(room.playback, nowMs);

        room.playback = {
          isPlaying: Boolean(payload?.isPlaying),
          positionSec,
          updatedAt: nowIso,
          updatedAtMs: nowMs,
          updatedById: userId,
          rev: room.playback.rev + 1,
        };
        refreshRoomExpiry(room);
        void persistRooms(rooms);

        const statePayload = {
          room: toClientRoom(room),
          serverNowMs: nowMs,
          actorId: userId,
          action: typeof payload?.action === 'string' ? payload.action.slice(0, 24) : undefined,
        };
        io.to(wpRoomChannel(room.code)).emit('wp:state', statePayload);
        ack?.({ ok: true, rev: room.playback.rev, serverNowMs: nowMs });
      }
    );

    // Change active YouTube video for everyone in the room
    socket.on(
      'wp:change_video',
      (
        payload: { code?: unknown; video?: unknown },
        ack?: (resp: Record<string, unknown>) => void
      ) => {
        const room = verifyMembership(payload?.code);
        if (!room) {
          ack?.({ ok: false, error: 'Room unavailable.' });
          return;
        }

        const isHost = room.hostId === userId;
        if (!isHost && !room.allowParticipantControl) {
          socket.emit('wp:error', {
            code: room.code,
            error: 'Only the host can change the video in this room.',
          });
          ack?.({ ok: false, error: 'Only the host can change the video in this room.' });
          return;
        }

        const actor = getActorProfile();
        const video = sanitizeVideoInput(payload?.video, userId, actor.display_name);
        if (!video) {
          ack?.({ ok: false, error: 'Invalid YouTube video ID or metadata.' });
          return;
        }

        const nowMs = Date.now();
        const nowIso = new Date(nowMs).toISOString();
        room.currentVideo = video;
        room.playback = {
          isPlaying: true,
          positionSec: 0,
          updatedAt: nowIso,
          updatedAtMs: nowMs,
          updatedById: userId,
          rev: room.playback.rev + 1,
        };

        const sysMsg: ServerWatchPartyChatMessage = {
          id: `wpm_sys_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: userId,
          senderHandle: actor.handle,
          senderName: actor.display_name,
          senderAvatar: actor.avatar_url,
          senderVerified: actor.is_verified,
          text: `${actor.display_name} switched video to "${video.title}".`,
          mentions: [],
          replyTo: null,
          reactions: {},
          isSystem: true,
          createdAt: nowIso,
        };
        room.messages.push(sysMsg);
        if (room.messages.length > MAX_ROOM_MESSAGES) {
          room.messages = room.messages.slice(-MAX_ROOM_MESSAGES);
        }

        refreshRoomExpiry(room);
        void persistRooms(rooms);

        io.to(wpRoomChannel(room.code)).emit('wp:state', {
          room: toClientRoom(room),
          serverNowMs: nowMs,
          actorId: userId,
        });
        emitLobbyUpdated();
        ack?.({ ok: true, video });
      }
    );

    // Host updates room settings (participant playback toggle, visibility, title)
    socket.on(
      'wp:settings',
      async (
        payload: {
          code?: unknown;
          allowParticipantControl?: unknown;
          visibility?: unknown;
          name?: unknown;
        },
        ack?: (resp: Record<string, unknown>) => void
      ) => {
        const room = verifyMembership(payload?.code);
        if (!room) {
          ack?.({ ok: false, error: 'Room unavailable.' });
          return;
        }
        if (room.hostId !== userId) {
          ack?.({ ok: false, error: 'Only the host can update room settings.' });
          return;
        }

        if (typeof payload.allowParticipantControl === 'boolean') {
          room.allowParticipantControl = payload.allowParticipantControl;
        }
        if (payload.visibility === 'public' || payload.visibility === 'private') {
          room.visibility = payload.visibility;
        }
        if (typeof payload.name === 'string') {
          const restrictedEmojis = await getUserRestrictedEmojis(userId);
          if (
            restrictedEmojis.length > 0 &&
            containsRestrictedEmoji(payload.name, { restrictedEmojis })
          ) {
            ack?.({
              ok: false,
              error: getRestrictedEmojiError(payload.name, { restrictedEmojis }),
            });
            return;
          }
          const cleanName = sanitizePlainText(payload.name, 80);
          if (cleanName.length >= 2) room.name = cleanName;
        }

        refreshRoomExpiry(room);
        void persistRooms(rooms);

        io.to(wpRoomChannel(room.code)).emit('wp:state', {
          room: toClientRoom(room),
          serverNowMs: Date.now(),
        });
        emitLobbyUpdated();
        ack?.({ ok: true });
      }
    );

    // Host removes/kicks a participant
    socket.on(
      'wp:kick',
      (
        payload: { code?: unknown; targetUserId?: unknown },
        ack?: (resp: Record<string, unknown>) => void
      ) => {
        const room = verifyMembership(payload?.code);
        if (!room) {
          ack?.({ ok: false, error: 'Room unavailable.' });
          return;
        }
        if (room.hostId !== userId) {
          ack?.({ ok: false, error: 'Only the host can remove participants.' });
          return;
        }

        const targetUserId =
          typeof payload?.targetUserId === 'string' ? payload.targetUserId.trim() : '';
        if (!targetUserId || targetUserId === room.hostId) {
          ack?.({ ok: false, error: 'Invalid participant to remove.' });
          return;
        }

        const removed = room.participants.find((p) => p.id === targetUserId);
        if (!room.kickedUserIds.includes(targetUserId)) {
          room.kickedUserIds.push(targetUserId);
        }
        room.participants = room.participants.filter((p) => p.id !== targetUserId);

        if (removed) {
          room.messages.push({
            id: `wpm_sys_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            senderId: userId,
            senderHandle: removed.handle,
            senderName: removed.display_name,
            senderAvatar: removed.avatar_url,
            text: `${removed.display_name} was removed by the host.`,
            mentions: [],
            replyTo: null,
            reactions: {},
            isSystem: true,
            createdAt: new Date().toISOString(),
          });
        }

        refreshRoomExpiry(room);
        void persistRooms(rooms);

        // Eject target user's sockets from the room immediately (scoped to room adapter)
        const roomSocketIds = io.sockets.adapter.rooms.get(wpRoomChannel(room.code));
        if (roomSocketIds) {
          for (const sid of roomSocketIds) {
            const sock = io.sockets.sockets.get(sid);
            if (!sock) continue;
            const sidUser = (sock.data as { userId?: string } | undefined)?.userId;
            if (sidUser === targetUserId) {
              void sock.leave(wpRoomChannel(room.code));
              sock.emit('wp:kicked', {
                code: room.code,
                reason: 'You were removed from this Watch Party by the host.',
              });
            }
          }
        }

        io.to(wpRoomChannel(room.code)).emit('wp:state', {
          room: toClientRoom(room),
          serverNowMs: Date.now(),
        });
        emitLobbyUpdated();
        ack?.({ ok: true });
      }
    );

    // Host closes room for everyone
    socket.on(
      'wp:close',
      (payload: { code?: unknown }, ack?: (resp: Record<string, unknown>) => void) => {
        const room = verifyMembership(payload?.code);
        if (!room) {
          ack?.({ ok: false, error: 'Room unavailable.' });
          return;
        }
        if (room.hostId !== userId) {
          ack?.({ ok: false, error: 'Only the host can close the room.' });
          return;
        }

        const nowIso = new Date().toISOString();
        room.status = 'closed';
        room.closedAt = nowIso;
        room.updatedAt = nowIso;
        room.playback = {
          ...room.playback,
          isPlaying: false,
          positionSec: computeLivePosition(room.playback, Date.now()),
          updatedAt: nowIso,
          updatedAtMs: Date.now(),
          updatedById: userId,
          rev: room.playback.rev + 1,
        };
        void persistRooms(rooms);

        io.to(wpRoomChannel(room.code)).emit('wp:closed', {
          code: room.code,
          reason: 'The host ended this Watch Party.',
        });
        emitLobbyUpdated();
        ack?.({ ok: true });
      }
    );

    // Request authoritative resync (reconnect / drift check / host override ping)
    socket.on('wp:sync_request', (payload: { code?: unknown }) => {
      const room = verifyMembership(payload?.code);
      if (!room) return;
      socket.emit('wp:state', {
        room: toClientRoom(room),
        serverNowMs: Date.now(),
      });
    });

    // Live chat message with replies & @mentions
    socket.on(
      'wp:chat',
      async (
        payload: { code?: unknown; text?: unknown; replyToId?: unknown },
        ack?: (resp: Record<string, unknown>) => void
      ) => {
        const room = verifyMembership(payload?.code);
        if (!room) {
          ack?.({ ok: false, error: 'You must join this room to chat.' });
          return;
        }

        const now = Date.now();
        while (chatTimestamps.length > 0 && now - chatTimestamps[0] > CHAT_RATE_WINDOW_MS) {
          chatTimestamps.shift();
        }
        if (chatTimestamps.length >= CHAT_RATE_MAX) {
          ack?.({ ok: false, error: 'Sending messages too fast. Slow down a second.' });
          return;
        }

        const text = sanitizePlainText(payload?.text, 500);
        if (!text) {
          ack?.({ ok: false, error: 'Message cannot be empty.' });
          return;
        }
        const restrictedEmojis = await getUserRestrictedEmojis(userId);
        if (
          restrictedEmojis.length > 0 &&
          (containsRestrictedEmoji(text, { restrictedEmojis }) ||
            containsRestrictedEmoji(payload?.text, { restrictedEmojis }))
        ) {
          ack?.({
            ok: false,
            error: getRestrictedEmojiError(payload?.text ?? text, { restrictedEmojis }),
          });
          return;
        }
        chatTimestamps.push(now);

        let replyTo: ServerWatchPartyChatReplyPreview | null = null;
        if (typeof payload?.replyToId === 'string' && payload.replyToId.trim()) {
          const parent = room.messages.find((m) => m.id === payload.replyToId);
          if (parent && !parent.isSystem) {
            replyTo = {
              id: parent.id,
              senderId: parent.senderId,
              senderName: parent.senderName,
              text: parent.text.slice(0, 120),
            };
          }
        }

        const actor = getActorProfile();
        const msg: ServerWatchPartyChatMessage = {
          id: `wpm_${now}_${crypto.randomBytes(3).toString('hex')}`,
          senderId: userId,
          senderHandle: actor.handle,
          senderName: actor.display_name,
          senderAvatar: actor.avatar_url,
          senderVerified: actor.is_verified,
          text,
          mentions: extractMentions(text),
          replyTo,
          reactions: {},
          createdAt: new Date(now).toISOString(),
        };

        room.messages.push(msg);
        if (room.messages.length > MAX_ROOM_MESSAGES) {
          room.messages = room.messages.slice(-MAX_ROOM_MESSAGES);
        }
        refreshRoomExpiry(room);
        void persistRooms(rooms);

        io.to(wpRoomChannel(room.code)).emit('wp:chat_message', {
          code: room.code,
          message: msg,
        });
        ack?.({ ok: true, message: msg });
      }
    );

    // Toggle emoji reaction on a chat message
    socket.on(
      'wp:chat_react',
      async (payload: { code?: unknown; messageId?: unknown; emoji?: unknown }) => {
        const room = verifyMembership(payload?.code);
        if (!room) return;
        const messageId = typeof payload?.messageId === 'string' ? payload.messageId.trim() : '';
        const emoji = typeof payload?.emoji === 'string' ? payload.emoji.trim() : '';
        if (!messageId || !ALLOWED_CHAT_REACTIONS.has(emoji)) return;
        const restrictedEmojis = await getUserRestrictedEmojis(userId);
        if (restrictedEmojis.length > 0 && containsRestrictedEmoji(emoji, { restrictedEmojis })) {
          return;
        }

        const target = room.messages.find((m) => m.id === messageId && !m.isSystem);
        if (!target) return;

        const current = Array.isArray(target.reactions[emoji]) ? target.reactions[emoji] : [];
        if (current.includes(userId)) {
          const next = current.filter((id) => id !== userId);
          if (next.length === 0) {
            delete target.reactions[emoji];
          } else {
            target.reactions[emoji] = next;
          }
        } else {
          target.reactions[emoji] = [...current, userId];
        }

        void persistRooms(rooms);
        io.to(wpRoomChannel(room.code)).emit('wp:chat_updated', {
          code: room.code,
          message: target,
        });
      }
    );

    // Ephemeral animated floating reaction over the video player (with validated combo streak)
    socket.on('wp:react', async (payload: { code?: unknown; emoji?: unknown; combo?: unknown }) => {
      const room = verifyMembership(payload?.code);
      if (!room) return;
      const emoji = typeof payload?.emoji === 'string' ? payload.emoji.trim() : '';
      if (!ALLOWED_LIVE_REACTIONS.has(emoji)) return;
      const restrictedEmojis = await getUserRestrictedEmojis(userId);
      if (restrictedEmojis.length > 0 && containsRestrictedEmoji(emoji, { restrictedEmojis })) {
        return;
      }

      const now = Date.now();
      while (
        reactionTimestamps.length > 0 &&
        now - reactionTimestamps[0] > REACTION_RATE_WINDOW_MS
      ) {
        reactionTimestamps.shift();
      }
      if (reactionTimestamps.length >= REACTION_RATE_MAX) return;
      reactionTimestamps.push(now);

      const rawCombo = Number(payload?.combo);
      const combo = Number.isFinite(rawCombo) ? Math.min(10, Math.max(1, Math.round(rawCombo))) : 1;

      const actor = getActorProfile();
      io.to(wpRoomChannel(room.code)).emit('wp:reaction', {
        code: room.code,
        id: `wpr_${now}_${crypto.randomBytes(3).toString('hex')}`,
        emoji,
        combo,
        userId,
        senderName: actor.display_name,
        createdAtMs: now,
      });
    });

    // Mark participant offline cleanly on socket disconnect (scoped only to rooms this socket joined)
    socket.on('disconnect', () => {
      if (joinedWatchCodes.size === 0) return;
      const nowIso = new Date().toISOString();
      for (const code of joinedWatchCodes) {
        const room = rooms.get(code);
        if (!room || room.status !== 'active') continue;
        const part = room.participants.find((p) => p.id === userId);
        if (!part || !part.online) continue;

        let stillInRoom = false;
        const roomSockets = io.sockets.adapter.rooms.get(wpRoomChannel(room.code));
        if (roomSockets) {
          for (const sid of roomSockets) {
            if (sid === socket.id) continue;
            const otherSock = io.sockets.sockets.get(sid);
            const otherUid = (otherSock?.data as { userId?: string } | undefined)?.userId;
            if (otherUid === userId) {
              stillInRoom = true;
              break;
            }
          }
        }

        if (!stillInRoom) {
          part.online = false;
          part.lastSeenAt = nowIso;
          io.to(wpRoomChannel(room.code)).emit('wp:state', {
            room: toClientRoom(room),
            serverNowMs: Date.now(),
          });
        }
      }
      joinedWatchCodes.clear();
    });
  });
}

export function listPublicWatchPartySummaries(): Array<{ code: string; updatedAt: string }> {
  const rooms = loadRoomsSync();
  const nowMs = Date.now();
  const out: Array<{ code: string; updatedAt: string }> = [];
  for (const room of rooms.values()) {
    if (room.status === 'active' && room.visibility === 'public' && !isRoomExpired(room, nowMs)) {
      out.push({ code: room.code, updatedAt: room.updatedAt });
    }
  }
  return out;
}

export function getWatchPartyShareMeta(codeRaw: string): {
  code: string;
  isPublic: boolean;
  name: string;
  description: string;
  thumbnail?: string;
} | null {
  const code = String(codeRaw || '')
    .trim()
    .toUpperCase();
  if (!ROOM_CODE_REGEX.test(code)) return null;
  const rooms = loadRoomsSync();
  const room = rooms.get(code);
  if (!room || room.status !== 'active' || isRoomExpired(room)) return null;

  if (room.visibility === 'private') {
    return {
      code: room.code,
      isPublic: false,
      name: 'Private Watch Party on Tashaan',
      description:
        'You were invited to a private Tashaan Watch Party. Open to unlock and watch together in real time.',
    };
  }

  return {
    code: room.code,
    isPublic: true,
    name: room.name,
    description: room.currentVideo
      ? `Watch "${room.currentVideo.title}" together in sync (${room.participants.length} watching) on Tashaan Watch Party.`
      : `Join "${room.name}" (${room.participants.length} watching) in real-time YouTube sync on Tashaan.`,
    thumbnail: room.currentVideo?.thumbnail,
  };
}

