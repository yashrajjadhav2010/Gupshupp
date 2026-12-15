import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Disc3,
  GripHorizontal,
  Loader2,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Youtube,
} from 'lucide-react';
import {
  extractYouTubeVideoId,
  fetchYouTubeSearchStatus,
  lookupYouTubeTrackById,
  searchYouTubeTracks,
  STARTER_JAM_TRACKS,
  YouTubeLookupResult,
} from '../../lib/musicJam';
import {
  applyYouTubeIframePolicyAttrs,
  formatMediaTimestamp,
  loadYouTubeIframeApi,
  mapYouTubePlayerError,
  preloadYouTubeIframeApi,
  YTPlayerInstance,
} from '../../lib/youtubePlayer';
import { BlinkYouTubeClip } from '../../types';

export type BlinkYouTubeClipDraft = Omit<BlinkYouTubeClip, 'userId' | 'blinkId'>;

interface YouTubeBlinkSongModalProps {
  isOpen: boolean;
  initialClip?: BlinkYouTubeClipDraft | null;
  onClose: () => void;
  onConfirm: (clip: BlinkYouTubeClipDraft) => void;
}

const CLIP_WINDOW_SECONDS = 30;
const QUICK_SEARCH_IDEAS = [
  'Lo-fi chill beats',
  'Bollywood acoustic hits',
  'Pop music 2025',
  'Synthwave night drive',
  'Indie chill',
];

// Deterministic waveform heights (0.28..0.95) for a clean visual timeline rhythm
const WAVEFORM_BARS = Array.from({ length: 44 }, (_, i) => {
  const wave = Math.abs(Math.sin(i * 0.52) * 0.6 + Math.cos(i * 1.15) * 0.35);
  return Math.max(0.28, Math.min(0.96, wave));
});

export function YouTubeBlinkSongModal({
  isOpen,
  initialClip,
  onClose,
  onConfirm,
}: YouTubeBlinkSongModalProps) {
  const [step, setStep] = useState<'search' | 'editor'>('search');

  // Search step state
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [musicOnly, setMusicOnly] = useState(true);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState('');
  const [searchConfigured, setSearchConfigured] = useState<boolean | null>(null);
  const [results, setResults] = useState<YouTubeLookupResult[]>([]);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>();
  const [prevPageToken, setPrevPageToken] = useState<string | undefined>();
  const [pageNumber, setPageNumber] = useState(1);
  const [selectingVideoId, setSelectingVideoId] = useState<string | null>(null);

  // Clip Editor step state
  const [selectedVideo, setSelectedVideo] = useState<YouTubeLookupResult | null>(null);
  const [totalDuration, setTotalDuration] = useState(180);
  const [startSec, setStartSec] = useState(0);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [playerError, setPlayerError] = useState('');
  const [playheadSec, setPlayheadSec] = useState(0);

  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const timelineRef = useRef<HTMLDivElement | null>(null);

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    offsetSec: number;
  }>({ active: false, pointerId: -1, offsetSec: 0 });
  const startSecRef = useRef(startSec);
  startSecRef.current = startSec;
  const clipLengthRef = useRef(CLIP_WINDOW_SECONDS);

  const clipLength = Math.max(1, Math.min(CLIP_WINDOW_SECONDS, Math.floor(totalDuration)));
  clipLengthRef.current = clipLength;
  const maxStart = Math.max(0, Math.floor(totalDuration) - clipLength);
  const clampedStart = Math.max(0, Math.min(maxStart, Math.floor(startSec)));
  const endSec = Math.min(Math.floor(totalDuration), clampedStart + clipLength);

  // Initialize when modal opens
  useEffect(() => {
    if (!isOpen) return;
    preloadYouTubeIframeApi();
    setSearchError('');
    setPlayerError('');
    let cancelled = false;
    fetchYouTubeSearchStatus().then((ok) => {
      if (!cancelled) setSearchConfigured(ok);
    });

    if (initialClip) {
      setSelectedVideo({
        videoId: initialClip.videoId,
        title: initialClip.title,
        channel: initialClip.channelName,
        thumbnail: initialClip.thumbnailUrl,
        durationSec: initialClip.durationSec,
      });
      setTotalDuration(Math.max(1, Math.floor(initialClip.durationSec || 180)));
      setStartSec(Math.max(0, Math.floor(initialClip.startSec || 0)));
      setPlayheadSec(Math.max(0, Math.floor(initialClip.startSec || 0)));
      setStep('editor');
    } else {
      setStep('search');
      setSelectedVideo(null);
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, initialClip]);

  // Destroy YouTube player cleanly when leaving editor or closing modal
  const destroyEditorPlayer = () => {
    if (playerRef.current) {
      try {
        playerRef.current.destroy();
      } catch {
        // ignore
      }
      playerRef.current = null;
    }
    setPlayerReady(false);
    setIsPlayingPreview(false);
  };

  useEffect(() => {
    if (!isOpen || step !== 'editor' || !selectedVideo?.videoId) {
      destroyEditorPlayer();
      return;
    }

    let cancelled = false;
    setPlayerError('');
    setPlayerReady(false);
    setIsPlayingPreview(false);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !playerHostRef.current) return;
        const mountEl = document.createElement('div');
        mountEl.className = 'w-full h-full';
        playerHostRef.current.replaceChildren(mountEl);

        const initStart = startSecRef.current;

        const instance = new YT.Player(mountEl, {
          videoId: selectedVideo.videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            enablejsapi: 1,
            start: initStart,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              applyYouTubeIframePolicyAttrs(playerHostRef.current);
              playerRef.current = e.target;
              setPlayerReady(true);

              const detectedDur = Math.floor(Number(e.target.getDuration?.() || 0));
              if (Number.isFinite(detectedDur) && detectedDur > 0) {
                setTotalDuration(detectedDur);
                const effLen = Math.min(CLIP_WINDOW_SECONDS, detectedDur);
                const boundedStart = Math.max(
                  0,
                  Math.min(Math.max(0, detectedDur - effLen), startSecRef.current)
                );
                setStartSec(boundedStart);
                setPlayheadSec(boundedStart);
                try {
                  e.target.seekTo(boundedStart, true);
                  e.target.playVideo();
                } catch {
                  // ignore
                }
              } else {
                try {
                  e.target.seekTo(initStart, true);
                  e.target.playVideo();
                } catch {
                  // ignore
                }
              }
            },
            onStateChange: (e) => {
              if (cancelled) return;
              const YTState = window.YT?.PlayerState;
              if (!YTState) return;
              if (e.data === YTState.PLAYING) {
                setIsPlayingPreview(true);
                setPlayerError('');
              } else if (e.data === YTState.PAUSED || e.data === YTState.CUED) {
                setIsPlayingPreview(false);
              } else if (e.data === YTState.ENDED) {
                try {
                  e.target.seekTo(startSecRef.current, true);
                  e.target.playVideo();
                } catch {
                  // ignore
                }
              }
            },
            onError: (e) => {
              if (cancelled) return;
              setIsPlayingPreview(false);
              setPlayerError(mapYouTubePlayerError(e.data));
            },
          },
        });

        playerRef.current = instance;
        applyYouTubeIframePolicyAttrs(playerHostRef.current);
      })
      .catch(() => {
        if (!cancelled) {
          setPlayerError('Could not initialize the YouTube preview player.');
        }
      });

    return () => {
      cancelled = true;
      destroyEditorPlayer();
    };
  }, [isOpen, step, selectedVideo?.videoId]);

  // Keep mute state synced to preview player
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerReady) return;
    try {
      if (isMuted) player.mute();
      else player.unMute();
    } catch {
      // ignore
    }
  }, [isMuted, playerReady]);

  // Poll preview playhead and loop smoothly inside [clampedStart, endSec]
  useEffect(() => {
    if (!isOpen || step !== 'editor' || !playerReady || playerError) return;
    const id = window.setInterval(() => {
      const player = playerRef.current;
      const YTState = window.YT?.PlayerState;
      if (!player) return;
      try {
        const dur = Math.floor(Number(player.getDuration?.() || 0));
        if (dur > 0 && Math.abs(dur - totalDuration) >= 2) {
          setTotalDuration(dur);
        }
        const cur = Number(player.getCurrentTime?.() || 0);
        if (Number.isFinite(cur)) {
          setPlayheadSec(cur);
          const winStart = startSecRef.current;
          const winEnd = winStart + clipLengthRef.current;
          if (
            YTState &&
            player.getPlayerState?.() === YTState.PLAYING &&
            !dragStateRef.current.active &&
            (cur >= winEnd - 0.15 || cur < winStart - 0.6)
          ) {
            player.seekTo(winStart, true);
            setPlayheadSec(winStart);
          }
        }
      } catch {
        // ignore transient player read errors
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [isOpen, step, playerReady, playerError, totalDuration]);

  if (!isOpen) return null;

  const runSearch = async (
    targetQuery: string,
    opts?: { pageToken?: string; nextPageNumber?: number; overrideMusicOnly?: boolean }
  ) => {
    const clean = targetQuery.trim();
    if (!clean) return;
    const useMusicOnly = opts?.overrideMusicOnly ?? musicOnly;

    // Support pasting a YouTube URL or 11-char ID directly into the search bar
    const pastedId = extractYouTubeVideoId(clean);
    if (pastedId) {
      setLoading(true);
      setSearchError('');
      setNextPageToken(undefined);
      setPrevPageToken(undefined);
      setPageNumber(1);
      try {
        const track = await lookupYouTubeTrackById(pastedId);
        if (track) {
          if (track.embeddable === false) {
            setSearchError('This video has embedding disabled by its uploader. Try another song.');
            setResults([]);
          } else {
            setResults([track]);
          }
        } else {
          setSearchError('Could not load details for that YouTube link.');
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    setSearchError('');
    setActiveQuery(clean);
    try {
      const res = await searchYouTubeTracks(clean, {
        pageToken: opts?.pageToken,
        musicOnly: useMusicOnly,
      });
      setSearchConfigured(res.configured);
      setResults(res.items);
      setNextPageToken(res.nextPageToken);
      setPrevPageToken(res.prevPageToken);
      setPageNumber(opts?.nextPageNumber ?? 1);
      if (res.error) {
        setSearchError(res.error);
      } else if (!res.configured) {
        setSearchError(
          'YouTube search API key is not configured yet. You can still paste any YouTube video URL above.'
        );
      } else if (res.items.length === 0) {
        setSearchError(
          useMusicOnly
            ? 'No embeddable music videos matched. Try another query or switch to All Videos.'
            : 'No embeddable YouTube videos found for that search.'
        );
      }
    } catch {
      setSearchError('Could not reach YouTube right now. Try again or paste a YouTube link.');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenVideoEditor = async (item: YouTubeLookupResult) => {
    setSelectingVideoId(item.videoId);
    try {
      let hydrated = item;
      if (!hydrated.durationSec) {
        const lookup = await lookupYouTubeTrackById(item.videoId);
        if (lookup) {
          hydrated = { ...item, ...lookup };
        }
      }
      if (hydrated.embeddable === false) {
        setSearchError('This video cannot be embedded (disabled by the uploader). Please pick another.');
        return;
      }
      const dur = Math.max(1, Math.floor(hydrated.durationSec || 180));
      const initialStart = dur > 60 ? Math.min(dur - Math.min(30, dur), 15) : 0;
      setSelectedVideo(hydrated);
      setTotalDuration(dur);
      setStartSec(initialStart);
      setPlayheadSec(initialStart);
      setPlayerError('');
      setStep('editor');
    } finally {
      setSelectingVideoId(null);
    }
  };

  const commitStartSelection = (nextStart: number, seekNow: boolean) => {
    const clamped = Math.max(0, Math.min(maxStart, Math.round(nextStart)));
    setStartSec(clamped);
    setPlayheadSec(clamped);
    if (seekNow && playerRef.current && playerReady && !playerError) {
      try {
        playerRef.current.seekTo(clamped, true);
        if (!isPlayingPreview) {
          playerRef.current.playVideo();
        }
      } catch {
        // ignore
      }
    }
  };

  const clientXToSeconds = (clientX: number): number => {
    const el = timelineRef.current;
    if (!el || totalDuration <= 0) return 0;
    const rect = el.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    return frac * totalDuration;
  };

  const handleTimelinePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (totalDuration <= clipLength) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pointerSec = clientXToSeconds(e.clientX);
    const insideWindow = pointerSec >= clampedStart && pointerSec <= endSec;
    const offsetSec = insideWindow ? pointerSec - clampedStart : clipLength / 2;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      offsetSec,
    };
    commitStartSelection(pointerSec - offsetSec, false);
  };

  const handleTimelinePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const pointerSec = clientXToSeconds(e.clientX);
    commitStartSelection(pointerSec - drag.offsetSec, false);
  };

  const handleTimelinePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    drag.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const pointerSec = clientXToSeconds(e.clientX);
    commitStartSelection(pointerSec - drag.offsetSec, true);
  };

  const handleTogglePreviewPlayback = () => {
    const player = playerRef.current;
    if (!player || !playerReady || playerError) return;
    try {
      if (isPlayingPreview) {
        player.pauseVideo();
      } else {
        const cur = Number(player.getCurrentTime?.() || 0);
        if (cur < clampedStart || cur >= endSec - 0.3) {
          player.seekTo(clampedStart, true);
        }
        if (isMuted) {
          player.unMute();
          setIsMuted(false);
        }
        player.playVideo();
      }
    } catch {
      // ignore
    }
  };

  const handleConfirmClip = () => {
    if (!selectedVideo || playerError) return;
    onConfirm({
      videoId: selectedVideo.videoId,
      title: selectedVideo.title,
      thumbnailUrl: selectedVideo.thumbnail,
      channelName: selectedVideo.channel,
      durationSec: Math.max(1, Math.floor(totalDuration)),
      startSec: clampedStart,
      endSec,
      x: initialClip?.x ?? 50,
      y: initialClip?.y ?? 46,
      widthPct: initialClip?.widthPct ?? 82,
    });
    onClose();
  };

  const windowLeftPct = totalDuration > 0 ? (clampedStart / totalDuration) * 100 : 0;
  const windowWidthPct =
    totalDuration > 0 ? Math.min(100 - windowLeftPct, (clipLength / totalDuration) * 100) : 100;
  const playheadWithinWindowPct =
    clipLength > 0
      ? Math.max(0, Math.min(100, ((playheadSec - clampedStart) / clipLength) * 100))
      : 0;

  const listToRender = results.length > 0 ? results : !activeQuery ? STARTER_JAM_TRACKS : [];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[80] bg-black/85 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[92dvh] flex flex-col shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1 shrink-0" />

        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {step === 'editor' && (
              <button
                type="button"
                onClick={() => setStep('search')}
                aria-label="Back to search"
                className="min-w-[36px] min-h-[36px] rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-rose-500 to-fuchsia-600 flex items-center justify-center shrink-0 shadow-md shadow-rose-600/20">
              <Youtube className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-white truncate">
                {step === 'search' ? 'YouTube Video Songs' : 'Select 30-Second Clip'}
              </h3>
              <p className="text-[11px] text-zinc-400 truncate">
                {step === 'search'
                  ? 'Pick a music video to clip for your Blink'
                  : 'Drag the 30s window to choose your favorite part'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close YouTube song picker"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* STEP 1: SEARCH */}
        {step === 'search' && (
          <div className="flex-1 min-h-0 flex flex-col gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(query, { nextPageNumber: 1 });
              }}
              className="flex items-center gap-2 shrink-0"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search song, artist, or paste YouTube URL..."
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
              </div>
              <button
                type="submit"
                disabled={loading || !query.trim()}
                className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-extrabold shrink-0 flex items-center gap-1.5"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>Search</span>
              </button>
            </form>

            {/* Filter & quick search row */}
            <div className="flex items-center justify-between gap-2 shrink-0 flex-wrap">
              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0c0e14] border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    if (musicOnly) return;
                    setMusicOnly(true);
                    if (activeQuery) {
                      void runSearch(activeQuery, { nextPageNumber: 1, overrideMusicOnly: true });
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    musicOnly ? 'bg-fuchsia-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  Music Videos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!musicOnly) return;
                    setMusicOnly(false);
                    if (activeQuery) {
                      void runSearch(activeQuery, { nextPageNumber: 1, overrideMusicOnly: false });
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    !musicOnly ? 'bg-fuchsia-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  All Videos
                </button>
              </div>

              {searchConfigured === false && (
                <span className="text-[10px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2 py-1 rounded-lg">
                  Paste any YouTube URL above
                </span>
              )}
            </div>

            {!activeQuery && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
                {QUICK_SEARCH_IDEAS.map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() => {
                      setQuery(idea);
                      void runSearch(idea, { nextPageNumber: 1 });
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-fuchsia-500/15 border border-white/10 text-[11px] font-semibold text-zinc-300 hover:text-white whitespace-nowrap shrink-0 transition-colors"
                  >
                    {idea}
                  </button>
                ))}
              </div>
            )}

            {searchError && (
              <div className="rounded-2xl bg-rose-500/10 border border-rose-500/25 px-3 py-2.5 text-xs text-rose-200 flex items-start gap-2 shrink-0">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{searchError}</span>
              </div>
            )}

            {/* Video Results List */}
            <div className="flex-1 min-h-[220px] overflow-y-auto space-y-2 pr-0.5">
              {loading ? (
                <div className="space-y-2">
                  {[0, 1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 animate-pulse"
                    >
                      <div className="w-24 h-14 rounded-xl bg-white/10 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 bg-white/10 rounded w-3/4" />
                        <div className="h-2.5 bg-white/5 rounded w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {!activeQuery && (
                    <div className="text-[11px] font-bold text-zinc-400 px-1 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
                      <span>Featured Vibes (or search above)</span>
                    </div>
                  )}
                  {listToRender.map((item) => {
                    const isBusy = selectingVideoId === item.videoId;
                    return (
                      <button
                        key={item.videoId}
                        type="button"
                        disabled={Boolean(selectingVideoId)}
                        onClick={() => void handleOpenVideoEditor(item)}
                        className="w-full p-2.5 rounded-2xl bg-[#0c0e14] hover:bg-white/[0.06] border border-white/10 hover:border-fuchsia-500/35 flex items-center gap-3 text-left transition-all active:scale-[0.99]"
                      >
                        <div className="relative w-24 h-14 rounded-xl overflow-hidden bg-black shrink-0 border border-white/10">
                          <img
                            src={item.thumbnail}
                            alt={item.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                          {typeof item.durationSec === 'number' && item.durationSec > 0 && (
                            <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-mono-num font-bold text-white">
                              {formatMediaTimestamp(item.durationSec, false)}
                            </span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-bold text-white line-clamp-2 leading-snug">
                            {item.title}
                          </p>
                          <div className="flex items-center gap-2 mt-1 text-[11px] text-zinc-400">
                            <span className="truncate">{item.channel}</span>
                            {typeof item.durationSec === 'number' && item.durationSec > 0 && (
                              <span className="inline-flex items-center gap-1 text-[10px] text-zinc-300 shrink-0">
                                <Clock className="w-3 h-3 text-fuchsia-400" />
                                {formatMediaTimestamp(item.durationSec)}
                              </span>
                            )}
                          </div>
                        </div>

                        <span className="min-w-[36px] min-h-[36px] rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/30 text-fuchsia-300 flex items-center justify-center shrink-0">
                          {isBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Play className="w-4 h-4 fill-current" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>

            {/* Pagination Footer */}
            {(prevPageToken || nextPageToken) && (
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10 shrink-0">
                <button
                  type="button"
                  disabled={loading || !prevPageToken}
                  onClick={() =>
                    prevPageToken &&
                    void runSearch(activeQuery, {
                      pageToken: prevPageToken,
                      nextPageNumber: Math.max(1, pageNumber - 1),
                    })
                  }
                  className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 text-xs font-bold text-zinc-200 inline-flex items-center gap-1"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Prev</span>
                </button>
                <span className="text-[11px] font-semibold text-zinc-400">
                  Page {pageNumber}
                </span>
                <button
                  type="button"
                  disabled={loading || !nextPageToken}
                  onClick={() =>
                    nextPageToken &&
                    void runSearch(activeQuery, {
                      pageToken: nextPageToken,
                      nextPageNumber: pageNumber + 1,
                    })
                  }
                  className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-35 text-xs font-bold text-zinc-200 inline-flex items-center gap-1"
                >
                  <span>Next</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: 30-SECOND CLIP SELECTION EDITOR */}
        {step === 'editor' && selectedVideo && (
          <div className="flex-1 min-h-0 overflow-y-auto space-y-4 pr-0.5">
            {/* Selected Video Summary */}
            <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#0c0e14] border border-white/10">
              <img
                src={selectedVideo.thumbnail}
                alt={selectedVideo.title}
                referrerPolicy="no-referrer"
                className="w-16 h-11 rounded-xl object-cover shrink-0 border border-white/10"
              />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-bold text-white truncate">{selectedVideo.title}</p>
                <div className="flex items-center gap-2 text-[11px] text-zinc-400 mt-0.5">
                  <span className="truncate">{selectedVideo.channel}</span>
                  <span className="shrink-0 font-mono-num text-zinc-300">
                    · Full {formatMediaTimestamp(totalDuration)}
                  </span>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-fuchsia-500/20 border border-fuchsia-500/35 text-[11px] font-extrabold text-fuchsia-200 shrink-0 font-mono-num">
                {clipLength}s
              </span>
            </div>

            {/* Authorized Embedded Preview Player */}
            <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black border border-white/15 shadow-xl">
              <div
                ref={playerHostRef}
                className="w-full h-full [&_iframe]:w-full [&_iframe]:h-full pointer-events-none"
              />

              {!playerReady && !playerError && (
                <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-2 text-xs text-zinc-300">
                  <Loader2 className="w-6 h-6 animate-spin text-fuchsia-400" />
                  <span>Loading YouTube player...</span>
                </div>
              )}

              {playerError && (
                <div className="absolute inset-0 bg-[#12131d]/95 p-4 flex flex-col items-center justify-center text-center gap-2">
                  <AlertCircle className="w-7 h-7 text-rose-400" />
                  <p className="text-xs font-semibold text-rose-200 max-w-xs">{playerError}</p>
                  <button
                    type="button"
                    onClick={() => setStep('search')}
                    className="mt-1 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
                  >
                    Choose Another Video
                  </button>
                </div>
              )}

              {/* Quick Mute & Playhead indicator */}
              {playerReady && !playerError && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsMuted((m) => !m)}
                    aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
                    className="absolute top-2.5 right-2.5 min-w-[36px] min-h-[36px] rounded-full bg-black/70 hover:bg-black/85 border border-white/15 text-white flex items-center justify-center"
                  >
                    {isMuted ? (
                      <VolumeX className="w-4 h-4 text-rose-300" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-fuchsia-300" />
                    )}
                  </button>

                  <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md border border-white/15 text-[11px] font-mono-num font-bold text-white inline-flex items-center gap-1.5">
                    <Disc3
                      className={`w-3.5 h-3.5 text-fuchsia-400 ${
                        isPlayingPreview ? 'animate-spin' : ''
                      }`}
                    />
                    <span>
                      {formatMediaTimestamp(Math.max(clampedStart, Math.min(endSec, playheadSec)))}{' '}
                      / {formatMediaTimestamp(endSec)}
                    </span>
                  </div>
                </>
              )}
            </div>

            {/* Selection Timestamps & 30s Badge */}
            <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                    Start
                  </span>
                  <span className="text-base font-mono-num font-extrabold text-white">
                    {formatMediaTimestamp(clampedStart)}
                  </span>
                </div>

                <div className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600/25 to-fuchsia-600/25 border border-fuchsia-400/35 text-xs font-extrabold text-fuchsia-200 inline-flex items-center gap-1.5">
                  <Music2 className="w-3.5 h-3.5 text-fuchsia-300" />
                  <span>{clipLength}-second Blink clip</span>
                </div>

                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                    End
                  </span>
                  <span className="text-base font-mono-num font-extrabold text-white">
                    {formatMediaTimestamp(endSec)}
                  </span>
                </div>
              </div>

              {/* Smooth Draggable Interactive Timeline */}
              <div className="space-y-1.5">
                <div
                  ref={timelineRef}
                  role="slider"
                  aria-label="30-second clip window timeline"
                  aria-valuemin={0}
                  aria-valuemax={maxStart}
                  aria-valuenow={clampedStart}
                  onPointerDown={handleTimelinePointerDown}
                  onPointerMove={handleTimelinePointerMove}
                  onPointerUp={handleTimelinePointerUp}
                  onPointerCancel={handleTimelinePointerUp}
                  className="relative h-14 w-full rounded-2xl bg-[#161824] border border-white/10 overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing px-1 flex items-center"
                >
                  {/* Waveform Backdrop */}
                  <div className="w-full h-9 flex items-center justify-between gap-[2px] pointer-events-none px-1">
                    {WAVEFORM_BARS.map((heightRatio, idx) => {
                      const barPct = ((idx + 0.5) / WAVEFORM_BARS.length) * 100;
                      const insideWindow =
                        barPct >= windowLeftPct && barPct <= windowLeftPct + windowWidthPct;
                      return (
                        <span
                          key={idx}
                          style={{ height: `${Math.round(heightRatio * 100)}%` }}
                          className={`flex-1 rounded-full transition-colors ${
                            insideWindow ? 'bg-fuchsia-400/80' : 'bg-white/15'
                          }`}
                        />
                      );
                    })}
                  </div>

                  {/* Movable 30s Selection Window */}
                  <div
                    style={{
                      left: `${windowLeftPct}%`,
                      width: `${Math.max(4, windowWidthPct)}%`,
                    }}
                    className="absolute inset-y-0 rounded-2xl border-2 border-fuchsia-400 bg-fuchsia-500/15 shadow-[0_0_20px_rgba(217,70,239,0.35)] pointer-events-none flex items-center justify-between"
                  >
                    <span className="w-2.5 h-7 -ml-1 rounded-full bg-white shadow" />
                    <span className="px-1.5 py-0.5 rounded-md bg-fuchsia-600/90 text-[9px] font-extrabold text-white inline-flex items-center gap-0.5 shadow">
                      <GripHorizontal className="w-2.5 h-2.5" />
                      <span>{clipLength}s</span>
                    </span>
                    <span className="w-2.5 h-7 -mr-1 rounded-full bg-white shadow" />

                    {/* Live playhead line inside active clip window */}
                    <span
                      style={{ left: `${playheadWithinWindowPct}%` }}
                      className="absolute inset-y-1 w-0.5 bg-white shadow-[0_0_8px_#fff]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10px] font-mono-num text-zinc-500 px-0.5">
                  <span>00:00</span>
                  <span>Drag window or tap timeline</span>
                  <span>{formatMediaTimestamp(totalDuration)}</span>
                </div>
              </div>

              {/* Fine Start Adjustments + Preview Controls */}
              <div className="flex items-center justify-between gap-1.5 flex-wrap pt-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={clampedStart <= 0}
                    onClick={() => commitStartSelection(clampedStart - 5, true)}
                    className="min-h-[36px] px-2.5 rounded-xl bg-white/5 hover:bg-white/15 disabled:opacity-35 text-[11px] font-bold text-zinc-200"
                  >
                    -5s
                  </button>
                  <button
                    type="button"
                    disabled={clampedStart <= 0}
                    onClick={() => commitStartSelection(clampedStart - 1, true)}
                    className="min-h-[36px] px-2.5 rounded-xl bg-white/5 hover:bg-white/15 disabled:opacity-35 text-[11px] font-bold text-zinc-200"
                  >
                    -1s
                  </button>
                  <button
                    type="button"
                    disabled={clampedStart >= maxStart}
                    onClick={() => commitStartSelection(clampedStart + 1, true)}
                    className="min-h-[36px] px-2.5 rounded-xl bg-white/5 hover:bg-white/15 disabled:opacity-35 text-[11px] font-bold text-zinc-200"
                  >
                    +1s
                  </button>
                  <button
                    type="button"
                    disabled={clampedStart >= maxStart}
                    onClick={() => commitStartSelection(clampedStart + 5, true)}
                    className="min-h-[36px] px-2.5 rounded-xl bg-white/5 hover:bg-white/15 disabled:opacity-35 text-[11px] font-bold text-zinc-200"
                  >
                    +5s
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!playerReady || Boolean(playerError)}
                    onClick={() => commitStartSelection(clampedStart, true)}
                    title="Restart 30s preview"
                    className="min-h-[36px] px-2.5 rounded-xl bg-white/5 hover:bg-white/15 disabled:opacity-35 text-[11px] font-bold text-zinc-200 inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Replay</span>
                  </button>
                  <button
                    type="button"
                    disabled={!playerReady || Boolean(playerError)}
                    onClick={handleTogglePreviewPlayback}
                    className="min-h-[36px] px-3.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-40 text-xs font-extrabold text-white inline-flex items-center gap-1.5"
                  >
                    {isPlayingPreview ? (
                      <>
                        <Pause className="w-3.5 h-3.5 fill-current" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Preview</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Confirm / Change Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep('search')}
                className="min-h-[46px] py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-zinc-200"
              >
                Change Song
              </button>
              <button
                type="button"
                disabled={Boolean(playerError)}
                onClick={handleConfirmClip}
                className="min-h-[46px] py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-40 text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 shadow-lg shadow-fuchsia-600/20"
              >
                <Check className="w-4 h-4" />
                <span>Use 30s Clip</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
