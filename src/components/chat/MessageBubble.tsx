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
  Music2,
  Pause,
  Play,
  Reply,
  SmilePlus,
  Sparkles,
  Star,
  Timer,
} from 'lucide-react';
import { AppTab, ChatAmaQuestion, ChatTheme, EventRsvpStatus, Message, UserProfile } from '../../types';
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
import { CustomAvatarSvg } from './AvatarStickerStudio';
import { AmaBoxMessageBubble } from './AmaBoxMessageBubble';
import { EventMessageBubble } from './EventMessageBubble';
import { JamInviteMessageBubble } from './JamInviteMessageBubble';
import { MusicMessageBubble } from './MusicMessageBubble';
import { PollMessageBubble } from './PollMessageBubble';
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
import { OFFICIAL_ALERT_CATEGORIES, getOfficialAlertMeta } from '../../lib/officialAlerts';
import { NOTE_THEMES } from '../../lib/constants';
import { parseMentionChatCard } from '../../lib/mentions';
import { MentionText } from '../common/MentionAutocomplete';
import { LinkPreviewCard } from './LinkPreviewCard';
import {
  formatDisappearingRemaining,
  getMessageDisappearingExpiresAt,
} from '../../lib/disappearingMessages';

interface MessageBubbleProps {
  message: Message;
  isMine: boolean;
  isGroup: boolean;
  isGroupedWithPrev?: boolean;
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
  onJumpToMessage: (messageId: string) => void;
  onOpenReactionWheel: (msg: Message) => void;
  onQuickHeart: (msg: Message) => void;
  onToggleReaction: (msg: Message, emoji: string) => void;
  onRevealHidden: (msg: Message) => void;
  onOpenViewOnce: (msg: Message) => void;
  onVotePoll: (msg: Message, optionId: string) => void;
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
  onSubmitChatAma?: (msg: Message, text: string) => Promise<boolean>;
  onAnswerChatAmaToBlink?: (msg: Message, q: ChatAmaQuestion) => void;
  activeReactionPulse?: { kind: ReactionEffectKind; key: number } | null;
}

function HighlightedChunk({ text, query }: { text: string; query?: string }) {
  const q = (query || '').trim();
  if (!q) return <>{text}</>;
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
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

function getInternalInviteCodeFromUrl(href: string): string | null {
  try {
    const parsed = new URL(href);
    const joinParam = parsed.searchParams.get('join');
    if (!joinParam) return null;
    const sameOrigin =
      typeof window !== 'undefined' && parsed.origin === window.location.origin;
    if (!sameOrigin && !parsed.hostname.toLowerCase().includes('gupshup')) return null;
    return extractInviteCodeFromInput(joinParam) || null;
  } catch {
    return null;
  }
}

function HighlightedMessageText({ text, query }: { text: string; query?: string }) {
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
                <HighlightedChunk text={seg.value} query={query} />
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
              <HighlightedChunk text={seg.value} query={query} />
            </a>
          );
        }

        return <HighlightedChunk key={idx} text={seg.value} query={query} />;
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

  const toggle = () => {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      el.play().catch(() => {});
      setPlaying(true);
    }
  };

  const bars = waveform && waveform.length > 0 ? waveform : [24, 52, 70, 40, 88, 60, 35, 76, 48, 66, 30, 54, 42, 68, 36];
  const mins = Math.floor((durationSec || 0) / 60);
  const secs = String((durationSec || 0) % 60).padStart(2, '0');

  return (
    <div className="flex items-center gap-3 min-w-[180px] sm:min-w-[200px] py-0.5">
      <audio
        ref={audioRef}
        src={url}
        onEnded={() => setPlaying(false)}
        onPause={() => setPlaying(false)}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? 'Pause voice note' : 'Play voice note'}
        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-transform ${
          isMine ? 'bg-white/20 text-white' : 'bg-violet-600 text-white'
        }`}
      >
        {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
      </button>
      <div className="flex-1 flex items-center gap-0.5 h-6">
        {bars.slice(0, 18).map((val, idx) => (
          <span
            key={idx}
            className={`w-1 rounded-full ${isMine ? 'bg-white/80' : 'bg-fuchsia-400/80'}`}
            style={{ height: `${Math.max(20, val)}%` }}
          />
        ))}
      </div>
      <span className="text-[10px] font-mono-num opacity-80 shrink-0">
        {mins}:{secs}
      </span>
    </div>
  );
}

export function MessageBubble({
  message,
  isMine,
  isGroup,
  isGroupedWithPrev = false,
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
  onJumpToMessage,
  onOpenReactionWheel,
  onQuickHeart,
  onToggleReaction,
  onRevealHidden,
  onOpenViewOnce,
  onVotePoll,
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
  onSubmitChatAma,
  onAnswerChatAmaToBlink,
  activeReactionPulse = null,
}: MessageBubbleProps) {
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);
  const swipeLockedVertical = useRef(false);
  const lastTapRef = useRef(0);
  const touchDoubleTapAtRef = useRef(0);
  const longPressTriggeredRef = useRef(false);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [heartPop, setHeartPop] = useState(false);
  const longPressTimer = useRef<number | null>(null);

  const isRevealed = !message.is_hidden || message.revealed_by?.includes(currentUserId);
  const alreadyViewedOnce = message.is_view_once && message.viewed_by?.includes(currentUserId);

  const reactionEntries = Object.entries(message.reactions || {}).filter(
    ([, users]) => users && users.length > 0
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
  const amaBox =
    !message.is_deleted && !message.is_view_once && isRevealed
      ? parseChatAmaBox(message.media_meta)
      : null;
  const officialAlert =
    !message.is_deleted && !message.is_view_once && isRevealed
      ? getOfficialAlertMeta(message.media_meta)
      : null;
  const mentionCard =
    !message.is_deleted && !message.is_view_once && isRevealed
      ? parseMentionChatCard(message.media_meta)
      : null;
  const isStandaloneRichCard =
    Boolean(jamInvite || amaBox) && !message.reply_to_preview && !isPendingScheduled;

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
      className={`chat-bubble-touch-guard select-none md:select-text relative group flex items-end gap-2 transition-all duration-150 ${
        isMine ? 'justify-end' : 'justify-start'
      } ${isGroupedWithPrev ? 'mt-0.5' : 'mt-2.5'} ${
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
        isGroupedWithPrev ? (
          <div className="w-7 shrink-0" />
        ) : (
          <button
            type="button"
            onClick={() => sender && onViewProfile?.(sender.id)}
            className="shrink-0 mb-1"
            aria-label={`View ${senderDisplayName}'s profile`}
          >
            <img
              src={sender?.avatar_url || getUserAvatarFallback(sender?.handle || 'user')}
              alt={senderDisplayName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover"
            />
          </button>
        )
      )}

      <div className={`flex flex-col max-w-[85%] sm:max-w-[72%] ${isMine ? 'items-end' : 'items-start'}`}>
        {!isMine && isGroup && !isGroupedWithPrev && (
          <button
            type="button"
            onClick={() => sender && onViewProfile?.(sender.id)}
            className="text-[11px] font-semibold text-zinc-400 hover:text-fuchsia-300 ml-2 mb-0.5 text-left inline-flex items-center gap-1"
          >
            <span>{senderDisplayName}</span>
            <VerificationBadge tier={getUserVerificationTier(sender)} size="xs" />
          </button>
        )}

        <div className="relative flex items-center gap-1.5">
          {/* Desktop hover quick actions on left for sent messages */}
          {isMine && !message.is_deleted && (
            <div className="hidden md:flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => onOpenReactionWheel(message)}
                title="React / More"
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <SmilePlus className="w-3.5 h-3.5" />
              </button>
              {onToggleStar && (
                <button
                  type="button"
                  onClick={() => onToggleStar(message)}
                  title={isStarred ? 'Unstar message' : 'Star message'}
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
            onDoubleClick={(e) => {
              const target = e.target as HTMLElement | null;
              if (target?.closest('input, textarea, button, a')) return;
              if (Date.now() - touchDoubleTapAtRef.current < 500) return;
              window.getSelection()?.removeAllRanges();
              triggerQuickHeart();
            }}
            className={`chat-bubble-touch-guard relative text-sm leading-relaxed break-words select-none md:select-text transition-shadow duration-300 ${
              isStandaloneMusicCard || isStandaloneRichCard
                ? 'rounded-[1.75rem] p-0 bg-transparent shadow-none'
                : message.is_deleted
                ? 'rounded-2xl px-3.5 py-2.5 shadow-sm bg-white/[0.04] border border-white/10 text-zinc-500 italic'
                : message.type === 'sticker'
                ? 'rounded-2xl bg-transparent shadow-none p-0'
                : isMine
                ? `rounded-2xl px-3.5 py-2.5 shadow-sm ${theme.sentBubbleClass}`
                : `rounded-2xl px-3.5 py-2.5 shadow-sm ${theme.receivedBubbleClass}`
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
            <div className="relative z-10">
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
                className="w-full text-left mb-2 px-2.5 py-1.5 rounded-xl bg-black/25 border border-white/10 text-xs block hover:bg-black/35 transition-colors"
              >
                <div className="font-bold opacity-90 truncate">
                  {message.reply_to_preview.senderName}
                </div>
                <div className="opacity-75 truncate">
                  {message.reply_to_preview.text || message.reply_to_preview.type}
                </div>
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
                <span className="text-lg">{message.hidden_emoji || '👀'}</span>
                <span>Tap to reveal hidden message</span>
              </button>
            ) : message.type === 'poll' ? (
              <PollMessageBubble
                message={message}
                currentUserId={currentUserId}
                onVote={(optId) => onVotePoll(message, optId)}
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
                <img
                  src={message.media_url}
                  alt={message.type === 'doodle' ? 'Hand-drawn doodle' : 'Chat photo'}
                  referrerPolicy="no-referrer"
                  className="max-h-72 rounded-xl object-cover"
                />
                {message.text && <p>{message.text}</p>}
              </div>
            ) : (message.type === 'gif' || message.type === 'sticker') && message.media_url ? (
              <div className="space-y-1">
                <img
                  src={message.media_url}
                  alt={message.type}
                  referrerPolicy="no-referrer"
                  className={`${
                    message.type === 'sticker'
                      ? 'w-36 h-36 sm:w-40 sm:h-40 object-contain drop-shadow-[0_10px_20px_rgba(0,0,0,0.45)]'
                      : 'max-h-60 rounded-xl object-cover'
                  }`}
                />
                {message.text && <p className="text-xs pt-1">{message.text}</p>}
              </div>
            ) : message.type === 'spark_share' ? (
              <button
                type="button"
                onClick={() => message.media_meta?.sparkId && onOpenSpark?.(message.media_meta.sparkId)}
                className="text-left space-y-2 min-w-[200px]"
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
                const noteTheme =
                  typeof meta.noteThemeId === 'string'
                    ? NOTE_THEMES.find((t) => t.id === meta.noteThemeId)
                    : null;
                const canOpenStory = Boolean(
                  isStoryReply && blinkAuthorId && !blinkExpired && onOpenBlink
                );
                const canOpenNote = Boolean(!isStoryReply && noteAuthorId && onOpenNote);
                const isSingleQuickEmoji =
                  message.text.trim().length <= 4 &&
                  /^[\p{Emoji}\u200d\ufe0f]+$/u.test(message.text.trim());

                return (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold opacity-75">
                      <Sparkles className="w-3 h-3 shrink-0" />
                      <span>
                        {isStoryReply
                          ? blinkExpired
                            ? 'Replied to expired Blink'
                            : 'Replied to Blink'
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
                        className={`w-full text-left px-3 py-2 rounded-2xl border border-white/15 ${
                          noteTheme ? noteTheme.cardClass : 'bg-black/25'
                        } ${canOpenNote ? 'hover:brightness-110 cursor-pointer transition-all' : 'cursor-default'}`}
                      >
                        <p className={`text-xs line-clamp-2 font-medium ${noteTheme ? noteTheme.textClass : 'opacity-90 italic'}`}>
                          “{meta.quote}”
                        </p>
                      </button>
                    )}

                    <p className={isSingleQuickEmoji ? 'text-2xl leading-tight' : ''}>
                      {message.text}
                    </p>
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
            ) : amaBox ? (
              <AmaBoxMessageBubble
                amaBox={amaBox}
                currentUserId={currentUserId}
                onSubmitQuestion={(txt) =>
                  onSubmitChatAma ? onSubmitChatAma(message, txt) : Promise.resolve(false)
                }
                onAnswerToBlink={(q) => onAnswerChatAmaToBlink?.(message, q)}
              />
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
                    className="w-full min-w-[215px] max-w-[285px] text-left space-y-2 group/mention"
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
                const cat = OFFICIAL_ALERT_CATEGORIES[officialAlert.category];
                const prefix = `${officialAlert.title}\n\n`;
                const bodyText = message.text.startsWith(prefix)
                  ? message.text.slice(prefix.length)
                  : message.text;
                return (
                  <div className="space-y-2 min-w-[210px] sm:min-w-[250px]">
                    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                      <span className={`w-1.5 h-1.5 rounded-full ${cat.dotClass}`} />
                      <span className={cat.accentText}>{cat.kicker}</span>
                      <span className="text-zinc-400 font-medium normal-case tracking-normal">
                        · Official GupShup Update
                      </span>
                    </div>
                    <div className="text-sm font-extrabold text-white leading-snug">
                      {officialAlert.title}
                    </div>
                    {bodyText && (
                      <div className="text-xs sm:text-[13px] text-zinc-100/90 leading-relaxed whitespace-pre-wrap">
                        <HighlightedMessageText text={bodyText} query={searchHighlight} />
                      </div>
                    )}
                    {officialAlert.actionTab && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateTab?.(officialAlert.actionTab!);
                          }}
                          className="min-h-[38px] w-full px-3 py-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
                        >
                          <span>{officialAlert.ctaLabel || 'Open Section'}</span>
                          <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              <div>
                <span>
                  <HighlightedMessageText text={message.text} query={searchHighlight} />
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
            <div className="hidden md:flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => onQuickHeart(message)}
                title="Quick Heart"
                className="p-1.5 rounded-full text-zinc-400 hover:text-rose-400 hover:bg-white/10"
              >
                <Heart className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onOpenReactionWheel(message)}
                title="React / More"
                className="p-1.5 rounded-full text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <SmilePlus className="w-3.5 h-3.5" />
              </button>
              {onToggleStar && (
                <button
                  type="button"
                  onClick={() => onToggleStar(message)}
                  title={isStarred ? 'Unstar message' : 'Star message'}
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
        </div>

        {/* Reaction Badges */}
        {reactionEntries.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1 px-1">
            {reactionEntries.map(([emoji, userIds]) => {
              const reacted = userIds.includes(currentUserId);
              const isAvatarReact = isAvatarReactionKey(emoji);
              const isTagReact = isTagReactionKey(emoji);
              const avatarMood = isAvatarReact ? getAvatarReactionMood(emoji) : null;

              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onToggleReaction(message, emoji)}
                  className={`px-2 py-0.5 rounded-full text-xs flex items-center gap-1 border backdrop-blur-md active:scale-90 hover:scale-105 transition-all duration-150 ${
                    reacted
                      ? 'bg-violet-600/35 border-fuchsia-400/55 text-white shadow-[0_2px_10px_rgba(192,38,211,0.28)]'
                      : 'bg-[#151721]/90 border-white/10 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {isAvatarReact ? (
                    <>
                      <span className="flex items-center -space-x-1.5">
                        {userIds.slice(0, 3).map((uid) => {
                          const reactor = usersById[uid];
                          const useCustomVector = uid === currentUserId || !reactor?.avatar_url;
                          const cfg =
                            uid === currentUserId
                              ? loadCustomAvatarConfig(uid)
                              : getDefaultAvatarConfig(uid);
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
                      <span className="text-xs leading-none">{avatarMood?.emoji || '😎'}</span>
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
                      <span>{emoji}</span>
                      <span className="font-mono-num text-[10px]">{userIds.length}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Broadcast Channel Post Comments Trigger */}
        {isBroadcastChannel && !message.is_deleted && onOpenComments && (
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

        {/* Timestamp & Read Receipts */}
        <div className="flex items-center gap-1 mt-0.5 px-1 text-[10px] text-zinc-500 font-mono-num">
          {(() => {
            const expAt = !message.is_deleted ? getMessageDisappearingExpiresAt(message) : null;
            if (!expAt) return null;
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
          {isMine && !message.is_deleted && (
            <span className="inline-flex items-center gap-0.5">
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
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
