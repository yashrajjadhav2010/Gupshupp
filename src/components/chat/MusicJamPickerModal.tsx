import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  Disc3,
  Download,
  Edit3,
  FolderHeart,
  Link2,
  ListMusic,
  ListPlus,
  Loader2,
  Music2,
  Pin,
  Play,
  Plus,
  Radio,
  Repeat,
  Repeat1,
  Search,
  Share2,
  Shuffle,
  Sparkles,
  Square,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  extractYouTubePlaylistId,
  extractYouTubeVideoId,
  fetchYouTubeSearchStatus,
  formatPlaylistDuration,
  getJamPlaylistTheme,
  importYouTubePlaylist,
  JAM_PLAYLIST_THEMES,
  lookupYouTubeTrackById,
  searchYouTubeTracks,
  STARTER_JAM_TRACKS,
  YouTubeLookupResult,
} from '../../lib/musicJam';
import { getUserAvatarFallback } from '../../services/avatarService';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import {
  JamPlaylist,
  JamPlaylistThemeId,
  JamPlaylistTrack,
  MusicJamSession,
  UserProfile,
} from '../../types';
import { preloadYouTubeIframeApi } from './MusicJamBar';

export type JamPickerTab = 'add' | 'playlists' | 'queue';

interface MusicJamPickerModalProps {
  isOpen: boolean;
  initialTab?: JamPickerTab;
  initialSaveTrack?: YouTubeLookupResult | null;
  jamSession: MusicJamSession | null;
  usersById: Record<string, UserProfile>;
  onClose: () => void;
  onPlayNow: (track: YouTubeLookupResult) => Promise<void>;
  onEnqueue: (track: YouTubeLookupResult) => Promise<void>;
  onPlayPlaylist: (tracks: YouTubeLookupResult[], playlistName?: string) => Promise<void>;
  onEnqueuePlaylist: (tracks: YouTubeLookupResult[], playlistName?: string) => Promise<void>;
  onPlayFromQueue: (trackId: string) => Promise<void>;
  onRemoveFromQueue: (trackId: string) => Promise<void>;
  onMoveQueueTrack: (trackId: string, direction: 'up' | 'down') => Promise<void>;
  onShuffleQueue: () => Promise<void>;
  onCycleLoopMode: () => Promise<void>;
  onEndJam: () => Promise<void>;
  onShareToChat?: (track: YouTubeLookupResult) => Promise<void>;
  onSharePlaylistToChat?: (playlist: JamPlaylist) => Promise<void>;
}

function shuffleTracks<T>(list: T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function PlaylistCover({
  tracks,
  name,
  themeId,
  sizeClass = 'w-12 h-12',
}: {
  tracks: Pick<JamPlaylistTrack, 'thumbnail' | 'title'>[];
  name: string;
  themeId?: JamPlaylistThemeId;
  sizeClass?: string;
}) {
  const theme = getJamPlaylistTheme(themeId);
  if (tracks.length >= 4) {
    return (
      <div
        className={`${sizeClass} rounded-xl overflow-hidden grid grid-cols-2 grid-rows-2 gap-[1px] bg-black border border-white/10 shrink-0`}
      >
        {tracks.slice(0, 4).map((t, i) => (
          <img
            key={`${t.title}-${i}`}
            src={t.thumbnail}
            alt={t.title}
            className="w-full h-full object-cover"
          />
        ))}
      </div>
    );
  }
  if (tracks[0]?.thumbnail) {
    return (
      <img
        src={tracks[0].thumbnail}
        alt={name}
        className={`${sizeClass} rounded-xl object-cover bg-black border border-white/10 shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${sizeClass} rounded-xl bg-gradient-to-br ${theme.gradient} bg-opacity-30 border border-white/15 flex items-center justify-center shrink-0`}
    >
      <Music2 className="w-5 h-5 text-white drop-shadow" />
    </div>
  );
}

export function MusicJamPickerModal({
  isOpen,
  initialTab = 'add',
  initialSaveTrack = null,
  jamSession,
  usersById,
  onClose,
  onPlayNow,
  onEnqueue,
  onPlayPlaylist,
  onEnqueuePlaylist,
  onPlayFromQueue,
  onRemoveFromQueue,
  onMoveQueueTrack,
  onShuffleQueue,
  onCycleLoopMode,
  onEndJam,
  onShareToChat,
  onSharePlaylistToChat,
}: MusicJamPickerModalProps) {
  const {
    jamPlaylists,
    createJamPlaylist,
    updateJamPlaylistMeta,
    deleteJamPlaylist,
    duplicateJamPlaylist,
    addTrackToJamPlaylist,
    removeTrackFromJamPlaylist,
    reorderTrackInJamPlaylist,
    toggleTrackInJamPlaylist,
    markJamPlaylistPlayed,
  } = useApp();

  const [tab, setTab] = useState<JamPickerTab>(initialTab);
  const [linkInput, setLinkInput] = useState('');
  const [linkLoading, setLinkLoading] = useState(false);
  const [linkError, setLinkError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<YouTubeLookupResult[]>([]);
  const [searchConfigured, setSearchConfigured] = useState<boolean | null>(null);
  const [searchMessage, setSearchMessage] = useState('');
  const [busyVideoId, setBusyVideoId] = useState<string | null>(null);

  // Playlist management state
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [playlistSearch, setPlaylistSearch] = useState('');
  const [trackFilter, setTrackFilter] = useState('');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('');
  const [newPlaylistTheme, setNewPlaylistTheme] = useState<JamPlaylistThemeId>('violet');
  const [showCreateBox, setShowCreateBox] = useState(false);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);

  // Import YouTube playlist URL state
  const [showImportBox, setShowImportBox] = useState(false);
  const [importUrl, setImportUrl] = useState('');
  const [importLoading, setImportLoading] = useState(false);
  const [importError, setImportError] = useState('');

  // Playlist Detail edit & add link state
  const [playlistLinkInput, setPlaylistLinkInput] = useState('');
  const [playlistLinkLoading, setPlaylistLinkLoading] = useState(false);
  const [playlistLinkError, setPlaylistLinkError] = useState('');
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [editingPlaylistName, setEditingPlaylistName] = useState('');
  const [editingPlaylistDesc, setEditingPlaylistDesc] = useState('');
  const [editingPlaylistTheme, setEditingPlaylistTheme] = useState<JamPlaylistThemeId>('violet');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyPlaylistAction, setBusyPlaylistAction] = useState<string | null>(null);

  // Save-to-playlist inline sheet state
  const [saveTargetTrack, setSaveTargetTrack] = useState<YouTubeLookupResult | null>(null);
  const [quickPlaylistName, setQuickPlaylistName] = useState('');
  const [savingQuickPlaylist, setSavingQuickPlaylist] = useState(false);
  const [saveSessionModalOpen, setSaveSessionModalOpen] = useState(false);
  const [sessionPlaylistName, setSessionPlaylistName] = useState('');
  const [statusToast, setStatusToast] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setTab(initialTab);
    setLinkError('');
    setSearchMessage('');
    setPlaylistLinkError('');
    setImportError('');
    setConfirmDeleteId(null);
    setEditingPlaylistId(null);
    setSaveSessionModalOpen(false);
    setSaveTargetTrack(initialSaveTrack || null);
    preloadYouTubeIframeApi();
    let cancelled = false;
    fetchYouTubeSearchStatus().then((ok) => {
      if (!cancelled) setSearchConfigured(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [isOpen, initialTab, initialSaveTrack]);

  useEffect(() => {
    if (!statusToast) return;
    const t = window.setTimeout(() => setStatusToast(''), 2600);
    return () => window.clearTimeout(t);
  }, [statusToast]);

  const savedVideoIds = useMemo(() => {
    const set = new Set<string>();
    for (const pl of jamPlaylists) {
      for (const tr of pl.tracks) {
        set.add(tr.videoId);
      }
    }
    return set;
  }, [jamPlaylists]);

  const sortedFilteredPlaylists = useMemo(() => {
    const q = playlistSearch.trim().toLowerCase();
    const list = jamPlaylists.filter((pl) => {
      if (!q) return true;
      return (
        pl.name.toLowerCase().includes(q) ||
        (pl.description || '').toLowerCase().includes(q) ||
        pl.tracks.some(
          (t) => t.title.toLowerCase().includes(q) || t.channel.toLowerCase().includes(q)
        )
      );
    });
    return [...list].sort((a, b) => {
      if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
      return Date.parse(b.updatedAt || b.createdAt) - Date.parse(a.updatedAt || a.createdAt);
    });
  }, [jamPlaylists, playlistSearch]);

  const selectedPlaylist: JamPlaylist | null = useMemo(
    () => jamPlaylists.find((pl) => pl.id === selectedPlaylistId) || null,
    [jamPlaylists, selectedPlaylistId]
  );

  const visibleDetailTracks = useMemo(() => {
    if (!selectedPlaylist) return [];
    const q = trackFilter.trim().toLowerCase();
    if (!q) return selectedPlaylist.tracks;
    return selectedPlaylist.tracks.filter(
      (t) => t.title.toLowerCase().includes(q) || t.channel.toLowerCase().includes(q)
    );
  }, [selectedPlaylist, trackFilter]);

  if (!isOpen) return null;

  const showNotice = (msg: string) => {
    setStatusToast(msg);
  };

  const handleLinkSubmit = async (mode: 'play' | 'queue' | 'save') => {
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
      } else if (mode === 'queue') {
        await onEnqueue(track);
        setLinkInput('');
        showNotice(`Added "${track.title}" to queue`);
      } else {
        setSaveTargetTrack(track);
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

    const pastedId = extractYouTubeVideoId(q);
    if (pastedId) {
      setSearchLoading(true);
      setSearchMessage('');
      try {
        const track = await lookupYouTubeTrackById(pastedId);
        if (track) setSearchResults([track]);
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
        showNotice(`Queued "${track.title}"`);
      }
    } finally {
      setBusyVideoId(null);
    }
  };

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPlaylistName.trim();
    if (!name || creatingPlaylist) return;
    if (containsRestrictedEmoji(name) || containsRestrictedEmoji(newPlaylistDesc)) {
      notifyRestrictedEmoji();
      return;
    }
    setCreatingPlaylist(true);
    try {
      const created = await createJamPlaylist(name, undefined, {
        description: newPlaylistDesc,
        themeId: newPlaylistTheme,
      });
      if (created) {
        setNewPlaylistName('');
        setNewPlaylistDesc('');
        setShowCreateBox(false);
        setSelectedPlaylistId(created.id);
        setTrackFilter('');
        showNotice(`Created "${created.name}"`);
      }
    } finally {
      setCreatingPlaylist(false);
    }
  };

  const handleImportYouTubePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importUrl.trim() || importLoading) return;
    setImportError('');
    setImportLoading(true);
    try {
      const result = await importYouTubePlaylist(importUrl);
      if (result.error || result.items.length === 0) {
        setImportError(result.error || 'No playable songs found in that YouTube playlist.');
        return;
      }
      const created = await createJamPlaylist(result.title || 'Imported Playlist', result.items, {
        description: `Imported from YouTube (${result.items.length} songs)`,
        themeId: 'sunset',
      });
      if (created) {
        setImportUrl('');
        setShowImportBox(false);
        setSelectedPlaylistId(created.id);
        showNotice(`Imported ${created.tracks.length} songs into "${created.name}"`);
      }
    } finally {
      setImportLoading(false);
    }
  };

  const handleAddLinkToSelectedPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlaylist) return;
    const raw = playlistLinkInput.trim();
    if (!raw) return;

    // Support pasting EITHER a single YouTube video OR a YouTube playlist URL right inside the playlist!
    const plId = extractYouTubePlaylistId(raw);
    const videoId = extractYouTubeVideoId(raw);
    if (!videoId && !plId) {
      setPlaylistLinkError('Paste a YouTube song or playlist URL.');
      return;
    }

    setPlaylistLinkError('');
    setPlaylistLinkLoading(true);
    try {
      if (plId && !videoId) {
        const res = await importYouTubePlaylist(raw);
        if (res.error || res.items.length === 0) {
          setPlaylistLinkError(res.error || 'Could not import that playlist.');
          return;
        }
        let addedCount = 0;
        for (const item of res.items) {
          const ok = await addTrackToJamPlaylist(selectedPlaylist.id, item);
          if (ok) addedCount += 1;
        }
        setPlaylistLinkInput('');
        showNotice(`Added ${addedCount} song(s) to "${selectedPlaylist.name}"`);
        return;
      }

      if (videoId) {
        const track = await lookupYouTubeTrackById(videoId);
        if (!track) {
          setPlaylistLinkError('Could not load that YouTube track.');
          return;
        }
        const added = await addTrackToJamPlaylist(selectedPlaylist.id, track);
        setPlaylistLinkInput('');
        showNotice(
          added
            ? `Saved "${track.title}" to ${selectedPlaylist.name}`
            : 'Song is already in this playlist'
        );
      }
    } finally {
      setPlaylistLinkLoading(false);
    }
  };

  const handleCreateAndSaveQuick = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveTargetTrack || !quickPlaylistName.trim() || savingQuickPlaylist) return;
    if (containsRestrictedEmoji(quickPlaylistName)) {
      notifyRestrictedEmoji();
      return;
    }
    setSavingQuickPlaylist(true);
    try {
      const created = await createJamPlaylist(quickPlaylistName, [saveTargetTrack]);
      if (created) {
        setQuickPlaylistName('');
        showNotice(`Saved to "${created.name}"`);
        setSaveTargetTrack(null);
      }
    } finally {
      setSavingQuickPlaylist(false);
    }
  };

  const handlePlayWholePlaylist = async (pl: JamPlaylist, shuffled = false) => {
    if (pl.tracks.length === 0) return;
    setBusyPlaylistAction(`${pl.id}:${shuffled ? 'shuffle' : 'play'}`);
    try {
      const tracksToPlay = shuffled ? shuffleTracks(pl.tracks) : pl.tracks;
      await onPlayPlaylist(tracksToPlay, shuffled ? `${pl.name} (Shuffled)` : pl.name);
      void markJamPlaylistPlayed(pl.id);
      onClose();
    } finally {
      setBusyPlaylistAction(null);
    }
  };

  const handleQueueWholePlaylist = async (pl: JamPlaylist) => {
    if (pl.tracks.length === 0) return;
    setBusyPlaylistAction(`${pl.id}:queue`);
    try {
      await onEnqueuePlaylist(pl.tracks, pl.name);
      showNotice(`Added "${pl.name}" to Jam`);
    } finally {
      setBusyPlaylistAction(null);
    }
  };

  const handleSaveSessionAsPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = sessionPlaylistName.trim();
    if (!name || !jamSession?.currentTrack) return;
    if (containsRestrictedEmoji(name)) {
      notifyRestrictedEmoji();
      return;
    }
    const allTracks: YouTubeLookupResult[] = [
      jamSession.currentTrack,
      ...(jamSession.queue || []),
    ].map((t) => ({
      videoId: t.videoId,
      title: t.title,
      channel: t.channel,
      thumbnail: t.thumbnail,
    }));
    const created = await createJamPlaylist(name, allTracks);
    if (created) {
      setSessionPlaylistName('');
      setSaveSessionModalOpen(false);
      setSelectedPlaylistId(created.id);
      setTab('playlists');
      showNotice(`Saved ${created.tracks.length} song(s) to "${created.name}"`);
    }
  };

  const queueCount = jamSession?.queue?.length || 0;
  const loopMode = jamSession?.loopMode || 'off';
  const listenerProfiles = (jamSession?.listeners || [])
    .map((id) => usersById[id])
    .filter(Boolean);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full sm:max-w-lg max-h-[90dvh] bg-[#0e1018] border border-white/10 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-fuchsia-600/25 shrink-0">
              <Radio className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white tracking-tight truncate">Music Jam</h3>
              <p className="text-xs text-zinc-400 truncate">
                Sync songs, import YouTube playlists &amp; share mixes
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

        {/* Status Feedback Toast */}
        {statusToast && (
          <div className="mx-5 mt-2.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-semibold text-emerald-200 flex items-center gap-1.5">
            <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span className="truncate">{statusToast}</span>
          </div>
        )}

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 flex items-center gap-1.5">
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
            onClick={() => setTab('playlists')}
            className={`flex-1 min-h-[40px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
              tab === 'playlists'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white shadow-md shadow-fuchsia-600/20'
                : 'bg-white/5 text-zinc-400 hover:text-white hover:bg-white/10'
            }`}
          >
            <FolderHeart className="w-3.5 h-3.5" />
            <span>Playlists</span>
            {jamPlaylists.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-black/30 text-[10px] font-mono-num">
                {jamPlaylists.length}
              </span>
            )}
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
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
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
                    className="flex-1 min-w-[160px] h-10 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500/60"
                  />
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={linkLoading || !linkInput.trim()}
                      onClick={() => void handleLinkSubmit('save')}
                      title="Save link to a Playlist"
                      aria-label="Save link to playlist"
                      className="min-h-[40px] px-2.5 rounded-xl bg-white/10 text-zinc-200 hover:bg-violet-500/25 hover:text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-40 transition-all"
                    >
                      <BookmarkPlus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Save</span>
                    </button>
                    {jamSession?.currentTrack && (
                      <button
                        type="button"
                        disabled={linkLoading || !linkInput.trim()}
                        onClick={() => void handleLinkSubmit('queue')}
                        title="Add to Up Next Queue"
                        className="min-h-[40px] px-2.5 rounded-xl bg-white/10 text-zinc-200 hover:bg-white/15 text-xs font-semibold flex items-center gap-1 disabled:opacity-40 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Queue</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={linkLoading || !linkInput.trim()}
                      onClick={() => void handleLinkSubmit('play')}
                      className="min-h-[40px] px-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white text-xs font-semibold flex items-center gap-1 hover:brightness-110 disabled:opacity-40 transition-all"
                    >
                      {linkLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5 fill-current" />
                      )}
                      <span>Play</span>
                    </button>
                  </div>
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
                    Secrets to unlock keyword search — pasting any YouTube link or importing a
                    playlist works right now for free.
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
                        isSaved={savedVideoIds.has(track.videoId)}
                        busyVideoId={busyVideoId}
                        onPlay={() => void handleSelectTrack(track, 'play')}
                        onQueue={() => void handleSelectTrack(track, 'queue')}
                        onSaveToPlaylist={() => setSaveTargetTrack(track)}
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
                      isSaved={savedVideoIds.has(track.videoId)}
                      busyVideoId={busyVideoId}
                      onPlay={() => void handleSelectTrack(track, 'play')}
                      onQueue={() => void handleSelectTrack(track, 'queue')}
                      onSaveToPlaylist={() => setSaveTargetTrack(track)}
                    />
                  ))}
                </div>
              </div>
            </>
          ) : tab === 'playlists' ? (
            selectedPlaylist ? (
              /* Playlist Detail View */
              (() => {
                const plTheme = getJamPlaylistTheme(selectedPlaylist.themeId);
                const durationLabel = formatPlaylistDuration(selectedPlaylist.tracks);
                return (
                  <div className="space-y-4">
                    {/* Top Action Header */}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPlaylistId(null);
                          setEditingPlaylistId(null);
                          setConfirmDeleteId(null);
                          setPlaylistLinkError('');
                          setTrackFilter('');
                        }}
                        className="min-h-[34px] px-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-300 hover:text-white flex items-center gap-1.5 transition-colors"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        <span>All Playlists</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            void updateJamPlaylistMeta(selectedPlaylist.id, {
                              pinned: !selectedPlaylist.pinned,
                            });
                            showNotice(
                              selectedPlaylist.pinned ? 'Unpinned playlist' : 'Pinned to top'
                            );
                          }}
                          title={selectedPlaylist.pinned ? 'Unpin playlist' : 'Pin to top'}
                          aria-label="Pin playlist"
                          className={`min-w-[34px] min-h-[34px] rounded-xl flex items-center justify-center transition-colors ${
                            selectedPlaylist.pinned
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                              : 'bg-white/5 hover:bg-white/10 text-zinc-300'
                          }`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            const copy = await duplicateJamPlaylist(selectedPlaylist.id);
                            if (copy) {
                              setSelectedPlaylistId(copy.id);
                              showNotice(`Duplicated as "${copy.name}"`);
                            }
                          }}
                          title="Duplicate playlist"
                          aria-label="Duplicate playlist"
                          className="min-w-[34px] min-h-[34px] rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white flex items-center justify-center transition-colors"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (editingPlaylistId === selectedPlaylist.id) {
                              setEditingPlaylistId(null);
                            } else {
                              setEditingPlaylistId(selectedPlaylist.id);
                              setEditingPlaylistName(selectedPlaylist.name);
                              setEditingPlaylistDesc(selectedPlaylist.description || '');
                              setEditingPlaylistTheme(selectedPlaylist.themeId || 'violet');
                              setConfirmDeleteId(null);
                            }
                          }}
                          title="Edit details & mood theme"
                          aria-label="Edit playlist details"
                          className={`min-w-[34px] min-h-[34px] rounded-xl flex items-center justify-center transition-colors ${
                            editingPlaylistId === selectedPlaylist.id
                              ? 'bg-fuchsia-500/25 text-fuchsia-200'
                              : 'bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white'
                          }`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        {confirmDeleteId === selectedPlaylist.id ? (
                          <div className="flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              onClick={async () => {
                                const id = selectedPlaylist.id;
                                await deleteJamPlaylist(id);
                                setConfirmDeleteId(null);
                                setSelectedPlaylistId(null);
                                showNotice('Playlist deleted');
                              }}
                              className="px-2.5 py-1.5 rounded-xl bg-rose-500 text-white text-[11px] font-bold hover:bg-rose-400 transition-colors"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded-xl bg-white/10 text-zinc-300 text-[11px] font-semibold"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(selectedPlaylist.id)}
                            title="Delete playlist"
                            aria-label="Delete playlist"
                            className="min-w-[34px] min-h-[34px] rounded-xl bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Playlist Hero Card */}
                    <div
                      className={`rounded-2xl bg-gradient-to-br ${plTheme.cardGradient} border ${plTheme.border} p-3.5 space-y-3`}
                    >
                      <div className="flex items-start gap-3">
                        <PlaylistCover
                          tracks={selectedPlaylist.tracks}
                          name={selectedPlaylist.name}
                          themeId={selectedPlaylist.themeId}
                          sizeClass="w-16 h-16"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <h4 className="text-sm font-bold text-white truncate">
                            {selectedPlaylist.name}
                          </h4>
                          {selectedPlaylist.description && (
                            <p className="text-[11px] text-zinc-300 line-clamp-2">
                              {selectedPlaylist.description}
                            </p>
                          )}
                          <p className="text-[11px] text-zinc-400">
                            {selectedPlaylist.tracks.length}{' '}
                            {selectedPlaylist.tracks.length === 1 ? 'song' : 'songs'}
                            {durationLabel ? ` · ${durationLabel}` : ''}
                            {selectedPlaylist.playCount && selectedPlaylist.playCount > 0
                              ? ` · Played ${selectedPlaylist.playCount}×`
                              : ''}
                          </p>
                        </div>
                      </div>

                      {/* Inline Metadata & Mood Theme Editor */}
                      {editingPlaylistId === selectedPlaylist.id && (
                        <form
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!editingPlaylistName.trim()) return;
                            if (
                              containsRestrictedEmoji(editingPlaylistName) ||
                              containsRestrictedEmoji(editingPlaylistDesc)
                            ) {
                              notifyRestrictedEmoji();
                              return;
                            }
                            await updateJamPlaylistMeta(selectedPlaylist.id, {
                              name: editingPlaylistName,
                              description: editingPlaylistDesc,
                              themeId: editingPlaylistTheme,
                            });
                            setEditingPlaylistId(null);
                            showNotice('Playlist updated');
                          }}
                          className="rounded-xl bg-black/40 border border-white/10 p-3 space-y-2.5"
                        >
                          <input
                            type="text"
                            value={editingPlaylistName}
                            onChange={(e) => setEditingPlaylistName(sanitizeRestrictedInput(e.target.value).value)}
                            maxLength={40}
                            placeholder="Playlist title..."
                            className="w-full h-9 px-3 rounded-lg bg-black/50 border border-white/10 text-xs font-semibold text-white focus:outline-none focus:border-fuchsia-400/60"
                          />
                          <input
                            type="text"
                            value={editingPlaylistDesc}
                            onChange={(e) => setEditingPlaylistDesc(sanitizeRestrictedInput(e.target.value).value)}
                            maxLength={120}
                            placeholder="Add a mood note or description (optional)..."
                            className="w-full h-9 px-3 rounded-lg bg-black/50 border border-white/10 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-400/60"
                          />
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <div className="flex items-center gap-1.5">
                              {(Object.keys(JAM_PLAYLIST_THEMES) as JamPlaylistThemeId[]).map(
                                (tId) => {
                                  const t = JAM_PLAYLIST_THEMES[tId];
                                  return (
                                    <button
                                      key={tId}
                                      type="button"
                                      onClick={() => setEditingPlaylistTheme(tId)}
                                      title={t.label}
                                      aria-label={`Select ${t.label} theme`}
                                      className={`w-6 h-6 rounded-full ${t.dot} transition-transform ${
                                        editingPlaylistTheme === tId
                                          ? 'ring-2 ring-white scale-110'
                                          : 'opacity-70 hover:opacity-100'
                                      }`}
                                    />
                                  );
                                }
                              )}
                            </div>
                            <button
                              type="submit"
                              className="h-8 px-3 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white text-xs font-bold"
                            >
                              Save Changes
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Play, Shuffle, Queue & Share Actions */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={
                            selectedPlaylist.tracks.length === 0 || Boolean(busyPlaylistAction)
                          }
                          onClick={() => void handlePlayWholePlaylist(selectedPlaylist, false)}
                          className={`flex-1 min-w-[110px] min-h-[38px] px-3 rounded-xl bg-gradient-to-r ${plTheme.gradient} text-white text-xs font-semibold flex items-center justify-center gap-1.5 hover:brightness-110 disabled:opacity-40 transition-all`}
                        >
                          {busyPlaylistAction === `${selectedPlaylist.id}:play` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Play className="w-3.5 h-3.5 fill-current" />
                          )}
                          <span>Play All</span>
                        </button>

                        <button
                          type="button"
                          disabled={
                            selectedPlaylist.tracks.length < 2 || Boolean(busyPlaylistAction)
                          }
                          onClick={() => void handlePlayWholePlaylist(selectedPlaylist, true)}
                          title="Play songs in random order"
                          className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-zinc-100 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
                        >
                          {busyPlaylistAction === `${selectedPlaylist.id}:shuffle` ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Shuffle className="w-3.5 h-3.5" />
                          )}
                          <span>Shuffle</span>
                        </button>

                        {jamSession?.currentTrack && (
                          <button
                            type="button"
                            disabled={
                              selectedPlaylist.tracks.length === 0 || Boolean(busyPlaylistAction)
                            }
                            onClick={() => void handleQueueWholePlaylist(selectedPlaylist)}
                            title="Add all songs to current Up Next queue"
                            className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/15 text-zinc-100 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
                          >
                            {busyPlaylistAction === `${selectedPlaylist.id}:queue` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <ListPlus className="w-3.5 h-3.5" />
                            )}
                            <span>Queue</span>
                          </button>
                        )}

                        {onSharePlaylistToChat && (
                          <button
                            type="button"
                            disabled={selectedPlaylist.tracks.length === 0}
                            onClick={async () => {
                              await onSharePlaylistToChat(selectedPlaylist);
                              onClose();
                            }}
                            title="Share playable playlist card in chat"
                            className="min-h-[38px] px-3 rounded-xl bg-fuchsia-500/20 hover:bg-fuchsia-500/30 border border-fuchsia-400/30 text-fuchsia-200 text-xs font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 transition-colors"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                            <span>Share</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Add Song or YouTube Playlist Link directly */}
                    <form
                      onSubmit={handleAddLinkToSelectedPlaylist}
                      className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-zinc-300 flex items-center gap-1.5">
                          <Link2 className="w-3.5 h-3.5 text-fuchsia-400" />
                          <span>Add YouTube song or playlist URL</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setTab('add')}
                          className="text-[11px] font-semibold text-violet-300 hover:text-violet-200"
                        >
                          Search songs →
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="url"
                          value={playlistLinkInput}
                          onChange={(e) => {
                            setPlaylistLinkInput(e.target.value);
                            if (playlistLinkError) setPlaylistLinkError('');
                          }}
                          placeholder="youtu.be/... or youtube.com/playlist?list=..."
                          className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500/60"
                        />
                        <button
                          type="submit"
                          disabled={playlistLinkLoading || !playlistLinkInput.trim()}
                          className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-violet-500/30 text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-40 transition-colors shrink-0"
                        >
                          {playlistLinkLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                          <span>Add</span>
                        </button>
                      </div>
                      {playlistLinkError && (
                        <p className="text-[11px] text-rose-400">{playlistLinkError}</p>
                      )}
                    </form>

                    {/* Filter inside large playlists */}
                    {selectedPlaylist.tracks.length >= 4 && (
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={trackFilter}
                          onChange={(e) => setTrackFilter(e.target.value)}
                          placeholder="Filter songs in this playlist..."
                          className="w-full h-9 pl-8 pr-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500/50"
                        />
                      </div>
                    )}

                    {/* Playlist Tracks */}
                    {selectedPlaylist.tracks.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-white/10 py-8 px-4 text-center space-y-2">
                        <Music2 className="w-7 h-7 text-zinc-500 mx-auto" />
                        <p className="text-xs font-semibold text-zinc-300">This playlist is empty</p>
                        <p className="text-[11px] text-zinc-500">
                          Paste a YouTube song or playlist link above, or bookmark songs from Add
                          Song or Queue.
                        </p>
                      </div>
                    ) : visibleDetailTracks.length === 0 ? (
                      <p className="text-xs text-zinc-400 text-center py-6">
                        No songs match &ldquo;{trackFilter}&rdquo;.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {visibleDetailTracks.map((track) => {
                          const realIdx = selectedPlaylist.tracks.findIndex(
                            (t) => t.videoId === track.videoId
                          );
                          const canReorder = !trackFilter.trim() && selectedPlaylist.tracks.length > 1;
                          return (
                            <div
                              key={track.videoId}
                              className="flex items-center gap-2 p-2 rounded-2xl bg-white/[0.03] hover:bg-white/[0.05] border border-white/10 transition-colors"
                            >
                              <span className="w-5 text-center text-[11px] font-mono-num text-zinc-500 shrink-0">
                                {realIdx + 1}
                              </span>
                              <img
                                src={track.thumbnail}
                                alt={track.title}
                                className="w-12 h-9 rounded-lg object-cover bg-black shrink-0 border border-white/10"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-white truncate">
                                  {track.title}
                                </p>
                                <p className="text-[11px] text-zinc-400 truncate">
                                  {track.channel}
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {canReorder && (
                                  <div className="flex flex-col gap-0.5">
                                    <button
                                      type="button"
                                      disabled={realIdx === 0}
                                      onClick={() =>
                                        void reorderTrackInJamPlaylist(
                                          selectedPlaylist.id,
                                          track.videoId,
                                          'up'
                                        )
                                      }
                                      title="Move up"
                                      aria-label={`Move ${track.title} up`}
                                      className="w-6 h-4 rounded bg-white/5 hover:bg-white/15 text-zinc-300 disabled:opacity-25 flex items-center justify-center"
                                    >
                                      <ArrowUp className="w-2.5 h-2.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={realIdx === selectedPlaylist.tracks.length - 1}
                                      onClick={() =>
                                        void reorderTrackInJamPlaylist(
                                          selectedPlaylist.id,
                                          track.videoId,
                                          'down'
                                        )
                                      }
                                      title="Move down"
                                      aria-label={`Move ${track.title} down`}
                                      className="w-6 h-4 rounded bg-white/5 hover:bg-white/15 text-zinc-300 disabled:opacity-25 flex items-center justify-center"
                                    >
                                      <ArrowDown className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                )}
                                {jamSession?.currentTrack && (
                                  <button
                                    type="button"
                                    onClick={() => void handleSelectTrack(track, 'queue')}
                                    title="Add to Up Next Queue"
                                    aria-label={`Queue ${track.title}`}
                                    className="min-w-[30px] min-h-[32px] rounded-lg bg-white/5 hover:bg-white/15 text-zinc-200 flex items-center justify-center transition-colors"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleSelectTrack(track, 'play')}
                                  title="Play Now"
                                  aria-label={`Play ${track.title} now`}
                                  className="min-w-[30px] min-h-[32px] rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white flex items-center justify-center hover:brightness-110 transition-all"
                                >
                                  <Play className="w-3.5 h-3.5 fill-current" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    void removeTrackFromJamPlaylist(
                                      selectedPlaylist.id,
                                      track.videoId
                                    );
                                    showNotice('Removed from playlist');
                                  }}
                                  title="Remove from playlist"
                                  aria-label={`Remove ${track.title}`}
                                  className="min-w-[30px] min-h-[32px] rounded-lg hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 flex items-center justify-center transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })()
            ) : (
              /* Playlists Overview */
              <div className="space-y-4">
                {/* Action Pills: Create New Playlist + Import YouTube Playlist */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowCreateBox((s) => !s);
                      setShowImportBox(false);
                    }}
                    className={`min-h-[42px] px-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      showCreateBox || jamPlaylists.length === 0
                        ? 'bg-gradient-to-r from-violet-600/25 to-fuchsia-500/20 border-fuchsia-400/40 text-white'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-zinc-200'
                    }`}
                  >
                    <Plus className="w-4 h-4 text-fuchsia-400" />
                    <span>New Playlist</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowImportBox((s) => !s);
                      setShowCreateBox(false);
                    }}
                    className={`min-h-[42px] px-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                      showImportBox
                        ? 'bg-gradient-to-r from-orange-500/25 to-rose-500/20 border-rose-400/40 text-white'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-zinc-200'
                    }`}
                  >
                    <Download className="w-4 h-4 text-rose-400" />
                    <span>Import YT Playlist</span>
                  </button>
                </div>

                {/* Create New Playlist Form */}
                {(showCreateBox || (jamPlaylists.length === 0 && !showImportBox)) && (
                  <form
                    onSubmit={handleCreatePlaylist}
                    className="rounded-2xl bg-white/[0.03] border border-white/10 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-200">Create Playlist</span>
                      <div className="flex items-center gap-1.5">
                        {(Object.keys(JAM_PLAYLIST_THEMES) as JamPlaylistThemeId[]).map((tId) => {
                          const t = JAM_PLAYLIST_THEMES[tId];
                          return (
                            <button
                              key={tId}
                              type="button"
                              onClick={() => setNewPlaylistTheme(tId)}
                              title={t.label}
                              aria-label={`Select ${t.label} theme`}
                              className={`w-4 h-4 rounded-full ${t.dot} transition-transform ${
                                newPlaylistTheme === tId
                                  ? 'ring-2 ring-white scale-110'
                                  : 'opacity-65 hover:opacity-100'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(sanitizeRestrictedInput(e.target.value).value)}
                      maxLength={40}
                      placeholder="e.g., Late Night Drive, Bollywood Hits..."
                      className="w-full h-10 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500/60"
                    />
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newPlaylistDesc}
                        onChange={(e) => setNewPlaylistDesc(sanitizeRestrictedInput(e.target.value).value)}
                        maxLength={120}
                        placeholder="Vibe note / description (optional)"
                        className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500/60"
                      />
                      <button
                        type="submit"
                        disabled={creatingPlaylist || !newPlaylistName.trim()}
                        className="min-h-[36px] px-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white text-xs font-semibold flex items-center gap-1.5 hover:brightness-110 disabled:opacity-40 transition-all shrink-0"
                      >
                        {creatingPlaylist ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Plus className="w-3.5 h-3.5" />
                        )}
                        <span>Create</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* Import Public YouTube Playlist Form */}
                {showImportBox && (
                  <form
                    onSubmit={handleImportYouTubePlaylist}
                    className="rounded-2xl bg-gradient-to-br from-orange-500/10 via-rose-500/10 to-transparent border border-rose-500/25 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-100 flex items-center gap-1.5">
                        <Download className="w-3.5 h-3.5 text-rose-400" />
                        <span>Import Public YouTube Playlist</span>
                      </span>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                        Free · Up to 25 tracks
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={importUrl}
                        onChange={(e) => {
                          setImportUrl(e.target.value);
                          if (importError) setImportError('');
                        }}
                        placeholder="https://youtube.com/playlist?list=PL..."
                        className="flex-1 min-w-0 h-10 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-rose-400/60"
                      />
                      <button
                        type="submit"
                        disabled={importLoading || !importUrl.trim()}
                        className="min-h-[40px] px-3.5 rounded-xl bg-gradient-to-r from-orange-500 to-rose-500 text-white text-xs font-semibold flex items-center gap-1.5 hover:brightness-110 disabled:opacity-40 transition-all shrink-0"
                      >
                        {importLoading ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>Import</span>
                      </button>
                    </div>
                    {importError && <p className="text-[11px] text-rose-300">{importError}</p>}
                  </form>
                )}

                {/* Playlist Search when >= 3 playlists */}
                {jamPlaylists.length >= 3 && (
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={playlistSearch}
                      onChange={(e) => setPlaylistSearch(e.target.value)}
                      placeholder="Search your playlists or saved songs..."
                      className="w-full h-9 pl-8 pr-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500/50"
                    />
                  </div>
                )}

                {jamPlaylists.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 py-8 px-4 text-center space-y-2.5">
                    <FolderHeart className="w-8 h-8 text-fuchsia-400/70 mx-auto" />
                    <p className="text-sm font-semibold text-zinc-200">No playlists yet</p>
                    <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                      Create a custom playlist, import a public YouTube playlist, or bookmark any
                      song while jamming.
                    </p>
                  </div>
                ) : sortedFilteredPlaylists.length === 0 ? (
                  <p className="text-xs text-zinc-400 text-center py-6">
                    No playlists match &ldquo;{playlistSearch}&rdquo;.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Your Playlists ({sortedFilteredPlaylists.length})
                    </div>
                    {sortedFilteredPlaylists.map((pl) => {
                      const plTheme = getJamPlaylistTheme(pl.themeId);
                      const dur = formatPlaylistDuration(pl.tracks);
                      return (
                        <div
                          key={pl.id}
                          className={`flex items-center gap-3 p-2.5 rounded-2xl bg-gradient-to-r ${plTheme.cardGradient} bg-white/[0.02] hover:bg-white/[0.05] border ${plTheme.border} transition-colors`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPlaylistId(pl.id);
                              setTrackFilter('');
                            }}
                            className="flex items-center gap-3 min-w-0 flex-1 text-left"
                          >
                            <PlaylistCover
                              tracks={pl.tracks}
                              name={pl.name}
                              themeId={pl.themeId}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                {pl.pinned && (
                                  <Pin className="w-3 h-3 text-amber-300 shrink-0" />
                                )}
                                <p className="text-sm font-semibold text-white truncate">
                                  {pl.name}
                                </p>
                              </div>
                              <p className="text-[11px] text-zinc-400 truncate">
                                {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
                                {dur ? ` · ${dur}` : ''}
                                {pl.description ? ` · ${pl.description}` : ''}
                              </p>
                            </div>
                          </button>

                          <div className="flex items-center gap-1 shrink-0">
                            {pl.tracks.length >= 2 && (
                              <button
                                type="button"
                                disabled={Boolean(busyPlaylistAction)}
                                onClick={() => void handlePlayWholePlaylist(pl, true)}
                                title="Shuffle Play"
                                aria-label={`Shuffle play ${pl.name}`}
                                className="min-w-[34px] min-h-[34px] rounded-xl bg-white/10 hover:bg-white/15 text-zinc-200 flex items-center justify-center disabled:opacity-40 transition-colors"
                              >
                                <Shuffle className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {jamSession?.currentTrack && pl.tracks.length > 0 && (
                              <button
                                type="button"
                                disabled={Boolean(busyPlaylistAction)}
                                onClick={() => void handleQueueWholePlaylist(pl)}
                                title="Queue playlist in Jam"
                                aria-label={`Queue ${pl.name}`}
                                className="min-w-[34px] min-h-[34px] rounded-xl bg-white/10 hover:bg-white/15 text-zinc-200 flex items-center justify-center disabled:opacity-40 transition-colors"
                              >
                                <ListPlus className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={pl.tracks.length === 0 || Boolean(busyPlaylistAction)}
                              onClick={() => void handlePlayWholePlaylist(pl, false)}
                              title={
                                pl.tracks.length === 0
                                  ? 'Add a song to play this playlist'
                                  : 'Play playlist in Jam'
                              }
                              className={`min-h-[34px] px-3 rounded-xl bg-gradient-to-r ${plTheme.gradient} text-white text-[11px] font-semibold flex items-center gap-1 hover:brightness-110 disabled:opacity-40 transition-all`}
                            >
                              {busyPlaylistAction === `${pl.id}:play` ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Play className="w-3 h-3 fill-current" />
                              )}
                              <span>Play</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )
          ) : (
            /* Queue Tab */
            <>
              {/* Now Playing */}
              {jamSession?.currentTrack ? (
                <div className="rounded-2xl bg-gradient-to-br from-violet-600/15 via-fuchsia-500/10 to-transparent border border-violet-500/25 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-fuchsia-300">
                      <Disc3
                        className={`w-3.5 h-3.5 ${jamSession.isPlaying ? 'animate-spin-slow' : ''}`}
                      />
                      <span>{jamSession.isPlaying ? 'Now Jamming' : 'Paused'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (!jamSession.currentTrack) return;
                          setSaveTargetTrack({
                            videoId: jamSession.currentTrack.videoId,
                            title: jamSession.currentTrack.title,
                            channel: jamSession.currentTrack.channel,
                            thumbnail: jamSession.currentTrack.thumbnail,
                          });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-violet-500/20 hover:bg-violet-500/30 text-violet-200 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                      >
                        {savedVideoIds.has(jamSession.currentTrack.videoId) ? (
                          <BookmarkCheck className="w-3 h-3 text-emerald-300" />
                        ) : (
                          <BookmarkPlus className="w-3 h-3" />
                        )}
                        <span>Save</span>
                      </button>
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
                          <span>Share</span>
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
                        <span>End</span>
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
                    Switch to Add Song or Playlists to start listening together.
                  </p>
                </div>
              )}

              {/* Session Controls: Loop Mode + Shuffle + Save Queue */}
              {jamSession?.currentTrack && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void onCycleLoopMode()}
                    className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                      loopMode !== 'off'
                        ? 'bg-violet-500/20 border-fuchsia-400/40 text-fuchsia-200'
                        : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-zinc-300'
                    }`}
                  >
                    {loopMode === 'track' ? (
                      <Repeat1 className="w-3.5 h-3.5" />
                    ) : (
                      <Repeat className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {loopMode === 'queue'
                        ? 'Loop Playlist'
                        : loopMode === 'track'
                          ? 'Repeat Song'
                          : 'Repeat Off'}
                    </span>
                  </button>

                  {queueCount >= 2 && (
                    <button
                      type="button"
                      onClick={() => void onShuffleQueue()}
                      className="min-h-[36px] px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 transition-colors"
                    >
                      <Shuffle className="w-3.5 h-3.5 text-violet-300" />
                      <span>Shuffle Queue</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSessionPlaylistName('');
                      setSaveSessionModalOpen((s) => !s);
                    }}
                    className="flex-1 min-h-[36px] px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <FolderHeart className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Save Queue as Playlist</span>
                  </button>
                </div>
              )}

              {saveSessionModalOpen && jamSession?.currentTrack && (
                <form
                  onSubmit={handleSaveSessionAsPlaylist}
                  className="rounded-2xl bg-white/[0.04] border border-fuchsia-500/30 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-zinc-200">
                    <span>
                      Save {1 + queueCount} track{1 + queueCount === 1 ? '' : 's'} as playlist
                    </span>
                    <button
                      type="button"
                      onClick={() => setSaveSessionModalOpen(false)}
                      className="text-zinc-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={sessionPlaylistName}
                      onChange={(e) => setSessionPlaylistName(sanitizeRestrictedInput(e.target.value).value)}
                      maxLength={40}
                      autoFocus
                      placeholder="Playlist name..."
                      className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500/60"
                    />
                    <button
                      type="submit"
                      disabled={!sessionPlaylistName.trim()}
                      className="min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white text-xs font-semibold disabled:opacity-40"
                    >
                      Save Playlist
                    </button>
                  </div>
                </form>
              )}

              {/* Up Next Queue */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Up Next ({queueCount})
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setTab('playlists')}
                      className="text-xs font-semibold text-violet-300 hover:text-violet-200 flex items-center gap-1"
                    >
                      <FolderHeart className="w-3.5 h-3.5" />
                      <span>From Playlist</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab('add')}
                      className="text-xs font-semibold text-fuchsia-400 hover:text-fuchsia-300 flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Track</span>
                    </button>
                  </div>
                </div>

                {queueCount === 0 ? (
                  <div className="rounded-2xl border border-dashed border-white/10 py-6 px-4 text-center text-xs text-zinc-500">
                    Queue is empty — friends can add songs or load a playlist together.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {jamSession?.queue.map((track, idx) => (
                      <div
                        key={track.id}
                        className="flex items-center gap-2 p-2 rounded-2xl bg-white/[0.03] border border-white/10"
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
                        <div className="flex items-center gap-1 shrink-0">
                          {queueCount > 1 && (
                            <div className="flex flex-col gap-0.5">
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => void onMoveQueueTrack(track.id, 'up')}
                                title="Move up in queue"
                                aria-label={`Move ${track.title} up`}
                                className="w-6 h-4 rounded bg-white/5 hover:bg-white/15 text-zinc-300 disabled:opacity-25 flex items-center justify-center"
                              >
                                <ArrowUp className="w-2.5 h-2.5" />
                              </button>
                              <button
                                type="button"
                                disabled={idx === queueCount - 1}
                                onClick={() => void onMoveQueueTrack(track.id, 'down')}
                                title="Move down in queue"
                                aria-label={`Move ${track.title} down`}
                                className="w-6 h-4 rounded bg-white/5 hover:bg-white/15 text-zinc-300 disabled:opacity-25 flex items-center justify-center"
                              >
                                <ArrowDown className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setSaveTargetTrack({
                                videoId: track.videoId,
                                title: track.title,
                                channel: track.channel,
                                thumbnail: track.thumbnail,
                              })
                            }
                            title="Save song to playlist"
                            aria-label={`Save ${track.title} to playlist`}
                            className={`min-w-[30px] min-h-[32px] rounded-lg flex items-center justify-center transition-colors ${
                              savedVideoIds.has(track.videoId)
                                ? 'bg-violet-500/20 text-fuchsia-300'
                                : 'bg-white/5 hover:bg-white/15 text-zinc-300'
                            }`}
                          >
                            {savedVideoIds.has(track.videoId) ? (
                              <BookmarkCheck className="w-3.5 h-3.5" />
                            ) : (
                              <BookmarkPlus className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => void onPlayFromQueue(track.id)}
                            title="Play Now"
                            aria-label={`Play ${track.title} now`}
                            className="min-w-[30px] min-h-[32px] rounded-lg bg-white/10 hover:bg-violet-500/30 text-white flex items-center justify-center transition-colors"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onRemoveFromQueue(track.id)}
                            title="Remove from queue"
                            aria-label={`Remove ${track.title}`}
                            className="min-w-[30px] min-h-[32px] rounded-lg hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Save Song to Playlist Overlay Sheet */}
        {saveTargetTrack && (
          <div
            onClick={() => setSaveTargetTrack(null)}
            className="absolute inset-0 z-20 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-[#131522] border border-white/15 shadow-2xl overflow-hidden flex flex-col max-h-[75dvh]"
            >
              <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <FolderHeart className="w-4 h-4 text-fuchsia-400 shrink-0" />
                  <h4 className="text-sm font-bold text-white truncate">Save to Playlist</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSaveTargetTrack(null)}
                  aria-label="Close save to playlist"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-4 py-2.5 bg-white/[0.02] border-b border-white/10 flex items-center gap-2.5">
                <img
                  src={saveTargetTrack.thumbnail}
                  alt={saveTargetTrack.title}
                  className="w-12 h-9 rounded-lg object-cover bg-black shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">
                    {saveTargetTrack.title}
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">{saveTargetTrack.channel}</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                <form onSubmit={handleCreateAndSaveQuick} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={quickPlaylistName}
                    onChange={(e) => setQuickPlaylistName(sanitizeRestrictedInput(e.target.value).value)}
                    maxLength={40}
                    placeholder="New playlist name..."
                    className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-black/40 border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500/60"
                  />
                  <button
                    type="submit"
                    disabled={savingQuickPlaylist || !quickPlaylistName.trim()}
                    className="min-h-[36px] px-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white text-xs font-semibold flex items-center gap-1 disabled:opacity-40 shrink-0"
                  >
                    {savingQuickPlaylist ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5" />
                    )}
                    <span>Create &amp; Save</span>
                  </button>
                </form>

                {jamPlaylists.length === 0 ? (
                  <p className="text-xs text-zinc-400 text-center py-3">
                    Create your first playlist above to save this song for future Jams.
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      Tap a playlist to save or remove
                    </div>
                    {jamPlaylists.map((pl) => {
                      const inPlaylist = pl.tracks.some(
                        (t) => t.videoId === saveTargetTrack.videoId
                      );
                      return (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={async () => {
                            const added = await toggleTrackInJamPlaylist(pl.id, saveTargetTrack);
                            showNotice(
                              added ? `Saved to "${pl.name}"` : `Removed from "${pl.name}"`
                            );
                          }}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-colors ${
                            inPlaylist
                              ? 'bg-violet-500/20 border-fuchsia-400/40 text-white'
                              : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10 text-zinc-200'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold truncate">{pl.name}</p>
                            <p className="text-[10px] text-zinc-400">
                              {pl.tracks.length} {pl.tracks.length === 1 ? 'song' : 'songs'}
                            </p>
                          </div>
                          <span
                            className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                              inPlaylist
                                ? 'bg-fuchsia-500 text-white'
                                : 'bg-white/10 text-zinc-300'
                            }`}
                          >
                            {inPlaylist ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Plus className="w-3.5 h-3.5" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TrackRow({
  track,
  hasActiveTrack,
  isSaved,
  busyVideoId,
  onPlay,
  onQueue,
  onSaveToPlaylist,
}: {
  track: YouTubeLookupResult;
  hasActiveTrack: boolean;
  isSaved: boolean;
  busyVideoId: string | null;
  onPlay: () => void;
  onQueue: () => void;
  onSaveToPlaylist: () => void;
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
        <button
          type="button"
          onClick={onSaveToPlaylist}
          title={isSaved ? 'Saved in playlist — tap to manage' : 'Save song to playlist'}
          aria-label={
            isSaved
              ? `Manage playlists for ${track.title}`
              : `Save ${track.title} to playlist`
          }
          className={`min-w-[34px] min-h-[34px] rounded-xl flex items-center justify-center transition-colors ${
            isSaved
              ? 'bg-violet-500/25 text-fuchsia-300 border border-fuchsia-400/30'
              : 'bg-white/10 hover:bg-white/15 text-zinc-300 hover:text-white'
          }`}
        >
          {isSaved ? (
            <BookmarkCheck className="w-3.5 h-3.5" />
          ) : (
            <BookmarkPlus className="w-3.5 h-3.5" />
          )}
        </button>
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
