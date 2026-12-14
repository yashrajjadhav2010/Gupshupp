import React, { useEffect, useState } from 'react';
import {
  Disc3,
  Link2,
  ListMusic,
  Loader2,
  Play,
  Plus,
  Radio,
  Search,
  Share2,
  Sparkles,
  Square,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  extractYouTubeVideoId,
  fetchYouTubeSearchStatus,
  lookupYouTubeTrackById,
  searchYouTubeTracks,
  STARTER_JAM_TRACKS,
  YouTubeLookupResult,
} from '../../lib/musicJam';
import { MusicJamSession, UserProfile } from '../../types';
import { getUserAvatarFallback } from '../../services/avatarService';
import { preloadYouTubeIframeApi } from './MusicJamBar';

interface MusicJamPickerModalProps {
  isOpen: boolean;
  initialTab?: 'add' | 'queue';
  jamSession: MusicJamSession | null;
  usersById: Record<string, UserProfile>;
  onClose: () => void;
  onPlayNow: (track: YouTubeLookupResult) => Promise<void>;
  onEnqueue: (track: YouTubeLookupResult) => Promise<void>;
  onPlayFromQueue: (trackId: string) => Promise<void>;
  onRemoveFromQueue: (trackId: string) => Promise<void>;
  onEndJam: () => Promise<void>;
  onShareToChat?: (track: YouTubeLookupResult) => Promise<void>;
}

export function MusicJamPickerModal({
  isOpen,
  initialTab = 'add',
  jamSession,
  usersById,
  onClose,
  onPlayNow,
  onEnqueue,
  onPlayFromQueue,
  onRemoveFromQueue,
  onEndJam,
  onShareToChat,
}: MusicJamPickerModalProps) {
  const [tab, setTab] = useState<'add' | 'queue'>(initialTab);
  const [linkInput, setLinkInput] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkError, setLinkError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<YouTubeLookupResult[]>([]);
  const [searchConfigured, setSearchConfigured] = useState<boolean | null>(null);
  const [searchMessage, setSearchMessage] = useState('');

  const [busyVideoId, setBusyVideoId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setLinkError('');
    setSearchMessage('');
    preloadYouTubeIframeApi();
    let cancelled = false;
    fetchYouTubeSearchStatus().then((ok) => {
      if (!cancelled) setSearchConfigured(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const handleLinkSubmit = async (mode: 'play' | 'queue') => {
    const videoId = extractYouTubeVideoId(linkInput);
    if (!videoId) {
      setLinkError('Paste a valid YouTube link (youtube.com, youtu.be, or YouTube Music).');
      return;
    }
    setLinkError('');
    setLinkLoading(true);
    try {
      const track = await lookupYouTubeTrackById(videoId);
      if (!track) {
        setLinkError('Could not load that YouTube track.');
        return;
      }
      if (mode === 'play') {
        await onPlayNow(track);
        setLinkInput('');
        onClose();
      } else {
        await onEnqueue(track);
        setLinkInput('');
      }
    } finally {
      setLinkLoading(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;

    // Convenience: if the user pasted a YouTube URL into the search bar, load it directly!
    const pastedId = extractYouTubeVideoId(q);
    if (pastedId) {
      setSearchLoading(true);
      setSearchMessage('');
      try {
        const track = await lookupYouTubeTrackById(pastedId);
        if (track) {
          setSearchResults([track]);
        }
      } finally {
        setSearchLoading(false);
      }
      return;
    }

    setSearchLoading(true);
    setSearchMessage('');
    try {
      const res = await searchYouTubeTracks(q);
      setSearchConfigured(res.configured);
      setSearchResults(res.items);
      if (res.error) {
        setSearchMessage(res.error);
      } else if (!res.configured) {
        setSearchMessage(
          'YouTube search key is not active yet. Add YOUTUBE_API_KEY in Secrets and refresh, or paste any YouTube link above.'
        );
      } else if (res.items.length === 0) {
        setSearchMessage('No embeddable YouTube tracks found for that search.');
      }
    } catch {
      setSearchMessage('Could not search YouTube right now. Try pasting a YouTube link above.');
    } finally {
      setSearchLoading(false);
    }
  };

  const handleSelectTrack = async (track: YouTubeLookupResult, mode: 'play' | 'queue') => {
    setBusyVideoId(`${track.videoId}:${mode}`);
    try {
      if (mode === 'play') {
        await onPlayNow(track);
        onClose();
      } else {
        await onEnqueue(track);
      }
    } finally {
      setBusyVideoId(null);
    }
  };

  const queueCount = jamSession?.queue?.length || 0;
  const listenerProfiles = (jamSession?.listeners || [])
    .map((id) => usersById[id])
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[88dvh] bg-[#0e1018] border border-white/10 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-fuchsia-600/25 shrink-0">
              <Radio className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white tracking-tight truncate">
                Music Jam
              </h3>
              <p className="text-xs text-zinc-400 truncate">
                Listen &amp; watch together — minimize to round orb anytime
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Music Jam picker"
            className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('add')}
            className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              tab === 'add'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white shadow-md shadow-fuchsia-600/20'
                : 'bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Add Song</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('queue')}
            className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              tab === 'queue'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white shadow-md shadow-fuchsia-600/20'
                : 'bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>Queue</span>
            {queueCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-black/30 text-[10px] font-mono-num">
                {queueCount}
              </span>
            )}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-5">
          {tab === 'add' ? (
            <>
              {/* Zero-Quota Direct YouTube Link Paste */}
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-200">
                    <Link2 className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Paste YouTube Link</span>
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                    Free · Instant
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={linkInput}
                    onChange={(e) => {
                      setLinkInput(e.target.value);
                      if (linkError) setLinkError('');
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleLinkSubmit(jamSession?.currentTrack ? 'queue' : 'play');
                      }
                    }}
                    placeholder="https://youtu.be/... or YouTube Music link"
                    className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500/60"
                  />
                  <button
                    type="button"
                    disabled={linkLoading || !linkInput.trim()}
                    onClick={() => void handleLinkSubmit('play')}
                    className="min-h-[40px] px-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white text-xs font-semibold flex items-center gap-1 hover:brightness-110 disabled:opacity-40 transition-all shrink-0"
                  >
                    {linkLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current" />
                    )}
                    <span>Play</span>
                  </button>
                  {jamSession?.currentTrack && (
                    <button
                      type="button"
                      disabled={linkLoading || !linkInput.trim()}
                      onClick={() => void handleLinkSubmit('queue')}
                      title="Add to Up Next Queue"
                      className="min-h-[40px] px-2.5 rounded-xl bg-white/10 text-zinc-200 hover:bg-white/15 text-xs font-semibold flex items-center gap-1 disabled:opacity-40 transition-all shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Queue</span>
                    </button>
                  )}
                </div>
                {linkError && <p className="text-[11px] text-rose-400">{linkError}</p>}
              </div>

              {/* YouTube Search */}
              <div className="space-y-2.5">
                <form onSubmit={handleSearch} className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search YouTube songs, lo-fi, Bollywood, chill..."
                      className="w-full h-10 pl-9 pr-3 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500/60"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searchLoading || !searchQuery.trim()}
                    className="min-h-[40px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 transition-colors shrink-0"
                  >
                    {searchLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    <span>Search</span>
                  </button>
                </form>

                {searchConfigured === false && !searchMessage && (
                  <p className="text-[11px] text-zinc-400 leading-relaxed px-1">
                    Add <span className="text-zinc-200 font-mono-num">YOUTUBE_API_KEY</span> in app
                    Secrets to unlock keyword search — pasting any YouTube link or picking a vibe
                    below works right now for free.
                  </p>
                )}

                {searchMessage && (
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/20 px-3 py-2 text-[11px] text-amber-200">
                    {searchMessage}
                  </div>
                )}

                {searchResults.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Search Results
                    </div>
                    {searchResults.map((track) => (
                      <TrackRow
                        key={track.videoId}
                        track={track}
                        hasActiveTrack={Boolean(jamSession?.currentTrack)}
                        busyVideoId={busyVideoId}
                        onPlay={() => void handleSelectTrack(track, 'play')}
                        onQueue={() => void handleSelectTrack(track, 'queue')}
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Starter Vibes */}
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                  <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                  <span>Instant Vibes (1-Tap Start)</span>
                </div>
                <div className="space-y-2">
                  {STARTER_JAM_TRACKS.map((track) => (
                    <TrackRow
                      key={track.videoId}
                      track={track}
                      hasActiveTrack={Boolean(jamSession?.currentTrack)}
                      busyVideoId={busyVideoId}
                      onPlay={() => void handleSelectTrack(track, 'play')}
                      onQueue={() => void handleSelectTrack(track, 'queue')}
                    />
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Now Playing */}
              {jamSession?.currentTrack ? (
                <div className="rounded-2xl bg-gradient-to-br from-violet-600/15 via-fuchsia-500/10 to-transparent border border-violet-500/25 p-3.5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fuchsia-300">
                      <Disc3
                        className={`w-3.5 h-3.5 ${jamSession.isPlaying ? 'animate-spin-slow' : ''}`}
                      />
                      <span>{jamSession.isPlaying ? 'Now Jamming' : 'Paused'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {onShareToChat && jamSession.currentTrack && (
                        <button
                          type="button"
                          onClick={async () => {
                            if (!jamSession.currentTrack) return;
                            await onShareToChat(jamSession.currentTrack);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 text-fuchsia-200 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                        >
                          <Share2 className="w-3 h-3" />
                          <span>Share Card</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await onEndJam();
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>End Jam</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <img
                      src={jamSession.currentTrack.thumbnail}
                      alt={jamSession.currentTrack.title}
                      className="w-16 h-11 rounded-xl object-cover bg-black shrink-0 border border-white/10"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate">
                        {jamSession.currentTrack.title}
                      </p>
                      <p className="text-xs text-zinc-400 truncate">
                        {jamSession.currentTrack.channel} · added by{' '}
                        {usersById[jamSession.currentTrack.addedById]?.display_name || 'Friend'}
                      </p>
                    </div>
                  </div>

                  {/* Listeners */}
                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                      <Users className="w-3.5 h-3.5 text-violet-400" />
                      <span>
                        {listenerProfiles.length}{' '}
                        {listenerProfiles.length === 1 ? 'listener' : 'listeners'} tuned in
                      </span>
                    </div>
                    <div className="flex items-center -space-x-2">
                      {listenerProfiles.slice(0, 5).map((u) => (
                        <img
                          key={u.id}
                          src={u.avatar_url || getUserAvatarFallback(u.display_name || u.id)}
                          alt={u.display_name}
                          title={u.display_name}
                          className="w-6 h-6 rounded-full object-cover ring-2 ring-[#0e1018]"
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-6 text-center space-y-2">
                  <Radio className="w-7 h-7 text-zinc-500 mx-auto" />
                  <p className="text-sm font-semibold text-zinc-200">No Music Jam running yet</p>
                  <p className="text-xs text-zinc-400">
                    Switch to Add Song to paste a YouTube link or pick a vibe.
                  </p>
                </div>
              )}

              {/* Up Next Queue */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Up Next ({queueCount})
                  </span>
                  <button
                    type="button"
                    onClick={() => setTab('add')}
                    className="text-xs font-semibold text-fuchsia-400 hover:text-fuchsia-300 flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Track</span>
                  </button>
                </div>

                {queueCount === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 py-6 px-4 text-center text-xs text-zinc-500">
                    Queue is empty — friends can add songs together while chatting.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {jamSession?.queue.map((track, idx) => (
                      <div
                        key={track.id}
                        className="flex items-center gap-2.5 p-2 rounded-2xl bg-white/[0.03] border border-white/10"
                      >
                        <span className="w-5 text-center text-[11px] font-mono-num text-zinc-500 shrink-0">
                          {idx + 1}
                        </span>
                        <img
                          src={track.thumbnail}
                          alt={track.title}
                          className="w-12 h-9 rounded-lg object-cover bg-black shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-white truncate">{track.title}</p>
                          <p className="text-[11px] text-zinc-400 truncate">
                            {track.channel} · {usersById[track.addedById]?.display_name || 'Friend'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onPlayFromQueue(track.id)}
                          title="Play Now"
                          aria-label={`Play ${track.title} now`}
                          className="min-w-[34px] min-h-[34px] rounded-lg bg-white/10 hover:bg-violet-500/30 text-white flex items-center justify-center transition-colors shrink-0"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void onRemoveFromQueue(track.id)}
                          title="Remove from queue"
                          aria-label={`Remove ${track.title}`}
                          className="min-w-[34px] min-h-[34px] rounded-lg hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 flex items-center justify-center transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function TrackRow({
  track,
  hasActiveTrack,
  busyVideoId,
  onPlay,
  onQueue,
}: {
  track: YouTubeLookupResult;
  hasActiveTrack: boolean;
  busyVideoId: string | null;
  onPlay: () => void;
  onQueue: () => void;
}) {
  const isPlayingBusy = busyVideoId === `${track.videoId}:play`;
  const isQueueBusy = busyVideoId === `${track.videoId}:queue`;

  return (
    <div className="flex items-center gap-2.5 p-2 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 transition-colors">
      <img
        src={track.thumbnail}
        alt={track.title}
        className="w-14 h-10 rounded-xl object-cover bg-black shrink-0 border border-white/10"
      />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-white truncate">{track.title}</p>
        <p className="text-[11px] text-zinc-400 truncate">{track.channel}</p>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {hasActiveTrack && (
          <button
            type="button"
            disabled={Boolean(busyVideoId)}
            onClick={onQueue}
            title="Add to Up Next"
            className="min-h-[34px] px-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-zinc-200 text-[11px] font-semibold flex items-center gap-1 disabled:opacity-40 transition-colors"
          >
            {isQueueBusy ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Plus className="w-3 h-3" />
            )}
            <span>Queue</span>
          </button>
        )}
        <button
          type="button"
          disabled={Boolean(busyVideoId)}
          onClick={onPlay}
          title="Play Now"
          className="min-h-[34px] px-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white text-[11px] font-semibold flex items-center gap-1 hover:brightness-110 disabled:opacity-40 transition-all"
        >
          {isPlayingBusy ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Play className="w-3 h-3 fill-current" />
          )}
          <span>Play</span>
        </button>
      </div>
    </div>
  );
}
