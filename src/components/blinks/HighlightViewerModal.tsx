import React, { useEffect, useRef, useState } from 'react';
import { Music2, Trash2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer, useMusicProgress } from '../../contexts/MusicPlayerContext';
import { parseBlinkResharePayload } from '../../lib/blinkExtras';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { BlinkHighlight, UserProfile } from '../../types';
import { MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { BlinkReshareCard } from './BlinkReshareCard';
import { BlinkYouTubePlayer } from './BlinkYouTubePlayer';

interface HighlightViewerModalProps {
  highlight: BlinkHighlight | null;
  owner: UserProfile | null;
  isOwnProfile: boolean;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
}

export function HighlightViewerModal({
  highlight,
  owner,
  isOwnProfile,
  onClose,
  onViewProfile,
  onHashtagClick,
}: HighlightViewerModalProps) {
  const { removeHighlightItem, deleteHighlight } = useApp();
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
  const handledEndedSignalRef = useRef<number>(endedSignal);
  const slideProgressRef = useRef<number>(0);
  const wasPausedRef = useRef<boolean>(false);

  const items = highlight?.items || [];
  const current = items[index] || items[0] || null;
  const slideContextId = highlight && current ? `highlight_${highlight.id}_${current.id}` : null;
  const youtubeClip = current?.youtube_clip || null;
  const hasYouTubeClip = Boolean(youtubeClip);
  const hasSong = Boolean(!hasYouTubeClip && current?.music_track?.previewUrl);
  const isViewerPaused = paused || userPausedMusic;
  const isThisSlideAudioActive = Boolean(
    hasSong && slideContextId && activeContextId === slideContextId
  );

  const advanceToNext = () => {
    if (index < items.length - 1) {
      setIndex((i) => i + 1);
    } else {
      onClose();
    }
  };

  useEffect(() => {
    setIndex(0);
    slideProgressRef.current = 0;
    wasPausedRef.current = false;
    setSlideProgress(0);
    setYtProgress(0);
    setYtFallbackActive(false);
    setUserPausedMusic(false);
    setAudioFallbackActive(false);
  }, [highlight?.id]);

  const upcomingHighlightKey = items
    .slice(index + 1, index + 3)
    .map((item) => `${item.id}:${item.image_url || ''}:${item.music_track?.previewUrl || ''}`)
    .join('|');

  useEffect(() => {
    if (!highlight?.id || !upcomingHighlightKey) return;
    const preloadedAudio: HTMLAudioElement[] = [];
    items.slice(index + 1, index + 3).forEach((item) => {
      if (item.media_type === 'image' && item.image_url) {
        const img = new Image();
        img.decoding = 'async';
        img.src = optimizeCloudinaryUrl(item.image_url, { width: 1080 });
      }
      if (item.music_track?.previewUrl) {
        const a = new Audio();
        a.preload = 'auto';
        a.src = item.music_track.previewUrl;
        preloadedAudio.push(a);
      }
    });
    return () => {
      preloadedAudio.forEach((a) => {
        a.src = '';
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlight?.id, index, upcomingHighlightKey]);

  useEffect(() => {
    if (!current || !slideContextId) return;
    slideProgressRef.current = 0;
    wasPausedRef.current = false;
    setSlideProgress(0);
    setYtProgress(0);
    setYtFallbackActive(false);
    setUserPausedMusic(false);
    setAudioFallbackActive(false);
    handledEndedSignalRef.current = endedSignal;
    if (!hasYouTubeClip && current.music_track?.previewUrl) {
      playTrack(current.music_track, slideContextId);
    } else {
      pause();
    }
    return () => {
      pause();
    };
  }, [current?.id, slideContextId, hasYouTubeClip, playTrack, pause]);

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

  useEffect(() => {
    if (!hasSong || !current || isViewerPaused) return;
    if (isThisSlideAudioActive && isPlaying) {
      setAudioFallbackActive(false);
      return;
    }
    const timer = window.setTimeout(() => setAudioFallbackActive(true), 2800);
    return () => window.clearTimeout(timer);
  }, [hasSong, current?.id, isViewerPaused, isThisSlideAudioActive, isPlaying]);

  useEffect(() => {
    if (!hasSong || !slideContextId || isViewerPaused) return;
    if (
      endedSignal !== handledEndedSignalRef.current &&
      lastEndedContextId === slideContextId
    ) {
      handledEndedSignalRef.current = endedSignal;
      advanceToNext();
    }
  }, [endedSignal, lastEndedContextId, hasSong, slideContextId, isViewerPaused, index, items.length]);

  useEffect(() => {
    if (!highlight || !current || isViewerPaused) return;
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
    highlight?.id,
    current?.id,
    hasSong,
    audioFallbackActive,
    hasYouTubeClip,
    ytFallbackActive,
    index,
    items.length,
    isViewerPaused,
  ]);

  if (!highlight || !current || !owner) return null;

  const activeProgressFraction =
    hasYouTubeClip && !ytFallbackActive
      ? ytProgress
      : hasSong && isThisSlideAudioActive && !audioFallbackActive
      ? audioProgress
      : slideProgress;
  const resharePayload = parseBlinkResharePayload(current.image_url);

  const fontClass =
    current.font_style === 'serif'
      ? 'font-editorial italic'
      : current.font_style === 'mono'
      ? 'font-mono-num'
      : current.font_style === 'bold'
      ? 'font-extrabold tracking-tight'
      : 'font-medium';

  return (
    <div className="fixed inset-0 z-[85] bg-black/95 flex items-center justify-center p-0 sm:p-4">
      <div
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        onPointerCancel={() => setPaused(false)}
        className={`relative w-full max-w-md h-full sm:h-[88dvh] sm:rounded-3xl overflow-hidden flex flex-col justify-between ${
          current.media_type === 'text'
            ? `bg-gradient-to-br ${current.gradient_style || 'from-violet-600 to-fuchsia-600'}`
            : 'bg-black'
        }`}
      >
        {current.media_type === 'image' && current.image_url && (
          <img
            src={optimizeCloudinaryUrl(current.image_url, { width: 1080 })}
            alt={highlight.title}
            decoding="async"
            fetchPriority="high"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/75" />

        {/* Progress + Header */}
        <div className="relative z-20 p-4 space-y-3">
          <div className="flex gap-1">
            {items.map((item, idx) => {
              const fillPct =
                idx < index
                  ? 100
                  : idx === index
                  ? Math.max(0, Math.min(100, activeProgressFraction * 100))
                  : 0;
              return (
                <div key={item.id} className="flex-1 h-1 rounded-full bg-white/25 overflow-hidden">
                  <div
                    style={{ width: `${fillPct}%` }}
                    className="h-full bg-white transition-[width] duration-100 ease-linear"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={owner.avatar_url || getUserAvatarFallback(owner.handle)}
                alt={owner.display_name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-white/30 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white flex items-center gap-1 truncate">
                  <span className="truncate">{highlight.title}</span>
                  <VerificationBadge tier={getUserVerificationTier(owner)} size="xs" />
                </div>
                <div className="text-[11px] text-white/70 truncate">
                  @{owner.handle} ·{' '}
                  {new Date(current.created_at).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                  })}
                  {current.mood_tag ? ` · ${current.mood_tag}` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isOwnProfile && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (items.length <= 1) {
                      await deleteHighlight(highlight.id);
                      onClose();
                    } else {
                      await removeHighlightItem(highlight.id, current.id);
                      setIndex((i) => Math.max(0, i - 1));
                    }
                  }}
                  title={items.length <= 1 ? 'Delete Highlight' : 'Remove slide'}
                  aria-label={items.length <= 1 ? 'Delete Highlight' : 'Remove slide'}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-black/45 text-rose-300 hover:bg-rose-500/30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onClose}
                aria-label="Close Highlight"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/65"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {current.music_track && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                if (current.music_track && slideContextId) {
                  if (isThisSlideAudioActive && isPlaying) {
                    setUserPausedMusic(true);
                    pause();
                  } else {
                    setUserPausedMusic(false);
                    setAudioFallbackActive(false);
                    if (isThisSlideAudioActive) resumeTrack();
                    else playTrack(current.music_track, slideContextId);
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
                {current.music_track.title} · {current.music_track.artist}
              </span>
              {(audioFallbackActive || userPausedMusic) && !isPlaying && (
                <span className="text-[10px] font-bold text-white/80 shrink-0">
                  · {userPausedMusic ? 'Paused' : 'Tap to play'}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Tap Zones */}
        <div className="absolute inset-y-20 inset-x-0 z-10 flex">
          <div
            onClick={() => (index > 0 ? setIndex((i) => i - 1) : null)}
            className="w-1/3 h-full cursor-pointer"
          />
          <div className="w-1/3 h-full" />
          <div
            onClick={() => (index < items.length - 1 ? setIndex((i) => i + 1) : onClose())}
            className="w-1/3 h-full cursor-pointer"
          />
        </div>

        {/* Center Content (Reshare Card or Text) */}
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
            />
            {current.text_content && (
              <p className="pointer-events-auto max-w-[92%] px-3.5 py-2 rounded-2xl bg-black/55 backdrop-blur-md border border-white/15 text-sm font-bold text-white text-center shadow-lg">
                <MentionText
                  text={current.text_content}
                  onMentionClick={
                    onViewProfile
                      ? (uid) => {
                          onClose();
                          onViewProfile(uid);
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
                  hashtagClassName="text-sky-200 underline decoration-1 underline-offset-2 hover:text-white"
                />
              </p>
            )}
          </div>
        ) : (
          current.text_content && (
            <div className="relative z-20 px-6 text-center pointer-events-none">
              <p
                className={`${
                  youtubeClip ? 'text-lg sm:text-xl px-2' : 'text-2xl px-1'
                } text-white drop-shadow-lg pointer-events-auto ${fontClass}`}
              >
                <MentionText
                  text={current.text_content}
                  onMentionClick={
                    onViewProfile
                      ? (uid) => {
                          onClose();
                          onViewProfile(uid);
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
                  hashtagClassName="text-sky-200 underline decoration-1 underline-offset-2 hover:text-white"
                />
              </p>
            </div>
          )
        )}

        {youtubeClip && !resharePayload && (
          <BlinkYouTubePlayer
            key={`${current.id}:${youtubeClip.videoId}`}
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

        <div className="relative z-20 p-4 flex items-center justify-between text-[11px] text-white/75">
          <span>
            Slide <span className="font-mono-num">{index + 1}</span> of{' '}
            <span className="font-mono-num">{items.length}</span>
          </span>
          {isOwnProfile && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={async (e) => {
                e.stopPropagation();
                await deleteHighlight(highlight.id);
                onClose();
              }}
              className="text-rose-300 hover:text-rose-200 font-semibold"
            >
              Delete Collection
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
