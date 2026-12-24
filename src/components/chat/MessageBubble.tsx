import React, { useRef, useState } from 'react';
import {
  ArrowUpRight,
  AtSign,
  Check,
  CheckCheck,
  Clock,
  Eye,
  EyeOff,
  Flame,
  Heart,
  MessageSquare,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  Reply,
  SmilePlus,
  Sparkles,
  Star,
  Timer,
} from 'lucide-react';
import {
  AppTab,
  BirthdayWishCardMeta,
  ChatAmaQuestion,
  ChatTheme,
  EventRsvpStatus,
  JamPlaylistShareMeta,
  Message,
  Recap2026GroupCardMeta,
  Recap2026Payload,
  UserProfile,
  WatchPartyInviteMeta,
} from '../../types';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import {
  getAvatarReactionMood,
  getDefaultAvatarConfig,
  getTagReactionText,
  isAvatarReactionKey,
  isTagReactionKey,
  loadCustomAvatarConfig,
} from '../../services/avatarStickerService';
import type { AnimatedAvatarStickerMeta } from '../../types/avatar';
import { AnimatedAvatarSticker } from '../avatar/AnimatedAvatarSticker';
import { CustomAvatarSvg } from './AvatarStickerStudio';
import { AmaBoxMessageBubble } from './AmaBoxMessageBubble';
import { BirthdayWishMessageBubble } from './BirthdayWishMessageBubble';
import { EventMessageBubble } from './EventMessageBubble';
import { JamInviteMessageBubble } from './JamInviteMessageBubble';
import { JamPlaylistMessageBubble } from './JamPlaylistMessageBubble';
import { MusicMessageBubble } from './MusicMessageBubble';
import { PollMessageBubble } from './PollMessageBubble';
import {
  GroupRecap2026MessageBubble,
  Recap2026MessageBubble,
} from './Recap2026MessageBubble';
import { WatchPartyInviteMessageBubble } from './WatchPartyInviteMessageBubble';
import { GameMessageBubble } from '../games/GameMessageBubble';
import {
  getReactionBubbleClasses,
  ReactionBubbleEffects,
  ReactionEffectKind,
  resolveReactionEffect,
} from './ReactionBubbleEffects';
import { parseChatAmaBox } from '../../lib/ama';
import { extractInviteCodeFromInput } from '../../lib/groupInvites';
import { YouTubeLookupResult } from '../../lib/musicJam';
import { getSparkTheme, isStructuredSparkUrl, parseSparkContent } from '../../lib/sparkContent';
import { extractFirstHttpUrl, splitTextWithUrls } from '../../services/linkPreviewService';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { getOfficialAlertMeta, isAlertPollReactionKey } from '../../lib/officialAlerts';
import { NOTE_THEMES } from '../../lib/constants';
import { parseMentionChatCard } from '../../lib/mentions';
import { MentionText } from '../common/MentionAutocomplete';
import { LinkPreviewCard } from './LinkPreviewCard';
import { OfficialAlertCard } from './OfficialAlertCard';
import {
  formatDisappearingRemaining,
  getMessageDisappearingExpiresAt,
} from '../../lib/disappearingMessages';
import { analyzeEmojiOnlyMessage, splitTextWithEmojis } from '../../lib/animatedEmojis';
import { AnimatedEmoji } from '../common/AnimatedEmoji';

interface MessageBubbleProps {
  message: Message;
  isMine: boolean;
  isGroup: boolean;
  isGroupedWithPrev?: boolean;
  isGroupedWithNext?: boolean;
  sender?: UserProfile;
  senderDisplayName: string;
  currentUserId: string;
  theme: ChatTheme;
  usersById: Record<string, UserProfile>;
  isHighlighted?: boolean;
  isStarred?: boolean;
  searchHighlight?: string;
  isBroadcastChannel?: boolean;
  commentCount?: number;
  onReply: (msg: Message) => void;
  onToggleStar?: (msg: Message) => void;
  onOpenComments?: (msg: Message) => void;
  onOpenMedia?: (msg: Message) => void;
  onJumpToMessage: (messageId: string) => void;
  onOpenReactionWheel: (msg: Message) => void;
  onQuickHeart: (msg: Message) => void;
  onToggleReaction: (msg: Message, emoji: string) => void;
  onInspectReactions?: (msg: Message, initialEmoji?: string) => void;
  onOpenMessageInfo?: (msg: Message) => void;
  onRevealHidden: (msg: Message) => void;
  onOpenViewOnce: (msg: Message) => void;
  onVotePoll: (msg: Message, optionId: string) => void;
  onInspectPollVotes?: (msg: Message, optionId?: string) => void;
  onVoteOfficialPoll?: (msg: Message, optionIndex: number) => void;
  onRespondEvent?: (msg: Message, status: EventRsvpStatus) => void;
  onOpenGameArena: (msg: Message) => void;
  onOpenSpark?: (sparkId: string) => void;
  onOpenBlink?: (authorId: string, blinkId?: string) => void;
  onOpenNote?: (authorId: string) => void;
  onNavigateTab?: (tab: AppTab) => void;
  onViewProfile?: (userId: string) => void;
  activeJamTrackVideoId?: string | null;
  isJamActive?: boolean;
  isJamListening?: boolean;
  onJoinOrPlayJam?: (track: YouTubeLookupResult) => void;
  onQueueJam?: (track: YouTubeLookupResult) => void;
  onPlayJamPlaylist?: (tracks: YouTubeLookupResult[], name?: string) => void;
  onQueueJamPlaylist?: (tracks: YouTubeLookupResult[], name?: string) => void;
  onSaveSharedJamPlaylist?: (playlist: JamPlaylistShareMeta) => Promise<void> | void;
  activeWatchPartyCode?: string | null;
  onJoinWatchParty?: (code: string, hasPassword?: boolean) => void;
  onOpenActiveWatchParty?: () => void;
  onSubmitChatAma?: (msg: Message, text: string) => Promise<boolean>;
  onAnswerChatAmaToBlink?: (msg: Message, q: ChatAmaQuestion) => void;
  activeReactionPulse?: { kind: ReactionEffectKind; key: number } | null;
  animateInlineEmojis?: boolean;
}

function renderTextWithAnimatedEmojis(text: string, animateInline = true) {
  const pieces = splitTextWithEmojis(text);
  return pieces.map((piece, idx) =>
    piece.type === 'emoji' ? (
      <AnimatedEmoji
        key={idx}
        emoji={piece.value}
        size="inline"
        animate={animateInline ? 'always' : 'hover'}
        interactive
        delayMs={(idx % 4) * 180}
        className="mx-[0.5px]"
      />
    ) : (
      <React.Fragment key={idx}>{piece.value}</React.Fragment>
    )
  );
}

function HighlightedChunk({
  text,
  query,
  animateInline = true,
}: {
  text: string;
  query?: string;
  animateInline?: boolean;
}) {
  const q = (query || '').trim();
  if (!q) return <>{renderTextWithAnimatedEmojis(text, animateInline)}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, idx) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={idx}
            className="rounded px-0.5 bg-amber-400/35 text-amber-100 font-semibold"
          >
            {renderTextWithAnimatedEmojis(part, animateInline)}
          </mark>
        ) : (
          <React.Fragment key={idx}>{renderTextWithAnimatedEmojis(part, animateInline)}</React.Fragment>
        )
      )}
    </>
  );
}

function getInternalInviteCodeFromUrl(href: string): string | null {
  try {
    const parsed = new URL(href);
    const sameOrigin =
      typeof window !== 'undefined' && parsed.origin === window.location.origin;
    const hostLower = parsed.hostname.toLowerCase();
    if (!sameOrigin && !hostLower.includes('tashaan') && !hostLower.includes('tashan') && !hostLower.includes('gupshup')) return null;

    const pathMatch = /^\/join\/([a-z0-9_-]{6,24})\/?$/i.exec(parsed.pathname);
    if (pathMatch?.[1]) {
      return extractInviteCodeFromInput(pathMatch[1]) || null;
    }
    const joinParam = parsed.searchParams.get('join');
    if (!joinParam) return null;
    return extractInviteCodeFromInput(joinParam) || null;
  } catch {
    return null;
  }
}

function HighlightedMessageText({
  text,
  query,
  animateInline = true,
}: {
  text: string;
  query?: string;
  animateInline?: boolean;
}) {
  const segments = splitTextWithUrls(text);
  if (segments.length === 0) return <>{text}</>;

  return (
    <>
      {segments.map((seg, idx) => {
        if (seg.type === 'url' && seg.href) {
          const inviteCode = getInternalInviteCodeFromUrl(seg.href);
          if (inviteCode) {
            return (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  window.dispatchEvent(
                    new CustomEvent('gupshup:open-invite', { detail: { code: inviteCode } })
                  );
                }}
                className="underline decoration-white/60 hover:decoration-white text-left break-all font-medium"
              >
                <HighlightedChunk text={seg.value} query={query} animateInline={animateInline} />
              </button>
            );
          }

          return (
            <a
              key={idx}
              href={seg.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="underline decoration-white/50 hover:decoration-white break-all"
            >
              <HighlightedChunk text={seg.value} query={query} animateInline={animateInline} />
            </a>
          );
        }

        return <HighlightedChunk key={idx} text={seg.value} query={query} animateInline={animateInline} />;
      })}
    </>
  );
}

function VoiceBubble({
  url,
  durationSec,
  waveform,
  isMine,
}: {
  url: string;
  durationSec?: number;
  waveform?: number[];
  isMine: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [totalSec, setTotalSec] = useState(durationSec || 0);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.5 | 2>(1);

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      el.playbackRate = playbackRate;
      el.play().catch(() => {});
      setPlaying(true);
    }
  };

  const cycleRate = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextRate: 1 | 1.5 | 2 = playbackRate === 1 ? 1.5 : playbackRate === 1.5 ? 2 : 1;
    setPlaybackRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const el = audioRef.current;
    if (!el) return;
    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : totalSec;
    if (!dur || dur <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    el.currentTime = pct * dur;
    setProgress(pct);
    setCurrentTimeSec(Math.round(pct * dur));
  };

  const bars =
    waveform && waveform.length > 0
      ? waveform
      : [26, 54, 72, 42, 88, 62, 36, 78, 50, 68, 32, 56, 44, 70, 38, 60, 48, 34];
  const displayBars = bars.slice(0, 20);
  const shownSec = playing || currentTimeSec > 0 ? currentTimeSec : Math.round(totalSec || durationSec || 0);
  const mins = Math.floor(shownSec / 60);
  const secs = String(shownSec % 60).padStart(2, '0');

  return (
    <div className="flex items-center gap-2.5 min-w-[200px] max-w-full py-0.5">
      <audio
        ref={audioRef}
        src={url}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) setTotalSec(Math.round(dur));
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : totalSec;
          if (dur > 0) {
            setProgress(Math.min(1, el.currentTime / dur));
            setCurrentTimeSec(Math.floor(el.currentTime));
          }
        }}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
          setCurrentTimeSec(0);
        }}
        onPause={() => setPlaying(false)}
      />
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-transform ${
          isMine ? 'bg-white/20 hover:bg-white/30 text-white' : 'bg-violet-600 hover:bg-violet-500 text-white'
        }`}
      >
        {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
      </button>

      <div className="flex-1 min-w-0 space-y-1">
        <div
          role="slider"
          aria-label="Seek voice note"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress * 100)}
          tabIndex={0}
          onClick={handleSeek}
          className="flex items-center gap-[3px] h-7 cursor-pointer"
        >
          {displayBars.map((val, idx) => {
            const barRatio = (idx + 1) / displayBars.length;
            const isPlayed = progress > 0 && barRatio <= progress + 0.02;
            return (
              <span
                key={idx}
                className={`flex-1 min-w-[2.5px] rounded-full transition-colors duration-100 ${
                  isPlayed
                    ? isMine
                      ? 'bg-white'
                      : 'bg-fuchsia-400'
                    : isMine
                    ? 'bg-white/40'
                    : 'bg-white/20'
                }`}
                style={{ height: `${Math.max(22, Math.min(100, val))}%` }}
              />
            );
          })}
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono-num opacity-80">
          <span>
            {mins}:{secs}
          </span>
          {(playing || playbackRate !== 1) && (
            <button
              type="button"
              onClick={cycleRate}
              className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                isMine ? 'bg-white/20 hover:bg-white/30 text-white' : 'bg-white/10 hover:bg-white/20 text-zinc-100'
              }`}
              title="Change playback speed"
            >
              {playbackRate}×
            </button>
          )}
        </div>
      </div>

      {!playing && playbackRate === 1 && (
        <button
          type="button"
          onClick={cycleRate}
          className={`px-1.5 py-1 rounded-lg text-[10px] font-bold font-mono-num shrink-0 transition-colors ${
            isMine ? 'bg-white/15 hover:bg-white/25 text-white/90' : 'bg-white/10 hover:bg-white/15 text-zinc-200'
          }`}
          title="Playback speed"
        >
          1×
        </button>
      )}
    </div>
  );
}

export const MessageBubble = React.memo(function MessageBubble({
  message,
  isMine,
  isGroup,
  isGroupedWithPrev = false,
  isGroupedWithNext = false,
  sender,
  senderDisplayName,
  currentUserId,
  theme,
  usersById,
  isHighlighted = false,
  isStarred = false,
  searchHighlight = '',
  isBroadcastChannel = false,
  commentCount = 0,
  onReply,
  onToggleStar,
  onOpenComments,
  onOpenMedia,
  onJumpToMessage,
  onOpenReactionWheel,
  onQuickHeart,
  onToggleReaction,
  onInspectReactions,
  onOpenMessageInfo,
  onRevealHidden,
  onOpenViewOnce,
  onVotePoll,
  onInspectPollVotes,
  onVoteOfficialPoll,
  onRespondEvent,
  onOpenGameArena,
  onOpenSpark,
  onOpenBlink,
  onOpenNote,
  onNavigateTab,
  onViewProfile,
  activeJamTrackVideoId,
  isJamActive = false,
  isJamListening = false,
  onJoinOrPlayJam,
  onQueueJam,
  onPlayJamPlaylist,
  onQueueJamPlaylist,
  onSaveSharedJamPlaylist,
  activeWatchPartyCode,
  onJoinWatchParty,
  onOpenActiveWatchParty,
  onSubmitChatAma,
  onAnswerChatAmaToBlink,
  activeReactionPulse = null,
  animateInlineEmojis = true,
}: MessageBubbleProps) {
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const swipeLockedVertical = useRef(false);
  const lastTapRef = useRef(0);
  const touchDoubleTapAtRef = useRef(0);
  const longPressTriggeredRef = useRef(false);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [heartPop, setHeartPop] = useState(false);
  const [showMetaInline, setShowMetaInline] = useState(false);
  const longPressTimer = useRef<number | null>(null);

  const isRevealed = !message.is_hidden || message.revealed_by?.includes(currentUserId);
  const alreadyViewedOnce = message.is_view_once && message.viewed_by?.includes(currentUserId);

  const reactionEntries = Object.entries(message.reactions || {}).filter(
    ([key, users]) => !isAlertPollReactionKey(key) && users && users.length > 0
  );
  const reactionEffect = message.is_deleted
    ? { kind: 'none' as const, emoji: '' }
    : resolveReactionEffect(message.reactions);
  const reactionBubbleClass = getReactionBubbleClasses(reactionEffect.kind);
  const pulseKickClass = activeReactionPulse
    ? activeReactionPulse.kind === 'laugh' ||
      activeReactionPulse.kind === 'shock' ||
      activeReactionPulse.kind === 'angry' ||
      activeReactionPulse.kind === 'spooky'
      ? 'animate-gm-bubble-shake'
      : activeReactionPulse.kind === 'thumbs_down' || activeReactionPulse.kind === 'sad'
      ? 'animate-gm-bubble-thud'
      : 'animate-gm-bubble-bounce'
    : '';
  const isOfflinePending = Boolean(message.media_meta?.__offlinePending);
  const isPendingScheduled = !isOfflinePending && !message.is_delivered && Boolean(message.scheduled_for);
  const scheduledLabel = message.scheduled_for
    ? new Date(message.scheduled_for).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const timeLabel = new Date(message.created_at).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const triggerQuickHeart = () => {
    if (message.is_deleted) return;
    setHeartPop(true);
    window.setTimeout(() => setHeartPop(false), 650);
    onQuickHeart(message);
  };

  const clearLongPress = () => {
    if (longPressTimer.current) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) {
      return;
    }
    if (e.touches.length > 1) {
      clearLongPress();
      return;
    }
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    swipeLockedVertical.current = false;
    longPressTriggeredRef.current = false;
    clearLongPress();
    longPressTimer.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      window.getSelection()?.removeAllRanges();
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(12);
      }
      onOpenReactionWheel(message);
    }, 420);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = e.touches[0].clientY - touchStartY.current;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8) {
      clearLongPress();
    }
    if (!swipeLockedVertical.current && Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
      swipeLockedVertical.current = true;
      setSwipeOffset(0);
      return;
    }
    if (swipeLockedVertical.current || message.is_deleted) return;
    if (dx > 8) {
      setSwipeOffset(Math.min(72, dx * 0.88));
    } else if (swipeOffset > 0) {
      setSwipeOffset(0);
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    clearLongPress();
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      setSwipeOffset(0);
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, button, a, [contenteditable="true"]')) {
      setSwipeOffset(0);
      return;
    }
    if (swipeOffset >= 44 && !message.is_deleted) {
      if (isBroadcastChannel && onOpenComments) {
        onOpenComments(message);
      } else {
        onReply(message);
      }
      setSwipeOffset(0);
      return;
    }
    if (swipeOffset < 6 && !swipeLockedVertical.current) {
      const now = Date.now();
      if (now - lastTapRef.current < 300) {
        window.getSelection()?.removeAllRanges();
        touchDoubleTapAtRef.current = now;
        triggerQuickHeart();
        lastTapRef.current = 0;
      } else {
        lastTapRef.current = now;
      }
    }
    setSwipeOffset(0);
  };

  const handleTouchCancel = () => {
    clearLongPress();
    longPressTriggeredRef.current = false;
    setSwipeOffset(0);
  };

  const isStandaloneMusicCard =
    message.type === 'music' &&
    Boolean(message.music_track) &&
    !message.is_deleted &&
    !message.is_view_once &&
    isRevealed &&
    !message.reply_to_preview &&
    !isPendingScheduled;
  const jamInvite =
    !message.is_deleted &&
    !message.is_view_once &&
    isRevealed &&
    message.media_meta?.cardKind === 'jam_invite'
      ? message.media_meta?.jamInvite
      : undefined;
  const jamPlaylistShare =
    !message.is_deleted &&
    !message.is_view_once &&
    isRevealed &&
    message.media_meta?.cardKind === 'jam_playlist'
      ? (message.media_meta?.jamPlaylist as JamPlaylistShareMeta | undefined)
      : undefined;
  const watchPartyInvite =
    !message.is_deleted &&
    !message.is_view_once &&
    isRevealed &&
    message.media_meta?.cardKind === 'watch_party_invite'
      ? (message.media_meta?.watchPartyInvite as WatchPartyInviteMeta | undefined)
      : undefined;
  const amaBox =
    !message.is_deleted && !message.is_view_once && isRevealed
      ? parseChatAmaBox(message.media_meta)
      : null;
  const officialAlert =
    !message.is_deleted && !message.is_view_once && isRevealed
      ? getOfficialAlertMeta(message.media_meta)
      : null;
  const birthdayWish =
    !message.is_deleted &&
    !message.is_view_once &&
    isRevealed &&
    message.media_meta?.cardKind === 'birthday_wish'
      ? (message.media_meta?.birthdayWish as BirthdayWishCardMeta | undefined)
      : undefined;
  const recap2026Card =
    !message.is_deleted &&
    !message.is_view_once &&
    isRevealed &&
    message.media_meta?.cardKind === 'recap_2026'
      ? (message.media_meta?.recap2026 as Recap2026Payload | undefined)
      : undefined;
  const groupRecap2026Card =
    !message.is_deleted &&
    !message.is_view_once &&
    isRevealed &&
    message.media_meta?.cardKind === 'group_recap_2026'
      ? (message.media_meta?.groupRecap2026 as Recap2026GroupCardMeta | undefined)
      : undefined;
  const mentionCard =
    !message.is_deleted && !message.is_view_once && isRevealed
      ? parseMentionChatCard(message.media_meta)
      : null;
  const isStandaloneRichCard =
    Boolean(
      jamInvite ||
        jamPlaylistShare ||
        watchPartyInvite ||
        amaBox ||
        officialAlert ||
        birthdayWish ||
        recap2026Card ||
        groupRecap2026Card
    ) &&
    !message.reply_to_preview &&
    !isPendingScheduled;
  const emojiOnlyInfo =
    message.type === 'text' &&
    !message.is_deleted &&
    !message.is_view_once &&
    isRevealed &&
    !isStandaloneRichCard &&
    !mentionCard &&
    !message.reply_to_preview &&
    !isPendingScheduled
      ? analyzeEmojiOnlyMessage(message.text)
      : { isEmojiOnly: false, emojis: [], count: 0 };
  const isJumboEmojiMessage =
    emojiOnlyInfo.isEmojiOnly && emojiOnlyInfo.count >= 1 && emojiOnlyInfo.count <= 3;

  return (
    <div
      id={`msg-${message.id}`}
      onContextMenu={(e) => {
        const target = e.target as HTMLElement | null;
        if (target?.closest('input, textarea, [contenteditable="true"]')) return;
        e.preventDefault();
        e.stopPropagation();
        window.getSelection()?.removeAllRanges();
        if (!longPressTriggeredRef.current) {
          onOpenReactionWheel(message);
        }
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchCancel}
      style={{ transform: swipeOffset ? `translateX(${swipeOffset}px)` : undefined }}
      className={`chat-bubble-touch-guard select-none md:select-text relative group flex items-end gap-2 w-full min-w-0 transition-all duration-150 ${
        isMine ? 'justify-end' : 'justify-start'
      } ${isGroupedWithPrev ? 'mt-0.5' : 'mt-3'} ${
        isHighlighted ? 'ring-2 ring-fuchsia-400/80 rounded-2xl p-1 bg-fuchsia-500/15' : ''
      }`}
    >
      {swipeOffset > 8 && (
        <div
          aria-hidden="true"
          style={{
            opacity: Math.min(1, swipeOffset / 44),
            transform: `scale(${swipeOffset >= 44 ? 1.12 : 0.78 + Math.min(0.28, (swipeOffset / 44) * 0.28)})`,
          }}
          className={`absolute -left-9 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full border flex items-center justify-center pointer-events-none transition-colors ${
            swipeOffset >= 44
              ? 'bg-fuchsia-600 border-fuchsia-300 text-white shadow-lg shadow-fuchsia-600/40'
              : 'bg-fuchsia-600/25 border-fuchsia-400/50 text-fuchsia-200'
          }`}
        >
          <Reply className="w-4 h-4" />
        </div>
      )}

      {!isMine && isGroup && (
        isGroupedWithNext ? (
          <div className="w-7 shrink-0" />
        ) : (
          <button
            type="button"
            onClick={() => sender && onViewProfile?.(sender.id)}
            className="shrink-0 mb-0.5"
            aria-label={`View ${senderDisplayName}'s profile`}
          >
            <img
              src={sender?.avatar_url || getUserAvatarFallback(sender?.handle || 'user')}
              alt={senderDisplayName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover ring-1 ring-white/15"
            />
          </button>
        )
      )}

      <div className={`flex flex-col min-w-0 max-w-[85%] sm:max-w-[72%] ${isMine ? 'items-end' : 'items-start'}`}>
        {!isMine && isGroup && !isGroupedWithPrev && (
          <button
            type="button"
            onClick={() => sender && onViewProfile?.(sender.id)}
            className="max-w-full text-[11px] font-semibold text-zinc-400 hover:text-fuchsia-300 ml-2.5 mb-0.5 text-left inline-flex items-center gap-1"
          >
            <span className="truncate">{senderDisplayName}</span>
            <VerificationBadge tier={getUserVerificationTier(sender)} size="xs" />
          </button>
        )}

        <div className="relative flex items-center gap-1.5 max-w-full min-w-0">
          {/* Desktop hover quick actions on left for sent messages */}
          {isMine && !message.is_deleted && (
            <div className="hidden md:flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => onOpenReactionWheel(message)}
                title="More actions"
                aria-label="More actions"
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onOpenReactionWheel(message)}
                title="React"
                aria-label="React"
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <SmilePlus className="w-3.5 h-3.5" />
              </button>
              {onToggleStar && (
                <button
                  type="button"
                  onClick={() => onToggleStar(message)}
                  title={isStarred ? 'Unstar message' : 'Star message'}
                  aria-label={isStarred ? 'Unstar message' : 'Star message'}
                  className={`p-1.5 rounded-full hover:bg-white/10 ${
                    isStarred ? 'text-amber-400' : 'text-zinc-400 hover:text-amber-400'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${isStarred ? 'fill-amber-400' : ''}`} />
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  isBroadcastChannel && onOpenComments
                    ? onOpenComments(message)
                    : onReply(message)
                }
                title={isBroadcastChannel ? 'Comments' : 'Reply'}
                aria-label={isBroadcastChannel ? 'Comments' : 'Reply'}
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                {isBroadcastChannel ? (
                  <MessageSquare className="w-3.5 h-3.5" />
                ) : (
                  <Reply className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          )}

          {/* Message Content Bubble */}
          <div
            data-bubble-box="true"
            onClick={(e) => {
              const target = e.target as HTMLElement | null;
              if (target?.closest('input, textarea, button, a')) return;
              if (isGroupedWithNext) setShowMetaInline((s) => !s);
            }}
            onDoubleClick={(e) => {
              const target = e.target as HTMLElement | null;
              if (target?.closest('input, textarea, button, a')) return;
              if (Date.now() - touchDoubleTapAtRef.current < 500) return;
              window.getSelection()?.removeAllRanges();
              triggerQuickHeart();
            }}
            className={`chat-bubble-touch-guard relative min-w-0 max-w-full ${
              isJumboEmojiMessage ? 'overflow-visible' : 'overflow-hidden'
            } text-[14.5px] sm:text-sm leading-relaxed break-words [overflow-wrap:anywhere] select-none md:select-text transition-shadow duration-300 ${
              isStandaloneMusicCard || isStandaloneRichCard
                ? 'rounded-[1.75rem] p-0 bg-transparent shadow-none'
                : message.is_deleted
                ? 'rounded-[20px] px-3.5 py-2 shadow-sm bg-white/[0.04] border border-white/10 text-zinc-500 italic'
                : isJumboEmojiMessage
                ? 'rounded-2xl bg-transparent shadow-none px-1.5 py-1'
                : message.type === 'sticker'
                ? 'rounded-2xl bg-transparent shadow-none p-0'
                : (() => {
                    const radiusClass = isMine
                      ? isGroupedWithPrev && isGroupedWithNext
                        ? 'rounded-[20px] rounded-r-[6px]'
                        : isGroupedWithPrev
                        ? 'rounded-[20px] rounded-tr-[6px]'
                        : isGroupedWithNext
                        ? 'rounded-[20px] rounded-br-[6px]'
                        : 'rounded-[20px] rounded-br-[6px]'
                      : isGroupedWithPrev && isGroupedWithNext
                      ? 'rounded-[20px] rounded-l-[6px]'
                      : isGroupedWithPrev
                      ? 'rounded-[20px] rounded-tl-[6px]'
                      : isGroupedWithNext
                      ? 'rounded-[20px] rounded-bl-[6px]'
                      : 'rounded-[20px] rounded-bl-[6px]';
                    const padClass =
                      (message.type === 'image' || message.type === 'doodle' || message.type === 'gif') &&
                      !message.text &&
                      !message.reply_to_preview &&
                      !isPendingScheduled
                        ? 'p-1.5'
                        : 'px-3.5 py-2';
                    return `${radiusClass} ${padClass} shadow-sm ${
                      isMine ? theme.sentBubbleClass : theme.receivedBubbleClass
                    }`;
                  })()
            } ${
              isPendingScheduled ? 'opacity-90 border border-dashed border-sky-300/60' : ''
            } ${reactionBubbleClass} ${pulseKickClass}`}
          >
            <ReactionBubbleEffects kind={reactionEffect.kind} emoji={reactionEffect.emoji} />
            {heartPop && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-30">
                <span className="absolute w-12 h-12 rounded-full border-2 border-rose-400/80 animate-reaction-pop-ring" />
                <Heart className="w-8 h-8 fill-rose-500 text-rose-500 drop-shadow-[0_4px_14px_rgba(244,63,94,0.85)] animate-reaction-pop-ring" />
              </div>
            )}
            <div className="relative z-10 min-w-0 max-w-full">
            {isPendingScheduled && !message.is_deleted && (
              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-200/95 mb-1">
                <Clock className="w-3 h-3 shrink-0" />
                <span>Scheduled · {scheduledLabel}</span>
              </div>
            )}
            {/* Quoted Reply Preview */}
            {message.reply_to_preview && !message.is_deleted && (
              <button
                type="button"
                onClick={() => onJumpToMessage(message.reply_to_preview!.id)}
                className="w-full max-w-full min-w-0 overflow-hidden text-left mb-2 px-2.5 py-1.5 rounded-xl bg-black/25 border border-white/10 text-xs flex items-stretch gap-2 hover:bg-black/35 transition-colors"
              >
                <span className="w-[3px] rounded-full bg-fuchsia-400/85 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 overflow-hidden">
                  <span className="font-bold opacity-95 truncate block">
                    {message.reply_to_preview.senderName}
                  </span>
                  <span className="opacity-75 line-clamp-2 break-words [overflow-wrap:anywhere] block">
                    {message.reply_to_preview.text || message.reply_to_preview.type}
                  </span>
                </span>
              </button>
            )}

            {/* Deleted Message */}
            {message.is_deleted ? (
              <span>This message was deleted</span>
            ) : message.is_view_once ? (
              /* View-Once Ephemeral Message */
              <button
                type="button"
                disabled={alreadyViewedOnce && !isMine}
                onClick={() => onOpenViewOnce(message)}
                className="flex items-center gap-2.5 py-1 text-xs font-bold disabled:opacity-50"
              >
                {alreadyViewedOnce ? (
                  <>
                    <EyeOff className="w-4 h-4" />
                    <span>Opened</span>
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4 text-amber-300" />
                    <span>Tap to View Once</span>
                  </>
                )}
              </button>
            ) : !isRevealed ? (
              /* Hidden Spoiler Message */
              <button
                type="button"
                onClick={() => onRevealHidden(message)}
                className="flex items-center gap-2 py-1 text-xs font-bold"
              >
                <AnimatedEmoji emoji={message.hidden_emoji || '👀'} size="md" animate="hover" />
                <span>Tap to reveal hidden message</span>
              </button>
            ) : message.type === 'poll' ? (
              <PollMessageBubble
                message={message}
                currentUserId={currentUserId}
                usersById={usersById}
                onVote={(optId) => onVotePoll(message, optId)}
                onInspectVotes={
                  onInspectPollVotes ? (optId) => onInspectPollVotes(message, optId) : undefined
                }
              />
            ) : message.type === 'music' && message.music_track ? (
              <MusicMessageBubble
                track={message.music_track}
                isMine={isMine}
                theme={isStandaloneMusicCard ? theme : undefined}
                contextId={message.id}
                caption={message.text}
              />
            ) : message.type === 'game' ? (
              <GameMessageBubble
                message={message}
                currentUserId={currentUserId}
                usersById={usersById}
                onOpenArena={onOpenGameArena}
              />
            ) : message.type === 'voice' && message.media_url ? (
              <VoiceBubble
                url={message.media_url}
                durationSec={message.media_meta?.duration}
                waveform={message.media_meta?.waveform}
                isMine={isMine}
              />
            ) : (message.type === 'image' || message.type === 'doodle') && message.media_url ? (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenMedia?.(message);
                  }}
                  aria-label={message.type === 'doodle' ? 'View full doodle' : 'View full photo'}
                  className="block rounded-2xl overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-fuchsia-400"
                >
                  <img
                    src={message.media_url}
                    alt={message.type === 'doodle' ? 'Hand-drawn doodle' : 'Chat photo'}
                    referrerPolicy="no-referrer"
                    className="max-h-72 rounded-2xl object-cover hover:brightness-105 transition-all cursor-zoom-in"
                  />
                </button>
                {message.text && (
                  <p className="px-2 pb-1 text-sm whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {message.text}
                  </p>
                )}
              </div>
            ) : (message.type === 'gif' || message.type === 'sticker') &&
              (message.media_url || message.media_meta?.animatedAvatarSticker) ? (
              <div className="space-y-1">
                {message.type === 'sticker' && message.media_meta?.animatedAvatarSticker ? (
                  <div className="p-1">
                    <AnimatedAvatarSticker
                      meta={message.media_meta.animatedAvatarSticker as AnimatedAvatarStickerMeta}
                      photoUrl={message.media_url}
                      animated
                      size="lg"
                    />
                  </div>
                ) : (
                  <img
                    src={message.media_url || ''}
                    alt={message.type}
                    referrerPolicy="no-referrer"
                    className={`${
                      message.type === 'sticker'
                        ? 'w-36 h-36 sm:w-40 sm:h-40 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.45)]'
                        : 'max-h-60 rounded-xl object-cover'
                    }`}
                  />
                )}
                {message.text && (
                  <p className="text-xs pt-1 whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                    {message.text}
                  </p>
                )}
              </div>
            ) : message.type === 'spark_share' ? (
              <button
                type="button"
                onClick={() => message.media_meta?.sparkId && onOpenSpark?.(message.media_meta.sparkId)}
                className="w-full max-w-full min-w-0 text-left space-y-2"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold opacity-85">
                  <Flame className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {message.media_meta?.sparkKind === 'poll'
                      ? 'Shared a Poll'
                      : message.media_meta?.sparkKind === 'carousel'
                      ? `Shared an Album${
                          message.media_meta?.slideCount
                            ? ` (${message.media_meta.slideCount} photos)`
                            : ''
                        }`
                      : message.media_meta?.sparkKind === 'thread'
                      ? `Shared a Thread${
                          message.media_meta?.threadCount
                            ? ` (${message.media_meta.threadCount} posts)`
                            : ''
                        }`
                      : message.media_meta?.sparkKind === 'text'
                      ? 'Shared a Text Post'
                      : 'Shared a Spark'}
                  </span>
                </div>
                {message.media_url && !isStructuredSparkUrl(message.media_url) ? (
                  <>
                    <img
                      src={
                        (() => {
                          const p = parseSparkContent(message.media_url);
                          if (p.kind === 'photo') return p.imageUrl;
                          if (p.kind === 'carousel') return p.slides[0]?.imageUrl || message.media_url;
                          return message.media_url;
                        })()
                      }
                      alt="Shared Spark"
                      referrerPolicy="no-referrer"
                      className="w-full h-36 object-cover rounded-xl"
                    />
                    {message.text && <p className="text-xs">{message.text}</p>}
                  </>
                ) : (
                  <div
                    className={`w-full rounded-xl p-3.5 border border-white/15 ${
                      message.media_meta?.sparkKind === 'text'
                        ? 'bg-[#0e1018]'
                        : getSparkTheme(message.media_meta?.sparkThemeId).bgClass
                    } space-y-1.5`}
                  >
                    <p className="text-xs sm:text-sm font-medium text-zinc-100 leading-snug line-clamp-4 whitespace-pre-wrap">
                      {message.text || 'Tap to view Spark'}
                    </p>
                    {message.media_meta?.sparkKind === 'poll' && (
                      <div className="text-[11px] text-white/75 font-medium">
                        {message.media_meta?.pollOptionsCount
                          ? `${message.media_meta.pollOptionsCount} options · Tap to vote`
                          : 'Tap to vote in poll'}
                      </div>
                    )}
                  </div>
                )}
              </button>
            ) : message.type === 'note_reply' || message.type === 'story_reply' ? (
              (() => {
                const meta = message.media_meta || {};
                const isStoryReply = message.type === 'story_reply';
                const blinkId = typeof meta.blinkId === 'string' ? meta.blinkId : null;
                const blinkAuthorId =
                  typeof meta.blinkAuthorId === 'string' ? meta.blinkAuthorId : null;
                const blinkImageUrl =
                  typeof meta.blinkImageUrl === 'string' ? meta.blinkImageUrl : null;
                const blinkGradient =
                  typeof meta.blinkGradient === 'string'
                    ? meta.blinkGradient
                    : 'from-violet-600 to-fuchsia-600';
                const blinkExpired =
                  typeof meta.blinkExpiresAt === 'string'
                    ? Date.parse(meta.blinkExpiresAt) <= Date.now()
                    : false;
                const noteAuthorId =
                  typeof meta.noteAuthorId === 'string' ? meta.noteAuthorId : null;
                const noteAuthor = noteAuthorId ? usersById[noteAuthorId] : undefined;
                const noteId = typeof meta.noteId === 'string' ? meta.noteId : null;
                const noteExpired =
                  typeof meta.noteExpiresAt === 'string'
                    ? Date.parse(meta.noteExpiresAt) <= Date.now()
                    : Boolean(
                        noteAuthorId &&
                          noteId &&
                          noteAuthor &&
                          noteAuthor.active_note?.id !== noteId
                      );
                const noteMusicTitle =
                  typeof meta.noteMusicTitle === 'string' ? meta.noteMusicTitle : null;
                const noteTheme =
                  typeof meta.noteThemeId === 'string'
                    ? NOTE_THEMES.find((t) => t.id === meta.noteThemeId)
                    : null;
                const canOpenStory = Boolean(
                  isStoryReply && blinkAuthorId && !blinkExpired && onOpenBlink
                );
                const canOpenNote = Boolean(
                  !isStoryReply &&
                    noteAuthorId &&
                    !noteExpired &&
                    noteAuthor?.active_note &&
                    onOpenNote
                );
                const replyEmojiInfo = analyzeEmojiOnlyMessage(message.text);

                return (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold opacity-75">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>
                        {isStoryReply
                          ? blinkExpired
                            ? 'Replied to expired Blink'
                            : 'Replied to Blink'
                          : noteExpired
                          ? 'Replied to expired Note'
                          : noteAuthor
                          ? `Replied to @${noteAuthor.handle}'s 24h Note`
                          : 'Replied to 24h Note'}
                      </span>
                    </div>

                    {isStoryReply && (meta.quote || blinkImageUrl || blinkId) && (
                      <button
                        type="button"
                        disabled={!canOpenStory}
                        onClick={() => {
                          if (canOpenStory && blinkAuthorId) {
                            onOpenBlink?.(blinkAuthorId, blinkId || undefined);
                          }
                        }}
                        className={`w-full text-left flex items-center gap-2.5 p-2 rounded-2xl bg-black/25 border border-white/10 ${
                          canOpenStory
                            ? 'hover:bg-black/35 active:scale-[0.99] cursor-pointer transition-all'
                            : 'cursor-default opacity-80'
                        }`}
                      >
                        {(blinkImageUrl || blinkId) && (
                          <div
                            className={`w-11 h-14 rounded-xl overflow-hidden shrink-0 flex items-center justify-center border border-white/15 ${
                              blinkImageUrl ? 'bg-black' : `bg-gradient-to-br ${blinkGradient}`
                            }`}
                          >
                            {blinkImageUrl ? (
                              <img
                                src={optimizeCloudinaryUrl(blinkImageUrl, { width: 140 })}
                                alt="Blink preview"
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="text-[8px] font-bold text-white px-1 text-center line-clamp-3 leading-tight">
                                {meta.quote || 'Blink'}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          {meta.quote && (
                            <p className="text-xs opacity-90 line-clamp-2 italic">
                              “{meta.quote}”
                            </p>
                          )}
                          {canOpenStory && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-fuchsia-300 mt-0.5">
                              <span>View Blink</span>
                              <ArrowUpRight className="w-3 h-3" />
                            </span>
                          )}
                        </div>
                      </button>
                    )}

                    {!isStoryReply && meta.quote && (
                      <button
                        type="button"
                        disabled={!canOpenNote}
                        onClick={() => {
                          if (canOpenNote && noteAuthorId) {
                            onOpenNote?.(noteAuthorId);
                          }
                        }}
                        className={`w-full text-left px-3 py-2 rounded-2xl border border-white/15 space-y-1 ${
                          noteTheme ? noteTheme.cardClass : 'bg-black/25'
                        } ${
                          canOpenNote
                            ? 'hover:brightness-110 active:scale-[0.99] cursor-pointer transition-all'
                            : 'cursor-default opacity-85'
                        }`}
                      >
                        <p
                          className={`text-xs line-clamp-2 font-semibold ${
                            noteTheme ? noteTheme.textClass : 'opacity-90 italic'
                          }`}
                        >
                          “{meta.quote}”
                        </p>
                        {(noteMusicTitle || canOpenNote) && (
                          <div className="flex items-center justify-between gap-2 text-[10px]">
                            {noteMusicTitle ? (
                              <span
                                className={`inline-flex items-center gap-1 truncate font-semibold ${
                                  noteTheme ? noteTheme.accentClass : 'text-fuchsia-300'
                                }`}
                              >
                                <Music2 className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{noteMusicTitle}</span>
                              </span>
                            ) : (
                              <span />
                            )}
                            {canOpenNote && (
                              <span className="inline-flex items-center gap-0.5 font-bold opacity-90 shrink-0">
                                <span>View Note</span>
                                <ArrowUpRight className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                        )}
                      </button>
                    )}

                    {replyEmojiInfo.isEmojiOnly ? (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {replyEmojiInfo.emojis.map((em, idx) => (
                          <AnimatedEmoji
                            key={`${message.id}-nre-${idx}`}
                            emoji={em}
                            size={replyEmojiInfo.count === 1 ? 'xl' : 'lg'}
                            animate="always"
                            showAmbient={replyEmojiInfo.count === 1}
                            interactive
                            delayMs={idx * 140}
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                        <HighlightedMessageText
                          text={message.text}
                          query={searchHighlight}
                          animateInline={animateInlineEmojis}
                        />
                      </p>
                    )}
                  </div>
                );
              })()
            ) : message.media_meta?.cardKind === 'event' && message.media_meta?.event ? (
              <EventMessageBubble
                event={message.media_meta.event}
                currentUserId={currentUserId}
                usersById={usersById}
                onRespond={(status) => onRespondEvent?.(message, status)}
              />
            ) : jamInvite ? (
              <JamInviteMessageBubble
                invite={jamInvite}
                activeTrackVideoId={activeJamTrackVideoId}
                isJamActive={isJamActive}
                isJamListening={isJamListening}
                onJoinOrPlay={(track) => onJoinOrPlayJam?.(track)}
                onEnqueue={onQueueJam ? (track) => onQueueJam(track) : undefined}
              />
            ) : jamPlaylistShare ? (
              <JamPlaylistMessageBubble
                playlist={jamPlaylistShare}
                isJamActive={Boolean(isJamActive)}
                onPlayPlaylist={(tracks, name) => onPlayJamPlaylist?.(tracks, name)}
                onQueuePlaylist={
                  onQueueJamPlaylist ? (tracks, name) => onQueueJamPlaylist(tracks, name) : undefined
                }
                onSavePlaylist={onSaveSharedJamPlaylist}
              />
            ) : watchPartyInvite ? (
              <WatchPartyInviteMessageBubble
                invite={watchPartyInvite}
                activeRoomCode={activeWatchPartyCode}
                onJoinParty={(code, hasPassword) => onJoinWatchParty?.(code, hasPassword)}
                onOpenActiveRoom={onOpenActiveWatchParty}
              />
            ) : amaBox ? (
              <AmaBoxMessageBubble
                amaBox={amaBox}
                currentUserId={currentUserId}
                onSubmitQuestion={(txt) =>
                  onSubmitChatAma ? onSubmitChatAma(message, txt) : Promise.resolve(false)
                }
                onAnswerToBlink={(q) => onAnswerChatAmaToBlink?.(message, q)}
              />
            ) : birthdayWish ? (
              <BirthdayWishMessageBubble
                wish={birthdayWish}
                isMine={isMine}
                onQuickThanks={() => onReply(message)}
              />
            ) : recap2026Card ? (
              <Recap2026MessageBubble
                recap={recap2026Card}
                caption={message.text}
                chatId={message.chat_id}
                viewerAllowCompare={Boolean(
                  usersById[currentUserId]?.vault_settings?.recap2026?.allowStatComparison
                )}
              />
            ) : groupRecap2026Card ? (
              <GroupRecap2026MessageBubble groupRecap={groupRecap2026Card} />
            ) : mentionCard ? (
              (() => {
                const authorId = mentionCard.authorId || message.sender_id;
                const actionLabel =
                  mentionCard.mentionSource === 'blink'
                    ? 'View Blink'
                    : mentionCard.mentionSource === 'note'
                    ? 'View 24h Note'
                    : mentionCard.mentionSource === 'comment'
                    ? 'View Comment'
                    : 'View Spark';
                const headerText = isMine
                  ? mentionCard.mentionSource === 'blink'
                    ? 'You mentioned them in your Blink'
                    : mentionCard.mentionSource === 'note'
                    ? 'You mentioned them in your 24h Note'
                    : mentionCard.mentionSource === 'photo_tag'
                    ? 'You tagged them in a Spark'
                    : mentionCard.mentionSource === 'comment'
                    ? 'You mentioned them in a comment'
                    : 'You mentioned them in a Spark'
                  : mentionCard.mentionSource === 'blink'
                  ? mentionCard.closeFriendsOnly
                    ? 'Mentioned you in a Close Friends Blink'
                    : 'Mentioned you in their Blink'
                  : mentionCard.mentionSource === 'note'
                  ? 'Mentioned you in their 24h Note'
                  : mentionCard.mentionSource === 'photo_tag'
                  ? 'Tagged you in a Spark'
                  : mentionCard.mentionSource === 'comment'
                  ? 'Mentioned you in a comment'
                  : 'Mentioned you in a Spark';
                const noteTheme =
                  mentionCard.mentionSource === 'note'
                    ? NOTE_THEMES.find((t) => t.id === mentionCard.noteThemeId) || NOTE_THEMES[0]
                    : null;

                const handleOpenMentionSource = () => {
                  if (mentionCard.mentionSource === 'blink') {
                    if (onOpenBlink) {
                      onOpenBlink(authorId, mentionCard.sourceId || undefined);
                    } else {
                      onViewProfile?.(authorId);
                    }
                    return;
                  }
                  if (mentionCard.mentionSource === 'note') {
                    if (onOpenNote) {
                      onOpenNote(authorId);
                    } else {
                      onViewProfile?.(authorId);
                    }
                    return;
                  }
                  if (mentionCard.sourceId && onOpenSpark) {
                    onOpenSpark(mentionCard.sourceId);
                  } else {
                    onViewProfile?.(authorId);
                  }
                };

                return (
                  <button
                    type="button"
                    onClick={handleOpenMentionSource}
                    className="w-full max-w-[285px] min-w-0 text-left space-y-2 group/mention"
                  >
                    <div className="flex items-center gap-1.5 text-[11px] font-bold opacity-90">
                      <AtSign className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
                      <span className="truncate">{headerText}</span>
                    </div>

                    {mentionCard.mentionSource === 'blink' ? (
                      <div
                        className={`relative overflow-hidden rounded-2xl border border-white/15 ${
                          mentionCard.previewImageUrl
                            ? 'bg-black/40'
                            : `bg-gradient-to-br ${
                                mentionCard.gradientStyle ||
                                'from-violet-600 via-fuchsia-600 to-pink-500'
                              }`
                        }`}
                      >
                        {mentionCard.previewImageUrl && (
                          <img
                            src={mentionCard.previewImageUrl}
                            alt="Blink mention preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-36 object-cover opacity-90 group-hover/mention:scale-[1.02] transition-transform"
                          />
                        )}
                        <div
                          className={`${
                            mentionCard.previewImageUrl
                              ? 'p-2.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent'
                              : 'p-3.5 min-h-[96px] flex flex-col justify-center'
                          } space-y-1`}
                        >
                          {mentionCard.quote ? (
                            <p className="text-xs sm:text-sm font-bold text-white leading-snug line-clamp-3 break-words">
                              <MentionText
                                text={mentionCard.quote}
                                mentionClassName="font-extrabold underline decoration-white/60"
                              />
                            </p>
                          ) : (
                            <p className="text-xs font-semibold text-white/90">
                              Tap to view Blink story
                            </p>
                          )}
                          {mentionCard.musicTitle && (
                            <div className="flex items-center gap-1 text-[10px] font-semibold text-white/85 truncate">
                              <Music2 className="w-3 h-3 shrink-0" />
                              <span className="truncate">
                                {mentionCard.musicTitle}
                                {mentionCard.musicArtist ? ` · ${mentionCard.musicArtist}` : ''}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : mentionCard.mentionSource === 'note' && noteTheme ? (
                      <div className={`rounded-2xl p-3 space-y-1.5 ${noteTheme.cardClass}`}>
                        <p
                          className={`text-xs sm:text-sm font-bold leading-snug line-clamp-3 break-words ${noteTheme.textClass}`}
                        >
                          <MentionText
                            text={mentionCard.quote}
                            mentionClassName="font-extrabold underline decoration-current/60"
                          />
                        </p>
                        {mentionCard.musicTitle && (
                          <div
                            className={`flex items-center gap-1 text-[10px] font-semibold truncate ${noteTheme.accentClass}`}
                          >
                            <Music2 className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              {mentionCard.musicTitle}
                              {mentionCard.musicArtist ? ` · ${mentionCard.musicArtist}` : ''}
                            </span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-2xl bg-black/30 border border-white/15 overflow-hidden">
                        {mentionCard.previewImageUrl && (
                          <img
                            src={mentionCard.previewImageUrl}
                            alt="Mention preview"
                            referrerPolicy="no-referrer"
                            className="w-full h-32 object-cover group-hover/mention:scale-[1.02] transition-transform"
                          />
                        )}
                        <div className="p-2.5 space-y-1">
                          {mentionCard.quote && (
                            <p className="text-xs font-medium text-white leading-snug line-clamp-3 break-words">
                              {mentionCard.mentionSource === 'comment'
                                ? `“${mentionCard.quote}”`
                                : mentionCard.quote}
                            </p>
                          )}
                          {mentionCard.mentionSource === 'comment' && mentionCard.sparkCaption && (
                            <p className="text-[10px] text-white/65 truncate">
                              On Spark: {mentionCard.sparkCaption}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/25 group-hover/mention:bg-black/40 border border-white/10 text-[11px] font-bold text-white transition-colors">
                      <span>{actionLabel}</span>
                      <ArrowUpRight className="w-3.5 h-3.5 opacity-80 shrink-0" />
                    </div>
                  </button>
                );
              })()
            ) : officialAlert ? (
              (() => {
                const prefix = `${officialAlert.title}\n\n`;
                const bodyText = message.text.startsWith(prefix)
                  ? message.text.slice(prefix.length)
                  : message.text;
                return (
                  <OfficialAlertCard
                    alert={officialAlert}
                    bodyText={bodyText}
                    reactions={message.reactions}
                    currentUserId={currentUserId}
                    searchHighlight={searchHighlight}
                    onNavigateTab={onNavigateTab}
                    onToggleReaction={(emoji) => onToggleReaction(message, emoji)}
                    onVotePollOption={(idx) => onVoteOfficialPoll?.(message, idx)}
                    onOpenComments={
                      isBroadcastChannel && !message.is_deleted && onOpenComments
                        ? () => onOpenComments(message)
                        : undefined
                    }
                    commentCount={commentCount}
                  />
                );
              })()
            ) : isJumboEmojiMessage ? (
              <div
                className={`flex items-center gap-2 py-1 ${
                  isMine ? 'justify-end' : 'justify-start'
                }`}
              >
                {emojiOnlyInfo.emojis.map((em, idx) => (
                  <AnimatedEmoji
                    key={`${message.id}-je-${idx}`}
                    emoji={em}
                    size={
                      emojiOnlyInfo.count === 1
                        ? 'jumbo1'
                        : emojiOnlyInfo.count === 2
                        ? 'jumbo2'
                        : 'jumbo3'
                    }
                    animate="always"
                    showAmbient={emojiOnlyInfo.count <= 2}
                    interactive
                    delayMs={idx * 170}
                  />
                ))}
                {message.is_edited && (
                  <span className="self-end text-[10px] text-zinc-400/80">(edited)</span>
                )}
              </div>
            ) : (
              <div className="min-w-0 max-w-full whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                <span>
                  <HighlightedMessageText
                    text={message.text}
                    query={searchHighlight}
                    animateInline={animateInlineEmojis}
                  />
                </span>
                {message.is_edited && (
                  <span className="ml-1.5 text-[10px] opacity-60">(edited)</span>
                )}
                {!isPendingScheduled &&
                  (() => {
                    const firstUrl = extractFirstHttpUrl(message.text);
                    return firstUrl ? <LinkPreviewCard url={firstUrl} isMine={isMine} /> : null;
                  })()}
              </div>
            )}
            </div>
          </div>

          {/* Desktop hover quick actions on right for received messages */}
          {!isMine && !message.is_deleted && (
            <div className="hidden md:flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => onQuickHeart(message)}
                title="Quick Heart"
                aria-label="Quick Heart"
                className="p-1.5 rounded-full text-zinc-400 hover:text-rose-400 hover:bg-white/10"
              >
                <Heart className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onOpenReactionWheel(message)}
                title="React"
                aria-label="React"
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <SmilePlus className="w-3.5 h-3.5" />
              </button>
              {onToggleStar && (
                <button
                  type="button"
                  onClick={() => onToggleStar(message)}
                  title={isStarred ? 'Unstar message' : 'Star message'}
                  aria-label={isStarred ? 'Unstar message' : 'Star message'}
                  className={`p-1.5 rounded-full hover:bg-white/10 ${
                    isStarred ? 'text-amber-400' : 'text-zinc-400 hover:text-amber-400'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${isStarred ? 'fill-amber-400' : ''}`} />
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  isBroadcastChannel && onOpenComments
                    ? onOpenComments(message)
                    : onReply(message)
                }
                title={isBroadcastChannel ? 'Comments' : 'Reply'}
                aria-label={isBroadcastChannel ? 'Comments' : 'Reply'}
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                {isBroadcastChannel ? (
                  <MessageSquare className="w-3.5 h-3.5" />
                ) : (
                  <Reply className="w-3.5 h-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onOpenReactionWheel(message)}
                title="More actions"
                aria-label="More actions"
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Reaction Badges */}
        {reactionEntries.length > 0 && (() => {
          const uniqueReactorIds: string[] = [];
          const seenReactorIds = new Set<string>();
          for (const [, uids] of reactionEntries) {
            for (const uid of uids) {
              if (!seenReactorIds.has(uid)) {
                seenReactorIds.add(uid);
                uniqueReactorIds.push(uid);
              }
            }
          }
          const canInspectInGroup = isGroup && Boolean(onInspectReactions);

          return (
            <div className="flex flex-wrap items-center gap-1 mt-1 px-1">
              {reactionEntries.map(([emoji, userIds]) => {
                const reacted = userIds.includes(currentUserId);
                const isAvatarReact = isAvatarReactionKey(emoji);
                const isTagReact = isTagReactionKey(emoji);
                const avatarMood = isAvatarReact ? getAvatarReactionMood(emoji) : null;
                const reactorNames = userIds
                  .slice(0, 5)
                  .map((uid) =>
                    uid === currentUserId
                      ? 'You'
                      : usersById[uid]?.display_name?.split(' ')[0] || 'Member'
                  )
                  .join(', ');
                const extraCount = userIds.length > 5 ? ` +${userIds.length - 5}` : '';

                return (
                  <button
                    key={emoji}
                    type="button"
                    title={
                      canInspectInGroup
                        ? `${reactorNames}${extraCount} — Tap to see who reacted`
                        : `${reactorNames}${extraCount}`
                    }
                    onClick={() =>
                      canInspectInGroup
                        ? onInspectReactions!(message, emoji)
                        : onToggleReaction(message, emoji)
                    }
                    className={`px-2 py-0.5 rounded-full text-xs flex items-center gap-1 border md:backdrop-blur-md active:scale-90 hover:scale-105 transition-transform duration-150 ${
                      reacted
                        ? 'bg-violet-700/80 md:bg-violet-600/35 border-fuchsia-400/55 text-white shadow-[0_2px_10px_rgba(192,38,211,0.28)]'
                        : 'bg-[#151721]/95 md:bg-[#151721]/90 border-white/10 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    {isAvatarReact ? (
                      <>
                        <span className="flex items-center -space-x-1.5">
                          {userIds.slice(0, 3).map((uid) => {
                            const reactor = usersById[uid];
                            const syncedCustom = reactor?.vault_settings?.customAvatar;
                            const useCustomVector =
                              Boolean(syncedCustom) || uid === currentUserId || !reactor?.avatar_url;
                            const cfg =
                              syncedCustom ||
                              (uid === currentUserId
                                ? loadCustomAvatarConfig(uid)
                                : getDefaultAvatarConfig(uid));
                            return useCustomVector ? (
                              <span
                                key={uid}
                                className="w-4 h-4 rounded-full overflow-hidden ring-1 ring-[#151721] inline-flex items-center justify-center bg-zinc-900"
                              >
                                <CustomAvatarSvg config={cfg} size={16} className="rounded-full" />
                              </span>
                            ) : (
                              <img
                                key={uid}
                                src={reactor.avatar_url}
                                alt=""
                                referrerPolicy="no-referrer"
                                className="w-4 h-4 rounded-full object-cover ring-1 ring-[#151721]"
                              />
                            );
                          })}
                        </span>
                        <AnimatedEmoji emoji={avatarMood?.emoji || '😎'} size="xs" animate="hover" />
                        {userIds.length > 1 && (
                          <span className="font-mono-num text-[10px]">{userIds.length}</span>
                        )}
                      </>
                    ) : isTagReact ? (
                      <>
                        <span className="font-black tracking-wide text-[10px] text-fuchsia-200">
                          {getTagReactionText(emoji)}
                        </span>
                        <span className="font-mono-num text-[10px]">{userIds.length}</span>
                      </>
                    ) : (
                      <>
                        <AnimatedEmoji emoji={emoji} size="sm" animate="hover" />
                        <span className="font-mono-num text-[10px]">{userIds.length}</span>
                      </>
                    )}
                  </button>
                );
              })}

              {canInspectInGroup && uniqueReactorIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => onInspectReactions!(message, 'all')}
                  title="See who reacted"
                  aria-label={`See who reacted (${uniqueReactorIds.length})`}
                  className="px-1.5 py-0.5 rounded-full bg-[#151721]/95 border border-white/10 hover:border-fuchsia-400/45 hover:bg-white/10 inline-flex items-center gap-1 active:scale-95 transition-all"
                >
                  <span className="flex items-center -space-x-1.5">
                    {uniqueReactorIds.slice(0, 3).map((uid) => {
                      const reactor = usersById[uid];
                      return (
                        <img
                          key={uid}
                          src={reactor?.avatar_url || getUserAvatarFallback(reactor?.handle || uid)}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-3.5 h-3.5 rounded-full object-cover ring-1 ring-[#151721]"
                        />
                      );
                    })}
                  </span>
                  {uniqueReactorIds.length > 3 && (
                    <span className="text-[10px] font-mono-num text-zinc-400">
                      +{uniqueReactorIds.length - 3}
                    </span>
                  )}
                </button>
              )}
            </div>
          );
        })()}

        {/* Broadcast Channel Post Comments Trigger */}
        {isBroadcastChannel && !message.is_deleted && !officialAlert && onOpenComments && (
          <button
            type="button"
            onClick={() => onOpenComments(message)}
            className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-emerald-500/15 border border-white/10 hover:border-emerald-500/35 text-[11px] font-semibold text-zinc-200 hover:text-emerald-200 transition-colors"
          >
            <MessageSquare className="w-3 h-3 text-emerald-400 shrink-0" />
            <span className="font-mono-num">
              {commentCount > 0
                ? `${commentCount} comment${commentCount === 1 ? '' : 's'}`
                : 'Comment'}
            </span>
          </button>
        )}

        {/* Timestamp & Read Receipts (shown at cluster end, or when pinned/timed/pending/tapped) */}
        {(() => {
          const expAt = !message.is_deleted ? getMessageDisappearingExpiresAt(message) : null;
          const shouldShowFooter =
            !isGroupedWithNext ||
            showMetaInline ||
            isStarred ||
            Boolean(expAt) ||
            isOfflinePending ||
            isPendingScheduled ||
            reactionEntries.length > 0;
          if (!shouldShowFooter) return null;

          const needsFooterPill =
            isJumboEmojiMessage ||
            message.type === 'sticker' ||
            isStandaloneMusicCard ||
            isStandaloneRichCard ||
            Boolean(theme.liveType);

          return (
            <div
              className={`flex items-center gap-1 mt-0.5 text-[10px] font-mono-num ${
                needsFooterPill
                  ? 'px-2 py-0.5 rounded-full bg-black/70 md:bg-black/45 md:backdrop-blur-md border border-white/[0.08] text-zinc-200/95 shadow-sm'
                  : 'px-1 text-zinc-400/90'
              }`}
            >
              {expAt && (() => {
                const rem = formatDisappearingRemaining(expAt);
                return (
                  <span
                    title={`Disappears in ${rem}`}
                    className="inline-flex items-center gap-0.5 text-cyan-400/90 shrink-0"
                  >
                    <Timer className="w-2.5 h-2.5" />
                    <span>{rem}</span>
                  </span>
                );
              })()}
              {isStarred && !message.is_deleted && (
                <Star
                  className="w-2.5 h-2.5 text-amber-400 fill-amber-400 shrink-0"
                  aria-label="Starred message"
                />
              )}
              <span>
                {isOfflinePending
                  ? `${timeLabel} · Queued`
                  : isPendingScheduled
                  ? `Sends ${scheduledLabel}`
                  : timeLabel}
              </span>
              {isMine && !message.is_deleted && (() => {
                const seenOtherIds = isGroup
                  ? (message.seen_by || []).filter(
                      (uid) => uid !== message.sender_id && uid !== currentUserId
                    )
                  : [];
                return (
                  <span className="inline-flex items-center gap-1">
                    {isOfflinePending ? (
                      <Clock
                        className="w-3 h-3 text-amber-400 inline"
                        aria-label="Waiting for network"
                      />
                    ) : isPendingScheduled ? (
                      <Clock className="w-3 h-3 text-sky-400 inline" />
                    ) : message.is_read ? (
                      <>
                        <CheckCheck className="w-3.5 h-3.5 text-fuchsia-400 inline" />
                        {message.type === 'music' && (
                          <span className="text-[10px] text-fuchsia-400 font-sans font-semibold">Seen</span>
                        )}
                      </>
                    ) : (
                      <>
                        <Check className="w-3.5 h-3.5 text-zinc-500 inline" />
                        {message.type === 'music' && (
                          <span className="text-[10px] text-zinc-500 font-sans">Sent</span>
                        )}
                      </>
                    )}
                    {isGroup &&
                      !isOfflinePending &&
                      !isPendingScheduled &&
                      seenOtherIds.length > 0 &&
                      onOpenMessageInfo && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenMessageInfo(message);
                          }}
                          title={`Seen by ${seenOtherIds.length} member${seenOtherIds.length === 1 ? '' : 's'}`}
                          aria-label={`Seen by ${seenOtherIds.length} member${seenOtherIds.length === 1 ? '' : 's'}`}
                          className="inline-flex items-center gap-1 pl-0.5 pr-1 py-0.5 rounded-full hover:bg-white/10 active:scale-95 transition-all"
                        >
                          <span className="flex items-center -space-x-1">
                            {seenOtherIds.slice(0, 3).map((uid) => {
                              const viewer = usersById[uid];
                              return (
                                <img
                                  key={uid}
                                  src={
                                    viewer?.avatar_url ||
                                    getUserAvatarFallback(viewer?.handle || uid)
                                  }
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="w-3.5 h-3.5 rounded-full object-cover ring-1 ring-[#0b0c12]"
                                />
                              );
                            })}
                          </span>
                          {seenOtherIds.length > 3 && (
                            <span className="text-[9px] text-zinc-300 font-mono-num">
                              +{seenOtherIds.length - 3}
                            </span>
                          )}
                        </button>
                      )}
                  </span>
                );
              })()}
            </div>
          );
        })()}
      </div>
    </div>
  );
});
