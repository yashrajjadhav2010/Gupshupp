import React, { useDeferredValue, useMemo, useState } from 'react';
import {
  Bookmark,
  Clock,
  Hash,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Repeat2,
  Search,
  Sparkles,
  TrendingUp,
  Tv,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { INTEREST_OPTIONS } from '../../lib/constants';
import {
  computeTrendingHashtags,
  getSparkSearchableText,
  normalizeHashtag,
} from '../../lib/hashtags';
import {
  canViewerSeeSpark,
  getSparkCollab,
  isSparkLikeCountHidden,
} from '../../lib/sparkContent';
import { getFollowingIdSet } from '../../lib/privacy';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { MusicTrack, SparkPost, UserProfile } from '../../types';
import { MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { NoteComposerModal } from '../notes/NoteComposerModal';
import { NotesFeed } from '../notes/NotesFeed';
import { NoteViewerModal } from '../notes/NoteViewerModal';
import { CommentsSheet } from '../sparks/CommentsSheet';
import { RepostModal } from '../sparks/RepostModal';
import { SparkVisualCard } from '../sparks/SparkVisualCard';

interface ExploreProps {
  onViewProfile: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
  onOpenWatchParty?: () => void;
}

type DiscoveryTab = 'all' | 'people' | 'sparks' | 'tags' | 'places' | 'audio';

export function Explore({ onViewProfile, onHashtagClick, onOpenWatchParty }: ExploreProps) {
  const {
    currentUser,
    users,
    usersById,
    sparks,
    follows,
    followRequests,
    blockedUsers,
    isUserOnline,
    savedSparkIds,
    followUser,
    unfollowUser,
    openOrCreateDirectChat,
    toggleSparkLike,
    toggleSaveSpark,
    voteSparkPoll,
  } = useApp();
  const { currentTrack, isPlaying, playTrack, pause } = useMusicPlayer();

  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [discoveryTab, setDiscoveryTab] = useState<DiscoveryTab>('all');
  const [selectedInterest, setSelectedInterest] = useState('All');
  const [placeFilter, setPlaceFilter] = useState<string | null>(null);
  const [audioFilterId, setAudioFilterId] = useState<string | null>(null);
  const [selectedNoteUser, setSelectedNoteUser] = useState<UserProfile | null>(null);
  const [noteNavUsers, setNoteNavUsers] = useState<UserProfile[]>([]);
  const [noteComposerOpen, setNoteComposerOpen] = useState(false);
  const [selectedSpark, setSelectedSpark] = useState<SparkPost | null>(null);
  const [commentSpark, setCommentSpark] = useState<SparkPost | null>(null);
  const [repostTarget, setRepostTarget] = useState<SparkPost | null>(null);
  const [peopleLimit, setPeopleLimit] = useState(36);
  const [sparksLimit, setSparksLimit] = useState(36);

  const blockedIds = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(
      blockedUsers
        .filter((b) => b.blocker_id === currentUser.id)
        .map((b) => b.blocked_id)
    );
  }, [blockedUsers, currentUser]);

  const mutedIds = useMemo(
    () => new Set(currentUser?.vault_settings?.mutedUserIds || []),
    [currentUser?.vault_settings?.mutedUserIds]
  );

  const myArchivedIds = useMemo(
    () => new Set(currentUser?.vault_settings?.archivedSparkIds || []),
    [currentUser?.vault_settings?.archivedSparkIds]
  );

  const followingIds = useMemo(
    () => getFollowingIdSet(follows, currentUser?.id),
    [follows, currentUser?.id]
  );

  const followerIdSet = useMemo(() => {
    const set = new Set<string>();
    if (!currentUser?.id) return set;
    for (const f of follows) {
      if (f.following_id === currentUser.id) set.add(f.follower_id);
    }
    return set;
  }, [follows, currentUser?.id]);

  const pendingRequestedTargetSet = useMemo(() => {
    const set = new Set<string>();
    if (!currentUser?.id) return set;
    for (const r of followRequests) {
      if (r.requester_id === currentUser.id && r.status === 'pending') {
        set.add(r.target_id);
      }
    }
    return set;
  }, [followRequests, currentUser?.id]);

  const visibleSparks = useMemo(() => {
    const viewerId = currentUser?.id || '';
    return sparks.filter((s) => {
      if (myArchivedIds.has(s.id)) return false;
      if (blockedIds.has(s.author_id) || mutedIds.has(s.author_id)) return false;
      const author = usersById[s.author_id];
      if (author?.vault_settings?.archivedSparkIds?.includes(s.id)) return false;
      return canViewerSeeSpark(s, viewerId, author, followingIds, usersById);
    });
  }, [blockedIds, currentUser?.id, followingIds, mutedIds, myArchivedIds, sparks, usersById]);

  const trendingHashtags = useMemo(
    () => computeTrendingHashtags(visibleSparks, users, 16, currentUser?.id, followingIds),
    [currentUser?.id, followingIds, users, visibleSparks]
  );

  const filteredTrending = useMemo(() => {
    const q = normalizeHashtag(deferredQuery);
    if (!q) return trendingHashtags;
    return trendingHashtags.filter(
      (item) => item.tag.includes(q) || item.displayTag.toLowerCase().includes(q)
    );
  }, [deferredQuery, trendingHashtags]);

  const directHashtagSearch = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed.startsWith('#')) return null;
    const norm = normalizeHashtag(trimmed);
    return norm.length >= 1 ? trimmed.replace(/^#/, '').trim() : null;
  }, [query]);

  const filteredUsers = useMemo(() => {
    if (!currentUser) return [];
    const q = deferredQuery.trim().toLowerCase();

    return users.filter((u) => {
      if (u.id === currentUser.id || !u.onboarding_completed) return false;
      if (blockedIds.has(u.id)) return false;

      if (selectedInterest !== 'All' && !u.interests?.includes(selectedInterest)) {
        return false;
      }

      if (!q) return true;
      return (
        u.display_name.toLowerCase().includes(q) ||
        u.handle.toLowerCase().includes(q) ||
        u.bio.toLowerCase().includes(q) ||
        u.vibe.toLowerCase().includes(q) ||
        u.interests?.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [blockedIds, currentUser, deferredQuery, selectedInterest, users]);

  const matchingSparks = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return visibleSparks.filter((s) => {
      if (placeFilter && (s.location || '').trim() !== placeFilter) return false;
      if (audioFilterId && s.music_track?.id !== audioFilterId) return false;
      if (!q) return true;
      const author = usersById[s.author_id];
      const searchable = getSparkSearchableText(s).toLowerCase();
      return (
        searchable.includes(q) ||
        (s.location || '').toLowerCase().includes(q) ||
        (s.music_track?.title || '').toLowerCase().includes(q) ||
        (s.music_track?.artist || '').toLowerCase().includes(q) ||
        (author?.handle || '').toLowerCase().includes(q) ||
        (author?.display_name || '').toLowerCase().includes(q)
      );
    });
  }, [audioFilterId, deferredQuery, placeFilter, usersById, visibleSparks]);

  const discoveredPlaces = useMemo(() => {
    const map = new Map<
      string,
      { location: string; count: number; totalLikes: number; latestSpark: SparkPost }
    >();
    for (const s of visibleSparks) {
      const loc = s.location?.trim();
      if (!loc) continue;
      const existing = map.get(loc);
      if (existing) {
        existing.count += 1;
        existing.totalLikes += s.likes.length;
      } else {
        map.set(loc, {
          location: loc,
          count: 1,
          totalLikes: s.likes.length,
          latestSpark: s,
        });
      }
    }
    const q = deferredQuery.trim().toLowerCase();
    return Array.from(map.values())
      .filter((p) => !q || p.location.toLowerCase().includes(q))
      .sort((a, b) => b.count - a.count || b.totalLikes - a.totalLikes);
  }, [deferredQuery, visibleSparks]);

  const discoveredAudio = useMemo(() => {
    const map = new Map<string, { track: MusicTrack; count: number; latestSpark: SparkPost }>();
    for (const s of visibleSparks) {
      if (!s.music_track) continue;
      const existing = map.get(s.music_track.id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(s.music_track.id, {
          track: s.music_track,
          count: 1,
          latestSpark: s,
        });
      }
    }
    const q = deferredQuery.trim().toLowerCase();
    return Array.from(map.values())
      .filter(
        (item) =>
          !q ||
          item.track.title.toLowerCase().includes(q) ||
          item.track.artist.toLowerCase().includes(q) ||
          item.track.genre.toLowerCase().includes(q)
      )
      .sort((a, b) => b.count - a.count);
  }, [deferredQuery, visibleSparks]);

  if (!currentUser) return null;

  const hideFeedLikes = Boolean(currentUser.vault_settings?.hideFeedLikeCounts);
  const activeSelectedSpark = selectedSpark
    ? visibleSparks.find((s) => s.id === selectedSpark.id) || selectedSpark
    : null;
  const activeCommentSpark = commentSpark
    ? visibleSparks.find((s) => s.id === commentSpark.id) || commentSpark
    : null;

  const tabs: { id: DiscoveryTab; label: string; count?: number }[] = [
    { id: 'all', label: 'All' },
    { id: 'people', label: 'People', count: filteredUsers.length },
    { id: 'sparks', label: 'Sparks', count: matchingSparks.length },
    { id: 'tags', label: '#Tags', count: filteredTrending.length },
    { id: 'places', label: 'Places', count: discoveredPlaces.length },
    { id: 'audio', label: 'Audio', count: discoveredAudio.length },
  ];

  const clearContextFilters = () => {
    setPlaceFilter(null);
    setAudioFilterId(null);
  };

  return (
    <div className="flex-1 h-full bg-[#08090f] overflow-y-auto pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8">
      <div className="max-w-5xl mx-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:p-6 space-y-5 sm:space-y-6">
        {/* Header & Search */}
        <div className="space-y-3.5">
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Explore</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Search people, Sparks, #hashtags, locations &amp; trending audio across Tashaan.
            </p>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && directHashtagSearch && onHashtagClick) {
                  e.preventDefault();
                  onHashtagClick(directHashtagSearch);
                }
              }}
              placeholder="Search people, Sparks, #hashtag, place, or song..."
              className="w-full pl-11 pr-10 py-3 rounded-2xl bg-[#11121A] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Discovery Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {tabs.map((tab) => {
              const active = discoveryTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setDiscoveryTab(tab.id);
                    if (tab.id !== 'sparks') clearContextFilters();
                  }}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-all ${
                    active
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                      : 'bg-[#11121A] border border-white/10 text-zinc-300 hover:bg-white/5'
                  }`}
                >
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && (
                    <span
                      className={`font-mono-num text-[10px] ${
                        active ? 'text-white/85' : 'text-zinc-500'
                      }`}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {(placeFilter || audioFilterId) && (
            <div className="flex flex-wrap items-center gap-2">
              {placeFilter && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/35 text-xs font-bold text-fuchsia-200">
                  <MapPin className="w-3.5 h-3.5 text-fuchsia-400" />
                  <span>{placeFilter}</span>
                  <button
                    type="button"
                    onClick={() => setPlaceFilter(null)}
                    aria-label="Clear place filter"
                    className="ml-1 text-fuchsia-300 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
              {audioFilterId && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-500/35 text-xs font-bold text-violet-200">
                  <Music2 className="w-3.5 h-3.5 text-violet-400" />
                  <span>
                    {discoveredAudio.find((a) => a.track.id === audioFilterId)?.track.title ||
                      'Selected Track'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAudioFilterId(null)}
                    aria-label="Clear audio filter"
                    className="ml-1 text-violet-300 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
            </div>
          )}

          {directHashtagSearch && onHashtagClick && (
            <button
              type="button"
              onClick={() => onHashtagClick(directHashtagSearch)}
              className="w-full px-4 py-3 rounded-2xl bg-[#11121A] hover:bg-white/[0.06] border border-fuchsia-500/30 flex items-center justify-between gap-3 text-left transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Hash className="w-4 h-4 text-fuchsia-400 shrink-0" />
                <span className="text-sm font-bold text-white truncate">
                  Browse #{directHashtagSearch}
                </span>
              </div>
              <span className="text-xs font-semibold text-fuchsia-400 shrink-0">Open topic</span>
            </button>
          )}
        </div>

        {discoveryTab === 'all' && !query.trim() && onOpenWatchParty && (
          <button
            type="button"
            onClick={onOpenWatchParty}
            className="w-full p-3.5 rounded-2xl bg-gradient-to-r from-violet-950/60 via-[#121320] to-fuchsia-950/55 border border-fuchsia-500/30 hover:border-fuchsia-400/50 flex items-center justify-between gap-3 text-left transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center shrink-0 shadow-md shadow-fuchsia-950/40">
                <Tv className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-white">
                  Tashaan Watch Party
                </div>
                <div className="text-[11px] text-zinc-300 truncate">
                  Watch YouTube together in sync with live chat &amp; reactions
                </div>
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-xl bg-white/10 group-hover:bg-fuchsia-500 text-xs font-bold text-white shrink-0 transition-colors">
              Open
            </span>
          </button>
        )}

        {/* 24h Notes Feed (All tab) */}
        {discoveryTab === 'all' && !query.trim() && (
          <NotesFeed
            onSelectNoteUser={(u, ordered) => {
              setNoteNavUsers(ordered);
              setSelectedNoteUser(u);
            }}
          />
        )}

        {/* Trending #Hashtags */}
        {(discoveryTab === 'all' || discoveryTab === 'tags') &&
          filteredTrending.length > 0 &&
          onHashtagClick && (
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-fuchsia-400" />
                  <h2 className="text-sm font-extrabold text-white tracking-tight">
                    Trending Hashtags
                  </h2>
                </div>
                <span className="text-[11px] text-zinc-500">Live from Sparks &amp; Notes</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(discoveryTab === 'all'
                  ? filteredTrending.slice(0, 4)
                  : filteredTrending
                ).map((item, idx) => {
                  const totalMentions = item.postsCount + item.notesCount;
                  return (
                    <button
                      key={item.tag}
                      type="button"
                      onClick={() => onHashtagClick(item.displayTag)}
                      className="group rounded-2xl bg-[#11121A] hover:bg-[#161824] border border-white/10 hover:border-fuchsia-500/35 px-4 py-3 text-left transition-colors flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[11px] font-mono-num text-zinc-500">
                          {String(idx + 1).padStart(2, '0')} · Trending
                        </div>
                        <div className="text-sm font-extrabold text-white group-hover:text-fuchsia-300 truncate transition-colors">
                          #{item.displayTag}
                        </div>
                        <div className="text-[11px] text-zinc-400 font-mono-num">
                          {totalMentions} {totalMentions === 1 ? 'post' : 'posts'} ·{' '}
                          {item.totalEngagement} engagements
                        </div>
                      </div>
                      <Hash className="w-4 h-4 text-zinc-600 group-hover:text-fuchsia-400 shrink-0 mt-1 transition-colors" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

        {discoveryTab === 'tags' && filteredTrending.length === 0 && (
          <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center text-sm text-zinc-400">
            No matching hashtags found.
          </div>
        )}

        {/* Places Discovery */}
        {(discoveryTab === 'places' ||
          (discoveryTab === 'all' && query.trim().length > 0 && discoveredPlaces.length > 0)) && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-fuchsia-400" />
                <h2 className="text-sm font-extrabold text-white tracking-tight">
                  Places &amp; Hangouts
                </h2>
              </div>
              <span className="text-[11px] text-zinc-500">
                {discoveredPlaces.length} locations
              </span>
            </div>

            {discoveredPlaces.length === 0 ? (
              <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center text-sm text-zinc-400">
                No locations match your search yet.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {discoveredPlaces.map((place) => (
                  <button
                    key={place.location}
                    type="button"
                    onClick={() => {
                      setAudioFilterId(null);
                      setPlaceFilter(place.location);
                      setDiscoveryTab('sparks');
                    }}
                    className="rounded-2xl bg-[#11121A] hover:bg-[#161824] border border-white/10 hover:border-fuchsia-500/40 p-3.5 flex items-center gap-3 text-left transition-all"
                  >
                    <div className="w-12 h-12 rounded-xl overflow-hidden bg-black/50 border border-white/10 shrink-0">
                      <SparkVisualCard
                        spark={place.latestSpark}
                        author={usersById[place.latestSpark.author_id]}
                        currentUserId={currentUser.id}
                        variant="tile"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-extrabold text-white truncate">
                        {place.location}
                      </div>
                      <div className="text-[11px] text-zinc-400 font-mono-num">
                        {place.count} {place.count === 1 ? 'Spark' : 'Sparks'} · {place.totalLikes}{' '}
                        likes
                      </div>
                    </div>
                    <MapPin className="w-4 h-4 text-fuchsia-400 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Audio Discovery */}
        {(discoveryTab === 'audio' ||
          (discoveryTab === 'all' && query.trim().length > 0 && discoveredAudio.length > 0)) && (
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Music2 className="w-4 h-4 text-fuchsia-400" />
                <h2 className="text-sm font-extrabold text-white tracking-tight">
                  Sounds &amp; Audio
                </h2>
              </div>
              <span className="text-[11px] text-zinc-500">
                {discoveredAudio.length} tracks
              </span>
            </div>

            {discoveredAudio.length === 0 ? (
              <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center text-sm text-zinc-400">
                No audio tracks match your search.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {discoveredAudio.map(({ track, count }) => {
                  const playingThis = isPlaying && currentTrack?.id === track.id;
                  return (
                    <div
                      key={track.id}
                      className="rounded-2xl bg-[#11121A] border border-white/10 hover:border-white/20 p-3 flex items-center justify-between gap-3 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setPlaceFilter(null);
                          setAudioFilterId(track.id);
                          setDiscoveryTab('sparks');
                        }}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left"
                      >
                        <img
                          src={track.artworkUrl}
                          alt={track.title}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-xl object-cover border border-white/10 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">
                            {track.title}
                          </div>
                          <div className="text-xs text-zinc-400 truncate">
                            {track.artist} ·{' '}
                            <span className="text-fuchsia-300 font-mono-num">
                              {count} {count === 1 ? 'Spark' : 'Sparks'}
                            </span>
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => (playingThis ? pause() : playTrack(track))}
                        aria-label={playingThis ? 'Pause preview' : 'Play preview'}
                        className="min-w-[40px] min-h-[40px] rounded-xl bg-fuchsia-600/20 hover:bg-fuchsia-600/35 border border-fuchsia-500/35 text-fuchsia-300 flex items-center justify-center shrink-0 active:scale-95 transition-all"
                      >
                        {playingThis ? (
                          <Pause className="w-4 h-4" />
                        ) : (
                          <Play className="w-4 h-4 ml-0.5" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Sparks Discovery Grid */}
        {(discoveryTab === 'sparks' ||
          (discoveryTab === 'all' && (query.trim().length > 0 || visibleSparks.length > 0))) && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-fuchsia-400" />
                <h2 className="text-sm font-extrabold text-white tracking-tight">
                  {query.trim() || placeFilter || audioFilterId
                    ? 'Matching Sparks'
                    : 'Discover Sparks'}
                </h2>
              </div>
              {discoveryTab === 'all' && matchingSparks.length > 6 && (
                <button
                  type="button"
                  onClick={() => setDiscoveryTab('sparks')}
                  className="text-xs font-bold text-fuchsia-400 hover:text-fuchsia-300"
                >
                  View all ({matchingSparks.length})
                </button>
              )}
            </div>

            {matchingSparks.length === 0 ? (
              <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center text-sm text-zinc-400">
                No Sparks match your search or filter.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                  {(discoveryTab === 'all' && !query.trim()
                    ? matchingSparks.slice(0, 6)
                    : matchingSparks.slice(0, sparksLimit)
                  ).map((s) => {
                    const likesHidden = isSparkLikeCountHidden(s, hideFeedLikes);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSelectedSpark(s)}
                        className="group relative aspect-square rounded-xl sm:rounded-2xl overflow-hidden bg-[#11121A] border border-white/10 text-left active:scale-[0.98] transition-transform"
                      >
                        <SparkVisualCard
                          spark={s}
                          author={usersById[s.author_id]}
                          currentUserId={currentUser.id}
                          variant="tile"
                        />
                        {s.music_track && (
                          <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 md:bg-black/55 md:backdrop-blur-md flex items-center justify-center text-white">
                            <Music2 className="w-3 h-3 text-fuchsia-300" />
                          </span>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-2 py-1.5 flex items-center justify-between text-[11px] font-bold text-white">
                          <span className="inline-flex items-center gap-1 font-mono-num">
                            <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                            {likesHidden ? '••' : s.likes.length}
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono-num">
                            <MessageCircle className="w-3 h-3" />
                            {s.comments_count}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {discoveryTab === 'sparks' && matchingSparks.length > sparksLimit && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setSparksLimit((n) => n + 36)}
                      className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-bold text-zinc-200 transition-colors"
                    >
                      Show more Sparks ({matchingSparks.length - sparksLimit} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* People Discovery */}
        {(discoveryTab === 'all' || discoveryTab === 'people') && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-fuchsia-400" />
                <h2 className="text-sm font-extrabold text-white tracking-tight">People</h2>
              </div>
              <span className="text-[11px] text-zinc-500">
                {filteredUsers.length} {filteredUsers.length === 1 ? 'person' : 'people'}
              </span>
            </div>

            {/* Category Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              <button
                type="button"
                onClick={() => setSelectedInterest('All')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  selectedInterest === 'All'
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                    : 'bg-[#11121A] border border-white/10 text-zinc-300 hover:bg-white/5'
                }`}
              >
                All Interests
              </button>
              {INTEREST_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setSelectedInterest(item)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    selectedInterest === item
                      ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                      : 'bg-[#11121A] border border-white/10 text-zinc-300 hover:bg-white/5'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>

            {filteredUsers.length === 0 ? (
              <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center text-sm text-zinc-400">
                No people found matching your filter.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {(discoveryTab === 'all' && !query.trim()
                    ? filteredUsers.slice(0, 12)
                    : filteredUsers.slice(0, peopleLimit)
                  ).map((u) => {
                    const iFollow = followingIds.has(u.id);
                    const followsMe = followerIdSet.has(u.id);
                    const requested = pendingRequestedTargetSet.has(u.id);
                    const isMutual = iFollow && followsMe;
                    const isOnline = isUserOnline(u);

                    return (
                      <div
                        key={u.id}
                        className="rounded-2xl bg-[#11121A] border border-white/10 hover:border-white/20 p-4 flex flex-col justify-between gap-4 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onViewProfile(u.id)}
                          className="text-left space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="relative shrink-0">
                                <img
                                  src={optimizeCloudinaryUrl(
                                    u.avatar_url || getUserAvatarFallback(u.handle),
                                    { width: 120 }
                                  )}
                                  alt={u.display_name}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-12 rounded-full object-cover border border-white/10"
                                />
                                {isOnline && (
                                  <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#22c55e] border-2 border-[#11121A]" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-white truncate flex items-center gap-1">
                                  <span className="truncate">{u.display_name}</span>
                                  <VerificationBadge tier={getUserVerificationTier(u)} size="sm" />
                                  {u.is_private && (
                                    <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                                  )}
                                </div>
                                <div className="text-xs text-zinc-400 truncate">
                                  @{u.handle} · {u.vibe}
                                </div>
                              </div>
                            </div>
                          </div>

                          {u.bio && <p className="text-xs text-zinc-300 line-clamp-2">{u.bio}</p>}

                          <div className="text-[11px] text-zinc-400 truncate">
                            {isMutual ? 'Mutual connection · ' : followsMe ? 'Follows you · ' : ''}
                            {u.interests?.slice(0, 3).join(' · ')}
                          </div>
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              iFollow || requested ? unfollowUser(u.id) : followUser(u.id)
                            }
                            className={`flex-1 min-h-[42px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                              iFollow
                                ? 'bg-white/10 hover:bg-white/15 text-zinc-200'
                                : requested
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                            }`}
                          >
                            {iFollow ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" />
                                <span>Following</span>
                              </>
                            ) : requested ? (
                              <>
                                <Clock className="w-3.5 h-3.5" />
                                <span>Requested</span>
                              </>
                            ) : (
                              <>
                                <UserPlus className="w-3.5 h-3.5" />
                                <span>
                                  {followsMe ? 'Follow Back' : u.is_private ? 'Request' : 'Follow'}
                                </span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => openOrCreateDirectChat(u.id)}
                            className="min-h-[42px] py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
                          >
                            <MessageCircle className="w-3.5 h-3.5 text-fuchsia-400" />
                            <span>Chat</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
                {discoveryTab === 'all' && !query.trim() && filteredUsers.length > 12 && (
                  <div className="flex justify-center pt-1">
                    <button
                      type="button"
                      onClick={() => setDiscoveryTab('people')}
                      className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-bold text-fuchsia-300 transition-colors"
                    >
                      View all {filteredUsers.length} people
                    </button>
                  </div>
                )}
                {(discoveryTab === 'people' || query.trim().length > 0) &&
                  filteredUsers.length > peopleLimit && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => setPeopleLimit((n) => n + 36)}
                        className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-xs font-bold text-zinc-200 transition-colors"
                      >
                        Show more people ({filteredUsers.length - peopleLimit} remaining)
                      </button>
                    </div>
                  )}
              </>
            )}
          </section>
        )}
      </div>

      {/* Spark Lightbox Modal */}
      {activeSelectedSpark && (
        <div
          onClick={() => setSelectedSpark(null)}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl overflow-hidden max-h-[92dvh] flex flex-col shadow-2xl"
          >
            {(() => {
              const author = usersById[activeSelectedSpark.author_id];
              const collab = getSparkCollab(activeSelectedSpark);
              const acceptedCollab = collab?.status === 'accepted' ? collab : null;
              return (
                <>
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSpark(null);
                        onViewProfile(activeSelectedSpark.author_id);
                      }}
                      className="flex items-center gap-2.5 min-w-0 text-left"
                    >
                      <img
                        src={
                          author?.avatar_url
                            ? optimizeCloudinaryUrl(author.avatar_url, { width: 96 })
                            : getUserAvatarFallback(author?.handle || 'user')
                        }
                        alt=""
                        loading="lazy"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border border-white/10 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          @{author?.handle || 'user'}
                          {acceptedCollab ? ` & @${acceptedCollab.handle}` : ''}
                        </div>
                        {activeSelectedSpark.location && (
                          <div className="text-[11px] text-zinc-400 flex items-center gap-1 truncate">
                            <MapPin className="w-3 h-3 text-fuchsia-400 shrink-0" />
                            <span className="truncate">{activeSelectedSpark.location}</span>
                          </div>
                        )}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedSpark(null)}
                      aria-label="Close post"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                    <SparkVisualCard
                      spark={activeSelectedSpark}
                      author={author}
                      currentUserId={currentUser.id}
                      onVotePoll={(target, optId) => void voteSparkPoll(target, optId)}
                      onViewAuthor={(uid) => {
                        setSelectedSpark(null);
                        onViewProfile(uid);
                      }}
                      onHashtagClick={
                        onHashtagClick
                          ? (tag) => {
                              setSelectedSpark(null);
                              onHashtagClick(tag);
                            }
                          : undefined
                      }
                      variant="lightbox"
                    />
                    <div className="p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <button
                            type="button"
                            onClick={() => void toggleSparkLike(activeSelectedSpark)}
                            className="flex items-center gap-1.5 text-xs font-bold text-white"
                          >
                            <Heart
                              className={`w-5 h-5 ${
                                activeSelectedSpark.likes.includes(currentUser.id)
                                  ? 'fill-rose-500 text-rose-500'
                                  : 'text-zinc-300'
                              }`}
                            />
                            <span className="font-mono-num">
                              {isSparkLikeCountHidden(activeSelectedSpark, hideFeedLikes)
                                ? 'Hidden'
                                : activeSelectedSpark.likes.length}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setCommentSpark(activeSelectedSpark)}
                            className="flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-white"
                          >
                            <MessageCircle className="w-5 h-5" />
                            <span className="font-mono-num">
                              {activeSelectedSpark.comments_count}
                            </span>
                          </button>
                          {(!usersById[activeSelectedSpark.author_id]?.is_private ||
                            activeSelectedSpark.author_id === currentUser.id) && (
                            <button
                              type="button"
                              onClick={() => setRepostTarget(activeSelectedSpark)}
                              aria-label="Repost Spark"
                              className="flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-emerald-300"
                            >
                              <Repeat2 className="w-5 h-5" />
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void toggleSaveSpark(activeSelectedSpark.id)}
                          aria-label="Save Spark"
                          className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200"
                        >
                          <Bookmark
                            className={`w-4 h-4 ${
                              savedSparkIds.includes(activeSelectedSpark.id)
                                ? 'fill-amber-400 text-amber-400'
                                : ''
                            }`}
                          />
                        </button>
                      </div>

                      {activeSelectedSpark.caption && (
                        <p className="text-sm text-zinc-200 leading-relaxed">
                          <MentionText
                            text={activeSelectedSpark.caption}
                            onMentionClick={(uid) => {
                              setSelectedSpark(null);
                              onViewProfile(uid);
                            }}
                            onHashtagClick={
                              onHashtagClick
                                ? (tag) => {
                                    setSelectedSpark(null);
                                    onHashtagClick(tag);
                                  }
                                : undefined
                            }
                          />
                        </p>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      <CommentsSheet
        spark={activeCommentSpark}
        onClose={() => setCommentSpark(null)}
        onViewProfile={(uid) => {
          setCommentSpark(null);
          setSelectedSpark(null);
          onViewProfile(uid);
        }}
        onHashtagClick={
          onHashtagClick
            ? (tag) => {
                setCommentSpark(null);
                setSelectedSpark(null);
                onHashtagClick(tag);
              }
            : undefined
        }
      />

      <RepostModal
        spark={repostTarget}
        onClose={() => setRepostTarget(null)}
      />

      <NoteViewerModal
        user={selectedNoteUser}
        orderedUsers={noteNavUsers}
        onSelectUser={(u) => setSelectedNoteUser(u)}
        onEditOwnNote={() => setNoteComposerOpen(true)}
        onClose={() => setSelectedNoteUser(null)}
        onViewProfile={onViewProfile}
        onHashtagClick={onHashtagClick}
      />

      <NoteComposerModal
        isOpen={noteComposerOpen}
        onClose={() => setNoteComposerOpen(false)}
      />
    </div>
  );
}
