import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { useApp } from '../contexts/AppContext';
import { useCall } from '../contexts/CallContext';
import {
  computeSyncedJamPosition,
  getChatMusicJam,
  MUSIC_JAM_NICKNAME_KEY,
  YOUTUBE_VIDEO_ID_REGEX,
  YouTubeLookupResult,
} from '../lib/musicJam';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { Chat, JamLoopMode, MusicJamSession, MusicJamTrack } from '../types';

const MAX_QUEUE_SIZE = 25;
const MAX_REACTION_BURSTS = 28;
const REACTION_TTL_MS = 2700;

export const JAM_REACTION_EMOJIS = [
  '❤️',
  '🔥',
  '🎧',
  '✨',
  '🎉',
  '🕺',
  '🎸',
  '👏',
  '💜',
] as const;
const ALLOWED_REACTION_SET = new Set<string>(JAM_REACTION_EMOJIS);

export interface JamReactionBurst {
  id: string;
  emoji: string;
  combo: number;
  userId: string;
  senderName: string;
  createdAtMs: number;
  lanePct: number;
  swayPx: number;
}

function makeTrackId(): string {
  return `jam_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function formatShortTime(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

function isNewerSession(incoming: MusicJamSession, current: MusicJamSession | null): boolean {
  if (!current) return true;
  const inRev = incoming.rev ?? 0;
  const curRev = current.rev ?? 0;
  if (inRev > 0 && curRev > 0) {
    if (inRev > curRev) return true;
    if (inRev < curRev) return false;
  }
  const inTime = Date.parse(incoming.updatedAt || '');
  const curTime = Date.parse(current.updatedAt || '');
  if (!Number.isNaN(inTime) && !Number.isNaN(curTime)) {
    return inTime >= curTime;
  }
  return true;
}

export interface ChatMusicJamController {
  jamSession: MusicJamSession | null;
  hasActiveJam: boolean;
  isListening: boolean;
  clockOffsetMs: number;
  recentReactions: JamReactionBurst[];
  sendJamReaction: (emoji: string, combo?: number) => void;
  joinJam: () => Promise<void>;
  leaveJam: () => Promise<void>;
  endJam: () => Promise<void>;
  playTrackNow: (item: YouTubeLookupResult) => Promise<void>;
  enqueueTrack: (item: YouTubeLookupResult) => Promise<void>;
  playPlaylistNow: (items: YouTubeLookupResult[], playlistName?: string) => Promise<void>;
  enqueuePlaylist: (items: YouTubeLookupResult[], playlistName?: string) => Promise<void>;
  togglePlayPause: (currentPosSec: number) => Promise<void>;
  setPlaybackState: (isPlaying: boolean, currentPosSec: number, actionText?: string) => Promise<void>;
  seekTo: (targetSec: number) => Promise<void>;
  skipNext: (fromTrackEnd?: boolean) => Promise<void>;
  playFromQueue: (trackId: string) => Promise<void>;
  removeFromQueue: (trackId: string) => Promise<void>;
  moveQueueTrack: (trackId: string, direction: 'up' | 'down') => Promise<void>;
  shuffleQueue: () => Promise<void>;
  cycleLoopMode: () => Promise<void>;
}

export function useChatMusicJam(chat: Chat): ChatMusicJamController {
  const { currentUser, isPreviewMode, updateChatSettings } = useApp();
  const { getSocket, socketConnected } = useCall();

  const dbSession = useMemo(() => getChatMusicJam(chat), [chat.nicknames]);
  const [liveSession, setLiveSession] = useState<MusicJamSession | null>(dbSession);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [optedOut, setOptedOut] = useState(false);
  const [recentReactions, setRecentReactions] = useState<JamReactionBurst[]>([]);

  const chatRef = useRef(chat);
  chatRef.current = chat;
  const sessionRef = useRef<MusicJamSession | null>(liveSession);
  sessionRef.current = liveSession;
  const clockOffsetRef = useRef<number>(clockOffsetMs);
  clockOffsetRef.current = clockOffsetMs;
  const broadcastChannelRef = useRef<RealtimeChannel | null>(null);
  const lastEndedAtRef = useRef<number>(0);

  const pushReactionBurst = useCallback(
    (incoming: {
      id?: string;
      emoji?: string;
      combo?: number;
      userId?: string;
      senderName?: string;
    }) => {
      const emoji = typeof incoming.emoji === 'string' ? incoming.emoji.trim() : '';
      if (!ALLOWED_REACTION_SET.has(emoji)) return;
      const now = Date.now();
      const id =
        typeof incoming.id === 'string' && incoming.id
          ? incoming.id
          : `jr_${now}_${Math.random().toString(36).slice(2, 7)}`;
      const rawCombo = Number(incoming.combo);
      const combo = Number.isFinite(rawCombo) ? Math.min(10, Math.max(1, Math.round(rawCombo))) : 1;

      setRecentReactions((prev) => {
        if (prev.some((r) => r.id === id)) return prev;
        const fresh = prev.filter((r) => now - r.createdAtMs < REACTION_TTL_MS);
        const burst: JamReactionBurst = {
          id,
          emoji,
          combo,
          userId: incoming.userId || '',
          senderName: (incoming.senderName || 'Friend').slice(0, 40),
          createdAtMs: now,
          lanePct: 10 + Math.floor(Math.random() * 80),
          swayPx: Math.round((Math.random() - 0.5) * 42),
        };
        return [...fresh.slice(-(MAX_REACTION_BURSTS - 1)), burst];
      });
    },
    []
  );

  // Auto-prune expired floating reaction bursts
  useEffect(() => {
    if (recentReactions.length === 0) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setRecentReactions((prev) => {
        const filtered = prev.filter((r) => now - r.createdAtMs < REACTION_TTL_MS);
        return filtered.length === prev.length ? prev : filtered;
      });
    }, 450);
    return () => window.clearInterval(timer);
  }, [recentReactions.length]);

  const currentLivePos = useCallback((s: MusicJamSession) => {
    return computeSyncedJamPosition(s, Date.now() + clockOffsetRef.current);
  }, []);

  // Reset local state cleanly when switching chats
  useEffect(() => {
    const initial = getChatMusicJam(chatRef.current);
    setLiveSession(initial);
    sessionRef.current = initial;
    setOptedOut(false);
    setRecentReactions([]);
    lastEndedAtRef.current = 0;
  }, [chat.id]);

  // Reconcile incoming DB updates (e.g. Supabase postgres_changes) without letting stale DB writes
  // overwrite fresher low-latency Socket.IO / Broadcast state
  useEffect(() => {
    if (!dbSession) {
      // Only clear if we haven't very recently started a local session waiting on DB roundtrip
      const cur = sessionRef.current;
      if (cur) {
        const curMs = Date.parse(cur.updatedAt || '');
        if (Number.isNaN(curMs) || Date.now() - curMs > 3000) {
          setLiveSession(null);
          sessionRef.current = null;
          setOptedOut(false);
        }
      }
      return;
    }

    // Ignore stale DB snapshot arriving right after jam:end
    const dbMs = Date.parse(dbSession.updatedAt || '');
    if (lastEndedAtRef.current > 0 && !Number.isNaN(dbMs) && dbMs < lastEndedAtRef.current) {
      return;
    }

    if (isNewerSession(dbSession, sessionRef.current)) {
      setLiveSession(dbSession);
      sessionRef.current = dbSession;
    }
  }, [dbSession]);

  // 1) Server-Authoritative Socket.IO Jam Room (sub-50ms bidirectional sync + clock alignment + live reactions)
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !socketConnected) return;

    const chatId = chat.id;
    const handleJamState = (payload: {
      chatId?: string;
      session?: MusicJamSession | null;
      serverNowMs?: number;
    }) => {
      if (!payload || payload.chatId !== chatId) return;

      if (typeof payload.serverNowMs === 'number' && Number.isFinite(payload.serverNowMs)) {
        setClockOffsetMs(payload.serverNowMs - Date.now());
      }

      if (!payload.session || !payload.session.active) {
        lastEndedAtRef.current = Date.now();
        setLiveSession(null);
        sessionRef.current = null;
        setOptedOut(false);
        return;
      }

      if (isNewerSession(payload.session, sessionRef.current)) {
        setLiveSession(payload.session);
        sessionRef.current = payload.session;
      }
    };

    const handleJamReaction = (payload: {
      chatId?: string;
      id?: string;
      emoji?: string;
      combo?: number;
      userId?: string;
      senderName?: string;
    }) => {
      if (!payload || payload.chatId !== chatId) return;
      // Avoid duplicating our own local optimistic burst
      if (payload.userId && payload.userId === currentUser?.id) return;
      pushReactionBurst(payload);
    };

    socket.on('jam:state', handleJamState);
    socket.on('jam:reaction', handleJamReaction);
    socket.emit('jam:subscribe', {
      chatId,
      seedSession: sessionRef.current,
    });

    return () => {
      socket.off('jam:state', handleJamState);
      socket.off('jam:reaction', handleJamReaction);
      socket.emit('jam:unsubscribe', { chatId });
    };
  }, [chat.id, currentUser?.id, getSocket, pushReactionBurst, socketConnected]);

  // 2) Supabase Realtime Broadcast channel (instant peer-to-peer sync in live mode across deployments)
  useEffect(() => {
    if (isPreviewMode || !isSupabaseConfigured) return;

    const chatId = chat.id;
    const ch = supabase
      .channel(`gupshup-jam:${chatId}`, {
        config: { broadcast: { self: false } },
      })
      .on('broadcast', { event: 'jam:state' }, ({ payload }) => {
        const data = payload as {
          chatId?: string;
          session?: MusicJamSession | null;
          sentAtMs?: number;
        };
        if (!data || data.chatId !== chatId) return;

        if (!data.session || !data.session.active) {
          lastEndedAtRef.current = Date.now();
          setLiveSession(null);
          sessionRef.current = null;
          setOptedOut(false);
          return;
        }

        if (isNewerSession(data.session, sessionRef.current)) {
          setLiveSession(data.session);
          sessionRef.current = data.session;
        }
      })
      .on('broadcast', { event: 'jam:reaction' }, ({ payload }) => {
        const data = payload as {
          chatId?: string;
          id?: string;
          emoji?: string;
          combo?: number;
          userId?: string;
          senderName?: string;
        };
        if (!data || data.chatId !== chatId) return;
        pushReactionBurst(data);
      })
      .subscribe();

    broadcastChannelRef.current = ch;

    return () => {
      broadcastChannelRef.current = null;
      void supabase.removeChannel(ch);
    };
  }, [chat.id, isPreviewMode, pushReactionBurst]);

  const jamSession = liveSession;
  const hasActiveJam = Boolean(jamSession?.active && jamSession.currentTrack);
  // Both users automatically stay synced to the active Jam unless they explicitly click Leave Jam
  const isListening = Boolean(hasActiveJam && currentUser && !optedOut);

  const sendJamReaction = useCallback(
    (emoji: string, combo = 1) => {
      if (!currentUser || !ALLOWED_REACTION_SET.has(emoji)) return;
      const latestChatId = chatRef.current.id;
      const burstId = `jr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const senderName = (currentUser.display_name || 'Friend').slice(0, 40);
      const clampedCombo = Math.min(10, Math.max(1, Math.round(combo || 1)));

      pushReactionBurst({
        id: burstId,
        emoji,
        combo: clampedCombo,
        userId: currentUser.id,
        senderName,
      });

      const socket = getSocket();
      if (socket && socket.connected) {
        socket.emit('jam:react', {
          chatId: latestChatId,
          emoji,
          combo: clampedCombo,
          senderName,
        });
      }

      const ch = broadcastChannelRef.current;
      if (ch) {
        void ch.send({
          type: 'broadcast',
          event: 'jam:reaction',
          payload: {
            chatId: latestChatId,
            id: burstId,
            emoji,
            combo: clampedCombo,
            userId: currentUser.id,
            senderName,
          },
        });
      }
    },
    [currentUser, getSocket, pushReactionBurst]
  );

  const broadcastAndPersist = useCallback(
    async (next: MusicJamSession | null, persistToDb = true) => {
      const latestChat = chatRef.current;
      const cur = sessionRef.current;

      let stamped: MusicJamSession | null = null;
      if (next && next.active) {
        stamped = {
          ...next,
          rev: Math.max(cur?.rev || 0, next.rev || 0) + 1,
          updatedAt: new Date().toISOString(),
          lastActionBy: currentUser?.id || next.lastActionBy,
        };
      } else {
        lastEndedAtRef.current = Date.now();
      }

      // 1) Optimistic local update immediately
      setLiveSession(stamped);
      sessionRef.current = stamped;

      // 2) Instant Socket.IO broadcast to room
      const socket = getSocket();
      if (socket && socket.connected) {
        if (stamped) {
          socket.emit('jam:update', { chatId: latestChat.id, session: stamped });
        } else {
          socket.emit('jam:end', { chatId: latestChat.id });
        }
      }

      // 3) Instant Supabase Broadcast (for live deployments)
      const ch = broadcastChannelRef.current;
      if (ch) {
        void ch.send({
          type: 'broadcast',
          event: 'jam:state',
          payload: {
            chatId: latestChat.id,
            session: stamped,
            sentAtMs: Date.now(),
          },
        });
      }

      // 4) Persist to chats.nicknames so late joiners & refreshes see the active Jam
      if (persistToDb) {
        const nextNicknames: Record<string, string> = { ...(latestChat.nicknames || {}) };
        if (!stamped) {
          delete nextNicknames[MUSIC_JAM_NICKNAME_KEY];
        } else {
          nextNicknames[MUSIC_JAM_NICKNAME_KEY] = JSON.stringify(stamped);
        }
        await updateChatSettings(latestChat.id, { nicknames: nextNicknames });
      }
    },
    [currentUser?.id, getSocket, updateChatSettings]
  );

  // Quietly register current user in listeners when they auto-sync into an active Jam
  useEffect(() => {
    if (!isListening || !currentUser || !jamSession || !jamSession.currentTrack) return;
    if (jamSession.listeners.includes(currentUser.id)) return;
    const nextListeners = [...jamSession.listeners, currentUser.id];
    void broadcastAndPersist(
      {
        ...jamSession,
        positionSec: currentLivePos(jamSession),
        listeners: nextListeners,
        lastActionText: 'joined the jam',
      },
      true
    );
  }, [isListening, currentUser?.id, jamSession?.currentTrack?.id, currentLivePos]);

  const joinJam = useCallback(async () => {
    setOptedOut(false);
    const cur = sessionRef.current;
    if (!cur || !cur.active || !cur.currentTrack || !currentUser) return;
    if (cur.listeners.includes(currentUser.id)) return;
    await broadcastAndPersist({
      ...cur,
      positionSec: currentLivePos(cur),
      listeners: [...cur.listeners, currentUser.id],
      lastActionText: 'joined the jam',
    });
  }, [broadcastAndPersist, currentLivePos, currentUser]);

  const leaveJam = useCallback(async () => {
    setOptedOut(true);
    const cur = sessionRef.current;
    if (!cur || !currentUser) return;
    const nextListeners = cur.listeners.filter((id) => id !== currentUser.id);
    if (nextListeners.length === 0) {
      await broadcastAndPersist(null);
      return;
    }
    await broadcastAndPersist({
      ...cur,
      positionSec: currentLivePos(cur),
      listeners: nextListeners,
      lastActionText: 'left the jam',
    });
  }, [broadcastAndPersist, currentLivePos, currentUser]);

  const endJam = useCallback(async () => {
    setOptedOut(false);
    await broadcastAndPersist(null);
  }, [broadcastAndPersist]);

  const playTrackNow = useCallback(
    async (item: YouTubeLookupResult) => {
      if (!currentUser || !YOUTUBE_VIDEO_ID_REGEX.test(item.videoId)) return;
      setOptedOut(false);
      const cur = sessionRef.current;
      const now = new Date().toISOString();
      const track: MusicJamTrack = {
        id: makeTrackId(),
        videoId: item.videoId,
        title: item.title.trim() || `YouTube Track (${item.videoId})`,
        channel: item.channel.trim() || 'YouTube',
        thumbnail: item.thumbnail || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
        addedById: currentUser.id,
        addedAt: now,
      };
      const existingListeners = cur?.listeners || [];
      const listeners = existingListeners.includes(currentUser.id)
        ? existingListeners
        : [...existingListeners, currentUser.id];

      await broadcastAndPersist({
        active: true,
        hostId: cur?.hostId || currentUser.id,
        currentTrack: track,
        queue: cur?.queue || [],
        isPlaying: true,
        positionSec: 0,
        updatedAt: now,
        listeners,
        lastActionText: cur?.currentTrack ? 'changed the track' : 'started a jam',
      });
    },
    [broadcastAndPersist, currentUser]
  );

  const enqueueTrack = useCallback(
    async (item: YouTubeLookupResult) => {
      if (!currentUser || !YOUTUBE_VIDEO_ID_REGEX.test(item.videoId)) return;
      setOptedOut(false);
      const cur = sessionRef.current;
      if (!cur || !cur.active || !cur.currentTrack) {
        await playTrackNow(item);
        return;
      }
      if (cur.queue.length >= MAX_QUEUE_SIZE) return;

      const now = new Date().toISOString();
      const track: MusicJamTrack = {
        id: makeTrackId(),
        videoId: item.videoId,
        title: item.title.trim() || `YouTube Track (${item.videoId})`,
        channel: item.channel.trim() || 'YouTube',
        thumbnail: item.thumbnail || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
        addedById: currentUser.id,
        addedAt: now,
      };
      const listeners = cur.listeners.includes(currentUser.id)
        ? cur.listeners
        : [...cur.listeners, currentUser.id];

      await broadcastAndPersist({
        ...cur,
        positionSec: currentLivePos(cur),
        queue: [...cur.queue, track],
        listeners,
        lastActionText: 'added a song to queue',
      });
    },
    [broadcastAndPersist, currentLivePos, currentUser, playTrackNow]
  );

  const playPlaylistNow = useCallback(
    async (items: YouTubeLookupResult[], playlistName?: string) => {
      if (!currentUser) return;
      const valid = items.filter((item) => YOUTUBE_VIDEO_ID_REGEX.test(item.videoId));
      if (valid.length === 0) return;

      setOptedOut(false);
      const cur = sessionRef.current;
      const now = new Date().toISOString();
      const toTrack = (item: YouTubeLookupResult): MusicJamTrack => ({
        id: makeTrackId(),
        videoId: item.videoId,
        title: item.title.trim() || `YouTube Track (${item.videoId})`,
        channel: item.channel.trim() || 'YouTube',
        thumbnail: item.thumbnail || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
        addedById: currentUser.id,
        addedAt: now,
      });

      const [first, ...rest] = valid;
      const existingListeners = cur?.listeners || [];
      const listeners = existingListeners.includes(currentUser.id)
        ? existingListeners
        : [...existingListeners, currentUser.id];

      await broadcastAndPersist({
        active: true,
        hostId: cur?.hostId || currentUser.id,
        currentTrack: toTrack(first),
        queue: rest.slice(0, MAX_QUEUE_SIZE).map(toTrack),
        isPlaying: true,
        positionSec: 0,
        updatedAt: now,
        listeners,
        lastActionText: playlistName
          ? `started playlist "${playlistName.slice(0, 28)}"`
          : 'started a playlist',
      });
    },
    [broadcastAndPersist, currentUser]
  );

  const enqueuePlaylist = useCallback(
    async (items: YouTubeLookupResult[], playlistName?: string) => {
      if (!currentUser) return;
      const valid = items.filter((item) => YOUTUBE_VIDEO_ID_REGEX.test(item.videoId));
      if (valid.length === 0) return;

      setOptedOut(false);
      const cur = sessionRef.current;
      if (!cur || !cur.active || !cur.currentTrack) {
        await playPlaylistNow(valid, playlistName);
        return;
      }

      const slotsLeft = Math.max(0, MAX_QUEUE_SIZE - cur.queue.length);
      if (slotsLeft === 0) return;

      const now = new Date().toISOString();
      const addedTracks: MusicJamTrack[] = valid.slice(0, slotsLeft).map((item) => ({
        id: makeTrackId(),
        videoId: item.videoId,
        title: item.title.trim() || `YouTube Track (${item.videoId})`,
        channel: item.channel.trim() || 'YouTube',
        thumbnail: item.thumbnail || `https://i.ytimg.com/vi/${item.videoId}/hqdefault.jpg`,
        addedById: currentUser.id,
        addedAt: now,
      }));

      const listeners = cur.listeners.includes(currentUser.id)
        ? cur.listeners
        : [...cur.listeners, currentUser.id];

      await broadcastAndPersist({
        ...cur,
        positionSec: currentLivePos(cur),
        queue: [...cur.queue, ...addedTracks],
        listeners,
        lastActionText: playlistName
          ? `queued playlist "${playlistName.slice(0, 28)}"`
          : 'added a playlist to queue',
      });
    },
    [broadcastAndPersist, currentLivePos, currentUser, playPlaylistNow]
  );

  const setPlaybackState = useCallback(
    async (isPlaying: boolean, currentPosSec: number, actionText?: string) => {
      const cur = sessionRef.current;
      if (!cur || !cur.active || !cur.currentTrack) return;
      const pos = Number.isFinite(currentPosSec) ? Math.max(0, currentPosSec) : cur.positionSec;
      await broadcastAndPersist({
        ...cur,
        isPlaying,
        positionSec: pos,
        updatedAt: new Date().toISOString(),
        lastActionText: actionText || (isPlaying ? 'resumed playback' : 'paused playback'),
      });
    },
    [broadcastAndPersist]
  );

  const togglePlayPause = useCallback(
    async (currentPosSec: number) => {
      const cur = sessionRef.current;
      if (!cur || !cur.active || !cur.currentTrack) return;
      const nextPlaying = !cur.isPlaying;
      await setPlaybackState(
        nextPlaying,
        currentPosSec,
        nextPlaying ? 'resumed playback' : 'paused playback'
      );
    },
    [setPlaybackState]
  );

  const seekTo = useCallback(
    async (targetSec: number) => {
      const cur = sessionRef.current;
      if (!cur || !cur.active || !cur.currentTrack) return;
      const cleanSec = Number.isFinite(targetSec) ? Math.max(0, targetSec) : 0;
      await broadcastAndPersist({
        ...cur,
        positionSec: cleanSec,
        updatedAt: new Date().toISOString(),
        lastActionText: `jumped to ${formatShortTime(cleanSec)}`,
      });
    },
    [broadcastAndPersist]
  );

  const skipNext = useCallback(
    async (fromTrackEnd = false) => {
      const cur = sessionRef.current;
      if (!cur || !cur.active) return;
      const now = new Date().toISOString();
      const loopMode: JamLoopMode = cur.loopMode || 'off';

      if (fromTrackEnd && loopMode === 'track' && cur.currentTrack) {
        await broadcastAndPersist({
          ...cur,
          isPlaying: true,
          positionSec: 0,
          updatedAt: now,
          lastActionText: 'restarted repeated track',
        });
        return;
      }

      if (cur.queue.length > 0) {
        const [nextTrack, ...rest] = cur.queue;
        const nextQueue =
          loopMode === 'queue' && cur.currentTrack
            ? [...rest, { ...cur.currentTrack, id: makeTrackId() }].slice(0, MAX_QUEUE_SIZE)
            : rest;
        await broadcastAndPersist({
          ...cur,
          currentTrack: nextTrack,
          queue: nextQueue,
          isPlaying: true,
          positionSec: 0,
          updatedAt: now,
          lastActionText: 'skipped to next track',
        });
        return;
      }

      if (loopMode === 'queue' && cur.currentTrack) {
        await broadcastAndPersist({
          ...cur,
          isPlaying: true,
          positionSec: 0,
          updatedAt: now,
          lastActionText: 'looped back to start',
        });
        return;
      }

      await broadcastAndPersist({
        ...cur,
        isPlaying: false,
        positionSec: 0,
        updatedAt: now,
        lastActionText: 'ended the track',
      });
    },
    [broadcastAndPersist]
  );

  const playFromQueue = useCallback(
    async (trackId: string) => {
      setOptedOut(false);
      const cur = sessionRef.current;
      if (!cur || !cur.active) return;
      const target = cur.queue.find((t) => t.id === trackId);
      if (!target) return;
      const rest = cur.queue.filter((t) => t.id !== trackId);
      await broadcastAndPersist({
        ...cur,
        currentTrack: target,
        queue: rest,
        isPlaying: true,
        positionSec: 0,
        updatedAt: new Date().toISOString(),
        lastActionText: 'changed the track',
      });
    },
    [broadcastAndPersist]
  );

  const removeFromQueue = useCallback(
    async (trackId: string) => {
      const cur = sessionRef.current;
      if (!cur || !cur.active) return;
      await broadcastAndPersist({
        ...cur,
        positionSec: currentLivePos(cur),
        queue: cur.queue.filter((t) => t.id !== trackId),
        lastActionText: 'updated the queue',
      });
    },
    [broadcastAndPersist, currentLivePos]
  );

  const moveQueueTrack = useCallback(
    async (trackId: string, direction: 'up' | 'down') => {
      const cur = sessionRef.current;
      if (!cur || !cur.active || cur.queue.length < 2) return;
      const idx = cur.queue.findIndex((t) => t.id === trackId);
      if (idx === -1) return;
      const swapWith = direction === 'up' ? idx - 1 : idx + 1;
      if (swapWith < 0 || swapWith >= cur.queue.length) return;
      const nextQueue = [...cur.queue];
      const [moved] = nextQueue.splice(idx, 1);
      nextQueue.splice(swapWith, 0, moved);
      await broadcastAndPersist({
        ...cur,
        positionSec: currentLivePos(cur),
        queue: nextQueue,
        lastActionText: 'reordered the queue',
      });
    },
    [broadcastAndPersist, currentLivePos]
  );

  const shuffleQueue = useCallback(async () => {
    const cur = sessionRef.current;
    if (!cur || !cur.active || cur.queue.length < 2) return;
    const nextQueue = [...cur.queue];
    for (let i = nextQueue.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [nextQueue[i], nextQueue[j]] = [nextQueue[j], nextQueue[i]];
    }
    await broadcastAndPersist({
      ...cur,
      positionSec: currentLivePos(cur),
      queue: nextQueue,
      lastActionText: 'shuffled the queue',
    });
  }, [broadcastAndPersist, currentLivePos]);

  const cycleLoopMode = useCallback(async () => {
    const cur = sessionRef.current;
    if (!cur || !cur.active) return;
    const currentMode: JamLoopMode = cur.loopMode || 'off';
    const nextMode: JamLoopMode =
      currentMode === 'off' ? 'queue' : currentMode === 'queue' ? 'track' : 'off';
    const label =
      nextMode === 'queue'
        ? 'enabled loop playlist'
        : nextMode === 'track'
          ? 'enabled repeat track'
          : 'turned repeat off';
    await broadcastAndPersist({
      ...cur,
      positionSec: currentLivePos(cur),
      loopMode: nextMode,
      lastActionText: label,
    });
  }, [broadcastAndPersist, currentLivePos]);

  return {
    jamSession,
    hasActiveJam,
    isListening,
    clockOffsetMs,
    recentReactions,
    sendJamReaction,
    joinJam,
    leaveJam,
    endJam,
    playTrackNow,
    enqueueTrack,
    playPlaylistNow,
    enqueuePlaylist,
    togglePlayPause,
    setPlaybackState,
    seekTo,
    skipNext,
    playFromQueue,
    removeFromQueue,
    moveQueueTrack,
    shuffleQueue,
    cycleLoopMode,
  };
}
