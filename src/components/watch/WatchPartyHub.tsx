import React, { useMemo, useState } from 'react';
import {
  Armchair,
  Bell,
  BellOff,
  Clock,
  Film,
  KeyRound,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import cinemaMarqueeImg from '../../assets/images/cinema_hall_marquee_1797865336454.jpg';
import { useApp } from '../../contexts/AppContext';
import { useWatchParty } from '../../contexts/WatchPartyContext';
import {
  DEFAULT_INDIAN_MOVIES,
  WATCH_PARTY_MOVIE_GENRES,
  WatchPartyMovieGenre,
} from '../../lib/watchParty';
import { getUserAvatarFallback } from '../../services/avatarService';
import { WatchPartySummary } from '../../types';
import { WatchPartyRoom } from './WatchPartyRoom';

export function WatchPartyHub() {
  const { currentUser, updateVaultSettings } = useApp();
  const {
    activeRoom,
    lobbyLoading,
    lobbyError,
    publicRooms,
    friendsWatching,
    recentRooms,
    serverRecentRooms,
    roomNotice,
    clearRoomNotice,
    openCreateModal,
    openJoinModal,
    joinRoom,
    refreshLobby,
  } = useWatchParty();

  const [joiningCode, setJoiningCode] = useState<string | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [movieGenreFilter, setMovieGenreFilter] = useState<'All' | WatchPartyMovieGenre>('All');
  const [failedMovieThumbs, setFailedMovieThumbs] = useState<Record<string, boolean>>({});

  const filteredMovies = useMemo(
    () =>
      movieGenreFilter === 'All'
        ? DEFAULT_INDIAN_MOVIES
        : DEFAULT_INDIAN_MOVIES.filter((m) => m.genre === movieGenreFilter),
    [movieGenreFilter]
  );

  const watchPartyAlertsEnabled = currentUser?.vault_settings?.watchPartyAlerts !== false;

  const combinedRecentRooms = useMemo(() => {
    const serverByCode = new Map(serverRecentRooms.map((r) => [r.code, r]));
    const merged: Array<{
      code: string;
      name: string;
      visibility: 'public' | 'private';
      hasPassword: boolean;
      hostName: string;
      hostAvatar: string;
      videoTitle?: string;
      videoThumbnail?: string;
      canRejoin: boolean;
      participantCount?: number;
      statusLabel: string;
    }> = [];

    const seen = new Set<string>();
    for (const srv of serverRecentRooms) {
      seen.add(srv.code);
      merged.push({
        code: srv.code,
        name: srv.name,
        visibility: srv.visibility,
        hasPassword: srv.hasPassword,
        hostName: srv.host.display_name,
        hostAvatar: srv.host.avatar_url,
        videoTitle: srv.currentVideo?.title,
        videoThumbnail: srv.currentVideo?.thumbnail,
        canRejoin: Boolean(srv.canRejoin),
        participantCount: srv.participantCount,
        statusLabel: srv.canRejoin ? 'Showing now' : 'Closed',
      });
    }

    for (const local of recentRooms) {
      if (seen.has(local.code)) continue;
      const srvMatch = serverByCode.get(local.code);
      const isPublicActive = publicRooms.some((r) => r.code === local.code);
      merged.push({
        code: local.code,
        name: local.name,
        visibility: local.visibility,
        hasPassword: local.hasPassword,
        hostName: local.hostName,
        hostAvatar: local.hostAvatar,
        videoTitle: local.lastVideoTitle,
        videoThumbnail: local.lastVideoThumbnail,
        canRejoin: Boolean(srvMatch?.canRejoin || isPublicActive),
        statusLabel: isPublicActive ? 'Showing now' : 'Past screening',
      });
    }

    return merged.slice(0, 8);
  }, [publicRooms, recentRooms, serverRecentRooms]);

  if (activeRoom) {
    return <WatchPartyRoom />;
  }

  const handleQuickJoinRoom = async (room: WatchPartySummary) => {
    if (room.hasPassword) {
      openJoinModal(room.code);
      return;
    }
    setJoiningCode(room.code);
    try {
      const res = await joinRoom(room.code);
      if (!res.ok) {
        openJoinModal(room.code);
      }
    } finally {
      setJoiningCode(null);
    }
  };

  const renderAuditoriumCard = (room: WatchPartySummary, highlightFriend?: boolean) => {
    const isBusy = joiningCode === room.code;
    return (
      <article
        key={`${highlightFriend ? 'fw_' : 'pub_'}${room.code}`}
        className="rounded-2xl bg-[#0e0b10] border border-[#D4AF37]/15 hover:border-[#D4AF37]/45 overflow-hidden flex flex-col transition-all duration-200 group"
      >
        {/* Screening Poster Frame */}
        <div className="relative aspect-[16/9] bg-[#140d13] overflow-hidden">
          {room.currentVideo ? (
            <img
              src={room.currentVideo.thumbnail}
              alt={room.currentVideo.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#1f0d14] via-[#0e0b10] to-[#1a1308] flex flex-col items-center justify-center gap-2 text-[#a89f94]">
              <Film className="w-7 h-7 text-[#D4AF37]/70" />
              <span className="text-xs font-medium">Awaiting feature film</span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0e0b10] via-[#0e0b10]/35 to-transparent" />

          {/* Clean Unboxed Screening Metadata over Measured Scrim */}
          <div className="absolute bottom-3 left-4 right-4 space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[#e7dfd3]">
              <span className="text-rose-400 font-semibold">
                {room.isPlaying ? 'Now Showing' : 'Intermission'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num tabular-nums">
                {room.participantCount}/{room.maxParticipants} seated
              </span>
              {room.hasPassword && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-amber-300">
                    <Lock className="w-3 h-3" />
                    Passcode
                  </span>
                </>
              )}
            </div>
            {room.currentVideo && (
              <p className="text-xs text-[#c8bfb3] truncate">{room.currentVideo.title}</p>
            )}
          </div>
        </div>

        {/* Ticket Details & Enter Button */}
        <div className="p-4 flex-1 flex flex-col justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-editorial text-lg font-semibold text-[#f7f3ea] truncate">
                {room.name}
              </h3>
              <span className="text-[11px] font-mono-num tabular-nums text-[#D4AF37] shrink-0">
                #{room.code}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={room.host.avatar_url || getUserAvatarFallback(room.host.handle)}
                  alt={room.host.display_name}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover border border-[#D4AF37]/30 shrink-0"
                />
                <span className="text-xs text-[#a89f94] truncate">
                  Hosted by <span className="text-[#f7f3ea] font-medium">{room.host.display_name}</span>
                </span>
              </div>

              {room.participants.length > 1 && (
                <div className="flex -space-x-1.5 shrink-0">
                  {room.participants.slice(0, 4).map((p) => (
                    <img
                      key={p.id}
                      src={p.avatar_url || getUserAvatarFallback(p.handle)}
                      alt={p.display_name}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover ring-2 ring-[#0e0b10]"
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => void handleQuickJoinRoom(room)}
            className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-[#b91c1c] via-[#9f1239] to-[#b45309] hover:brightness-110 text-[#f7f3ea] text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap active:scale-[0.98] transition-all border border-[#D4AF37]/25"
          >
            <Ticket className="w-3.5 h-3.5 text-amber-200" />
            <span>
              {isBusy
                ? 'Entering hall...'
                : room.hasPassword
                ? 'Unlock Auditorium'
                : 'Take a Seat'}
            </span>
          </button>
        </div>
      </article>
    );
  };

  const hasAnyActiveDiscovery =
    friendsWatching.length > 0 || publicRooms.length > 0 || combinedRecentRooms.length > 0;

  const totalLiveRooms = publicRooms.length;
  const totalSeatedNow = publicRooms.reduce((sum, r) => sum + r.participantCount, 0);

  return (
    <div className="flex-1 h-full bg-[#060407] overflow-y-auto pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10 relative">
      {/* Subtle Velvet Auditorium Radial Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 left-1/4 w-[520px] h-[320px] rounded-full bg-[#7f1d1d]/18 blur-[140px]" />
        <div className="absolute top-1/3 right-1/5 w-[420px] h-[320px] rounded-full bg-[#b45309]/12 blur-[140px]" />
      </div>

      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] md:pt-7 space-y-8">
        {/* Grand Cinema Marquee Foyer Split Hero */}
        <section className="rounded-3xl bg-[#0e0b10] border border-[#D4AF37]/20 overflow-hidden shadow-2xl shadow-black/60">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#D4AF37] tracking-wide">
                  Tashaan Grand Cinema · Synchronized Screening Halls
                </div>
                <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight text-[#f7f3ea] text-balance leading-[1.12]">
                  Step into the screening hall together.
                </h1>
                <p className="text-sm text-[#a89f94] leading-relaxed max-w-lg">
                  Reserve a private velvet auditorium or open a public theater room. Watch any
                  YouTube feature in frame-accurate sync with live audience chat and reactions.
                </p>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => openCreateModal()}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#b45309] hover:brightness-110 text-[#090607] text-xs sm:text-sm font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 shadow-lg shadow-amber-950/35 active:scale-[0.98] transition-all"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Host Screening</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openJoinModal(null)}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/12 text-xs sm:text-sm font-semibold text-[#f7f3ea] inline-flex items-center gap-2 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all"
                  >
                    <KeyRound className="w-4 h-4 text-[#D4AF37]" />
                    <span>Enter Room Code</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      void updateVaultSettings({ watchPartyAlerts: !watchPartyAlertsEnabled })
                    }
                    title={
                      watchPartyAlertsEnabled
                        ? 'Receiving alerts when friends open public screening halls'
                        : 'Friend screening alerts muted'
                    }
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                      watchPartyAlertsEnabled
                        ? 'bg-amber-500/10 border-[#D4AF37]/30 text-amber-200 hover:bg-amber-500/15'
                        : 'bg-white/[0.03] border-white/10 text-[#a89f94] hover:text-[#f7f3ea]'
                    }`}
                  >
                    {watchPartyAlertsEnabled ? (
                      <Bell className="w-3.5 h-3.5" />
                    ) : (
                      <BellOff className="w-3.5 h-3.5" />
                    )}
                    <span>{watchPartyAlertsEnabled ? 'Alerts on' : 'Alerts muted'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void refreshLobby()}
                    aria-label="Refresh Screening Halls"
                    className="min-h-[44px] min-w-[44px] rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-[#c8bfb3] flex items-center justify-center active:scale-95 transition-all"
                  >
                    <RefreshCw
                      className={`w-4 h-4 ${lobbyLoading ? 'animate-spin text-[#D4AF37]' : ''}`}
                    />
                  </button>
                </div>

                {/* Unboxed Foyer Metrics Strip */}
                <div className="pt-3 border-t border-white/[0.07] flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-[#a89f94]">
                  <span className="font-mono-num tabular-nums">
                    <strong className="text-[#f7f3ea]">{totalLiveRooms}</strong> halls open
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num tabular-nums">
                    <strong className="text-[#f7f3ea]">{friendsWatching.length}</strong> with friends
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num tabular-nums">
                    <strong className="text-[#f7f3ea]">{totalSeatedNow}</strong> viewers seated
                  </span>
                </div>
              </div>
            </div>

            {/* Right Cinema Hall Visual Anchor */}
            <div className="lg:col-span-6 relative min-h-[220px] lg:min-h-[300px] bg-[#140a0e]">
              {!heroImgFailed ? (
                <img
                  src={cinemaMarqueeImg}
                  alt="Tashaan boutique velvet cinema screening hall"
                  onError={() => setHeroImgFailed(true)}
                  className="w-full h-full object-cover lg:h-full"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#450a0a] via-[#120b10] to-[#451a03] flex items-center justify-center p-8">
                  <Armchair className="w-16 h-16 text-[#D4AF37]/50" />
                </div>
              )}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0e0b10] via-transparent to-transparent lg:bg-gradient-to-r lg:from-[#0e0b10] lg:via-[#0e0b10]/20 lg:to-transparent" />
            </div>
          </div>
        </section>

        {/* Room Notice Banner */}
        {roomNotice && (
          <div className="rounded-2xl bg-amber-500/12 border border-[#D4AF37]/35 px-4 py-3 flex items-center justify-between gap-3 text-xs text-amber-100">
            <span>{roomNotice}</span>
            <button
              type="button"
              onClick={clearRoomNotice}
              aria-label="Dismiss notice"
              className="text-amber-200 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {lobbyError && (
          <div className="rounded-2xl bg-rose-950/50 border border-rose-500/35 px-4 py-3 text-xs text-rose-200">
            {lobbyError}
          </div>
        )}

        {/* Friends Currently Seated */}
        {friendsWatching.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-white/[0.07] pb-2.5">
              <h2 className="font-editorial text-xl font-semibold text-[#f7f3ea] flex items-center gap-2">
                <Users className="w-4 h-4 text-[#D4AF37]" />
                <span>Friends in the Auditorium</span>
              </h2>
              <span className="text-xs text-[#a89f94] font-mono-num tabular-nums">
                {friendsWatching.length} active
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {friendsWatching.map((r) => renderAuditoriumCard(r, true))}
            </div>
          </section>
        )}

        {/* Open Public Screening Halls */}
        {publicRooms.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-white/[0.07] pb-2.5">
              <h2 className="font-editorial text-xl font-semibold text-[#f7f3ea] flex items-center gap-2">
                <Film className="w-4 h-4 text-rose-400" />
                <span>Now Showing Across Tashaan</span>
              </h2>
              <span className="text-xs text-[#a89f94] font-mono-num tabular-nums">
                {publicRooms.length} open
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {publicRooms.map((r) => renderAuditoriumCard(r, false))}
            </div>
          </section>
        )}

        {/* Past Ticket Stubs / Recently Joined Screenings */}
        {combinedRecentRooms.length > 0 && (
          <section className="space-y-4">
            <div className="flex items-baseline justify-between border-b border-white/[0.07] pb-2.5">
              <h2 className="font-editorial text-xl font-semibold text-[#f7f3ea] flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#D4AF37]" />
                <span>Your Recent Ticket Stubs</span>
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {combinedRecentRooms.map((item) => (
                <div
                  key={`rec_${item.code}`}
                  className="p-3.5 rounded-2xl bg-[#0e0b10] border border-white/[0.08] hover:border-[#D4AF37]/30 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {item.videoThumbnail ? (
                      <img
                        src={item.videoThumbnail}
                        alt={item.videoTitle || item.name}
                        referrerPolicy="no-referrer"
                        className="w-16 h-11 rounded-xl object-cover shrink-0 border border-white/10"
                      />
                    ) : (
                      <img
                        src={item.hostAvatar || getUserAvatarFallback(item.hostName)}
                        alt={item.hostName}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-full object-cover shrink-0 border border-[#D4AF37]/25"
                      />
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <div className="text-sm font-semibold text-[#f7f3ea] truncate">
                        {item.name}
                      </div>
                      <div className="text-xs text-[#a89f94] truncate flex items-center gap-1.5">
                        <span
                          className={
                            item.canRejoin ? 'text-amber-300 font-medium' : 'text-[#7c746b]'
                          }
                        >
                          {item.statusLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">#{item.code}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.videoTitle || item.hostName}</span>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openJoinModal(item.code)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-white/[0.07] hover:bg-[#D4AF37]/20 border border-white/10 hover:border-[#D4AF37]/40 text-xs font-semibold text-[#f7f3ea] shrink-0 whitespace-nowrap transition-colors"
                  >
                    {item.canRejoin ? 'Re-enter' : 'Check'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Quiet Cinema Hall Empty State */}
        {!hasAnyActiveDiscovery && !lobbyLoading && (
          <section className="rounded-2xl bg-[#0e0b10] border border-[#D4AF37]/15 p-8 sm:p-10 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-[#7f1d1d]/40 to-[#b45309]/30 border border-[#D4AF37]/30 flex items-center justify-center">
              <Armchair className="w-6 h-6 text-[#D4AF37]" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="font-editorial text-2xl font-semibold text-[#f7f3ea]">
                All auditoriums are quiet right now
              </h2>
              <p className="text-xs sm:text-sm text-[#a89f94] leading-relaxed">
                Be the first to open the curtains tonight. Queue any YouTube video, invite your
                friends from Tashaan, and watch together in real time.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="min-h-[44px] px-5 rounded-xl bg-gradient-to-r from-[#d4af37] to-[#b45309] text-[#090607] text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap active:scale-95 transition-all"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Open a Screening Hall</span>
              </button>
              <button
                type="button"
                onClick={() => openJoinModal(null)}
                className="min-h-[44px] px-5 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-[#f7f3ea] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap active:scale-95 transition-all"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Join with Room Code</span>
              </button>
            </div>
          </section>
        )}

        {/* Curated Indian Cinema on YouTube Showcase */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#f7f3ea] flex items-center gap-2">
                <Film className="w-4 h-4 text-[#D4AF37]" />
                <span>Indian Cinema on YouTube</span>
              </h2>
              <p className="text-xs text-[#a89f94] mt-0.5">
                Start an instant synchronized screening with official full movies on YouTube
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0e0b10] border border-white/[0.08] overflow-x-auto no-scrollbar max-w-full">
              {WATCH_PARTY_MOVIE_GENRES.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setMovieGenreFilter(genre)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    movieGenreFilter === genre
                      ? 'bg-[#D4AF37] text-[#140E05] font-bold'
                      : 'text-[#a89f94] hover:text-[#f7f3ea]'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredMovies.map((movie) => {
              const imgFailed = failedMovieThumbs[movie.videoId];
              return (
                <article
                  key={movie.videoId}
                  className="rounded-2xl bg-[#0e0b10] border border-white/[0.08] hover:border-[#D4AF37]/40 overflow-hidden flex flex-col transition-all group"
                >
                  <div className="relative aspect-[16/9] bg-[#140d13] overflow-hidden">
                    {!imgFailed ? (
                      <img
                        src={movie.thumbnail}
                        alt={movie.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedMovieThumbs((prev) => ({ ...prev, [movie.videoId]: true }))
                        }
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#3a0716] via-[#120b10] to-[#1a1308] flex items-center justify-center">
                        <Film className="w-8 h-8 text-[#D4AF37]/60" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0e0b10] via-[#0e0b10]/25 to-transparent" />
                    <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-center gap-2 text-[11px] font-medium text-[#e7dfd3]">
                      <span className="font-mono-num tabular-nums text-[#F5D061]">{movie.year}</span>
                      <span aria-hidden="true">·</span>
                      <span>{movie.genre}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num tabular-nums">{movie.durationLabel}</span>
                    </div>
                  </div>

                  <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-1">
                      <h3 className="font-editorial text-lg font-semibold text-[#f7f3ea] truncate">
                        {movie.title}
                      </h3>
                      <p className="text-xs text-[#a89f94] line-clamp-2 leading-relaxed">
                        {movie.tagline}
                      </p>
                      <div className="text-[11px] text-[#8f867b] truncate pt-0.5">
                        {movie.language} · {movie.channel}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        openCreateModal({
                          suggestedName: `${movie.title} Screening`,
                          initialVideo: {
                            videoId: movie.videoId,
                            title: `${movie.title} (${movie.year})`,
                            channel: movie.channel,
                            thumbnail: movie.thumbnail,
                          },
                        })
                      }
                      className="w-full min-h-[40px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#140E05] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-all"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Host Screening</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
