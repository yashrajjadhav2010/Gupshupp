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
  Send,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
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
    progress: audioProgress,
    activeContextId,
    lastEndedContextId,
    endedSignal,
  } = useMusicPlayer();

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
    if (authorId && canViewerSeePrivateAccount(usersById[authorId], currentUser?.id, followingIds)) {
      loadAuthorBlinks(authorId);
    }
  }, [authorId, initialBlinkId, loadAuthorBlinks]);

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
  const liked = currentStory.likes?.includes(currentUser.id);
  const comments = blinkCommentsByBlink[currentStory.id] || [];

  const handleSendQuickReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim()) return;
    if (isOwner) {
      await addBlinkComment(currentStory.id, replyText);
      setReplyText('');
      setShowComments(true);
      return;
    }
    const res = await openOrCreateDirectChat(authorId);
    if (res.chatId) {
      await sendMessage({
        chatId: res.chatId,
        text: replyText.trim(),
        type: 'story_reply',
        mediaMeta: { quote: currentStory.text_content || 'Replied to your Blink' },
      });
    }
    setReplyText('');
    onClose();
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
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/45 hover:bg-black/65 backdrop-blur-md text-xs text-fuchsia-200 max-w-full transition-colors"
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

        {/* Footer Actions & Quick Reply */}
        <div className="relative z-20 p-4 space-y-3">
          {showViewers && isOwner && (
            <div className="rounded-2xl bg-[#11121A]/95 border border-white/15 p-3 max-h-40 overflow-y-auto space-y-1.5">
              <div className="text-xs font-bold text-white">
                Viewers ({currentStory.viewers_data?.length || 0})
              </div>
              {(currentStory.viewers_data || []).map((v) => {
                const viewer = usersById[v.userId];
                return (
                  <div key={v.userId} className="flex items-center gap-2 text-xs text-zinc-200">
                    <img
                      src={viewer?.avatar_url || getUserAvatarFallback(viewer?.handle || 'u')}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span className="inline-flex items-center gap-1">
                      <span>{viewer?.display_name || 'User'}</span>
                      <VerificationBadge tier={getUserVerificationTier(viewer)} size="xs" />
                    </span>
                  </div>
                );
              })}
            </div>
          )}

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
                  onChange={(e) => setNewHighlightName(e.target.value.slice(0, 24))}
                  placeholder="New Highlight name..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                <button
                  type="button"
                  disabled={!newHighlightName.trim()}
                  onClick={async () => {
                    if (!newHighlightName.trim()) return;
                    const label = newHighlightName.trim();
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

          <div className="flex items-center gap-2">
            <form onSubmit={handleSendQuickReply} className="flex-1 flex items-center gap-2">
              <input
                ref={replyInputRef}
                type="text"
                value={replyText}
                onChange={(e) => {
                  setReplyText(e.target.value);
                  setReplyCursor(e.target.selectionStart ?? e.target.value.length);
                }}
                onClick={(e) => setReplyCursor(e.currentTarget.selectionStart ?? replyText.length)}
                onKeyUp={(e) => setReplyCursor(e.currentTarget.selectionStart ?? replyText.length)}
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                placeholder={isOwner ? 'Add a comment... (@ to mention)' : `Reply to ${author?.display_name}...`}
                className="flex-1 px-4 py-2.5 rounded-full bg-black/50 backdrop-blur-md border border-white/25 text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-fuchsia-400"
              />
              {replyText.trim() && (
                <button
                  type="submit"
                  className="p-2.5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </form>

            <button
              type="button"
              onClick={() => toggleBlinkLike(currentStory)}
              className="p-2.5 rounded-full bg-black/45 text-white hover:bg-black/65 flex items-center gap-1"
            >
              <Heart className={`w-5 h-5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => setShowComments((s) => !s)}
              className="p-2.5 rounded-full bg-black/45 text-white hover:bg-black/65"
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
                  className={`p-2.5 rounded-full text-white transition-colors ${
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
                  }}
                  className="px-3 py-2 rounded-full bg-black/45 text-white text-xs font-bold flex items-center gap-1"
                >
                  <Eye className="w-4 h-4" />
                  <span className="font-mono-num">{currentStory.viewers_data?.length || 0}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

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
                            {participant?.display_name || 'GupShup User'}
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
