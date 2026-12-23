import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ExternalLink, Music2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useMusicPlayer, useMusicProgress } from '../../contexts/MusicPlayerContext';
import { getTrackAvatarFallback } from '../../services/avatarService';
import { ChatTheme, MusicTrack } from '../../types';

interface MusicMessageBubbleProps {
  track: MusicTrack;
  isMine?: boolean;
  compact?: boolean;
  theme?: ChatTheme;
  contextId?: string;
  caption?: string;
}

interface NoteParticle {
  id: number;
  symbol: string;
  leftPct: number;
}

const EQ_HEIGHTS = [45, 80, 60, 95, 30, 75, 90, 50, 85, 65, 100, 40, 70, 85, 55, 90];
const NOTE_SYMBOLS = ['♪', '♫', '♩', '♬', '✨'];

function formatTime(sec: number): string {
  const safe = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(safe / 60);
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function isCustomCaption(caption: string | undefined, track: MusicTrack): boolean {
  const trimmed = caption?.trim();
  if (!trimmed) return false;
  if (trimmed === '🎵' || trimmed === '🎶') return false;
  const autoTitle = `${track.title} — ${track.artist}`;
  const autoTitleDash = `${track.title} - ${track.artist}`;
  if (trimmed === autoTitle || trimmed === autoTitleDash || trimmed === track.title) return false;
  return true;
}

const CompactMusicProgressBar = React.memo(function CompactMusicProgressBar({
  isCurrent,
}: {
  isCurrent: boolean;
}) {
  const { progress } = useMusicProgress();
  const pct = isCurrent ? Math.max(0, Math.min(100, progress * 100)) : 0;

  return (
    <div className="mt-1.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
      <div
        className="h-full bg-gradient-to-r from-violet-400 to-fuchsia-400 transition-[width] duration-150"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
});

const FullMusicSeekBar = React.memo(function FullMusicSeekBar({
  isCurrent,
  track,
  contextId,
  togglePlay,
  seek,
}: {
  isCurrent: boolean;
  track: MusicTrack;
  contextId?: string;
  togglePlay: (track?: MusicTrack, contextId?: string) => void;
  seek: (fraction: number) => void;
}) {
  const { progress, currentTime, duration } = useMusicProgress();
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const pct = isCurrent ? Math.max(0, Math.min(100, progress * 100)) : 0;
  const elapsedSec = isCurrent ? currentTime : 0;
  const totalSec = isCurrent ? duration : 30;

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const bar = progressBarRef.current;
    if (!bar) return;
    const rect = bar.getBoundingClientRect();
    if (rect.width <= 0) return;
    const fraction = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    if (!isCurrent && track.previewUrl) {
      togglePlay(track, contextId);
      window.setTimeout(() => seek(fraction), 80);
      return;
    }
    seek(fraction);
  };

  return (
    <div className="mt-2.5 space-y-1">
      <div
        ref={progressBarRef}
        role="slider"
        tabIndex={0}
        aria-label="Seek track position"
        aria-valuemin={0}
        aria-valuemax={Math.round(totalSec)}
        aria-valuenow={Math.round(elapsedSec)}
        onClick={handleSeek}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            seek(Math.min(1, progress + 0.1));
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            seek(Math.max(0, progress - 0.1));
          }
        }}
        className="relative h-2 rounded-full bg-black/35 border border-white/10 cursor-pointer flex items-center"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-pink-500 via-rose-400 to-amber-300 transition-[width] duration-150"
          style={{ width: `${pct}%` }}
        />
        <span
          style={{ left: `calc(${pct}% - 6px)` }}
          className={`absolute w-3 h-3 rounded-full bg-white shadow-[0_0_8px_#ec4899] transition-transform ${
            isCurrent ? 'scale-100' : 'scale-75 opacity-75'
          }`}
        />
      </div>
      <div className="flex items-center justify-between text-[10px] font-mono-num opacity-70">
        <span>{formatTime(elapsedSec)}</span>
        <span>{formatTime(totalSec)}</span>
      </div>
    </div>
  );
});

export const MusicMessageBubble = React.memo(function MusicMessageBubble({
  track,
  isMine,
  compact,
  theme,
  contextId,
  caption,
}: MusicMessageBubbleProps) {
  const {
    currentTrack,
    isPlaying,
    activeContextId,
    isMuted,
    togglePlay,
    seek,
    toggleMute,
  } = useMusicPlayer();

  const [particles, setParticles] = useState<NoteParticle[]>([]);
  const particleIdRef = useRef(0);

  const isCurrent =
    currentTrack?.id === track.id &&
    (!contextId || !activeContextId || activeContextId === contextId);
  const playingThis = isCurrent && isPlaying;
  const artwork = track.artworkUrl || getTrackAvatarFallback(track.title);
  const showCaption = isCustomCaption(caption, track);

  useEffect(() => {
    if (compact || !playingThis) {
      setParticles([]);
      return;
    }

    const spawn = () => {
      const id = ++particleIdRef.current;
      const symbol = NOTE_SYMBOLS[Math.floor(Math.random() * NOTE_SYMBOLS.length)];
      const leftPct = 20 + Math.random() * 60;
      setParticles((prev) => [...prev.slice(-6), { id, symbol, leftPct }]);
      window.setTimeout(() => {
        setParticles((prev) => prev.filter((p) => p.id !== id));
      }, 1700);
    };

    spawn();
    const timer = window.setInterval(spawn, 800);
    return () => window.clearInterval(timer);
  }, [compact, playingThis]);

  if (compact) {
    return (
      <div
        className={`flex items-center gap-3 rounded-2xl p-2.5 border transition-all min-w-[200px] ${
          isMine
            ? 'bg-black/25 border-white/15 text-white'
            : 'bg-[#0c0e14]/90 border-white/10 text-zinc-100'
        }`}
      >
        <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-zinc-900">
          <img
            src={artwork}
            alt={track.title}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className={`w-full h-full object-cover ${playingThis ? 'scale-105' : ''} transition-transform`}
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              togglePlay(track, contextId);
            }}
            aria-label={playingThis ? 'Pause preview' : 'Play preview'}
            className="absolute inset-0 bg-black/45 flex items-center justify-center text-white hover:bg-black/60 transition-colors"
          >
            {playingThis ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
          </button>
        </div>

        <div className="flex-1 min-w-0">
          <div className="text-xs font-bold truncate">{track.title}</div>
          <div className="text-[11px] opacity-75 truncate">{track.artist}</div>
          <CompactMusicProgressBar isCurrent={isCurrent} />
        </div>

        {track.externalUrl && (
          <a
            href={track.externalUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            title="Open in Apple Music"
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    );
  }

  const bubbleThemeClasses = theme
    ? isMine
      ? `${theme.sentBubbleClass} rounded-br-sm border-white/15`
      : `${theme.receivedBubbleClass} rounded-bl-sm border-white/10`
    : 'bg-[#11121A]/95 md:bg-[#11121A]/90 border-white/15 text-white';

  return (
    <div
      className={`relative overflow-hidden w-full ${
        compact ? 'max-w-full' : 'max-w-[320px] sm:max-w-[360px]'
      } rounded-[1.75rem] p-4 md:backdrop-blur-xl shadow-xl border transition-all duration-300 ${bubbleThemeClasses} ${
        playingThis
          ? 'shadow-[0_0_35px_rgba(236,72,153,0.35)] ring-1 ring-pink-500/40'
          : ''
      }`}
    >
      {/* Active Ambient Bloom Orb */}
      {playingThis && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-10 w-36 h-36 rounded-full bg-gradient-to-br from-pink-500/25 via-rose-500/15 to-violet-600/20 blur-2xl animate-pulse z-0"
        />
      )}

      {/* Floating Music Note Particles */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-8 top-0 overflow-visible z-20"
      >
        <AnimatePresence>
          {particles.map((p) => (
            <motion.span
              key={p.id}
              initial={{ opacity: 0, y: 12, scale: 0.6 }}
              animate={{ opacity: [0, 1, 0.9, 0], y: -55, scale: [0.7, 1.15, 0.9] }}
              exit={{ opacity: 0 }}
              transition={{ duration: 1.6, ease: 'easeOut' }}
              style={{ left: `${p.leftPct}%` }}
              className="absolute bottom-6 text-sm font-bold text-pink-300 drop-shadow-[0_0_8px_rgba(244,114,182,0.8)] select-none"
            >
              {p.symbol}
            </motion.span>
          ))}
        </AnimatePresence>
      </div>

      <div className="relative z-10">
        {/* Card Header Row */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 mb-3.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-5 h-5 rounded-full bg-gradient-to-br from-pink-500 via-rose-500 to-purple-600 flex items-center justify-center shrink-0 shadow-sm">
              <Music2 className="w-3 h-3 text-white" />
            </span>
            <span className="text-xs font-extrabold tracking-tight truncate">Tashaan Music</span>
          </div>

          {playingThis ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30 text-[10px] font-bold tracking-wider shrink-0">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-pink-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-pink-400" />
              </span>
              PLAYING
            </span>
          ) : (
            <span className="px-2.5 py-0.5 rounded-full bg-black/25 border border-white/10 text-[10px] font-semibold opacity-80 shrink-0">
              30s Track
            </span>
          )}
        </div>

        {/* Main Stage: Album Sleeve + Sliding Spinning Vinyl Record Disc + Track Metadata */}
        <div className="flex items-center">
          <div className="relative w-20 h-20 shrink-0">
            {/* Sliding Vinyl Disc */}
            <div
              aria-hidden="true"
              style={{
                background:
                  'radial-gradient(circle, #18181b 0%, #09090b 45%, #27272a 50%, #09090b 55%, #18181b 100%)',
              }}
              className={`absolute inset-0 z-0 w-20 h-20 rounded-full bg-zinc-950 border border-zinc-700 shadow-lg flex items-center justify-center transition-all duration-700 ease-out ${
                playingThis
                  ? 'translate-x-12 rotate-180 scale-100 opacity-100'
                  : 'translate-x-3 scale-95 opacity-60'
              }`}
            >
              {/* 3 concentric thin groove rings */}
              <div className="absolute inset-1.5 rounded-full border border-white/10 pointer-events-none" />
              <div className="absolute inset-3 rounded-full border border-white/5 pointer-events-none" />
              <div className="absolute inset-4.5 rounded-full border border-white/10 pointer-events-none" />

              {/* Center Artwork Label + Spindle */}
              <div
                className={`relative w-7 h-7 rounded-full overflow-hidden border border-white/25 ${
                  playingThis ? 'animate-spin [animation-duration:3s]' : ''
                }`}
              >
                <img
                  src={artwork}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 m-auto w-2 h-2 rounded-full bg-zinc-950 border border-white/30" />
              </div>
            </div>

            {/* Album Sleeve */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                togglePlay(track, contextId);
              }}
              aria-label={playingThis ? `Pause ${track.title}` : `Play ${track.title}`}
              className="relative z-10 w-20 h-20 rounded-xl overflow-hidden shadow-2xl border border-white/20 bg-zinc-900 group/art flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
            >
              <img
                src={artwork}
                alt={track.title}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className={`w-full h-full object-cover transition-transform duration-500 ${
                  playingThis ? 'scale-105' : 'group-hover/art:scale-105'
                }`}
              />
              <span
                className={`absolute inset-0 m-auto w-10 h-10 rounded-full md:backdrop-blur-md border border-white/30 flex items-center justify-center text-white transition-all ${
                  playingThis
                    ? 'bg-pink-600/85 ring-2 ring-white/50 scale-100'
                    : 'bg-black/55 hover:bg-black/70'
                }`}
              >
                {playingThis ? (
                  <Pause className="w-4 h-4 fill-white" />
                ) : (
                  <Play className="w-4 h-4 fill-white ml-0.5" />
                )}
              </span>
            </button>
          </div>

          {/* Track Metadata Column */}
          <div className="pl-6 flex-1 min-w-0 space-y-0.5">
            <div className="text-[15px] font-extrabold truncate leading-tight">{track.title}</div>
            <div className="text-xs font-semibold opacity-85 truncate">{track.artist}</div>
            {track.album && (
              <div className="text-[10px] opacity-60 truncate">{track.album}</div>
            )}

            <div className="flex items-center gap-1.5 pt-1.5">
              {track.genre && (
                <span className="px-2 py-0.5 rounded-md bg-white/15 text-[10px] font-bold uppercase tracking-wider truncate max-w-[115px]">
                  {track.genre}
                </span>
              )}

              {playingThis && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleMute();
                  }}
                  aria-label={isMuted ? 'Unmute track' : 'Mute track'}
                  title={isMuted ? 'Unmute' : 'Mute'}
                  className="w-7 h-7 rounded-full bg-black/25 hover:bg-black/40 border border-white/15 flex items-center justify-center transition-colors shrink-0"
                >
                  {isMuted ? (
                    <VolumeX className="w-3.5 h-3.5 text-pink-300" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              )}

              {track.externalUrl && (
                <a
                  href={track.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  title="Open in Apple Music"
                  aria-label="Open in Apple Music"
                  className="w-7 h-7 rounded-full bg-black/20 hover:bg-black/35 border border-white/10 flex items-center justify-center opacity-75 hover:opacity-100 transition-opacity shrink-0"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* 16-Bar Equalizer Waveform */}
        <div
          aria-hidden="true"
          className="mt-3.5 h-6 flex items-end justify-between gap-1 px-0.5"
        >
          {EQ_HEIGHTS.map((heightPct, idx) => (
            <span
              key={idx}
              style={{
                height: playingThis ? `${heightPct}%` : '20%',
                animationDelay: playingThis ? `${(idx % 6) * 110}ms` : undefined,
                animationDuration: playingThis ? `${620 + (idx % 4) * 130}ms` : undefined,
              }}
              className={`w-1 rounded-full transition-all duration-300 ${
                playingThis
                  ? 'bg-gradient-to-t from-pink-500 via-rose-400 to-amber-300 animate-music-eq'
                  : 'bg-white/20'
              }`}
            />
          ))}
        </div>

        {/* Interactive Seekable Progress Bar */}
        <FullMusicSeekBar
          isCurrent={isCurrent}
          track={track}
          contextId={contextId}
          togglePlay={togglePlay}
          seek={seek}
        />

        {/* Optional Sender Caption */}
        {showCaption && (
          <div className="border-t border-white/10 pt-2.5 mt-3 text-xs leading-relaxed opacity-95">
            {caption}
          </div>
        )}
      </div>
    </div>
  );
});
