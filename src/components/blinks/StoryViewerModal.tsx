import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Eye,
  Flag,
  Heart,
  Layers,
  Loader2,
  MessageCircle,
  Music2,
  Plus,
  Repeat2,
  Search,
  Send,
  Smile,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer, useMusicProgress } from '../../contexts/MusicPlayerContext';
import {
  BlinkAddYoursChainSeed,
  blinkToHighlightItem,
  canViewerSeeBlink,
  getBlinkAddYoursEntries,
  getBlinkDisplayMood,
  getBlinkMentionChips,
  getBlinkStickers,
  getBlinkYouTubeClip,
  isCloseFriendsBlink,
  isUserMentionedInBlink,
  parseBlinkResharePayload,
} from '../../lib/blinkExtras';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { canViewerSeePrivateAccount, getFollowingIdSet } from '../../lib/privacy';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { BlinkStory } from '../../types';
import { MentionSuggestionList, MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { BlinkReshareCard } from './BlinkReshareCard';
import { BlinkStickerOverlay } from './BlinkStickerOverlay';
import { BlinkYouTubePlayer } from './BlinkYouTubePlayer';
import { ReshareToBlinkModal } from './ReshareToBlinkModal';
import { ReportModal, ReportTarget } from '../modals/ReportModal';

interface StoryViewerModalProps {
  authorId: string | null;
  initialBlinkId?: string | null;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
  onOpenSpark?: (sparkId: string) => void;
  onJoinAddYours?: (seed: BlinkAddYoursChainSeed) => void;
  onSwitchBlink?: (authorId: string, blinkId: string) => void;
}

const BLINK_QUICK_REACTIONS = ['🔥', '❤️', '😂', '😮', '😍', '👏'];

function formatViewedAgo(iso?: string | null): string {
  if (!iso) return 'Viewed';
  const diffMs = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diffMs) || diffMs < 60_000) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export function StoryViewerModal({
  authorId,
  initialBlinkId,
  onClose,
  onViewProfile,
  onHashtagClick,
  onOpenSpark,
  onJoinAddYours,
  onSwitchBlink,
}: StoryViewerModalProps) {
  const {
    currentUser,
    usersById,
    follows,
    blinks,
    blinkCommentsByBlink,
    markBlinkViewed,
    toggleBlinkLike,
    deleteBlink,
    interactWithBlinkSticker,
    loadBlinkComments,
    loadAuthorBlinks,
    addBlinkComment,
    saveBlinkToHighlight,
    openOrCreateDirectChat,
    sendMessage,
  } = useApp();
  const {
    playTrack,
    resumeTrack,
    pause,
    isPlaying,
    activeContextId,
    lastEndedContextId,
    endedSignal,
  } = useMusicPlayer();
  const { progress: audioProgress } = useMusicProgress();

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [userPausedMusic, setUserPausedMusic] = useState(false);
  const [slideProgress, setSlideProgress] = useState(0);
  const [ytProgress, setYtProgress] = useState(0);
  const [ytFallbackActive, setYtFallbackActive] = useState(false);
  const [audioFallbackActive, setAudioFallbackActive] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [replyCursor, setReplyCursor] = useState(0);
  const [showViewers, setShowViewers] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);
  const [repostBlinkTarget, setRepostBlinkTarget] = useState<BlinkStory | null>(null);
  const [inspectChain, setInspectChain] = useState<BlinkAddYoursChainSeed | null>(null);
  const [newHighlightName, setNewHighlightName] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [reportNotice, setReportNotice] = useState('');
  const [confirmDeleteBlink, setConfirmDeleteBlink] = useState(false);
  const [deletingBlink, setDeletingBlink] = useState(false);
  const [showQuickReactions, setShowQuickReactions] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [replyToast, setReplyToast] = useState<string | null>(null);
  const [reactionBurst, setReactionBurst] = useState<{ emoji: string; key: number } | null>(null);
  const [viewerSearch, setViewerSearch] = useState('');
  const replyInputRef = useRef<HTMLInputElement | null>(null);
  const handledEndedSignalRef = useRef<number>(endedSignal);
  const slideProgressRef = useRef<number>(0);
  const wasPausedRef = useRef<boolean>(false);

  const author = authorId ? usersById[authorId] : null;
  const followingIds = getFollowingIdSet(follows, currentUser?.id);
  const authorStories = blinks.filter(
    (b) =>
      b.author_id === authorId &&
      new Date(b.expires_at) > new Date() &&
      canViewerSeeBlink(b, currentUser?.id, author, followingIds, usersById)
  );
  const currentStory = authorStories[index] || authorStories[0];
  const slideContextId = currentStory ? `blink_${currentStory.id}` : null;
  const youtubeClip = getBlinkYouTubeClip(currentStory);
  const hasYouTubeClip = Boolean(youtubeClip);
  const hasSong = Boolean(!hasYouTubeClip && currentStory?.music_track?.previewUrl);
  const isViewerPaused =
    paused ||
    userPausedMusic ||
    showViewers ||
    showComments ||
    showHighlightPicker ||
    showQuickReactions ||
    sendingReply ||
    confirmDeleteBlink ||
    deletingBlink ||
    Boolean(inspectChain) ||
    Boolean(repostBlinkTarget) ||
    Boolean(reportTarget);
  const isThisSlideAudioActive = Boolean(
    hasSong && slideContextId && activeContextId === slideContextId
  );

  const advanceToNext = () => {
    if (index < authorStories.length - 1) {
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  };

  useEffect(() => {
    const startIdx = initialBlinkId
      ? authorStories.findIndex((s) => s.id === initialBlinkId)
      : -1;
    setIndex(startIdx >= 0 ? startIdx : 0);
    slideProgressRef.current = 0;
    wasPausedRef.current = false;
    setSlideProgress(0);
    setYtProgress(0);
    setYtFallbackActive(false);
    setUserPausedMusic(false);
    setAudioFallbackActive(false);
    setShowViewers(false);
    setShowComments(false);
    setShowHighlightPicker(false);
    setInspectChain(null);
    setRepostBlinkTarget(null);
    setReportTarget(null);
    setConfirmDeleteBlink(false);
    setDeletingBlink(false);
    setShowQuickReactions(false);
    setViewerSearch('');
    setReplyToast(null);
    setReactionBurst(null);
    if (authorId && canViewerSeePrivateAccount(usersById[authorId], currentUser?.id, followingIds)) {
      loadAuthorBlinks(authorId);
    }
  }, [authorId, initialBlinkId, loadAuthorBlinks]);

  // Preload next 2 story images & preview audio so advancing has zero buffering pause
  const upcomingStoriesKey = authorStories
    .slice(index + 1, index + 3)
    .map((s) => `${s.id}:${s.image_url || ''}:${s.music_track?.previewUrl || ''}`)
    .join('|');

  useEffect(() => {
    if (!authorId || !upcomingStoriesKey) return;
    const preloadedAudio: HTMLAudioElement[] = [];
    const upcoming = authorStories.slice(index + 1, index + 3);
    upcoming.forEach((story) => {
      if (story.media_type === 'image' && story.image_url) {
        const img = new Image();
        img.decoding = 'async';
        img.src = optimizeCloudinaryUrl(story.image_url, { width: 1080 });
      }
      if (story.music_track?.previewUrl) {
        const a = new Audio();
        a.preload = 'auto';
        a.src = story.music_track.previewUrl;
        preloadedAudio.push(a);
      }
    });
    return () => {
      preloadedAudio.forEach((a) => {
        a.src = '';
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authorId, index, upcomingStoriesKey]);

  useEffect(() => {
    if (!currentStory || !slideContextId) return;
    slideProgressRef.current = 0;
    wasPausedRef.current = false;
    setSlideProgress(0);
    setYtProgress(0);
    setYtFallbackActive(false);
    setUserPausedMusic(false);
    setAudioFallbackActive(false);
    setConfirmDeleteBlink(false);
    setShowQuickReactions(false);
    setViewerSearch('');
    handledEndedSignalRef.current = endedSignal;
    markBlinkViewed(currentStory);
    loadBlinkComments(currentStory.id);
    if (!hasYouTubeClip && currentStory.music_track?.previewUrl) {
      playTrack(currentStory.music_track, slideContextId);
    } else {
      pause();
    }
    return () => {
      pause();
    };
  }, [currentStory?.id, slideContextId, hasYouTubeClip, playTrack, pause]);

  // Desktop keyboard navigation (Left/Right/Escape)
  useEffect(() => {
    if (!authorId || !currentStory) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA') {
        if (e.key === 'Escape') {
          (document.activeElement as HTMLElement).blur();
          setShowQuickReactions(false);
        }
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (index < authorStories.length - 1) setIndex((i) => i + 1);
        else onClose();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (index > 0) setIndex((i) => i - 1);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (showViewers) setShowViewers(false);
        else if (showComments) setShowComments(false);
        else if (showHighlightPicker) setShowHighlightPicker(false);
        else if (showQuickReactions) setShowQuickReactions(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    authorId,
    currentStory?.id,
    index,
    authorStories.length,
    showViewers,
    showComments,
    showHighlightPicker,
    showQuickReactions,
  ]);

  // Pause & resume the Blink's song whenever user holds, pauses music, types, or opens panels
  useEffect(() => {
    if (!hasSong || !isThisSlideAudioActive) {
      wasPausedRef.current = isViewerPaused;
      return;
    }
    if (isViewerPaused && !wasPausedRef.current) {
      pause();
    } else if (!isViewerPaused && wasPausedRef.current) {
      resumeTrack();
    }
    wasPausedRef.current = isViewerPaused;
  }, [hasSong, isThisSlideAudioActive, isViewerPaused, pause, resumeTrack]);

  // Detect if audio autoplay was blocked or failed to start after a short grace window
  useEffect(() => {
    if (!hasSong || !currentStory || isViewerPaused) return;
    if (isThisSlideAudioActive && isPlaying) {
      setAudioFallbackActive(false);
      return;
    }
    const checkTimer = window.setTimeout(() => {
      setAudioFallbackActive(true);
    }, 2800);
    return () => window.clearTimeout(checkTimer);
  }, [hasSong, currentStory?.id, isViewerPaused, isThisSlideAudioActive, isPlaying]);

  // Advance exactly when the Blink's song finishes playing
  useEffect(() => {
    if (!hasSong || !slideContextId || isViewerPaused) return;
    if (
      endedSignal !== handledEndedSignalRef.current &&
      lastEndedContextId === slideContextId
    ) {
      handledEndedSignalRef.current = endedSignal;
      advanceToNext();
    }
  }, [endedSignal, lastEndedContextId, hasSong, slideContextId, isViewerPaused, index, authorStories.length]);

  // Smooth progress timer for Blinks without active song/YouTube playback, or when autoplay is blocked/restricted
  useEffect(() => {
    if (!authorId || !currentStory || isViewerPaused) return;
    if (hasSong && !audioFallbackActive) return;
    if (hasYouTubeClip && !ytFallbackActive) return;

    const totalDurationMs = hasSong || hasYouTubeClip ? 15000 : 10000;
    const stepMs = 60;
    const increment = stepMs / totalDurationMs;

    const interval = window.setInterval(() => {
      const next = slideProgressRef.current + increment;
      if (next >= 1) {
        slideProgressRef.current = 1;
        setSlideProgress(1);
        window.clearInterval(interval);
        advanceToNext();
      } else {
        slideProgressRef.current = next;
        setSlideProgress(next);
      }
    }, stepMs);

    return () => window.clearInterval(interval);
  }, [
    authorId,
    currentStory?.id,
    hasSong,
    audioFallbackActive,
    hasYouTubeClip,
    ytFallbackActive,
    isViewerPaused,
    index,
    authorStories.length,
  ]);

  if (!authorId || !currentStory || !currentUser) return null;

  const activeProgressFraction =
    hasYouTubeClip && !ytFallbackActive
      ? ytProgress
      : hasSong && isThisSlideAudioActive && !audioFallbackActive
      ? audioProgress
      : slideProgress;

  const isOwner = authorId === currentUser.id;
  const isCloseFriends = isCloseFriendsBlink(currentStory);
  const displayMood = getBlinkDisplayMood(currentStory);
  const resharePayload = parseBlinkResharePayload(currentStory.image_url);
  const isMentionedInBlink = isUserMentionedInBlink(currentStory, currentUser);
  const myHighlights = currentUser.vault_settings?.blinkHighlights || [];
  const likesSet = new Set(currentStory.likes || []);
  const liked = likesSet.has(currentUser.id);
  const comments = blinkCommentsByBlink[currentStory.id] || [];

  const mergedViewers = (() => {
    const map = new Map<string, { userId: string; viewedAt?: string; liked: boolean }>();
    for (const v of currentStory.viewers_data || []) {
      if (v.userId === currentStory.author_id) continue;
      map.set(v.userId, {
        userId: v.userId,
        viewedAt: v.viewedAt,
        liked: likesSet.has(v.userId),
      });
    }
    for (const likerId of currentStory.likes || []) {
      if (likerId === currentStory.author_id) continue;
      const existing = map.get(likerId);
      if (existing) {
        existing.liked = true;
      } else {
        map.set(likerId, { userId: likerId, liked: true });
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      if (a.liked !== b.liked) return a.liked ? -1 : 1;
      const aTime = a.viewedAt ? Date.parse(a.viewedAt) : 0;
      const bTime = b.viewedAt ? Date.parse(b.viewedAt) : 0;
      return bTime - aTime;
    });
  })();
  const otherLikesCount = (currentStory.likes || []).filter(
    (id) => id !== currentStory.author_id
  ).length;

  const deliverBlinkReply = async (rawText: string, options?: { isEmojiReaction?: boolean }) => {
    const clean = rawText.trim();
    if (!clean || sendingReply) return;
    if (containsRestrictedEmoji(clean)) {
      notifyRestrictedEmoji();
      return;
    }
    if (isOwner) {
      await addBlinkComment(currentStory.id, clean);
      setReplyText('');
      setShowComments(true);
      return;
    }

    setSendingReply(true);
    try {
      const res = await openOrCreateDirectChat(authorId, clean, {
        stayOnCurrentScreen: true,
      });
      const blinkMeta = {
        quote:
          currentStory.text_content ||
          (currentStory.media_type === 'image' ? 'Photo Blink' : 'Blink story'),
        blinkId: currentStory.id,
        blinkAuthorId: currentStory.author_id,
        blinkMediaType: currentStory.media_type,
        blinkImageUrl:
          currentStory.media_type === 'image' && !resharePayload
            ? currentStory.image_url || null
            : null,
        blinkGradient: currentStory.gradient_style || null,
        blinkExpiresAt: currentStory.expires_at,
      };

      if (res.requested) {
        setReplyText('');
        setShowQuickReactions(false);
        setReplyToast(`Message request sent to @${author?.handle || 'user'}`);
        window.setTimeout(() => setReplyToast(null), 2400);
        return;
      }

      if (res.chatId) {
        await sendMessage({
          chatId: res.chatId,
          text: clean,
          type: 'story_reply',
          mediaMeta: blinkMeta,
        });
        setReplyText('');
        setShowQuickReactions(false);
        if (options?.isEmojiReaction) {
          setReactionBurst({ emoji: clean, key: Date.now() });
          window.setTimeout(() => setReactionBurst(null), 1150);
          setReplyToast(`Sent ${clean} to @${author?.handle || 'user'}`);
        } else {
          setReplyToast(`Reply sent to @${author?.handle || 'user'}`);
          replyInputRef.current?.blur();
        }
        window.setTimeout(() => setReplyToast(null), 2400);
      }
    } finally {
      setSendingReply(false);
    }
  };

  const handleSendQuickReply = async (e: React.FormEvent) => {
    e.preventDefault();
    await deliverBlinkReply(replyText);
  };

  const fontClass =
    currentStory.font_style === 'serif'
      ? 'font-editorial italic'
      : currentStory.font_style === 'mono'
      ? 'font-mono-num'
      : currentStory.font_style === 'bold'
      ? 'font-extrabold tracking-tight'
      : 'font-medium';

  const mentionChipClass = (s: string) => {
    if (s === 'rainbow') return 'bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400 text-white';
    if (s === 'frosted') return 'bg-white/20 backdrop-blur-md border border-white/30 text-white';
    if (s === 'solid') return 'bg-zinc-950 text-white border border-white/20';
    return 'bg-transparent text-white underline';
  };

  return (
    <div className="fixed inset-0 z-[75] bg-black/95 flex items-center justify-center p-0 sm:p-4">
      <div
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
        className={`relative w-full max-w-md h-full sm:h-[88dvh] sm:rounded-3xl overflow-hidden flex flex-col justify-between ${
          currentStory.media_type === 'text'
            ? `bg-gradient-to-br ${currentStory.gradient_style || 'from-violet-600 to-fuchsia-600'}`
            : 'bg-black'
        }`}
      >
        {currentStory.media_type === 'image' && (
          currentStory.image_url ? (
            <img
              src={optimizeCloudinaryUrl(currentStory.image_url, { width: 1080 })}
              alt="Blink story"
              decoding="async"
              fetchPriority="high"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center bg-[#08090f]">
              <Loader2 className="w-6 h-6 animate-spin text-fuchsia-400" />
            </div>
          )
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/75" />

        {/* Progress Bars + Header */}
        <div className="relative z-20 p-4 space-y-3">
          <div className="flex gap-1">
            {authorStories.map((s, idx) => {
              const fillPct =
                idx < index
                  ? 100
                  : idx === index
                  ? Math.max(0, Math.min(100, activeProgressFraction * 100))
                  : 0;
              return (
                <div key={s.id} className="flex-1 h-1 rounded-full bg-white/25 overflow-hidden">
                  <div
                    style={{ width: `${fillPct}%` }}
                    className="h-full bg-white transition-[width] duration-100 ease-linear"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                if (onViewProfile && authorId) {
                  onClose();
                  onViewProfile(authorId);
                }
              }}
              className="flex items-center gap-2.5 text-left"
            >
              <img
                src={author?.avatar_url || getUserAvatarFallback(author?.handle || 'user')}
                alt={author?.display_name || 'User'}
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-white/30"
              />
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1">
                  <span>{author?.display_name}</span>
                  <VerificationBadge tier={getUserVerificationTier(author)} size="xs" />
                </div>
                <div className="text-[11px] text-white/75 flex items-center gap-1.5 flex-wrap">
                  <span>
                    {new Date(currentStory.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {displayMood ? <span>· {displayMood}</span> : null}
                  {isCloseFriends && (
                    <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                      · <Star className="w-3 h-3 fill-emerald-400 text-emerald-400" /> Close Friends
                    </span>
                  )}
                </div>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              {isOwner ? (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmDeleteBlink(true);
                  }}
                  title="Delete Blink"
                  aria-label="Delete Blink"
                  className="p-2 rounded-full bg-black/40 text-zinc-200 hover:text-rose-300 hover:bg-black/60"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setReportTarget({
                      targetType: 'blink',
                      targetId: currentStory.id,
                      reportedUserId: currentStory.author_id,
                      reportedHandle: author?.handle,
                      reportedName: author?.display_name,
                      contentPreview:
                        currentStory.text_content ||
                        (currentStory.media_type === 'image' ? 'Photo Blink' : 'Blink story'),
                    });
                  }}
                  title="Report Blink"
                  aria-label="Report Blink"
                  className="p-2 rounded-full bg-black/40 text-zinc-200 hover:text-rose-300 hover:bg-black/60"
                >
                  <Flag className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onClose();
                }}
                aria-label="Close Blink viewer"
                className="p-2 rounded-full bg-black/40 text-white hover:bg-black/60"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {currentStory.music_track && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                if (currentStory.music_track && slideContextId) {
                  if (isThisSlideAudioActive && isPlaying) {
                    setUserPausedMusic(true);
                    pause();
                  } else {
                    setUserPausedMusic(false);
                    setAudioFallbackActive(false);
                    if (isThisSlideAudioActive) resumeTrack();
                    else playTrack(currentStory.music_track, slideContextId);
                  }
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/60 md:bg-black/45 hover:bg-black/70 md:backdrop-blur-md text-xs text-fuchsia-200 max-w-full transition-colors"
            >
              <Music2
                className={`w-3.5 h-3.5 shrink-0 ${
                  isThisSlideAudioActive && isPlaying ? 'animate-pulse text-fuchsia-300' : ''
                }`}
              />
              <span className="truncate">
                {currentStory.music_track.title} · {currentStory.music_track.artist}
              </span>
              {(audioFallbackActive || userPausedMusic) && !isPlaying && (
                <span className="text-[10px] font-bold text-white/80 shrink-0">
                  · {userPausedMusic ? 'Paused' : 'Tap to play'}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Tap zones for previous/next */}
        <div className="absolute inset-y-20 inset-x-0 z-10 flex">
          <div
            onClick={() => (index > 0 ? setIndex((i) => i - 1) : null)}
            className="w-1/3 h-full cursor-pointer"
          />
          <div className="w-1/3 h-full" />
          <div
            onClick={() =>
              index < authorStories.length - 1 ? setIndex((i) => i + 1) : onClose()
            }
            className="w-1/3 h-full cursor-pointer"
          />
        </div>

        {/* Center Content (Reshare Card, YouTube Video Song, and/or Text Story) */}
        {resharePayload ? (
          <div className="relative z-20 px-5 flex flex-col items-center gap-3 pointer-events-none">
            <BlinkReshareCard
              payload={resharePayload}
              interactive
              onOpenAuthor={(uid) => {
                if (onViewProfile) {
                  onClose();
                  onViewProfile(uid);
                }
              }}
              onOpenSpark={(sparkId, sparkAuthorId) => {
                onClose();
                if (onOpenSpark) {
                  onOpenSpark(sparkId);
                } else if (onViewProfile && sparkAuthorId) {
                  onViewProfile(sparkAuthorId);
                }
              }}
            />
            {currentStory.text_content && (
              <p className="pointer-events-auto max-w-[92%] px-3.5 py-2 rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 text-sm font-bold text-white text-center shadow-lg">
                <MentionText
                  text={currentStory.text_content}
                  onMentionClick={
                    onViewProfile
                      ? (mentionedId) => {
                          onClose();
                          onViewProfile(mentionedId);
                        }
                      : undefined
                  }
                  onHashtagClick={
                    onHashtagClick
                      ? (tag) => {
                          onClose();
                          onHashtagClick(tag);
                        }
                      : undefined
                  }
                  mentionClassName="text-fuchsia-200 underline decoration-2 underline-offset-2 hover:text-white font-extrabold"
                  hashtagClassName="text-sky-200 hover:underline"
                />
              </p>
            )}
          </div>
        ) : (
          currentStory.text_content && (
            <div className="relative z-20 px-5 flex flex-col items-center gap-3 text-center pointer-events-none">
              <p
                className={`${
                  youtubeClip ? 'text-lg sm:text-xl px-2' : 'text-2xl px-1'
                } text-white drop-shadow-lg pointer-events-auto ${fontClass}`}
              >
                <MentionText
                  text={currentStory.text_content}
                  onMentionClick={
                    onViewProfile
                      ? (mentionedId) => {
                          onClose();
                          onViewProfile(mentionedId);
                        }
                      : undefined
                  }
                  onHashtagClick={
                    onHashtagClick
                      ? (tag) => {
                          onClose();
                          onHashtagClick(tag);
                        }
                      : undefined
                  }
                  mentionClassName="text-fuchsia-200 underline decoration-2 underline-offset-2 hover:text-white font-extrabold"
                  hashtagClassName="text-sky-200 hover:underline"
                />
              </p>
            </div>
          )
        )}

        {youtubeClip && !resharePayload && (
          <BlinkYouTubePlayer
            key={`${currentStory.id}:${youtubeClip.videoId}`}
            clip={youtubeClip}
            paused={isViewerPaused}
            interactivePlacement
            onDragStateChange={(dragging) => setPaused(dragging)}
            onProgress={(frac) => {
              setYtFallbackActive(false);
              setYtProgress(frac);
            }}
            onClipEnd={advanceToNext}
            onPlaybackFallback={() => setYtFallbackActive(true)}
          />
        )}

        {/* Clickable Mentions Overlay */}
        {getBlinkMentionChips(currentStory.mentions).map((m) => (
          <button
            key={m.userId}
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              if (onViewProfile) {
                onClose();
                onViewProfile(m.userId);
              }
            }}
            style={{ left: `${m.x}%`, top: `${m.y}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 px-3 py-1 rounded-full text-xs font-bold shadow-lg hover:scale-105 active:scale-95 transition-transform ${mentionChipClass(
              m.style
            )}`}
          >
            @{m.handle}
          </button>
        ))}

        {/* Interactive Poll / Quiz / Link / Add Yours / Q&A / Slider / Countdown Stickers */}
        <BlinkStickerOverlay
          blink={currentStory}
          stickers={getBlinkStickers(currentStory.mentions)}
          currentUserId={currentUser.id}
          isOwner={isOwner}
          allBlinks={blinks}
          usersById={usersById}
          mutedUserIds={currentUser.vault_settings?.mutedUserIds || []}
          followingIds={followingIds}
          onPauseChange={(shouldPause) => setPaused(shouldPause)}
          onInteract={(stickerId, action) =>
            interactWithBlinkSticker(currentStory, stickerId, action)
          }
          onReplyToResponder={async (responderId, quoteText) => {
            const res = await openOrCreateDirectChat(responderId);
            if (res.chatId) {
              await sendMessage({
                chatId: res.chatId,
                text: quoteText,
                type: 'story_reply',
                mediaMeta: { quote: 'Blink Question Box' },
              });
            }
            onClose();
          }}
          onJoinAddYours={(seed) => {
            setInspectChain(null);
            onJoinAddYours?.(seed);
          }}
          onInspectAddYoursChain={(seed) => setInspectChain(seed)}
        />

        {/* Reaction Burst & Reply Confirmation */}
        {reactionBurst && (
          <div
            key={reactionBurst.key}
            className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
          >
            <span className="text-7xl animate-bounce drop-shadow-[0_12px_24px_rgba(0,0,0,0.65)]">
              {reactionBurst.emoji}
            </span>
          </div>
        )}

        {replyToast && (
          <div className="pointer-events-none absolute top-20 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 rounded-full bg-black/80 backdrop-blur-md border border-emerald-400/35 text-xs font-semibold text-emerald-200 shadow-xl whitespace-nowrap">
            {replyToast}
          </div>
        )}

        {/* Footer Actions & Quick Reply */}
        <div onPointerDown={(e) => e.stopPropagation()} className="relative z-20 p-4 space-y-2.5">

          {showComments && (
            <div className="rounded-2xl bg-[#11121A]/95 border border-white/15 p-3 max-h-40 overflow-y-auto space-y-2">
              <div className="text-xs font-bold text-white">Comments ({comments.length})</div>
              {comments.map((c) => (
                <div key={c.id} className="text-xs text-zinc-200">
                  <span className="font-bold text-white inline-flex items-center gap-1 mr-1">
                    <span>{usersById[c.author_id]?.display_name || 'User'}</span>
                    <VerificationBadge
                      tier={getUserVerificationTier(usersById[c.author_id])}
                      size="xs"
                    />
                    <span>:</span>
                  </span>
                  <span>
                    <MentionText
                      text={c.text}
                      onMentionClick={
                        onViewProfile
                          ? (mentionedId) => {
                              onClose();
                              onViewProfile(mentionedId);
                            }
                          : undefined
                      }
                    />
                  </span>
                </div>
              ))}
            </div>
          )}

          {showHighlightPicker && isOwner && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="rounded-2xl bg-[#11121A]/95 border border-white/15 p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white">Add to Profile Highlight</span>
                {savedNotice && (
                  <span className="text-[11px] font-semibold text-emerald-400 inline-flex items-center gap-1">
                    <Check className="w-3 h-3" />
                    {savedNotice}
                  </span>
                )}
              </div>
              {myHighlights.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {myHighlights.map((hl) => (
                    <button
                      key={hl.id}
                      type="button"
                      onClick={async () => {
                        await saveBlinkToHighlight(blinkToHighlightItem(currentStory), {
                          highlightId: hl.id,
                        });
                        setSavedNotice(`Added to ${hl.title}`);
                        window.setTimeout(() => setSavedNotice(''), 2000);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-fuchsia-500/25 border border-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0"
                    >
                      {hl.title}
                    </button>
                  ))}
                </div>
              )}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newHighlightName}
                  onChange={(e) => setNewHighlightName(sanitizeRestrictedInput(e.target.value.slice(0, 24)).value)}
                  placeholder="New Highlight name..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                <button
                  type="button"
                  disabled={!newHighlightName.trim()}
                  onClick={async () => {
                    if (!newHighlightName.trim()) return;
                    const label = newHighlightName.trim();
                    if (containsRestrictedEmoji(label)) {
                      notifyRestrictedEmoji();
                      return;
                    }
                    await saveBlinkToHighlight(blinkToHighlightItem(currentStory), {
                      newTitle: label,
                    });
                    setNewHighlightName('');
                    setSavedNotice(`Saved "${label}"`);
                    window.setTimeout(() => setSavedNotice(''), 2000);
                  }}
                  className="min-h-[34px] px-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create</span>
                </button>
              </div>
            </div>
          )}

          {(() => {
            const activeReplyMention = getActiveMentionQuery(replyText, replyCursor);
            return (
              <MentionSuggestionList
                query={activeReplyMention ? activeReplyMention.query : null}
                excludeUserId={currentUser.id}
                placement="above"
                onSelect={(u) => {
                  if (!activeReplyMention) return;
                  const { nextText, nextCursor } = applyMentionSuggestion(
                    replyText,
                    activeReplyMention.startIndex,
                    activeReplyMention.endIndex,
                    u.handle
                  );
                  setReplyText(nextText);
                  setReplyCursor(nextCursor);
                  window.requestAnimationFrame(() => {
                    replyInputRef.current?.focus();
                    replyInputRef.current?.setSelectionRange(nextCursor, nextCursor);
                  });
                }}
              />
            );
          })()}

          {isMentionedInBlink && (!author?.is_private || isOwner) && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl bg-gradient-to-r from-violet-600/85 via-fuchsia-600/85 to-pink-600/85 backdrop-blur-md border border-white/25 shadow-lg"
            >
              <div className="text-[11px] font-semibold text-white/95 truncate">
                You were mentioned in this Blink
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRepostBlinkTarget(currentStory);
                }}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-zinc-950 text-[11px] font-extrabold hover:bg-zinc-100 active:scale-95 transition-transform shadow"
              >
                <Repeat2 className="w-3.5 h-3.5" />
                <span>Add to your Blink</span>
              </button>
            </div>
          )}

          {!isOwner && showQuickReactions && !showComments && (
            <div className="rounded-2xl bg-black/70 backdrop-blur-md border border-white/15 p-1.5 flex items-center justify-between gap-1">
              {BLINK_QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  disabled={sendingReply}
                  onClick={() => void deliverBlinkReply(emoji, { isEmojiReaction: true })}
                  aria-label={`React ${emoji} to Blink`}
                  className="flex-1 min-h-[40px] rounded-xl hover:bg-white/15 active:scale-90 text-lg flex items-center justify-center transition-transform disabled:opacity-50"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1.5 sm:gap-2">
            <form onSubmit={handleSendQuickReply} className="flex-1 min-w-0 flex items-center gap-1.5">
              <div className="flex-1 min-w-0 relative flex items-center">
                <input
                  ref={replyInputRef}
                  type="text"
                  value={replyText}
                  onChange={(e) => {
                    const { value: val } = sanitizeRestrictedInput(e.target.value);
                    setReplyText(val);
                    setReplyCursor(e.target.selectionStart ?? val.length);
                  }}
                  onClick={(e) => setReplyCursor(e.currentTarget.selectionStart ?? replyText.length)}
                  onKeyUp={(e) => setReplyCursor(e.currentTarget.selectionStart ?? replyText.length)}
                  onFocus={() => {
                    setPaused(true);
                    if (!isOwner) setShowQuickReactions(true);
                  }}
                  onBlur={() => setPaused(false)}
                  placeholder={isOwner ? 'Add a comment... (@ to mention)' : `Reply to ${author?.display_name}...`}
                  className={`w-full min-h-[42px] pl-4 ${
                    !isOwner ? 'pr-10' : 'pr-4'
                  } py-2 rounded-full bg-black/65 md:bg-black/50 md:backdrop-blur-md border border-white/25 text-base sm:text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-fuchsia-400`}
                />
                {!isOwner && (
                  <button
                    type="button"
                    onClick={() => setShowQuickReactions((s) => !s)}
                    title="Quick emoji reactions"
                    aria-label="Quick emoji reactions"
                    className={`absolute right-1.5 w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      showQuickReactions
                        ? 'bg-fuchsia-500/30 text-fuchsia-200'
                        : 'text-white/75 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Smile className="w-4 h-4" />
                  </button>
                )}
              </div>
              {replyText.trim() && (
                <button
                  type="submit"
                  disabled={sendingReply}
                  aria-label="Send Blink reply"
                  className="min-w-[42px] min-h-[42px] p-2.5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-50 text-white flex items-center justify-center shrink-0"
                >
                  {sendingReply ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              )}
            </form>

            <button
              type="button"
              onClick={() => toggleBlinkLike(currentStory)}
              aria-label={liked ? 'Unlike Blink' : 'Like Blink'}
              className="min-w-[42px] min-h-[42px] p-2.5 rounded-full bg-black/45 text-white hover:bg-black/65 flex items-center justify-center gap-1 shrink-0"
            >
              <Heart className={`w-5 h-5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                setShowComments((s) => !s);
                setShowQuickReactions(false);
              }}
              aria-label="Toggle comments"
              className={`min-w-[42px] min-h-[42px] p-2.5 rounded-full text-white flex items-center justify-center shrink-0 ${
                showComments ? 'bg-fuchsia-600' : 'bg-black/45 hover:bg-black/65'
              }`}
            >
              <MessageCircle className="w-5 h-5" />
            </button>

            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setShowHighlightPicker((s) => !s);
                    setShowViewers(false);
                    setShowComments(false);
                  }}
                  title="Save to Profile Highlight"
                  aria-label="Save to Profile Highlight"
                  className={`min-w-[42px] min-h-[42px] p-2.5 rounded-full text-white flex items-center justify-center transition-colors shrink-0 ${
                    showHighlightPicker
                      ? 'bg-fuchsia-600'
                      : 'bg-black/45 hover:bg-black/65'
                  }`}
                >
                  <Bookmark className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowViewers((s) => !s);
                    setShowHighlightPicker(false);
                    setShowComments(false);
                  }}
                  aria-label="View Blink viewers"
                  className={`min-h-[42px] px-3 py-2 rounded-full text-white text-xs font-bold flex items-center gap-1 shrink-0 ${
                    showViewers ? 'bg-fuchsia-600' : 'bg-black/45 hover:bg-black/65'
                  }`}
                >
                  <Eye className="w-4 h-4" />
                  <span className="font-mono-num">{mergedViewers.length}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Instagram-Style Seen By & Likes Bottom Sheet */}
      {showViewers && isOwner && (() => {
        const q = viewerSearch.trim().toLowerCase();
        const filteredViewers = mergedViewers.filter((v) => {
          if (!q) return true;
          const u = usersById[v.userId];
          return (
            (u?.display_name || '').toLowerCase().includes(q) ||
            (u?.handle || '').toLowerCase().includes(q)
          );
        });
        return (
          <div
            onClick={() => setShowViewers(false)}
            className="fixed inset-0 z-[82] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3.5 max-h-[75dvh] flex flex-col shadow-2xl"
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1 shrink-0" />
              <div className="flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-3 text-xs font-bold text-white">
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-fuchsia-400" />
                    <span className="font-mono-num">{mergedViewers.length}</span>
                    <span>{mergedViewers.length === 1 ? 'Viewer' : 'Viewers'}</span>
                  </span>
                  {otherLikesCount > 0 && (
                    <span className="inline-flex items-center gap-1 text-rose-300 font-mono-num">
                      <span>·</span>
                      <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                      <span>{otherLikesCount}</span>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setShowViewers(false)}
                  aria-label="Close viewers sheet"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {mergedViewers.length > 5 && (
                <div className="relative shrink-0">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={viewerSearch}
                    onChange={(e) => setViewerSearch(e.target.value)}
                    placeholder="Search viewers..."
                    className="w-full min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                  />
                </div>
              )}

              <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
                {filteredViewers.length === 0 ? (
                  <div className="py-10 text-center text-xs text-zinc-500">
                    {mergedViewers.length === 0
                      ? 'No views yet — check back soon!'
                      : 'No viewers matching your search.'}
                  </div>
                ) : (
                  filteredViewers.map((v) => {
                    const viewer = usersById[v.userId];
                    return (
                      <div
                        key={v.userId}
                        className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#0c0e14] border border-white/5"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (onViewProfile && viewer) {
                              setShowViewers(false);
                              onClose();
                              onViewProfile(viewer.id);
                            }
                          }}
                          className="flex items-center gap-3 min-w-0 flex-1 text-left"
                        >
                          <div className="relative shrink-0">
                            <img
                              src={viewer?.avatar_url || getUserAvatarFallback(viewer?.handle || 'u')}
                              alt={viewer?.display_name || 'Viewer'}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-full object-cover border border-white/10"
                            />
                            {v.liked && (
                              <span
                                title="Liked this Blink"
                                className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 border-2 border-[#0c0e14] flex items-center justify-center"
                              >
                                <Heart className="w-2.5 h-2.5 fill-white text-white" />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                              <span className="truncate">{viewer?.display_name || 'User'}</span>
                              <VerificationBadge tier={getUserVerificationTier(viewer)} size="xs" />
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate">
                              @{viewer?.handle || 'user'}
                              {v.viewedAt ? ` · ${formatViewedAgo(v.viewedAt)}` : ''}
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            setShowViewers(false);
                            onClose();
                            await openOrCreateDirectChat(v.userId);
                          }}
                          title={`Message ${viewer?.display_name || 'user'}`}
                          aria-label={`Message ${viewer?.display_name || 'user'}`}
                          className="min-w-[36px] min-h-[36px] rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-fuchsia-300 flex items-center justify-center shrink-0 transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        );
      })()}

      <ReshareToBlinkModal
        source={repostBlinkTarget ? { kind: 'blink', blink: repostBlinkTarget } : null}
        onClose={() => setRepostBlinkTarget(null)}
      />

      {inspectChain && (() => {
        const chainEntries = getBlinkAddYoursEntries(
          blinks,
          inspectChain.chainId,
          currentUser.id,
          usersById,
          currentUser.vault_settings?.mutedUserIds || [],
          followingIds
        );
        return (
          <div
            onClick={() => setInspectChain(null)}
            className="fixed inset-0 z-[85] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[80dvh] flex flex-col shadow-2xl"
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1 shrink-0" />
              <div className="flex items-start justify-between gap-3 shrink-0">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 shrink-0" />
                    <span>Add Yours Chain · {chainEntries.length} active</span>
                  </div>
                  <h3 className="text-sm font-extrabold text-white mt-0.5 leading-snug">
                    {inspectChain.prompt}
                  </h3>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    Started by @{inspectChain.starterHandle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectChain(null)}
                  aria-label="Close chain"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
                {chainEntries.map((entry) => {
                  const participant = usersById[entry.blink.author_id];
                  const isCurrent = entry.blink.id === currentStory.id;
                  return (
                    <button
                      key={entry.blink.id}
                      type="button"
                      onClick={() => {
                        setInspectChain(null);
                        if (entry.blink.author_id === authorId) {
                          const sameIdx = authorStories.findIndex((s) => s.id === entry.blink.id);
                          if (sameIdx >= 0) setIndex(sameIdx);
                        } else if (onSwitchBlink) {
                          onSwitchBlink(entry.blink.author_id, entry.blink.id);
                        }
                      }}
                      className={`w-full p-2.5 rounded-2xl border flex items-center gap-3 text-left transition-colors ${
                        isCurrent
                          ? 'bg-fuchsia-500/15 border-fuchsia-500/40'
                          : 'bg-[#0c0e14] border-white/10 hover:bg-white/[0.04]'
                      }`}
                    >
                      <div
                        className={`w-11 h-14 rounded-xl overflow-hidden shrink-0 flex items-center justify-center border border-white/15 ${
                          entry.blink.media_type === 'text'
                            ? `bg-gradient-to-br ${
                                entry.blink.gradient_style || 'from-violet-600 to-fuchsia-600'
                              }`
                            : 'bg-black'
                        }`}
                      >
                        {entry.blink.media_type === 'image' && entry.blink.image_url ? (
                          <img
                            src={optimizeCloudinaryUrl(entry.blink.image_url, { width: 160 })}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <span className="text-[9px] font-bold text-white px-1 text-center line-clamp-2">
                            {entry.blink.text_content || 'Blink'}
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <img
                            src={
                              participant?.avatar_url ||
                              getUserAvatarFallback(participant?.handle || 'u')
                            }
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-5 h-5 rounded-full object-cover shrink-0"
                          />
                          <span className="text-xs font-bold text-white truncate">
                            {participant?.display_name || 'Tashaan User'}
                          </span>
                          <VerificationBadge
                            tier={getUserVerificationTier(participant)}
                            size="xs"
                          />
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                          @{participant?.handle || 'user'} ·{' '}
                          {new Date(entry.blink.created_at).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </div>
                      </div>

                      <span className="text-[11px] font-bold text-fuchsia-300 shrink-0">
                        {isCurrent ? 'Viewing' : 'Open'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {onJoinAddYours && (
                <button
                  type="button"
                  onClick={() => {
                    const seed = inspectChain;
                    setInspectChain(null);
                    onJoinAddYours(seed);
                  }}
                  className="w-full min-h-[44px] py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Yours to This Chain</span>
                </button>
              )}
            </div>
          </div>
        );
      })()}
      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitted={(msg) => {
          setReportNotice(msg);
          window.setTimeout(() => setReportNotice(''), 2600);
        }}
      />

      {confirmDeleteBlink && isOwner && (
        <div
          onClick={() => !deletingBlink && setConfirmDeleteBlink(false)}
          className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-rose-400" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-white">Delete this Blink?</h3>
                <p className="text-xs text-zinc-400 mt-1">
                  This permanently deletes your Blink and its comments. This action cannot be undone.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={deletingBlink}
                onClick={() => setConfirmDeleteBlink(false)}
                className="flex-1 min-h-[42px] rounded-2xl bg-white/10 hover:bg-white/15 disabled:opacity-50 text-xs font-bold text-zinc-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingBlink}
                onClick={async () => {
                  if (deletingBlink) return;
                  const deletingId = currentStory.id;
                  const remainingCount = authorStories.length - 1;
                  setDeletingBlink(true);
                  try {
                    pause();
                    await deleteBlink(deletingId);
                    setConfirmDeleteBlink(false);
                    if (remainingCount <= 0) {
                      onClose();
                    } else {
                      setIndex((i) => Math.min(i, remainingCount - 1));
                    }
                  } finally {
                    setDeletingBlink(false);
                  }
                }}
                className="flex-1 min-h-[42px] rounded-2xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                {deletingBlink ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>{deletingBlink ? 'Deleting...' : 'Delete Blink'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {reportNotice && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-2xl bg-[#11121A] border border-emerald-500/40 text-xs font-semibold text-emerald-200 shadow-2xl">
          {reportNotice}
        </div>
      )}
    </div>
  );
}
