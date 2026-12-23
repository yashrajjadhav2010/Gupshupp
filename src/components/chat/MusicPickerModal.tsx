import React, { useEffect, useState } from 'react';
import { Check, Loader2, Music2, Pause, Play, Search, Send, X } from 'lucide-react';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { getTrackAvatarFallback } from '../../services/avatarService';
import { CURATED_TRACKS, MUSIC_GENRE_CHIPS, searchItunesTracks } from '../../services/itunesService';
import { MusicTrack } from '../../types';

interface MusicPickerContentProps {
  onSelect: (track: MusicTrack) => void;
  selectedTrackId?: string | null;
  variant?: 'modal' | 'drawer';
}

export const MusicPickerContent = React.memo(function MusicPickerContent({
  onSelect,
  selectedTrackId,
  variant = 'modal',
}: MusicPickerContentProps) {
  const { currentTrack, isPlaying, activeContextId, togglePlay } = useMusicPlayer();
  const [query, setQuery] = useState('');
  const [activeGenre, setActiveGenre] = useState<string>(MUSIC_GENRE_CHIPS[0].label);
  const [tracks, setTracks] = useState<MusicTrack[]>(CURATED_TRACKS);
  const [loading, setLoading] = useState(false);

  const isDrawer = variant === 'drawer';
  const pickerContextPrefix = isDrawer ? 'picker_drawer_' : 'picker_modal_';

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
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, activeGenre]);

  return (
    <div className="flex flex-col h-full gap-3">
      {/* Search Bar */}
      <div className="relative shrink-0">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search songs, artists, or genres..."
          className="w-full min-h-[42px] pl-10 pr-8 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-zinc-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* 8 Genre Preset Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 shrink-0">
        {MUSIC_GENRE_CHIPS.map((chip) => {
          const isChipActive = activeGenre === chip.label && !query.trim();
          return (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                setQuery('');
                setActiveGenre(chip.label);
              }}
              className={`min-h-[34px] px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 active:scale-95 transition-all ${
                isChipActive
                  ? isDrawer
                    ? 'bg-violet-600 text-white shadow-sm'
                    : 'bg-white text-black shadow-sm'
                  : 'bg-[#0c0e14] border border-white/10 text-zinc-300 hover:bg-white/5'
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Track List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {loading ? (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="w-5 h-5 animate-spin text-fuchsia-400" />
          </div>
        ) : tracks.length === 0 ? (
          <div className="text-center py-10 text-xs text-zinc-400">
            No matching songs found. Try another search.
          </div>
        ) : (
          tracks.map((track) => {
            const trackContextId = `${pickerContextPrefix}${track.id}`;
            const isThisPlaying =
              isPlaying &&
              currentTrack?.id === track.id &&
              (!activeContextId || activeContextId === trackContextId);
            const isSelected = selectedTrackId === track.id;

            return (
              <div
                key={track.id}
                onClick={() => {
                  if (!isDrawer) onSelect(track);
                }}
                className={`flex items-center justify-between gap-2.5 p-2 rounded-2xl border transition-colors ${
                  !isDrawer ? 'cursor-pointer' : ''
                } ${
                  isSelected
                    ? 'bg-violet-600/20 border-violet-500/50'
                    : 'bg-[#0c0e14]/90 border-white/5 hover:border-white/15'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {/* Artwork with 3 Bouncing White Equalizer Bars when playing */}
                  <div
                    className={`relative ${
                      isDrawer ? 'w-11 h-11' : 'w-12 h-12'
                    } rounded-xl overflow-hidden shrink-0 bg-zinc-900 border border-white/10`}
                  >
                    <img
                      src={track.artworkUrl || getTrackAvatarFallback(track.title)}
                      alt={track.title}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {isThisPlaying && (
                      <div className="absolute inset-0 bg-black/55 flex items-end justify-center gap-1 pb-2.5">
                        <span
                          className="w-1 h-4 rounded-full bg-white animate-music-eq"
                          style={{ animationDelay: '0ms', animationDuration: '580ms' }}
                        />
                        <span
                          className="w-1 h-5 rounded-full bg-white animate-music-eq"
                          style={{ animationDelay: '180ms', animationDuration: '680ms' }}
                        />
                        <span
                          className="w-1 h-3.5 rounded-full bg-white animate-music-eq"
                          style={{ animationDelay: '320ms', animationDuration: '520ms' }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-bold text-white truncate">{track.title}</div>
                    <div className="text-[11px] text-zinc-400 truncate mt-0.5">{track.artist}</div>
                    {!isDrawer && track.genre && (
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-white/10 text-[10px] font-semibold text-zinc-300 truncate max-w-[130px]">
                        {track.genre}
                      </span>
                    )}
                  </div>
                </div>

                {/* 30s Preview + Use / Send Controls */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {track.previewUrl && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        togglePlay(track, trackContextId);
                      }}
                      aria-label={isThisPlaying ? `Pause ${track.title}` : `Preview ${track.title}`}
                      title={isThisPlaying ? 'Pause preview' : '30s Preview'}
                      className={`w-9 h-9 rounded-xl flex items-center justify-center active:scale-95 transition-all ${
                        isDrawer
                          ? 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm'
                          : isThisPlaying
                          ? 'bg-violet-600 text-white shadow-sm shadow-violet-950/50'
                          : 'bg-white/10 hover:bg-white/20 text-zinc-200'
                      }`}
                    >
                      {isThisPlaying ? (
                        <Pause className="w-4 h-4 fill-white" />
                      ) : (
                        <Play className="w-4 h-4 fill-white ml-0.5" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect(track);
                    }}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-bold shrink-0 flex items-center gap-1 active:scale-95 transition-all ${
                      isDrawer
                        ? 'bg-violet-600/30 hover:bg-violet-600 text-white border border-violet-500/30'
                        : isSelected
                        ? 'bg-white text-black'
                        : 'bg-white/10 hover:bg-violet-600 text-white'
                    }`}
                  >
                    {isDrawer ? (
                      <>
                        <Send className="w-3 h-3" />
                        <span>Send</span>
                      </>
                    ) : isSelected ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Selected</span>
                      </>
                    ) : (
                      <span>Use</span>
                    )}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
});

interface MusicPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (track: MusicTrack) => void;
  title?: string;
  selectedTrackId?: string | null;
  zIndexClass?: string;
}

export function MusicPickerModal({
  isOpen,
  onClose,
  onSelect,
  title = 'Pick a Song',
  selectedTrackId,
  zIndexClass = 'z-[110]',
}: MusicPickerModalProps) {
  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className={`fixed inset-0 ${zIndexClass} bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-[84dvh] sm:h-[76dvh] bg-[#12131C] border border-white/10 rounded-t-[2.5rem] sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 flex flex-col shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-2.5 shrink-0" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
          <div className="flex items-center gap-2.5 text-sm font-bold text-white">
            <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center shadow-sm">
              <Music2 className="w-4 h-4 text-white" />
            </span>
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
            variant="modal"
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
