import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  NotificationItem,
  WatchPartyChatMessage,
  WatchPartyLookupPreview,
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
import { getFollowingIdSet } from '../lib/privacy';
import { playReceiveChime } from '../services/soundService';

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

export function WatchPartyProvider({ children }: { children: React.ReactNode }) {
  const {
    currentUser,
    follows,
    chats,
    blockedUsers,
    soundEnabled,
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
    const blockedSet = new Set(
      blockedUsers
        .filter((b) => b.blocker_id === currentUser.id || b.blocked_id === currentUser.id)
        .map((b) => (b.blocker_id === currentUser.id ? b.blocked_id : b.blocker_id))
    );
    return Array.from(set).filter((id) => !blockedSet.has(id));
  }, [blockedUsers, chats, currentUser, follows]);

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

  const refreshLobby = useCallback(async () => {
    if (!currentUserRef.current) return;
    setLobbyLoading(true);
    setLobbyError(null);
    try {
      const token = await resolveAuthToken();
      if (!token) {
        setLobbyLoading(false);
        return;
      }
      const data = await fetchWatchPartyLobby({
        token,
        currentUser: currentUserRef.current,
        friendIds,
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
  }, [friendIds, resolveAuthToken]);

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

  // Socket.IO listeners for Watch Party state, chat, reactions, kicks, closures, and real-time notifications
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
      if (!activeRoomRef.current) {
        void refreshLobby();
      }
    };

    const handleNotification = (payload: { notification?: NotificationItem }) => {
      if (!payload?.notification) return;
      pushLocalNotification(payload.notification);
      if (soundEnabledRef.current) {
        playReceiveChime();
      }
      void refreshLobby();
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

    // Automatically re-join Socket.IO room after transient reconnect
    if (activeRoomRef.current) {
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
  }, [getSocket, pushLocalNotification, pushReactionBurst, refreshLobby, socketConnected]);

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
      const token = await resolveAuthToken();
      if (!token) throw new Error('Unable to authenticate session.');

      const { room, serverNowMs } = await createWatchPartyRoomApi({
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

      setClockOffsetMs(serverNowMs - Date.now());
      setActiveRoom(room);
      setRecentReactions([]);
      setRoomNotice(null);
      recordRecentWatchRoom(currentUser.id, room);
      setRecentRooms(readRecentWatchRooms(currentUser.id));
      subscribeSocketRoom(room.code);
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
      return lookupWatchPartyApi({ code: codeOrUrl, token });
    },
    [resolveAuthToken]
  );

  const joinRoom = useCallback<WatchPartyContextValue['joinRoom']>(
    async (codeOrUrl, password) => {
      if (!currentUser) {
        return { ok: false, error: 'Please sign in to join a Watch Party.' };
      }
      const token = await resolveAuthToken();
      if (!token) {
        return { ok: false, error: 'Could not authenticate your session.' };
      }
      const result = await joinWatchPartyApi({
        code: codeOrUrl,
        password,
        token,
        currentUser,
      });
      if (!result.ok) {
        return result;
      }

      setClockOffsetMs(result.serverNowMs - Date.now());
      setActiveRoom(result.room);
      setRecentReactions([]);
      setRoomNotice(null);
      recordRecentWatchRoom(currentUser.id, result.room);
      setRecentRooms(readRecentWatchRooms(currentUser.id));
      subscribeSocketRoom(result.room.code);
      setActiveTab('watch');
      return { ok: true, room: result.room };
    },
    [currentUser, resolveAuthToken, setActiveTab, subscribeSocketRoom]
  );

  const leaveRoom = useCallback(() => {
    const room = activeRoomRef.current;
    if (!room) return;
    const socket = getSocket();
    if (socket && socketConnected) {
      socket.emit('wp:leave_room', { code: room.code });
    }
    setActiveRoom(null);
    setRecentReactions([]);
    void refreshLobby();
  }, [getSocket, refreshLobby, socketConnected]);

  const closeRoom = useCallback(async (): Promise<boolean> => {
    const room = activeRoomRef.current;
    if (!room) return false;
    const socket = getSocket();
    if (!socket || !socketConnected) return false;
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
  }, [getSocket, refreshLobby, socketConnected]);

  const sendPlayback = useCallback<WatchPartyContextValue['sendPlayback']>(
    ({ isPlaying, positionSec, action }) => {
      const room = activeRoomRef.current;
      const socket = getSocket();
      if (!room || !socket || !socketConnected) return;
      socket.emit('wp:playback', {
        code: room.code,
        isPlaying,
        positionSec,
        action,
      });
    },
    [getSocket, socketConnected]
  );

  const changeVideo = useCallback<WatchPartyContextValue['changeVideo']>(
    async (video) => {
      const room = activeRoomRef.current;
      const socket = getSocket();
      if (!room || !socket || !socketConnected) {
        return { ok: false, error: 'Not connected to Watch Party server.' };
      }
      return new Promise((resolve) => {
        socket.emit('wp:change_video', { code: room.code, video }, (resp?: { ok?: boolean; error?: string }) => {
          resolve({ ok: Boolean(resp?.ok), error: resp?.error });
        });
      });
    },
    [getSocket, socketConnected]
  );

  const updateRoomSettings = useCallback<WatchPartyContextValue['updateRoomSettings']>(
    async (patch) => {
      const room = activeRoomRef.current;
      const socket = getSocket();
      if (!room || !socket || !socketConnected) return false;
      return new Promise((resolve) => {
        socket.emit('wp:settings', { code: room.code, ...patch }, (resp?: { ok?: boolean }) => {
          resolve(Boolean(resp?.ok));
        });
      });
    },
    [getSocket, socketConnected]
  );

  const kickParticipant = useCallback<WatchPartyContextValue['kickParticipant']>(
    async (targetUserId) => {
      const room = activeRoomRef.current;
      const socket = getSocket();
      if (!room || !socket || !socketConnected) return false;
      return new Promise((resolve) => {
        socket.emit(
          'wp:kick',
          { code: room.code, targetUserId },
          (resp?: { ok?: boolean }) => resolve(Boolean(resp?.ok))
        );
      });
    },
    [getSocket, socketConnected]
  );

  const sendChatMessage = useCallback<WatchPartyContextValue['sendChatMessage']>(
    async (text, replyToId) => {
      const room = activeRoomRef.current;
      const socket = getSocket();
      if (!room || !socket || !socketConnected) {
        return { ok: false, error: 'Reconnecting to Watch Party chat...' };
      }
      return new Promise((resolve) => {
        socket.emit(
          'wp:chat',
          { code: room.code, text, replyToId: replyToId || null },
          (resp?: { ok?: boolean; error?: string }) => {
            resolve({ ok: Boolean(resp?.ok), error: resp?.error });
          }
        );
      });
    },
    [getSocket, socketConnected]
  );

  const toggleChatReaction = useCallback(
    (messageId: string, emoji: string) => {
      const room = activeRoomRef.current;
      const socket = getSocket();
      if (!room || !socket || !socketConnected) return;
      socket.emit('wp:chat_react', { code: room.code, messageId, emoji });
    },
    [getSocket, socketConnected]
  );

  const sendLiveReaction = useCallback(
    (emoji: string, combo = 1) => {
      const room = activeRoomRef.current;
      const user = currentUserRef.current;
      if (!room || !user || !ALLOWED_REACTION_SET.has(emoji)) return;
      const clampedCombo = Math.min(10, Math.max(1, Math.round(combo || 1)));
      pushReactionBurst({
        id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        emoji,
        combo: clampedCombo,
        userId: user.id,
        senderName: user.display_name,
      });
      const socket = getSocket();
      if (socket && socketConnected) {
        socket.emit('wp:react', { code: room.code, emoji, combo: clampedCombo });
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
      const token = await resolveAuthToken();
      if (!token) return { ok: false, error: 'Authentication unavailable.' };
      const res = await inviteFriendsToWatchPartyApi({
        code: room.code,
        userIds,
        token,
        currentUser,
      });
      if (res.ok && userIds.length > 0) {
        void deliverWatchPartyInvitesToChats(room, userIds);
      }
      return res;
    },
    [currentUser, deliverWatchPartyInvitesToChats, resolveAuthToken]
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
    const socket = getSocket();
    if (!room || !socket || !socketConnected) return;
    socket.emit('wp:sync_request', { code: room.code });
  }, [getSocket, socketConnected]);

  return (
    <WatchPartyContext.Provider
      value={{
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
      }}
    >
      {children}
    </WatchPartyContext.Provider>
  );
}

export function useWatchParty(): WatchPartyContextValue {
  const ctx = useContext(WatchPartyContext);
  if (!ctx) throw new Error('useWatchParty must be used inside WatchPartyProvider');
  return ctx;
}
