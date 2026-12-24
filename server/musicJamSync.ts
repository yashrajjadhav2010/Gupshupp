import type { Server as SocketIOServer, Socket } from 'socket.io';

const CHAT_ID_REGEX = /^[A-Za-z0-9_:-]{1,100}$/;
const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const MAX_QUEUE_SIZE = 25;
const MAX_LISTENERS = 100;
const MAX_ROOMS = 500;
const MAX_POSITION_SEC = 86_400; // 24 hours
const ALLOWED_JAM_REACTION_EMOJIS = new Set([
  '❤️',
  '🔥',
  '🎧',
  '✨',
  '🎉',
  '🕺',
  '🎸',
  '👏',
  '💜',
]);
const REACTION_WINDOW_MS = 3000;
const REACTION_MAX_PER_WINDOW = 24;

interface ServerJamTrack {
  id: string;
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  addedById: string;
  addedAt: string;
}

interface ServerJamSession {
  active: boolean;
  hostId: string;
  currentTrack: ServerJamTrack | null;
  queue: ServerJamTrack[];
  isPlaying: boolean;
  positionSec: number;
  updatedAt: string;
  listeners: string[];
  loopMode?: 'off' | 'queue' | 'track';
  rev: number;
  lastActionBy?: string;
  lastActionText?: string;
}

function safeThumbnailUrl(raw: unknown, videoId: string): string {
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

function sanitizeTrack(raw: unknown, fallbackUserId: string): ServerJamTrack | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const videoId = typeof obj.videoId === 'string' ? obj.videoId.trim() : '';
  if (!YOUTUBE_ID_REGEX.test(videoId)) return null;

  const id =
    typeof obj.id === 'string' && obj.id.trim()
      ? obj.id.trim().slice(0, 80)
      : `jam_${Date.now()}_${videoId}`;

  return {
    id,
    videoId,
    title: String(obj.title || `YouTube Track (${videoId})`).trim().slice(0, 160),
    channel: String(obj.channel || 'YouTube').trim().slice(0, 100),
    thumbnail: safeThumbnailUrl(obj.thumbnail, videoId),
    addedById:
      typeof obj.addedById === 'string' && obj.addedById.trim()
        ? obj.addedById.trim().slice(0, 80)
        : fallbackUserId,
    addedAt:
      typeof obj.addedAt === 'string' && !Number.isNaN(Date.parse(obj.addedAt))
        ? obj.addedAt
        : new Date().toISOString(),
  };
}

function sanitizeSession(
  raw: unknown,
  actorUserId: string,
  prevRev: number,
  stampNow = true
): ServerJamSession | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.active) return null;

  const currentTrack = sanitizeTrack(obj.currentTrack, actorUserId);
  if (!currentTrack) return null;

  const queue = Array.isArray(obj.queue)
    ? obj.queue
        .map((t) => sanitizeTrack(t, actorUserId))
        .filter((t): t is ServerJamTrack => Boolean(t))
        .slice(0, MAX_QUEUE_SIZE)
    : [];

  const listenersSet = new Set<string>();
  if (Array.isArray(obj.listeners)) {
    for (const id of obj.listeners) {
      if (typeof id === 'string' && id.trim() && id.length <= 80) {
        listenersSet.add(id.trim());
        if (listenersSet.size >= MAX_LISTENERS) break;
      }
    }
  }

  const rawPos = Number(obj.positionSec);
  const positionSec =
    Number.isFinite(rawPos) && rawPos >= 0 ? Math.min(MAX_POSITION_SEC, rawPos) : 0;

  const incomingRev = typeof obj.rev === 'number' && Number.isFinite(obj.rev) ? obj.rev : 0;
  const nextRev = stampNow ? Math.max(prevRev, incomingRev) + 1 : Math.max(prevRev, incomingRev, 1);

  const updatedAt = stampNow
    ? new Date().toISOString()
    : typeof obj.updatedAt === 'string' && !Number.isNaN(Date.parse(obj.updatedAt))
      ? obj.updatedAt
      : new Date().toISOString();

  const lastActionText =
    typeof obj.lastActionText === 'string' && obj.lastActionText.trim()
      ? obj.lastActionText.trim().slice(0, 80)
      : undefined;

  return {
    active: true,
    hostId:
      typeof obj.hostId === 'string' && obj.hostId.trim()
        ? obj.hostId.trim().slice(0, 80)
        : actorUserId,
    currentTrack,
    queue,
    isPlaying: Boolean(obj.isPlaying),
    positionSec,
    updatedAt,
    listeners: Array.from(listenersSet),
    loopMode: obj.loopMode === 'queue' || obj.loopMode === 'track' ? obj.loopMode : 'off',
    rev: nextRev,
    lastActionBy: actorUserId,
    ...(lastActionText ? { lastActionText } : {}),
  };
}

const MEMBERSHIP_CACHE_TTL_MS = 5 * 60 * 1000;

function isLiveSupabaseConfigured(): boolean {
  const pk = (process.env.VITE_CLERK_PUBLISHABLE_KEY || '').trim();
  const sbUrl = (process.env.VITE_SUPABASE_URL || '').trim();
  const sbKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  return Boolean(pk.startsWith('pk_') && sbUrl.startsWith('http') && sbKey.length > 15);
}

export function attachMusicJamSync(io: SocketIOServer): void {
  const jamRooms = new Map<string, ServerJamSession>();
  const membershipCache = new Map<string, { allowed: boolean; expiresAt: number }>();
  const liveMode = isLiveSupabaseConfigured();

  const pruneRooms = () => {
    if (jamRooms.size <= MAX_ROOMS) return;
    const oldestKey = jamRooms.keys().next().value;
    if (oldestKey) jamRooms.delete(oldestKey);
  };

  const verifyChatParticipant = async (
    chatId: string,
    userId: string,
    bearerToken?: string
  ): Promise<boolean> => {
    if (!liveMode) return true;
    const cacheKey = `${chatId}:${userId}`;
    const now = Date.now();
    const cached = membershipCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return cached.allowed;
    }

    const sbUrl = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
    const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
    const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
    if (!sbUrl || (!serviceKey && !anonKey)) return true;

    try {
      const url = `${sbUrl}/rest/v1/chats?id=eq.${encodeURIComponent(chatId)}&select=participants&limit=1`;
      const headers = {
        apikey: serviceKey || anonKey,
        Authorization: `Bearer ${serviceKey || bearerToken || anonKey}`,
        Accept: 'application/json',
      };
      let res = await fetch(url, { headers, signal: AbortSignal.timeout(5000) });
      if (!serviceKey && bearerToken && (res.status === 401 || res.status === 403)) {
        res = await fetch(url, {
          headers: { ...headers, Authorization: `Bearer ${anonKey}` },
          signal: AbortSignal.timeout(5000),
        });
      }
      if (!res.ok) return false;
      const rows = (await res.json()) as Array<{ participants?: unknown }>;
      const participants = Array.isArray(rows[0]?.participants) ? rows[0].participants : [];
      const allowed = participants.includes(userId);
      if (membershipCache.size > 2000) {
        for (const [k, v] of membershipCache.entries()) {
          if (v.expiresAt <= now) membershipCache.delete(k);
        }
        if (membershipCache.size > 2000) {
          const firstKey = membershipCache.keys().next().value;
          if (firstKey) membershipCache.delete(firstKey);
        }
      }
      membershipCache.set(cacheKey, { allowed, expiresAt: now + MEMBERSHIP_CACHE_TTL_MS });
      return allowed;
    } catch {
      return false;
    }
  };

  io.on('connection', (socket: Socket) => {
    const authData = socket.data as { userId?: string; bearerToken?: string } | undefined;
    const userId = authData?.userId || '';
    const bearerToken = authData?.bearerToken;
    if (!userId) return;

    const roomName = (chatId: string) => `jam:${chatId}`;
    const reactionTimestamps: number[] = [];

    // Join a chat's live Music Jam room and receive current authoritative state + server clock
    socket.on(
      'jam:subscribe',
      async (payload: { chatId?: unknown; seedSession?: unknown }) => {
        const chatId = typeof payload?.chatId === 'string' ? payload.chatId.trim() : '';
        if (!CHAT_ID_REGEX.test(chatId)) return;
        if (!(await verifyChatParticipant(chatId, userId, bearerToken))) return;

        void socket.join(roomName(chatId));

        let existing = jamRooms.get(chatId) || null;
        if (!existing && payload?.seedSession) {
          const seeded = sanitizeSession(payload.seedSession, userId, 0, false);
          if (seeded) {
            pruneRooms();
            jamRooms.set(chatId, seeded);
            existing = seeded;
          }
        }

        socket.emit('jam:state', {
          chatId,
          session: existing,
          serverNowMs: Date.now(),
        });
      }
    );

    socket.on('jam:unsubscribe', (payload: { chatId?: unknown }) => {
      const chatId = typeof payload?.chatId === 'string' ? payload.chatId.trim() : '';
      if (!CHAT_ID_REGEX.test(chatId)) return;
      void socket.leave(roomName(chatId));
    });

    // Any verified participant in the chat can change track, seek timeline, play/pause, queue, or join/leave
    socket.on('jam:update', async (payload: { chatId?: unknown; session?: unknown }) => {
      const chatId = typeof payload?.chatId === 'string' ? payload.chatId.trim() : '';
      if (!CHAT_ID_REGEX.test(chatId)) return;
      if (!(await verifyChatParticipant(chatId, userId, bearerToken))) return;

      const prev = jamRooms.get(chatId);
      const next = sanitizeSession(payload?.session, userId, prev?.rev || 0, true);
      if (!next) return;

      pruneRooms();
      jamRooms.set(chatId, next);

      io.to(roomName(chatId)).emit('jam:state', {
        chatId,
        session: next,
        serverNowMs: Date.now(),
        actorId: userId,
      });
    });

    socket.on('jam:end', async (payload: { chatId?: unknown }) => {
      const chatId = typeof payload?.chatId === 'string' ? payload.chatId.trim() : '';
      if (!CHAT_ID_REGEX.test(chatId)) return;
      if (!(await verifyChatParticipant(chatId, userId, bearerToken))) return;

      jamRooms.delete(chatId);
      io.to(roomName(chatId)).emit('jam:state', {
        chatId,
        session: null,
        serverNowMs: Date.now(),
        actorId: userId,
      });
    });

    // Ephemeral live floating reactions over the Music Jam (heart/fire/vibe bursts with combo)
    socket.on(
      'jam:react',
      async (payload: {
        chatId?: unknown;
        emoji?: unknown;
        senderName?: unknown;
        combo?: unknown;
      }) => {
        const chatId = typeof payload?.chatId === 'string' ? payload.chatId.trim() : '';
        const emoji = typeof payload?.emoji === 'string' ? payload.emoji.trim() : '';
        if (!CHAT_ID_REGEX.test(chatId) || !ALLOWED_JAM_REACTION_EMOJIS.has(emoji)) return;

        const now = Date.now();
        while (reactionTimestamps.length > 0 && now - reactionTimestamps[0] > REACTION_WINDOW_MS) {
          reactionTimestamps.shift();
        }
        if (reactionTimestamps.length >= REACTION_MAX_PER_WINDOW) return;
        reactionTimestamps.push(now);

        if (!(await verifyChatParticipant(chatId, userId, bearerToken))) return;

        const senderName =
          typeof payload?.senderName === 'string' && payload.senderName.trim()
            ? payload.senderName.trim().slice(0, 40)
            : 'Friend';
        const rawCombo = Number(payload?.combo);
        const combo = Number.isFinite(rawCombo)
          ? Math.min(10, Math.max(1, Math.round(rawCombo)))
          : 1;

        io.to(roomName(chatId)).emit('jam:reaction', {
          chatId,
          id: `jr_${now}_${Math.random().toString(36).slice(2, 6)}`,
          emoji,
          combo,
          userId,
          senderName,
          createdAtMs: now,
        });
      }
    );
  });
}
