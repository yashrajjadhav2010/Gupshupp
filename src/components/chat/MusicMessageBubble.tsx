import React from 'react';
import { ExternalLink, Pause, Play } from 'lucide-react';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { getTrackAvatarFallback } from '../../services/avatarService';
import { MusicTrack } from '../../types';

interface MusicMessageBubbleProps {
  track: MusicTrack;
  isMine?: boolean;
  compact?: boolean;
}

export function MusicMessageBubble({ track, isMine, compact }: MusicMessageBubbleProps) {
  const { currentTrack, isPlaying, progress, duration, togglePlay } = useMusicPlayer();
  const isCurrent = currentTrack?.id === track.id;
  const playingThis = isCurrent && isPlaying;
  const pct = isCurrent && duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;

  return (
    <div
      className={`flex items-center gap-3 rounded-2xl p-2.5 border transition-all ${
        compact ? 'min-w-[200px]' : 'min-w-[240px] max-w-[300px]'
      } ${
        isMine
          ? 'bg-black/25 border-white/15 text-white'
          : 'bg-[#0c0e14]/90 border-white/10 text-zinc-100'
      }`}
    >
      <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 bg-zinc-900">
        <img
          src={track.artworkUrl || getTrackAvatarFallback(track.title)}
          alt={track.title}
          referrerPolicy="no-referrer"
          className={`w-full h-full object-cover ${playingThis ? 'scale-105' : ''} transition-transform`}
        />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            togglePlay(track);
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
        <div className="mt-1.5 h-1 w-full rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-violet-400 to-fuchsia-400 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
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
