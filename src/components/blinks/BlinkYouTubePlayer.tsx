import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Disc3,
  ExternalLink,
  Loader2,
  Maximize2,
  Move,
  Pause,
  Play,
  Volume2,
  VolumeX,
  Youtube,
} from 'lucide-react';
import { clampBlinkVideoPlacement } from '../../lib/blinkExtras';
import {
  applyYouTubeIframePolicyAttrs,
  formatMediaTimestamp,
  loadYouTubeIframeApi,
  mapYouTubePlayerError,
  YTPlayerInstance,
} from '../../lib/youtubePlayer';
import { BlinkYouTubeClip } from '../../types';

interface BlinkYouTubePlayerProps {
  clip: Pick<
    BlinkYouTubeClip,
    | 'videoId'
    | 'title'
    | 'thumbnailUrl'
    | 'channelName'
    | 'durationSec'
    | 'startSec'
    | 'endSec'
    | 'x'
    | 'y'
    | 'widthPct'
  >;
  paused: boolean;
  loop?: boolean;
  interactivePlacement?: boolean;
  onPlacementChange?: (next: { x: number; y: number; widthPct: number }) => void;
  onDragStateChange?: (dragging: boolean) => void;
  onProgress?: (fraction: number) => void;
  onClipEnd?: () => void;
  onPlaybackFallback?: () => void;
}

const SIZE_CYCLE = [60, 76, 92] as const;

export function BlinkYouTubePlayer({
  clip,
  paused,
  loop = false,
  interactivePlacement = true,
  onPlacementChange,
  onDragStateChange,
  onProgress,
  onClipEnd,
  onPlaybackFallback,
}: BlinkYouTubePlayerProps) {
  const [ready, setReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [currentSec, setCurrentSec] = useState(clip.startSec);

  const [placement, setPlacement] = useState(() =>
    clampBlinkVideoPlacement(clip.x, clip.y, clip.widthPct)
  );
  const [isAdjusting, setIsAdjusting] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const clipEndedOnceRef = useRef(false);
  const placementRef = useRef(placement);
  placementRef.current = placement;

  const dragSessionRef = useRef<
    | { mode: 'move'; pointerId: number; offsetX: number; offsetY: number }
    | { mode: 'resize'; pointerId: number; startClientX: number; startWidthPct: number }
    | null
  >(null);

  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const onClipEndRef = useRef(onClipEnd);
  onClipEndRef.current = onClipEnd;
  const onFallbackRef = useRef(onPlaybackFallback);
  onFallbackRef.current = onPlaybackFallback;
  const onPlacementChangeRef = useRef(onPlacementChange);
  onPlacementChangeRef.current = onPlacementChange;
  const onDragStateChangeRef = useRef(onDragStateChange);
  onDragStateChangeRef.current = onDragStateChange;

  const clipSpan = Math.max(1, clip.endSec - clip.startSec);

  // Sync placement if clip prop changes
  useEffect(() => {
    setPlacement(clampBlinkVideoPlacement(clip.x, clip.y, clip.widthPct));
  }, [clip.videoId, clip.x, clip.y, clip.widthPct]);

  // Initialize authorized embedded YT.Player cleanly for the clip's [startSec, endSec]
  useEffect(() => {
    let cancelled = false;
    clipEndedOnceRef.current = false;
    setReady(false);
    setIsPlaying(false);
    setAutoplayBlocked(false);
    setErrorMessage('');
    setCurrentSec(clip.startSec);

    loadYouTubeIframeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) return;
        const mountEl = document.createElement('div');
        mountEl.className = 'w-full h-full';
        hostRef.current.replaceChildren(mountEl);

        const instance = new YT.Player(mountEl, {
          videoId: clip.videoId,
          width: '100%',
          height: '100%',
          playerVars: {
            autoplay: pausedRef.current ? 0 : 1,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            playsinline: 1,
            enablejsapi: 1,
            start: Math.floor(clip.startSec),
            origin: window.location.origin,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return;
              applyYouTubeIframePolicyAttrs(hostRef.current);
              playerRef.current = e.target;
              setReady(true);
              try {
                e.target.seekTo(clip.startSec, true);
                if (!pausedRef.current) {
                  e.target.playVideo();
                  window.setTimeout(() => {
                    if (cancelled || !playerRef.current || pausedRef.current) return;
                    const st = playerRef.current.getPlayerState?.();
                    if (st !== YT.PlayerState.PLAYING && st !== YT.PlayerState.BUFFERING) {
                      setAutoplayBlocked(true);
                      onFallbackRef.current?.();
                    }
                  }, 1700);
                }
              } catch {
                setAutoplayBlocked(true);
                onFallbackRef.current?.();
              }
            },
            onStateChange: (e) => {
              if (cancelled) return;
              const YTState = window.YT?.PlayerState;
              if (!YTState) return;
              if (e.data === YTState.PLAYING) {
                setIsPlaying(true);
                setAutoplayBlocked(false);
                setErrorMessage('');
              } else if (e.data === YTState.PAUSED || e.data === YTState.CUED) {
                setIsPlaying(false);
              } else if (e.data === YTState.ENDED) {
                setIsPlaying(false);
                if (loop) {
                  try {
                    e.target.seekTo(clip.startSec, true);
                    e.target.playVideo();
                  } catch {
                    // ignore
                  }
                } else if (!clipEndedOnceRef.current) {
                  clipEndedOnceRef.current = true;
                  onProgressRef.current?.(1);
                  onClipEndRef.current?.();
                }
              }
            },
            onError: (e) => {
              if (cancelled) return;
              setIsPlaying(false);
              setErrorMessage(mapYouTubePlayerError(e.data));
              onFallbackRef.current?.();
            },
          },
        });

        playerRef.current = instance;
        applyYouTubeIframePolicyAttrs(hostRef.current);
      })
      .catch(() => {
        if (!cancelled) {
          setErrorMessage('Could not load YouTube player right now.');
          onFallbackRef.current?.();
        }
      });

    return () => {
      cancelled = true;
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
  }, [clip.videoId, clip.startSec, clip.endSec, loop]);

  // Pause & resume cleanly when viewer holds, opens drawers, drags, or types
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !ready || errorMessage) return;
    try {
      if (paused) {
        player.pauseVideo();
      } else if (!autoplayBlocked) {
        player.playVideo();
      }
    } catch {
      // ignore
    }
  }, [paused, ready, errorMessage, autoplayBlocked]);

  // Keep mute state synced
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !ready) return;
    try {
      if (isMuted) player.mute();
      else player.unMute();
    } catch {
      // ignore
    }
  }, [isMuted, ready]);

  // Respect [clip.startSec, clip.endSec] window tightly and emit progress fraction
  useEffect(() => {
    if (!ready || errorMessage) return;
    const id = window.setInterval(() => {
      const player = playerRef.current;
      const YTState = window.YT?.PlayerState;
      if (!player || pausedRef.current) return;
      try {
        const st = player.getPlayerState?.();
        if (!YTState || st !== YTState.PLAYING) return;
        const cur = Number(player.getCurrentTime?.() || clip.startSec);
        if (!Number.isFinite(cur)) return;

        if (cur < clip.startSec - 0.75) {
          player.seekTo(clip.startSec, true);
          setCurrentSec(clip.startSec);
          onProgressRef.current?.(0);
          return;
        }

        const bounded = Math.max(clip.startSec, Math.min(clip.endSec, cur));
        setCurrentSec(bounded);
        const frac = Math.max(0, Math.min(1, (bounded - clip.startSec) / clipSpan));
        onProgressRef.current?.(frac);

        if (cur >= clip.endSec - 0.15) {
          if (loop) {
            player.seekTo(clip.startSec, true);
            setCurrentSec(clip.startSec);
            onProgressRef.current?.(0);
          } else if (!clipEndedOnceRef.current) {
            clipEndedOnceRef.current = true;
            onProgressRef.current?.(1);
            onClipEndRef.current?.();
          }
        }
      } catch {
        // ignore transient polling errors
      }
    }, 180);

    return () => window.clearInterval(id);
  }, [ready, errorMessage, clip.startSec, clip.endSec, clipSpan, loop]);

  const commitPlacement = (next: { x: number; y: number; widthPct: number }) => {
    setPlacement(next);
    onPlacementChangeRef.current?.(next);
  };

  const handleStartMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!interactivePlacement || !canvasRef.current) return;
    e.stopPropagation();
    const rect = canvasRef.current.getBoundingClientRect();
    const pointerXPct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
    const pointerYPct = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
    dragSessionRef.current = {
      mode: 'move',
      pointerId: e.pointerId,
      offsetX: pointerXPct - placementRef.current.x,
      offsetY: pointerYPct - placementRef.current.y,
    };
    setIsAdjusting(true);
    onDragStateChangeRef.current?.(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleStartResize = (e: React.PointerEvent<HTMLElement>) => {
    if (!interactivePlacement || !canvasRef.current) return;
    e.stopPropagation();
    dragSessionRef.current = {
      mode: 'resize',
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startWidthPct: placementRef.current.widthPct,
    };
    setIsAdjusting(true);
    onDragStateChangeRef.current?.(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleDragPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragSessionRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !canvasRef.current) return;
    e.stopPropagation();
    const rect = canvasRef.current.getBoundingClientRect();
    if (drag.mode === 'move') {
      const rawX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100 - drag.offsetX;
      const rawY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100 - drag.offsetY;
      commitPlacement(clampBlinkVideoPlacement(rawX, rawY, placementRef.current.widthPct));
    } else {
      const dxPct = ((e.clientX - drag.startClientX) / Math.max(1, rect.width)) * 100;
      const nextWidth = drag.startWidthPct + dxPct * 1.4;
      commitPlacement(
        clampBlinkVideoPlacement(placementRef.current.x, placementRef.current.y, nextWidth)
      );
    }
  };

  const handleDragPointerEnd = (e: React.PointerEvent<HTMLElement>) => {
    const drag = dragSessionRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    dragSessionRef.current = null;
    setIsAdjusting(false);
    onDragStateChangeRef.current?.(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleCycleSize = (e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
    const cur = placementRef.current.widthPct;
    const nextWidth =
      SIZE_CYCLE.find((sz) => sz > cur + 4) ?? SIZE_CYCLE[0];
    commitPlacement(
      clampBlinkVideoPlacement(placementRef.current.x, placementRef.current.y, nextWidth)
    );
  };

  const handleManualToggle = (e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
    const player = playerRef.current;
    if (!player || !ready || errorMessage) return;
    try {
      if (autoplayBlocked || !isPlaying) {
        setAutoplayBlocked(false);
        const cur = Number(player.getCurrentTime?.() || clip.startSec);
        if (cur < clip.startSec || cur >= clip.endSec - 0.25) {
          player.seekTo(clip.startSec, true);
        }
        player.unMute();
        setIsMuted(false);
        player.playVideo();
      } else {
        player.pauseVideo();
      }
    } catch {
      // ignore
    }
  };

  const sizeLabel = placement.widthPct <= 66 ? 'S' : placement.widthPct <= 84 ? 'M' : 'L';

  return (
    <div ref={canvasRef} className="absolute inset-0 z-20 pointer-events-none overflow-hidden">
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        style={{
          left: `${placement.x}%`,
          top: `${placement.y}%`,
          width: `${placement.widthPct}%`,
          minWidth: '215px',
          maxWidth: '94%',
        }}
        className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-2xl overflow-hidden bg-black/85 backdrop-blur-xl border shadow-2xl pointer-events-auto transition-[border-color,box-shadow] ${
          isAdjusting
            ? 'border-fuchsia-400 ring-2 ring-fuchsia-500/45'
            : 'border-white/20'
        }`}
      >
        {/* Authorized Visible 16:9 YouTube Embedded Player */}
        <div className="relative w-full aspect-video bg-black">
          <div
            ref={hostRef}
            className="w-full h-full [&_iframe]:w-full [&_iframe]:h-full pointer-events-none"
          />

          {!ready && !errorMessage && (
            <div className="absolute inset-0 bg-black/75 flex flex-col items-center justify-center gap-1.5 text-[11px] text-zinc-300">
              <Loader2 className="w-5 h-5 animate-spin text-fuchsia-400" />
              <span>Loading clip...</span>
            </div>
          )}

          {autoplayBlocked && !errorMessage && ready && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleManualToggle}
              className="absolute inset-0 bg-black/55 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2 text-white hover:bg-black/45 transition-colors"
            >
              <span className="w-11 h-11 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 flex items-center justify-center shadow-lg shadow-fuchsia-600/40">
                <Play className="w-5 h-5 fill-current ml-0.5" />
              </span>
              <span className="px-3 py-1 rounded-full bg-black/70 text-[11px] font-bold">
                Tap to play 30s song clip
              </span>
            </button>
          )}

          {errorMessage && (
            <div className="absolute inset-0 bg-[#12131c]/95 p-3 flex flex-col items-center justify-center text-center gap-1.5">
              <img
                src={clip.thumbnailUrl}
                alt=""
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
              />
              <AlertCircle className="relative w-6 h-6 text-rose-400 shrink-0" />
              <p className="relative text-[11px] font-semibold text-rose-100 leading-snug max-w-[240px]">
                {errorMessage}
              </p>
              <a
                href={`https://www.youtube.com/watch?v=${clip.videoId}&t=${Math.floor(clip.startSec)}s`}
                target="_blank"
                rel="noopener noreferrer"
                className="relative mt-0.5 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[10px] font-bold text-white inline-flex items-center gap-1"
              >
                <span>Open on YouTube</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {/* Top-left YouTube clip badge / Drag-to-move bar */}
          {interactivePlacement ? (
            <button
              type="button"
              onPointerDown={handleStartMove}
              onPointerMove={handleDragPointerMove}
              onPointerUp={handleDragPointerEnd}
              onPointerCancel={handleDragPointerEnd}
              title="Drag to move video position"
              aria-label="Drag to move video position"
              className="absolute top-2 left-2 px-2 py-1 rounded-full bg-black/75 hover:bg-black/90 border border-white/15 text-[10px] font-mono-num font-bold text-white inline-flex items-center gap-1 touch-none cursor-grab active:cursor-grabbing"
            >
              <Move className="w-3 h-3 text-fuchsia-300" />
              <span>
                {formatMediaTimestamp(clip.startSec)}–{formatMediaTimestamp(clip.endSec)}
              </span>
            </button>
          ) : (
            <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/75 border border-white/15 text-[10px] font-mono-num font-bold text-white inline-flex items-center gap-1 pointer-events-none">
              <Youtube className="w-3 h-3 text-rose-400" />
              <span>
                {formatMediaTimestamp(clip.startSec)}–{formatMediaTimestamp(clip.endSec)}
              </span>
            </div>
          )}

          {/* Top-right mute / play controls */}
          {ready && !errorMessage && (
            <div className="absolute top-2 right-2 flex items-center gap-1.5">
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={handleManualToggle}
                aria-label={isPlaying ? 'Pause song clip' : 'Play song clip'}
                className="w-7 h-7 rounded-full bg-black/75 hover:bg-black text-white border border-white/15 flex items-center justify-center"
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMuted((m) => !m);
                }}
                aria-label={isMuted ? 'Unmute clip' : 'Mute clip'}
                className="w-7 h-7 rounded-full bg-black/75 hover:bg-black text-white border border-white/15 flex items-center justify-center"
              >
                {isMuted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-300" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-fuchsia-300" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* Track Metadata + Position/Size Controls Bar */}
        <div
          onPointerDown={interactivePlacement ? handleStartMove : undefined}
          onPointerMove={interactivePlacement ? handleDragPointerMove : undefined}
          onPointerUp={interactivePlacement ? handleDragPointerEnd : undefined}
          onPointerCancel={interactivePlacement ? handleDragPointerEnd : undefined}
          className={`px-2.5 py-2 flex items-center gap-2 bg-gradient-to-r from-[#131420] to-[#1a1226] ${
            interactivePlacement ? 'touch-none cursor-grab active:cursor-grabbing' : ''
          }`}
        >
          <Disc3
            className={`w-4 h-4 text-fuchsia-400 shrink-0 ${
              isPlaying && !paused ? 'animate-spin' : ''
            }`}
          />
          <div className="min-w-0 flex-1 pointer-events-none">
            <p className="text-[11px] font-bold text-white truncate">{clip.title}</p>
            <p className="text-[10px] text-zinc-400 truncate">
              {clip.channelName} · {formatMediaTimestamp(currentSec)} /{' '}
              {formatMediaTimestamp(clip.endSec)}
            </p>
          </div>
          {interactivePlacement ? (
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={handleCycleSize}
                title="Tap to cycle size (S / M / L)"
                aria-label={`Change video size (${sizeLabel})`}
                className="min-w-[26px] h-6 px-1.5 rounded-md bg-white/10 hover:bg-fuchsia-500/30 border border-white/15 text-[10px] font-extrabold text-fuchsia-200"
              >
                {sizeLabel}
              </button>
              <button
                type="button"
                onPointerDown={handleStartResize}
                onPointerMove={handleDragPointerMove}
                onPointerUp={handleDragPointerEnd}
                onPointerCancel={handleDragPointerEnd}
                title="Drag to resize video"
                aria-label="Drag to resize video player"
                className="w-6 h-6 rounded-md bg-white/10 hover:bg-fuchsia-500/30 border border-white/15 text-white flex items-center justify-center touch-none cursor-nwse-resize"
              >
                <Maximize2 className="w-3 h-3" />
              </button>
            </div>
          ) : (
            <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/30 text-[9px] font-extrabold text-fuchsia-200 shrink-0 font-mono-num">
              {clipSpan}s
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
