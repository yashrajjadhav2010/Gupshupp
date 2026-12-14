import React, { useEffect, useRef, useState } from 'react';
import {
  CircleDot,
  Headphones,
  ListMusic,
  LogOut,
  Minimize2,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  RotateCw,
  Share2,
  SkipForward,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { ChatMusicJamController, JAM_REACTION_EMOJIS } from '../../hooks/useChatMusicJam';
import { computeSyncedJamPosition, YOUTUBE_VIDEO_ID_REGEX } from '../../lib/musicJam';
import { getUserAvatarFallback } from '../../services/avatarService';
import { MusicJamTrack, UserProfile } from '../../types';

export type JamDisplayMode = 'bar' | 'video' | 'orb';

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  loadVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  cueVideoById: (options: { videoId: string; startSeconds?: number }) => void;
  mute: () => void;
  unMute: () => void;
  isMuted: () => boolean;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

interface YTGlobal {
  Player: new (
    element: HTMLElement,
    options: {
      videoId: string;
      width?: string | number;
      height?: string | number;
      playerVars?: Record<string, string | number>;
      events?: {
        onReady?: (event: { target: YTPlayerInstance }) => void;
        onStateChange?: (event: { data: number; target: YTPlayerInstance }) => void;
        onError?: (event: { data: number }) => void;
      };
    }
  ) => YTPlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YTGlobal;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<YTGlobal> | null = null;

function loadYouTubeIframeApi(): Promise<YTGlobal> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('No window'));
  }
  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<YTGlobal>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') prevReady();
      if (window.YT && typeof window.YT.Player === 'function') {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error('YouTube IFrame API failed to initialize'));
      }
    };

    if (!existing) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error('Could not load YouTube IFrame API'));
      };
      document.head.appendChild(script);
    }
  });

  return ytApiPromise;
}

export function preloadYouTubeIframeApi(): void {
  void loadYouTubeIframeApi().catch(() => {});
}

function formatSec(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '0:00';
  const total = Math.floor(sec);
  const mins = Math.floor(total / 60);
  const rem = total % 60;
  return `${mins}:${rem.toString().padStart(2, '0')}`;
}

interface MusicJamBarProps {
  jam: ChatMusicJamController;
  usersById: Record<string, UserProfile>;
  onOpenPicker: (tab: 'add' | 'queue') => void;
  onShareToChat?: (track: MusicJamTrack) => Promise<void> | void;
}

export function MusicJamBar({ jam, usersById, onOpenPicker, onShareToChat }: MusicJamBarProps) {
  const { pauseTrack } = useMusicPlayer();
  const { jamSession, hasActiveJam, isListening, clockOffsetMs, recentReactions, sendJamReaction } =
    jam;

  const [displayMode, setDisplayMode] = useState<JamDisplayMode>('video');
  const [sharedJustNow, setSharedJustNow] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);
  const [dragSec, setDragSec] = useState<number | null>(null);
  const [playerReady, setPlayerReady] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [embedError, setEmbedError] = useState('');
  const [actionNotice, setActionNotice] = useState('');
  const [orbPos, setOrbPos] = useState<{ x: number; y: number } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem('gupshup_jam_orb_pos_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { x?: unknown; y?: unknown };
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return {
            x: Math.max(20, Math.min(window.innerWidth - 76, parsed.x)),
            y: Math.max(64, Math.min(window.innerHeight - 92, parsed.y)),
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return {
      x: Math.max(20, window.innerWidth - 84),
      y: Math.max(64, window.innerHeight - 168),
    };
  });
  const [isOrbDragging, setIsOrbDragging] = useState(false);

  const playerHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const scrubberRef = useRef<HTMLDivElement | null>(null);
  const loadedVideoIdRef = useRef<string | null>(null);
  const lastEndedTrackIdRef = useRef<string | null>(null);
  const orbDragRef = useRef<{
    active: boolean;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startClientX: 0,
    startClientY: 0,
    startX: 0,
    startY: 0,
    moved: false,
  });

  // Sync-loop guards & native YouTube seek/play-pause detection refs
  const suppressLocalSyncUntilRef = useRef<number>(0);
  const isDraggingRef = useRef<boolean>(false);
  const dragSecRef = useRef<number | null>(null);
  const lastObservedTimeRef = useRef<number>(0);
  const lastObservedAtRef = useRef<number>(0);
  const lastObservedPlayingRef = useRef<boolean>(false);
  const lastDriftCheckRef = useRef<number>(0);

  const jamRef = useRef(jam);
  jamRef.current = jam;
  const clockOffsetRef = useRef(clockOffsetMs);
  clockOffsetRef.current = clockOffsetMs;

  const currentTrack = jamSession?.currentTrack || null;
  const activeVideoId =
    isListening && currentTrack && YOUTUBE_VIDEO_ID_REGEX.test(currentTrack.videoId)
      ? currentTrack.videoId
      : null;

  const suppressLocalSync = (ms = 1400) => {
    suppressLocalSyncUntilRef.current = Math.max(
      suppressLocalSyncUntilRef.current,
      Date.now() + ms
    );
  };

  // Keep draggable orb clamped inside viewport on resize / rotation
  useEffect(() => {
    const handleResize = () => {
      setOrbPos((prev) => {
        if (!prev) {
          return {
            x: Math.max(20, window.innerWidth - 84),
            y: Math.max(64, window.innerHeight - 168),
          };
        }
        return {
          x: Math.max(20, Math.min(window.innerWidth - 76, prev.x)),
          y: Math.max(64, Math.min(window.innerHeight - 92, prev.y)),
        };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Reset invite dismissal whenever a brand-new track starts
  useEffect(() => {
    setBannerDismissed(false);
    setEmbedError('');
  }, [currentTrack?.id]);

  // Show subtle live activity notice whenever either user changes track, pauses, or seeks
  useEffect(() => {
    if (!jamSession?.lastActionText) return;
    const actorName = jamSession.lastActionBy
      ? usersById[jamSession.lastActionBy]?.display_name || 'Friend'
      : '';
    const msg = actorName ? `${actorName} ${jamSession.lastActionText}` : jamSession.lastActionText;
    setActionNotice(msg);
    const timer = window.setTimeout(() => {
      setActionNotice('');
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [jamSession?.rev, jamSession?.updatedAt, jamSession?.lastActionText, jamSession?.lastActionBy, usersById]);

  // Pause 30s music preview player when Jam is actively playing
  useEffect(() => {
    if (isListening && jamSession?.isPlaying) {
      pauseTrack();
    }
  }, [isListening, jamSession?.isPlaying, pauseTrack]);

  // Initialize ONE persistent YouTube player while listening.
  // Switching between 'bar', 'video', and 'orb' only changes CSS classes — NEVER unmounts the iframe!
  useEffect(() => {
    if (!activeVideoId) {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
      loadedVideoIdRef.current = null;
      setPlayerReady(false);
      setAutoplayBlocked(false);
      setCurrentTimeSec(0);
      setDurationSec(0);
      return;
    }

    if (playerRef.current) return;

    let cancelled = false;

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !playerHostRef.current || playerRef.current) return;

        const mountEl = document.createElement('div');
        mountEl.className = 'w-full h-full';
        playerHostRef.current.replaceChildren(mountEl);

        const initialSession = jamRef.current.jamSession;
        const startSeconds = initialSession
          ? Math.floor(
              computeSyncedJamPosition(initialSession, Date.now() + clockOffsetRef.current)
            )
          : 0;

        loadedVideoIdRef.current = activeVideoId;
        suppressLocalSync(2200);

        const applyIframePolicyAttrs = () => {
          const iframe = playerHostRef.current?.querySelector('iframe');
          if (iframe) {
            iframe.setAttribute(
              'allow',
              'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
            );
            iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
            iframe.setAttribute('allowfullscreen', 'true');
          }
        };

        const instance = new YT.Player(mountEl, {
          videoId: activeVideoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: initialSession?.isPlaying ? 1 : 0,
            controls: 1,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            enablejsapi: 1,
            start: startSeconds,
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              applyIframePolicyAttrs();
              playerRef.current = e.target;
              setPlayerReady(true);
              setEmbedError('');

              const latest = jamRef.current.jamSession;
              if (!latest) return;
              const syncedSec = computeSyncedJamPosition(
                latest,
                Date.now() + clockOffsetRef.current
              );
              suppressLocalSync(1800);
              lastObservedTimeRef.current = syncedSec;
              lastObservedAtRef.current = Date.now();
              lastObservedPlayingRef.current = latest.isPlaying;

              if (syncedSec > 1.5) {
                try {
                  e.target.seekTo(syncedSec, true);
                } catch {
                  // ignore
                }
              }
              if (latest.isPlaying) {
                try {
                  e.target.playVideo();
                  window.setTimeout(() => {
                    if (!playerRef.current) return;
                    const st = playerRef.current.getPlayerState?.();
                    if (st !== YT.PlayerState.PLAYING && st !== YT.PlayerState.BUFFERING) {
                      setAutoplayBlocked(true);
                    }
                  }, 1300);
                } catch {
                  setAutoplayBlocked(true);
                }
              } else {
                try {
                  e.target.pauseVideo();
                } catch {
                  // ignore
                }
              }
            },
            onStateChange: (e) => {
              if (cancelled) return;
              const latest = jamRef.current.jamSession;

              if (e.data === YT.PlayerState.PLAYING) {
                setAutoplayBlocked(false);
                setEmbedError('');
                // If the user clicked Play directly inside the YouTube video while Jam was paused -> sync to BOTH users!
                if (
                  latest &&
                  !latest.isPlaying &&
                  Date.now() > suppressLocalSyncUntilRef.current
                ) {
                  const cur = Number(e.target.getCurrentTime?.() || 0);
                  suppressLocalSync(1000);
                  lastObservedTimeRef.current = cur;
                  lastObservedAtRef.current = Date.now();
                  lastObservedPlayingRef.current = true;
                  void jamRef.current.setPlaybackState(true, cur, 'resumed playback');
                }
              } else if (e.data === YT.PlayerState.PAUSED) {
                // If the user clicked Pause directly inside the YouTube video while Jam was playing -> sync to BOTH users!
                if (
                  latest &&
                  latest.isPlaying &&
                  Date.now() > suppressLocalSyncUntilRef.current
                ) {
                  const cur = Number(e.target.getCurrentTime?.() || 0);
                  suppressLocalSync(1000);
                  lastObservedTimeRef.current = cur;
                  lastObservedAtRef.current = Date.now();
                  lastObservedPlayingRef.current = false;
                  void jamRef.current.setPlaybackState(false, cur, 'paused playback');
                }
              } else if (e.data === YT.PlayerState.ENDED) {
                const trackId = latest?.currentTrack?.id || null;
                if (trackId && lastEndedTrackIdRef.current !== trackId) {
                  lastEndedTrackIdRef.current = trackId;
                  void jamRef.current.skipNext();
                }
              }
            },
            onError: (e) => {
              if (cancelled) return;
              if (e.data === 101 || e.data === 150) {
                setEmbedError('Owner disabled embed for this video — try another link or skip.');
              } else {
                setEmbedError('Could not play this video — try skipping or pasting another link.');
              }
            },
          },
        });

        playerRef.current = instance;
        applyIframePolicyAttrs();
      })
      .catch(() => {
        if (!cancelled) {
          setEmbedError('Could not connect to YouTube player.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [Boolean(activeVideoId)]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
  }, []);

  // Apply incoming remote/local session updates tightly to the YouTube player
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerReady || !jamSession || !activeVideoId) return;

    const targetSec = computeSyncedJamPosition(
      jamSession,
      Date.now() + clockOffsetRef.current
    );

    if (loadedVideoIdRef.current !== activeVideoId) {
      loadedVideoIdRef.current = activeVideoId;
      setEmbedError('');
      suppressLocalSync(2000);
      lastObservedTimeRef.current = targetSec;
      lastObservedAtRef.current = Date.now();
      lastObservedPlayingRef.current = jamSession.isPlaying;
      setCurrentTimeSec(targetSec);
      try {
        if (jamSession.isPlaying) {
          player.loadVideoById({ videoId: activeVideoId, startSeconds: targetSec });
        } else {
          player.cueVideoById({ videoId: activeVideoId, startSeconds: targetSec });
        }
      } catch {
        // ignore
      }
      return;
    }

    try {
      const current = Number(player.getCurrentTime?.() || 0);
      const state = player.getPlayerState?.();
      const YTState = window.YT?.PlayerState;
      const needsSeek = Number.isFinite(current) && Math.abs(targetSec - current) > 1.35;
      const needsPlay =
        jamSession.isPlaying &&
        YTState &&
        state !== YTState.PLAYING &&
        state !== YTState.BUFFERING;
      const needsPause = !jamSession.isPlaying && YTState && state === YTState.PLAYING;

      if (needsSeek || needsPlay || needsPause) {
        suppressLocalSync(1500);
      }
      if (needsSeek) {
        player.seekTo(targetSec, true);
        setCurrentTimeSec(targetSec);
        lastObservedTimeRef.current = targetSec;
        lastObservedAtRef.current = Date.now();
      }
      if (needsPlay) {
        player.playVideo();
        lastObservedPlayingRef.current = true;
      } else if (needsPause) {
        player.pauseVideo();
        lastObservedPlayingRef.current = false;
      }
    } catch {
      // ignore transient YT player readiness errors
    }
  }, [
    activeVideoId,
    jamSession?.isPlaying,
    jamSession?.positionSec,
    jamSession?.updatedAt,
    jamSession?.rev,
    playerReady,
  ]);

  // Keep mute state synced to YT player
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerReady) return;
    try {
      if (isMuted) {
        player.mute();
      } else {
        player.unMute();
      }
    } catch {
      // ignore
    }
  }, [isMuted, playerReady]);

  // Poll progress every 350ms:
  // 1) Keeps timeline scrubber smooth
  // 2) Detects direct scrubbing inside YouTube's built-in Video timeline bar -> syncs to BOTH users!
  // 3) Gently re-aligns drift > 2.2s every 4.5s (e.g. after mobile buffering)
  useEffect(() => {
    if (!playerReady || !activeVideoId) return;
    lastObservedAtRef.current = Date.now();

    const id = window.setInterval(() => {
      const player = playerRef.current;
      const latest = jamRef.current.jamSession;
      if (!player || !latest) return;

      try {
        const cur = Number(player.getCurrentTime?.() || 0);
        const dur = Number(player.getDuration?.() || 0);
        const state = player.getPlayerState?.();
        const YTState = window.YT?.PlayerState;
        const isActuallyPlaying = Boolean(YTState && state === YTState.PLAYING);
        const now = Date.now();

        if (Number.isFinite(dur) && dur > 0) setDurationSec(dur);
        if (Number.isFinite(cur) && !isDraggingRef.current) {
          setCurrentTimeSec(cur);
        }

        // Detect manual seek directly inside YouTube's built-in video scrubber
        if (
          dur > 0 &&
          Number.isFinite(cur) &&
          !isDraggingRef.current &&
          lastObservedAtRef.current > 0 &&
          now > suppressLocalSyncUntilRef.current &&
          state !== YTState?.UNSTARTED &&
          state !== YTState?.BUFFERING
        ) {
          const dtSec = Math.max(0, (now - lastObservedAtRef.current) / 1000);
          const expected = lastObservedPlayingRef.current
            ? lastObservedTimeRef.current + dtSec
            : lastObservedTimeRef.current;

          if (Math.abs(cur - expected) > 1.85) {
            suppressLocalSync(1100);
            lastObservedTimeRef.current = cur;
            lastObservedAtRef.current = now;
            lastObservedPlayingRef.current = isActuallyPlaying;
            void jamRef.current.seekTo(cur);
            return;
          }
        }

        lastObservedTimeRef.current = cur;
        lastObservedAtRef.current = now;
        lastObservedPlayingRef.current = isActuallyPlaying;

        // Periodic gentle drift auto-correction while playing
        if (
          dur > 0 &&
          latest.isPlaying &&
          isActuallyPlaying &&
          !isDraggingRef.current &&
          now > suppressLocalSyncUntilRef.current &&
          now - lastDriftCheckRef.current > 4500
        ) {
          lastDriftCheckRef.current = now;
          const syncedTarget = computeSyncedJamPosition(
            latest,
            now + clockOffsetRef.current
          );
          if (syncedTarget < dur - 1 && Math.abs(cur - syncedTarget) > 2.2) {
            suppressLocalSync(1400);
            player.seekTo(syncedTarget, true);
            lastObservedTimeRef.current = syncedTarget;
          }
        }
      } catch {
        // ignore
      }
    }, 350);

    return () => window.clearInterval(id);
  }, [playerReady, activeVideoId]);

  if (!hasActiveJam || !jamSession || !currentTrack) return null;

  const listenerProfiles = jamSession.listeners
    .map((id) => usersById[id])
    .filter(Boolean);

  // If user explicitly left the Jam -> show non-intrusive opt-in banner so they can rejoin anytime
  if (!isListening) {
    if (bannerDismissed) return null;
    return (
      <div className="relative z-10 px-3 sm:px-4 py-2 bg-gradient-to-r from-violet-950/90 via-[#150e24]/95 to-fuchsia-950/85 backdrop-blur-md border-b border-fuchsia-500/20 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="relative w-9 h-9 rounded-xl overflow-hidden bg-black shrink-0 border border-fuchsia-500/30">
            <img
              src={currentTrack.thumbnail}
              alt={currentTrack.title}
              className="w-full h-full object-cover"
            />
            <span className="absolute bottom-0.5 right-0.5 flex items-end gap-[1.5px] bg-black/70 px-1 py-0.5 rounded">
              <span className="w-[2px] h-2 bg-fuchsia-400 animate-music-eq" />
              <span
                className="w-[2px] h-2.5 bg-violet-400 animate-music-eq"
                style={{ animationDelay: '0.2s' }}
              />
              <span
                className="w-[2px] h-1.5 bg-fuchsia-400 animate-music-eq"
                style={{ animationDelay: '0.4s' }}
              />
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-fuchsia-300">
              <Radio className="w-3 h-3 animate-pulse shrink-0" />
              <span className="truncate">
                Music Jam live · {listenerProfiles.length} listening
              </span>
            </div>
            <p className="text-xs font-semibold text-white truncate">{currentTrack.title}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void jam.joinJam()}
            className="min-h-[34px] px-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white text-xs font-semibold flex items-center gap-1.5 shadow-md shadow-fuchsia-600/25 hover:brightness-110 active:scale-95 transition-all"
          >
            <Headphones className="w-3.5 h-3.5" />
            <span>Join Jam</span>
          </button>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            title="Hide invite"
            aria-label="Hide Music Jam invite"
            className="min-w-[32px] min-h-[32px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  const displayedSec = dragSec !== null ? dragSec : currentTimeSec;
  const progressFraction =
    durationSec > 0 ? Math.max(0, Math.min(1, displayedSec / durationSec)) : 0;

  const commitSeek = (targetSec: number) => {
    const clamped =
      durationSec > 0 ? Math.max(0, Math.min(durationSec, targetSec)) : Math.max(0, targetSec);
    suppressLocalSync(1400);
    setCurrentTimeSec(clamped);
    lastObservedTimeRef.current = clamped;
    lastObservedAtRef.current = Date.now();
    try {
      playerRef.current?.seekTo(clamped, true);
    } catch {
      // ignore
    }
    void jam.seekTo(clamped);
  };

  const handleTogglePlay = () => {
    const cur = playerRef.current?.getCurrentTime?.() ?? currentTimeSec;
    if (autoplayBlocked && playerRef.current) {
      setAutoplayBlocked(false);
      suppressLocalSync(1200);
      try {
        playerRef.current.unMute();
        setIsMuted(false);
        const synced = computeSyncedJamPosition(jamSession, Date.now() + clockOffsetRef.current);
        if (Math.abs(cur - synced) > 1.3) {
          playerRef.current.seekTo(synced, true);
        }
        playerRef.current.playVideo();
      } catch {
        // ignore
      }
      if (jamSession.isPlaying) return;
    }
    suppressLocalSync(1200);
    void jam.togglePlayPause(cur);
  };

  const calcSecFromClientX = (clientX: number): number => {
    const el = scrubberRef.current;
    if (!el || durationSec <= 0) return 0;
    const rect = el.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return frac * durationSec;
  };

  const handleScrubPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (durationSec <= 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    const sec = calcSecFromClientX(e.clientX);
    dragSecRef.current = sec;
    setDragSec(sec);
  };

  const handleScrubPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current || durationSec <= 0) return;
    const sec = calcSecFromClientX(e.clientX);
    dragSecRef.current = sec;
    setDragSec(sec);
  };

  const handleScrubPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    const target = dragSecRef.current ?? calcSecFromClientX(e.clientX);
    dragSecRef.current = null;
    setDragSec(null);
    commitSeek(target);
  };

  const isOrb = displayMode === 'orb';
  const isVideo = displayMode === 'video';

  const clampOrb = (x: number, y: number) => ({
    x: Math.max(20, Math.min(window.innerWidth - 76, x)),
    y: Math.max(64, Math.min(window.innerHeight - 92, y)),
  });

  const handleOrbPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!isOrb) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const current = orbPos || clampOrb(window.innerWidth - 84, window.innerHeight - 168);
    orbDragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: current.x,
      startY: current.y,
      moved: false,
    };
  };

  const handleOrbPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = orbDragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) > 6) {
      drag.moved = true;
      setIsOrbDragging(true);
    }
    if (drag.moved) {
      setOrbPos(clampOrb(drag.startX + dx, drag.startY + dy));
    }
  };

  const handleOrbPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const drag = orbDragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    drag.active = false;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setIsOrbDragging(false);

    if (drag.moved) {
      const finalPos = clampOrb(
        drag.startX + (e.clientX - drag.startClientX),
        drag.startY + (e.clientY - drag.startClientY)
      );
      setOrbPos(finalPos);
      try {
        localStorage.setItem('gupshup_jam_orb_pos_v1', JSON.stringify(finalPos));
      } catch {
        // ignore storage errors
      }
      return;
    }

    // Crisp tap without dragging -> expand back to Player Bar without stopping audio
    setDisplayMode('bar');
  };

  return (
    <div
      style={isOrb && orbPos ? { left: `${orbPos.x}px`, top: `${orbPos.y}px` } : undefined}
      className={
        isOrb
          ? `fixed z-40 group ${orbPos ? '' : 'bottom-24 right-4'} ${isOrbDragging ? 'scale-105' : 'transition-transform duration-150'}`
          : 'relative z-20 bg-[#0d0e17]/95 backdrop-blur-xl border-b border-fuchsia-500/20 shadow-lg shadow-black/30'
      }
    >
      {/* Floating Real-Time Jam Reactions Overlay (Video, Bar & Orb) */}
      {recentReactions.length > 0 && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 bottom-2 z-50 overflow-visible ${
            isOrb ? 'h-36 -inset-x-8' : 'h-48'
          }`}
        >
          {recentReactions.map((r) => (
            <div
              key={r.id}
              style={
                {
                  left: `${r.lanePct}%`,
                  bottom: 0,
                  '--sway-x': `${r.swayPx}px`,
                } as React.CSSProperties
              }
              className="animate-float-burst absolute flex flex-col items-center gap-0.5 -translate-x-1/2"
            >
              <span className="text-2xl sm:text-[26px] drop-shadow-[0_4px_12px_rgba(0,0,0,0.65)]">
                {r.emoji}
              </span>
              {!isOrb && r.senderName && (
                <span className="px-1.5 py-0.5 rounded bg-black/70 text-[9px] font-bold text-white/90 whitespace-nowrap shadow">
                  {r.senderName}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {/* Single stable wrapper holding BOTH the persistent YouTube iframe node AND the controls.
          Changing between 'bar', 'video', and 'orb' ONLY changes classes — NEVER unmounts the iframe! */}
      <div
        className={
          isOrb
            ? 'relative w-16 h-16'
            : isVideo
              ? 'flex flex-col gap-2.5 px-3 sm:px-4 pt-3 pb-2'
              : 'flex items-center gap-2.5 px-3 sm:px-4 pt-2 pb-1.5'
        }
      >
        {/* PERSISTENT YOUTUBE IFRAME CONTAINER — inner iframe ALWAYS stays >= 240x200px
            so YouTube never triggers its tiny-viewport playback block in Bar or Round Orb modes! */}
        <div
          className={
            isOrb
              ? `relative w-16 h-16 rounded-full p-[2.5px] bg-gradient-to-tr from-violet-500 via-fuchsia-500 to-amber-400 ${
                  isOrbDragging
                    ? 'shadow-[0_12px_36px_-2px_rgba(217,70,239,0.85)]'
                    : 'shadow-[0_8px_28px_-4px_rgba(192,38,211,0.65)] transition-all duration-300'
                }`
              : isVideo
                ? 'relative w-full max-w-[460px] mx-auto aspect-video rounded-2xl overflow-hidden bg-black border border-white/15 shadow-2xl transition-all duration-300'
                : 'relative w-16 h-10 rounded-xl overflow-hidden bg-black border border-white/15 shrink-0 transition-all duration-300'
          }
        >
          <div
            className={
              isOrb
                ? 'relative w-full h-full rounded-full overflow-hidden bg-black'
                : 'relative w-full h-full overflow-hidden bg-black'
            }
          >
            <div
              ref={playerHostRef}
              className={
                isOrb
                  ? 'w-[240px] h-[200px] absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 scale-[0.38] pointer-events-none [&_iframe]:w-full [&_iframe]:h-full'
                  : isVideo
                    ? 'w-full h-full [&_iframe]:w-full [&_iframe]:h-full'
                    : 'w-[260px] h-[200px] absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 scale-[0.26] pointer-events-none [&_iframe]:w-full [&_iframe]:h-full'
              }
            />

            {/* Click overlay on Bar thumbnail -> open full Video mode */}
            {displayMode === 'bar' && (
              <button
                type="button"
                onClick={() => setDisplayMode('video')}
                title="Expand Music Video"
                aria-label="Expand Music Video"
                className="absolute inset-0 bg-black/25 hover:bg-black/45 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity"
              >
                <Video className="w-4 h-4 text-white drop-shadow" />
              </button>
            )}

            {/* Drag or Tap overlay on Round Orb -> drag to reposition, tap to expand without stopping audio */}
            {isOrb && (
              <button
                type="button"
                onPointerDown={handleOrbPointerDown}
                onPointerMove={handleOrbPointerMove}
                onPointerUp={handleOrbPointerUp}
                onPointerCancel={handleOrbPointerUp}
                title={`Music Jam: ${currentTrack.title} (Drag to move · Tap to expand)`}
                aria-label="Drag to move or tap to expand Music Jam player"
                className="absolute inset-0 rounded-full bg-black/30 hover:bg-black/45 flex flex-col items-center justify-center gap-0.5 transition-colors touch-none select-none cursor-grab active:cursor-grabbing"
              >
                {jamSession.isPlaying && !isMuted ? (
                  <span className="flex items-end gap-[2.5px] h-4 pointer-events-none">
                    <span className="w-[3px] h-3 rounded-full bg-white animate-music-eq shadow" />
                    <span
                      className="w-[3px] h-4 rounded-full bg-fuchsia-300 animate-music-eq shadow"
                      style={{ animationDelay: '0.18s' }}
                    />
                    <span
                      className="w-[3px] h-2.5 rounded-full bg-violet-300 animate-music-eq shadow"
                      style={{ animationDelay: '0.35s' }}
                    />
                  </span>
                ) : isMuted ? (
                  <VolumeX className="w-4 h-4 text-white/90 drop-shadow pointer-events-none" />
                ) : (
                  <Play className="w-4 h-4 text-white fill-current drop-shadow pointer-events-none" />
                )}
              </button>
            )}
          </div>

          {/* Floating Orb Quick Controls */}
          {isOrb && (
            <>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMuted((m) => !m);
                }}
                title={isMuted ? 'Unmute Jam' : 'Mute Jam'}
                aria-label={isMuted ? 'Unmute Jam' : 'Mute Jam'}
                className="absolute -top-1.5 -left-1.5 w-6 h-6 rounded-full bg-[#12131f] border border-white/20 text-zinc-200 hover:text-white flex items-center justify-center shadow-md active:scale-95 transition-transform"
              >
                {isMuted ? (
                  <VolumeX className="w-3 h-3 text-rose-400" />
                ) : (
                  <Volume2 className="w-3 h-3 text-fuchsia-300" />
                )}
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setDisplayMode('video');
                }}
                title="Watch Video"
                aria-label="Watch Music Video"
                className="absolute -bottom-1 -left-1.5 w-6 h-6 rounded-full bg-[#12131f] border border-white/20 text-zinc-200 hover:text-white flex items-center justify-center shadow-md active:scale-95 transition-transform"
              >
                <Video className="w-3 h-3 text-violet-300" />
              </button>
            </>
          )}
        </div>

        {/* CONTROLS STRIP (hidden ONLY in Orb mode — iframe stays completely live!) */}
        <div
          className={
            isOrb
              ? 'hidden'
              : 'flex-1 min-w-0 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2'
          }
        >
          {/* Track info + live sync indicator */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-fuchsia-400 shrink-0">
                <Radio className="w-3 h-3 animate-pulse" />
                <span>Synced</span>
              </span>
              <p className="text-xs sm:text-sm font-semibold text-white truncate">
                {currentTrack.title}
              </p>
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-[11px] text-zinc-400">
              {actionNotice ? (
                <span className="text-fuchsia-300 font-medium truncate">{actionNotice}</span>
              ) : (
                <span className="truncate">{currentTrack.channel}</span>
              )}
              {durationSec > 0 && (
                <span className="font-mono-num text-[10px] text-zinc-300 shrink-0">
                  {formatSec(displayedSec)} / {formatSec(durationSec)}
                </span>
              )}
              <div className="hidden md:flex items-center -space-x-1.5 shrink-0">
                {listenerProfiles.slice(0, 4).map((u) => (
                  <img
                    key={u.id}
                    src={u.avatar_url || getUserAvatarFallback(u.display_name || u.id)}
                    alt={u.display_name}
                    title={`${u.display_name} is synced`}
                    className="w-4 h-4 rounded-full object-cover ring-1 ring-[#0d0e17]"
                  />
                ))}
              </div>
            </div>

            {autoplayBlocked && (
              <button
                type="button"
                onClick={handleTogglePlay}
                className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/30 transition-colors"
              >
                <Volume2 className="w-3 h-3" />
                <span>Tap to unmute &amp; sync audio</span>
              </button>
            )}
            {embedError && <p className="mt-0.5 text-[11px] text-rose-400 truncate">{embedError}</p>}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-1 shrink-0">
            {durationSec > 0 && (
              <button
                type="button"
                onClick={() => commitSeek(Math.max(0, currentTimeSec - 10))}
                title="Rewind 10s for everyone"
                aria-label="Rewind 10 seconds"
                className="hidden sm:flex min-w-[32px] min-h-[34px] rounded-xl bg-white/5 hover:bg-white/15 text-zinc-300 hover:text-white items-center justify-center active:scale-95 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={handleTogglePlay}
              title={jamSession.isPlaying ? 'Pause for everyone' : 'Play for everyone'}
              aria-label={jamSession.isPlaying ? 'Pause' : 'Play'}
              className="min-w-[34px] min-h-[34px] rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white flex items-center justify-center shadow-md shadow-fuchsia-600/20 hover:brightness-110 active:scale-95 transition-all"
            >
              {jamSession.isPlaying && !autoplayBlocked ? (
                <Pause className="w-3.5 h-3.5 fill-current" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
            </button>

            {durationSec > 0 && (
              <button
                type="button"
                onClick={() => commitSeek(Math.min(durationSec, currentTimeSec + 10))}
                title="Forward 10s for everyone"
                aria-label="Forward 10 seconds"
                className="hidden sm:flex min-w-[32px] min-h-[34px] rounded-xl bg-white/5 hover:bg-white/15 text-zinc-300 hover:text-white items-center justify-center active:scale-95 transition-all"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => void jam.skipNext()}
              title={jamSession.queue.length > 0 ? 'Skip to next queued track' : 'Skip / Stop'}
              aria-label="Skip track"
              className="min-w-[34px] min-h-[34px] rounded-xl bg-white/5 hover:bg-white/15 text-zinc-200 flex items-center justify-center active:scale-95 transition-all"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              title={isMuted ? 'Unmute for me' : 'Mute for me'}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className={`min-w-[34px] min-h-[34px] rounded-xl flex items-center justify-center active:scale-95 transition-all ${
                isMuted
                  ? 'bg-rose-500/20 text-rose-300'
                  : 'bg-white/5 hover:bg-white/15 text-zinc-200'
              }`}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>

            {/* Video <-> Bar toggle */}
            <button
              type="button"
              onClick={() => setDisplayMode((m) => (m === 'video' ? 'bar' : 'video'))}
              title={isVideo ? 'Hide video (keep playing)' : 'Watch Music Video'}
              aria-label={isVideo ? 'Collapse video to mini player' : 'Watch Music Video'}
              className={`min-w-[34px] min-h-[34px] px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 active:scale-95 transition-all ${
                isVideo
                  ? 'bg-violet-500/25 text-violet-200 border border-violet-400/30'
                  : 'bg-white/5 hover:bg-white/15 text-zinc-200'
              }`}
            >
              {isVideo ? <Minimize2 className="w-3.5 h-3.5" /> : <Video className="w-3.5 h-3.5" />}
              <span className="hidden lg:inline">{isVideo ? 'Mini' : 'Video'}</span>
            </button>

            {/* Minimize to Round Orb (keeps iframe visible & playing seamlessly!) */}
            <button
              type="button"
              onClick={() => setDisplayMode('orb')}
              title="Minimize to Round Orb (music keeps playing)"
              aria-label="Minimize to round floating orb"
              className="min-w-[34px] min-h-[34px] px-2 rounded-xl bg-white/5 hover:bg-fuchsia-500/20 text-zinc-200 hover:text-fuchsia-200 text-xs font-semibold flex items-center justify-center gap-1 active:scale-95 transition-all"
            >
              <CircleDot className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Orb</span>
            </button>

            {/* Change Song / Queue */}
            <button
              type="button"
              onClick={() => onOpenPicker(jamSession.queue.length > 0 ? 'queue' : 'add')}
              title="Change Song or Queue"
              aria-label="Change Song or Open Jam Queue"
              className="min-w-[34px] min-h-[34px] px-2 rounded-xl bg-white/5 hover:bg-white/15 text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1 active:scale-95 transition-all"
            >
              {jamSession.queue.length > 0 ? (
                <>
                  <ListMusic className="w-3.5 h-3.5" />
                  <span className="font-mono-num text-[11px]">{jamSession.queue.length}</span>
                </>
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
            </button>

            {/* Share Jam Invite Card to Chat */}
            {onShareToChat && (
              <button
                type="button"
                onClick={async () => {
                  if (!currentTrack) return;
                  await onShareToChat(currentTrack);
                  setSharedJustNow(true);
                  window.setTimeout(() => setSharedJustNow(false), 1800);
                }}
                title="Drop Jam Invite card in chat"
                aria-label="Share Music Jam invite in chat"
                className={`min-w-[34px] min-h-[34px] px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 active:scale-95 transition-all ${
                  sharedJustNow
                    ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                    : 'bg-white/5 hover:bg-white/15 text-zinc-200'
                }`}
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">{sharedJustNow ? 'Shared' : 'Invite'}</span>
              </button>
            )}

            {/* Leave Jam (stops audio for THIS user without stopping friends) */}
            <button
              type="button"
              onClick={() => void jam.leaveJam()}
              title="Leave Jam (stops music for you)"
              aria-label="Leave Music Jam"
              className="min-w-[34px] min-h-[34px] rounded-xl hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 flex items-center justify-center active:scale-95 transition-all"
            >
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Live Reaction Strip + Shared Timeline Scrubber */}
      {!isOrb && (
        <div className="px-3 sm:px-4 pb-2 space-y-1.5">
          {durationSec > 0 && (
            <div
              ref={scrubberRef}
              onPointerDown={handleScrubPointerDown}
              onPointerMove={handleScrubPointerMove}
              onPointerUp={handleScrubPointerUp}
              onPointerCancel={handleScrubPointerUp}
              title="Drag or tap timeline to seek for everyone"
              className="pt-1 pb-0.5 cursor-pointer select-none touch-none group/scrub"
            >
              <div className="relative h-1.5 group-hover/scrub:h-2 rounded-full bg-white/10 transition-all">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-pink-500 relative"
                  style={{ width: `${progressFraction * 100}%` }}
                >
                  <span className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-3 h-3 rounded-full bg-white shadow-[0_0_10px_rgba(232,121,249,0.9)] opacity-90 sm:opacity-0 sm:group-hover/scrub:opacity-100 transition-opacity" />
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {JAM_REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => sendJamReaction(emoji)}
                title={`Send ${emoji} live reaction`}
                aria-label={`React with ${emoji}`}
                className="min-w-[34px] h-7 px-2 rounded-lg bg-white/[0.06] hover:bg-fuchsia-500/25 border border-white/10 text-sm flex items-center justify-center active:scale-125 transition-all shrink-0"
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
