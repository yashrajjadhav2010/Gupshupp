import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import {
  HostedWatchPartyRecord,
  NotificationItem,
  WatchPartyChatMessage,
  WatchPartyLookupPreview,
  WatchPartyParticipant,
  WatchPartyRoom,
  WatchPartySummary,
  WatchPartyVideo,
  WatchPartyVisibility,
} from '../types';
import { useApp } from './AppContext';
import { useCall } from './CallContext';
import {
  createWatchPartyRoomApi,
  extractWatchPartyCodeFromInput,
  fetchWatchPartyLobby,
  inviteFriendsToWatchPartyApi,
  joinWatchPartyApi,
  lookupWatchPartyApi,
  readRecentWatchRooms,
  recordRecentWatchRoom,
  StoredRecentWatchRoom,
  WATCH_PARTY_LIVE_REACTIONS,
} from '../lib/watchParty';
import {
  broadcastWatchPartyLobbyPing,
  dispatchServerlessWatchPartyNotifications,
  persistHostedWatchPartyRecord,
  writeLocalServerlessRecord,
} from '../lib/watchPartyServerless';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { getFollowingIdSet } from '../lib/privacy';
import { getUserAvatarFallback } from '../services/avatarService';
import { playReceiveChime } from '../services/soundService';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
} from '../lib/restrictedEmoji';

export interface WatchPartyReactionBurst {
  id: string;
  emoji: string;
  combo: number;
  userId: string;
  senderName: string;
  createdAtMs: number;
  lanePct: number;
  swayPx: number;
}

export interface WatchPartyCreatePreset {
  initialVideo?: Pick<WatchPartyVideo, 'videoId' | 'title' | 'channel' | 'thumbnail'>;
  suggestedName?: string;
}

interface WatchPartyContextValue {
  lobbyLoading: boolean;
  lobbyError: string | null;
  publicRooms: WatchPartySummary[];
  friendsWatching: WatchPartySummary[];
  recentRooms: StoredRecentWatchRoom[];
  serverRecentRooms: WatchPartySummary[];
  activeRoom: WatchPartyRoom | null;
  clockOffsetMs: number;
  roomNotice: string | null;
  clearRoomNotice: () => void;
  recentReactions: WatchPartyReactionBurst[];
  joinModalOpen: boolean;
  joinModalInitialCode: string | null;
  createModalOpen: boolean;
  createModalPreset: WatchPartyCreatePreset | null;
  openCreateModal: (preset?: WatchPartyCreatePreset) => void;
  closeCreateModal: () => void;
  openJoinModal: (codeOrUrl?: string | null) => void;
  closeJoinModal: () => void;
  refreshLobby: () => Promise<void>;
  createRoom: (input: {
    name: string;
    visibility: WatchPartyVisibility;
    password?: string;
    allowParticipantControl: boolean;
    initialVideo?: Pick<WatchPartyVideo, 'videoId' | 'title' | 'channel' | 'thumbnail'> | null;
    inviteUserIds: string[];
  }) => Promise<WatchPartyRoom>;
  lookupRoom: (codeOrUrl: string) => Promise<{
    preview?: WatchPartyLookupPreview;
    errorCode?: string;
    error?: string;
  }>;
  joinRoom: (
    codeOrUrl: string,
    password?: string
  ) => Promise<{ ok: true; room: WatchPartyRoom } | { ok: false; errorCode?: string; error: string }>;
  leaveRoom: () => void;
  closeRoom: () => Promise<boolean>;
  sendPlayback: (params: {
    isPlaying: boolean;
    positionSec: number;
    action?: 'play' | 'pause' | 'seek';
  }) => void;
  changeVideo: (
    video: Pick<WatchPartyVideo, 'videoId' | 'title' | 'channel' | 'thumbnail'>
  ) => Promise<{ ok: boolean; error?: string }>;
  updateRoomSettings: (patch: {
    allowParticipantControl?: boolean;
    visibility?: WatchPartyVisibility;
    name?: string;
  }) => Promise<boolean>;
  kickParticipant: (targetUserId: string) => Promise<boolean>;
  sendChatMessage: (
    text: string,
    replyToId?: string | null
  ) => Promise<{ ok: boolean; error?: string }>;
  toggleChatReaction: (messageId: string, emoji: string) => void;
  sendLiveReaction: (emoji: string, combo?: number) => void;
  inviteFriends: (userIds: string[]) => Promise<{ ok: boolean; error?: string }>;
  sendInviteToChats: (chatIds: string[]) => Promise<{ ok: boolean; sentCount: number; error?: string }>;
  requestSync: () => void;
}

const WatchPartyContext = createContext<WatchPartyContextValue | null>(null);

const REACTION_TTL_MS = 2700;
const MAX_REACTIONS = 28;
const ALLOWED_REACTION_SET = new Set<string>([...WATCH_PARTY_LIVE_REACTIONS, '💜']);

function shouldAcceptIncomingRoom(incoming: WatchPartyRoom, current: WatchPartyRoom | null): boolean {
  if (!current || current.code !== incoming.code) return true;
  if (incoming.status === 'closed' && current.status !== 'closed') return true;
  if (current.status === 'closed' && incoming.status !== 'closed') return false;
  const inRev = incoming.playback?.rev || 0;
  const curRev = current.playback?.rev || 0;
  if (inRev !== curRev) return inRev > curRev;
  if (incoming.participants.length !== current.participants.length) {
    return incoming.participants.length > current.participants.length;
  }
  if (incoming.messages.length !== current.messages.length) {
    return incoming.messages.length > current.messages.length;
  }
  return Date.parse(incoming.updatedAt || '') >= Date.parse(current.updatedAt || '');
}

export function WatchPartyProvider({ children }: { children: React.ReactNode }) {
  const {
    currentUser,
    follows,
    chats,
    blockedUsers,
    soundEnabled,
    activeTab,
    setActiveTab,
    pushLocalNotification,
    openOrCreateDirectChat,
    sendMessage,
  } = useApp();
  const { getSocket, socketConnected, resolveAuthToken } = useCall();

  const [lobbyLoading, setLobbyLoading] = useState(false);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<WatchPartySummary[]>([]);
  const [friendsWatching, setFriendsWatching] = useState<WatchPartySummary[]>([]);
  const [serverRecentRooms, setServerRecentRooms] = useState<WatchPartySummary[]>([]);
  const [recentRooms, setRecentRooms] = useState<StoredRecentWatchRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<WatchPartyRoom | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [roomNotice, setRoomNotice] = useState<string | null>(null);
  const [recentReactions, setRecentReactions] = useState<WatchPartyReactionBurst[]>([]);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createModalPreset, setCreateModalPreset] = useState<WatchPartyCreatePreset | null>(null);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinModalInitialCode, setJoinModalInitialCode] = useState<string | null>(null);

  const activeRoomRef = useRef<WatchPartyRoom | null>(null);
  activeRoomRef.current = activeRoom;
  const currentUserRef = useRef(currentUser);
  currentUserRef.current = currentUser;
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;
  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  const modalsOpenRef = useRef(false);
  modalsOpenRef.current = createModalOpen || joinModalOpen;
  const lastLobbyFetchAtRef = useRef(0);
  const lobbyRefreshTimerRef = useRef<number | null>(null);

  // Dual transport refs: 'express' (Express + Socket.IO) or 'serverless' (Supabase + localStorage)
  const roomTransportRef = useRef<'express' | 'serverless'>('express');
  const activeRecordRef = useRef<HostedWatchPartyRecord | null>(null);
  const supabaseRoomChannelRef = useRef<RealtimeChannel | null>(null);
  const pendingJoinAnnounceRef = useRef<WatchPartyParticipant | null>(null);

  const blockedUserIds = useMemo(() => {
    if (!currentUser) return [];
    return blockedUsers
      .filter((b) => b.blocker_id === currentUser.id || b.blocked_id === currentUser.id)
      .map((b) => (b.blocker_id === currentUser.id ? b.blocked_id : b.blocker_id));
  }, [blockedUsers, currentUser]);

  const friendIds = useMemo(() => {
    if (!currentUser) return [];
    const set = new Set<string>(getFollowingIdSet(follows, currentUser.id));
    for (const f of follows) {
      if (f.following_id === currentUser.id) set.add(f.follower_id);
    }
    for (const c of chats) {
      if (!c.is_group && !c.deleted_by?.includes(currentUser.id)) {
        for (const pid of c.participants) {
          if (pid !== currentUser.id) set.add(pid);
        }
      }
    }
    const blockedSet = new Set(blockedUserIds);
    return Array.from(set).filter((id) => !blockedSet.has(id));
  }, [blockedUserIds, chats, currentUser, follows]);

  const clearRoomNotice = useCallback(() => setRoomNotice(null), []);
  const openCreateModal = useCallback((preset?: WatchPartyCreatePreset) => {
    setCreateModalPreset(preset || null);
    setCreateModalOpen(true);
  }, []);
  const closeCreateModal = useCallback(() => {
    setCreateModalOpen(false);
    setCreateModalPreset(null);
  }, []);
  const openJoinModal = useCallback((codeOrUrl?: string | null) => {
    const clean = codeOrUrl ? extractWatchPartyCodeFromInput(codeOrUrl) : '';
    setJoinModalInitialCode(clean || null);
    setJoinModalOpen(true);
  }, []);
  const closeJoinModal = useCallback(() => {
    setJoinModalOpen(false);
    setJoinModalInitialCode(null);
  }, []);

  // Load cached recent rooms for the active user
  useEffect(() => {
    if (!currentUser) {
      setRecentRooms([]);
      setActiveRoom(null);
      return;
    }
    setRecentRooms(readRecentWatchRooms(currentUser.id));
  }, [currentUser?.id]);

  const syncServerlessRecord = useCallback((nextRoom: WatchPartyRoom) => {
    const me = currentUserRef.current;
    const prevRec = activeRecordRef.current;
    const nextRecord: HostedWatchPartyRecord = {
      room: nextRoom,
      passwordHash: prevRec?.room.code === nextRoom.code ? prevRec.passwordHash : null,
      invitedUserIds: prevRec?.room.code === nextRoom.code ? prevRec.invitedUserIds : [],
      kickedUserIds: prevRec?.room.code === nextRoom.code ? prevRec.kickedUserIds : [],
    };
    activeRecordRef.current = nextRecord;
    writeLocalServerlessRecord(nextRecord);
    if (me && nextRoom.hostId === me.id) {
      void persistHostedWatchPartyRecord({ hostUser: me, record: nextRecord });
    }
  }, []);

  const refreshLobby = useCallback(async () => {
    if (!currentUserRef.current) return;
    lastLobbyFetchAtRef.current = Date.now();
    setLobbyLoading(true);
    setLobbyError(null);
    try {
      const token = await resolveAuthToken().catch(() => null);
      const data = await fetchWatchPartyLobby({
        token,
        currentUser: currentUserRef.current,
        friendIds,
        blockedUserIds,
      });
      setPublicRooms(data.publicRooms || []);
      setFriendsWatching(data.friendsWatching || []);
      setServerRecentRooms(data.recentRooms || []);
      if (typeof data.serverNowMs === 'number' && Number.isFinite(data.serverNowMs)) {
        setClockOffsetMs(data.serverNowMs - Date.now());
      }
    } catch (err) {
      setLobbyError(err instanceof Error ? err.message : 'Unable to load Watch Parties.');
    } finally {
      setLobbyLoading(false);
    }
  }, [blockedUserIds, friendIds, resolveAuthToken]);

  const schedulePassiveLobbyRefresh = useCallback(() => {
    if (activeRoomRef.current) return;
    if (lobbyRefreshTimerRef.current !== null) return;
    const isActivelyBrowsing =
      activeTabRef.current === 'watch' || modalsOpenRef.current;
    const minIntervalMs = isActivelyBrowsing ? 3_000 : 15_000;
    const elapsed = Date.now() - lastLobbyFetchAtRef.current;
    const waitMs = Math.max(0, minIntervalMs - elapsed);
    const jitterMs = isActivelyBrowsing
      ? 350 + Math.floor(Math.random() * 500)
      : 1000 + Math.floor(Math.random() * 2500);
    lobbyRefreshTimerRef.current = window.setTimeout(() => {
      lobbyRefreshTimerRef.current = null;
      if (!activeRoomRef.current) {
        void refreshLobby();
      }
    }, waitMs + jitterMs);
  }, [refreshLobby]);

  useEffect(() => {
    return () => {
      if (lobbyRefreshTimerRef.current !== null) {
        window.clearTimeout(lobbyRefreshTimerRef.current);
      }
    };
  }, []);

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
          : `wpr_${now}_${Math.random().toString(36).slice(2, 7)}`;
      const comboRaw = Number(incoming.combo);
      const combo = Number.isFinite(comboRaw) ? Math.min(10, Math.max(1, Math.round(comboRaw))) : 1;

      setRecentReactions((prev) => {
        if (prev.some((r) => r.id === id)) return prev;
        const fresh = prev.filter((r) => now - r.createdAtMs < REACTION_TTL_MS);
        const burst: WatchPartyReactionBurst = {
          id,
          emoji,
          combo,
          userId: incoming.userId || '',
          senderName: (incoming.senderName || 'Friend').slice(0, 40),
          createdAtMs: now,
          lanePct: 10 + Math.floor(Math.random() * 80),
          swayPx: Math.round((Math.random() - 0.5) * 44),
        };
        return [...fresh.slice(-(MAX_REACTIONS - 1)), burst];
      });
    },
    []
  );

  // Prune expired floating reactions
  useEffect(() => {
    if (recentReactions.length === 0) return;
    const t = window.setInterval(() => {
      const now = Date.now();
      setRecentReactions((prev) => {
        const next = prev.filter((r) => now - r.createdAtMs < REACTION_TTL_MS);
        return next.length === prev.length ? prev : next;
      });
    }, 450);
    return () => window.clearInterval(t);
  }, [recentReactions.length]);

  // Auto-clear transient room notices
  useEffect(() => {
    if (!roomNotice) return;
    const t = window.setTimeout(() => setRoomNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [roomNotice]);

  // Socket.IO listeners for Express Watch Party state, chat, reactions, kicks, closures, and real-time notifications
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !socketConnected) return;

    const handleState = (payload: { room?: WatchPartyRoom; serverNowMs?: number }) => {
      if (!payload?.room) return;
      if (typeof payload.serverNowMs === 'number' && Number.isFinite(payload.serverNowMs)) {
        setClockOffsetMs(payload.serverNowMs - Date.now());
      }
      if (activeRoomRef.current?.code === payload.room.code) {
        setActiveRoom(payload.room);
        if (currentUserRef.current) {
          recordRecentWatchRoom(currentUserRef.current.id, payload.room);
          setRecentRooms(readRecentWatchRooms(currentUserRef.current.id));
        }
      }
    };

    const handleChatMessage = (payload: { code?: string; message?: WatchPartyChatMessage }) => {
      if (!payload?.code || !payload?.message) return;
      if (activeRoomRef.current?.code !== payload.code) return;
      const incomingMsg = payload.message;
      setActiveRoom((prev) => {
        if (!prev || prev.code !== payload.code) return prev;
        if (prev.messages.some((m) => m.id === incomingMsg.id)) return prev;
        return {
          ...prev,
          messages: [...prev.messages, incomingMsg].slice(-160),
        };
      });
      if (
        !incomingMsg.isSystem &&
        incomingMsg.senderId !== currentUserRef.current?.id &&
        soundEnabledRef.current
      ) {
        playReceiveChime();
      }
    };

    const handleChatUpdated = (payload: { code?: string; message?: WatchPartyChatMessage }) => {
      if (!payload?.code || !payload?.message) return;
      const updated = payload.message;
      setActiveRoom((prev) => {
        if (!prev || prev.code !== payload.code) return prev;
        return {
          ...prev,
          messages: prev.messages.map((m) => (m.id === updated.id ? updated : m)),
        };
      });
    };

    const handleReaction = (payload: {
      code?: string;
      id?: string;
      emoji?: string;
      combo?: number;
      userId?: string;
      senderName?: string;
    }) => {
      if (!payload?.code || activeRoomRef.current?.code !== payload.code) return;
      if (payload.userId && payload.userId === currentUserRef.current?.id) return;
      pushReactionBurst(payload);
    };

    const handleKicked = (payload: { code?: string; reason?: string }) => {
      if (!payload?.code || activeRoomRef.current?.code !== payload.code) return;
      setActiveRoom(null);
      setRoomNotice(payload.reason || 'You were removed from the Watch Party by the host.');
      void refreshLobby();
    };

    const handleClosed = (payload: { code?: string; reason?: string }) => {
      if (!payload?.code || activeRoomRef.current?.code !== payload.code) return;
      setActiveRoom(null);
      setRoomNotice(payload.reason || 'This Watch Party has ended.');
      void refreshLobby();
    };

    const handleError = (payload: { code?: string; error?: string }) => {
      if (!payload?.error) return;
      if (!payload.code || activeRoomRef.current?.code === payload.code) {
        setRoomNotice(payload.error);
      }
    };

    const handleLobbyUpdated = () => {
      schedulePassiveLobbyRefresh();
    };

    const handleNotification = (payload: { notification?: NotificationItem }) => {
      if (!payload?.notification) return;
      pushLocalNotification(payload.notification);
      if (soundEnabledRef.current) {
        playReceiveChime();
      }
      schedulePassiveLobbyRefresh();
    };

    socket.on('wp:state', handleState);
    socket.on('wp:chat_message', handleChatMessage);
    socket.on('wp:chat_updated', handleChatUpdated);
    socket.on('wp:reaction', handleReaction);
    socket.on('wp:kicked', handleKicked);
    socket.on('wp:closed', handleClosed);
    socket.on('wp:error', handleError);
    socket.on('wp:lobby_updated', handleLobbyUpdated);
    socket.on('wp:notification', handleNotification);

    // Automatically re-join Socket.IO room after transient reconnect when running Express mode
    if (activeRoomRef.current && roomTransportRef.current === 'express') {
      socket.emit('wp:join_room', { code: activeRoomRef.current.code }, (resp?: Record<string, unknown>) => {
        if (resp?.ok && resp.room) {
          setActiveRoom(resp.room as WatchPartyRoom);
          if (typeof resp.serverNowMs === 'number') {
            setClockOffsetMs(resp.serverNowMs - Date.now());
          }
        } else if (resp?.errorCode === 'CLOSED' || resp?.errorCode === 'EXPIRED' || resp?.errorCode === 'KICKED') {
          setActiveRoom(null);
          setRoomNotice(typeof resp.error === 'string' ? resp.error : 'Watch Party ended.');
        }
      });
    }

    return () => {
      socket.off('wp:state', handleState);
      socket.off('wp:chat_message', handleChatMessage);
      socket.off('wp:chat_updated', handleChatUpdated);
      socket.off('wp:reaction', handleReaction);
      socket.off('wp:kicked', handleKicked);
      socket.off('wp:closed', handleClosed);
      socket.off('wp:error', handleError);
      socket.off('wp:lobby_updated', handleLobbyUpdated);
      socket.off('wp:notification', handleNotification);
    };
  }, [
    getSocket,
    pushLocalNotification,
    pushReactionBurst,
    refreshLobby,
    schedulePassiveLobbyRefresh,
    socketConnected,
  ]);

  // Supabase Realtime lobby subscription (cross-device live lobby updates without Socket.IO)
  useEffect(() => {
    if (!currentUser || activeRoom || !isSupabaseConfigured) return;

    const ch = supabase
      .channel('gupshup-wp-lobby', {
        config: { broadcast: { self: false } },
      })
      .on('broadcast', { event: 'wp:lobby_updated' }, () => {
        schedulePassiveLobbyRefresh();
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(ch);
    };
  }, [activeRoom, currentUser, schedulePassiveLobbyRefresh]);

  // Supabase Realtime room subscription (Presence + Broadcast for serverless / Vercel / mobile / desktop)
  useEffect(() => {
    const roomCode = activeRoom?.code;
    const me = currentUser;
    if (!roomCode || !me || !isSupabaseConfigured) return;
    if (roomTransportRef.current === 'express' && socketConnected) return;

    const ch = supabase.channel(`gupshup-wp-room:${roomCode}`, {
      config: {
        broadcast: { self: false },
        presence: { key: me.id },
      },
    });

    ch.on('presence', { event: 'sync' }, () => {
      const state = ch.presenceState() as Record<
        string,
        Array<{
          id?: string;
          handle?: string;
          display_name?: string;
          avatar_url?: string;
          is_verified?: boolean;
          isHost?: boolean;
        }>
      >;
      const onlineMap = new Map<string, WatchPartyParticipant>();
      for (const entries of Object.values(state)) {
        for (const p of entries) {
          if (!p?.id) continue;
          onlineMap.set(p.id, {
            id: p.id,
            handle: p.handle || p.id.slice(0, 20),
            display_name: p.display_name || 'Friend',
            avatar_url: p.avatar_url || getUserAvatarFallback(p.handle || 'user'),
            is_verified: Boolean(p.is_verified),
            isHost: Boolean(p.isHost),
            online: true,
          });
        }
      }

      setActiveRoom((prev) => {
        if (!prev || prev.code !== roomCode) return prev;
        let changed = false;
        const existingIds = new Set<string>();
        const merged = prev.participants.map((p) => {
          existingIds.add(p.id);
          const nextOnline = onlineMap.has(p.id) || p.id === me.id;
          if (p.online !== nextOnline) changed = true;
          return p.online === nextOnline ? p : { ...p, online: nextOnline };
        });
        for (const [uid, pres] of onlineMap.entries()) {
          if (!existingIds.has(uid)) {
            changed = true;
            merged.push({
              ...pres,
              isHost: uid === prev.hostId,
              joinedAt: new Date().toISOString(),
              lastSeenAt: new Date().toISOString(),
            });
          }
        }
        return changed ? { ...prev, participants: merged } : prev;
      });
    });

    ch.on('broadcast', { event: 'wp:state' }, ({ payload }) => {
      const data = payload as { room?: WatchPartyRoom; sentAtMs?: number };
      if (!data?.room || data.room.code !== roomCode) return;
      const incoming = data.room;
      setActiveRoom((prev) => {
        if (!shouldAcceptIncomingRoom(incoming, prev)) return prev;
        if (me) {
          recordRecentWatchRoom(me.id, incoming);
          setRecentRooms(readRecentWatchRooms(me.id));
        }
        if (me.id === incoming.hostId) {
          syncServerlessRecord(incoming);
        }
        return incoming;
      });
    });

    ch.on('broadcast', { event: 'wp:chat_message' }, ({ payload }) => {
      const data = payload as { code?: string; message?: WatchPartyChatMessage };
      if (!data?.code || data.code !== roomCode || !data.message) return;
      const incomingMsg = data.message;
      setActiveRoom((prev) => {
        if (!prev || prev.code !== roomCode) return prev;
        if (prev.messages.some((m) => m.id === incomingMsg.id)) return prev;
        const updated: WatchPartyRoom = {
          ...prev,
          updatedAt: new Date().toISOString(),
          messages: [...prev.messages, incomingMsg].slice(-160),
        };
        if (me.id === updated.hostId) {
          syncServerlessRecord(updated);
        }
        return updated;
      });
      if (!incomingMsg.isSystem && incomingMsg.senderId !== me.id && soundEnabledRef.current) {
        playReceiveChime();
      }
    });

    ch.on('broadcast', { event: 'wp:chat_updated' }, ({ payload }) => {
      const data = payload as { code?: string; message?: WatchPartyChatMessage };
      if (!data?.code || data.code !== roomCode || !data.message) return;
      const updatedMsg = data.message;
      setActiveRoom((prev) => {
        if (!prev || prev.code !== roomCode) return prev;
        const updated: WatchPartyRoom = {
          ...prev,
          messages: prev.messages.map((m) => (m.id === updatedMsg.id ? updatedMsg : m)),
        };
        if (me.id === updated.hostId) {
          syncServerlessRecord(updated);
        }
        return updated;
      });
    });

    ch.on('broadcast', { event: 'wp:react' }, ({ payload }) => {
      const data = payload as {
        code?: string;
        id?: string;
        emoji?: string;
        combo?: number;
        userId?: string;
        senderName?: string;
      };
      if (!data?.code || data.code !== roomCode) return;
      if (data.userId && data.userId === me.id) return;
      pushReactionBurst(data);
    });

    ch.on('broadcast', { event: 'wp:member_joined' }, ({ payload }) => {
      const data = payload as {
        code?: string;
        participant?: WatchPartyParticipant;
        sysMessage?: WatchPartyChatMessage;
      };
      if (!data?.code || data.code !== roomCode || !data.participant) return;
      const joined = data.participant;
      setActiveRoom((prev) => {
        if (!prev || prev.code !== roomCode) return prev;
        const hasMember = prev.participants.some((p) => p.id === joined.id);
        const nextParticipants = hasMember
          ? prev.participants.map((p) => (p.id === joined.id ? { ...p, ...joined, online: true } : p))
          : [...prev.participants, { ...joined, isHost: joined.id === prev.hostId, online: true }];
        const nextMessages =
          data.sysMessage && !prev.messages.some((m) => m.id === data.sysMessage!.id)
            ? [...prev.messages, data.sysMessage].slice(-160)
            : prev.messages;
        const updated: WatchPartyRoom = {
          ...prev,
          updatedAt: new Date().toISOString(),
          participants: nextParticipants,
          messages: nextMessages,
        };
        if (me.id === updated.hostId) {
          syncServerlessRecord(updated);
          void ch.send({
            type: 'broadcast',
            event: 'wp:state',
            payload: { room: updated, sentAtMs: Date.now() },
          });
        }
        return updated;
      });
    });

    ch.on('broadcast', { event: 'wp:member_left' }, ({ payload }) => {
      const data = payload as { code?: string; userId?: string };
      if (!data?.code || data.code !== roomCode || !data.userId) return;
      setActiveRoom((prev) => {
        if (!prev || prev.code !== roomCode) return prev;
        const updated: WatchPartyRoom = {
          ...prev,
          participants: prev.participants.map((p) =>
            p.id === data.userId ? { ...p, online: false } : p
          ),
        };
        if (me.id === updated.hostId) {
          syncServerlessRecord(updated);
        }
        return updated;
      });
    });

    ch.on('broadcast', { event: 'wp:sync_request' }, ({ payload }) => {
      const data = payload as { code?: string; requesterId?: string };
      if (!data?.code || data.code !== roomCode) return;
      const cur = activeRoomRef.current;
      if (!cur || cur.code !== roomCode) return;
      if (cur.hostId === me.id || cur.participants.some((p) => p.id === me.id)) {
        void ch.send({
          type: 'broadcast',
          event: 'wp:state',
          payload: { room: cur, sentAtMs: Date.now() },
        });
      }
    });

    ch.on('broadcast', { event: 'wp:kick' }, ({ payload }) => {
      const data = payload as { code?: string; targetUserId?: string; reason?: string };
      if (!data?.code || data.code !== roomCode) return;
      if (data.targetUserId === me.id) {
        setActiveRoom(null);
        setRoomNotice(data.reason || 'You were removed from the Watch Party by the host.');
        void refreshLobby();
      }
    });

    ch.on('broadcast', { event: 'wp:closed' }, ({ payload }) => {
      const data = payload as { code?: string; reason?: string };
      if (!data?.code || data.code !== roomCode) return;
      setActiveRoom(null);
      setRoomNotice(data.reason || 'This Watch Party has ended.');
      void refreshLobby();
    });

    ch.subscribe((status) => {
      if (status !== 'SUBSCRIBED') return;
      const cur = activeRoomRef.current;
      void ch.track({
        id: me.id,
        handle: me.handle,
        display_name: me.display_name,
        avatar_url: me.avatar_url || getUserAvatarFallback(me.handle),
        is_verified: Boolean(me.is_verified),
        isHost: cur?.hostId === me.id,
      });

      if (pendingJoinAnnounceRef.current && cur && cur.code === roomCode) {
        const joinedParticipant = pendingJoinAnnounceRef.current;
        pendingJoinAnnounceRef.current = null;
        const latestSys = cur.messages[cur.messages.length - 1];
        void ch.send({
          type: 'broadcast',
          event: 'wp:member_joined',
          payload: {
            code: roomCode,
            participant: joinedParticipant,
            sysMessage: latestSys?.isSystem ? latestSys : undefined,
          },
        });
      }

      if (cur && cur.hostId !== me.id) {
        void ch.send({
          type: 'broadcast',
          event: 'wp:sync_request',
          payload: { code: roomCode, requesterId: me.id },
        });
      }
    });

    supabaseRoomChannelRef.current = ch;

    return () => {
      if (supabaseRoomChannelRef.current === ch) {
        supabaseRoomChannelRef.current = null;
      }
      void ch.untrack();
      void supabase.removeChannel(ch);
    };
  }, [activeRoom?.code, currentUser?.id, pushReactionBurst, refreshLobby, socketConnected, syncServerlessRecord]);

  // Periodically refresh lobby while on Watch Party hub
  useEffect(() => {
    if (!currentUser || activeRoom) return;
    void refreshLobby();
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void refreshLobby();
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [activeRoom, currentUser, refreshLobby]);

  const subscribeSocketRoom = useCallback(
    (code: string) => {
      const socket = getSocket();
      if (!socket || !socketConnected) return;
      socket.emit('wp:join_room', { code }, (resp?: Record<string, unknown>) => {
        if (resp?.ok && resp.room) {
          setActiveRoom(resp.room as WatchPartyRoom);
          if (typeof resp.serverNowMs === 'number') {
            setClockOffsetMs(resp.serverNowMs - Date.now());
          }
        }
      });
    },
    [getSocket, socketConnected]
  );

  const deliverWatchPartyInvitesToChats = useCallback(
    async (room: WatchPartyRoom, targetUserIds: string[]) => {
      const me = currentUserRef.current;
      if (!me || targetUserIds.length === 0) return;

      const blockedSet = new Set(
        blockedUsers
          .filter((b) => b.blocker_id === me.id || b.blocked_id === me.id)
          .map((b) => (b.blocker_id === me.id ? b.blocked_id : b.blocker_id))
      );

      const hostParticipant = room.participants.find((p) => p.id === room.hostId);
      const hostName = hostParticipant?.display_name || me.display_name || 'Friend';
      const chatPreview = `🎬 Screening Invite: ${room.name}`;
      const inviteMeta = {
        code: room.code,
        roomName: room.name,
        visibility: room.visibility,
        hasPassword: room.hasPassword,
        hostId: room.hostId,
        hostName,
        ...(room.currentVideo
          ? {
              videoId: room.currentVideo.videoId,
              videoTitle: room.currentVideo.title,
              videoThumbnail: room.currentVideo.thumbnail,
            }
          : {}),
      };

      const uniqueTargets = Array.from(new Set(targetUserIds)).filter(
        (id) => id && id !== me.id && !blockedSet.has(id)
      );

      for (const targetUserId of uniqueTargets.slice(0, 30)) {
        try {
          const res = await openOrCreateDirectChat(targetUserId, chatPreview, {
            stayOnCurrentScreen: true,
          });
          if (!res.chatId) continue;
          await sendMessage({
            chatId: res.chatId,
            text: `🎬 Join my Tashaan Watch Party: "${room.name}" (#${room.code})`,
            type: 'text',
            mediaMeta: {
              cardKind: 'watch_party_invite',
              watchPartyInvite: inviteMeta,
              chatPreview,
            },
            silent: true,
            preserveDeletedBy: Boolean(res.requested),
          });
        } catch {
          // Non-fatal: notification/push still fires if one DM fails
        }
      }
    },
    [blockedUsers, openOrCreateDirectChat, sendMessage]
  );

  const createRoom = useCallback<WatchPartyContextValue['createRoom']>(
    async (input) => {
      if (!currentUser) throw new Error('You must be signed in to host a Watch Party.');
      if (containsRestrictedEmoji(input.name)) {
        notifyRestrictedEmoji();
        throw new Error(RESTRICTED_EMOJI_ERROR);
      }
      const token = await resolveAuthToken().catch(() => null);

      const { room, record, serverNowMs, transport } = await createWatchPartyRoomApi({
        token,
        currentUser,
        name: input.name,
        visibility: input.visibility,
        password: input.password,
        allowParticipantControl: input.allowParticipantControl,
        initialVideo: input.initialVideo,
        inviteUserIds: input.inviteUserIds,
        publicAlertFriendIds: input.visibility === 'public' ? friendIds : [],
      });

      roomTransportRef.current = transport;
      activeRecordRef.current = record || null;
      setClockOffsetMs(serverNowMs - Date.now());
      setActiveRoom(room);
      setRecentReactions([]);
      setRoomNotice(null);
      recordRecentWatchRoom(currentUser.id, room);
      setRecentRooms(readRecentWatchRooms(currentUser.id));
      if (transport === 'express') {
        subscribeSocketRoom(room.code);
      }
      setActiveTab('watch');
      if (input.inviteUserIds.length > 0) {
        void deliverWatchPartyInvitesToChats(room, input.inviteUserIds);
      }
      return room;
    },
    [
      currentUser,
      deliverWatchPartyInvitesToChats,
      friendIds,
      resolveAuthToken,
      setActiveTab,
      subscribeSocketRoom,
    ]
  );

  const lookupRoom = useCallback<WatchPartyContextValue['lookupRoom']>(
    async (codeOrUrl) => {
      const token = await resolveAuthToken().catch(() => null);
      return lookupWatchPartyApi({
        code: codeOrUrl,
        token,
        viewerId: currentUserRef.current?.id || null,
      });
    },
    [resolveAuthToken]
  );

  const joinRoom = useCallback<WatchPartyContextValue['joinRoom']>(
    async (codeOrUrl, password) => {
      if (!currentUser) {
        return { ok: false, error: 'Please sign in to join a Watch Party.' };
      }
      const token = await resolveAuthToken().catch(() => null);
      const result = await joinWatchPartyApi({
        code: codeOrUrl,
        password,
        token,
        currentUser,
        blockedUserIds,
      });
      if (!result.ok) {
        return result;
      }

      roomTransportRef.current = result.transport;
      activeRecordRef.current = result.record || null;
      if (result.transport === 'serverless') {
        const myEntry = result.room.participants.find((p) => p.id === currentUser.id);
        if (myEntry && result.room.hostId !== currentUser.id) {
          pendingJoinAnnounceRef.current = myEntry;
        }
      }

      setClockOffsetMs(result.serverNowMs - Date.now());
      setActiveRoom(result.room);
      setRecentReactions([]);
      setRoomNotice(null);
      recordRecentWatchRoom(currentUser.id, result.room);
      setRecentRooms(readRecentWatchRooms(currentUser.id));
      if (result.transport === 'express') {
        subscribeSocketRoom(result.room.code);
      }
      setActiveTab('watch');
      return { ok: true, room: result.room };
    },
    [blockedUserIds, currentUser, resolveAuthToken, setActiveTab, subscribeSocketRoom]
  );

  const leaveRoom = useCallback(() => {
    const room = activeRoomRef.current;
    const me = currentUserRef.current;
    if (!room) return;
    const socket = getSocket();
    if (roomTransportRef.current === 'express' && socket && socketConnected) {
      socket.emit('wp:leave_room', { code: room.code });
    } else if (supabaseRoomChannelRef.current && me) {
      void supabaseRoomChannelRef.current.send({
        type: 'broadcast',
        event: 'wp:member_left',
        payload: { code: room.code, userId: me.id },
      });
    }
    setActiveRoom(null);
    setRecentReactions([]);
    void refreshLobby();
  }, [getSocket, refreshLobby, socketConnected]);

  const closeRoom = useCallback(async (): Promise<boolean> => {
    const room = activeRoomRef.current;
    const me = currentUserRef.current;
    if (!room || !me) return false;
    const socket = getSocket();
    if (roomTransportRef.current === 'express' && socket && socketConnected) {
      return new Promise((resolve) => {
        socket.emit('wp:close', { code: room.code }, (resp?: { ok?: boolean }) => {
          if (resp?.ok) {
            setActiveRoom(null);
            setRecentReactions([]);
            void refreshLobby();
          }
          resolve(Boolean(resp?.ok));
        });
      });
    }

    if (room.hostId !== me.id) return false;
    const nowIso = new Date().toISOString();
    const closedRoom: WatchPartyRoom = {
      ...room,
      status: 'closed',
      closedAt: nowIso,
      updatedAt: nowIso,
      playback: {
        ...room.playback,
        isPlaying: false,
        rev: (room.playback?.rev || 0) + 1,
        updatedAt: nowIso,
        updatedAtMs: Date.now(),
        updatedById: me.id,
      },
    };
    syncServerlessRecord(closedRoom);
    if (supabaseRoomChannelRef.current) {
      await supabaseRoomChannelRef.current.send({
        type: 'broadcast',
        event: 'wp:closed',
        payload: { code: room.code, reason: `${me.display_name} ended the Watch Party.` },
      });
    }
    void broadcastWatchPartyLobbyPing();
    setActiveRoom(null);
    setRecentReactions([]);
    void refreshLobby();
    return true;
  }, [getSocket, refreshLobby, socketConnected, syncServerlessRecord]);

  const sendPlayback = useCallback<WatchPartyContextValue['sendPlayback']>(
    ({ isPlaying, positionSec, action }) => {
      const room = activeRoomRef.current;
      const me = currentUserRef.current;
      if (!room || !me) return;
      const socket = getSocket();
      if (roomTransportRef.current === 'express' && socket && socketConnected) {
        socket.emit('wp:playback', {
          code: room.code,
          isPlaying,
          positionSec,
          action,
        });
        return;
      }

      if (room.hostId !== me.id && !room.allowParticipantControl) return;
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const cleanPos = Number.isFinite(positionSec) ? Math.max(0, Math.min(86400, positionSec)) : 0;
      const updatedRoom: WatchPartyRoom = {
        ...room,
        updatedAt: nowIso,
        playback: {
          isPlaying: Boolean(isPlaying),
          positionSec: cleanPos,
          updatedAt: nowIso,
          updatedAtMs: nowMs,
          updatedById: me.id,
          rev: (room.playback?.rev || 0) + 1,
        },
      };
      setActiveRoom(updatedRoom);
      syncServerlessRecord(updatedRoom);
      if (supabaseRoomChannelRef.current) {
        void supabaseRoomChannelRef.current.send({
          type: 'broadcast',
          event: 'wp:state',
          payload: { room: updatedRoom, sentAtMs: nowMs },
        });
      }
    },
    [getSocket, socketConnected, syncServerlessRecord]
  );

  const changeVideo = useCallback<WatchPartyContextValue['changeVideo']>(
    async (video) => {
      const room = activeRoomRef.current;
      const me = currentUserRef.current;
      if (!room || !me) {
        return { ok: false, error: 'No active Watch Party room.' };
      }
      const socket = getSocket();
      if (roomTransportRef.current === 'express' && socket && socketConnected) {
        return new Promise((resolve) => {
          socket.emit('wp:change_video', { code: room.code, video }, (resp?: { ok?: boolean; error?: string }) => {
            resolve({ ok: Boolean(resp?.ok), error: resp?.error });
          });
        });
      }

      if (room.hostId !== me.id && !room.allowParticipantControl) {
        return { ok: false, error: 'Only the host can change the video right now.' };
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const avatarUrl = me.avatar_url || getUserAvatarFallback(me.handle);
      const sysMessage: WatchPartyChatMessage = {
        id: `wpm_sys_${nowMs}_${Math.random().toString(36).slice(2, 6)}`,
        senderId: me.id,
        senderHandle: me.handle,
        senderName: me.display_name,
        senderAvatar: avatarUrl,
        senderVerified: me.is_verified,
        text: `${me.display_name} queued "${video.title}".`,
        mentions: [],
        replyTo: null,
        reactions: {},
        isSystem: true,
        createdAt: nowIso,
      };
      const updatedRoom: WatchPartyRoom = {
        ...room,
        updatedAt: nowIso,
        currentVideo: {
          videoId: video.videoId,
          title: video.title,
          channel: video.channel,
          thumbnail: video.thumbnail,
          setById: me.id,
          setByName: me.display_name,
          setAt: nowIso,
        },
        playback: {
          isPlaying: true,
          positionSec: 0,
          updatedAt: nowIso,
          updatedAtMs: nowMs,
          updatedById: me.id,
          rev: (room.playback?.rev || 0) + 1,
        },
        messages: [...room.messages, sysMessage].slice(-160),
      };
      setActiveRoom(updatedRoom);
      syncServerlessRecord(updatedRoom);
      if (supabaseRoomChannelRef.current) {
        await supabaseRoomChannelRef.current.send({
          type: 'broadcast',
          event: 'wp:state',
          payload: { room: updatedRoom, sentAtMs: nowMs },
        });
      }
      return { ok: true };
    },
    [getSocket, socketConnected, syncServerlessRecord]
  );

  const updateRoomSettings = useCallback<WatchPartyContextValue['updateRoomSettings']>(
    async (patch) => {
      const room = activeRoomRef.current;
      const me = currentUserRef.current;
      if (!room || !me) return false;
      if (containsRestrictedEmoji(patch.name)) {
        notifyRestrictedEmoji();
        return false;
      }
      const socket = getSocket();
      if (roomTransportRef.current === 'express' && socket && socketConnected) {
        return new Promise((resolve) => {
          socket.emit('wp:settings', { code: room.code, ...patch }, (resp?: { ok?: boolean }) => {
            resolve(Boolean(resp?.ok));
          });
        });
      }

      if (room.hostId !== me.id) return false;
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const cleanName = typeof patch.name === 'string' && patch.name.trim().length >= 2
        ? patch.name.trim().slice(0, 80)
        : room.name;
      const updatedRoom: WatchPartyRoom = {
        ...room,
        name: cleanName,
        visibility:
          patch.visibility === 'private' || patch.visibility === 'public'
            ? patch.visibility
            : room.visibility,
        allowParticipantControl:
          typeof patch.allowParticipantControl === 'boolean'
            ? patch.allowParticipantControl
            : room.allowParticipantControl,
        updatedAt: nowIso,
        playback: {
          ...room.playback,
          rev: (room.playback?.rev || 0) + 1,
          updatedAt: nowIso,
          updatedAtMs: nowMs,
          updatedById: me.id,
        },
      };
      setActiveRoom(updatedRoom);
      syncServerlessRecord(updatedRoom);
      if (supabaseRoomChannelRef.current) {
        await supabaseRoomChannelRef.current.send({
          type: 'broadcast',
          event: 'wp:state',
          payload: { room: updatedRoom, sentAtMs: nowMs },
        });
      }
      void broadcastWatchPartyLobbyPing();
      return true;
    },
    [getSocket, socketConnected, syncServerlessRecord]
  );

  const kickParticipant = useCallback<WatchPartyContextValue['kickParticipant']>(
    async (targetUserId) => {
      const room = activeRoomRef.current;
      const me = currentUserRef.current;
      if (!room || !me) return false;
      const socket = getSocket();
      if (roomTransportRef.current === 'express' && socket && socketConnected) {
        return new Promise((resolve) => {
          socket.emit(
            'wp:kick',
            { code: room.code, targetUserId },
            (resp?: { ok?: boolean }) => resolve(Boolean(resp?.ok))
          );
        });
      }

      if (room.hostId !== me.id || targetUserId === me.id) return false;
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const prevRec = activeRecordRef.current;
      const nextKicked = Array.from(new Set([...(prevRec?.kickedUserIds || []), targetUserId]));
      const updatedRoom: WatchPartyRoom = {
        ...room,
        updatedAt: nowIso,
        participants: room.participants.filter((p) => p.id !== targetUserId),
        playback: {
          ...room.playback,
          rev: (room.playback?.rev || 0) + 1,
          updatedAt: nowIso,
          updatedAtMs: nowMs,
          updatedById: me.id,
        },
      };
      if (activeRecordRef.current) {
        activeRecordRef.current = {
          ...activeRecordRef.current,
          kickedUserIds: nextKicked,
          room: updatedRoom,
        };
      }
      setActiveRoom(updatedRoom);
      syncServerlessRecord(updatedRoom);
      if (supabaseRoomChannelRef.current) {
        await supabaseRoomChannelRef.current.send({
          type: 'broadcast',
          event: 'wp:kick',
          payload: {
            code: room.code,
            targetUserId,
            reason: 'You were removed from this Watch Party by the host.',
          },
        });
        await supabaseRoomChannelRef.current.send({
          type: 'broadcast',
          event: 'wp:state',
          payload: { room: updatedRoom, sentAtMs: nowMs },
        });
      }
      return true;
    },
    [getSocket, socketConnected, syncServerlessRecord]
  );

  const sendChatMessage = useCallback<WatchPartyContextValue['sendChatMessage']>(
    async (text, replyToId) => {
      const room = activeRoomRef.current;
      const me = currentUserRef.current;
      if (!room || !me) {
        return { ok: false, error: 'No active Watch Party room.' };
      }
      if (containsRestrictedEmoji(text)) {
        notifyRestrictedEmoji();
        return { ok: false, error: RESTRICTED_EMOJI_ERROR };
      }
      const socket = getSocket();
      if (roomTransportRef.current === 'express' && socket && socketConnected) {
        return new Promise((resolve) => {
          socket.emit(
            'wp:chat',
            { code: room.code, text, replyToId: replyToId || null },
            (resp?: { ok?: boolean; error?: string }) => {
              resolve({ ok: Boolean(resp?.ok), error: resp?.error });
            }
          );
        });
      }

      const cleanText = text.trim().slice(0, 600);
      if (!cleanText) return { ok: false, error: 'Enter a message.' };
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const replyTarget = replyToId ? room.messages.find((m) => m.id === replyToId) : null;
      const mentions = Array.from(
        new Set(
          (cleanText.match(/@[a-z0-9_.-]{2,40}/gi) || []).map((m) => m.slice(1).toLowerCase())
        )
      );

      const newMsg: WatchPartyChatMessage = {
        id: `wpm_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
        senderId: me.id,
        senderHandle: me.handle,
        senderName: me.display_name,
        senderAvatar: me.avatar_url || getUserAvatarFallback(me.handle),
        senderVerified: me.is_verified,
        text: cleanText,
        mentions,
        replyTo: replyTarget
          ? {
              id: replyTarget.id,
              senderId: replyTarget.senderId,
              senderName: replyTarget.senderName,
              text: replyTarget.text.slice(0, 140),
            }
          : null,
        reactions: {},
        createdAt: nowIso,
      };

      const updatedRoom: WatchPartyRoom = {
        ...room,
        updatedAt: nowIso,
        messages: [...room.messages, newMsg].slice(-160),
      };
      setActiveRoom(updatedRoom);
      syncServerlessRecord(updatedRoom);
      if (supabaseRoomChannelRef.current) {
        await supabaseRoomChannelRef.current.send({
          type: 'broadcast',
          event: 'wp:chat_message',
          payload: { code: room.code, message: newMsg },
        });
      }
      return { ok: true };
    },
    [getSocket, socketConnected, syncServerlessRecord]
  );

  const toggleChatReaction = useCallback(
    (messageId: string, emoji: string) => {
      const room = activeRoomRef.current;
      const me = currentUserRef.current;
      if (!room || !me) return;
      if (containsRestrictedEmoji(emoji)) {
        notifyRestrictedEmoji();
        return;
      }
      const socket = getSocket();
      if (roomTransportRef.current === 'express' && socket && socketConnected) {
        socket.emit('wp:chat_react', { code: room.code, messageId, emoji });
        return;
      }

      let updatedMsg: WatchPartyChatMessage | null = null;
      const updatedRoom: WatchPartyRoom = {
        ...room,
        messages: room.messages.map((m) => {
          if (m.id !== messageId) return m;
          const prevUsers = m.reactions?.[emoji] || [];
          const nextUsers = prevUsers.includes(me.id)
            ? prevUsers.filter((id) => id !== me.id)
            : [...prevUsers, me.id];
          const nextReactions = { ...(m.reactions || {}) };
          if (nextUsers.length > 0) {
            nextReactions[emoji] = nextUsers;
          } else {
            delete nextReactions[emoji];
          }
          updatedMsg = { ...m, reactions: nextReactions };
          return updatedMsg;
        }),
      };
      setActiveRoom(updatedRoom);
      syncServerlessRecord(updatedRoom);
      if (updatedMsg && supabaseRoomChannelRef.current) {
        void supabaseRoomChannelRef.current.send({
          type: 'broadcast',
          event: 'wp:chat_updated',
          payload: { code: room.code, message: updatedMsg },
        });
      }
    },
    [getSocket, socketConnected, syncServerlessRecord]
  );

  const sendLiveReaction = useCallback(
    (emoji: string, combo = 1) => {
      const room = activeRoomRef.current;
      const user = currentUserRef.current;
      if (!room || !user || !ALLOWED_REACTION_SET.has(emoji)) return;
      if (containsRestrictedEmoji(emoji)) {
        notifyRestrictedEmoji();
        return;
      }
      const clampedCombo = Math.min(10, Math.max(1, Math.round(combo || 1)));
      const burstId = `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      pushReactionBurst({
        id: burstId,
        emoji,
        combo: clampedCombo,
        userId: user.id,
        senderName: user.display_name,
      });
      const socket = getSocket();
      if (roomTransportRef.current === 'express' && socket && socketConnected) {
        socket.emit('wp:react', { code: room.code, emoji, combo: clampedCombo });
      } else if (supabaseRoomChannelRef.current) {
        void supabaseRoomChannelRef.current.send({
          type: 'broadcast',
          event: 'wp:react',
          payload: {
            code: room.code,
            id: burstId,
            emoji,
            combo: clampedCombo,
            userId: user.id,
            senderName: user.display_name,
          },
        });
      }
    },
    [getSocket, pushReactionBurst, socketConnected]
  );

  const inviteFriends = useCallback<WatchPartyContextValue['inviteFriends']>(
    async (userIds) => {
      const room = activeRoomRef.current;
      if (!room || !currentUser) {
        return { ok: false, error: 'No active Watch Party room.' };
      }
      const token = await resolveAuthToken().catch(() => null);
      const res = await inviteFriendsToWatchPartyApi({
        code: room.code,
        userIds,
        token,
        currentUser,
      });

      if (roomTransportRef.current === 'serverless' && userIds.length > 0) {
        if (activeRecordRef.current && activeRecordRef.current.room.code === room.code) {
          activeRecordRef.current = {
            ...activeRecordRef.current,
            invitedUserIds: Array.from(
              new Set([...(activeRecordRef.current.invitedUserIds || []), ...userIds])
            ),
          };
          syncServerlessRecord(room);
        }
        void dispatchServerlessWatchPartyNotifications({
          room,
          actor: currentUser,
          recipientIds: userIds,
          kind: 'invite',
        });
      }

      if (res.ok && userIds.length > 0) {
        void deliverWatchPartyInvitesToChats(room, userIds);
      }
      return res;
    },
    [currentUser, deliverWatchPartyInvitesToChats, resolveAuthToken, syncServerlessRecord]
  );

  const sendInviteToChats = useCallback<WatchPartyContextValue['sendInviteToChats']>(
    async (chatIds) => {
      const room = activeRoomRef.current;
      const me = currentUserRef.current;
      if (!room || !me) {
        return { ok: false, sentCount: 0, error: 'No active Watch Party room.' };
      }
      const uniqueChats = Array.from(new Set(chatIds)).filter(Boolean).slice(0, 15);
      if (uniqueChats.length === 0) {
        return { ok: false, sentCount: 0, error: 'Select a chat to share this screening.' };
      }

      const hostParticipant = room.participants.find((p) => p.id === room.hostId);
      const hostName = hostParticipant?.display_name || me.display_name || 'Friend';
      const chatPreview = `🎬 Screening Invite: ${room.name}`;
      const inviteMeta = {
        code: room.code,
        roomName: room.name,
        visibility: room.visibility,
        hasPassword: room.hasPassword,
        hostId: room.hostId,
        hostName,
        ...(room.currentVideo
          ? {
              videoId: room.currentVideo.videoId,
              videoTitle: room.currentVideo.title,
              videoThumbnail: room.currentVideo.thumbnail,
            }
          : {}),
      };

      let sentCount = 0;
      for (const chatId of uniqueChats) {
        const sent = await sendMessage({
          chatId,
          text: `🎬 Join my Tashaan Watch Party: "${room.name}" (#${room.code})`,
          type: 'text',
          mediaMeta: {
            cardKind: 'watch_party_invite',
            watchPartyInvite: inviteMeta,
            chatPreview,
          },
        });
        if (sent) sentCount += 1;
      }

      return {
        ok: sentCount > 0,
        sentCount,
        ...(sentCount === 0 ? { error: 'Could not share invite to selected chats.' } : {}),
      };
    },
    [sendMessage]
  );

  const requestSync = useCallback(() => {
    const room = activeRoomRef.current;
    const me = currentUserRef.current;
    if (!room || !me) return;
    const socket = getSocket();
    if (roomTransportRef.current === 'express' && socket && socketConnected) {
      socket.emit('wp:sync_request', { code: room.code });
    } else if (supabaseRoomChannelRef.current) {
      void supabaseRoomChannelRef.current.send({
        type: 'broadcast',
        event: 'wp:sync_request',
        payload: { code: room.code, requesterId: me.id },
      });
    }
  }, [getSocket, socketConnected]);

  const value = useMemo(
    () => ({
      lobbyLoading,
      lobbyError,
      publicRooms,
      friendsWatching,
      recentRooms,
      serverRecentRooms,
      activeRoom,
      clockOffsetMs,
      roomNotice,
      clearRoomNotice,
      recentReactions,
      joinModalOpen,
      joinModalInitialCode,
      createModalOpen,
      createModalPreset,
      openCreateModal,
      closeCreateModal,
      openJoinModal,
      closeJoinModal,
      refreshLobby,
      createRoom,
      lookupRoom,
      joinRoom,
      leaveRoom,
      closeRoom,
      sendPlayback,
      changeVideo,
      updateRoomSettings,
      kickParticipant,
      sendChatMessage,
      toggleChatReaction,
      sendLiveReaction,
      inviteFriends,
      sendInviteToChats,
      requestSync,
    }),
    [
      lobbyLoading,
      lobbyError,
      publicRooms,
      friendsWatching,
      recentRooms,
      serverRecentRooms,
      activeRoom,
      clockOffsetMs,
      roomNotice,
      clearRoomNotice,
      recentReactions,
      joinModalOpen,
      joinModalInitialCode,
      createModalOpen,
      createModalPreset,
      openCreateModal,
      closeCreateModal,
      openJoinModal,
      closeJoinModal,
      refreshLobby,
      createRoom,
      lookupRoom,
      joinRoom,
      leaveRoom,
      closeRoom,
      sendPlayback,
      changeVideo,
      updateRoomSettings,
      kickParticipant,
      sendChatMessage,
      toggleChatReaction,
      sendLiveReaction,
      inviteFriends,
      sendInviteToChats,
      requestSync,
    ]
  );

  return (
    <WatchPartyContext.Provider value={value}>
      {children}
    </WatchPartyContext.Provider>
  );
}

export function useWatchParty(): WatchPartyContextValue {
  const ctx = useContext(WatchPartyContext);
  if (!ctx) throw new Error('useWatchParty must be used inside WatchPartyProvider');
  return ctx;
}
