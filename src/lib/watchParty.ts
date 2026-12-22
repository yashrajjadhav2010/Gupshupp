import {
  HostedWatchPartyRecord,
  NotificationItem,
  UserProfile,
  WatchPartyLobbyResponse,
  WatchPartyLookupPreview,
  WatchPartyPlaybackState,
  WatchPartyRoom,
  WatchPartySummary,
  WatchPartyVideo,
  WatchPartyVisibility,
} from '../types';
import {
  serverlessCreateRoom,
  serverlessFetchLobby,
  serverlessJoinRoom,
  serverlessLookupRoom,
} from './watchPartyServerless';

export const WATCH_PARTY_NOTIF_ENTITY_ID = 'tashan:watch_party:v1';
export const WATCH_PARTY_NOTIF_PREFIX = 'tashan:watch_party:v1:';
export const WATCH_PARTY_CODE_REGEX = /^[A-Z0-9]{4,12}$/;
export const WATCH_PARTY_LIVE_REACTIONS = [
  '❤️',
  '😂',
  '😮',
  '🔥',
  '👏',
  '🎉',
  '😭',
  '🤯',
  '🍿',
] as const;
export const WATCH_PARTY_CHAT_REACTIONS = ['❤️', '😂', '😮', '🔥', '👏', '🎉', '🍿'] as const;

export type WatchPartyMovieGenre = 'Comedy' | 'Action' | 'Romance' | 'Thriller' | 'Classic';

export interface WatchPartyDefaultMovie {
  videoId: string;
  title: string;
  year: number;
  genre: WatchPartyMovieGenre;
  language: string;
  channel: string;
  durationSec: number;
  durationLabel: string;
  thumbnail: string;
  tagline: string;
}

export const WATCH_PARTY_MOVIE_GENRES: readonly ('All' | WatchPartyMovieGenre)[] = [
  'All',
  'Comedy',
  'Action',
  'Romance',
  'Thriller',
  'Classic',
];

export const DEFAULT_INDIAN_MOVIES: WatchPartyDefaultMovie[] = [
  {
    videoId: 'TIQ5hrfermg',
    title: 'Hera Pheri',
    year: 2000,
    genre: 'Comedy',
    language: 'Hindi',
    channel: 'Goldmines Bollywood',
    durationSec: 8284,
    durationLabel: '2h 18m',
    thumbnail: 'https://i.ytimg.com/vi/TIQ5hrfermg/hqdefault.jpg',
    tagline: 'Babu Bhaiya, Raju, and Shyam turn a wrong phone call into iconic comedy chaos.',
  },
  {
    videoId: 'TmxYlA26Jr4',
    title: 'Phir Hera Pheri',
    year: 2006,
    genre: 'Comedy',
    language: 'Hindi',
    channel: 'Shemaroo Comedy',
    durationSec: 9036,
    durationLabel: '2h 30m',
    thumbnail: 'https://i.ytimg.com/vi/TmxYlA26Jr4/hqdefault.jpg',
    tagline: 'One double-your-money scheme leads the trio into nonstop laughs.',
  },
  {
    videoId: 'gKizDojsdvs',
    title: 'K.G.F: Chapter 1',
    year: 2018,
    genre: 'Action',
    language: 'Hindi',
    channel: 'Goldmines',
    durationSec: 8708,
    durationLabel: '2h 25m',
    thumbnail: 'https://i.ytimg.com/vi/gKizDojsdvs/hqdefault.jpg',
    tagline: 'Rocky rises from the streets of Mumbai to rule the Kolar Gold Fields.',
  },
  {
    videoId: 'a09oMM9d8RI',
    title: 'Baahubali: The Beginning',
    year: 2015,
    genre: 'Action',
    language: 'Hindi',
    channel: 'Goldmines Digiplex',
    durationSec: 9563,
    durationLabel: '2h 39m',
    thumbnail: 'https://i.ytimg.com/vi/a09oMM9d8RI/hqdefault.jpg',
    tagline: 'A young adventurer uncovers his royal legacy inside the kingdom of Mahishmati.',
  },
  {
    videoId: '2lzpmNTc610',
    title: 'Pushpa: The Rise',
    year: 2021,
    genre: 'Action',
    language: 'Hindi',
    channel: 'Goldmines Films',
    durationSec: 9274,
    durationLabel: '2h 34m',
    thumbnail: 'https://i.ytimg.com/vi/2lzpmNTc610/hqdefault.jpg',
    tagline: 'Pushpa Raj climbs the red sandalwood syndicate on his own fearless terms.',
  },
  {
    videoId: 'TR5Q0gnAPGU',
    title: 'Sholay',
    year: 1975,
    genre: 'Classic',
    language: 'Hindi',
    channel: 'NH Studioz',
    durationSec: 11437,
    durationLabel: '3h 10m',
    thumbnail: 'https://i.ytimg.com/vi/TR5Q0gnAPGU/hqdefault.jpg',
    tagline: 'Jai and Veeru defend Ramgarh against Gabbar Singh in Indian cinema’s grandest epic.',
  },
  {
    videoId: 'FHZlfXM15So',
    title: 'Jab We Met',
    year: 2007,
    genre: 'Romance',
    language: 'Hindi',
    channel: 'Shemaroo Movies',
    durationSec: 8207,
    durationLabel: '2h 16m',
    thumbnail: 'https://i.ytimg.com/vi/FHZlfXM15So/hqdefault.jpg',
    tagline: 'A chance train meeting between Aditya and Geet sparks a journey across North India.',
  },
  {
    videoId: 'ZmE6TN9bYQg',
    title: 'Golmaal: Fun Unlimited',
    year: 2006,
    genre: 'Comedy',
    language: 'Hindi',
    channel: 'Shemaroo Comedy',
    durationSec: 8541,
    durationLabel: '2h 22m',
    thumbnail: 'https://i.ytimg.com/vi/ZmE6TN9bYQg/hqdefault.jpg',
    tagline: 'Four mischievous friends take shelter in an unsuspecting blind couple’s mansion.',
  },
  {
    videoId: 'A2SrzL0p70w',
    title: 'Andaz Apna Apna',
    year: 1994,
    genre: 'Classic',
    language: 'Hindi',
    channel: 'Ultra 4K Movies',
    durationSec: 8642,
    durationLabel: '2h 24m',
    thumbnail: 'https://i.ytimg.com/vi/A2SrzL0p70w/hqdefault.jpg',
    tagline: 'Amar and Prem scheme to win an heiress’s heart while dodging Crime Master Gogo.',
  },
  {
    videoId: 'HVyXEbOWrp4',
    title: 'Hungama',
    year: 2003,
    genre: 'Comedy',
    language: 'Hindi',
    channel: 'Venus Movies',
    durationSec: 8771,
    durationLabel: '2h 26m',
    thumbnail: 'https://i.ytimg.com/vi/HVyXEbOWrp4/hqdefault.jpg',
    tagline: 'Mistaken identities collide in Priyadarshan’s runaway comedy of errors.',
  },
  {
    videoId: 'zloKjQXmwhE',
    title: 'Bhagam Bhag',
    year: 2006,
    genre: 'Comedy',
    language: 'Hindi',
    channel: 'Shemaroo Comedy',
    durationSec: 9510,
    durationLabel: '2h 38m',
    thumbnail: 'https://i.ytimg.com/vi/zloKjQXmwhE/hqdefault.jpg',
    tagline: 'A London theatre troupe gets tangled in a hilarious mystery chase.',
  },
  {
    videoId: 'khAB4UHSXAk',
    title: 'Chupke Chupke',
    year: 1975,
    genre: 'Classic',
    language: 'Hindi',
    channel: 'NH Studioz',
    durationSec: 8745,
    durationLabel: '2h 25m',
    thumbnail: 'https://i.ytimg.com/vi/khAB4UHSXAk/hqdefault.jpg',
    tagline: 'A botany professor poses as an impeccable Hindi-speaking chauffeur for a harmless prank.',
  },
  {
    videoId: 'WWBhfdaRfro',
    title: 'Kahaani 2: Durga Rani Singh',
    year: 2016,
    genre: 'Thriller',
    language: 'Hindi',
    channel: 'Pen Movies',
    durationSec: 6857,
    durationLabel: '1h 54m',
    thumbnail: 'https://i.ytimg.com/vi/WWBhfdaRfro/hqdefault.jpg',
    tagline: 'A gripping mystery unravels through a wanted woman’s hidden diary.',
  },
  {
    videoId: '0v4Hbf0nl6E',
    title: 'Golmaal Again',
    year: 2017,
    genre: 'Comedy',
    language: 'Hindi',
    channel: 'Shemaroo Movies',
    durationSec: 8709,
    durationLabel: '2h 25m',
    thumbnail: 'https://i.ytimg.com/vi/0v4Hbf0nl6E/hqdefault.jpg',
    tagline: 'The Golmaal gang returns to an ancestral estate filled with supernatural laughs.',
  },
];

export function formatMovieRuntime(sec?: number): string {
  if (!sec || !Number.isFinite(sec) || sec <= 0) return '';
  const totalSec = Math.round(sec);
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const remSecs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  if (mins > 0) {
    return `${mins}:${String(remSecs).padStart(2, '0')}`;
  }
  return `0:${String(remSecs).padStart(2, '0')}`;
}

const RECENT_ROOMS_STORAGE_PREFIX = 'tashan_watch_party_recent_v1_';

export interface WatchPartyErrorResponse {
  errorCode?:
    | 'INVALID_CODE'
    | 'NOT_FOUND'
    | 'CLOSED'
    | 'EXPIRED'
    | 'FULL'
    | 'KICKED'
    | 'BLOCKED'
    | 'PASSWORD_REQUIRED'
    | 'WRONG_PASSWORD'
    | 'RATE_LIMITED'
    | 'MEMBERSHIP_REQUIRED';
  error?: string;
}

export interface ParsedWatchPartyNotification {
  notificationId: string;
  kind: 'invite' | 'public_live';
  code: string;
  roomName: string;
  hostId: string;
  hostName: string;
  videoTitle?: string;
  isRead: boolean;
  createdAt: string;
}

export interface StoredRecentWatchRoom {
  code: string;
  name: string;
  visibility: WatchPartyVisibility;
  hasPassword: boolean;
  hostId: string;
  hostName: string;
  hostAvatar: string;
  lastVideoTitle?: string;
  lastVideoThumbnail?: string;
  joinedAt: string;
}

export function extractWatchPartyCodeFromInput(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';

  const upperDirect = trimmed.toUpperCase();
  if (WATCH_PARTY_CODE_REGEX.test(upperDirect)) return upperDirect;

  try {
    const url = /^https?:\/\//i.test(trimmed)
      ? new URL(trimmed)
      : new URL(trimmed, 'https://tashaan.local');
    const pathMatch = /\/watch\/([a-z0-9]{4,12})/i.exec(url.pathname);
    if (pathMatch?.[1]) {
      const code = pathMatch[1].toUpperCase();
      if (WATCH_PARTY_CODE_REGEX.test(code)) return code;
    }
    const qWatch = url.searchParams.get('watch');
    if (qWatch) {
      const code = qWatch.trim().toUpperCase();
      if (WATCH_PARTY_CODE_REGEX.test(code)) return code;
    }
  } catch {
    const fallbackMatch = /([a-z0-9]{4,12})$/i.exec(trimmed);
    if (fallbackMatch?.[1]) {
      const code = fallbackMatch[1].toUpperCase();
      if (WATCH_PARTY_CODE_REGEX.test(code)) return code;
    }
  }
  return '';
}

export function buildWatchPartyInviteUrl(code: string): string {
  const clean = code.trim().toUpperCase();
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/watch/${encodeURIComponent(clean)}`;
  }
  return `/watch/${encodeURIComponent(clean)}`;
}

export function computeWatchPartyPosition(
  playback: WatchPartyPlaybackState,
  serverClockOffsetMs = 0,
  nowMs = Date.now()
): number {
  if (!playback) return 0;
  if (!playback.isPlaying) {
    return Math.max(0, playback.positionSec || 0);
  }
  const serverNowMs = nowMs + serverClockOffsetMs;
  const baseMs =
    typeof playback.updatedAtMs === 'number' && Number.isFinite(playback.updatedAtMs)
      ? playback.updatedAtMs
      : Date.parse(playback.updatedAt);
  if (!Number.isFinite(baseMs)) {
    return Math.max(0, playback.positionSec || 0);
  }
  const elapsedSec = Math.max(0, (serverNowMs - baseMs) / 1000);
  return Math.max(0, (playback.positionSec || 0) + elapsedSec);
}

export function encodeWatchPartyNotification(payload: {
  kind: 'invite' | 'public_live';
  code: string;
  roomName: string;
  hostId: string;
  hostName: string;
  videoTitle?: string;
}): string {
  return `${WATCH_PARTY_NOTIF_PREFIX}${JSON.stringify({
    kind: payload.kind,
    code: payload.code.trim().toUpperCase(),
    roomName: payload.roomName.trim().slice(0, 80),
    hostId: payload.hostId,
    hostName: payload.hostName.trim().slice(0, 60),
    ...(payload.videoTitle ? { videoTitle: payload.videoTitle.trim().slice(0, 90) } : {}),
  })}`;
}

export function parseWatchPartyNotification(
  notif?: NotificationItem | null
): ParsedWatchPartyNotification | null {
  if (!notif) return null;
  if (
    notif.entity_id !== WATCH_PARTY_NOTIF_ENTITY_ID &&
    !(notif.message && notif.message.startsWith(WATCH_PARTY_NOTIF_PREFIX))
  ) {
    return null;
  }
  if (!notif.message?.startsWith(WATCH_PARTY_NOTIF_PREFIX)) return null;
  try {
    const raw = JSON.parse(
      notif.message.slice(WATCH_PARTY_NOTIF_PREFIX.length)
    ) as Record<string, unknown>;
    const code = typeof raw.code === 'string' ? raw.code.trim().toUpperCase() : '';
    const roomName = typeof raw.roomName === 'string' ? raw.roomName.trim() : '';
    if (!WATCH_PARTY_CODE_REGEX.test(code) || !roomName) return null;
    return {
      notificationId: notif.id,
      kind: raw.kind === 'public_live' ? 'public_live' : 'invite',
      code,
      roomName,
      hostId: typeof raw.hostId === 'string' ? raw.hostId : notif.actor_id,
      hostName:
        typeof raw.hostName === 'string' && raw.hostName.trim()
          ? raw.hostName.trim()
          : 'Friend',
      videoTitle: typeof raw.videoTitle === 'string' ? raw.videoTitle : undefined,
      isRead: Boolean(notif.is_read),
      createdAt: notif.created_at,
    };
  } catch {
    return null;
  }
}

export function readRecentWatchRooms(userId: string): StoredRecentWatchRoom[] {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${RECENT_ROOMS_STORAGE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordRecentWatchRoom(userId: string, room: WatchPartyRoom | WatchPartySummary): void {
  if (!userId || typeof window === 'undefined') return;
  try {
    const existing = readRecentWatchRooms(userId).filter((r) => r.code !== room.code);
    const host =
      'host' in room
        ? room.host
        : room.participants.find((p) => p.id === room.hostId) || {
            id: room.hostId,
            handle: 'host',
            display_name: 'Host',
            avatar_url: '',
          };
    const nextEntry: StoredRecentWatchRoom = {
      code: room.code,
      name: room.name,
      visibility: room.visibility,
      hasPassword: room.hasPassword,
      hostId: host.id,
      hostName: host.display_name,
      hostAvatar: host.avatar_url,
      lastVideoTitle: room.currentVideo?.title,
      lastVideoThumbnail: room.currentVideo?.thumbnail,
      joinedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(
      `${RECENT_ROOMS_STORAGE_PREFIX}${userId}`,
      JSON.stringify([nextEntry, ...existing].slice(0, 12))
    );
  } catch {
    // Ignore storage errors
  }
}

function sanitizeHeaderAvatarUrl(raw?: string | null): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.length > 400) return '';
  return trimmed;
}

function buildAuthHeaders(token: string, currentUser?: UserProfile | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };
  if (currentUser) {
    try {
      headers['x-tashan-profile'] = encodeURIComponent(
        JSON.stringify({
          id: currentUser.id,
          handle: String(currentUser.handle || '').slice(0, 40),
          display_name: String(currentUser.display_name || '').slice(0, 80),
          avatar_url: sanitizeHeaderAvatarUrl(currentUser.avatar_url),
          is_verified: Boolean(currentUser.is_verified),
        })
      );
    } catch {
      // Ignore header serialization error; body profile & Supabase lookup handle profile resolution
    }
  }
  return headers;
}

let expressDisabledUntilMs = 0;

function isExpressWatchPartyUnavailable(): boolean {
  return Date.now() < expressDisabledUntilMs;
}

function markExpressWatchPartyUnavailable(): void {
  expressDisabledUntilMs = Date.now() + 5 * 60 * 1000;
}

function isMissingBackendResponse(res: Response): boolean {
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  if (!ct.includes('application/json')) return true;
  return res.status === 404 || res.status === 405 || res.status === 501 || res.status >= 502;
}

export async function fetchWatchPartyLobby(params: {
  token: string | null;
  currentUser?: UserProfile | null;
  friendIds: string[];
  blockedUserIds?: string[];
}): Promise<WatchPartyLobbyResponse & { transport?: 'express' | 'serverless' }> {
  if (!isExpressWatchPartyUnavailable() && params.token) {
    try {
      const query = params.friendIds.length
        ? `?friendIds=${encodeURIComponent(params.friendIds.slice(0, 150).join(','))}`
        : '';
      const res = await fetch(`/api/watch-party/rooms${query}`, {
        headers: buildAuthHeaders(params.token, params.currentUser),
        cache: 'no-store',
      });
      if (!isMissingBackendResponse(res)) {
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(err.error || `Could not load Watch Party rooms (${res.status}).`);
        }
        const json = (await res.json()) as WatchPartyLobbyResponse;
        return { ...json, transport: 'express' };
      }
      markExpressWatchPartyUnavailable();
    } catch (err) {
      if (err instanceof TypeError) {
        markExpressWatchPartyUnavailable();
      } else {
        throw err;
      }
    }
  }

  if (!params.currentUser) {
    return { publicRooms: [], friendsWatching: [], recentRooms: [], serverNowMs: Date.now(), transport: 'serverless' };
  }
  const res = await serverlessFetchLobby({
    currentUserId: params.currentUser.id,
    friendIds: params.friendIds,
    blockedUserIds: params.blockedUserIds || [],
  });
  return { ...res, transport: 'serverless' };
}

export async function createWatchPartyRoomApi(params: {
  token: string | null;
  currentUser?: UserProfile | null;
  name: string;
  visibility: WatchPartyVisibility;
  password?: string;
  allowParticipantControl: boolean;
  initialVideo?: Pick<WatchPartyVideo, 'videoId' | 'title' | 'channel' | 'thumbnail'> | null;
  inviteUserIds: string[];
  publicAlertFriendIds: string[];
}): Promise<{
  room: WatchPartyRoom;
  record?: HostedWatchPartyRecord;
  serverNowMs: number;
  transport: 'express' | 'serverless';
}> {
  if (!isExpressWatchPartyUnavailable() && params.token) {
    try {
      const res = await fetch('/api/watch-party/create', {
        method: 'POST',
        headers: buildAuthHeaders(params.token, params.currentUser),
        body: JSON.stringify({
          name: params.name,
          visibility: params.visibility,
          password: params.password || '',
          allowParticipantControl: params.allowParticipantControl,
          initialVideo: params.initialVideo || null,
          inviteUserIds: params.inviteUserIds,
          publicAlertFriendIds: params.publicAlertFriendIds,
          profile: params.currentUser
            ? {
                id: params.currentUser.id,
                handle: params.currentUser.handle,
                display_name: params.currentUser.display_name,
                avatar_url: sanitizeHeaderAvatarUrl(params.currentUser.avatar_url),
                is_verified: params.currentUser.is_verified,
              }
            : undefined,
        }),
      });
      if (!isMissingBackendResponse(res)) {
        const data = (await res.json().catch(() => ({}))) as {
          room?: WatchPartyRoom;
          serverNowMs?: number;
          error?: string;
        };
        if (!res.ok || !data.room) {
          throw new Error(data.error || `Could not create Watch Party room (${res.status}).`);
        }
        return {
          room: data.room,
          serverNowMs: data.serverNowMs || Date.now(),
          transport: 'express',
        };
      }
      markExpressWatchPartyUnavailable();
    } catch (err) {
      if (err instanceof TypeError) {
        markExpressWatchPartyUnavailable();
      } else {
        throw err;
      }
    }
  }

  if (!params.currentUser) {
    throw new Error('You must be signed in to host a Watch Party.');
  }
  const created = await serverlessCreateRoom({
    currentUser: params.currentUser,
    name: params.name,
    visibility: params.visibility,
    password: params.password,
    allowParticipantControl: params.allowParticipantControl,
    initialVideo: params.initialVideo,
    inviteUserIds: params.inviteUserIds,
    publicAlertFriendIds: params.publicAlertFriendIds,
  });
  return {
    room: created.room,
    record: created.record,
    serverNowMs: created.serverNowMs,
    transport: 'serverless',
  };
}

export async function lookupWatchPartyApi(params: {
  code: string;
  token?: string | null;
  viewerId?: string | null;
}): Promise<{ preview?: WatchPartyLookupPreview; errorCode?: string; error?: string }> {
  const cleanCode = extractWatchPartyCodeFromInput(params.code);
  if (!cleanCode) {
    return {
      errorCode: 'INVALID_CODE',
      error: 'Enter a valid Watch Party room code or link.',
    };
  }

  if (!isExpressWatchPartyUnavailable()) {
    try {
      const headers: Record<string, string> = {};
      if (params.token) {
        headers.Authorization = `Bearer ${params.token}`;
      }
      const res = await fetch(`/api/watch-party/lookup/${encodeURIComponent(cleanCode)}`, {
        headers,
        cache: 'no-store',
      });
      if (!isMissingBackendResponse(res)) {
        const data = (await res.json().catch(() => ({}))) as {
          preview?: WatchPartyLookupPreview;
          errorCode?: string;
          error?: string;
        };
        if (res.ok && data.preview) {
          return data;
        }
        // If not found on Express, still verify serverless rooms before returning NOT_FOUND
        if (res.status !== 404) {
          return {
            errorCode: data.errorCode || 'NOT_FOUND',
            error: data.error || 'Watch Party room unavailable.',
          };
        }
      } else {
        markExpressWatchPartyUnavailable();
      }
    } catch {
      markExpressWatchPartyUnavailable();
    }
  }

  return serverlessLookupRoom({
    code: cleanCode,
    viewerId: params.viewerId,
  });
}

export async function joinWatchPartyApi(params: {
  code: string;
  password?: string;
  token: string | null;
  currentUser?: UserProfile | null;
  blockedUserIds?: string[];
}): Promise<
  | {
      ok: true;
      room: WatchPartyRoom;
      record?: HostedWatchPartyRecord;
      serverNowMs: number;
      transport: 'express' | 'serverless';
    }
  | { ok: false; errorCode?: string; error: string }
> {
  const cleanCode = extractWatchPartyCodeFromInput(params.code);
  if (!cleanCode) {
    return { ok: false, errorCode: 'INVALID_CODE', error: 'Invalid Watch Party room code.' };
  }

  if (!isExpressWatchPartyUnavailable() && params.token) {
    try {
      const res = await fetch(`/api/watch-party/${encodeURIComponent(cleanCode)}/join`, {
        method: 'POST',
        headers: buildAuthHeaders(params.token, params.currentUser),
        body: JSON.stringify({
          password: params.password || '',
          profile: params.currentUser
            ? {
                id: params.currentUser.id,
                handle: params.currentUser.handle,
                display_name: params.currentUser.display_name,
                avatar_url: sanitizeHeaderAvatarUrl(params.currentUser.avatar_url),
                is_verified: params.currentUser.is_verified,
              }
            : undefined,
        }),
      });
      if (!isMissingBackendResponse(res)) {
        const data = (await res.json().catch(() => ({}))) as {
          room?: WatchPartyRoom;
          serverNowMs?: number;
          errorCode?: string;
          error?: string;
        };
        if (res.ok && data.room) {
          return {
            ok: true,
            room: data.room,
            serverNowMs: data.serverNowMs || Date.now(),
            transport: 'express',
          };
        }
        // Only fall back to serverless on NOT_FOUND if Express didn't host it, else return Express error
        if (data.errorCode !== 'NOT_FOUND') {
          return {
            ok: false,
            errorCode: data.errorCode,
            error: data.error || `Unable to join this Watch Party (${res.status}).`,
          };
        }
      } else {
        markExpressWatchPartyUnavailable();
      }
    } catch {
      markExpressWatchPartyUnavailable();
    }
  }

  if (!params.currentUser) {
    return { ok: false, error: 'Please sign in to join a Watch Party.' };
  }
  const joined = await serverlessJoinRoom({
    code: cleanCode,
    password: params.password,
    currentUser: params.currentUser,
    blockedUserIds: params.blockedUserIds || [],
  });
  if (!joined.ok) return joined;
  return {
    ok: true,
    room: joined.room,
    record: joined.record,
    serverNowMs: joined.serverNowMs,
    transport: 'serverless',
  };
}

export async function inviteFriendsToWatchPartyApi(params: {
  code: string;
  userIds: string[];
  token: string | null;
  currentUser?: UserProfile | null;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isExpressWatchPartyUnavailable() && params.token) {
    try {
      const res = await fetch(`/api/watch-party/${encodeURIComponent(params.code)}/invite`, {
        method: 'POST',
        headers: buildAuthHeaders(params.token, params.currentUser),
        body: JSON.stringify({ userIds: params.userIds }),
      });
      if (!isMissingBackendResponse(res)) {
        const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
        if (!res.ok) {
          return { ok: false, error: data.error || `Could not send invites (${res.status}).` };
        }
        return { ok: true };
      }
      markExpressWatchPartyUnavailable();
    } catch {
      markExpressWatchPartyUnavailable();
    }
  }
  return { ok: true };
}
