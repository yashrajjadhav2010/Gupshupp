import React, { useEffect, useState } from 'react';
import { Check, Loader2, Music2, Pause, Play, Search, X } from 'lucide-react';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { getTrackAvatarFallback } from '../../services/avatarService';
import { CURATED_TRACKS, MUSIC_GENRE_CHIPS, searchItunesTracks } from '../../services/itunesService';
import { MusicTrack } from '../../types';

interface MusicPickerContentProps {
  onSelect: (track: MusicTrack) => void;
  selectedTrackId?: string | null;
}

export function MusicPickerContent({ onSelect, selectedTrackId }: MusicPickerContentProps) {
  const { currentTrack, isPlaying, togglePlay } = useMusicPlayer();
  const [query, setQuery] = useState('');
  const [activeGenre, setActiveGenre] = useState<string>(MUSIC_GENRE_CHIPS[0].label);
  const [tracks, setTracks] = useState<MusicTrack[]>(CURATED_TRACKS);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const genreQuery =
      MUSIC_GENRE_CHIPS.find((g) => g.label === activeGenre)?.query || 'top hits 2025';
    const effectiveQuery = query.trim() || genreQuery;

    setLoading(true);
    const timer = window.setTimeout(async () => {
      const results = await searchItunesTracks(effectiveQuery);
      if (!cancelled) {
        setTracks(results);
        setLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, activeGenre]);

  return (
    <div className="flex flex-col h-full gap-3">
      <div className="relative">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search songs, artists, or albums..."
          className="w-full min-h-[42px] pl-9 pr-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
        />
      </div>

      {/* 8 Genre Preset Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
        {MUSIC_GENRE_CHIPS.map((chip) => (
          <button
            key={chip.label}
            type="button"
            onClick={() => {
              setQuery('');
              setActiveGenre(chip.label);
            }}
            className={`min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all ${
              activeGenre === chip.label && !query.trim()
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                : 'bg-[#0c0e14] border border-white/10 text-zinc-300 hover:bg-white/5'
            }`}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Track List */}
      <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-fuchsia-400" />
          </div>
        ) : (
          tracks.map((track) => {
            const isThisPlaying = isPlaying && currentTrack?.id === track.id;
            const isSelected = selectedTrackId === track.id;

            return (
              <div
                key={track.id}
                className={`flex items-center justify-between gap-2.5 p-2 rounded-xl border transition-colors ${
                  isSelected
                    ? 'bg-violet-600/20 border-violet-500/50'
                    : 'bg-[#0c0e14]/90 border-white/5 hover:border-white/15'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 bg-zinc-900">
                    <img
                      src={track.artworkUrl || getTrackAvatarFallback(track.title)}
                      alt={track.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {track.previewUrl && (
                      <button
                        type="button"
                        onClick={() => togglePlay(track)}
                        className="absolute inset-0 bg-black/45 flex items-center justify-center text-white opacity-90 hover:opacity-100"
                      >
                        {isThisPlaying ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 ml-0.5" />
                        )}
                      </button>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{track.title}</div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {track.artist} · {track.genre}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelect(track)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-violet-600 text-white text-[11px] font-semibold shrink-0 flex items-center gap-1 active:scale-95 transition-all"
                >
                  {isSelected ? <Check className="w-3.5 h-3.5" /> : <Music2 className="w-3.5 h-3.5" />}
                  <span>{isSelected ? 'Selected' : 'Select'}</span>
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

interface MusicPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (track: MusicTrack) => void;
  title?: string;
  selectedTrackId?: string | null;
}

export function MusicPickerModal({
  isOpen,
  onClose,
  onSelect,
  title = 'Pick a Song',
  selectedTrackId,
}: MusicPickerModalProps) {
  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-[82dvh] sm:h-[75dvh] bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 flex flex-col shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-2.5 shrink-0" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Music2 className="w-4 h-4 text-fuchsia-400" />
            <span>{title}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close music picker"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0">
          <MusicPickerContent
            selectedTrackId={selectedTrackId}
            onSelect={(track) => {
              onSelect(track);
              onClose();
            }}
          />
        </div>
      </div>
    </div>
  );
}
