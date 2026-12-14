import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Bookmark,
  Flame,
  Heart,
  Layers,
  MapPin,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat2,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { getSparkTheme, parseSparkContent } from '../../lib/sparkContent';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { SparkPost } from '../../types';
import { CommentsSheet } from './CommentsSheet';
import { RepostModal } from './RepostModal';
import { SaveToCollectionModal } from './SaveToCollectionModal';
import { SharePostModal } from './SharePostModal';
import { SparkVisualCard } from './SparkVisualCard';
import { MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface SparkFeedProps {
  onOpenCreateSpark: () => void;
  onViewProfile: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
  focusSparkId?: string | null;
  onClearFocusSpark?: () => void;
}

export function SparkFeed({
  onOpenCreateSpark,
  onViewProfile,
  onHashtagClick,
  focusSparkId,
  onClearFocusSpark,
}: SparkFeedProps) {
  const {
    currentUser,
    usersById,
    sparks,
    toggleSparkLike,
    voteSparkPoll,
    savedSparkIds,
    savedCollections,
    toggleSaveSpark,
  } = useApp();
  const { currentTrack, isPlaying, playTrack, pause } = useMusicPlayer();
  const [commentsSpark, setCommentsSpark] = useState<SparkPost | null>(null);
  const [repostTargetSpark, setRepostTargetSpark] = useState<SparkPost | null>(null);
  const [shareSpark, setShareSpark] = useState<SparkPost | null>(null);
  const [collectionModalSpark, setCollectionModalSpark] = useState<SparkPost | null>(null);
  const [saveToastSpark, setSaveToastSpark] = useState<SparkPost | null>(null);
  const [feedFilter, setFeedFilter] = useState<'all' | 'saved'>('all');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all');
  const [burstSparkId, setBurstSparkId] = useState<string | null>(null);
  const [isFeedMuted, setIsFeedMuted] = useState(false);
  const [manuallyPausedSparkId, setManuallyPausedSparkId] = useState<string | null>(null);
  const lastTapRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });
  const saveToastTimerRef = useRef<number | null>(null);
  const feedScrollRef = useRef<HTMLDivElement | null>(null);

  const { repostCountById, myRepostedIds } = useMemo(() => {
    const counts: Record<string, number> = {};
    const mine = new Set<string>();
    for (const s of sparks) {
      const p = parseSparkContent(s.image_url);
      if (p.kind === 'repost' && p.repost.originalSparkId) {
        counts[p.repost.originalSparkId] = (counts[p.repost.originalSparkId] || 0) + 1;
        if (currentUser && s.author_id === currentUser.id) {
          mine.add(p.repost.originalSparkId);
        }
      }
    }
    return { repostCountById: counts, myRepostedIds: mine };
  }, [currentUser, sparks]);

  useEffect(() => {
    if (
      selectedCollectionId !== 'all' &&
      !savedCollections.some((c) => c.id === selectedCollectionId)
    ) {
      setSelectedCollectionId('all');
    }
  }, [savedCollections, selectedCollectionId]);

  const visibleSparks = useMemo(() => {
    if (feedFilter !== 'saved') return sparks;
    if (selectedCollectionId === 'all') {
      return sparks.filter((s) => savedSparkIds.includes(s.id));
    }
    const col = savedCollections.find((c) => c.id === selectedCollectionId);
    if (!col) return sparks.filter((s) => savedSparkIds.includes(s.id));
    return sparks.filter((s) => col.sparkIds.includes(s.id));
  }, [feedFilter, savedCollections, savedSparkIds, selectedCollectionId, sparks]);

  const [activeSparkId, setActiveSparkId] = useState<string | null>(
    () => visibleSparks[0]?.id ?? null
  );

  useEffect(() => {
    return () => {
      if (saveToastTimerRef.current) {
        window.clearTimeout(saveToastTimerRef.current);
      }
    };
  }, []);

  // Scroll to a specific Spark when navigated from a reshared Blink card
  useEffect(() => {
    if (!focusSparkId) return;
    setFeedFilter('all');
    const timer = window.setTimeout(() => {
      const container = feedScrollRef.current;
      if (!container) return;
      const target = container.querySelector<HTMLElement>(`[data-spark-id="${focusSparkId}"]`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        setActiveSparkId(focusSparkId);
      }
      onClearFocusSpark?.();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [focusSparkId, onClearFocusSpark]);

  // Keep activeSparkId valid when switching filters or when a new Spark is posted at the top
  useEffect(() => {
    if (visibleSparks.length === 0) {
      setActiveSparkId(null);
      return;
    }
    const stillVisible = activeSparkId && visibleSparks.some((s) => s.id === activeSparkId);
    const atTop = (feedScrollRef.current?.scrollTop ?? 0) < 40;
    if (!stillVisible || (atTop && visibleSparks[0].id !== activeSparkId)) {
      setActiveSparkId(visibleSparks[0].id);
      setManuallyPausedSparkId(null);
    }
  }, [visibleSparks, activeSparkId]);

  // Observe which Spark card is snapped in view
  useEffect(() => {
    const container = feedScrollRef.current;
    if (!container) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
            const sparkId = (entry.target as HTMLElement).dataset.sparkId;
            if (sparkId) {
              setActiveSparkId((prev) => {
                if (prev !== sparkId) {
                  setManuallyPausedSparkId(null);
                }
                return sparkId;
              });
            }
          }
        }
      },
      {
        root: container,
        threshold: [0.6],
      }
    );

    const cards = container.querySelectorAll<HTMLElement>('[data-spark-id]');
    cards.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, [visibleSparks.length, feedFilter, selectedCollectionId]);

  // Auto-play the active Spark's attached music track
  const activeSpark = visibleSparks.find((s) => s.id === activeSparkId) || null;
  const activeTrack = activeSpark?.music_track || null;

  useEffect(() => {
    if (!activeSpark || isFeedMuted) {
      pause();
      return;
    }
    if (manuallyPausedSparkId === activeSpark.id) {
      return;
    }
    if (activeTrack?.previewUrl) {
      playTrack(activeTrack);
    } else {
      pause();
    }
  }, [
    activeSpark?.id,
    activeTrack?.id,
    activeTrack?.previewUrl,
    isFeedMuted,
    manuallyPausedSparkId,
    playTrack,
    pause,
  ]);

  // If browser autoplay policy blocked initial playback, start on the next user interaction
  useEffect(() => {
    if (
      !activeSpark ||
      !activeTrack?.previewUrl ||
      isFeedMuted ||
      manuallyPausedSparkId === activeSpark.id ||
      isPlaying
    ) {
      return;
    }
    const resumeOnGesture = () => {
      playTrack(activeTrack);
    };
    window.addEventListener('pointerdown', resumeOnGesture, { once: true, passive: true });
    window.addEventListener('keydown', resumeOnGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', resumeOnGesture);
      window.removeEventListener('keydown', resumeOnGesture);
    };
  }, [activeSpark, activeTrack, isFeedMuted, manuallyPausedSparkId, isPlaying, playTrack]);

  // Stop Spark audio when leaving the Sparks tab
  useEffect(() => {
    return () => {
      pause();
    };
  }, [pause]);

  if (!currentUser) return null;

  const handleBookmarkClick = (spark: SparkPost) => {
    const alreadySaved = savedSparkIds.includes(spark.id);
    if (alreadySaved) {
      setSaveToastSpark(null);
      setCollectionModalSpark(spark);
      return;
    }
    void toggleSaveSpark(spark.id);
    setSaveToastSpark(spark);
    if (saveToastTimerRef.current) {
      window.clearTimeout(saveToastTimerRef.current);
    }
    saveToastTimerRef.current = window.setTimeout(() => {
      setSaveToastSpark((cur) => (cur?.id === spark.id ? null : cur));
    }, 4000);
  };

  const triggerHeartBurst = (spark: SparkPost) => {
    setBurstSparkId(spark.id);
    window.setTimeout(() => {
      setBurstSparkId((cur) => (cur === spark.id ? null : cur));
    }, 750);
    if (!spark.likes.includes(currentUser.id)) {
      toggleSparkLike(spark);
    }
  };

  const handleToggleFeedMute = () => {
    const nextMuted = !isFeedMuted;
    setIsFeedMuted(nextMuted);
    if (nextMuted) {
      pause();
    } else if (activeTrack?.previewUrl) {
      setManuallyPausedSparkId(null);
      playTrack(activeTrack);
    }
  };

  return (
    <div className="relative flex-1 h-full bg-[#05030A] overflow-hidden flex flex-col">
      {/* Top Floating Bar */}
      <div className="absolute top-0 left-0 right-0 z-20 px-3 sm:px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 flex flex-col gap-2 bg-gradient-to-b from-black/85 via-black/45 to-transparent pointer-events-none">
        <div className="flex items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <Flame className="w-5 h-5 text-fuchsia-400" />
              <h2 className="text-base sm:text-lg font-extrabold text-white tracking-tight">
                Sparks
              </h2>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/55 backdrop-blur-md border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => setFeedFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                  feedFilter === 'all' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                For You
              </button>
              <button
                type="button"
                onClick={() => setFeedFilter('saved')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors ${
                  feedFilter === 'saved'
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Saved ({savedSparkIds.length})
              </button>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleToggleFeedMute}
              title={isFeedMuted ? 'Unmute Spark music' : 'Mute Spark music'}
              aria-label={isFeedMuted ? 'Unmute Spark music' : 'Mute Spark music'}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 text-white hover:bg-black/75 active:scale-95 transition-all"
            >
              {isFeedMuted ? (
                <VolumeX className="w-4 h-4 text-zinc-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-fuchsia-400" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCreateSpark}
              className="min-h-[38px] px-3 sm:px-3.5 py-2 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg ring-1 ring-inset ring-white/20 active:scale-95 transition-transform whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden xs:inline sm:inline">New Spark</span>
              <span className="xs:hidden sm:hidden">Post</span>
            </button>
          </div>
        </div>

        {/* Private Saved Collection Filter Row */}
        {feedFilter === 'saved' && savedCollections.length > 0 && (
          <div className="pointer-events-auto flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedCollectionId('all')}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border whitespace-nowrap transition-colors shrink-0 ${
                selectedCollectionId === 'all'
                  ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                  : 'bg-black/55 border-white/10 text-zinc-300 hover:text-white'
              }`}
            >
              All Saved ({savedSparkIds.length})
            </button>
            {savedCollections.map((col) => (
              <button
                key={col.id}
                type="button"
                onClick={() => setSelectedCollectionId(col.id)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border whitespace-nowrap inline-flex items-center gap-1.5 transition-colors shrink-0 ${
                  selectedCollectionId === col.id
                    ? 'bg-fuchsia-500/25 border-fuchsia-400/60 text-fuchsia-200'
                    : 'bg-black/55 border-white/10 text-zinc-300 hover:text-white'
                }`}
              >
                <Layers className="w-3 h-3 text-fuchsia-300" />
                <span>{col.name}</span>
                <span className="font-mono-num opacity-75">({col.sparkIds.length})</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {visibleSparks.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-violet-600/20 to-fuchsia-600/20 border border-white/10 flex items-center justify-center">
            {feedFilter === 'saved' ? (
              <Bookmark className="w-7 h-7 text-fuchsia-400" />
            ) : (
              <Flame className="w-8 h-8 text-fuchsia-400" />
            )}
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">
              {feedFilter === 'saved' ? 'No saved Sparks yet' : 'No Sparks yet'}
            </h3>
            <p className="text-xs text-zinc-400 max-w-xs">
              {feedFilter === 'saved'
                ? 'Tap the bookmark icon on any Spark to save it here for later.'
                : 'Drop a photo, text post, or interactive creator poll with location and soundtrack.'}
            </p>
          </div>
          {feedFilter === 'saved' ? (
            <button
              type="button"
              onClick={() => setFeedFilter('all')}
              className="px-5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold"
            >
              Browse All Sparks
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCreateSpark}
              className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold"
            >
              Post First Spark
            </button>
          )}
        </div>
      ) : (
        <div
          ref={feedScrollRef}
          className="flex-1 overflow-y-scroll snap-y snap-mandatory no-scrollbar"
        >
          {visibleSparks.map((spark, index) => {
            const author = usersById[spark.author_id];
            const liked = spark.likes.includes(currentUser.id);
            const isSaved = savedSparkIds.includes(spark.id);
            const trackPlaying =
              spark.music_track && isPlaying && currentTrack?.id === spark.music_track.id;
            const parsedContent = parseSparkContent(spark.image_url);
            const isCardLayout =
              parsedContent.kind === 'text' ||
              parsedContent.kind === 'repost' ||
              parsedContent.kind === 'thread';
            const cardTheme =
              parsedContent.kind === 'photo' ? null : getSparkTheme(parsedContent.themeId);
            const repostCount = repostCountById[spark.id] || 0;
            const hasReposted = myRepostedIds.has(spark.id);

            return (
              <article
                key={spark.id}
                data-spark-id={spark.id}
                className="relative w-full h-[100dvh] snap-start snap-always flex items-center justify-center overflow-hidden bg-black"
              >
                {/* Desktop blurred ambient backdrop */}
                {parsedContent.kind === 'photo' ? (
                  <img
                    src={optimizeCloudinaryUrl(parsedContent.imageUrl, { width: 400 })}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="hidden md:block absolute inset-0 w-full h-full object-cover scale-110 blur-3xl opacity-35"
                  />
                ) : isCardLayout ? (
                  <div
                    aria-hidden="true"
                    className="hidden md:block absolute inset-0 w-full h-full bg-[#05060b]"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    className={`hidden md:block absolute inset-0 w-full h-full ${cardTheme?.ambientClass} opacity-65`}
                  />
                )}

                {/* Primary Vertical Card */}
                <div
                  onDoubleClick={() => triggerHeartBurst(spark)}
                  onTouchEnd={(e) => {
                    if ((e.target as HTMLElement).closest('button, a')) return;
                    const now = Date.now();
                    if (
                      lastTapRef.current.id === spark.id &&
                      now - lastTapRef.current.time < 280
                    ) {
                      triggerHeartBurst(spark);
                      lastTapRef.current = { id: '', time: 0 };
                    } else {
                      lastTapRef.current = { id: spark.id, time: now };
                    }
                  }}
                  className="relative w-full md:max-w-[460px] h-full md:h-[90dvh] md:rounded-3xl overflow-hidden bg-[#0c0e14] md:border md:border-white/15 shadow-2xl select-none"
                >
                  <SparkVisualCard
                    spark={spark}
                    author={author}
                    onViewAuthor={onViewProfile}
                    onHashtagClick={onHashtagClick}
                    currentUserId={currentUser.id}
                    onVotePoll={(targetSpark, optId) => void voteSparkPoll(targetSpark, optId)}
                    variant="feed"
                    priority={index === 0}
                  />

                  {!isCardLayout && (
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/40" />
                  )}

                  {/* Subtle Top Card Counter */}
                  <div className="pointer-events-none absolute top-16 md:top-4 right-4 z-10 px-2.5 py-0.5 rounded-full bg-black/45 backdrop-blur-md border border-white/10 text-[10px] font-mono-num text-zinc-300">
                    {index + 1} / {visibleSparks.length}
                  </div>

                  {/* Double-tap Center Heart Burst */}
                  {burstSparkId === spark.id && (
                    <motion.div
                      initial={{ scale: 0.4, opacity: 0 }}
                      animate={{ scale: [0.4, 1.25, 1], opacity: [0, 1, 0] }}
                      transition={{ duration: 0.7, ease: 'easeOut' }}
                      className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center"
                    >
                      <Heart className="w-24 h-24 fill-rose-500 text-rose-500 drop-shadow-[0_0_24px_rgba(244,63,94,0.65)]" />
                    </motion.div>
                  )}

                  {/* Right Action Rail */}
                  <div className="absolute right-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-8 z-20 flex flex-col items-center gap-3.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleSparkLike(spark);
                      }}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center hover:scale-110 transition-transform">
                        <Heart
                          className={`w-5 h-5 ${liked ? 'fill-rose-500 text-rose-500' : 'text-white'}`}
                        />
                      </span>
                      <span className="text-xs font-bold font-mono-num">
                        {spark.likes.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCommentsSpark(spark);
                      }}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center hover:scale-110 transition-transform">
                        <MessageCircle className="w-5 h-5" />
                      </span>
                      <span className="text-xs font-bold font-mono-num">
                        {spark.comments_count}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setRepostTargetSpark(spark);
                      }}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center hover:scale-110 transition-transform">
                        <Repeat2
                          className={`w-5 h-5 ${hasReposted ? 'text-emerald-400' : 'text-white'}`}
                        />
                      </span>
                      <span className="text-xs font-bold font-mono-num">
                        {repostCount > 0 ? repostCount : 'Repost'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleBookmarkClick(spark);
                      }}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center hover:scale-110 transition-transform">
                        <Bookmark
                          className={`w-5 h-5 ${
                            isSaved ? 'fill-amber-400 text-amber-400' : 'text-white'
                          }`}
                        />
                      </span>
                      <span className="text-[11px] font-semibold">
                        {isSaved ? 'Saved' : 'Save'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setShareSpark(spark);
                      }}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center hover:scale-110 transition-transform">
                        <Send className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] font-semibold">Share</span>
                    </button>
                  </div>

                  {/* Bottom Metadata (Photo & Poll keep full overlay; Text/Repost Posts keep only Music chip) */}
                  {(!isCardLayout || spark.music_track) && (
                    <div className="absolute left-3.5 right-20 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 z-20 space-y-2.5 text-white">
                      {!isCardLayout && (
                        <>
                          <button
                            type="button"
                            onClick={() => author && onViewProfile(author.id)}
                            className="flex items-center gap-2.5 text-left"
                          >
                            <img
                              src={
                                author?.avatar_url ||
                                getUserAvatarFallback(author?.handle || 'u')
                              }
                              alt={author?.display_name || 'Author'}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-full object-cover border border-white/25"
                            />
                            <div>
                              <div className="text-sm font-bold flex items-center gap-1">
                                <span>{author?.display_name || 'GupShup User'}</span>
                                <VerificationBadge
                                  tier={getUserVerificationTier(author)}
                                  size="sm"
                                />
                              </div>
                              <div className="text-xs text-white/75">
                                @{author?.handle || 'user'}
                              </div>
                            </div>
                          </button>

                          {spark.caption && (
                            <p className="text-sm leading-snug text-zinc-100">
                              <MentionText
                                text={spark.caption}
                                onMentionClick={onViewProfile}
                                onHashtagClick={onHashtagClick}
                              />
                            </p>
                          )}
                        </>
                      )}

                      <div className="flex flex-wrap items-center gap-2 text-xs text-white/80">
                        {!isCardLayout && spark.location && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/10">
                            <MapPin className="w-3 h-3 text-fuchsia-400" />
                            <span>{spark.location}</span>
                          </span>
                        )}

                        {spark.music_track && (
                          <button
                            type="button"
                            onClick={() => {
                              if (isFeedMuted) {
                                setIsFeedMuted(false);
                                setManuallyPausedSparkId(null);
                                playTrack(spark.music_track!);
                              } else if (trackPlaying) {
                                setManuallyPausedSparkId(spark.id);
                                pause();
                              } else {
                                setManuallyPausedSparkId(null);
                                playTrack(spark.music_track!);
                              }
                            }}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border transition-colors ${
                              trackPlaying
                                ? 'border-fuchsia-400/70 text-fuchsia-200'
                                : 'border-white/15 hover:border-fuchsia-400/50'
                            }`}
                          >
                            {trackPlaying ? (
                              <Pause className="w-3 h-3 text-fuchsia-400 shrink-0" />
                            ) : (
                              <Play className="w-3 h-3 text-fuchsia-400 shrink-0" />
                            )}
                            <Music2
                              className={`w-3 h-3 shrink-0 ${trackPlaying ? 'animate-spin' : ''}`}
                            />
                            <span className="max-w-[160px] truncate">
                              {spark.music_track.title} · {spark.music_track.artist}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {saveToastSpark && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 z-40 w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-[#11121A]/95 backdrop-blur-xl border border-amber-400/35 px-3.5 py-2.5 shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Bookmark className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0" />
            <span className="text-xs font-semibold text-white truncate">Saved to All Saved</span>
          </div>
          <button
            type="button"
            onClick={() => {
              const target = saveToastSpark;
              setSaveToastSpark(null);
              setCollectionModalSpark(target);
            }}
            className="px-3 py-1.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-[11px] font-bold shrink-0"
          >
            Save to Collection
          </button>
        </div>
      )}

      <CommentsSheet
        spark={commentsSpark}
        onClose={() => setCommentsSpark(null)}
        onViewProfile={onViewProfile}
        onHashtagClick={onHashtagClick}
      />
      <RepostModal spark={repostTargetSpark} onClose={() => setRepostTargetSpark(null)} />
      <SharePostModal spark={shareSpark} onClose={() => setShareSpark(null)} />
      <SaveToCollectionModal
        spark={collectionModalSpark}
        onClose={() => setCollectionModalSpark(null)}
      />
    </div>
  );
}
