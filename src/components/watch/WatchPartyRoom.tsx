import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Armchair,
  ArrowLeft,
  Ban,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Crown,
  ExternalLink,
  Film,
  Flag,
  Globe,
  Lightbulb,
  LightbulbOff,
  Link2,
  Loader2,
  Lock,
  MessageSquare,
  Pause,
  Play,
  RefreshCw,
  Reply,
  Search,
  Send,
  Settings,
  Share2,
  ShieldAlert,
  Sliders,
  SmilePlus,
  Trash2,
  UserMinus,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import cinemaCurtainImg from '../../assets/images/cinema_curtain_empty_1797865338973.jpg';
import { useApp } from '../../contexts/AppContext';
import { useWatchParty } from '../../contexts/WatchPartyContext';
import {
  extractYouTubeVideoId,
  lookupYouTubeTrackById,
  YouTubeLookupResult,
} from '../../lib/musicJam';
import { getFollowingIdSet } from '../../lib/privacy';
import { shareOrCopyLink } from '../../lib/publicLinks';
import {
  buildWatchPartyInviteUrl,
  computeWatchPartyPosition,
  WATCH_PARTY_CHAT_REACTIONS,
  WATCH_PARTY_LIVE_REACTIONS,
} from '../../lib/watchParty';
import {
  applyYouTubeIframePolicyAttrs,
  formatMediaTimestamp,
  loadYouTubeIframeApi,
  mapYouTubePlayerError,
  YTPlayerInstance,
} from '../../lib/youtubePlayer';
import { getUserAvatarFallback } from '../../services/avatarService';
import { WatchPartyChatMessage, WatchPartyParticipant } from '../../types';
import { LiveReactionDock, LiveReactionOverlay } from '../common/LiveReactionStage';
import { AnimatedEmoji } from '../common/AnimatedEmoji';
import {
  getUserVerificationTier,
  isChatBroadcastMode,
  VerificationBadge,
} from '../common/VerificationBadge';
import { ReportModal, ReportTarget } from '../modals/ReportModal';
import { WatchPartyFeaturePicker, WatchPartyPickerTab } from './WatchPartyFeaturePicker';

function renderFormattedChatText(text: string, participantHandles: Set<string>) {
  const tokens = text.split(/(@[a-z0-9_.-]{2,40})/gi);
  return tokens.map((part, idx) => {
    if (part.startsWith('@')) {
      const bare = part.slice(1).toLowerCase();
      const matched = participantHandles.has(bare);
      return (
        <span
          key={idx}
          className={
            matched
              ? 'text-[#F5D061] font-semibold bg-[#D4AF37]/15 px-1 rounded'
              : 'text-[#E5C158] font-medium'
          }
        >
          {part}
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function WatchPartyRoom() {
  const {
    currentUser,
    users,
    follows,
    chats,
    blockedUsers,
    onlineUserIds,
    toggleBlockUser,
  } = useApp();
  const {
    activeRoom,
    clockOffsetMs,
    roomNotice,
    clearRoomNotice,
    recentReactions,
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
  } = useWatchParty();

  const [sideTab, setSideTab] = useState<'chat' | 'participants'>('chat');
  const [mobilePanelOpen, setMobilePanelOpen] = useState(true);
  const [lightsDimmed, setLightsDimmed] = useState(true);
  const [curtainImgFailed, setCurtainImgFailed] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [copiedBanner, setCopiedBanner] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);

  // YouTube Search + URL + Indian Cinema Catalog state
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [changingVideo, setChangingVideo] = useState(false);
  const [busyPickVideoId, setBusyPickVideoId] = useState<string | null>(null);
  const [videoChangeError, setVideoChangeError] = useState<string | null>(null);
  const [projectorDrawerOpen, setProjectorDrawerOpen] = useState(false);
  const [projectorPickerTab, setProjectorPickerTab] = useState<WatchPartyPickerTab>('indian');
  const [externalSearchRequest, setExternalSearchRequest] = useState<{
    query: string;
    nonce: number;
  } | null>(null);

  // YouTube Player state
  const ytHostWrapRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const ytReadyRef = useRef(false);
  const suppressEventsUntilRef = useRef(0);
  const lastAppliedRevRef = useRef<number>(-1);
  const lastAppliedVideoIdRef = useRef<string | null>(null);
  const activeRoomRef = useRef(activeRoom);
  activeRoomRef.current = activeRoom;
  const clockOffsetRef = useRef(clockOffsetMs);
  clockOffsetRef.current = clockOffsetMs;

  const [ytApiReady, setYtApiReady] = useState(false);
  const [ytLoading, setYtLoading] = useState(false);
  const [ytError, setYtError] = useState<string | null>(null);
  const [localTimeSec, setLocalTimeSec] = useState(0);
  const [localDurationSec, setLocalDurationSec] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [seekDraftSec, setSeekDraftSec] = useState(0);
  const [volume, setVolume] = useState(85);
  const [muted, setMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  // Host settings modal state
  const [editRoomName, setEditRoomName] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [closingRoom, setClosingRoom] = useState(false);

  // Invite friends & chats modal state
  const [inviteModalTab, setInviteModalTab] = useState<'friends' | 'chats'>('friends');
  const [inviteSearch, setInviteSearch] = useState('');
  const [selectedInviteIds, setSelectedInviteIds] = useState<string[]>([]);
  const [selectedChatIds, setSelectedChatIds] = useState<string[]>([]);
  const [sendingInvites, setSendingInvites] = useState(false);
  const [inviteFeedback, setInviteFeedback] = useState<string | null>(null);

  // Live Chat state
  const [chatText, setChatText] = useState('');
  const [replyTo, setReplyTo] = useState<WatchPartyChatMessage | null>(null);
  const [sendingChat, setSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [reactPickerMsgId, setReactPickerMsgId] = useState<string | null>(null);
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [showJumpLatest, setShowJumpLatest] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);
  const isNearBottomRef = useRef(true);

  const isHost = Boolean(currentUser && activeRoom && activeRoom.hostId === currentUser.id);
  const canControlPlayback = Boolean(
    activeRoom && (isHost || activeRoom.allowParticipantControl)
  );
  const canControlPlaybackRef = useRef(canControlPlayback);
  canControlPlaybackRef.current = canControlPlayback;

  const blockedSet = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(
      blockedUsers
        .filter((b) => b.blocker_id === currentUser.id || b.blocked_id === currentUser.id)
        .map((b) => (b.blocker_id === currentUser.id ? b.blocked_id : b.blocker_id))
    );
  }, [blockedUsers, currentUser]);

  const participantHandles = useMemo(() => {
    const s = new Set<string>();
    for (const p of activeRoom?.participants || []) {
      if (p.handle) s.add(p.handle.toLowerCase());
    }
    return s;
  }, [activeRoom?.participants]);

  const sortedParticipants = useMemo(() => {
    if (!activeRoom) return [];
    return [...activeRoom.participants].sort((a, b) => {
      if (a.isHost !== b.isHost) return a.isHost ? -1 : 1;
      if (a.online !== b.online) return a.online ? -1 : 1;
      return a.display_name.localeCompare(b.display_name);
    });
  }, [activeRoom]);

  const visibleMessages = useMemo(() => {
    if (!activeRoom) return [];
    return activeRoom.messages.filter((m) => m.isSystem || !blockedSet.has(m.senderId));
  }, [activeRoom, blockedSet]);

  const mentionSuggestions = useMemo(() => {
    if (mentionQuery === null || !activeRoom) return [];
    const q = mentionQuery.toLowerCase();
    return activeRoom.participants
      .filter(
        (p) =>
          p.id !== currentUser?.id &&
          !blockedSet.has(p.id) &&
          (p.handle.toLowerCase().includes(q) || p.display_name.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [activeRoom, blockedSet, currentUser?.id, mentionQuery]);

  const inviteCandidates = useMemo(() => {
    if (!currentUser || !activeRoom) return [];
    const inRoomIds = new Set(activeRoom.participants.map((p) => p.id));
    const followingIds = getFollowingIdSet(follows, currentUser.id);
    const dmIds = new Set<string>();
    for (const c of chats) {
      if (!c.is_group && !c.deleted_by?.includes(currentUser.id)) {
        for (const pid of c.participants) {
          if (pid !== currentUser.id) dmIds.add(pid);
        }
      }
    }
    const q = inviteSearch.trim().toLowerCase();

    return users
      .filter((u) => {
        if (u.id === currentUser.id || !u.onboarding_completed) return false;
        if (blockedSet.has(u.id) || inRoomIds.has(u.id)) return false;
        if (!q) return true;
        return u.display_name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const aFriend = followingIds.has(a.id) || dmIds.has(a.id) ? 1 : 0;
        const bFriend = followingIds.has(b.id) || dmIds.has(b.id) ? 1 : 0;
        if (aFriend !== bFriend) return bFriend - aFriend;
        const aOnline = onlineUserIds.has(a.id) || a.is_online ? 1 : 0;
        const bOnline = onlineUserIds.has(b.id) || b.is_online ? 1 : 0;
        return bOnline - aOnline;
      });
  }, [activeRoom, blockedSet, chats, currentUser, follows, inviteSearch, onlineUserIds, users]);

  const inviteChatCandidates = useMemo(() => {
    if (!currentUser) return [];
    const usersById = new Map(users.map((u) => [u.id, u]));
    const q = inviteSearch.trim().toLowerCase();

    return chats
      .filter((c) => {
        if (c.deleted_by?.includes(currentUser.id)) return false;
        if (c.is_group) {
          if (isChatBroadcastMode(c) && !c.admins?.includes(currentUser.id)) return false;
          return true;
        }
        const otherId = c.participants.find((pid) => pid !== currentUser.id);
        return Boolean(otherId && !blockedSet.has(otherId));
      })
      .map((c) => {
        if (c.is_group) {
          const title = c.group_name || 'Group Chat';
          return {
            id: c.id,
            title,
            subtitle: `${c.participants.length} members`,
            avatar: c.group_avatar || getUserAvatarFallback(title),
            isGroup: true,
            lastAt: c.last_message_at || c.updated_at || c.created_at,
          };
        }
        const otherId = c.participants.find((pid) => pid !== currentUser.id) || '';
        const other = usersById.get(otherId);
        const title = other?.display_name || 'Friend';
        return {
          id: c.id,
          title,
          subtitle: other ? `@${other.handle}` : 'Direct Chat',
          avatar: other?.avatar_url || getUserAvatarFallback(other?.handle || title),
          isGroup: false,
          lastAt: c.last_message_at || c.updated_at || c.created_at,
        };
      })
      .filter((item) => {
        if (!q) return true;
        return item.title.toLowerCase().includes(q) || item.subtitle.toLowerCase().includes(q);
      })
      .sort((a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime());
  }, [blockedSet, chats, currentUser, inviteSearch, users]);

  const flashBanner = useCallback((msg: string) => {
    setCopiedBanner(msg);
    window.setTimeout(() => {
      setCopiedBanner((curr) => (curr === msg ? null : curr));
    }, 2600);
  }, []);

  // Load official YouTube IFrame API
  useEffect(() => {
    let cancelled = false;
    loadYouTubeIframeApi()
      .then(() => {
        if (!cancelled) setYtApiReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setYtError('Could not load the YouTube player. Check your connection and try again.');
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const applyServerStateToPlayer = useCallback(
    (forceLoadVideo = false) => {
      const player = ytPlayerRef.current;
      const room = activeRoomRef.current;
      const videoId = room?.currentVideo?.videoId;
      if (!player || !ytReadyRef.current || !room || !videoId) return;

      const targetSec = computeWatchPartyPosition(room.playback, clockOffsetRef.current);
      const needsVideoSwap = forceLoadVideo || lastAppliedVideoIdRef.current !== videoId;

      suppressEventsUntilRef.current = Date.now() + 1500;
      lastAppliedRevRef.current = room.playback.rev;
      lastAppliedVideoIdRef.current = videoId;
      setYtError(null);

      try {
        if (needsVideoSwap) {
          setYtLoading(true);
          if (room.playback.isPlaying) {
            player.loadVideoById({ videoId, startSeconds: Math.floor(targetSec) });
          } else {
            player.cueVideoById({ videoId, startSeconds: Math.floor(targetSec) });
          }
          setLocalTimeSec(targetSec);
          return;
        }

        const currSec = Number(player.getCurrentTime?.() || 0);
        if (Math.abs(currSec - targetSec) > 1.7) {
          player.seekTo(targetSec, true);
          setLocalTimeSec(targetSec);
        }

        const state = player.getPlayerState?.();
        const YTState = window.YT?.PlayerState;
        if (room.playback.isPlaying) {
          if (state !== YTState?.PLAYING && state !== YTState?.BUFFERING) {
            player.playVideo();
          }
        } else {
          if (state === YTState?.PLAYING || state === YTState?.BUFFERING) {
            player.pauseVideo();
          }
        }
      } catch {
        // Ignore transient YT API readiness timing errors
      }
    },
    []
  );

  // Mount & manage YouTube Player instance inside isolated mount node
  const currentVideoId = activeRoom?.currentVideo?.videoId || null;

  useEffect(() => {
    if (!ytApiReady || !currentVideoId || !ytHostWrapRef.current) return;
    const YT = window.YT;
    if (!YT || typeof YT.Player !== 'function') return;

    if (ytPlayerRef.current && ytReadyRef.current) {
      applyServerStateToPlayer(lastAppliedVideoIdRef.current !== currentVideoId);
      return;
    }

    const wrap = ytHostWrapRef.current;
    wrap.innerHTML = '';
    const mountDiv = document.createElement('div');
    mountDiv.className = 'w-full h-full';
    wrap.appendChild(mountDiv);

    ytReadyRef.current = false;
    setYtLoading(true);
    setYtError(null);

    const roomSnapshot = activeRoomRef.current;
    const startSec = roomSnapshot
      ? Math.floor(computeWatchPartyPosition(roomSnapshot.playback, clockOffsetRef.current))
      : 0;

    let destroyed = false;
    const player = new YT.Player(mountDiv, {
      videoId: currentVideoId,
      width: '100%',
      height: '100%',
      playerVars: {
        autoplay: roomSnapshot?.playback.isPlaying ? 1 : 0,
        start: startSec,
        controls: 1,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
        enablejsapi: 1,
        ...(typeof window !== 'undefined' && window.location?.origin
          ? { origin: window.location.origin }
          : {}),
      },
      events: {
        onReady: ({ target }) => {
          if (destroyed) return;
          ytReadyRef.current = true;
          ytPlayerRef.current = target;
          applyYouTubeIframePolicyAttrs(wrap);
          setYtLoading(false);
          try {
            target.setVolume(volume);
            if (muted) target.mute();
            else target.unMute();
          } catch {
            // Ignore
          }
          lastAppliedVideoIdRef.current = currentVideoId;
          applyServerStateToPlayer(false);

          window.setTimeout(() => {
            if (destroyed) return;
            const r = activeRoomRef.current;
            if (!r?.playback.isPlaying) return;
            try {
              const st = target.getPlayerState?.();
              if (st !== window.YT?.PlayerState?.PLAYING && st !== window.YT?.PlayerState?.BUFFERING) {
                setAutoplayBlocked(true);
              }
            } catch {
              // Ignore
            }
          }, 950);
        },
        onStateChange: ({ data, target }) => {
          if (destroyed) return;
          const YTState = window.YT?.PlayerState;
          if (!YTState) return;

          if (data === YTState.PLAYING) {
            setYtLoading(false);
            setYtError(null);
            setAutoplayBlocked(false);
            const dur = Number(target.getDuration?.() || 0);
            if (dur > 0) setLocalDurationSec(dur);
          } else if (data === YTState.CUED || data === YTState.PAUSED) {
            setYtLoading(false);
            const dur = Number(target.getDuration?.() || 0);
            if (dur > 0) setLocalDurationSec(dur);
          } else if (data === YTState.BUFFERING) {
            setYtLoading(true);
          }

          if (Date.now() < suppressEventsUntilRef.current) return;

          const r = activeRoomRef.current;
          if (!r) return;

          if (data === YTState.PLAYING || data === YTState.PAUSED) {
            const wantPlaying = data === YTState.PLAYING;
            if (!canControlPlaybackRef.current) {
              if (wantPlaying !== r.playback.isPlaying) {
                suppressEventsUntilRef.current = Date.now() + 1400;
                const pos = computeWatchPartyPosition(r.playback, clockOffsetRef.current);
                if (r.playback.isPlaying) {
                  target.seekTo(pos, true);
                  target.playVideo();
                } else {
                  target.pauseVideo();
                  target.seekTo(pos, true);
                }
              }
              return;
            }

            const pos = Number(target.getCurrentTime?.() || 0);
            if (wantPlaying !== r.playback.isPlaying) {
              sendPlayback({
                isPlaying: wantPlaying,
                positionSec: pos,
                action: wantPlaying ? 'play' : 'pause',
              });
            }
          }
        },
        onError: ({ data }) => {
          if (destroyed) return;
          setYtLoading(false);
          setYtError(mapYouTubePlayerError(data));
        },
      },
    });

    ytPlayerRef.current = player;

    return () => {
      destroyed = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ytApiReady, Boolean(currentVideoId)]);

  // Cleanup player when currentVideo becomes null or WatchPartyRoom unmounts
  useEffect(() => {
    if (!currentVideoId && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.destroy();
      } catch {
        // Ignore
      }
      ytPlayerRef.current = null;
      ytReadyRef.current = false;
      lastAppliedVideoIdRef.current = null;
      setLocalTimeSec(0);
      setLocalDurationSec(0);
      setYtLoading(false);
      setYtError(null);
      setAutoplayBlocked(false);
    }
  }, [currentVideoId]);

  useEffect(() => {
    return () => {
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // Ignore
        }
        ytPlayerRef.current = null;
        ytReadyRef.current = false;
      }
    };
  }, []);

  // React to server playback revision / video updates
  useEffect(() => {
    if (!activeRoom || !currentVideoId) return;
    if (
      activeRoom.playback.rev !== lastAppliedRevRef.current ||
      currentVideoId !== lastAppliedVideoIdRef.current
    ) {
      applyServerStateToPlayer(currentVideoId !== lastAppliedVideoIdRef.current);
    }
  }, [activeRoom, activeRoom?.playback.rev, applyServerStateToPlayer, currentVideoId]);

  // Periodic drift correction + smooth UI playhead progress every 1s
  useEffect(() => {
    if (!activeRoom || !currentVideoId) return;
    const timer = window.setInterval(() => {
      const player = ytPlayerRef.current;
      const room = activeRoomRef.current;
      if (!player || !ytReadyRef.current || !room?.currentVideo) return;

      try {
        const dur = Number(player.getDuration?.() || 0);
        if (dur > 0) setLocalDurationSec(dur);

        const curr = Number(player.getCurrentTime?.() || 0);
        if (!isSeeking) setLocalTimeSec(curr);

        if (Date.now() > suppressEventsUntilRef.current + 400) {
          const expected = computeWatchPartyPosition(room.playback, clockOffsetRef.current);
          const drift = Math.abs(curr - expected);
          const state = player.getPlayerState?.();
          const YTState = window.YT?.PlayerState;

          if (room.playback.isPlaying) {
            if (drift > 2.2) {
              suppressEventsUntilRef.current = Date.now() + 1400;
              player.seekTo(expected, true);
              setLocalTimeSec(expected);
            }
            if (
              state !== YTState?.PLAYING &&
              state !== YTState?.BUFFERING &&
              state !== YTState?.ENDED &&
              !autoplayBlocked
            ) {
              suppressEventsUntilRef.current = Date.now() + 1400;
              player.playVideo();
            }
          } else if (state === YTState?.PLAYING) {
            suppressEventsUntilRef.current = Date.now() + 1400;
            player.pauseVideo();
            player.seekTo(expected, true);
          }
        }
      } catch {
        // Ignore transient YT API errors
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeRoom?.code, autoplayBlocked, currentVideoId, isSeeking]);

  // Resync when browser tab returns to foreground
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestSync();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [requestSync]);

  // Auto-scroll live chat when near bottom
  useEffect(() => {
    const el = chatScrollRef.current;
    if (!el) return;
    if (isNearBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      setShowJumpLatest(false);
    } else {
      setShowJumpLatest(true);
    }
  }, [visibleMessages.length]);

  if (!activeRoom || !currentUser) return null;

  const handleChatScroll = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distance < 72;
    isNearBottomRef.current = near;
    if (near) setShowJumpLatest(false);
  };

  const handlePlayPauseClick = () => {
    if (!canControlPlayback || !activeRoom.currentVideo) return;
    const player = ytPlayerRef.current;
    const pos =
      ytReadyRef.current && player
        ? Number(player.getCurrentTime?.() || 0)
        : computeWatchPartyPosition(activeRoom.playback, clockOffsetMs);
    const nextPlaying = !activeRoom.playback.isPlaying;

    suppressEventsUntilRef.current = Date.now() + 1500;
    if (player && ytReadyRef.current) {
      if (nextPlaying) {
        player.playVideo();
      } else {
        player.pauseVideo();
      }
    }
    sendPlayback({
      isPlaying: nextPlaying,
      positionSec: pos,
      action: nextPlaying ? 'play' : 'pause',
    });
  };

  const handleSeekCommit = (targetSec: number) => {
    setIsSeeking(false);
    if (!canControlPlayback || !activeRoom.currentVideo) return;
    const clamped = Math.max(0, targetSec);
    suppressEventsUntilRef.current = Date.now() + 1500;
    if (ytPlayerRef.current && ytReadyRef.current) {
      ytPlayerRef.current.seekTo(clamped, true);
    }
    setLocalTimeSec(clamped);
    sendPlayback({
      isPlaying: activeRoom.playback.isPlaying,
      positionSec: clamped,
      action: 'seek',
    });
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    const isNowMuted = nextVol <= 0;
    setMuted(isNowMuted);
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        ytPlayerRef.current.setVolume(nextVol);
        if (isNowMuted) ytPlayerRef.current.mute();
        else ytPlayerRef.current.unMute();
      } catch {
        // Ignore
      }
    }
  };

  const handleToggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    if (ytPlayerRef.current && ytReadyRef.current) {
      try {
        if (nextMuted) ytPlayerRef.current.mute();
        else {
          ytPlayerRef.current.unMute();
          ytPlayerRef.current.setVolume(volume > 0 ? volume : 80);
        }
      } catch {
        // Ignore
      }
    }
  };

  const handleSelectFeatureFromPicker = async (info: YouTubeLookupResult) => {
    if (!canControlPlayback || changingVideo) return;
    setChangingVideo(true);
    setBusyPickVideoId(info.videoId);
    setVideoChangeError(null);
    try {
      const res = await changeVideo({
        videoId: info.videoId,
        title: info.title,
        channel: info.channel,
        thumbnail: info.thumbnail,
      });
      if (!res.ok) {
        setVideoChangeError(res.error || 'Could not project the requested video.');
      } else {
        setVideoUrlInput('');
        setYtError(null);
        setProjectorDrawerOpen(false);
        flashBanner(`Now projecting: ${info.title}`);
      }
    } finally {
      setChangingVideo(false);
      setBusyPickVideoId(null);
    }
  };

  const handleLoadYouTubeUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canControlPlayback || changingVideo) return;
    const raw = videoUrlInput.trim();
    if (!raw) {
      setProjectorPickerTab('indian');
      setProjectorDrawerOpen((o) => !o);
      return;
    }

    const videoId = extractYouTubeVideoId(raw);
    if (!videoId) {
      // Treat non-URL text as a live YouTube search query!
      setVideoChangeError(null);
      setProjectorPickerTab('search');
      setProjectorDrawerOpen(true);
      setExternalSearchRequest({ query: raw, nonce: Date.now() });
      return;
    }

    setChangingVideo(true);
    setBusyPickVideoId(videoId);
    setVideoChangeError(null);
    try {
      const fallbackInfo = {
        videoId,
        title: `YouTube Video (${videoId})`,
        channel: 'YouTube',
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      };
      const fetched = await lookupYouTubeTrackById(videoId).catch(() => null);
      const info = fetched || fallbackInfo;
      const res = await changeVideo({
        videoId: info.videoId,
        title: info.title,
        channel: info.channel,
        thumbnail: info.thumbnail,
      });
      if (!res.ok) {
        setVideoChangeError(res.error || 'Could not project the requested video.');
      } else {
        setVideoUrlInput('');
        setYtError(null);
        setProjectorDrawerOpen(false);
      }
    } finally {
      setChangingVideo(false);
      setBusyPickVideoId(null);
    }
  };

  const handleCopyInviteLink = async () => {
    const url = buildWatchPartyInviteUrl(activeRoom.code);
    const status = await shareOrCopyLink({
      url,
      title: `Take a seat in "${activeRoom.name}" on Tashaan Cinema`,
      text: `Join my screening "${activeRoom.name}" (Ticket Code: ${activeRoom.code})`,
    });
    if (status === 'copied') flashBanner('Screening ticket link copied!');
    else if (status === 'shared') flashBanner('Screening ticket shared!');
    else flashBanner(`Ticket Code: ${activeRoom.code}`);
  };

  const handleCopyRoomCode = async () => {
    try {
      await navigator.clipboard.writeText(activeRoom.code);
      flashBanner(`Ticket code #${activeRoom.code} copied!`);
    } catch {
      flashBanner(`Ticket Code: ${activeRoom.code}`);
    }
  };

  const handleChatInputChange = (val: string) => {
    setChatText(val);
    const caret = chatInputRef.current?.selectionStart ?? val.length;
    const prefix = val.slice(0, caret);
    const match = /(?:^|\s)@([a-z0-9_.-]{0,30})$/i.exec(prefix);
    setMentionQuery(match ? match[1] : null);
  };

  const handleInsertMention = (p: WatchPartyParticipant) => {
    const caret = chatInputRef.current?.selectionStart ?? chatText.length;
    const before = chatText.slice(0, caret).replace(/@[a-z0-9_.-]*$/i, `@${p.handle} `);
    const after = chatText.slice(caret);
    setChatText(`${before}${after}`);
    setMentionQuery(null);
    window.setTimeout(() => chatInputRef.current?.focus(), 0);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatText.trim();
    if (!clean || sendingChat) return;
    setSendingChat(true);
    setChatError(null);
    try {
      const res = await sendChatMessage(clean, replyTo?.id || null);
      if (!res.ok) {
        setChatError(res.error || 'Could not send message.');
      } else {
        setChatText('');
        setReplyTo(null);
        setMentionQuery(null);
        isNearBottomRef.current = true;
      }
    } finally {
      setSendingChat(false);
    }
  };

  const handleSendInvites = async () => {
    if (sendingInvites) return;
    if (inviteModalTab === 'friends') {
      if (selectedInviteIds.length === 0) return;
      setSendingInvites(true);
      setInviteFeedback(null);
      try {
        const res = await inviteFriends(selectedInviteIds);
        if (res.ok) {
          setInviteFeedback(
            `Sent screening tickets to ${selectedInviteIds.length} friend(s) — alert & DM delivered!`
          );
          setSelectedInviteIds([]);
          window.setTimeout(() => {
            setInviteModalOpen(false);
            setInviteFeedback(null);
          }, 1250);
        } else {
          setInviteFeedback(res.error || 'Could not send screening tickets.');
        }
      } finally {
        setSendingInvites(false);
      }
      return;
    }

    if (selectedChatIds.length === 0) return;
    setSendingInvites(true);
    setInviteFeedback(null);
    try {
      const res = await sendInviteToChats(selectedChatIds);
      if (res.ok) {
        setInviteFeedback(`Shared screening ticket to ${res.sentCount} chat(s)!`);
        setSelectedChatIds([]);
        window.setTimeout(() => {
          setInviteModalOpen(false);
          setInviteFeedback(null);
        }, 1250);
      } else {
        setInviteFeedback(res.error || 'Could not share ticket to selected chats.');
      }
    } finally {
      setSendingInvites(false);
    }
  };

  const onlineCount = activeRoom.participants.filter((p) => p.online).length;
  const displayedTimeSec = isSeeking ? seekDraftSec : localTimeSec;

  return (
    <div
      className={`flex-1 h-full flex flex-col overflow-hidden transition-colors duration-300 ${
        lightsDimmed ? 'bg-[#040205]' : 'bg-[#0b080e]'
      }`}
    >
      {/* Top Cinema Marquee Header (Clean 3-Zone Bar) */}
      <header
        className={`px-3 sm:px-5 py-2.5 pt-[max(0.65rem,env(safe-area-inset-top))] border-b flex items-center justify-between gap-2 shrink-0 transition-all duration-300 ${
          lightsDimmed
            ? 'bg-[#09060b]/95 border-[#D4AF37]/15'
            : 'bg-[#120d16]/95 border-white/10'
        }`}
      >
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={leaveRoom}
            title="Exit Auditorium"
            className="min-h-[40px] px-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-[#F7F3EA] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-all"
          >
            <ArrowLeft className="w-4 h-4 text-[#D4AF37]" />
            <span className="hidden sm:inline">Foyer</span>
          </button>

          <div className="min-w-0">
            <h1 className="font-editorial text-base sm:text-xl font-bold text-[#F7F3EA] tracking-tight truncate">
              {activeRoom.name}
            </h1>

            {/* Unboxed Clean Cinema Metadata */}
            <div className="flex items-center gap-2 text-[11px] text-[#A89F94] truncate">
              <button
                type="button"
                onClick={() => void handleCopyRoomCode()}
                title="Copy Ticket Code"
                className="inline-flex items-center gap-1 font-mono-num text-[#F5D061] hover:text-[#F7F3EA] font-semibold whitespace-nowrap shrink-0"
              >
                <span>#{activeRoom.code}</span>
                <Copy className="w-3 h-3" />
              </button>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                {activeRoom.visibility === 'private' ? (
                  <>
                    <Lock className="w-3 h-3 text-[#BE123C]" />
                    <span>Private Suite</span>
                  </>
                ) : (
                  <>
                    <Globe className="w-3 h-3 text-emerald-400" />
                    <span>Public Hall</span>
                  </>
                )}
              </span>
              {activeRoom.hasPassword && (
                <>
                  <span aria-hidden="true" className="hidden md:inline">
                    ·
                  </span>
                  <span className="hidden md:inline text-[#E5C158] whitespace-nowrap shrink-0">
                    Passcode
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  setSideTab('participants');
                  setMobilePanelOpen(true);
                }}
                className="text-[#D6CFC4] hover:text-[#F7F3EA] font-mono-num tabular-nums whitespace-nowrap shrink-0"
              >
                {onlineCount}/{activeRoom.maxParticipants} seated
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setLightsDimmed((d) => !d)}
            title={lightsDimmed ? 'Raise House Lights' : 'Dim Auditorium Lights'}
            className={`min-h-[40px] px-2.5 sm:px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              lightsDimmed
                ? 'bg-[#D4AF37]/10 border-[#D4AF37]/30 text-[#F5D061] hover:bg-[#D4AF37]/20'
                : 'bg-white/[0.06] border-white/10 text-[#F7F3EA] hover:bg-white/[0.12]'
            }`}
          >
            {lightsDimmed ? (
              <LightbulbOff className="w-3.5 h-3.5" />
            ) : (
              <Lightbulb className="w-3.5 h-3.5 text-[#F5D061]" />
            )}
            <span className="hidden xl:inline">
              {lightsDimmed ? 'Lights Dimmed' : 'House Lights'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void handleCopyInviteLink()}
            className="min-h-[40px] px-2.5 sm:px-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-[#F7F3EA] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-all"
          >
            <Share2 className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span className="hidden md:inline">Copy Link</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setInviteModalTab('friends');
              setInviteSearch('');
              setSelectedInviteIds([]);
              setSelectedChatIds([]);
              setInviteFeedback(null);
              setInviteModalOpen(true);
            }}
            className="min-h-[40px] px-3 sm:px-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-xs font-bold text-[#140E05] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-all shadow-md shadow-[#D4AF37]/15"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Send Tickets</span>
          </button>

          {isHost && (
            <button
              type="button"
              onClick={() => {
                setEditRoomName(activeRoom.name);
                setSettingsModalOpen(true);
              }}
              title="Projectionist Controls"
              aria-label="Projectionist Controls"
              className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-[#9F1239]/25 hover:bg-[#9F1239]/40 border border-[#BE123C]/45 text-[#F7F3EA] inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 active:scale-95 transition-all"
            >
              <Settings className="w-4 h-4 text-[#F5D061]" />
              <span className="hidden lg:inline text-xs font-semibold">Host</span>
            </button>
          )}
        </div>
      </header>

      {/* Transient Screening Notice / Copy Banner */}
      {(copiedBanner || roomNotice) && (
        <div className="px-4 py-2 bg-[#1a130b] border-b border-[#D4AF37]/30 text-xs text-[#F5D061] flex items-center justify-between gap-2 shrink-0">
          <span className="font-medium truncate">{copiedBanner || roomNotice}</span>
          {roomNotice && !copiedBanner && (
            <button
              type="button"
              onClick={clearRoomNotice}
              className="text-[#D4AF37] hover:text-[#F7F3EA] p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Main Auditorium Split: Central Screening Stage + Side Cinema Lounge */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Screening Stage & Auditorium Seating */}
        <div
          className={`relative flex-1 min-w-0 flex flex-col overflow-y-auto transition-colors duration-300 ${
            lightsDimmed ? 'bg-[#050306]' : 'bg-[#0d0a10]'
          }`}
        >
          {/* Ambient Crimson Velvet Side Curtain Glow */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-0 top-0 h-[420px] transition-opacity duration-500 ${
              lightsDimmed ? 'opacity-100' : 'opacity-40'
            }`}
          >
            <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#3a0716]/45 via-[#22050d]/15 to-transparent" />
            <div className="absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[#3a0716]/45 via-[#22050d]/15 to-transparent" />
            <div className="absolute top-6 left-1/2 -translate-x-1/2 w-3/4 h-44 bg-[#D4AF37]/[0.06] blur-3xl rounded-full" />
          </div>

          {/* Unified YouTube Search + Indian Cinema Catalog + Link Projector */}
          <div className="relative z-10 px-3 sm:px-6 pt-3.5 pb-2.5 shrink-0 space-y-2.5">
            <form onSubmit={handleLoadYouTubeUrl} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                {extractYouTubeVideoId(videoUrlInput) ? (
                  <Link2 className="w-4 h-4 text-[#D4AF37] absolute left-3.5 top-1/2 -translate-y-1/2" />
                ) : (
                  <Search className="w-4 h-4 text-[#A89F94] absolute left-3.5 top-1/2 -translate-y-1/2" />
                )}
                <input
                  type="text"
                  value={videoUrlInput}
                  disabled={!canControlPlayback || changingVideo}
                  onChange={(e) => {
                    setVideoUrlInput(e.target.value);
                    if (videoChangeError) setVideoChangeError(null);
                  }}
                  placeholder={
                    canControlPlayback
                      ? 'Search YouTube movies & videos, or paste any YouTube link...'
                      : 'Only the host can cue a new feature right now'
                  }
                  className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-xl bg-[#0e0b10] border border-white/[0.1] focus:border-[#D4AF37]/65 text-xs sm:text-sm text-[#F7F3EA] placeholder:text-[#7D756B] focus:outline-none disabled:opacity-55"
                />
              </div>

              {canControlPlayback && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="submit"
                    disabled={!videoUrlInput.trim() || changingVideo}
                    className="min-h-[42px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-xs font-bold text-[#140E05] whitespace-nowrap shrink-0 disabled:opacity-45 inline-flex items-center gap-1.5 transition-colors"
                  >
                    {changingVideo ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : extractYouTubeVideoId(videoUrlInput) ? (
                      <Film className="w-3.5 h-3.5" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    <span>{extractYouTubeVideoId(videoUrlInput) ? 'Project' : 'Search'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!projectorDrawerOpen) {
                        setProjectorPickerTab('indian');
                      }
                      setProjectorDrawerOpen((o) => !o);
                    }}
                    className={`min-h-[42px] px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      projectorDrawerOpen
                        ? 'bg-[#9F1239]/30 border-[#BE123C]/50 text-[#F7F3EA]'
                        : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-[#F7F3EA]'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>{projectorDrawerOpen ? 'Close Catalog' : 'Indian Movies'}</span>
                  </button>
                </div>
              )}
            </form>

            {videoChangeError && (
              <p className="text-[11px] text-rose-400 px-1">{videoChangeError}</p>
            )}

            {projectorDrawerOpen && canControlPlayback && (
              <div className="rounded-2xl bg-[#0e0b10] border border-[#D4AF37]/25 p-3.5 shadow-2xl shadow-black/70 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-editorial text-sm sm:text-base font-bold text-[#F7F3EA]">
                      Cinema Feature Library &amp; YouTube Search
                    </h3>
                    <p className="text-[11px] text-[#A89F94]">
                      Pick an official Indian movie or search any YouTube video to watch together
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setProjectorDrawerOpen(false)}
                    aria-label="Close cinema feature catalog"
                    className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#A89F94] hover:text-[#F7F3EA] shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <WatchPartyFeaturePicker
                  mode="room"
                  initialTab={projectorPickerTab}
                  selectedVideoId={activeRoom.currentVideo?.videoId || null}
                  busyVideoId={busyPickVideoId}
                  disabled={!canControlPlayback || changingVideo}
                  externalSearchRequest={externalSearchRequest}
                  onSelectVideo={handleSelectFeatureFromPicker}
                />
              </div>
            )}
          </div>

          {/* Proscenium Cinema Screen Viewport */}
          <div className="relative z-10 px-3 sm:px-6 shrink-0">
            <div
              className={`relative w-full aspect-video max-h-[58dvh] lg:max-h-[65dvh] bg-black rounded-2xl overflow-hidden border transition-all duration-300 ${
                lightsDimmed
                  ? 'border-[#D4AF37]/30 shadow-[0_24px_70px_-15px_rgba(212,175,55,0.16),0_20px_50px_rgba(0,0,0,0.92)]'
                  : 'border-white/15 shadow-2xl shadow-black/75'
              }`}
            >
              {/* Subtle Crimson Velvet Side Stage Drapes Framing Screen Edges */}
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute inset-y-0 left-0 w-3 bg-gradient-to-r from-[#4c0519]/80 via-[#881337]/25 to-transparent z-10"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none hidden sm:block absolute inset-y-0 right-0 w-3 bg-gradient-to-l from-[#4c0519]/80 via-[#881337]/25 to-transparent z-10"
              />

              {activeRoom.currentVideo ? (
                <>
                  {/* Isolated DOM mount for YouTube IFrame API */}
                  <div ref={ytHostWrapRef} className="w-full h-full" />

                  {/* Loading Overlay */}
                  {ytLoading && !ytError && (
                    <div className="pointer-events-none absolute inset-0 bg-black/55 flex flex-col items-center justify-center gap-2 z-10">
                      <Loader2 className="w-8 h-8 animate-spin text-[#D4AF37]" />
                      <span className="text-xs font-semibold text-[#F7F3EA]">
                        Syncing theater projector...
                      </span>
                    </div>
                  )}

                  {/* Unavailable / Error Overlay */}
                  {ytError && (
                    <div className="absolute inset-0 bg-[#09060b]/95 flex flex-col items-center justify-center p-6 text-center gap-3 z-20">
                      <ShieldAlert className="w-10 h-10 text-rose-400" />
                      <div className="space-y-1 max-w-md">
                        <h3 className="font-editorial text-lg font-bold text-[#F7F3EA]">
                          Feature Unavailable in Screen Player
                        </h3>
                        <p className="text-xs text-[#A89F94] leading-relaxed">{ytError}</p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => applyServerStateToPlayer(true)}
                          className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-xs font-bold text-[#140E05] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Retry Sync</span>
                        </button>
                        <a
                          href={`https://www.youtube.com/watch?v=${encodeURIComponent(
                            activeRoom.currentVideo.videoId
                          )}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[40px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-[#F7F3EA] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Open on YouTube</span>
                        </a>
                      </div>
                    </div>
                  )}

                  {/* Autoplay Browser Gesture Banner */}
                  {autoplayBlocked && !ytError && (
                    <button
                      type="button"
                      onClick={() => {
                        setAutoplayBlocked(false);
                        applyServerStateToPlayer(false);
                        try {
                          ytPlayerRef.current?.playVideo();
                        } catch {
                          // Ignore
                        }
                      }}
                      className="absolute top-4 left-1/2 -translate-x-1/2 z-20 px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#140E05] text-xs font-bold shadow-xl flex items-center gap-2 whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Tap to sync &amp; start screening</span>
                    </button>
                  )}
                </>
              ) : (
                <div className="relative w-full h-full bg-[#09060b] flex flex-col items-center justify-end p-6 sm:p-8 text-center">
                  {!curtainImgFailed ? (
                    <img
                      src={cinemaCurtainImg}
                      alt="Crimson theater curtains framing cinema screen"
                      onError={() => setCurtainImgFailed(true)}
                      className="absolute inset-0 w-full h-full object-cover opacity-80"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-br from-[#2d0612] via-[#09060b] to-[#1a0d05]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060407] via-[#060407]/45 to-black/25" />

                  <div className="relative z-10 max-w-md space-y-2.5 pb-1">
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F5D061]">
                      <Film className="w-3.5 h-3.5" />
                      <span>Curtains Drawn</span>
                    </div>
                    <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[#F7F3EA] leading-tight">
                      {canControlPlayback
                        ? 'Pick an Indian movie or search YouTube to project'
                        : 'Waiting for the host to cue the feature...'}
                    </h2>
                    <p className="text-xs text-[#C7BEB2] leading-relaxed">
                      Browse curated official Indian full movies, search YouTube directly, or paste
                      any link above for synchronized playback.
                    </p>
                    {canControlPlayback && (
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setProjectorPickerTab('indian');
                            setProjectorDrawerOpen(true);
                          }}
                          className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#140E05] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-lg"
                        >
                          <Film className="w-3.5 h-3.5" />
                          <span>Browse Indian Movies</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setProjectorPickerTab('search');
                            setProjectorDrawerOpen(true);
                          }}
                          className="min-h-[40px] px-4 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-[#F7F3EA] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        >
                          <Search className="w-3.5 h-3.5 text-[#D4AF37]" />
                          <span>Search YouTube</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Non-blocking Floating Animated Live Reactions Stage Overlay */}
              <LiveReactionOverlay bursts={recentReactions} theme="cinema" />
            </div>
          </div>

          {/* Projector Console, Feature Info & Auditorium Seating Row */}
          <div className="relative z-10 px-3 sm:px-6 py-3.5 space-y-3.5 shrink-0">
            {/* Projector Transport Deck */}
            <div className="rounded-2xl bg-[#0e0b10] border border-[#D4AF37]/20 p-3.5 space-y-3 shadow-lg shadow-black/40">
              {activeRoom.currentVideo && (
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    disabled={!canControlPlayback}
                    onClick={handlePlayPauseClick}
                    title={
                      canControlPlayback
                        ? activeRoom.playback.isPlaying
                          ? 'Pause for entire hall'
                          : 'Play for entire hall'
                        : 'Only host can control playback'
                    }
                    className="w-10 h-10 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#140E05] flex items-center justify-center shrink-0 disabled:opacity-45 active:scale-95 transition-all"
                  >
                    {activeRoom.playback.isPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    )}
                  </button>

                  <span className="text-[11px] font-mono-num tabular-nums text-[#F7F3EA] w-11 text-right shrink-0">
                    {formatMediaTimestamp(displayedTimeSec, false)}
                  </span>

                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, Math.floor(localDurationSec || 100))}
                    value={Math.min(
                      Math.max(0, Math.floor(displayedTimeSec)),
                      Math.max(1, Math.floor(localDurationSec || 100))
                    )}
                    disabled={!canControlPlayback || localDurationSec <= 0}
                    onMouseDown={() => setIsSeeking(true)}
                    onTouchStart={() => setIsSeeking(true)}
                    onChange={(e) => {
                      setIsSeeking(true);
                      setSeekDraftSec(Number(e.target.value));
                    }}
                    onMouseUp={(e) =>
                      handleSeekCommit(Number((e.target as HTMLInputElement).value))
                    }
                    onTouchEnd={(e) =>
                      handleSeekCommit(Number((e.target as HTMLInputElement).value))
                    }
                    onKeyUp={(e) =>
                      handleSeekCommit(Number((e.target as HTMLInputElement).value))
                    }
                    aria-label="Seek synchronized screening position"
                    className="flex-1 accent-[#D4AF37] h-1.5 bg-white/15 rounded-full cursor-pointer disabled:opacity-50"
                  />

                  <span className="text-[11px] font-mono-num tabular-nums text-[#A89F94] w-11 shrink-0">
                    {localDurationSec > 0
                      ? formatMediaTimestamp(localDurationSec, false)
                      : '--:--'}
                  </span>

                  {/* Local Sound Volume */}
                  <div className="hidden sm:flex items-center gap-1.5 pl-2 border-l border-white/10">
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={muted ? 'Unmute feature' : 'Mute feature'}
                      className="p-2 rounded-lg text-[#D6CFC4] hover:text-[#F7F3EA] hover:bg-white/[0.08]"
                    >
                      {muted || volume === 0 ? (
                        <VolumeX className="w-4 h-4 text-rose-400" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-[#D4AF37]" />
                      )}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={muted ? 0 : volume}
                      onChange={(e) => handleVolumeChange(Number(e.target.value))}
                      aria-label="Local volume"
                      className="w-16 accent-[#D4AF37] h-1.5 cursor-pointer"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      requestSync();
                      applyServerStateToPlayer(false);
                      flashBanner('Resynced with projector clock!');
                    }}
                    title="Resync playback with hall"
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-semibold text-emerald-300 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span className="hidden sm:inline">Sync</span>
                  </button>
                </div>
              )}

              {/* Feature Credits & Quick 1-Tap Audience Reactions */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                {activeRoom.currentVideo ? (
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      src={activeRoom.currentVideo.thumbnail}
                      alt=""
                      className="w-14 h-9 rounded-lg object-cover border border-[#D4AF37]/25 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-[#F7F3EA] truncate">
                        {activeRoom.currentVideo.title}
                      </div>
                      <div className="text-[11px] text-[#A89F94] truncate">
                        {activeRoom.currentVideo.channel} · Queued by{' '}
                        {activeRoom.currentVideo.setByName} ·{' '}
                        <span className="text-[#F5D061]">
                          {canControlPlayback ? 'Shared controls' : 'Host-only projector'}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[#A89F94]">
                    {canControlPlayback
                      ? 'Queue any YouTube feature above to begin the screening'
                      : 'Host controls the projector for this screening'}
                  </div>
                )}

                {/* Interactive Combo Reactions & Crowd Vibe Counter */}
                <LiveReactionDock
                  emojis={WATCH_PARTY_LIVE_REACTIONS}
                  recentBursts={recentReactions}
                  onReact={sendLiveReaction}
                  theme="cinema"
                />
              </div>
            </div>

            {/* Interactive Velvet Auditorium Seating Strip */}
            <div className="rounded-2xl bg-[#0e0b10] border border-white/[0.07] px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D4AF37]">
                  <Armchair className="w-3.5 h-3.5" />
                  <span>Audience Seating</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSideTab('participants');
                    setMobilePanelOpen(true);
                  }}
                  className="text-[11px] font-medium text-[#A89F94] hover:text-[#F7F3EA] font-mono-num tabular-nums whitespace-nowrap shrink-0"
                >
                  {onlineCount} active · {activeRoom.participants.length}/{activeRoom.maxParticipants}{' '}
                  seats
                </button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {sortedParticipants.map((p) => {
                  const isSelf = p.id === currentUser.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSideTab('participants');
                        setMobilePanelOpen(true);
                      }}
                      title={`${p.display_name}${p.isHost ? ' (Host)' : ''}`}
                      className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-xl border text-left shrink-0 transition-colors ${
                        p.isHost
                          ? 'bg-[#D4AF37]/10 border-[#D4AF37]/30 hover:border-[#D4AF37]/55'
                          : 'bg-[#151118] border-white/[0.07] hover:border-white/20'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <img
                          src={p.avatar_url || getUserAvatarFallback(p.handle)}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-6 h-6 rounded-full object-cover border border-white/15"
                        />
                        <span
                          className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-[#0e0b10] ${
                            p.online ? 'bg-emerald-400' : 'bg-zinc-600'
                          }`}
                        />
                      </div>
                      <span className="text-[11px] font-medium text-[#F7F3EA] max-w-[90px] truncate">
                        {p.display_name.split(' ')[0]}
                        {isSelf ? ' (You)' : ''}
                      </span>
                      {p.isHost && <Crown className="w-3 h-3 text-[#F5D061] shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mobile Collapsible Lounge Toggle */}
            <div className="lg:hidden flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSideTab('chat');
                    setMobilePanelOpen(true);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border whitespace-nowrap shrink-0 ${
                    sideTab === 'chat' && mobilePanelOpen
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37]/45 text-[#F7F3EA]'
                      : 'bg-[#0e0b10] border-white/10 text-[#A89F94]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Auditorium Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSideTab('participants');
                    setMobilePanelOpen(true);
                  }}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 border whitespace-nowrap shrink-0 ${
                    sideTab === 'participants' && mobilePanelOpen
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37]/45 text-[#F7F3EA]'
                      : 'bg-[#0e0b10] border-white/10 text-[#A89F94]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Audience ({activeRoom.participants.length})</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => setMobilePanelOpen((o) => !o)}
                className="min-h-[44px] px-3.5 rounded-xl bg-white/[0.05] border border-white/10 text-xs font-semibold text-[#D6CFC4] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                {mobilePanelOpen ? (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Hide</span>
                  </>
                ) : (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    <span>Open Lounge</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Right Side Cinema Lounge (Desktop always open, Mobile collapsible) */}
        <aside
          className={`${
            mobilePanelOpen ? 'flex' : 'hidden lg:flex'
          } w-full lg:w-[375px] xl:w-[405px] h-[44dvh] lg:h-full shrink-0 bg-[#09060b] border-t lg:border-t-0 lg:border-l border-white/[0.08] flex-col overflow-hidden`}
        >
          {/* Desktop Lounge Tabs */}
          <div className="hidden lg:grid grid-cols-2 p-2 gap-1.5 border-b border-white/[0.08] shrink-0">
            <button
              type="button"
              onClick={() => setSideTab('chat')}
              className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                sideTab === 'chat'
                  ? 'bg-[#D4AF37]/15 text-[#F7F3EA] border border-[#D4AF37]/40'
                  : 'text-[#A89F94] hover:text-[#F7F3EA] hover:bg-white/[0.04]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Auditorium Chat</span>
            </button>
            <button
              type="button"
              onClick={() => setSideTab('participants')}
              className={`min-h-[40px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                sideTab === 'participants'
                  ? 'bg-[#D4AF37]/15 text-[#F7F3EA] border border-[#D4AF37]/40'
                  : 'text-[#A89F94] hover:text-[#F7F3EA] hover:bg-white/[0.04]'
              }`}
            >
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              <span>Audience ({activeRoom.participants.length})</span>
            </button>
          </div>

          {sideTab === 'chat' ? (
            <>
              {/* Live Auditorium Chat Feed */}
              <div
                ref={chatScrollRef}
                onScroll={handleChatScroll}
                className="relative flex-1 overflow-y-auto px-3 py-3 space-y-2.5"
              >
                {visibleMessages.map((msg) => {
                  if (msg.isSystem) {
                    return (
                      <div key={msg.id} className="text-center py-1">
                        <span className="text-[11px] text-[#8E857B] font-medium">{msg.text}</span>
                      </div>
                    );
                  }

                  const isSelf = msg.senderId === currentUser.id;
                  const isMsgHost = msg.senderId === activeRoom.hostId;
                  const reactionEntries = Object.entries(msg.reactions || {}).filter(
                    ([, uids]) => uids.length > 0
                  );

                  return (
                    <div
                      key={msg.id}
                      className="group rounded-2xl bg-[#130f16] hover:bg-[#18131d] border border-white/[0.06] p-2.5 space-y-1.5 transition-colors"
                    >
                      {msg.replyTo && (
                        <div className="px-2.5 py-1.5 rounded-lg bg-[#09070b] border border-white/[0.08] text-[11px] text-[#A89F94] truncate">
                          <span className="font-semibold text-[#F5D061]">
                            {msg.replyTo.senderName}:
                          </span>{' '}
                          {msg.replyTo.text}
                        </div>
                      )}

                      <div className="flex items-start gap-2.5">
                        <img
                          src={msg.senderAvatar || getUserAvatarFallback(msg.senderHandle)}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5 border border-white/10"
                        />

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-xs font-semibold text-[#F7F3EA] truncate">
                                {msg.senderName}
                              </span>
                              {msg.senderVerified && (
                                <VerificationBadge tier="verified" size="xs" />
                              )}
                              {isMsgHost && (
                                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#F5D061] shrink-0">
                                  Host
                                </span>
                              )}
                              <span className="text-[10px] text-[#7D756B] font-mono-num shrink-0">
                                {new Date(msg.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>

                            <div className="flex items-center gap-0.5 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setReactPickerMsgId((curr) => (curr === msg.id ? null : msg.id))
                                }
                                title="React to message"
                                className="p-1.5 rounded-lg text-[#A89F94] hover:text-[#F7F3EA] hover:bg-white/10"
                              >
                                <SmilePlus className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyTo(msg);
                                  window.setTimeout(() => chatInputRef.current?.focus(), 0);
                                }}
                                title="Reply"
                                className="p-1.5 rounded-lg text-[#A89F94] hover:text-[#F7F3EA] hover:bg-white/10"
                              >
                                <Reply className="w-3.5 h-3.5" />
                              </button>
                              {!isSelf && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReportTarget({
                                        targetType: 'message',
                                        targetId: msg.id,
                                        reportedUserId: msg.senderId,
                                        reportedHandle: msg.senderHandle,
                                        reportedName: msg.senderName,
                                        contentPreview: msg.text,
                                      })
                                    }
                                    title="Report message"
                                    className="p-1.5 rounded-lg text-[#A89F94] hover:text-rose-400 hover:bg-rose-500/10"
                                  >
                                    <Flag className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void toggleBlockUser(msg.senderId)}
                                    title={`Block @${msg.senderHandle}`}
                                    className="p-1.5 rounded-lg text-[#A89F94] hover:text-rose-400 hover:bg-rose-500/10"
                                  >
                                    <Ban className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-[#E3DDD4] leading-relaxed break-words mt-0.5">
                            {renderFormattedChatText(msg.text, participantHandles)}
                          </p>

                          {reactionEntries.length > 0 && (
                            <div className="flex flex-wrap gap-1 pt-1.5">
                              {reactionEntries.map(([emoji, uids]) => {
                                const reacted = uids.includes(currentUser.id);
                                return (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => toggleChatReaction(msg.id, emoji)}
                                    className={`px-2 py-0.5 rounded-lg text-[11px] inline-flex items-center gap-1 border transition-colors ${
                                      reacted
                                        ? 'bg-[#D4AF37]/20 border-[#D4AF37]/50 text-[#F7F3EA]'
                                        : 'bg-[#09070b] border-white/10 text-[#C7BEB2] hover:bg-white/10'
                                    }`}
                                  >
                                    <AnimatedEmoji emoji={emoji} size="xs" />
                                    <span className="font-mono-num text-[10px]">{uids.length}</span>
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {reactPickerMsgId === msg.id && (
                            <div className="flex items-center gap-1 pt-1.5">
                              {WATCH_PARTY_CHAT_REACTIONS.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => {
                                    toggleChatReaction(msg.id, emoji);
                                    setReactPickerMsgId(null);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-[#09070b] hover:bg-[#D4AF37]/20 border border-white/10 text-sm"
                                >
                                  <AnimatedEmoji emoji={emoji} size="sm" />
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                {showJumpLatest && (
                  <button
                    type="button"
                    onClick={() => {
                      if (chatScrollRef.current) {
                        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
                        isNearBottomRef.current = true;
                        setShowJumpLatest(false);
                      }
                    }}
                    className="sticky bottom-2 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-xl bg-[#D4AF37] text-[#140E05] text-[11px] font-bold shadow-lg whitespace-nowrap"
                  >
                    Jump to latest ↓
                  </button>
                )}
              </div>

              {/* Reply Preview + @mention Autocomplete + Chat Composer */}
              <div className="p-3 border-t border-white/[0.08] bg-[#0e0b10] space-y-2 shrink-0 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                {mentionSuggestions.length > 0 && (
                  <div className="rounded-xl bg-[#151118] border border-white/10 p-1 space-y-0.5 max-h-36 overflow-y-auto">
                    {mentionSuggestions.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handleInsertMention(p)}
                        className="w-full px-2.5 py-1.5 rounded-lg hover:bg-white/10 flex items-center gap-2 text-left text-xs"
                      >
                        <img
                          src={p.avatar_url || getUserAvatarFallback(p.handle)}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-5 h-5 rounded-full object-cover"
                        />
                        <span className="font-semibold text-[#F7F3EA] truncate">
                          {p.display_name}
                        </span>
                        <span className="text-[#A89F94] truncate">@{p.handle}</span>
                      </button>
                    ))}
                  </div>
                )}

                {replyTo && (
                  <div className="px-3 py-1.5 rounded-xl bg-[#151118] border border-[#D4AF37]/30 flex items-center justify-between gap-2 text-[11px]">
                    <div className="min-w-0 truncate text-[#C7BEB2]">
                      Replying to <b className="text-[#F5D061]">{replyTo.senderName}</b>:{' '}
                      {replyTo.text}
                    </div>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      aria-label="Cancel reply"
                      className="text-[#A89F94] hover:text-[#F7F3EA] p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {chatError && <p className="text-[11px] text-rose-400 px-1">{chatError}</p>}

                <form onSubmit={handleSendChat} className="flex items-center gap-2">
                  <input
                    ref={chatInputRef}
                    type="text"
                    value={chatText}
                    onChange={(e) => handleChatInputChange(e.target.value)}
                    maxLength={600}
                    placeholder="Whisper in the hall or @mention..."
                    className="flex-1 min-w-0 min-h-[42px] px-3.5 py-2 rounded-xl bg-[#151118] border border-white/[0.1] focus:border-[#D4AF37]/65 text-xs text-[#F7F3EA] placeholder:text-[#7D756B] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!chatText.trim() || sendingChat}
                    aria-label="Send message"
                    className="min-w-[42px] min-h-[42px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#140E05] flex items-center justify-center shrink-0 disabled:opacity-45 transition-colors"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </>
          ) : (
            /* Audience Roster Panel */
            <div className="flex-1 overflow-y-auto p-3 space-y-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <div className="flex items-center justify-between px-1 pb-1">
                <span className="text-xs font-semibold text-[#D6CFC4]">
                  Seated ({activeRoom.participants.length}/{activeRoom.maxParticipants})
                </span>
                <span className="text-[11px] text-emerald-400 font-mono-num tabular-nums">
                  {onlineCount} online
                </span>
              </div>

              {sortedParticipants.map((p) => {
                const isSelf = p.id === currentUser.id;
                const isBlocked = blockedSet.has(p.id);
                return (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-2xl bg-[#130f16] border border-white/[0.07] flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative shrink-0">
                        <img
                          src={p.avatar_url || getUserAvatarFallback(p.handle)}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover border border-white/15"
                        />
                        <span
                          title={p.online ? 'Online' : 'Offline'}
                          className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#09060b] ${
                            p.online ? 'bg-emerald-400' : 'bg-zinc-600'
                          }`}
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#F7F3EA] truncate flex items-center gap-1.5">
                          <span className="truncate">
                            {p.display_name}
                            {isSelf ? ' (You)' : ''}
                          </span>
                          {p.is_verified && <VerificationBadge tier="verified" size="xs" />}
                          {p.isHost && (
                            <span className="inline-flex items-center gap-0.5 text-[#F5D061] text-[10px] font-semibold uppercase tracking-wider shrink-0">
                              <Crown className="w-2.5 h-2.5" />
                              Host
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#A89F94] truncate">
                          @{p.handle} · {p.online ? 'Seated' : 'Reconnecting'}
                        </div>
                      </div>
                    </div>

                    {!isSelf && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setReportTarget({
                              targetType: 'user',
                              targetId: p.id,
                              reportedUserId: p.id,
                              reportedHandle: p.handle,
                              reportedName: p.display_name,
                            })
                          }
                          title={`Report @${p.handle}`}
                          className="p-2 rounded-xl bg-white/[0.04] hover:bg-rose-500/15 text-[#A89F94] hover:text-rose-400"
                        >
                          <Flag className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => void toggleBlockUser(p.id)}
                          title={isBlocked ? `Unblock @${p.handle}` : `Block @${p.handle}`}
                          className={`p-2 rounded-xl ${
                            isBlocked
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-white/[0.04] hover:bg-rose-500/15 text-[#A89F94] hover:text-rose-400'
                          }`}
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>

                        {isHost && !p.isHost && (
                          <button
                            type="button"
                            onClick={() => void kickParticipant(p.id)}
                            title={`Remove @${p.handle} from screening`}
                            className="p-2 rounded-xl bg-[#9F1239]/25 hover:bg-[#BE123C]/40 text-rose-200"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {isHost && (
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={closingRoom}
                    onClick={async () => {
                      setClosingRoom(true);
                      await closeRoom();
                      setClosingRoom(false);
                    }}
                    className="w-full min-h-[42px] rounded-xl bg-[#9F1239]/25 hover:bg-[#BE123C]/35 border border-[#BE123C]/45 text-xs font-bold text-rose-200 inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{closingRoom ? 'Closing Hall...' : 'Close Screening Hall'}</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Send Screening Tickets Modal */}
      {inviteModalOpen && (
        <div
          onClick={() => setInviteModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0e0b10] border border-[#D4AF37]/25 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[85dvh] flex flex-col shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-editorial text-lg font-bold text-[#F7F3EA]">
                  Send Screening Tickets
                </h2>
                <p className="text-xs text-[#A89F94] font-mono-num">
                  Hall #{activeRoom.code} · Sends Tashaan alert &amp; chat ticket
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInviteModalOpen(false)}
                className="p-2 rounded-xl bg-white/[0.06] text-[#A89F94] hover:text-[#F7F3EA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Target Switcher: Friends (Alert + DM) vs Chats & Groups */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#151118] border border-white/[0.08] gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setInviteModalTab('friends');
                  setInviteFeedback(null);
                }}
                className={`min-h-[36px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  inviteModalTab === 'friends'
                    ? 'bg-[#D4AF37] text-[#140E05] font-bold'
                    : 'text-[#A89F94] hover:text-[#F7F3EA]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Friends</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setInviteModalTab('chats');
                  setInviteFeedback(null);
                }}
                className={`min-h-[36px] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors ${
                  inviteModalTab === 'chats'
                    ? 'bg-[#D4AF37] text-[#140E05] font-bold'
                    : 'text-[#A89F94] hover:text-[#F7F3EA]'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Chats &amp; Groups</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7D756B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={inviteSearch}
                onChange={(e) => setInviteSearch(e.target.value)}
                placeholder={
                  inviteModalTab === 'friends'
                    ? 'Search Tashaan friends...'
                    : 'Search chats & groups...'
                }
                className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#151118] border border-white/10 text-xs text-[#F7F3EA] placeholder:text-[#7D756B] focus:outline-none focus:border-[#D4AF37]/60"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 min-h-[160px] pr-1">
              {inviteModalTab === 'friends' ? (
                inviteCandidates.length === 0 ? (
                  <div className="text-center text-xs text-[#8E857B] py-8">
                    No more friends to invite — share the ticket link directly.
                  </div>
                ) : (
                  inviteCandidates.slice(0, 30).map((u) => {
                    const selected = selectedInviteIds.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() =>
                          setSelectedInviteIds((prev) =>
                            prev.includes(u.id) ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                          )
                        }
                        className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2.5 text-left ${
                          selected
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37]/50'
                            : 'bg-[#151118] border-white/[0.08] hover:bg-white/[0.04]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={u.avatar_url || getUserAvatarFallback(u.handle)}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#F7F3EA] truncate flex items-center gap-1">
                              <span className="truncate">{u.display_name}</span>
                              <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                            </div>
                            <div className="text-[11px] text-[#A89F94] truncate">
                              @{u.handle} · Alert + DM ticket
                            </div>
                          </div>
                        </div>
                        <span
                          className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 ${
                            selected
                              ? 'bg-[#D4AF37] border-[#D4AF37] text-[#140E05]'
                              : 'border-white/15'
                          }`}
                        >
                          {selected && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })
                )
              ) : inviteChatCandidates.length === 0 ? (
                <div className="text-center text-xs text-[#8E857B] py-8">
                  No matching chats or groups found.
                </div>
              ) : (
                inviteChatCandidates.slice(0, 30).map((c) => {
                  const selected = selectedChatIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() =>
                        setSelectedChatIds((prev) =>
                          prev.includes(c.id) ? prev.filter((id) => id !== c.id) : [...prev, c.id]
                        )
                      }
                      className={`w-full p-2.5 rounded-xl border flex items-center justify-between gap-2.5 text-left ${
                        selected
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37]/50'
                          : 'bg-[#151118] border-white/[0.08] hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={c.avatar}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F7F3EA] truncate flex items-center gap-1.5">
                            <span className="truncate">{c.title}</span>
                            {c.isGroup && (
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#D4AF37] shrink-0">
                                Group
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#A89F94] truncate">{c.subtitle}</div>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#D4AF37] border-[#D4AF37] text-[#140E05]'
                            : 'border-white/15'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            {inviteFeedback && (
              <div className="text-xs text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-xl px-3 py-2 text-center font-semibold">
                {inviteFeedback}
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleCopyInviteLink()}
                className="min-h-[44px] px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-[#F7F3EA] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Copy className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Copy Link</span>
              </button>
              <button
                type="button"
                disabled={
                  sendingInvites ||
                  (inviteModalTab === 'friends'
                    ? selectedInviteIds.length === 0
                    : selectedChatIds.length === 0)
                }
                onClick={() => void handleSendInvites()}
                className="flex-1 min-h-[44px] rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-xs font-bold text-[#140E05] disabled:opacity-45 whitespace-nowrap"
              >
                {sendingInvites
                  ? 'Sending Tickets...'
                  : inviteModalTab === 'friends'
                    ? `Send Ticket (${selectedInviteIds.length})`
                    : `Share in Chats (${selectedChatIds.length})`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Projectionist / Host Controls Modal */}
      {settingsModalOpen && isHost && (
        <div
          onClick={() => setSettingsModalOpen(false)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#0e0b10] border border-[#D4AF37]/25 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
              <div className="flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#F5D061]" />
                <h2 className="font-editorial text-lg font-bold text-[#F7F3EA]">
                  Projectionist Controls
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSettingsModalOpen(false)}
                className="p-2 rounded-xl bg-white/[0.06] text-[#A89F94] hover:text-[#F7F3EA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-[#D6CFC4]">
                  Screening Marquee Title
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={editRoomName}
                    onChange={(e) => setEditRoomName(e.target.value)}
                    maxLength={80}
                    className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#151118] border border-white/10 text-xs text-[#F7F3EA] focus:outline-none focus:border-[#D4AF37]/60"
                  />
                  <button
                    type="button"
                    disabled={savingSettings || editRoomName.trim().length < 2}
                    onClick={async () => {
                      setSavingSettings(true);
                      await updateRoomSettings({ name: editRoomName.trim() });
                      setSavingSettings(false);
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-xs font-bold text-[#140E05] whitespace-nowrap shrink-0"
                  >
                    Save
                  </button>
                </div>
              </div>

              <label className="flex items-start justify-between gap-3 p-3.5 rounded-2xl bg-[#151118] border border-white/[0.08] cursor-pointer">
                <div className="flex items-start gap-2.5">
                  <Sliders className="w-4 h-4 text-[#D4AF37] mt-0.5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold text-[#F7F3EA]">
                      Shared Projector Controls
                    </div>
                    <div className="text-[11px] text-[#A89F94]">
                      Allow guests to play, pause, seek, and change videos
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={activeRoom.allowParticipantControl}
                  onChange={(e) =>
                    void updateRoomSettings({ allowParticipantControl: e.target.checked })
                  }
                  className="mt-1 accent-[#D4AF37] w-4 h-4"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void updateRoomSettings({ visibility: 'public' })}
                  className={`min-h-[42px] p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    activeRoom.visibility === 'public'
                      ? 'bg-[#D4AF37]/15 border-[#D4AF37]/50 text-[#F5D061]'
                      : 'bg-[#151118] border-white/10 text-[#A89F94]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>Open Premiere</span>
                </button>
                <button
                  type="button"
                  onClick={() => void updateRoomSettings({ visibility: 'private' })}
                  className={`min-h-[42px] p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    activeRoom.visibility === 'private'
                      ? 'bg-[#9F1239]/25 border-[#BE123C]/50 text-[#F7F3EA]'
                      : 'bg-[#151118] border-white/10 text-[#A89F94]'
                  }`}
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Private Suite</span>
                </button>
              </div>
            </div>

            <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setSettingsModalOpen(false);
                  leaveRoom();
                }}
                className="min-h-[42px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-[#D6CFC4] whitespace-nowrap"
              >
                Leave Auditorium
              </button>
              <button
                type="button"
                disabled={closingRoom}
                onClick={async () => {
                  setClosingRoom(true);
                  const ok = await closeRoom();
                  setClosingRoom(false);
                  if (ok) setSettingsModalOpen(false);
                }}
                className="min-h-[42px] px-4 rounded-xl bg-[#9F1239] hover:bg-[#BE123C] text-xs font-bold text-[#F7F3EA] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{closingRoom ? 'Closing...' : 'Close Screening Hall'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TASHAN Safety Report Modal */}
      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitted={(msg) => flashBanner(msg)}
      />
    </div>
  );
}
