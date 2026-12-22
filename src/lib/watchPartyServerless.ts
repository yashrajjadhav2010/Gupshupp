import { isSupabaseConfigured, supabase } from './supabase';
import { getUserAvatarFallback } from '../services/avatarService';
import {
  HostedWatchPartyRecord,
  UserProfile,
  VaultSettings,
  WatchPartyLobbyResponse,
  WatchPartyLookupPreview,
  WatchPartyParticipant,
  WatchPartyRoom,
  WatchPartySummary,
  WatchPartyVideo,
  WatchPartyVisibility,
} from '../types';

const SERVERLESS_ROOMS_KEY = 'tashan_wp_serverless_rooms_v1';
const WATCH_PARTY_NOTIF_ENTITY_ID = 'tashan:watch_party:v1';
const WATCH_PARTY_NOTIF_PREFIX = 'tashan:watch_party:v1:';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_REGEX = /^[A-Z0-9]{4,12}$/;
const ROOM_IDLE_TTL_MS = 12 * 60 * 60 * 1000; // 12h
const DEFAULT_MAX_PARTICIPANTS = 24;
const MAX_PERSISTED_MESSAGES = 35;

export function extractWatchPartyCodeClient(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed) || trimmed.includes('/watch/')) {
    try {
      const normalizedUrl = trimmed.startsWith('http')
        ? trimmed
        : `https://tashaan.app${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
      const u = new URL(normalizedUrl);
      const match = /\/watch\/([A-Za-z0-9]{4,12})/i.exec(u.pathname);
      if (match?.[1]) return match[1].toUpperCase();
      const qCode = u.searchParams.get('wp') || u.searchParams.get('code');
      if (qCode && ROOM_CODE_REGEX.test(qCode.trim().toUpperCase())) {
        return qCode.trim().toUpperCase();
      }
    } catch {
      // fall through
    }
  }
  const hashClean = trimmed.replace(/^#/, '').trim().toUpperCase();
  return ROOM_CODE_REGEX.test(hashClean) ? hashClean : null;
}

function randomRoomCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 25; attempt++) {
    let out = '';
    for (let i = 0; i < 8; i++) {
      const idx = Math.floor(Math.random() * CODE_ALPHABET.length);
      out += CODE_ALPHABET[idx];
    }
    if (!existingCodes.has(out)) return out;
  }
  return `WP${Date.now().toString(36).slice(-6).toUpperCase()}`;
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // fallback below
    }
  }
  // Lightweight deterministic fallback for insecure http:// LAN testing without WebCrypto subtle
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function hashPasscodeClient(password: string): Promise<string> {
  const salt = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  const digest = await sha256Hex(`${salt}:${password}`);
  return `${salt}:${digest}`;
}

export async function verifyPasscodeClient(
  password: string,
  storedHash: string | null | undefined
): Promise<boolean> {
  if (!storedHash) return true;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expected] = parts;
  if (!salt || !expected) return false;
  const actual = await sha256Hex(`${salt}:${password}`);
  return actual === expected;
}

export function isServerlessRoomExpired(room: WatchPartyRoom, nowMs = Date.now()): boolean {
  const exp = Date.parse(room.expiresAt || '');
  if (!Number.isNaN(exp) && nowMs > exp) return true;
  const upd = Date.parse(room.updatedAt || '');
  if (!Number.isNaN(upd) && nowMs - upd > ROOM_IDLE_TTL_MS) return true;
  return false;
}

export function toWatchPartySummary(room: WatchPartyRoom): WatchPartySummary {
  const hostParticipant = room.participants.find((p) => p.id === room.hostId) || room.participants[0];
  const onlineCount = room.participants.filter((p) => p.online).length;
  return {
    code: room.code,
    name: room.name,
    visibility: room.visibility,
    hasPassword: room.hasPassword,
    allowParticipantControl: room.allowParticipantControl,
    maxParticipants: room.maxParticipants,
    status: room.status,
    host: hostParticipant
      ? {
          id: hostParticipant.id,
          handle: hostParticipant.handle,
          display_name: hostParticipant.display_name,
          avatar_url: hostParticipant.avatar_url,
          is_verified: hostParticipant.is_verified,
        }
      : {
          id: room.hostId,
          handle: 'host',
          display_name: 'Host',
          avatar_url: getUserAvatarFallback('host'),
        },
    participantCount: room.participants.length,
    onlineCount,
    participants: room.participants,
    currentVideo: room.currentVideo,
    isPlaying: Boolean(room.playback?.isPlaying && room.currentVideo),
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
    expiresAt: room.expiresAt,
  };
}

function readLocalServerlessMap(): Record<string, HostedWatchPartyRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(SERVERLESS_ROOMS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, HostedWatchPartyRecord>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function writeLocalServerlessRecord(record: HostedWatchPartyRecord): void {
  if (typeof window === 'undefined') return;
  try {
    const map = readLocalServerlessMap();
    map[record.room.code] = compactRecordForStorage(record);
    // Keep up to 24 freshest rooms locally
    const entries = Object.entries(map)
      .filter(([, rec]) => rec?.room?.code && !isServerlessRoomExpired(rec.room))
      .sort((a, b) => Date.parse(b[1].room.updatedAt) - Date.parse(a[1].room.updatedAt))
      .slice(0, 24);
    localStorage.setItem(SERVERLESS_ROOMS_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore storage quota
  }
}

function compactRecordForStorage(record: HostedWatchPartyRecord): HostedWatchPartyRecord {
  return {
    ...record,
    invitedUserIds: (record.invitedUserIds || []).slice(0, 40),
    kickedUserIds: (record.kickedUserIds || []).slice(0, 40),
    room: {
      ...record.room,
      participants: (record.room.participants || []).slice(0, DEFAULT_MAX_PARTICIPANTS),
      messages: (record.room.messages || []).slice(-MAX_PERSISTED_MESSAGES),
    },
  };
}

function isNewerRecord(a: HostedWatchPartyRecord, b: HostedWatchPartyRecord): boolean {
  const revA = a.room.playback?.rev || 0;
  const revB = b.room.playback?.rev || 0;
  if (a.room.status === 'closed' && b.room.status !== 'closed') return true;
  if (b.room.status === 'closed' && a.room.status !== 'closed') return false;
  if (revA !== revB) return revA > revB;
  return Date.parse(a.room.updatedAt || '') >= Date.parse(b.room.updatedAt || '');
}

async function fetchAllHostedRecords(): Promise<Map<string, HostedWatchPartyRecord>> {
  const records = new Map<string, HostedWatchPartyRecord>();

  // 1) Local cache first
  const localMap = readLocalServerlessMap();
  for (const rec of Object.values(localMap)) {
    if (rec?.room?.code) {
      records.set(rec.room.code.toUpperCase(), rec);
    }
  }

  // 2) Live Supabase users table (authoritative cross-device directory)
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('users')
        .select('id, vault_settings')
        .limit(300);

      if (!error && Array.isArray(data)) {
        for (const row of data) {
          const vs = (row as { vault_settings?: VaultSettings | null })?.vault_settings;
          const hosted = vs?.hostedWatchParty;
          if (!hosted || !hosted.room || !hosted.room.code) continue;
          const code = hosted.room.code.toUpperCase();
          const prev = records.get(code);
          if (!prev || isNewerRecord(hosted, prev)) {
            records.set(code, hosted);
          }
        }
      }
    } catch {
      // ignore transient network errors and retain local cache
    }
  }

  return records;
}

export async function persistHostedWatchPartyRecord(params: {
  hostUser: UserProfile;
  record: HostedWatchPartyRecord;
}): Promise<void> {
  const compact = compactRecordForStorage(params.record);
  writeLocalServerlessRecord(compact);

  if (!isSupabaseConfigured || !params.hostUser?.id) return;
  try {
    const { data: freshRow } = await supabase
      .from('users')
      .select('vault_settings')
      .eq('id', params.hostUser.id)
      .maybeSingle();

    const baseVault: VaultSettings = ((freshRow as { vault_settings?: VaultSettings } | null)
      ?.vault_settings ||
      params.hostUser.vault_settings || {
        hideLockedChats: true,
        autoLockMinutes: 5,
        maskNotifications: true,
        biometricsEnabled: false,
      }) as VaultSettings;

    const nextVault: VaultSettings = {
      ...baseVault,
      hostedWatchParty: compact,
    };

    await supabase
      .from('users')
      .update({
        vault_settings: nextVault,
        updated_at: new Date().toISOString(),
      })
      .eq('id', params.hostUser.id);
  } catch {
    // non-fatal; local + Realtime still keep active participants synced
  }
}

export async function broadcastWatchPartyLobbyPing(): Promise<void> {
  if (!isSupabaseConfigured) return;
  try {
    const ch = supabase.channel('gupshup-wp-lobby', {
      config: { broadcast: { self: false } },
    });
    await new Promise<void>((resolve) => {
      const timeout = window.setTimeout(resolve, 1500);
      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          window.clearTimeout(timeout);
          resolve();
        }
      });
    });
    await ch.send({
      type: 'broadcast',
      event: 'wp:lobby_updated',
      payload: { atMs: Date.now() },
    });
    void supabase.removeChannel(ch);
  } catch {
    // ignore
  }
}

export async function dispatchServerlessWatchPartyNotifications(params: {
  room: WatchPartyRoom;
  actor: UserProfile;
  recipientIds: string[];
  kind: 'invite' | 'public_live';
}): Promise<void> {
  const targets = Array.from(new Set(params.recipientIds)).filter(
    (id) => id && id !== params.actor.id
  );
  if (targets.length === 0 || !isSupabaseConfigured) return;

  const payloadMessage = `${WATCH_PARTY_NOTIF_PREFIX}${JSON.stringify({
    kind: params.kind,
    code: params.room.code,
    roomName: params.room.name.slice(0, 80),
    hostId: params.room.hostId,
    hostName: (params.actor.display_name || 'Friend').slice(0, 60),
    ...(params.room.currentVideo?.title
      ? { videoTitle: params.room.currentVideo.title.slice(0, 90) }
      : {}),
  })}`;

  try {
    const rows = targets.slice(0, 40).map((recipientId) => ({
      recipient_id: recipientId,
      actor_id: params.actor.id,
      type: 'blink_mention',
      entity_id: WATCH_PARTY_NOTIF_ENTITY_ID,
      message: payloadMessage,
      is_read: false,
    }));
    await supabase.from('notifications').insert(rows);
  } catch {
    // non-fatal
  }
}

export async function serverlessFetchLobby(params: {
  currentUserId: string;
  friendIds: string[];
  blockedUserIds: string[];
}): Promise<WatchPartyLobbyResponse> {
  const nowMs = Date.now();
  const friendSet = new Set(params.friendIds);
  const blockedSet = new Set(params.blockedUserIds);
  const records = await fetchAllHostedRecords();

  const publicRooms: WatchPartySummary[] = [];
  const friendsWatching: WatchPartySummary[] = [];
  const recentRooms: WatchPartySummary[] = [];

  for (const rec of records.values()) {
    const room = rec.room;
    const expired = isServerlessRoomExpired(room, nowMs);
    const isClosed = room.status === 'closed' || expired;
    const isKicked = rec.kickedUserIds?.includes(params.currentUserId);
    const isParticipant =
      room.hostId === params.currentUserId ||
      room.participants.some((p) => p.id === params.currentUserId);

    if (isParticipant) {
      recentRooms.push({
        ...toWatchPartySummary(room),
        canRejoin: !isClosed && !isKicked,
      });
    }

    if (isClosed || isKicked || blockedSet.has(room.hostId)) continue;

    if (room.visibility === 'public') {
      const summary = toWatchPartySummary(room);
      publicRooms.push(summary);
      const hasFriend =
        friendSet.has(room.hostId) ||
        room.participants.some((p) => friendSet.has(p.id) && p.id !== params.currentUserId);
      if (hasFriend) {
        friendsWatching.push(summary);
      }
    }
  }

  publicRooms.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  friendsWatching.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  recentRooms.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

  return {
    publicRooms: publicRooms.slice(0, 40),
    friendsWatching: friendsWatching.slice(0, 20),
    recentRooms: recentRooms.slice(0, 12),
    serverNowMs: nowMs,
  };
}

export async function serverlessCreateRoom(params: {
  currentUser: UserProfile;
  name: string;
  visibility: WatchPartyVisibility;
  password?: string;
  allowParticipantControl: boolean;
  initialVideo?: Pick<WatchPartyVideo, 'videoId' | 'title' | 'channel' | 'thumbnail'> | null;
  inviteUserIds: string[];
  publicAlertFriendIds: string[];
}): Promise<{ room: WatchPartyRoom; record: HostedWatchPartyRecord; serverNowMs: number }> {
  const cleanName = params.name.trim().slice(0, 80);
  if (cleanName.length < 2) {
    throw new Error('Please enter a room name (at least 2 characters).');
  }
  const cleanPass = (params.password || '').trim();
  if (cleanPass && (cleanPass.length < 3 || cleanPass.length > 64)) {
    throw new Error('Room password must be between 3 and 64 characters (or leave blank).');
  }

  const existing = await fetchAllHostedRecords();
  const code = randomRoomCode(new Set(existing.keys()));
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const me = params.currentUser;

  const currentVideo: WatchPartyVideo | null = params.initialVideo
    ? {
        videoId: params.initialVideo.videoId,
        title: params.initialVideo.title,
        channel: params.initialVideo.channel,
        thumbnail: params.initialVideo.thumbnail,
        setById: me.id,
        setByName: me.display_name,
        setAt: nowIso,
      }
    : null;

  const hostParticipant: WatchPartyParticipant = {
    id: me.id,
    handle: me.handle,
    display_name: me.display_name,
    avatar_url: me.avatar_url || getUserAvatarFallback(me.handle),
    is_verified: me.is_verified,
    isHost: true,
    online: true,
    joinedAt: nowIso,
    lastSeenAt: nowIso,
  };

  const room: WatchPartyRoom = {
    code,
    name: cleanName,
    visibility: params.visibility === 'private' ? 'private' : 'public',
    hasPassword: Boolean(cleanPass),
    allowParticipantControl: Boolean(params.allowParticipantControl),
    maxParticipants: DEFAULT_MAX_PARTICIPANTS,
    hostId: me.id,
    status: 'active',
    createdAt: nowIso,
    updatedAt: nowIso,
    expiresAt: new Date(nowMs + ROOM_IDLE_TTL_MS).toISOString(),
    closedAt: null,
    currentVideo,
    playback: {
      isPlaying: Boolean(currentVideo),
      positionSec: 0,
      updatedAt: nowIso,
      updatedAtMs: nowMs,
      updatedById: me.id,
      rev: 1,
    },
    participants: [hostParticipant],
    messages: [
      {
        id: `wpm_sys_${nowMs}`,
        senderId: me.id,
        senderHandle: me.handle,
        senderName: me.display_name,
        senderAvatar: hostParticipant.avatar_url,
        senderVerified: me.is_verified,
        text: `${me.display_name} created "${cleanName}"${
          currentVideo ? ` and queued "${currentVideo.title}"` : ''
        }.`,
        mentions: [],
        replyTo: null,
        reactions: {},
        isSystem: true,
        createdAt: nowIso,
      },
    ],
  };

  const passwordHash = cleanPass ? await hashPasscodeClient(cleanPass) : null;
  const record: HostedWatchPartyRecord = {
    room,
    passwordHash,
    invitedUserIds: Array.from(new Set(params.inviteUserIds)).filter(Boolean),
    kickedUserIds: [],
  };

  await persistHostedWatchPartyRecord({ hostUser: me, record });
  void broadcastWatchPartyLobbyPing();

  if (params.inviteUserIds.length > 0) {
    void dispatchServerlessWatchPartyNotifications({
      room,
      actor: me,
      recipientIds: params.inviteUserIds,
      kind: 'invite',
    });
  } else if (room.visibility === 'public' && params.publicAlertFriendIds.length > 0) {
    void dispatchServerlessWatchPartyNotifications({
      room,
      actor: me,
      recipientIds: params.publicAlertFriendIds.slice(0, 30),
      kind: 'public_live',
    });
  }

  return { room, record, serverNowMs: nowMs };
}

export async function serverlessLookupRoom(params: {
  code: string;
  viewerId?: string | null;
}): Promise<{ preview?: WatchPartyLookupPreview; errorCode?: string; error?: string }> {
  const cleanCode = extractWatchPartyCodeClient(params.code);
  if (!cleanCode) {
    return {
      errorCode: 'INVALID_CODE',
      error: 'Enter a valid Watch Party room code (4–12 letters or numbers).',
    };
  }

  const records = await fetchAllHostedRecords();
  const record = records.get(cleanCode);
  if (!record) {
    return {
      errorCode: 'NOT_FOUND',
      error: 'No Watch Party room exists with this code. Check the code and try again.',
    };
  }

  const room = record.room;
  if (room.status === 'closed') {
    return {
      errorCode: 'CLOSED',
      error: 'This Watch Party has ended and is now closed.',
    };
  }
  if (isServerlessRoomExpired(room)) {
    return {
      errorCode: 'EXPIRED',
      error: 'This Watch Party room has expired due to inactivity.',
    };
  }
  if (params.viewerId && record.kickedUserIds?.includes(params.viewerId)) {
    return {
      errorCode: 'KICKED',
      error: 'You were removed from this Watch Party by the host.',
    };
  }

  const alreadyJoined = Boolean(
    params.viewerId && room.participants.some((p) => p.id === params.viewerId)
  );
  const isInvited = Boolean(
    params.viewerId && record.invitedUserIds?.includes(params.viewerId)
  );
  const isFull = room.participants.length >= room.maxParticipants && !alreadyJoined;
  const summary = toWatchPartySummary(room);
  const hidePrivateRoster = room.visibility === 'private' && !alreadyJoined && !isInvited;

  return {
    preview: {
      ...summary,
      participants: hidePrivateRoster ? [] : summary.participants,
      currentVideo: hidePrivateRoster ? null : summary.currentVideo,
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
  };
}

export async function serverlessJoinRoom(params: {
  code: string;
  password?: string;
  currentUser: UserProfile;
  blockedUserIds: string[];
}): Promise<
  | { ok: true; room: WatchPartyRoom; record: HostedWatchPartyRecord; serverNowMs: number }
  | { ok: false; errorCode?: string; error: string }
> {
  const cleanCode = extractWatchPartyCodeClient(params.code);
  if (!cleanCode) {
    return { ok: false, errorCode: 'INVALID_CODE', error: 'Invalid Watch Party room code.' };
  }

  const records = await fetchAllHostedRecords();
  const record = records.get(cleanCode);
  if (!record) {
    return {
      ok: false,
      errorCode: 'NOT_FOUND',
      error: 'No Watch Party room exists with this code. Check the code and try again.',
    };
  }

  const room = record.room;
  if (room.status === 'closed') {
    return { ok: false, errorCode: 'CLOSED', error: 'This Watch Party has ended and is now closed.' };
  }
  if (isServerlessRoomExpired(room)) {
    return {
      ok: false,
      errorCode: 'EXPIRED',
      error: 'This Watch Party room has expired due to inactivity.',
    };
  }
  if (record.kickedUserIds?.includes(params.currentUser.id)) {
    return {
      ok: false,
      errorCode: 'KICKED',
      error: 'You were removed from this Watch Party by the host.',
    };
  }
  if (params.blockedUserIds.includes(room.hostId)) {
    return {
      ok: false,
      errorCode: 'BLOCKED',
      error: 'You cannot join this Watch Party due to block settings.',
    };
  }

  const alreadyJoined = room.participants.some((p) => p.id === params.currentUser.id);
  if (!alreadyJoined && room.participants.length >= room.maxParticipants) {
    return {
      ok: false,
      errorCode: 'FULL',
      error: `This Watch Party is full (${room.maxParticipants}/${room.maxParticipants} participants).`,
    };
  }

  const isHost = room.hostId === params.currentUser.id;
  if (room.hasPassword && !alreadyJoined && !isHost) {
    const attempt = (params.password || '').trim();
    if (!attempt) {
      return {
        ok: false,
        errorCode: 'PASSWORD_REQUIRED',
        error: 'This room is password protected. Enter the room password to join.',
      };
    }
    const valid = await verifyPasscodeClient(attempt, record.passwordHash);
    if (!valid) {
      return {
        ok: false,
        errorCode: 'INVALID_PASSWORD',
        error: 'Incorrect room password. Please try again.',
      };
    }
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const me = params.currentUser;
  const avatarUrl = me.avatar_url || getUserAvatarFallback(me.handle);

  let nextParticipants = room.participants.map((p) =>
    p.id === me.id
      ? {
          ...p,
          handle: me.handle,
          display_name: me.display_name,
          avatar_url: avatarUrl,
          is_verified: me.is_verified,
          online: true,
          lastSeenAt: nowIso,
        }
      : p
  );

  let nextMessages = room.messages;
  if (!alreadyJoined) {
    nextParticipants = [
      ...nextParticipants,
      {
        id: me.id,
        handle: me.handle,
        display_name: me.display_name,
        avatar_url: avatarUrl,
        is_verified: me.is_verified,
        isHost,
        online: true,
        joinedAt: nowIso,
        lastSeenAt: nowIso,
      },
    ];
    nextMessages = [
      ...nextMessages,
      {
        id: `wpm_sys_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: me.id,
        senderHandle: me.handle,
        senderName: me.display_name,
        senderAvatar: avatarUrl,
        senderVerified: me.is_verified,
        text: `${me.display_name} joined the Watch Party.`,
        mentions: [],
        replyTo: null,
        reactions: {},
        isSystem: true,
        createdAt: nowIso,
      },
    ].slice(-160);
  }

  const updatedRoom: WatchPartyRoom = {
    ...room,
    updatedAt: nowIso,
    expiresAt: new Date(nowMs + ROOM_IDLE_TTL_MS).toISOString(),
    participants: nextParticipants,
    messages: nextMessages,
  };
  const updatedRecord: HostedWatchPartyRecord = {
    ...record,
    room: updatedRoom,
  };

  writeLocalServerlessRecord(updatedRecord);
  if (isHost) {
    await persistHostedWatchPartyRecord({ hostUser: me, record: updatedRecord });
  }

  return { ok: true, room: updatedRoom, record: updatedRecord, serverNowMs: nowMs };
}
