import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Clock,
  EyeOff,
  Flame,
  Gamepad2,
  Hourglass,
  ImagePlus,
  Info,
  LayoutGrid,
  Loader2,
  Megaphone,
  Mic,
  MoreVertical,
  Palette,
  PanelLeft,
  Phone,
  Pin,
  Plus,
  Radio,
  Search,
  Send,
  Settings,
  Smile,
  Sparkles,
  Star,
  Timer,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useCall } from '../../contexts/CallContext';
import { CHAT_THEMES } from '../../lib/constants';
import {
  formatDisappearingDuration,
  getChatDisappearingSeconds,
  isDisappearingSystemMessage,
  isMessageDisappeared,
} from '../../lib/disappearingMessages';
import { getGroupAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';
import {
  getAvatarReactionMood,
  getTagReactionText,
  isAvatarReactionKey,
  isTagReactionKey,
  loadCustomAvatarConfig,
} from '../../services/avatarStickerService';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import { getChatStreakStatus } from '../../services/streakService';
import {
  AppTab,
  Chat,
  ChatAmaQuestion,
  ChatEventData,
  GameData,
  JamPlaylist,
  JamPlaylistShareMeta,
  Message,
  PollData,
} from '../../types';
import { AnswerAmaModal } from '../blinks/AnswerAmaModal';
import { ChatGamesModal } from '../games/ChatGamesModal';
import { GameArenaModal } from '../games/GameArenaModal';
import { ChannelThreadModal } from './ChannelThreadModal';
import { CreateAmaBoxModal } from './CreateAmaBoxModal';
import { CreateEventModal } from './CreateEventModal';
import { CreatePollModal } from './CreatePollModal';
import { ChatMediaLightbox } from './ChatMediaLightbox';
import { DoodleModal } from './DoodleModal';
import { EphemeralViewModal } from './EphemeralViewModal';
import { ExpressiveDrawerTab, ExpressiveMediaDrawer } from './ExpressiveMediaDrawer';
import { ForwardMessageModal } from './ForwardMessageModal';
import { useWatchParty } from '../../contexts/WatchPartyContext';
import { useChatMusicJam } from '../../hooks/useChatMusicJam';
import { parseChatAmaBox } from '../../lib/ama';
import { YouTubeLookupResult } from '../../lib/musicJam';
import { LiveThemeBackground } from './LiveThemeBackground';
import { MessageBubble } from './MessageBubble';
import { MusicJamBar } from './MusicJamBar';
import { JamPickerTab, MusicJamPickerModal } from './MusicJamPickerModal';
import { PunchBoardThreads } from './PunchBoardThreads';
import { classifyReactionEmoji, ReactionEffectKind } from './ReactionBubbleEffects';
import {
  buildReactionBurst,
  ReactionBurstSequence,
  ReactionEffects,
} from './ReactionEffects';
import { ReactionWheelOverlay } from './ReactionWheelOverlay';
import { ScheduleMessageModal } from './ScheduleMessageModal';
import { StreakDetailsModal } from './StreakDetailsModal';
import { VoiceRecorder } from './VoiceRecorder';
import { ReportModal, ReportTarget } from '../modals/ReportModal';
import {
  getChatVerificationTier,
  isChannelCommentMessage,
  isChatAdmin,
  isChatBroadcastMode,
  isOfficialUpdatesThread,
  VerificationBadge,
} from '../common/VerificationBadge';
import { AnimatedEmoji } from '../common/AnimatedEmoji';
import { canUserPostInOfficialThread } from '../../lib/officialAlerts';

interface ChatAreaProps {
  chat: Chat;
  authenticatedEmail?: string;
  onOpenSettings: () => void;
  onViewProfile: (userId: string) => void;
  onOpenSpark?: (sparkId: string) => void;
  onOpenBlink?: (authorId: string, blinkId?: string) => void;
  onOpenNote?: (authorId: string) => void;
  onNavigateTab?: (tab: AppTab) => void;
  searchOpenTrigger?: number;
}

function formatDateDivider(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today';
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatLastSeen(iso?: string): string {
  if (!iso) return 'Offline';
  const diffMin = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (diffMin < 1) return 'Active just now';
  if (diffMin < 60) return `Last seen ${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `Last seen ${diffHrs}h ago`;
  return `Last seen ${new Date(iso).toLocaleDateString()}`;
}

export function ChatArea({
  chat,
  authenticatedEmail,
  onOpenSettings,
  onViewProfile,
  onOpenSpark,
  onOpenBlink,
  onOpenNote,
  onNavigateTab,
  searchOpenTrigger,
}: ChatAreaProps) {
  const {
    currentUser,
    usersById,
    messagesByChat,
    hasMoreMessagesByChat,
    loadChatMessages,
    markChatRead,
    sendMessage,
    editMessage,
    deleteMessage,
    toggleReaction,
    revealHiddenMessage,
    markViewOnceViewed,
    votePoll,
    voteOfficialAlertPoll,
    respondToChatEvent,
    updateGameMove,
    startInChatGame,
    updateChatSettings,
    onlineUserIds,
    typingByChat,
    sendTyping,
    setActiveChatId,
    sidebarCollapsed,
    setSidebarCollapsed,
    showChatDetails,
    setShowChatDetails,
    blockedUsers,
    lastStreakCelebration,
    clearStreakCelebration,
    isMessageStarred,
    toggleStarMessage,
    pendingJumpMessage,
    clearPendingJumpMessage,
    submitChatAmaQuestion,
    markChatAmaQuestionAnswered,
    saveExternalJamPlaylist,
  } = useApp();
  const { startCall, activeCall } = useCall();

  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editingMsg, setEditingMsg] = useState<Message | null>(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState<string | null>(null);

  // Expressive tools & modals
  const [showDrawer, setShowDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<ExpressiveDrawerTab>('emoji');
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement | null>(null);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [showPollModal, setShowPollModal] = useState(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showDoodleModal, setShowDoodleModal] = useState(false);
  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [showGamesModal, setShowGamesModal] = useState(false);
  const [showStreakModal, setShowStreakModal] = useState(false);
  const [streakToastCount, setStreakToastCount] = useState<number | null>(null);
  const [showJamPicker, setShowJamPicker] = useState(false);
  const [jamPickerTab, setJamPickerTab] = useState<JamPickerTab>('add');
  const [jamSaveTrackTarget, setJamSaveTrackTarget] = useState<YouTubeLookupResult | null>(null);
  const [showAmaBoxModal, setShowAmaBoxModal] = useState(false);
  const [answerChatAmaTarget, setAnswerChatAmaTarget] = useState<{
    message: Message;
    question: ChatAmaQuestion;
    prompt: string;
  } | null>(null);
  const musicJam = useChatMusicJam(chat);
  const {
    activeRoom: activeWatchRoom,
    joinRoom: joinWatchPartyRoom,
    openJoinModal: openWatchJoinModal,
  } = useWatchParty();

  const handleShareJamInvite = async (track: YouTubeLookupResult) => {
    if (!currentUser || !canPostInMainFeed) return;
    await sendMessage({
      chatId: chat.id,
      text: `🎧 Music Jam: ${track.title}`,
      type: 'text',
      mediaMeta: {
        cardKind: 'jam_invite',
        jamInvite: {
          videoId: track.videoId,
          title: track.title,
          channel: track.channel,
          thumbnail: track.thumbnail,
          hostId: currentUser.id,
          hostName: currentUser.display_name,
        },
      },
    });
  };

  const handleShareJamPlaylist = async (playlist: JamPlaylist) => {
    if (!currentUser || !canPostInMainFeed || playlist.tracks.length === 0) return;
    const payload: JamPlaylistShareMeta = {
      id: playlist.id,
      name: playlist.name,
      description: playlist.description,
      themeId: playlist.themeId,
      hostId: currentUser.id,
      hostName: currentUser.display_name,
      tracks: playlist.tracks.slice(0, 25),
    };
    await sendMessage({
      chatId: chat.id,
      text: `🎶 Jam Playlist: ${playlist.name} (${playlist.tracks.length} songs)`,
      type: 'text',
      mediaMeta: {
        cardKind: 'jam_playlist',
        jamPlaylist: payload,
      },
    });
  };

  // Composer modes (Spoiler / View-Once)
  const [isHiddenMode, setIsHiddenMode] = useState(false);
  const [hiddenEmoji, setHiddenEmoji] = useState('👀');
  const [isViewOnceMode, setIsViewOnceMode] = useState(false);

  // Overlays
  const [reactionTarget, setReactionTarget] = useState<Message | null>(null);
  const [forwardTarget, setForwardTarget] = useState<Message | null>(null);
  const [ephemeralTarget, setEphemeralTarget] = useState<Message | null>(null);
  const [mediaLightboxMsg, setMediaLightboxMsg] = useState<Message | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [reportToast, setReportToast] = useState('');
  const [threadPostId, setThreadPostId] = useState<string | null>(null);
  const [activeGameMsgId, setActiveGameMsgId] = useState<string | null>(null);
  const [reactionBursts, setReactionBursts] = useState<ReactionBurstSequence[]>([]);
  const [bubblePulses, setBubblePulses] = useState<
    Record<string, { kind: ReactionEffectKind; key: number }>
  >({});
  const [punchBoardMode, setPunchBoardMode] = useState(false);

  // Drag & Drop + Staged photo upload
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [stagedPhoto, setStagedPhoto] = useState<{ file: File; previewUrl: string } | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);

  // Scroll-to-latest FAB state
  const [isScrolledUp, setIsScrolledUp] = useState(false);
  const [unseenBelowCount, setUnseenBelowCount] = useState(0);

  // In-chat message search
  const [inChatSearchOpen, setInChatSearchOpen] = useState(false);
  const [inChatQuery, setInChatQuery] = useState('');
  const [searchStarredOnly, setSearchStarredOnly] = useState(false);
  const [searchMatchIndex, setSearchMatchIndex] = useState(0);

  useEffect(() => {
    if (searchOpenTrigger && searchOpenTrigger > 0) {
      setInChatSearchOpen(true);
      setInChatQuery('');
      setSearchMatchIndex(0);
    }
  }, [searchOpenTrigger]);

  useEffect(() => {
    setShowHeaderMenu(false);
  }, [chat.id]);

  useEffect(() => {
    if (!showHeaderMenu) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(e.target as Node)) {
        setShowHeaderMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowHeaderMenu(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showHeaderMenu]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const prevChatIdRef = useRef<string | null>(null);
  const prevLastMessageIdRef = useRef<string | null>(null);
  const isPrependingRef = useRef<boolean>(false);
  const typingTimeoutRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  const messages = messagesByChat[chat.id] || [];
  const hasMore = Boolean(hasMoreMessagesByChat[chat.id]);
  const isOfficialUpdates = isOfficialUpdatesThread(chat, usersById);
  const isBroadcastMode = isChatBroadcastMode(chat) || isOfficialUpdates;
  const disappearingSec = getChatDisappearingSeconds(chat);
  const isChannelAdmin = isOfficialUpdates
    ? canUserPostInOfficialThread(chat, currentUser, authenticatedEmail)
    : !chat.is_group || isChatAdmin(chat, currentUser?.id);
  const canPostInMainFeed = isOfficialUpdates
    ? isChannelAdmin
    : !isBroadcastMode || isChannelAdmin;
  const theme =
    CHAT_THEMES.find((t) => t.id === chat.theme_id) ||
    CHAT_THEMES.find((t) => t.id === 'y-signature') ||
    CHAT_THEMES[0];

  const { mainMessages, commentsByPostId } = useMemo(() => {
    const commentMap: Record<string, Message[]> = {};
    const primary: Message[] = [];
    for (const msg of messages) {
      if (isMessageDisappeared(msg, nowTick)) continue;
      if (isBroadcastMode && isChannelCommentMessage(msg)) {
        if (!msg.is_deleted && msg.reply_to_id) {
          if (!commentMap[msg.reply_to_id]) commentMap[msg.reply_to_id] = [];
          commentMap[msg.reply_to_id].push(msg);
        }
      } else {
        primary.push(msg);
      }
    }
    return { mainMessages: primary, commentsByPostId: commentMap };
  }, [isBroadcastMode, messages, nowTick]);

  useEffect(() => {
    setPunchBoardMode(chat.theme_id === 'punch-board');
  }, [chat.theme_id]);

  useEffect(() => {
    if (!canPostInMainFeed) {
      setShowToolsMenu(false);
      setShowDrawer(false);
      setRecordingVoice(false);
      setReplyTo(null);
      setEditingMsg(null);
      setIsDraggingOver(false);
    }
  }, [canPostInMainFeed]);

  useEffect(() => {
    prevLastMessageIdRef.current = null;
    isPrependingRef.current = false;
    loadChatMessages(chat.id);
    markChatRead(chat.id);
    setInChatSearchOpen(false);
    setInChatQuery('');
    setSearchStarredOnly(false);
    setSearchMatchIndex(0);
    setThreadPostId(null);
    setIsScrolledUp(false);
    setUnseenBelowCount(0);
    setMediaLightboxMsg(null);
    setStagedPhoto((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  }, [chat.id]);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const ta = composerTextareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(112, ta.scrollHeight)}px`;
  }, [text]);

  // Jump straight to a starred/target message when opened from Settings → Starred Messages
  useEffect(() => {
    if (!pendingJumpMessage || pendingJumpMessage.chatId !== chat.id) return;
    const exists = mainMessages.some((m) => m.id === pendingJumpMessage.messageId);
    if (!exists) return;
    const timer = window.setTimeout(() => {
      handleJumpToMessage(pendingJumpMessage.messageId);
      clearPendingJumpMessage();
    }, 120);
    return () => window.clearTimeout(timer);
  }, [pendingJumpMessage, chat.id, mainMessages, clearPendingJumpMessage]);

  useEffect(() => {
    markChatRead(chat.id);
    const lastMsg = mainMessages[mainMessages.length - 1];
    const lastId = lastMsg?.id ?? null;
    const isNewChat = prevChatIdRef.current !== chat.id;

    if (isPrependingRef.current) {
      prevChatIdRef.current = chat.id;
      prevLastMessageIdRef.current = lastId;
      return;
    }

    const el = messagesContainerRef.current;
    const nearBottom = el ? el.scrollHeight - el.scrollTop - el.clientHeight < 220 : true;
    const isMyNewMessage = Boolean(lastMsg && currentUser && lastMsg.sender_id === currentUser.id);

    if (isNewChat || (lastId && lastId !== prevLastMessageIdRef.current && (nearBottom || isMyNewMessage))) {
      messagesEndRef.current?.scrollIntoView({ behavior: isNewChat ? 'auto' : 'smooth' });
      setUnseenBelowCount(0);
    } else if (!isNewChat && lastId && lastId !== prevLastMessageIdRef.current && !isMyNewMessage) {
      setUnseenBelowCount((c) => c + 1);
    }

    prevChatIdRef.current = chat.id;
    prevLastMessageIdRef.current = lastId;
  }, [mainMessages, chat.id, currentUser?.id]);

  const triggerLoadOlder = async () => {
    if (!hasMore || loadingOlder) return;
    const el = messagesContainerRef.current;
    const prevScrollHeight = el?.scrollHeight || 0;
    const prevScrollTop = el?.scrollTop || 0;
    isPrependingRef.current = true;
    setLoadingOlder(true);
    try {
      await loadChatMessages(chat.id, true);
      window.requestAnimationFrame(() => {
        if (el) {
          el.scrollTop = el.scrollHeight - prevScrollHeight + prevScrollTop;
        }
        isPrependingRef.current = false;
      });
    } catch {
      isPrependingRef.current = false;
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const scrolledAway = distFromBottom > 240;
    setIsScrolledUp(scrolledAway);
    if (!scrolledAway) {
      setUnseenBelowCount(0);
    }
    if (hasMore && !loadingOlder && el.scrollTop <= 72) {
      triggerLoadOlder();
    }
  };

  const scrollToLatest = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    setUnseenBelowCount(0);
    setIsScrolledUp(false);
  };

  const searchMatches = useMemo(() => {
    const q = inChatQuery.trim().toLowerCase();
    if (!q && !searchStarredOnly) return [];
    return mainMessages.filter((m) => {
      if (m.is_deleted) return false;
      if (searchStarredOnly && !isMessageStarred(m.id)) return false;
      if (!q) return true;
      const senderName = (usersById[m.sender_id]?.display_name || '').toLowerCase();
      return (
        (m.text || '').toLowerCase().includes(q) ||
        (m.music_track?.title || '').toLowerCase().includes(q) ||
        (m.music_track?.artist || '').toLowerCase().includes(q) ||
        (m.poll_data?.question || '').toLowerCase().includes(q) ||
        senderName.includes(q)
      );
    });
  }, [inChatQuery, searchStarredOnly, mainMessages, isMessageStarred, usersById]);

  if (!currentUser) return null;

  const otherId = !chat.is_group
    ? chat.participants.find((id) => id !== currentUser.id) || ''
    : '';
  const otherUser = otherId ? usersById[otherId] : null;
  const title = chat.is_group
    ? chat.group_name || 'Group Chat'
    : chat.nicknames?.[otherId] || otherUser?.display_name || 'User';
  const avatar = chat.is_group
    ? chat.group_avatar || getGroupAvatarFallback(title)
    : otherUser?.avatar_url || getUserAvatarFallback(otherUser?.handle || 'user');
  const isOnline = !chat.is_group && (onlineUserIds.has(otherId) || otherUser?.is_online);
  const typingIds = typingByChat[chat.id] || [];
  const pinnedMsg = chat.pinned_message_id
    ? messages.find((m) => m.id === chat.pinned_message_id && !isMessageDisappeared(m, nowTick))
    : null;
  const activeGameMsg = activeGameMsgId
    ? messages.find((m) => m.id === activeGameMsgId) || null
    : null;
  const streakStatus = getChatStreakStatus(chat, currentUser.id);

  useEffect(() => {
    if (!lastStreakCelebration || lastStreakCelebration.chatId !== chat.id) return;
    setStreakToastCount(lastStreakCelebration.count);
    triggerReactionBurst('🔥');
    clearStreakCelebration();
    const timer = window.setTimeout(() => setStreakToastCount(null), 4000);
    return () => window.clearTimeout(timer);
  }, [lastStreakCelebration, chat.id, clearStreakCelebration]);

  const resolveReactionOrigin = (messageId?: string): { x: number; y: number } => {
    const fallbackX = typeof window !== 'undefined' ? window.innerWidth * 0.5 : 320;
    const fallbackY = typeof window !== 'undefined' ? window.innerHeight * 0.48 : 340;
    if (!messageId || typeof document === 'undefined') {
      return { x: fallbackX, y: fallbackY };
    }
    const msgRoot = document.getElementById(`msg-${messageId}`);
    const bubbleEl = (msgRoot?.querySelector('[data-bubble-box="true"]') as HTMLElement | null) || msgRoot;
    if (!bubbleEl) {
      return { x: fallbackX, y: fallbackY };
    }
    const rect = bubbleEl.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      return { x: fallbackX, y: fallbackY };
    }
    const padX = 56;
    const padTop = 88;
    const padBottom = 110;
    const rawX = rect.left + rect.width * 0.5;
    const rawY = rect.top + Math.min(rect.height * 0.45, 44);
    return {
      x: Math.max(padX, Math.min(window.innerWidth - padX, rawX)),
      y: Math.max(padTop, Math.min(window.innerHeight - padBottom, rawY)),
    };
  };

  const triggerReactionBurst = (emoji: string, messageId?: string, actorUserId?: string) => {
    const isAvatarReact = isAvatarReactionKey(emoji);
    const isTagReact = isTagReactionKey(emoji);
    const avatarMood = isAvatarReact ? getAvatarReactionMood(emoji) : null;
    const reactorId = actorUserId || currentUser.id;
    const reactorProfile = reactorId === currentUser.id ? currentUser : usersById[reactorId];
    const avatarCfg = isAvatarReact
      ? reactorProfile?.vault_settings?.customAvatar || loadCustomAvatarConfig(reactorId)
      : undefined;
    const tagLabel = isTagReact ? getTagReactionText(emoji) : undefined;
    const displayEmoji = avatarMood ? avatarMood.emoji : isTagReact ? '✨' : emoji;
    const kind = classifyReactionEmoji(emoji);
    const { x, y } = resolveReactionOrigin(messageId);
    const burstId = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const sequence = buildReactionBurst({
      id: burstId,
      kind,
      emoji: displayEmoji,
      originX: x,
      originY: y,
      avatarConfig: avatarCfg,
      tagLabel,
    });

    setReactionBursts((prev) => [...prev.slice(-4), sequence]);
    window.setTimeout(() => {
      setReactionBursts((prev) => prev.filter((b) => b.id !== burstId));
    }, 2200);

    if (messageId) {
      const pulseKey = Date.now();
      setBubblePulses((prev) => ({
        ...prev,
        [messageId]: { kind, key: pulseKey },
      }));
      window.setTimeout(() => {
        setBubblePulses((prev) => {
          if (prev[messageId]?.key !== pulseKey) return prev;
          const next = { ...prev };
          delete next[messageId];
          return next;
        });
      }, 650);
    }
  };

  const prevReactionCountsRef = useRef<{
    chatId: string | null;
    snapshot: Record<string, Record<string, number>>;
  }>({ chatId: null, snapshot: {} });

  useEffect(() => {
    const nextSnapshot: Record<string, Record<string, number>> = {};
    for (const m of messages) {
      const counts: Record<string, number> = {};
      if (m.reactions && !m.is_deleted) {
        for (const [em, users] of Object.entries(m.reactions)) {
          if (Array.isArray(users) && users.length > 0) {
            counts[em] = users.length;
          }
        }
      }
      nextSnapshot[m.id] = counts;
    }

    if (prevReactionCountsRef.current.chatId !== chat.id) {
      prevReactionCountsRef.current = { chatId: chat.id, snapshot: nextSnapshot };
      return;
    }

    const prevSnapshot = prevReactionCountsRef.current.snapshot;
    for (const m of messages) {
      if (m.is_deleted || !m.reactions) continue;
      const prevMsgCounts = prevSnapshot[m.id];
      if (!prevMsgCounts) continue;
      for (const [em, users] of Object.entries(m.reactions)) {
        if (!Array.isArray(users) || users.length === 0) continue;
        const prevCount = prevMsgCounts[em] || 0;
        if (users.length > prevCount) {
          const latestActor = users[users.length - 1];
          if (latestActor && latestActor !== currentUser.id) {
            triggerReactionBurst(em, m.id, latestActor);
          }
        }
      }
    }

    prevReactionCountsRef.current = { chatId: chat.id, snapshot: nextSnapshot };
  }, [chat.id, messages, currentUser.id]);

  const applyReactionWithFeedback = (msg: Message, emoji: string) => {
    const alreadyReacted = (msg.reactions?.[emoji] || []).includes(currentUser.id);
    toggleReaction(msg, emoji);
    if (!alreadyReacted) {
      triggerReactionBurst(emoji, msg.id, currentUser.id);
    }
  };

  const handleInputChange = (val: string) => {
    setText(val);
    sendTyping(chat.id, val.trim().length > 0);
    if (typingTimeoutRef.current) window.clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = window.setTimeout(() => {
      sendTyping(chat.id, false);
    }, 2500);
  };

  const stagePhotoFile = (file: File) => {
    setUploadError('');
    setEditingMsg(null);
    setStagedPhoto((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return {
        file,
        previewUrl: URL.createObjectURL(file),
      };
    });
    window.setTimeout(() => composerTextareaRef.current?.focus(), 40);
  };

  const clearStagedPhoto = () => {
    setStagedPhoto((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
  };

  const handleSendText = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = text.trim();

    if (stagedPhoto) {
      const photoToSend = stagedPhoto;
      setUploadingImage(true);
      setUploadError('');
      try {
        const url = await uploadImageToCloudinary(photoToSend.file);
        const replyPreview = replyTo
          ? {
              id: replyTo.id,
              senderId: replyTo.sender_id,
              senderName:
                usersById[replyTo.sender_id]?.display_name ||
                (replyTo.sender_id === currentUser.id ? 'You' : 'User'),
              text: replyTo.text || replyTo.type,
              type: replyTo.type,
            }
          : null;
        clearStagedPhoto();
        setText('');
        setReplyTo(null);
        await sendMessage({
          chatId: chat.id,
          text: trimmed,
          type: 'image',
          mediaUrl: url,
          replyTo: replyPreview,
          isViewOnce: isViewOnceMode,
        });
        setIsViewOnceMode(false);
      } catch (err) {
        setUploadError(
          err instanceof Error ? err.message : 'Photo upload failed. Please try again.'
        );
      } finally {
        setUploadingImage(false);
      }
      return;
    }

    if (!trimmed) return;

    if (editingMsg) {
      await editMessage(editingMsg.id, chat.id, trimmed);
      setEditingMsg(null);
      setText('');
      return;
    }

    const replyPreview = replyTo
      ? {
          id: replyTo.id,
          senderId: replyTo.sender_id,
          senderName:
            usersById[replyTo.sender_id]?.display_name ||
            (replyTo.sender_id === currentUser.id ? 'You' : 'User'),
          text: replyTo.text || replyTo.type,
          type: replyTo.type,
        }
      : null;

    setText('');
    setReplyTo(null);
    sendTyping(chat.id, false);

    await sendMessage({
      chatId: chat.id,
      text: trimmed,
      type: 'text',
      replyTo: replyPreview,
      isHidden: isHiddenMode,
      hiddenEmoji,
      isViewOnce: isViewOnceMode,
    });
    setIsHiddenMode(false);
    setIsViewOnceMode(false);
  };

  const handleJumpToMessage = (messageId: string) => {
    setHighlightedMsgId(messageId);
    const el = document.getElementById(`msg-${messageId}`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => setHighlightedMsgId(null), 1600);
  };

  const groupedByDate = useMemo(() => {
    const out: { dateLabel: string; items: Message[] }[] = [];
    for (const msg of mainMessages) {
      const label = formatDateDivider(msg.created_at);
      const last = out[out.length - 1];
      if (!last || last.dateLabel !== label) {
        out.push({ dateLabel: label, items: [msg] });
      } else {
        last.items.push(msg);
      }
    }
    return out;
  }, [mainMessages]);

  const threadPost = threadPostId
    ? mainMessages.find((m) => m.id === threadPostId) || null
    : null;

  return (
    <div
      className={`relative flex-1 min-w-0 h-full flex flex-col overflow-hidden ${theme.bgClass}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (canPostInMainFeed) setIsDraggingOver(true);
      }}
      onDragLeave={() => setIsDraggingOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingOver(false);
        if (!canPostInMainFeed) return;
        const file = e.dataTransfer.files?.[0];
        if (file && file.type.startsWith('image/')) {
          stagePhotoFile(file);
        }
      }}
    >
      {/* Live Animated Canvas Theme */}
      {theme.liveType && <LiveThemeBackground liveType={theme.liveType} />}

      {/* Drag-and-Drop Overlay */}
      {isDraggingOver && (
        <div className="absolute inset-0 z-40 bg-violet-950/75 backdrop-blur-md border-2 border-dashed border-fuchsia-400 flex flex-col items-center justify-center gap-2 text-white">
          <ImagePlus className="w-10 h-10 text-fuchsia-300" />
          <p className="text-sm font-bold">Drop photo to preview &amp; send</p>
        </div>
      )}

      {/* Chat Header */}
      <header className="relative z-30 px-2 sm:px-5 pt-[max(0.55rem,env(safe-area-inset-top))] pb-2.5 sm:py-3 bg-[#08090f]/90 backdrop-blur-xl border-b border-white/10 ring-1 ring-inset ring-white/[0.04] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2.5 flex-1 min-w-0">
          <button
            type="button"
            onClick={() => setActiveChatId(null)}
            aria-label="Back to chats"
            className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setSidebarCollapsed((s) => !s)}
            title="Toggle Sidebar (⌘\)"
            aria-label="Toggle Sidebar"
            className="hidden md:flex min-w-[38px] min-h-[38px] items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <PanelLeft className={`w-4 h-4 ${sidebarCollapsed ? 'text-fuchsia-400' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => {
              if (!chat.is_group && otherUser) onViewProfile(otherUser.id);
              else setShowChatDetails((s) => !s);
            }}
            className="flex items-center gap-2.5 flex-1 min-w-0 text-left py-0.5"
          >
            <div className="relative shrink-0">
              <img
                src={avatar}
                alt={title}
                referrerPolicy="no-referrer"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-cover border border-white/15"
              />
              {isOnline && !isOfficialUpdates && (
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22c55e] ring-2 ring-[#08090f]" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[14.5px] sm:text-sm font-bold text-white truncate flex items-center gap-1">
                <span className="truncate">{title}</span>
                <VerificationBadge
                  tier={getChatVerificationTier(chat, usersById, currentUser.id)}
                  size="sm"
                />
              </div>
              <div className="text-[11px] truncate flex items-center gap-1.5">
                {isOfficialUpdates ? (
                  <span className="text-emerald-300/90 font-medium truncate">
                    Official Tashaan Updates
                  </span>
                ) : typingIds.length > 0 ? (
                  <span className="text-fuchsia-400 font-semibold truncate">
                    {typingIds.map((id) => usersById[id]?.display_name || 'Someone').join(', ')}{' '}
                    typing...
                  </span>
                ) : chat.is_group ? (
                  <span className="text-zinc-400 truncate">
                    {chat.participants.length} members · {theme.name}
                  </span>
                ) : isOnline ? (
                  <span className="text-emerald-400 font-medium">Online</span>
                ) : (
                  <span className="text-zinc-400 truncate">{formatLastSeen(otherUser?.last_seen)}</span>
                )}
                {!isOfficialUpdates && disappearingSec > 0 && (
                  <span className="sm:hidden inline-flex items-center gap-0.5 text-cyan-300/90 font-mono-num shrink-0">
                    <span className="text-zinc-600">·</span>
                    <Timer className="w-2.5 h-2.5" />
                    <span>{formatDisappearingDuration(disappearingSec, true)}</span>
                  </span>
                )}
              </div>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {!isOfficialUpdates && disappearingSec > 0 && (
            <button
              type="button"
              onClick={onOpenSettings}
              title={`Disappearing messages on (${formatDisappearingDuration(disappearingSec)})`}
              aria-label={`Disappearing messages: ${formatDisappearingDuration(disappearingSec)}`}
              className="hidden sm:flex min-w-[38px] min-h-[38px] px-2.5 rounded-xl bg-cyan-500/12 border border-cyan-400/30 text-cyan-200 hover:bg-cyan-500/20 text-[11px] font-bold font-mono-num items-center justify-center gap-1 active:scale-95 transition-all"
            >
              <Timer className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              <span>{formatDisappearingDuration(disappearingSec, true)}</span>
            </button>
          )}
          {!isOfficialUpdates && (
            <button
              type="button"
              onClick={() => setShowStreakModal(true)}
              title={
                streakStatus.count > 0
                  ? `${streakStatus.count}-Day Streak · ${streakStatus.timeRemainingLabel}`
                  : 'View Daily Chat Streak'
              }
              aria-label="Daily Chat Streak"
              className={`${streakStatus.count > 0 ? 'flex' : 'hidden sm:flex'} min-w-[38px] min-h-[38px] px-1.5 sm:px-2 rounded-xl text-xs font-bold font-mono-num items-center justify-center gap-1 active:scale-95 transition-all ${
                streakStatus.count > 0
                  ? `bg-gradient-to-r ${streakStatus.tier.badgeBg} border ${streakStatus.tier.accentText}`
                  : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/10'
              }`}
            >
              <Flame className={`w-3.5 h-3.5 ${streakStatus.count > 0 ? 'fill-current' : ''}`} />
              {streakStatus.count > 0 && <span>{streakStatus.count}</span>}
              {streakStatus.state === 'at_risk' && !streakStatus.myChattedToday && (
                <Hourglass className="w-3 h-3 text-amber-300" />
              )}
            </button>
          )}

          {!isOfficialUpdates &&
            !chat.is_group &&
            otherUser &&
            !blockedUsers.some(
              (b) =>
                (b.blocker_id === currentUser.id && b.blocked_id === otherUser.id) ||
                (b.blocker_id === otherUser.id && b.blocked_id === currentUser.id)
            ) && (
              <button
                type="button"
                onClick={() => void startCall(otherUser, chat.id)}
                disabled={Boolean(activeCall && activeCall.stage !== 'ended')}
                title={`Voice call ${title}`}
                aria-label={`Voice call ${title}`}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/15 disabled:opacity-40 active:scale-95 transition-all"
              >
                <Phone className="w-4 h-4" />
              </button>
            )}

          {theme.id === 'punch-board' && (
            <button
              type="button"
              onClick={() => setPunchBoardMode((s) => !s)}
              title="Toggle Pinboard Grid"
              aria-label="Toggle Pinboard Grid"
              className={`hidden sm:flex min-w-[40px] min-h-[40px] px-2 rounded-xl text-xs font-semibold items-center justify-center gap-1 transition-colors ${
                punchBoardMode
                  ? 'bg-amber-400 text-zinc-950'
                  : 'text-zinc-300 hover:bg-white/10'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden md:inline">Board</span>
            </button>
          )}
          {!isOfficialUpdates && (
            <button
              type="button"
              onClick={() => {
                setJamSaveTrackTarget(null);
                setJamPickerTab(musicJam.hasActiveJam ? 'queue' : 'add');
                setShowJamPicker(true);
              }}
              title={
                musicJam.hasActiveJam
                  ? `Music Jam live: ${musicJam.jamSession?.currentTrack?.title || 'Listening'}`
                  : 'Start a Music Jam'
              }
              aria-label="Music Jam"
              className={`min-w-[40px] min-h-[40px] px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 active:scale-95 transition-all ${
                musicJam.hasActiveJam
                  ? 'bg-gradient-to-r from-violet-600/30 to-fuchsia-500/30 border border-fuchsia-400/40 text-fuchsia-200 shadow-sm shadow-fuchsia-600/20'
                  : 'text-zinc-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <Radio className={`w-4 h-4 ${musicJam.hasActiveJam ? 'animate-pulse text-fuchsia-300' : ''}`} />
              {musicJam.hasActiveJam && <span className="hidden md:inline">Jam</span>}
            </button>
          )}
          {!isOfficialUpdates && (
            <button
              type="button"
              onClick={() => setShowGamesModal(true)}
              title="Mini-Games"
              aria-label="Mini-Games"
              className="hidden md:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-xl text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              <Gamepad2 className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setInChatSearchOpen((s) => !s)}
            title="Search in chat"
            aria-label="Search in chat"
            className={`hidden sm:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-xl active:scale-95 transition-all ${
              inChatSearchOpen
                ? 'bg-white/15 text-white'
                : 'text-zinc-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowChatDetails((s) => !s)}
            title="Chat Details"
            aria-label="Chat Details"
            className={`hidden sm:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-xl active:scale-95 transition-all ${
              showChatDetails
                ? 'bg-white/15 text-white'
                : 'text-zinc-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Info className="w-4 h-4" />
          </button>

          {/* Compact Chat Overflow Menu (mobile & quick actions) */}
          <div className="relative" ref={headerMenuRef}>
            <button
              type="button"
              onClick={() => setShowHeaderMenu((s) => !s)}
              title="Chat actions & tools"
              aria-label="Chat actions and tools"
              aria-expanded={showHeaderMenu}
              aria-haspopup="menu"
              className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl active:scale-95 transition-all ${
                showHeaderMenu
                  ? 'bg-white/15 text-white'
                  : 'text-zinc-300 hover:text-white hover:bg-white/10'
              }`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showHeaderMenu && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-[#11121A]/98 backdrop-blur-2xl border border-white/15 shadow-2xl p-1.5 space-y-0.5 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowHeaderMenu(false);
                    setInChatSearchOpen((s) => !s);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.07] transition-colors"
                >
                  <Search className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>{inChatSearchOpen ? 'Hide Chat Search' : 'Search Messages'}</span>
                </button>
                {!isOfficialUpdates && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHeaderMenu(false);
                      setShowGamesModal(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.07] transition-colors"
                  >
                    <Gamepad2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>In-Chat Mini-Games</span>
                  </button>
                )}
                {!isOfficialUpdates && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHeaderMenu(false);
                      setShowStreakModal(true);
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.07] transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                      <span>Daily Chat Streak</span>
                    </span>
                    {streakStatus.count > 0 && (
                      <span className="font-mono-num text-[11px] text-orange-300">
                        {streakStatus.count}d
                      </span>
                    )}
                  </button>
                )}
                {theme.id === 'punch-board' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setShowHeaderMenu(false);
                      setPunchBoardMode((s) => !s);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.07] transition-colors"
                  >
                    <LayoutGrid className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>{punchBoardMode ? 'Standard Chat View' : 'Pinboard Grid View'}</span>
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowHeaderMenu(false);
                    onOpenSettings();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.07] transition-colors"
                >
                  <Settings className="w-4 h-4 text-fuchsia-400 shrink-0" />
                  <span>Themes &amp; Chat Settings</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setShowHeaderMenu(false);
                    setShowChatDetails((s) => !s);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.07] transition-colors"
                >
                  <Info className="w-4 h-4 text-violet-400 shrink-0" />
                  <span>Chat Info &amp; Shared Media</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Live Synced Music Jam Player (Mini-Bar / 16:9 Video / Floating Round Orb) */}
      <MusicJamBar
        jam={musicJam}
        usersById={usersById}
        onOpenPicker={(tab) => {
          setJamSaveTrackTarget(null);
          setJamPickerTab(tab);
          setShowJamPicker(true);
        }}
        onSaveCurrentTrack={(track) => {
          setJamPickerTab('playlists');
          setJamSaveTrackTarget({
            videoId: track.videoId,
            title: track.title,
            channel: track.channel,
            thumbnail: track.thumbnail,
          });
          setShowJamPicker(true);
        }}
        onShareToChat={canPostInMainFeed ? handleShareJamInvite : undefined}
      />

      {/* In-Chat Search Bar */}
      {inChatSearchOpen && (
        <div className="relative z-10 px-3 sm:px-4 py-2.5 bg-[#0e1018]/95 backdrop-blur-md border-b border-white/10 flex flex-wrap sm:flex-nowrap items-center gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-zinc-400 shrink-0" />
            <input
              type="text"
              value={inChatQuery}
              onChange={(e) => {
                const val = e.target.value;
                setInChatQuery(val);
                setSearchMatchIndex(0);
                const q = val.trim().toLowerCase();
                if (q) {
                  const first = mainMessages.find(
                    (m) =>
                      !m.is_deleted &&
                      (!searchStarredOnly || isMessageStarred(m.id)) &&
                      ((m.text || '').toLowerCase().includes(q) ||
                        (m.music_track?.title || '').toLowerCase().includes(q) ||
                        (m.poll_data?.question || '').toLowerCase().includes(q))
                  );
                  if (first) handleJumpToMessage(first.id);
                }
              }}
              placeholder="Search messages, polls, or songs (works offline)..."
              autoFocus
              className="flex-1 min-w-0 bg-transparent text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              const nextStarred = !searchStarredOnly;
              setSearchStarredOnly(nextStarred);
              setSearchMatchIndex(0);
              if (nextStarred) {
                const firstStarred = mainMessages.find(
                  (m) => !m.is_deleted && isMessageStarred(m.id)
                );
                if (firstStarred) handleJumpToMessage(firstStarred.id);
              }
            }}
            className={`min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 border transition-colors shrink-0 ${
              searchStarredOnly
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                : 'bg-white/[0.05] border-white/10 text-zinc-300 hover:bg-white/10'
            }`}
          >
            <Star className={`w-3 h-3 ${searchStarredOnly ? 'fill-amber-400 text-amber-400' : ''}`} />
            <span>Starred</span>
          </button>

          {(inChatQuery.trim() || searchStarredOnly) && (
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[11px] font-mono-num text-zinc-400 mr-1">
                {searchMatches.length === 0
                  ? '0 matches'
                  : `${searchMatchIndex + 1} / ${searchMatches.length}`}
              </span>
              <button
                type="button"
                disabled={searchMatches.length === 0}
                onClick={() => {
                  const next =
                    (searchMatchIndex - 1 + searchMatches.length) % searchMatches.length;
                  setSearchMatchIndex(next);
                  handleJumpToMessage(searchMatches[next].id);
                }}
                aria-label="Previous match"
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 disabled:opacity-40"
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={searchMatches.length === 0}
                onClick={() => {
                  const next = (searchMatchIndex + 1) % searchMatches.length;
                  setSearchMatchIndex(next);
                  handleJumpToMessage(searchMatches[next].id);
                }}
                aria-label="Next match"
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 disabled:opacity-40"
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              setInChatSearchOpen(false);
              setInChatQuery('');
              setSearchStarredOnly(false);
            }}
            aria-label="Close search"
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Broadcast Channel Mode Strip */}
      {isBroadcastMode && (
        <div className="relative z-10 px-4 py-2 bg-emerald-950/65 backdrop-blur-md border-b border-emerald-500/20 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span className="text-emerald-100 truncate">
              {isOfficialUpdates
                ? 'Tashaan Official Account · Feature releases, security notices & product updates'
                : isChannelAdmin
                ? `Broadcast Mode · Your updates reach ${chat.participants.length} members`
                : 'Broadcast Channel · Only admins post updates. React, vote, or reply in comments.'}
            </span>
          </div>
          {isOfficialUpdates && otherUser ? (
            <button
              type="button"
              onClick={() => onViewProfile(otherUser.id)}
              className="text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 whitespace-nowrap shrink-0"
            >
              View Profile
            </button>
          ) : (
            isChannelAdmin && (
              <button
                type="button"
                onClick={onOpenSettings}
                className="text-[11px] font-semibold text-emerald-300 hover:text-emerald-200 whitespace-nowrap shrink-0"
              >
                Channel Settings
              </button>
            )
          )}
        </div>
      )}

      {/* Pinned Message Banner */}
      {pinnedMsg && (
        <div className="relative z-10 px-4 py-2 bg-[#11121A]/85 backdrop-blur-md border-b border-white/10 flex items-center justify-between gap-2 text-xs">
          <button
            type="button"
            onClick={() => handleJumpToMessage(pinnedMsg.id)}
            className="flex items-center gap-2 min-w-0 text-left flex-1"
          >
            <Pin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-semibold text-amber-200 shrink-0">Pinned:</span>
            <span className="text-zinc-300 truncate">{pinnedMsg.text || pinnedMsg.type}</span>
          </button>
          {canPostInMainFeed && (
            <button
              type="button"
              onClick={() => updateChatSettings(chat.id, { pinned_message_id: null })}
              className="text-zinc-400 hover:text-white p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Streak Ignited Celebration Banner */}
      {streakToastCount !== null && (
        <div className="relative z-20 mx-3 sm:mx-6 mt-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-orange-500/20 via-amber-500/15 to-rose-500/20 border border-orange-400/35 backdrop-blur-md flex items-center justify-between gap-2 text-xs shadow-lg">
          <div className="flex items-center gap-2 min-w-0">
            <Flame className="w-4 h-4 text-orange-400 fill-current shrink-0" />
            <span className="font-bold text-white truncate">
              {streakToastCount === 1
                ? 'Day 1 Chat Streak started!'
                : `${streakToastCount}-Day Chat Streak! Keep chatting daily`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStreakToastCount(null)}
            className="text-zinc-300 hover:text-white p-1 shrink-0"
            aria-label="Dismiss streak banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Messages Viewport */}
      <div className="relative z-10 flex-1 min-h-0 min-w-0 flex flex-col">
        <div
          ref={messagesContainerRef}
          onScroll={handleMessagesScroll}
          className="flex-1 overflow-y-auto overflow-x-hidden px-3 sm:px-6 py-4 space-y-3"
        >
          {hasMore && (
            <div className="flex justify-center">
              <button
                type="button"
                disabled={loadingOlder}
                onClick={triggerLoadOlder}
                className="px-4 py-1.5 rounded-full bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-200 flex items-center gap-1.5"
              >
                {loadingOlder && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{loadingOlder ? 'Loading older messages...' : 'Scroll or tap for older messages'}</span>
              </button>
            </div>
          )}

          {mainMessages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16 px-4 space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.07] border border-white/10 flex items-center justify-center">
                {isBroadcastMode ? (
                  <Megaphone className="w-6 h-6 text-emerald-400" />
                ) : (
                  <Sparkles className="w-6 h-6 text-fuchsia-400" />
                )}
              </div>
              <p className="text-sm font-bold text-white">
                {isBroadcastMode ? `${title} Broadcast` : `Say hello to ${title}`}
              </p>
              <p className="text-xs text-zinc-400 max-w-xs leading-relaxed">
                {isBroadcastMode
                  ? isChannelAdmin
                    ? 'Post announcements, polls, photos, or music updates for your members.'
                    : 'Channel updates from admins will appear here. You can react, vote in polls, and comment on posts.'
                  : 'Send a message, drop a GIF or song, draw a doodle, or challenge them to a mini-game.'}
              </p>
            </div>
          ) : punchBoardMode ? (
            <PunchBoardThreads
              messages={mainMessages}
              currentUserId={currentUser.id}
              usersById={usersById}
              onSelectMessage={(m) => setReactionTarget(m)}
            />
          ) : (
            groupedByDate.map((group) => (
              <div key={group.dateLabel} className="space-y-0.5 min-w-0">
                <div className="sticky top-1.5 z-10 flex justify-center my-3 pointer-events-none">
                  <span className="px-3 py-1 rounded-full bg-[#0d0f18]/85 backdrop-blur-xl border border-white/10 shadow-md text-[11px] font-semibold text-zinc-300">
                    {group.dateLabel}
                  </span>
                </div>

                {group.items.map((msg, idx) => {
                  if (isDisappearingSystemMessage(msg)) {
                    const actorId = msg.media_meta?.actorId || msg.sender_id;
                    const actorName =
                      actorId === currentUser.id
                        ? 'You'
                        : chat.nicknames?.[actorId] || usersById[actorId]?.display_name || 'Someone';
                    const sec = Number(msg.media_meta?.disappearingSeconds || 0);
                    const sysText =
                      sec > 0
                        ? `${actorName} turned on disappearing messages. New messages will disappear after ${formatDisappearingDuration(sec)}.`
                        : `${actorName} turned off disappearing messages.`;

                    return (
                      <div key={msg.id} id={`msg-${msg.id}`} className="flex justify-center my-2.5 px-2">
                        <button
                          type="button"
                          onClick={onOpenSettings}
                          className="max-w-md px-3.5 py-2 rounded-xl bg-black/45 hover:bg-black/60 backdrop-blur-md border border-cyan-400/25 text-[11px] text-zinc-200 flex items-center gap-2 text-left transition-colors"
                        >
                          <Timer className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                          <span className="leading-snug">{sysText}</span>
                        </button>
                      </div>
                    );
                  }

                  const isMine = msg.sender_id === currentUser.id;
                  const prevMsg = idx > 0 ? group.items[idx - 1] : null;
                  const nextMsg = idx < group.items.length - 1 ? group.items[idx + 1] : null;
                  const isGroupedWithPrev =
                    Boolean(prevMsg) &&
                    !isDisappearingSystemMessage(prevMsg) &&
                    prevMsg!.sender_id === msg.sender_id &&
                    new Date(msg.created_at).getTime() - new Date(prevMsg!.created_at).getTime() <
                      3 * 60 * 1000;
                  const isGroupedWithNext =
                    Boolean(nextMsg) &&
                    !isDisappearingSystemMessage(nextMsg) &&
                    nextMsg!.sender_id === msg.sender_id &&
                    new Date(nextMsg!.created_at).getTime() - new Date(msg.created_at).getTime() <
                      3 * 60 * 1000;
                  const sender = usersById[msg.sender_id];
                  const senderDisplayName =
                    chat.nicknames?.[msg.sender_id] || sender?.display_name || 'User';

                  return (
                    <MessageBubble
                      key={msg.id}
                      message={msg}
                      isMine={isMine}
                      isGroup={chat.is_group}
                      isGroupedWithPrev={isGroupedWithPrev}
                      isGroupedWithNext={isGroupedWithNext}
                      sender={sender}
                      senderDisplayName={senderDisplayName}
                      currentUserId={currentUser.id}
                      theme={theme}
                      usersById={usersById}
                      isHighlighted={highlightedMsgId === msg.id}
                      isStarred={isMessageStarred(msg.id)}
                      searchHighlight={inChatSearchOpen ? inChatQuery : ''}
                      isBroadcastChannel={isBroadcastMode}
                      commentCount={(commentsByPostId[msg.id] || []).length}
                      onReply={(m) => {
                        if (!canPostInMainFeed) {
                          setThreadPostId(m.id);
                          return;
                        }
                        setEditingMsg(null);
                        setReplyTo(m);
                        window.setTimeout(() => composerTextareaRef.current?.focus(), 30);
                      }}
                      onToggleStar={(m) => void toggleStarMessage(m)}
                      onOpenComments={(m) => setThreadPostId(m.id)}
                      onOpenMedia={(m) => setMediaLightboxMsg(m)}
                      onJumpToMessage={handleJumpToMessage}
                      onOpenReactionWheel={(m) => setReactionTarget(m)}
                      onQuickHeart={(m) => applyReactionWithFeedback(m, '❤️')}
                      onToggleReaction={(m, emoji) => applyReactionWithFeedback(m, emoji)}
                      onRevealHidden={(m) => revealHiddenMessage(m)}
                      onOpenViewOnce={(m) => {
                        setEphemeralTarget(m);
                        if (m.sender_id !== currentUser.id) {
                          markViewOnceViewed(m);
                        }
                      }}
                      onVotePoll={(m, optId) => votePoll(m, optId)}
                      onVoteOfficialPoll={(m, optIdx) => void voteOfficialAlertPoll(m, optIdx)}
                      onRespondEvent={(m, status) => void respondToChatEvent(m, status)}
                      onOpenGameArena={(m) => setActiveGameMsgId(m.id)}
                      onOpenSpark={onOpenSpark}
                      onOpenBlink={onOpenBlink}
                      onOpenNote={onOpenNote}
                      onNavigateTab={onNavigateTab}
                      onViewProfile={onViewProfile}
                      activeJamTrackVideoId={musicJam.jamSession?.currentTrack?.videoId}
                      isJamActive={musicJam.hasActiveJam}
                      isJamListening={musicJam.isListening}
                      onJoinOrPlayJam={(track) => {
                        if (
                          musicJam.hasActiveJam &&
                          musicJam.jamSession?.currentTrack?.videoId === track.videoId
                        ) {
                          void musicJam.joinJam();
                        } else {
                          void musicJam.playTrackNow(track);
                        }
                      }}
                      onQueueJam={(track) => void musicJam.enqueueTrack(track)}
                      onPlayJamPlaylist={(tracks, name) => void musicJam.playPlaylistNow(tracks, name)}
                      onQueueJamPlaylist={(tracks, name) => void musicJam.enqueuePlaylist(tracks, name)}
                      onSaveSharedJamPlaylist={async (pl) => {
                        await saveExternalJamPlaylist({
                          name: pl.name,
                          description: pl.description,
                          themeId: pl.themeId,
                          tracks: pl.tracks,
                        });
                      }}
                      activeWatchPartyCode={activeWatchRoom?.code || null}
                      onJoinWatchParty={async (code, hasPassword) => {
                        if (hasPassword) {
                          openWatchJoinModal(code);
                          return;
                        }
                        const res = await joinWatchPartyRoom(code);
                        if (!res.ok) {
                          openWatchJoinModal(code);
                        }
                      }}
                      onOpenActiveWatchParty={() => onNavigateTab?.('watch')}
                      onSubmitChatAma={(m, qText) => submitChatAmaQuestion(m, qText)}
                      onAnswerChatAmaToBlink={(m, q) => {
                        const box = parseChatAmaBox(m.media_meta);
                        setAnswerChatAmaTarget({
                          message: m,
                          question: q,
                          prompt: box?.prompt || 'Ask me anything',
                        });
                      }}
                      activeReactionPulse={bubblePulses[msg.id] || null}
                    />
                  );
                })}
              </div>
            ))
          )}

          {/* Animated Typing Indicator Bubble */}
          {typingIds.length > 0 && (
            <div className="flex items-end gap-2 pt-1">
              {usersById[typingIds[0]] && (
                <img
                  src={
                    usersById[typingIds[0]].avatar_url ||
                    getUserAvatarFallback(usersById[typingIds[0]].handle)
                  }
                  alt="Typing"
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover"
                />
              )}
              <div className="px-3.5 py-2.5 rounded-[20px] rounded-bl-[6px] bg-[#151721]/90 border border-white/10 flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-400 animate-bounce [animation-delay:-0.2s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-bounce [animation-delay:-0.1s]" />
                <span className="w-1.5 h-1.5 rounded-full bg-fuchsia-400 animate-bounce" />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Floating Scroll-to-Latest Button */}
        {isScrolledUp && (
          <button
            type="button"
            onClick={scrollToLatest}
            aria-label="Scroll to latest messages"
            className="absolute bottom-3 right-3 sm:right-5 z-20 min-h-[40px] px-3 rounded-full bg-[#141724]/92 hover:bg-[#1b1f30] backdrop-blur-xl border border-white/15 text-xs font-semibold text-white shadow-xl flex items-center gap-1.5 active:scale-95 transition-all"
          >
            {unseenBelowCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-fuchsia-600 text-white text-[10px] font-bold font-mono-num">
                {unseenBelowCount} new
              </span>
            )}
            <ChevronDown className="w-4 h-4 text-fuchsia-300" />
          </button>
        )}
      </div>

      {/* Expressive Media Drawer (Emoji, Avatar Stickers, GIFs, Music, Games) */}
      <div className="relative z-20">
        <ExpressiveMediaDrawer
          isOpen={showDrawer}
          initialTab={drawerTab}
          currentUserId={currentUser.id}
          currentUserAvatarUrl={currentUser.avatar_url}
          onClose={() => setShowDrawer(false)}
          onSelectEmoji={(emoji) => setText((prev) => prev + emoji)}
          onSelectGif={async (item, kind) => {
            await sendMessage({
              chatId: chat.id,
              text: '',
              type: kind,
              mediaUrl: item.gifUrl,
            });
          }}
          onSendCustomSticker={async (blob, animatedMeta) => {
            setUploadingImage(true);
            setUploadError('');
            try {
              const file = new File([blob], `avatar-sticker-${Date.now()}.png`, {
                type: 'image/png',
              });
              const url = await uploadImageToCloudinary(file);
              await sendMessage({
                chatId: chat.id,
                text: '',
                type: 'sticker',
                mediaUrl: url,
                mediaMeta: animatedMeta ? { animatedAvatarSticker: animatedMeta } : undefined,
              });
            } catch (err) {
              setUploadError(
                err instanceof Error ? err.message : 'Sticker upload failed. Please try again.'
              );
            } finally {
              setUploadingImage(false);
            }
          }}
          onSelectMusic={async (track) => {
            await sendMessage({
              chatId: chat.id,
              text: `${track.title} — ${track.artist}`,
              type: 'music',
              musicTrack: track,
            });
          }}
          onStartGame={async (gameType) => {
            await startInChatGame(chat.id, gameType);
          }}
        />
      </div>

      {/* Composer Footer */}
      <footer className="relative z-20 bg-[#08090f]/92 backdrop-blur-xl border-t border-white/10 px-2.5 sm:px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] space-y-2">
        {!canPostInMainFeed ? (
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl bg-[#111420] border border-white/[0.08]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                <Megaphone className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {isOfficialUpdates ? 'Official Tashaan Updates' : 'Announcement Mode — Admins Only'}
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {isOfficialUpdates
                    ? `Official announcements from @${otherUser?.handle || 'tashaan'}. You can react or comment.`
                    : 'React to updates, vote in polls, or tap Comment on any post.'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (isOfficialUpdates && otherUser) {
                  onViewProfile(otherUser.id);
                } else {
                  setShowChatDetails((s) => !s);
                }
              }}
              className="min-h-[34px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-semibold text-zinc-200 whitespace-nowrap shrink-0"
            >
              {isOfficialUpdates ? 'Official Profile' : 'Channel Info'}
            </button>
          </div>
        ) : (
          <>
        {uploadError && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs text-rose-200">
            <span className="truncate">{uploadError}</span>
            <button
              type="button"
              onClick={() => setUploadError('')}
              className="text-rose-300 hover:text-white shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {/* Staged Photo Preview Strip */}
        {stagedPhoto && (
          <div className="flex items-center justify-between gap-3 px-3 py-2 rounded-2xl bg-[#151721] border border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={stagedPhoto.previewUrl}
                alt="Photo preview"
                className="w-12 h-12 rounded-xl object-cover border border-white/15 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate">
                  {stagedPhoto.file.name || 'Photo ready to send'}
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  Add an optional caption below or send now
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsViewOnceMode((s) => !s)}
                aria-label="Toggle View Once"
                className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold border flex items-center gap-1 transition-colors ${
                  isViewOnceMode
                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                    : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                }`}
              >
                <EyeOff className="w-3.5 h-3.5" />
                <span>1×</span>
              </button>
              <button
                type="button"
                onClick={clearStagedPhoto}
                aria-label="Remove photo"
                className="min-w-[34px] min-h-[34px] rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Active Reply / Edit / Spoiler / View-Once Strip */}
        {(replyTo || editingMsg || isHiddenMode || isViewOnceMode) && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#151721] border border-white/10 text-xs">
            <div className="flex items-stretch gap-2 min-w-0 flex-1 overflow-hidden">
              <span
                className={`w-[3px] rounded-full shrink-0 ${
                  editingMsg ? 'bg-emerald-400' : 'bg-fuchsia-400'
                }`}
                aria-hidden="true"
              />
              <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1 overflow-hidden">
                {editingMsg ? (
                  <span className="text-emerald-300 font-semibold truncate">
                    Editing: {editingMsg.text}
                  </span>
                ) : replyTo ? (
                  <span className="text-zinc-200 truncate">
                    Replying to{' '}
                    <span className="font-bold text-fuchsia-300">
                      {usersById[replyTo.sender_id]?.display_name || 'User'}
                    </span>
                    <span className="text-zinc-400"> · {replyTo.text || replyTo.type}</span>
                  </span>
                ) : null}

                {isHiddenMode && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-300 font-semibold">
                    Spoiler {hiddenEmoji}
                    <button
                      type="button"
                      onClick={() =>
                        setHiddenEmoji((e) => (e === '👀' ? '🤫' : e === '🤫' ? '🔥' : '👀'))
                      }
                      className="underline ml-1"
                    >
                      change
                    </button>
                  </span>
                )}

                {isViewOnceMode && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 font-semibold">
                    <EyeOff className="w-3 h-3" />
                    View-Once Active
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setReplyTo(null);
                setEditingMsg(null);
                setIsHiddenMode(false);
                setIsViewOnceMode(false);
              }}
              aria-label="Cancel reply or mode"
              className="text-zinc-400 hover:text-white shrink-0 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Composer Tools Popover (focused non-duplicated composer tools) */}
        {showToolsMenu && (
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2 p-2.5 rounded-2xl bg-[#11121A]/98 backdrop-blur-2xl border border-white/12 shadow-2xl">
            <button
              type="button"
              disabled={uploadingImage}
              onClick={() => {
                setShowToolsMenu(false);
                fileInputRef.current?.click();
              }}
              className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-all text-[11px] font-semibold text-zinc-200 whitespace-nowrap disabled:opacity-50"
            >
              <span className="w-8 h-8 rounded-xl bg-pink-500/15 border border-pink-400/25 flex items-center justify-center">
                {uploadingImage ? (
                  <Loader2 className="w-4 h-4 animate-spin text-fuchsia-400" />
                ) : (
                  <ImagePlus className="w-4 h-4 text-pink-400" />
                )}
              </span>
              <span>Photo</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowToolsMenu(false);
                setShowDoodleModal(true);
              }}
              className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-all text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
            >
              <span className="w-8 h-8 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/25 flex items-center justify-center">
                <Palette className="w-4 h-4 text-fuchsia-400" />
              </span>
              <span>Doodle</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowToolsMenu(false);
                setShowPollModal(true);
              }}
              className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-all text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
            >
              <span className="w-8 h-8 rounded-xl bg-violet-500/15 border border-violet-400/25 flex items-center justify-center">
                <BarChart3 className="w-4 h-4 text-violet-400" />
              </span>
              <span>Poll</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowToolsMenu(false);
                setShowEventModal(true);
              }}
              className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-all text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
            >
              <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center">
                <CalendarClock className="w-4 h-4 text-amber-400" />
              </span>
              <span>Event</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowToolsMenu(false);
                setShowScheduleModal(true);
              }}
              className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-all text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
            >
              <span className="w-8 h-8 rounded-xl bg-sky-500/15 border border-sky-400/25 flex items-center justify-center">
                <Clock className="w-4 h-4 text-sky-400" />
              </span>
              <span>Schedule</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowToolsMenu(false);
                setIsHiddenMode((s) => !s);
              }}
              className={`min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl active:scale-95 transition-all text-[11px] font-semibold whitespace-nowrap ${
                isHiddenMode
                  ? 'bg-amber-500/20 border border-amber-400/40 text-amber-200'
                  : 'hover:bg-white/[0.06] text-zinc-200'
              }`}
            >
              <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center">
                <AnimatedEmoji emoji={hiddenEmoji} size="sm" />
              </span>
              <span>Spoiler</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowToolsMenu(false);
                setIsViewOnceMode((s) => !s);
              }}
              className={`min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl active:scale-95 transition-all text-[11px] font-semibold whitespace-nowrap ${
                isViewOnceMode
                  ? 'bg-rose-500/20 border border-rose-400/40 text-rose-200'
                  : 'hover:bg-white/[0.06] text-zinc-200'
              }`}
            >
              <span className="w-8 h-8 rounded-xl bg-rose-500/15 border border-rose-400/25 flex items-center justify-center">
                <EyeOff className="w-4 h-4 text-rose-400" />
              </span>
              <span>View Once</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowToolsMenu(false);
                setShowAmaBoxModal(true);
              }}
              className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 px-2 py-2 rounded-xl hover:bg-white/[0.06] active:scale-95 transition-all text-[11px] font-semibold text-zinc-200 whitespace-nowrap"
            >
              <span className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/25 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-emerald-400" />
              </span>
              <span>Anon Q&amp;A</span>
            </button>
          </div>
        )}

        {recordingVoice ? (
          <VoiceRecorder
            onCancel={() => setRecordingVoice(false)}
            onSendVoice={async (url, duration, waveform) => {
              await sendMessage({
                chatId: chat.id,
                text: 'Voice note',
                type: 'voice',
                mediaUrl: url,
                mediaMeta: { duration, waveform },
              });
              setRecordingVoice(false);
            }}
          />
        ) : (
          <form onSubmit={handleSendText} className="flex items-end gap-1.5 sm:gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) stagePhotoFile(f);
                e.target.value = '';
              }}
              className="hidden"
            />

            {text.length === 0 && !stagedPhoto ? (
              <div key="idle-actions" className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowToolsMenu((s) => !s)}
                  title="More Chat Tools"
                  aria-label="More Chat Tools"
                  className={`min-w-[42px] min-h-[42px] flex items-center justify-center rounded-2xl active:scale-95 transition-all shrink-0 ${
                    showToolsMenu
                      ? 'bg-violet-600 text-white'
                      : 'bg-[#151721] border border-white/[0.07] text-zinc-300 hover:text-white'
                  }`}
                >
                  <Plus className={`w-4 h-4 transition-transform ${showToolsMenu ? 'rotate-45' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (showDrawer && drawerTab === 'emoji') {
                      setShowDrawer(false);
                    } else {
                      setDrawerTab('emoji');
                      setShowDrawer(true);
                    }
                  }}
                  title="Emoji, GIFs, Music & Games"
                  aria-label="Emoji, GIFs, Music & Games"
                  className={`min-w-[42px] min-h-[42px] flex items-center justify-center rounded-2xl active:scale-95 transition-all shrink-0 ${
                    showDrawer
                      ? 'bg-fuchsia-600 text-white'
                      : 'bg-[#151721] border border-white/[0.07] text-zinc-300 hover:text-white'
                  }`}
                >
                  <Smile className="w-4 h-4" />
                </button>
              </div>
            ) : null}

            <div
              key="composer-bar"
              className={`flex-1 min-w-0 flex items-end bg-[#151721] border border-white/10 focus-within:border-violet-500/80 transition-all duration-200 ${
                text.length > 0 || stagedPhoto ? 'rounded-2xl gap-1 pl-1.5 pr-3' : 'rounded-2xl pl-3.5 pr-1.5'
              }`}
            >
              {text.length > 0 || stagedPhoto ? (
                <div key="inline-actions" className="flex items-center gap-0.5 pb-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowToolsMenu((s) => !s)}
                    title="More Chat Tools"
                    aria-label="More Chat Tools"
                    className={`w-8 h-8 flex items-center justify-center rounded-xl active:scale-95 transition-all shrink-0 ${
                      showToolsMenu
                        ? 'bg-violet-600 text-white'
                        : 'text-zinc-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Plus className={`w-4 h-4 transition-transform ${showToolsMenu ? 'rotate-45' : ''}`} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (showDrawer && drawerTab === 'emoji') {
                        setShowDrawer(false);
                      } else {
                        setDrawerTab('emoji');
                        setShowDrawer(true);
                      }
                    }}
                    title="Emoji, GIFs, Music & Games"
                    aria-label="Emoji, GIFs, Music & Games"
                    className={`w-8 h-8 flex items-center justify-center rounded-xl active:scale-95 transition-all shrink-0 ${
                      showDrawer
                        ? 'bg-fuchsia-600 text-white'
                        : 'text-zinc-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Smile className="w-4 h-4" />
                  </button>
                </div>
              ) : null}

              <textarea
                ref={composerTextareaRef}
                key="composer-input"
                rows={1}
                value={text}
                onChange={(e) => handleInputChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void handleSendText();
                  }
                }}
                placeholder={
                  stagedPhoto
                    ? 'Add a caption...'
                    : editingMsg
                    ? 'Edit message...'
                    : isHiddenMode
                    ? 'Write a hidden spoiler message...'
                    : 'Message...'
                }
                className="flex-1 min-w-0 bg-transparent py-2.5 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none resize-none max-h-28 overflow-y-auto leading-snug"
              />

              {text.length === 0 && !stagedPhoto && (
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  title="Send photo"
                  aria-label="Send photo"
                  className="mb-1 w-8 h-8 flex items-center justify-center rounded-xl text-zinc-400 hover:text-pink-300 hover:bg-white/10 active:scale-95 transition-all shrink-0 disabled:opacity-50"
                >
                  <ImagePlus className="w-4 h-4" />
                </button>
              )}
            </div>

            {text.trim() || stagedPhoto ? (
              <button
                type="submit"
                disabled={uploadingImage}
                aria-label="Send message"
                className="min-w-[44px] min-h-[42px] px-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white hover:opacity-95 active:scale-95 transition-all flex items-center justify-center shrink-0 disabled:opacity-60"
              >
                {uploadingImage ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setRecordingVoice(true)}
                title="Record Voice Note"
                aria-label="Record Voice Note"
                className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-2xl bg-[#151721] border border-white/[0.07] text-zinc-300 hover:text-fuchsia-400 active:scale-95 transition-all shrink-0"
              >
                <Mic className="w-4 h-4" />
              </button>
            )}
          </form>
        )}
          </>
        )}
      </footer>

      {/* Modals & Overlays */}
      <ChatMediaLightbox
        message={mediaLightboxMsg}
        senderName={
          mediaLightboxMsg
            ? mediaLightboxMsg.sender_id === currentUser.id
              ? 'You'
              : chat.nicknames?.[mediaLightboxMsg.sender_id] ||
                usersById[mediaLightboxMsg.sender_id]?.display_name ||
                'User'
            : ''
        }
        onClose={() => setMediaLightboxMsg(null)}
        onReply={(m) => {
          if (!canPostInMainFeed) {
            setThreadPostId(m.id);
            return;
          }
          setEditingMsg(null);
          setReplyTo(m);
          window.setTimeout(() => composerTextareaRef.current?.focus(), 30);
        }}
      />
      <ReactionEffects bursts={reactionBursts} />

      <ReactionWheelOverlay
        message={reactionTarget}
        isMine={reactionTarget?.sender_id === currentUser.id}
        currentUserId={currentUser.id}
        replyLabel={isBroadcastMode ? 'Comment on Post' : 'Reply'}
        canPin={canPostInMainFeed}
        onClose={() => setReactionTarget(null)}
        onReact={(emoji) => {
          if (reactionTarget) {
            applyReactionWithFeedback(reactionTarget, emoji);
          }
        }}
        onReply={() => {
          if (!reactionTarget) return;
          if (isBroadcastMode) {
            setThreadPostId(reactionTarget.id);
          } else {
            setReplyTo(reactionTarget);
          }
        }}
        onCopy={() => {
          if (reactionTarget?.text) {
            navigator.clipboard.writeText(reactionTarget.text).catch(() => {});
          }
        }}
        onPin={() => {
          if (reactionTarget && canPostInMainFeed) {
            updateChatSettings(chat.id, { pinned_message_id: reactionTarget.id });
          }
        }}
        onForward={() => reactionTarget && setForwardTarget(reactionTarget)}
        isStarred={reactionTarget ? isMessageStarred(reactionTarget.id) : false}
        onToggleStar={() => reactionTarget && void toggleStarMessage(reactionTarget)}
        onEdit={() => {
          if (reactionTarget) {
            setEditingMsg(reactionTarget);
            setText(reactionTarget.text);
          }
        }}
        onDelete={() => reactionTarget && deleteMessage(reactionTarget.id, chat.id)}
        onReport={() => {
          if (!reactionTarget) return;
          const sender = usersById[reactionTarget.sender_id];
          setReportTarget({
            targetType: 'message',
            targetId: reactionTarget.id,
            reportedUserId: reactionTarget.sender_id,
            reportedHandle: sender?.handle,
            reportedName: sender?.display_name,
            contentPreview:
              reactionTarget.text ||
              (reactionTarget.type === 'sticker'
                ? 'Sticker message'
                : reactionTarget.type === 'voice'
                ? 'Voice note'
                : `Chat ${reactionTarget.type}`),
          });
        }}
      />

      <ChannelThreadModal
        chat={chat}
        post={threadPost}
        comments={threadPost ? commentsByPostId[threadPost.id] || [] : []}
        onClose={() => setThreadPostId(null)}
        onViewProfile={onViewProfile}
      />

      <ForwardMessageModal
        message={forwardTarget}
        onClose={() => setForwardTarget(null)}
      />

      <EphemeralViewModal
        message={ephemeralTarget}
        onClose={() => setEphemeralTarget(null)}
      />

      <CreatePollModal
        isOpen={showPollModal}
        onClose={() => setShowPollModal(false)}
        onCreatePoll={async (poll: PollData) => {
          await sendMessage({
            chatId: chat.id,
            text: poll.question,
            type: 'poll',
            pollData: poll,
          });
        }}
      />

      <CreateEventModal
        isOpen={showEventModal}
        onClose={() => setShowEventModal(false)}
        onCreateEvent={async (event: ChatEventData) => {
          await sendMessage({
            chatId: chat.id,
            text: `${event.emoji || '📅'} ${event.title}`,
            type: 'text',
            mediaMeta: {
              cardKind: 'event',
              event: {
                ...event,
                rsvps: { [currentUser.id]: 'going' },
              },
            },
          });
        }}
      />

      <DoodleModal
        isOpen={showDoodleModal}
        onClose={() => setShowDoodleModal(false)}
        onSendDoodle={async (imageUrl) => {
          await sendMessage({
            chatId: chat.id,
            text: '',
            type: 'doodle',
            mediaUrl: imageUrl,
          });
        }}
      />

      <ScheduleMessageModal
        isOpen={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        initialText={text}
        onSchedule={async (msgText, isoTime) => {
          const sent = await sendMessage({
            chatId: chat.id,
            text: msgText,
            type: 'text',
            scheduledFor: isoTime,
          });
          if (!sent) {
            throw new Error('Could not schedule message. Please try again.');
          }
          setText('');
          setReplyTo(null);
        }}
      />

      <ChatGamesModal
        isOpen={showGamesModal}
        onClose={() => setShowGamesModal(false)}
        onSelectGame={(type, opts) => startInChatGame(chat.id, type, opts)}
      />

      <GameArenaModal
        message={activeGameMsg}
        currentUserId={currentUser.id}
        usersById={usersById}
        onClose={() => setActiveGameMsgId(null)}
        onUpdateMove={(m, nextGame: GameData) => updateGameMove(m, nextGame)}
      />

      <StreakDetailsModal
        chat={chat}
        isOpen={showStreakModal}
        onClose={() => setShowStreakModal(false)}
        currentUserId={currentUser.id}
        usersById={usersById}
      />

      <MusicJamPickerModal
        isOpen={showJamPicker}
        initialTab={jamPickerTab}
        initialSaveTrack={jamSaveTrackTarget}
        jamSession={musicJam.jamSession}
        usersById={usersById}
        onClose={() => {
          setShowJamPicker(false);
          setJamSaveTrackTarget(null);
        }}
        onPlayNow={musicJam.playTrackNow}
        onEnqueue={musicJam.enqueueTrack}
        onPlayPlaylist={musicJam.playPlaylistNow}
        onEnqueuePlaylist={musicJam.enqueuePlaylist}
        onPlayFromQueue={musicJam.playFromQueue}
        onRemoveFromQueue={musicJam.removeFromQueue}
        onMoveQueueTrack={musicJam.moveQueueTrack}
        onShuffleQueue={musicJam.shuffleQueue}
        onCycleLoopMode={musicJam.cycleLoopMode}
        onEndJam={musicJam.endJam}
        onShareToChat={canPostInMainFeed ? handleShareJamInvite : undefined}
        onSharePlaylistToChat={canPostInMainFeed ? handleShareJamPlaylist : undefined}
      />

      <CreateAmaBoxModal
        isOpen={showAmaBoxModal}
        onClose={() => setShowAmaBoxModal(false)}
        onCreate={async (prompt) => {
          await sendMessage({
            chatId: chat.id,
            text: `🤫 Anonymous Q&A: ${prompt}`,
            type: 'text',
            mediaMeta: {
              cardKind: 'ama_box',
              amaBox: {
                id: `ama_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                prompt,
                hostId: currentUser.id,
                hostName: currentUser.display_name,
                questions: [],
                createdAt: new Date().toISOString(),
              },
            },
          });
        }}
      />

      <AnswerAmaModal
        source={
          answerChatAmaTarget
            ? {
                questionId: answerChatAmaTarget.question.id,
                questionText: answerChatAmaTarget.question.text,
                promptText: answerChatAmaTarget.prompt,
              }
            : null
        }
        onClose={() => setAnswerChatAmaTarget(null)}
        onPublished={async (blink) => {
          if (answerChatAmaTarget) {
            await markChatAmaQuestionAnswered(
              answerChatAmaTarget.message,
              answerChatAmaTarget.question.id,
              blink.id
            );
          }
        }}
      />

      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitted={(msg) => {
          setReportToast(msg);
          window.setTimeout(() => setReportToast(''), 2600);
        }}
      />

      {reportToast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-2xl bg-[#11121A] border border-emerald-500/40 text-xs font-semibold text-emerald-200 shadow-2xl">
          {reportToast}
        </div>
      )}
    </div>
  );
}
