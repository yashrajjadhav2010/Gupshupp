import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Archive,
  Bookmark,
  CalendarClock,
  Download,
  EyeOff,
  Flag,
  Flame,
  Heart,
  Layers,
  MapPin,
  MessageCircle,
  MessageSquareOff,
  MoreHorizontal,
  Music2,
  Pause,
  Pin,
  Play,
  Plus,
  Repeat2,
  Send,
  ShieldAlert,
  Star,
  Trash2,
  Users,
  Volume2,
  VolumeX,
  VolumeX as MuteIcon,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import {
  canViewerSeeSpark,
  getSparkAudience,
  getSparkCommentPolicy,
  getSparkPrimaryImageUrl,
  getSparkTheme,
  isSparkAuthorOrCollab,
  isSparkLikeCountHidden,
  parseSparkContent,
} from '../../lib/sparkContent';
import { getFollowingIdSet } from '../../lib/privacy';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { SparkCommentPolicy, SparkPost } from '../../types';
import { CommentsSheet } from './CommentsSheet';
import { RepostModal } from './RepostModal';
import { SaveToCollectionModal } from './SaveToCollectionModal';
import { SharePostModal } from './SharePostModal';
import { SparkLikesModal } from './SparkLikesModal';
import { SparkVisualCard } from './SparkVisualCard';
import { MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { ReportModal, ReportTarget } from '../modals/ReportModal';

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
    follows,
    sparks,
    toggleSparkLike,
    voteSparkPoll,
    respondSparkCollab,
    updateSparkControls,
    togglePinSpark,
    toggleArchiveSpark,
    deleteSpark,
    toggleMuteUser,
    toggleRestrictUser,
    toggleFavoriteUser,
    publishScheduledSparkNow,
    cancelScheduledSpark,
    savedSparkIds,
    savedCollections,
    toggleSaveSpark,
  } = useApp();
  const { currentTrack, isPlaying, playTrack, pause } = useMusicPlayer();
  const [commentsSpark, setCommentsSpark] = useState<SparkPost | null>(null);
  const [repostTargetSpark, setRepostTargetSpark] = useState<SparkPost | null>(null);
  const [shareSpark, setShareSpark] = useState<SparkPost | null>(null);
  const [likesSparkId, setLikesSparkId] = useState<string | null>(null);
  const [collectionModalSpark, setCollectionModalSpark] = useState<SparkPost | null>(null);
  const handleOpenLikes = useCallback((target: SparkPost) => {
    setLikesSparkId(target.id);
  }, []);
  const [menuSpark, setMenuSpark] = useState<SparkPost | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [showScheduledSheet, setShowScheduledSheet] = useState(false);
  const [actionToast, setActionToast] = useState('');
  const [saveToastSpark, setSaveToastSpark] = useState<SparkPost | null>(null);
  const [feedFilter, setFeedFilter] = useState<'all' | 'favorites' | 'close_friends' | 'saved'>('all');
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>('all');
  const [burstSparkId, setBurstSparkId] = useState<string | null>(null);
  const [isFeedMuted, setIsFeedMuted] = useState(false);
  const [manuallyPausedSparkId, setManuallyPausedSparkId] = useState<string | null>(null);
  const lastTapRef = useRef<{ id: string; time: number }>({ id: '', time: 0 });
  const saveToastTimerRef = useRef<number | null>(null);
  const feedScrollRef = useRef<HTMLDivElement | null>(null);

  const archivedIds = currentUser?.vault_settings?.archivedSparkIds || [];
  const mutedUserIds = currentUser?.vault_settings?.mutedUserIds || [];
  const favoriteUserIds = currentUser?.vault_settings?.favoriteUserIds || [];
  const pinnedIds = currentUser?.vault_settings?.pinnedSparkIds || [];
  const restrictedUserIds = currentUser?.vault_settings?.restrictedUserIds || [];
  const hideFeedLikeCounts = Boolean(currentUser?.vault_settings?.hideFeedLikeCounts);
  const scheduledSparks = currentUser?.vault_settings?.scheduledSparks || [];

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

  useEffect(() => {
    if (!actionToast) return;
    const t = window.setTimeout(() => setActionToast(''), 2500);
    return () => window.clearTimeout(t);
  }, [actionToast]);

  const followingIds = useMemo(
    () => getFollowingIdSet(follows, currentUser?.id),
    [follows, currentUser?.id]
  );

  const visibleSparks = useMemo(() => {
    const viewerId = currentUser?.id || '';
    const allowed = sparks.filter(
      (s) =>
        !archivedIds.includes(s.id) &&
        canViewerSeeSpark(s, viewerId, usersById[s.author_id], followingIds, usersById)
    );
    if (feedFilter === 'favorites') {
      return allowed.filter(
        (s) => !mutedUserIds.includes(s.author_id) && favoriteUserIds.includes(s.author_id)
      );
    }
    if (feedFilter === 'close_friends') {
      return allowed.filter(
        (s) => !mutedUserIds.includes(s.author_id) && getSparkAudience(s) === 'close_friends'
      );
    }
    if (feedFilter !== 'saved') {
      return allowed.filter(
        (s) => s.id === focusSparkId || !mutedUserIds.includes(s.author_id)
      );
    }
    if (selectedCollectionId === 'all') {
      return allowed.filter((s) => savedSparkIds.includes(s.id));
    }
    const col = savedCollections.find((c) => c.id === selectedCollectionId);
    if (!col) return allowed.filter((s) => savedSparkIds.includes(s.id));
    return allowed.filter((s) => col.sparkIds.includes(s.id));
  }, [
    archivedIds,
    currentUser?.id,
    favoriteUserIds,
    feedFilter,
    focusSparkId,
    followingIds,
    mutedUserIds,
    savedCollections,
    savedSparkIds,
    selectedCollectionId,
    sparks,
    usersById,
  ]);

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

  const activeSparkIndex = useMemo(() => {
    if (!activeSparkId) return 0;
    const idx = visibleSparks.findIndex((s) => s.id === activeSparkId);
    return idx >= 0 ? idx : 0;
  }, [activeSparkId, visibleSparks]);

  const activeSpark = visibleSparks[activeSparkIndex] || null;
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

  const liveMenuSpark = menuSpark ? sparks.find((s) => s.id === menuSpark.id) || menuSpark : null;
  const menuSparkCanEdit = Boolean(liveMenuSpark && isSparkAuthorOrCollab(liveMenuSpark, currentUser.id));
  const menuSparkIsOwner = Boolean(liveMenuSpark && liveMenuSpark.author_id === currentUser.id);
  const menuSparkPinned = Boolean(liveMenuSpark && pinnedIds.includes(liveMenuSpark.id));
  const menuSparkHideLikes = Boolean(liveMenuSpark && parseSparkContent(liveMenuSpark.image_url).hideLikes);
  const menuSparkCommentPolicy: SparkCommentPolicy = liveMenuSpark
    ? getSparkCommentPolicy(liveMenuSpark)
    : 'everyone';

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

            <div className="flex items-center gap-1 p-1 rounded-xl bg-black/75 md:bg-black/55 md:backdrop-blur-md border border-white/10 overflow-x-auto no-scrollbar max-w-full">
              <button
                type="button"
                onClick={() => setFeedFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors shrink-0 ${
                  feedFilter === 'all' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                For You
              </button>
              <button
                type="button"
                onClick={() => setFeedFilter('favorites')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors shrink-0 inline-flex items-center gap-1 ${
                  feedFilter === 'favorites'
                    ? 'bg-amber-400/20 text-amber-200'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Star className="w-3 h-3 text-amber-400" />
                <span>Favorites</span>
              </button>
              <button
                type="button"
                onClick={() => setFeedFilter('close_friends')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors shrink-0 inline-flex items-center gap-1 ${
                  feedFilter === 'close_friends'
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Star className="w-3 h-3 text-emerald-400 fill-emerald-400" />
                <span>Close Friends</span>
              </button>
              <button
                type="button"
                onClick={() => setFeedFilter('saved')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-colors shrink-0 ${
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
            {scheduledSparks.length > 0 && (
              <button
                type="button"
                onClick={() => setShowScheduledSheet(true)}
                title="Scheduled Sparks"
                className="min-h-[38px] px-2.5 py-1.5 rounded-2xl bg-black/75 md:bg-black/60 md:backdrop-blur-md border border-fuchsia-500/40 text-fuchsia-200 text-[11px] font-bold flex items-center gap-1"
              >
                <CalendarClock className="w-3.5 h-3.5 text-fuchsia-400" />
                <span>{scheduledSparks.length}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleFeedMute}
              title={isFeedMuted ? 'Unmute Spark music' : 'Mute Spark music'}
              aria-label={isFeedMuted ? 'Unmute Spark music' : 'Mute Spark music'}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-2xl bg-black/75 md:bg-black/55 md:backdrop-blur-md border border-white/15 text-white hover:bg-black/80 active:scale-95 transition-all"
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
            ) : feedFilter === 'favorites' ? (
              <Star className="w-7 h-7 text-amber-400" />
            ) : feedFilter === 'close_friends' ? (
              <Star className="w-7 h-7 text-emerald-400 fill-emerald-400" />
            ) : (
              <Flame className="w-8 h-8 text-fuchsia-400" />
            )}
          </div>
          <div className="space-y-1">
            <h3 className="text-lg font-bold text-white">
              {feedFilter === 'saved'
                ? 'No saved Sparks yet'
                : feedFilter === 'favorites'
                ? 'No Favorites Sparks yet'
                : feedFilter === 'close_friends'
                ? 'No Close Friends Sparks yet'
                : 'No Sparks yet'}
            </h3>
            <p className="text-xs text-zinc-400 max-w-xs">
              {feedFilter === 'saved'
                ? 'Tap the bookmark icon on any Spark to save it here for later.'
                : feedFilter === 'favorites'
                ? 'Star creators from their profile or the Spark menu to see their posts here first.'
                : feedFilter === 'close_friends'
                ? 'Sparks shared privately with Close Friends will show up right here.'
                : 'Drop a photo album, text post, or interactive creator poll with location and soundtrack.'}
            </p>
          </div>
          {feedFilter !== 'all' ? (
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
            const isNearActive =
              Math.abs(index - activeSparkIndex) <= 3 || spark.id === focusSparkId;
            if (!isNearActive) {
              return (
                <article
                  key={spark.id}
                  data-spark-id={spark.id}
                  className="relative w-full h-[100dvh] snap-start snap-always bg-[#05030A]"
                />
              );
            }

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
              parsedContent.kind === 'photo' || parsedContent.kind === 'carousel'
                ? null
                : getSparkTheme(parsedContent.themeId);
            const primaryCoverUrl = getSparkPrimaryImageUrl(spark.image_url);
            const hideLikesHere = isSparkLikeCountHidden(spark, hideFeedLikeCounts);
            const commentPolicy = getSparkCommentPolicy(spark);
            const repostCount = repostCountById[spark.id] || 0;
            const hasReposted = myRepostedIds.has(spark.id);
            const collab = parsedContent.collab || null;
            const acceptedCollab = collab?.status === 'accepted' ? collab : null;
            const isPendingCollabForMe = Boolean(
              collab && collab.status === 'pending' && collab.userId === currentUser.id
            );

            return (
              <article
                key={spark.id}
                data-spark-id={spark.id}
                className="relative w-full h-[100dvh] snap-start snap-always flex items-center justify-center overflow-hidden bg-black"
              >
                {/* Desktop blurred ambient backdrop */}
                {primaryCoverUrl && !isCardLayout ? (
                  <img
                    src={optimizeCloudinaryUrl(primaryCoverUrl, { width: 400 })}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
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
                    onOpenLikes={hideLikesHere ? undefined : handleOpenLikes}
                    hideLikeCount={hideLikesHere}
                    variant="feed"
                    priority={index === activeSparkIndex || index === activeSparkIndex + 1}
                  />

                  {!isCardLayout && (
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-black/40" />
                  )}

                  {/* Subtle Top Card Counter */}
                  <div className="pointer-events-none absolute top-16 md:top-4 right-4 z-10 px-2.5 py-0.5 rounded-full bg-black/70 md:bg-black/45 md:backdrop-blur-md border border-white/10 text-[10px] font-mono-num text-zinc-300">
                    {index + 1} / {visibleSparks.length}
                  </div>

                  {/* Pending Co-Author Invite Action Bar */}
                  {isPendingCollabForMe && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-24 md:top-12 left-3.5 right-3.5 z-25 rounded-2xl bg-[#11121A]/98 md:bg-[#11121A]/95 md:backdrop-blur-xl border border-violet-500/45 px-3.5 py-2.5 shadow-xl flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Users className="w-4 h-4 text-violet-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            Co-Author Invite
                          </div>
                          <div className="text-[11px] text-zinc-300 truncate">
                            @{author?.handle || 'creator'} invited you to co-author
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void respondSparkCollab(spark, 'accepted')}
                          className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-[11px] font-bold active:scale-95 transition-transform"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => void respondSparkCollab(spark, 'declined')}
                          className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-zinc-200 text-[11px] font-semibold active:scale-95 transition-transform"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  )}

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
                  <div className="absolute right-3 bottom-[calc(5.75rem+env(safe-area-inset-bottom))] md:bottom-8 z-20 flex flex-col items-center gap-3">
                    <div className="flex flex-col items-center gap-0.5 text-white">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSparkLike(spark);
                        }}
                        aria-label={liked ? 'Unlike Spark' : 'Like Spark'}
                        className="w-11 h-11 rounded-full bg-black/70 md:bg-black/55 md:backdrop-blur-md border border-white/15 flex items-center justify-center hover:scale-110 transition-transform"
                      >
                        <Heart
                          className={`w-5 h-5 ${liked ? 'fill-rose-500 text-rose-500' : 'text-white'}`}
                        />
                      </button>
                      {!hideLikesHere && spark.likes.length > 0 ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLikesSparkId(spark.id);
                          }}
                          aria-label={`View ${spark.likes.length} likes`}
                          className="min-w-[36px] min-h-[26px] px-1.5 rounded-lg text-xs font-bold font-mono-num text-white hover:text-rose-300 hover:bg-white/10 transition-colors"
                        >
                          {spark.likes.length}
                        </button>
                      ) : (
                        <span className="min-h-[26px] inline-flex items-center text-xs font-bold font-mono-num">
                          {hideLikesHere ? 'Hidden' : spark.likes.length}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCommentsSpark(spark);
                      }}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/70 md:bg-black/55 md:backdrop-blur-md border border-white/15 flex items-center justify-center hover:scale-110 transition-transform">
                        {commentPolicy === 'off' ? (
                          <MessageSquareOff className="w-5 h-5 text-zinc-400" />
                        ) : (
                          <MessageCircle className="w-5 h-5" />
                        )}
                      </span>
                      <span className="text-xs font-bold font-mono-num">
                        {commentPolicy === 'off' ? 'Off' : spark.comments_count}
                      </span>
                    </button>

                    {(!author?.is_private || author.id === currentUser.id) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRepostTargetSpark(spark);
                        }}
                        className="flex flex-col items-center gap-1 text-white"
                      >
                        <span className="w-11 h-11 rounded-full bg-black/70 md:bg-black/55 md:backdrop-blur-md border border-white/15 flex items-center justify-center hover:scale-110 transition-transform">
                          <Repeat2
                            className={`w-5 h-5 ${hasReposted ? 'text-emerald-400' : 'text-white'}`}
                          />
                        </span>
                        <span className="text-xs font-bold font-mono-num">
                          {repostCount > 0 ? repostCount : 'Repost'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleBookmarkClick(spark);
                      }}
                      className="flex flex-col items-center gap-1 text-white"
                    >
                      <span className="w-11 h-11 rounded-full bg-black/70 md:bg-black/55 md:backdrop-blur-md border border-white/15 flex items-center justify-center hover:scale-110 transition-transform">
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
                      <span className="w-11 h-11 rounded-full bg-black/70 md:bg-black/55 md:backdrop-blur-md border border-white/15 flex items-center justify-center hover:scale-110 transition-transform">
                        <Send className="w-5 h-5" />
                      </span>
                      <span className="text-[11px] font-semibold">Share</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMenuSpark(spark);
                      }}
                      aria-label="Spark options"
                      className="w-10 h-10 rounded-full bg-black/70 md:bg-black/55 md:backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:scale-110 transition-transform"
                    >
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Bottom Metadata */}
                  {(!isCardLayout || spark.music_track) && (
                    <div className="absolute left-3.5 right-20 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 z-20 space-y-2.5 text-white">
                      {!isCardLayout && (
                        <>
                          <div className="flex items-center gap-2.5 text-left">
                            <div className="flex items-center -space-x-2.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => author && onViewProfile(author.id)}
                                className="relative z-10 rounded-full focus:outline-none"
                              >
                                <img
                                  src={
                                    author?.avatar_url
                                      ? optimizeCloudinaryUrl(author.avatar_url, { width: 96 })
                                      : getUserAvatarFallback(author?.handle || 'u')
                                  }
                                  alt={author?.display_name || 'Author'}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 rounded-full object-cover border-2 border-black/70"
                                />
                              </button>
                              {acceptedCollab && (
                                <button
                                  type="button"
                                  onClick={() => onViewProfile(acceptedCollab.userId)}
                                  className="rounded-full focus:outline-none"
                                >
                                  <img
                                    src={
                                      acceptedCollab.avatarUrl
                                        ? optimizeCloudinaryUrl(acceptedCollab.avatarUrl, { width: 96 })
                                        : getUserAvatarFallback(acceptedCollab.handle || 'u')
                                    }
                                    alt={acceptedCollab.displayName}
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="w-10 h-10 rounded-full object-cover border-2 border-black/70"
                                  />
                                </button>
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-sm font-bold flex items-center gap-1 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => author && onViewProfile(author.id)}
                                  className="hover:underline text-left"
                                >
                                  {author?.display_name || 'Tashaan User'}
                                </button>
                                <VerificationBadge
                                  tier={getUserVerificationTier(author)}
                                  size="sm"
                                />
                                {acceptedCollab && (
                                  <>
                                    <span className="text-white/60 font-semibold">&amp;</span>
                                    <button
                                      type="button"
                                      onClick={() => onViewProfile(acceptedCollab.userId)}
                                      className="text-fuchsia-200 hover:underline text-left"
                                    >
                                      {acceptedCollab.displayName}
                                    </button>
                                  </>
                                )}
                              </div>
                              <div className="text-xs text-white/75 truncate">
                                @{author?.handle || 'user'}
                                {acceptedCollab ? ` & @${acceptedCollab.handle}` : ''}
                              </div>
                            </div>
                          </div>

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
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 md:bg-black/45 md:backdrop-blur-md border border-white/10">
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
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/70 md:bg-black/55 md:backdrop-blur-md border transition-colors ${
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

      {actionToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-2xl bg-[#11121A]/95 border border-fuchsia-500/40 text-xs font-bold text-white shadow-xl">
          {actionToast}
        </div>
      )}

      {saveToastSpark && (
        <div className="fixed left-1/2 -translate-x-1/2 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 z-40 w-[calc(100%-2rem)] max-w-sm rounded-2xl bg-[#11121A]/98 md:bg-[#11121A]/95 md:backdrop-blur-xl border border-amber-400/35 px-3.5 py-2.5 shadow-2xl flex items-center justify-between gap-3">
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

      {/* Spark Options / Controls Sheet */}
      {liveMenuSpark && (
        <div
          onClick={() => setMenuSpark(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2.5 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="text-sm font-bold text-white">Spark Controls</span>
              <button
                type="button"
                onClick={() => setMenuSpark(null)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {menuSparkCanEdit ? (
              <>
                {menuSparkIsOwner && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await togglePinSpark(liveMenuSpark.id);
                      setMenuSpark(null);
                      setActionToast(
                        res === 'limit'
                          ? 'You can pin up to 3 Sparks on your profile'
                          : res === 'pinned'
                          ? 'Pinned to top of Profile'
                          : 'Unpinned from Profile'
                      );
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 hover:border-violet-400/50 text-xs font-semibold text-white flex items-center gap-2.5"
                  >
                    <Pin className={`w-4 h-4 ${menuSparkPinned ? 'text-amber-400' : 'text-zinc-300'}`} />
                    <span>{menuSparkPinned ? 'Unpin from Profile' : 'Pin to Profile (max 3)'}</span>
                  </button>
                )}

                {menuSparkIsOwner && (
                  <button
                    type="button"
                    onClick={async () => {
                      await toggleArchiveSpark(liveMenuSpark.id);
                      setMenuSpark(null);
                      setActionToast('Moved to Archive');
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 hover:border-violet-400/50 text-xs font-semibold text-white flex items-center gap-2.5"
                  >
                    <Archive className="w-4 h-4 text-sky-400" />
                    <span>Archive Spark (Hide from Feed & Profile)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={async () => {
                    await updateSparkControls(liveMenuSpark, { hideLikes: !menuSparkHideLikes });
                    setActionToast(menuSparkHideLikes ? 'Like count visible' : 'Like count hidden');
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 hover:border-violet-400/50 text-xs font-semibold text-white flex items-center gap-2.5"
                >
                  <EyeOff className="w-4 h-4 text-fuchsia-400" />
                  <span>{menuSparkHideLikes ? 'Show Like Count' : 'Hide Like Count'}</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const nextAud =
                      getSparkAudience(liveMenuSpark) === 'close_friends'
                        ? 'everyone'
                        : 'close_friends';
                    await updateSparkControls(liveMenuSpark, { audience: nextAud });
                    setActionToast(
                      nextAud === 'close_friends'
                        ? 'Audience: Close Friends only'
                        : 'Audience: Everyone'
                    );
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 hover:border-emerald-400/50 text-xs font-semibold text-white flex items-center gap-2.5"
                >
                  <Star
                    className={`w-4 h-4 ${
                      getSparkAudience(liveMenuSpark) === 'close_friends'
                        ? 'text-emerald-400 fill-emerald-400'
                        : 'text-zinc-300'
                    }`}
                  />
                  <span>
                    {getSparkAudience(liveMenuSpark) === 'close_friends'
                      ? 'Switch Audience to Everyone'
                      : 'Restrict to Close Friends Only'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShareSpark(liveMenuSpark);
                    setMenuSpark(null);
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 hover:border-fuchsia-400/50 text-xs font-semibold text-white flex items-center gap-2.5"
                >
                  <Download className="w-4 h-4 text-sky-400" />
                  <span>Download Watermarked Card / Save</span>
                </button>

                <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-3 space-y-2">
                  <div className="text-[11px] font-bold text-zinc-400 flex items-center gap-1.5">
                    <MessageSquareOff className="w-3.5 h-3.5" />
                    <span>Who can comment</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['everyone', 'followers', 'off'] as const).map((policy) => (
                      <button
                        key={policy}
                        type="button"
                        onClick={async () => {
                          await updateSparkControls(liveMenuSpark, { commentPolicy: policy });
                          setActionToast(`Comments: ${policy}`);
                        }}
                        className={`py-2 rounded-xl text-[11px] font-bold capitalize border ${
                          menuSparkCommentPolicy === policy
                            ? 'bg-fuchsia-500/25 border-fuchsia-400 text-fuchsia-200'
                            : 'bg-[#11121A] border-white/10 text-zinc-400 hover:text-white'
                        }`}
                      >
                        {policy}
                      </button>
                    ))}
                  </div>
                </div>

                {menuSparkIsOwner && (
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteSpark(liveMenuSpark.id);
                      setMenuSpark(null);
                      setActionToast('Spark deleted');
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-rose-500/10 border border-rose-500/25 hover:bg-rose-500/20 text-xs font-bold text-rose-300 flex items-center gap-2.5"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete Permanently</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={async () => {
                    const favNow = await toggleFavoriteUser(liveMenuSpark.author_id);
                    setMenuSpark(null);
                    setActionToast(
                      favNow
                        ? `Added @${usersById[liveMenuSpark.author_id]?.handle || 'user'} to Favorites`
                        : 'Removed from Favorites'
                    );
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 hover:border-amber-400/50 text-xs font-semibold text-white flex items-center gap-2.5"
                >
                  <Star
                    className={`w-4 h-4 ${
                      favoriteUserIds.includes(liveMenuSpark.author_id)
                        ? 'text-amber-400 fill-amber-400'
                        : 'text-amber-300'
                    }`}
                  />
                  <span>
                    {favoriteUserIds.includes(liveMenuSpark.author_id)
                      ? `Remove @${usersById[liveMenuSpark.author_id]?.handle || 'user'} from Favorites`
                      : `Add @${usersById[liveMenuSpark.author_id]?.handle || 'user'} to Favorites`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShareSpark(liveMenuSpark);
                    setMenuSpark(null);
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 hover:border-fuchsia-400/50 text-xs font-semibold text-white flex items-center gap-2.5"
                >
                  <Download className="w-4 h-4 text-sky-400" />
                  <span>Download Watermarked Card / Save</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const mutedNow = await toggleMuteUser(liveMenuSpark.author_id);
                    setMenuSpark(null);
                    setActionToast(
                      mutedNow
                        ? `Muted @${usersById[liveMenuSpark.author_id]?.handle || 'user'}`
                        : 'Account unmuted'
                    );
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-xs font-semibold text-white flex items-center gap-2.5"
                >
                  <MuteIcon className="w-4 h-4 text-amber-400" />
                  <span>
                    {mutedUserIds.includes(liveMenuSpark.author_id)
                      ? `Unmute @${usersById[liveMenuSpark.author_id]?.handle || 'user'}`
                      : `Mute @${usersById[liveMenuSpark.author_id]?.handle || 'user'} (Hide Sparks & Blinks)`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const restrictedNow = await toggleRestrictUser(liveMenuSpark.author_id);
                    setMenuSpark(null);
                    setActionToast(
                      restrictedNow
                        ? `Restricted @${usersById[liveMenuSpark.author_id]?.handle || 'user'}`
                        : 'Account unrestricted'
                    );
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-xs font-semibold text-white flex items-center gap-2.5"
                >
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                  <span>
                    {restrictedUserIds.includes(liveMenuSpark.author_id)
                      ? `Unrestrict @${usersById[liveMenuSpark.author_id]?.handle || 'user'}`
                      : `Restrict @${usersById[liveMenuSpark.author_id]?.handle || 'user'}`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const author = usersById[liveMenuSpark.author_id];
                    const parsed = parseSparkContent(liveMenuSpark.image_url);
                    const preview =
                      liveMenuSpark.caption ||
                      (parsed.kind === 'text'
                        ? parsed.text
                        : parsed.kind === 'poll'
                        ? parsed.poll.question
                        : 'Spark post');
                    setReportTarget({
                      targetType: 'spark',
                      targetId: liveMenuSpark.id,
                      reportedUserId: liveMenuSpark.author_id,
                      reportedHandle: author?.handle,
                      reportedName: author?.display_name,
                      contentPreview: preview,
                    });
                    setMenuSpark(null);
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-rose-500/25 hover:bg-rose-500/10 text-xs font-semibold text-rose-300 flex items-center gap-2.5"
                >
                  <Flag className="w-4 h-4 text-rose-400" />
                  <span>Report Spark</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Scheduled Sparks Quick Sheet */}
      {showScheduledSheet && (
        <div
          onClick={() => setShowScheduledSheet(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <CalendarClock className="w-4 h-4 text-fuchsia-400" />
                <span>Scheduled Sparks ({scheduledSparks.length})</span>
              </div>
              <button
                type="button"
                onClick={() => setShowScheduledSheet(false)}
                className="p-1.5 rounded-xl text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {scheduledSparks.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#0c0e14] border border-white/10"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-white truncate">{item.previewTitle}</div>
                    <div className="text-[11px] text-fuchsia-300 mt-0.5">
                      Scheduled for {new Date(item.scheduledFor).toLocaleString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await publishScheduledSparkNow(item.id);
                      setShowScheduledSheet(false);
                      setActionToast('Published Spark!');
                    }}
                    className="px-3 py-1.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-[11px] font-bold shrink-0"
                  >
                    Post Now
                  </button>
                  <button
                    type="button"
                    onClick={() => void cancelScheduledSpark(item.id)}
                    aria-label="Cancel scheduled Spark"
                    className="p-2 rounded-xl text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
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
      <SparkLikesModal
        spark={likesSparkId ? sparks.find((s) => s.id === likesSparkId) || null : null}
        onClose={() => setLikesSparkId(null)}
        onViewProfile={onViewProfile}
      />
      <SaveToCollectionModal
        spark={collectionModalSpark}
        onClose={() => setCollectionModalSpark(null)}
      />
      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitted={(msg) => setActionToast(msg)}
      />
    </div>
  );
}
