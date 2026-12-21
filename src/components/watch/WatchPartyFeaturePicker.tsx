import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Film,
  Link2,
  Loader2,
  Play,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  extractYouTubeVideoId,
  lookupYouTubeTrackById,
  searchYouTubeTracks,
  YouTubeLookupResult,
} from '../../lib/musicJam';
import {
  DEFAULT_INDIAN_MOVIES,
  formatMovieRuntime,
  WATCH_PARTY_MOVIE_GENRES,
  WatchPartyMovieGenre,
} from '../../lib/watchParty';

export type WatchPartyPickerTab = 'indian' | 'search' | 'link';

const QUICK_YOUTUBE_PROMPTS = [
  'Bollywood Full Movie Official',
  'South Indian Hindi Dubbed Full Movie',
  'Hindi Comedy Full Movie',
  'Latest Indian Movie Trailers',
  'Coke Studio India',
  'Live Match Highlights',
] as const;

interface WatchPartyFeaturePickerProps {
  mode: 'create' | 'room';
  selectedVideoId?: string | null;
  busyVideoId?: string | null;
  disabled?: boolean;
  initialTab?: WatchPartyPickerTab;
  externalSearchRequest?: { query: string; nonce: number } | null;
  onSelectVideo: (video: YouTubeLookupResult) => void | Promise<void>;
  className?: string;
}

export function WatchPartyFeaturePicker({
  mode,
  selectedVideoId = null,
  busyVideoId = null,
  disabled = false,
  initialTab = 'indian',
  externalSearchRequest = null,
  onSelectVideo,
  className = '',
}: WatchPartyFeaturePickerProps) {
  const [activeTab, setActiveTab] = useState<WatchPartyPickerTab>(initialTab);
  const [genre, setGenre] = useState<'All' | WatchPartyMovieGenre>('All');
  const [catalogFilter, setCatalogFilter] = useState('');

  // Live YouTube keyword search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<YouTubeLookupResult[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchConfigured, setSearchConfigured] = useState<boolean>(true);
  const [nextPageToken, setNextPageToken] = useState<string | undefined>(undefined);
  const [prevPageToken, setPrevPageToken] = useState<string | undefined>(undefined);
  const [hasSearched, setHasSearched] = useState(false);

  // Paste link fallback state
  const [linkInput, setLinkInput] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkPreview, setLinkPreview] = useState<YouTubeLookupResult | null>(null);

  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  const filteredIndianMovies = useMemo(() => {
    const q = catalogFilter.trim().toLowerCase();
    return DEFAULT_INDIAN_MOVIES.filter((movie) => {
      if (genre !== 'All' && movie.genre !== genre) return false;
      if (!q) return true;
      return (
        movie.title.toLowerCase().includes(q) ||
        movie.channel.toLowerCase().includes(q) ||
        movie.genre.toLowerCase().includes(q) ||
        String(movie.year).includes(q)
      );
    });
  }, [catalogFilter, genre]);

  const runYouTubeSearch = useCallback(
    async (rawQuery: string, pageToken?: string) => {
      const q = rawQuery.trim();
      if (!q) return;

      // Smart link shortcut if a YouTube link was typed directly into the Search box
      const directId = extractYouTubeVideoId(q);
      if (directId) {
        setSearchLoading(true);
        setSearchError(null);
        setHasSearched(true);
        try {
          const item = await lookupYouTubeTrackById(directId);
          setSearchResults(item ? [item] : []);
          setNextPageToken(undefined);
          setPrevPageToken(undefined);
        } finally {
          setSearchLoading(false);
        }
        return;
      }

      setSearchLoading(true);
      setSearchError(null);
      setHasSearched(true);
      try {
        const res = await searchYouTubeTracks(q, { pageToken, musicOnly: false });
        setSearchConfigured(res.configured);
        setSearchResults(res.items || []);
        setNextPageToken(res.nextPageToken);
        setPrevPageToken(res.prevPageToken);
        if (!res.configured) {
          setSearchError(
            res.error ||
              'YouTube keyword search is unavailable right now — browse Indian Cinema or paste any YouTube link.'
          );
        } else if (res.error) {
          setSearchError(res.error);
        } else if ((res.items || []).length === 0) {
          setSearchError('No embeddable YouTube videos matched that search. Try another title.');
        }
      } catch {
        setSearchError('Could not reach YouTube search right now. Try Indian Cinema or paste a URL.');
      } finally {
        setSearchLoading(false);
      }
    },
    []
  );

  // Sync external search commands coming from WatchPartyRoom's top bar
  useEffect(() => {
    if (!externalSearchRequest || !externalSearchRequest.query.trim()) return;
    setActiveTab('search');
    setSearchQuery(externalSearchRequest.query);
    void runYouTubeSearch(externalSearchRequest.query);
  }, [externalSearchRequest, runYouTubeSearch]);

  // Live link resolution when on Paste Link tab
  useEffect(() => {
    if (activeTab !== 'link') return;
    const raw = linkInput.trim();
    if (!raw) {
      setLinkPreview(null);
      setLinkError(null);
      setLinkLoading(false);
      return;
    }
    const videoId = extractYouTubeVideoId(raw);
    if (!videoId) {
      setLinkPreview(null);
      setLinkError('Enter a valid YouTube link (youtube.com/watch?v=... or youtu.be/...).');
      setLinkLoading(false);
      return;
    }

    let cancelled = false;
    setLinkLoading(true);
    setLinkError(null);
    lookupYouTubeTrackById(videoId)
      .then((res) => {
        if (cancelled) return;
        setLinkPreview(res);
        setLinkLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLinkPreview({
          videoId,
          title: `YouTube Video (${videoId})`,
          channel: 'YouTube',
          thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        });
        setLinkLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, linkInput]);

  const handleTriggerMovie = (item: YouTubeLookupResult) => {
    if (disabled) return;
    void onSelectVideo(item);
  };

  const actionLabel = mode === 'create' ? 'Select' : 'Project';
  const activeLabel = mode === 'create' ? 'Selected' : 'Now Playing';

  return (
    <div className={`space-y-3 ${className}`}>
      {/* Segmented Mode Tabs */}
      <div className="grid grid-cols-3 p-1 rounded-xl bg-[#070508] border border-white/[0.08] gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('indian')}
          className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
            activeTab === 'indian'
              ? 'bg-[#D4AF37] text-[#140E05] font-bold shadow-sm'
              : 'text-[#A89F94] hover:text-[#F7F3EA]'
          }`}
        >
          <Film className="w-3.5 h-3.5 shrink-0" />
          <span>Indian Movies</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('search')}
          className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
            activeTab === 'search'
              ? 'bg-[#D4AF37] text-[#140E05] font-bold shadow-sm'
              : 'text-[#A89F94] hover:text-[#F7F3EA]'
          }`}
        >
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span>YouTube Search</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('link')}
          className={`min-h-[38px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
            activeTab === 'link'
              ? 'bg-[#D4AF37] text-[#140E05] font-bold shadow-sm'
              : 'text-[#A89F94] hover:text-[#F7F3EA]'
          }`}
        >
          <Link2 className="w-3.5 h-3.5 shrink-0" />
          <span>Paste Link</span>
        </button>
      </div>

      {/* TAB 1: Curated Official Indian Movies on YouTube */}
      {activeTab === 'indian' && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#070508] border border-white/[0.06] overflow-x-auto no-scrollbar max-w-full">
              {WATCH_PARTY_MOVIE_GENRES.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenre(g)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    genre === g
                      ? 'bg-[#D4AF37]/20 text-[#F5D061] border border-[#D4AF37]/40'
                      : 'text-[#A89F94] hover:text-[#F7F3EA]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>

            <div className="relative flex-1 min-w-[160px] max-w-xs">
              <Search className="w-3.5 h-3.5 text-[#7D756B] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={catalogFilter}
                onChange={(e) => setCatalogFilter(e.target.value)}
                placeholder="Filter Indian movies..."
                className="w-full min-h-[36px] pl-8 pr-3 py-1.5 rounded-xl bg-[#070508] border border-white/10 focus:border-[#D4AF37]/60 text-xs text-[#F7F3EA] placeholder:text-[#6f675e] focus:outline-none"
              />
            </div>
          </div>

          <div
            className={`space-y-2 overflow-y-auto pr-1 ${
              mode === 'create' ? 'max-h-60' : 'max-h-72'
            }`}
          >
            {filteredIndianMovies.length === 0 ? (
              <div className="text-center py-6 text-xs text-[#8f867b]">
                No curated movies matched that filter — switch to YouTube Search to find any title.
              </div>
            ) : (
              filteredIndianMovies.map((movie) => {
                const isSelected = selectedVideoId === movie.videoId;
                const isBusy = busyVideoId === movie.videoId;
                const thumbFailed = failedThumbIds[movie.videoId];

                return (
                  <div
                    key={movie.videoId}
                    className={`p-2 rounded-xl border flex items-center gap-3 transition-colors ${
                      isSelected
                        ? 'bg-[#D4AF37]/12 border-[#D4AF37]/50'
                        : 'bg-[#070508] border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div className="relative w-24 sm:w-28 aspect-video rounded-lg overflow-hidden bg-[#140d13] shrink-0 border border-white/10">
                      {!thumbFailed ? (
                        <img
                          src={movie.thumbnail}
                          alt={movie.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedThumbIds((prev) => ({ ...prev, [movie.videoId]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#3a0716] to-[#1a130b] flex items-center justify-center">
                          <Film className="w-5 h-5 text-[#D4AF37]/60" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs sm:text-sm font-semibold text-[#F7F3EA] truncate">
                        {movie.title}
                      </div>
                      <div className="text-[11px] text-[#A89F94] truncate flex items-center gap-1.5 font-mono-num tabular-nums">
                        <span>{movie.year}</span>
                        <span aria-hidden="true">·</span>
                        <span>{movie.genre}</span>
                        <span aria-hidden="true">·</span>
                        <span>{movie.durationLabel}</span>
                        <span aria-hidden="true" className="hidden sm:inline">
                          ·
                        </span>
                        <span className="hidden sm:inline truncate font-sans">
                          {movie.channel}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#8E857B] truncate">{movie.tagline}</p>
                    </div>

                    <button
                      type="button"
                      disabled={disabled || isBusy}
                      onClick={() =>
                        handleTriggerMovie({
                          videoId: movie.videoId,
                          title: `${movie.title} (${movie.year})`,
                          channel: movie.channel,
                          thumbnail: movie.thumbnail,
                          durationSec: movie.durationSec,
                          embeddable: true,
                        })
                      }
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all disabled:opacity-45 ${
                        isSelected
                          ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-200'
                          : 'bg-[#D4AF37] hover:bg-[#E5C158] text-[#140E05]'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isSelected ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current" />
                      )}
                      <span>{isSelected ? activeLabel : actionLabel}</span>
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Live YouTube Keyword Search */}
      {activeTab === 'search' && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#7D756B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void runYouTubeSearch(searchQuery);
                  }
                }}
                maxLength={100}
                placeholder="Search any movie, trailer, show, or song on YouTube..."
                className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-xl bg-[#070508] border border-white/10 focus:border-[#D4AF37]/65 text-xs sm:text-sm text-[#F7F3EA] placeholder:text-[#6f675e] focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={searchLoading || !searchQuery.trim()}
              onClick={() => void runYouTubeSearch(searchQuery)}
              className="min-h-[40px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-xs font-bold text-[#140E05] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45"
            >
              {searchLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>Search</span>
            </button>
          </div>

          {/* Quick Starter Searches */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {QUICK_YOUTUBE_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => {
                  setSearchQuery(prompt);
                  void runYouTubeSearch(prompt);
                }}
                className="min-h-[30px] px-2.5 rounded-lg bg-[#070508] hover:bg-[#D4AF37]/15 border border-white/10 hover:border-[#D4AF37]/40 text-[11px] font-medium text-[#D6CFC4] hover:text-[#F5D061] whitespace-nowrap shrink-0 transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          {searchError && (
            <div className="rounded-xl bg-rose-950/50 border border-rose-500/35 px-3 py-2 text-[11px] text-rose-200 flex items-center justify-between gap-2">
              <span>{searchError}</span>
              {!searchConfigured && (
                <button
                  type="button"
                  onClick={() => setActiveTab('indian')}
                  className="text-[#F5D061] font-semibold underline shrink-0"
                >
                  Open Indian Movies
                </button>
              )}
            </div>
          )}

          {!hasSearched && !searchLoading && (
            <div className="rounded-xl bg-[#070508] border border-white/[0.06] px-4 py-5 text-center space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F5D061]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Search YouTube right inside Watch Party</span>
              </div>
              <p className="text-[11px] text-[#8E857B]">
                Type any movie, comedy scene, music video, or sports highlight—no copying links
                required.
              </p>
            </div>
          )}

          {searchLoading && (
            <div className="py-7 flex items-center justify-center gap-2 text-xs text-[#A89F94]">
              <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
              <span>Searching YouTube...</span>
            </div>
          )}

          {!searchLoading && searchResults.length > 0 && (
            <div
              className={`space-y-2 overflow-y-auto pr-1 ${
                mode === 'create' ? 'max-h-60' : 'max-h-72'
              }`}
            >
              {searchResults.map((item) => {
                const isSelected = selectedVideoId === item.videoId;
                const isBusy = busyVideoId === item.videoId;
                const thumbFailed = failedThumbIds[item.videoId];
                const runtime = formatMovieRuntime(item.durationSec);

                return (
                  <div
                    key={item.videoId}
                    className={`p-2 rounded-xl border flex items-center gap-3 transition-colors ${
                      isSelected
                        ? 'bg-[#D4AF37]/12 border-[#D4AF37]/50'
                        : 'bg-[#070508] border-white/[0.08] hover:border-white/20'
                    }`}
                  >
                    <div className="relative w-24 sm:w-28 aspect-video rounded-lg overflow-hidden bg-[#140d13] shrink-0 border border-white/10">
                      {!thumbFailed ? (
                        <img
                          src={item.thumbnail}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedThumbIds((prev) => ({ ...prev, [item.videoId]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#3a0716] to-[#1a130b] flex items-center justify-center">
                          <Film className="w-5 h-5 text-[#D4AF37]/60" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs sm:text-sm font-semibold text-[#F7F3EA] line-clamp-1">
                        {item.title}
                      </div>
                      <div className="text-[11px] text-[#A89F94] truncate flex items-center gap-1.5">
                        <span className="truncate">{item.channel}</span>
                        {runtime && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num tabular-nums text-[#F5D061] shrink-0">
                              {runtime}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={disabled || isBusy}
                      onClick={() => handleTriggerMovie(item)}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all disabled:opacity-45 ${
                        isSelected
                          ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-200'
                          : 'bg-[#D4AF37] hover:bg-[#E5C158] text-[#140E05]'
                      }`}
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isSelected ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current" />
                      )}
                      <span>{isSelected ? activeLabel : actionLabel}</span>
                    </button>
                  </div>
                );
              })}

              {(prevPageToken || nextPageToken) && (
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    disabled={!prevPageToken || searchLoading}
                    onClick={() =>
                      prevPageToken && void runYouTubeSearch(searchQuery, prevPageToken)
                    }
                    className="min-h-[34px] px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-[#F7F3EA] inline-flex items-center gap-1 disabled:opacity-35"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    disabled={!nextPageToken || searchLoading}
                    onClick={() =>
                      nextPageToken && void runYouTubeSearch(searchQuery, nextPageToken)
                    }
                    className="min-h-[34px] px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-[#F7F3EA] inline-flex items-center gap-1 disabled:opacity-35"
                  >
                    <span>Next Results</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Paste Any YouTube URL */}
      {activeTab === 'link' && (
        <div className="space-y-2.5">
          <div className="relative">
            <Link2 className="w-4 h-4 text-[#7D756B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              placeholder="Paste any YouTube link (youtube.com/watch?v=... or youtu.be/...)"
              className="w-full min-h-[42px] pl-10 pr-3.5 py-2 rounded-xl bg-[#070508] border border-white/10 focus:border-[#D4AF37]/65 text-xs sm:text-sm text-[#F7F3EA] placeholder:text-[#6f675e] focus:outline-none"
            />
          </div>

          {linkLoading && (
            <div className="flex items-center gap-2 text-xs text-[#A89F94]">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#D4AF37]" />
              <span>Checking video...</span>
            </div>
          )}

          {linkError && <p className="text-[11px] text-rose-400">{linkError}</p>}

          {linkPreview && (
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-[#070508] border border-[#D4AF37]/35">
              <img
                src={linkPreview.thumbnail}
                alt={linkPreview.title}
                referrerPolicy="no-referrer"
                className="w-20 aspect-video rounded-lg object-cover shrink-0 border border-white/10"
              />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#F7F3EA] truncate">
                  {linkPreview.title}
                </div>
                <div className="text-[11px] text-[#A89F94] truncate">{linkPreview.channel}</div>
              </div>
              <button
                type="button"
                disabled={disabled || busyVideoId === linkPreview.videoId}
                onClick={() => handleTriggerMovie(linkPreview)}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-xs font-bold text-[#140E05] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{actionLabel}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
