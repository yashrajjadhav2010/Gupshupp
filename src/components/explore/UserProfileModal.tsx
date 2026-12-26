import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Cake,
  Check,
  Clock,
  Dices,
  ExternalLink,
  EyeOff,
  Flag,
  Grid3X3,
  Heart,
  Lock,
  MapPin,
  MessageCircle,
  MoreVertical,
  Music2,
  Pause,
  Phone,
  Pin,
  Play,
  QrCode,
  Repeat2,
  Send,
  Share2,
  ShieldAlert,
  Sparkles,
  Star,
  Tag,
  UserCheck,
  UserPlus,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useCall } from '../../contexts/CallContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { AMA_ICEBREAKER_QUESTIONS, DEFAULT_AMA_PROMPT } from '../../lib/ama';
import { canViewerSeeBlink, isCloseFriendsBlink } from '../../lib/blinkExtras';
import {
  canViewerSeeBirthday,
  getBirthdayStatus,
  openBirthdayWishComposer,
} from '../../lib/birthdays';
import { getActiveNote } from '../../lib/notes';
import { buildPublicProfileUrl } from '../../lib/publicLinks';
import {
  getAvatarFrameRingClass,
  getLevelProgress,
  getProfileAuraDef,
  getProfileTitleDef,
  getRewardBadgeDef,
} from '../../lib/rewards';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { getUserAvatarFallback } from '../../services/avatarService';
import { loadCustomAvatarConfig } from '../../services/avatarStickerService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { SparkPost, UserProfile } from '../../types';
import { SwipeableProfileAvatar } from '../avatar/SwipeableProfileAvatar';
import { HighlightsBar } from '../blinks/HighlightsBar';
import { MusicMessageBubble } from '../chat/MusicMessageBubble';
import {
  getUserVerificationTier,
  isElevatedVerificationTier,
  VerificationBadge,
} from '../common/VerificationBadge';
import { MentionText } from '../common/MentionAutocomplete';
import { ReportModal, ReportTarget } from '../modals/ReportModal';
import { FloatingProfileNote } from '../notes/FloatingProfileNote';
import { NoteComposerModal } from '../notes/NoteComposerModal';
import { NoteViewerModal } from '../notes/NoteViewerModal';
import { OfficialBannerDecor } from '../profile/OfficialBannerDecor';
import { QRCodeCardModal } from '../profile/QRCodeCardModal';
import { CommentsSheet } from '../sparks/CommentsSheet';
import { RepostModal } from '../sparks/RepostModal';
import { SparkVisualCard } from '../sparks/SparkVisualCard';
import {
  canViewerSeeSpark,
  encodeSparkPollPayload,
  getSparkCollab,
  getSparkPhotoTags,
  isSparkAuthorOrCollab,
  isSparkLikeCountHidden,
  parseSparkContent,
  toggleSparkPollVote,
} from '../../lib/sparkContent';
import { getFollowingIdSet } from '../../lib/privacy';

interface UserProfileModalProps {
  userId: string | null;
  onClose: () => void;
  onOpenBlink?: (authorId: string) => void;
  onHashtagClick?: (tag: string) => void;
}

function formatPresenceLabel(isOnline: boolean, lastSeen?: string): string {
  if (isOnline) return 'Online now';
  if (!lastSeen) return 'Offline';
  const diffMin = Math.floor((Date.now() - new Date(lastSeen).getTime()) / 60000);
  if (diffMin < 1) return 'Active just now';
  if (diffMin < 60) return `Active ${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `Active ${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `Active ${days}d ago`;
}

export function UserProfileModal({
  userId,
  onClose,
  onOpenBlink,
  onHashtagClick,
}: UserProfileModalProps) {
  const {
    isPreviewMode,
    currentUser,
    usersById,
    follows,
    followRequests,
    blockedUsers,
    sparks,
    blinks,
    isUserOnline,
    followUser,
    unfollowUser,
    toggleBlockUser,
    toggleMuteUser,
    toggleRestrictUser,
    toggleFavoriteUser,
    openOrCreateDirectChat,
    toggleSparkLike,
    voteSparkPoll,
    sendAnonymousQuestion,
  } = useApp();
  const { startCall, activeCall } = useCall();
  const { currentTrack, isPlaying, playTrack, pause } = useMusicPlayer();

  const [profileStack, setProfileStack] = useState<string[]>([]);
  const [followListType, setFollowListType] = useState<'followers' | 'following' | 'mutual' | null>(
    null
  );
  const [profileTab, setProfileTab] = useState<'sparks' | 'tagged'>('sparks');
  const [showQrModal, setShowQrModal] = useState(false);
  const [selectedSpark, setSelectedSpark] = useState<SparkPost | null>(null);
  const [commentSpark, setCommentSpark] = useState<SparkPost | null>(null);
  const [repostTarget, setRepostTarget] = useState<SparkPost | null>(null);
  const [fetchedSparks, setFetchedSparks] = useState<SparkPost[]>([]);
  const [copiedProfileLink, setCopiedProfileLink] = useState(false);
  const [amaDraft, setAmaDraft] = useState('');
  const [amaSending, setAmaSending] = useState(false);
  const [amaSentBanner, setAmaSentBanner] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [reportToast, setReportToast] = useState('');
  const [showNoteViewer, setShowNoteViewer] = useState(false);
  const [showNoteComposer, setShowNoteComposer] = useState(false);
  const [showActionsMenu, setShowActionsMenu] = useState(false);

  useEffect(() => {
    setProfileStack(userId ? [userId] : []);
    setFollowListType(null);
    setProfileTab('sparks');
    setShowQrModal(false);
    setSelectedSpark(null);
    setCommentSpark(null);
    setRepostTarget(null);
    setAmaDraft('');
    setAmaSentBanner(false);
    setReportTarget(null);
    setShowNoteViewer(false);
    setShowNoteComposer(false);
    setShowActionsMenu(false);
  }, [userId]);

  const activeUserId = profileStack[profileStack.length - 1] || null;

  const activeProfileUser = activeUserId ? usersById[activeUserId] : undefined;
  const followingIds = useMemo(
    () => getFollowingIdSet(follows, currentUser?.id),
    [follows, currentUser?.id]
  );

  // Fetch this user's Sparks on demand if live Supabase is enabled (skip when profile is private & unfollowed)
  useEffect(() => {
    const canFetchPrivate =
      !activeProfileUser?.is_private ||
      activeUserId === currentUser?.id ||
      (activeUserId ? followingIds.has(activeUserId) : false);
    if (!activeUserId || isPreviewMode || !isSupabaseConfigured || !canFetchPrivate) {
      setFetchedSparks([]);
      return;
    }
    let cancelled = false;
    supabase
      .from('sparks')
      .select('*')
      .eq('author_id', activeUserId)
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data }) => {
        if (!cancelled && data) {
          setFetchedSparks(data as SparkPost[]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeProfileUser?.is_private, activeUserId, currentUser?.id, followingIds, isPreviewMode]);

  const userPinnedIds = useMemo(
    () => activeProfileUser?.vault_settings?.pinnedSparkIds || [],
    [activeProfileUser?.vault_settings?.pinnedSparkIds]
  );
  const userPinnedSet = useMemo(() => new Set(userPinnedIds), [userPinnedIds]);
  const userArchivedSet = useMemo(
    () => new Set(activeProfileUser?.vault_settings?.archivedSparkIds || []),
    [activeProfileUser?.vault_settings?.archivedSparkIds]
  );

  const userSparks = useMemo(() => {
    if (!activeUserId) return [];
    const viewerId = currentUser?.id || '';
    const map = new Map<string, SparkPost>();
    for (const s of fetchedSparks) {
      if (
        isSparkAuthorOrCollab(s, activeUserId) &&
        !userArchivedSet.has(s.id) &&
        canViewerSeeSpark(s, viewerId, usersById[s.author_id] || activeProfileUser, followingIds, usersById)
      ) {
        map.set(s.id, s);
      }
    }
    for (const s of sparks) {
      if (
        isSparkAuthorOrCollab(s, activeUserId) &&
        !userArchivedSet.has(s.id) &&
        canViewerSeeSpark(s, viewerId, usersById[s.author_id] || activeProfileUser, followingIds, usersById)
      ) {
        map.set(s.id, s);
      }
    }
    return Array.from(map.values()).sort((a, b) => {
      const aPin = userPinnedIds.indexOf(a.id);
      const bPin = userPinnedIds.indexOf(b.id);
      if (aPin !== -1 && bPin !== -1) return aPin - bPin;
      if (aPin !== -1) return -1;
      if (bPin !== -1) return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [activeProfileUser, activeUserId, currentUser?.id, fetchedSparks, followingIds, sparks, userArchivedSet, userPinnedIds, usersById]);

  const taggedSparks = useMemo(() => {
    if (!activeUserId) return [];
    const viewerId = currentUser?.id || '';
    return sparks.filter((s) => {
      if (userArchivedSet.has(s.id)) return false;
      const author = usersById[s.author_id];
      const authorArchived = author?.vault_settings?.archivedSparkIds || [];
      if (authorArchived.includes(s.id)) return false;
      if (!canViewerSeeSpark(s, viewerId, author, followingIds, usersById)) return false;
      return getSparkPhotoTags(s).some((t) => t.userId === activeUserId);
    });
  }, [activeUserId, currentUser?.id, followingIds, sparks, userArchivedSet, usersById]);

  const activeSelectedSpark = selectedSpark
    ? userSparks.find((s) => s.id === selectedSpark.id) ||
      taggedSparks.find((s) => s.id === selectedSpark.id) ||
      selectedSpark
    : null;

  const handleVoteProfilePoll = (targetSpark: SparkPost, optionId: string) => {
    if (!currentUser) return;
    const parsed = parseSparkContent(targetSpark.image_url);
    if (parsed.kind === 'poll') {
      const nextUrl = encodeSparkPollPayload({
        poll: toggleSparkPollVote(parsed.poll, optionId, currentUser.id),
        themeId: parsed.themeId,
        collab: parsed.collab || null,
        hideLikes: parsed.hideLikes,
        commentPolicy: parsed.commentPolicy,
        audience: parsed.audience,
      });
      setFetchedSparks((prev) =>
        prev.map((s) => (s.id === targetSpark.id ? { ...s, image_url: nextUrl } : s))
      );
    }
    void voteSparkPoll(targetSpark, optionId);
  };

  const profileRelations = useMemo(() => {
    const empty = {
      followers: [] as typeof follows,
      following: [] as typeof follows,
      mutualFollowers: [] as UserProfile[],
      iFollow: false,
      followsMe: false,
      requested: false,
      isBlocked: false,
    };
    if (!activeUserId || !currentUser?.id) return empty;
    const targetFollowers = follows.filter((f) => f.following_id === activeUserId);
    const targetFollowing = follows.filter((f) => f.follower_id === activeUserId);
    const iFollow = followingIds.has(activeUserId);
    const followsMe = targetFollowing.some((f) => f.following_id === currentUser.id);
    const requested = followRequests.some(
      (r) =>
        r.requester_id === currentUser.id &&
        r.target_id === activeUserId &&
        r.status === 'pending'
    );
    const isBlocked = blockedUsers.some(
      (b) => b.blocker_id === currentUser.id && b.blocked_id === activeUserId
    );
    const isMeTarget = activeUserId === currentUser.id;
    const mutualFollowers = isMeTarget
      ? []
      : targetFollowers
          .map((f) => usersById[f.follower_id])
          .filter(
            (u): u is UserProfile =>
              Boolean(u && u.id !== currentUser.id && followingIds.has(u.id))
          );
    return {
      followers: targetFollowers,
      following: targetFollowing,
      mutualFollowers,
      iFollow,
      followsMe,
      requested,
      isBlocked,
    };
  }, [activeUserId, blockedUsers, currentUser?.id, followRequests, followingIds, follows, usersById]);

  if (!activeUserId || !currentUser) return null;
  const user = usersById[activeUserId];
  if (!user) return null;

  const isMe = user.id === currentUser.id;
  const { iFollow, followsMe, requested, isBlocked, followers, following, mutualFollowers } =
    profileRelations;
  const isMuted = Boolean(currentUser.vault_settings?.mutedUserIds?.includes(user.id));
  const isRestricted = Boolean(currentUser.vault_settings?.restrictedUserIds?.includes(user.id));
  const isFavorite = Boolean(currentUser.vault_settings?.favoriteUserIds?.includes(user.id));
  const hideFeedLikes = Boolean(currentUser.vault_settings?.hideFeedLikeCounts);
  const canViewPrivate = !user.is_private || iFollow || isMe;
  const isOnline = isUserOnline(user);

  const nowIso = new Date().toISOString();
  const visibleUserBlinks = canViewPrivate
    ? blinks.filter(
        (b) =>
          b.author_id === user.id &&
          b.expires_at > nowIso &&
          canViewerSeeBlink(b, currentUser.id, user, followingIds, usersById)
      )
    : [];
  const hasActiveBlink = visibleUserBlinks.length > 0;
  const hasCloseFriendsBlink = visibleUserBlinks.some((b) => isCloseFriendsBlink(b));
  const activeUserNote = canViewPrivate ? getActiveNote(user) : null;

  const handleCopyProfileLink = () => {
    const shareUrl = buildPublicProfileUrl(user.handle);
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedProfileLink(true);
    window.setTimeout(() => setCopiedProfileLink(false), 1800);
  };

  const handleBackNavigation = () => {
    setShowActionsMenu(false);
    if (profileStack.length > 1) {
      setFollowListType(null);
      setSelectedSpark(null);
      setProfileStack((prev) => prev.slice(0, -1));
    } else {
      onClose();
    }
  };

  const verificationTier = getUserVerificationTier(user);
  const isGupShupOfficial = verificationTier === 'gupshup';
  const canSeeTargetBirthday =
    canViewPrivate && canViewerSeeBirthday(user, currentUser.id, followingIds);
  const targetBirthday = canSeeTargetBirthday ? user.vault_settings?.birthday : undefined;
  const targetBirthdayStatus = targetBirthday
    ? getBirthdayStatus(targetBirthday.date)
    : null;

  return (
    <div
      className={`fixed inset-0 z-50 md:absolute md:inset-0 md:z-30 flex flex-col overflow-hidden ${
        isGupShupOfficial ? 'bg-gradient-to-b from-[#0e0b1d] via-[#090912] to-[#08090f]' : 'bg-[#08090f]'
      }`}
    >
      {/* Sticky Full-Screen Instagram-Style Header */}
      <header
        className={`shrink-0 relative z-30 md:backdrop-blur-xl border-b pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 px-3.5 sm:px-6 ${
          isGupShupOfficial
            ? 'bg-[#0e0b1c]/98 md:bg-[#0e0b1c]/95 border-violet-400/20'
            : 'bg-[#08090f]/98 md:bg-[#08090f]/95 border-white/10'
        }`}
      >
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
            <button
              type="button"
              onClick={handleBackNavigation}
              aria-label={profileStack.length > 1 ? 'Back to previous profile' : 'Back'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-200 hover:text-white hover:bg-white/10 active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-sm sm:text-lg font-extrabold text-white truncate">
                  @{user.handle}
                </span>
                <VerificationBadge tier={verificationTier} size="sm" />
                {user.is_private && <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
              </div>
              <div
                className={`text-[11px] font-medium truncate whitespace-nowrap ${
                  isGupShupOfficial
                    ? 'text-violet-300'
                    : isOnline
                    ? 'text-emerald-400'
                    : 'text-zinc-400'
                }`}
              >
                {isGupShupOfficial
                  ? `Tashaan Official · ${formatPresenceLabel(isOnline, user.last_seen)}`
                  : formatPresenceLabel(isOnline, user.last_seen)}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 relative">
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              title="Profile QR Card"
              aria-label="Profile QR Card"
              className="hidden md:flex min-w-[40px] min-h-[40px] items-center justify-center rounded-xl bg-[#11121A] border border-white/10 hover:bg-white/10 text-zinc-200 active:scale-95 transition-all"
            >
              <QrCode className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleCopyProfileLink}
              title="Share profile link"
              aria-label="Share profile link"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#11121A] border border-white/10 hover:bg-white/10 text-zinc-200 active:scale-95 transition-all"
            >
              {copiedProfileLink ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Share2 className="w-4 h-4" />
              )}
            </button>

            {/* Desktop Inline Actions */}
            {!isMe && (
              <div className="hidden md:flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void toggleFavoriteUser(user.id)}
                  title={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
                  aria-label={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
                  className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border active:scale-95 transition-all ${
                    isFavorite
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-300'
                      : 'bg-[#11121A] border-white/10 hover:bg-white/10 text-zinc-300'
                  }`}
                >
                  <Star className={`w-4 h-4 ${isFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => void toggleMuteUser(user.id)}
                  title={isMuted ? 'Unmute user' : 'Mute user posts & Blinks'}
                  aria-label={isMuted ? 'Unmute user' : 'Mute user'}
                  className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border active:scale-95 transition-all ${
                    isMuted
                      ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                      : 'bg-[#11121A] border-white/10 hover:bg-white/10 text-zinc-300'
                  }`}
                >
                  {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => void toggleRestrictUser(user.id)}
                  title={isRestricted ? 'Unrestrict user' : 'Restrict comments & DMs'}
                  aria-label={isRestricted ? 'Unrestrict user' : 'Restrict user'}
                  className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border active:scale-95 transition-all ${
                    isRestricted
                      ? 'bg-violet-500/25 border-violet-500/45 text-violet-200'
                      : 'bg-[#11121A] border-white/10 hover:bg-white/10 text-zinc-300'
                  }`}
                >
                  <ShieldAlert className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleBlockUser(user.id)}
                  title={isBlocked ? 'Unblock user' : 'Block user'}
                  aria-label={isBlocked ? 'Unblock user' : 'Block user'}
                  className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl border active:scale-95 transition-all ${
                    isBlocked
                      ? 'bg-rose-500/25 border-rose-500/40 text-rose-200'
                      : 'bg-rose-500/10 border-rose-500/20 hover:bg-rose-500/20 text-rose-400'
                  }`}
                >
                  <Ban className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setReportTarget({
                      targetType: 'user',
                      targetId: user.id,
                      reportedUserId: user.id,
                      reportedHandle: user.handle,
                      reportedName: user.display_name,
                      contentPreview: user.bio || `@${user.handle}`,
                    })
                  }
                  title="Report account"
                  aria-label="Report account"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#11121A] border border-white/10 hover:bg-rose-500/15 hover:border-rose-500/35 text-zinc-300 hover:text-rose-300 active:scale-95 transition-all"
                >
                  <Flag className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Mobile Overflow Actions Menu Button */}
            <button
              type="button"
              onClick={() => setShowActionsMenu((prev) => !prev)}
              title="More options"
              aria-label="More account options"
              aria-expanded={showActionsMenu}
              className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#11121A] border border-white/10 hover:bg-white/10 text-zinc-200 active:scale-95 transition-all"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showActionsMenu && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setShowActionsMenu(false)}
                  aria-hidden="true"
                />
                <div className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-60 rounded-2xl bg-[#151624] border border-white/15 shadow-2xl shadow-black/70 p-1.5 space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setShowActionsMenu(false);
                      setShowQrModal(true);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-left text-xs font-semibold text-zinc-100 hover:bg-white/10 active:bg-white/15 transition-colors"
                  >
                    <QrCode className="w-4 h-4 text-violet-300 shrink-0" />
                    <span>Profile QR Card</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleCopyProfileLink();
                      setShowActionsMenu(false);
                    }}
                    className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-left text-xs font-semibold text-zinc-100 hover:bg-white/10 active:bg-white/15 transition-colors"
                  >
                    <Share2 className="w-4 h-4 text-fuchsia-300 shrink-0" />
                    <span>Copy Profile Link</span>
                  </button>

                  {!isMe && (
                    <>
                      <div className="my-1 border-t border-white/10" />
                      <button
                        type="button"
                        onClick={() => {
                          setShowActionsMenu(false);
                          void toggleFavoriteUser(user.id);
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-left text-xs font-semibold text-zinc-100 hover:bg-white/10 active:bg-white/15 transition-colors"
                      >
                        <Star
                          className={`w-4 h-4 shrink-0 ${
                            isFavorite ? 'fill-amber-400 text-amber-400' : 'text-zinc-300'
                          }`}
                        />
                        <span>{isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowActionsMenu(false);
                          void toggleMuteUser(user.id);
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-left text-xs font-semibold text-zinc-100 hover:bg-white/10 active:bg-white/15 transition-colors"
                      >
                        {isMuted ? (
                          <VolumeX className="w-4 h-4 text-amber-300 shrink-0" />
                        ) : (
                          <Volume2 className="w-4 h-4 text-zinc-300 shrink-0" />
                        )}
                        <span>{isMuted ? 'Unmute User' : 'Mute Posts & Blinks'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowActionsMenu(false);
                          void toggleRestrictUser(user.id);
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-left text-xs font-semibold text-zinc-100 hover:bg-white/10 active:bg-white/15 transition-colors"
                      >
                        <ShieldAlert
                          className={`w-4 h-4 shrink-0 ${
                            isRestricted ? 'text-violet-300' : 'text-zinc-300'
                          }`}
                        />
                        <span>{isRestricted ? 'Unrestrict User' : 'Restrict Comments & DMs'}</span>
                      </button>
                      <div className="my-1 border-t border-white/10" />
                      <button
                        type="button"
                        onClick={() => {
                          setShowActionsMenu(false);
                          toggleBlockUser(user.id);
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-left text-xs font-semibold text-rose-300 hover:bg-rose-500/15 active:bg-rose-500/20 transition-colors"
                      >
                        <Ban className="w-4 h-4 shrink-0" />
                        <span>{isBlocked ? 'Unblock User' : 'Block User'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowActionsMenu(false);
                          setReportTarget({
                            targetType: 'user',
                            targetId: user.id,
                            reportedUserId: user.id,
                            reportedHandle: user.handle,
                            reportedName: user.display_name,
                            contentPreview: user.bio || `@${user.handle}`,
                          });
                        }}
                        className="w-full min-h-[44px] px-3 rounded-xl flex items-center gap-2.5 text-left text-xs font-semibold text-rose-300 hover:bg-rose-500/15 active:bg-rose-500/20 transition-colors"
                      >
                        <Flag className="w-4 h-4 shrink-0" />
                        <span>Report Account</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Full-Screen Scrollable Profile Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-3.5 sm:px-8 py-4 sm:py-6 pb-[calc(2.5rem+env(safe-area-inset-bottom))] space-y-5 sm:space-y-6">
          <div
            className={
              isGupShupOfficial
                ? 'rounded-3xl bg-gradient-to-b from-[#17122c] via-[#10101c] to-[#0d0e16] border border-violet-400/25 shadow-2xl shadow-violet-950/35'
                : 'rounded-3xl bg-[#11121A] border border-white/10 shadow-xl shadow-black/40'
            }
          >
            {isGupShupOfficial ? (
              <OfficialBannerDecor vibe={user.vibe} />
            ) : (() => {
              const targetAuraDef = getProfileAuraDef(user.vault_settings?.rewards?.equippedAura);
              return (
                <div className={`relative h-24 sm:h-28 rounded-t-3xl ${targetAuraDef.bannerClass} overflow-hidden`}>
                  <div className={`absolute -top-10 -left-10 w-44 h-44 rounded-full ${targetAuraDef.glowTopClass} blur-3xl`} />
                  <div className={`absolute -bottom-8 right-0 w-44 h-44 rounded-full ${targetAuraDef.glowBottomClass} blur-3xl`} />
                  {user.vibe && (
                    <div className="absolute top-2.5 right-3 text-[11px] font-semibold text-zinc-200 bg-black/65 md:bg-black/45 md:backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-lg">
                      {user.vibe}
                    </div>
                  )}
                </div>
              );
            })()}

            <div
              className={`px-4 sm:px-6 pb-5 space-y-3.5 sm:space-y-4 relative z-10 ${
                isGupShupOfficial ? '-mt-10 sm:-mt-14' : '-mt-9 sm:-mt-11'
              }`}
            >
              {isGupShupOfficial ? (
                <>
                {/* Flagship Portrait + Editorial Identity Lockup */}
                <div className="flex items-start gap-3.5 sm:gap-5">
                  {(() => {
                    const userCustomAvatar =
                      user.vault_settings?.customAvatar || (isMe ? loadCustomAvatarConfig(user.id) : null);
                    if (userCustomAvatar) {
                      return (
                        <SwipeableProfileAvatar
                          photoUrl={optimizeCloudinaryUrl(
                            user.avatar_url || getUserAvatarFallback(user.handle),
                            { width: 280 }
                          )}
                          avatarConfig={userCustomAvatar}
                          alt={user.display_name}
                          displayName={user.display_name}
                          handle={user.handle}
                          isOwnProfile={isMe}
                          sizeClass="w-20 h-20 sm:w-28 sm:h-28"
                          ringWrapperClass="p-[3px] bg-gradient-to-tr from-fuchsia-300 via-violet-500 to-indigo-400 shadow-[0_0_24px_rgba(168,85,247,0.35)]"
                          innerBorderClass="border-[3px] sm:border-4 border-[#131024]"
                          onAvatarTap={
                            hasActiveBlink && onOpenBlink
                              ? () => {
                                  onClose();
                                  onOpenBlink(user.id);
                                }
                              : undefined
                          }
                        >
                          {canViewPrivate && (
                            <FloatingProfileNote
                              note={activeUserNote}
                              isOwnProfile={isMe}
                              onClick={() => {
                                if (activeUserNote) {
                                  setShowNoteViewer(true);
                                } else if (isMe) {
                                  setShowNoteComposer(true);
                                }
                              }}
                            />
                          )}
                          <span className="absolute -bottom-0.5 -right-0.5 z-20 rounded-full bg-[#131024] p-0.5 sm:p-1 border border-violet-400/35 shadow-lg pointer-events-none">
                            <VerificationBadge tier="gupshup" size="sm" />
                          </span>
                        </SwipeableProfileAvatar>
                      );
                    }
                    return (
                      <div className="relative shrink-0 w-fit">
                        {canViewPrivate && (
                          <FloatingProfileNote
                            note={activeUserNote}
                            isOwnProfile={isMe}
                            onClick={() => {
                              if (activeUserNote) {
                                setShowNoteViewer(true);
                              } else if (isMe) {
                                setShowNoteComposer(true);
                              }
                            }}
                          />
                        )}
                        <button
                          type="button"
                          disabled={!hasActiveBlink || !onOpenBlink}
                          onClick={() => {
                            if (hasActiveBlink && onOpenBlink) {
                              onClose();
                              onOpenBlink(user.id);
                            }
                          }}
                          className={`relative block rounded-full p-[3px] bg-gradient-to-tr from-fuchsia-300 via-violet-500 to-indigo-400 shadow-[0_0_24px_rgba(168,85,247,0.35)] ${
                            hasActiveBlink ? 'cursor-pointer active:scale-95 transition-transform' : 'cursor-default'
                          }`}
                          title={hasActiveBlink ? 'View active Blink story' : undefined}
                        >
                          <img
                            src={optimizeCloudinaryUrl(
                              user.avatar_url || getUserAvatarFallback(user.handle),
                              { width: 280 }
                            )}
                            alt={user.display_name}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 sm:w-28 sm:h-28 rounded-full object-cover border-[3px] sm:border-4 border-[#131024]"
                          />
                        </button>
                        <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-[#131024] p-0.5 sm:p-1 border border-violet-400/35 shadow-lg pointer-events-none">
                          <VerificationBadge tier="gupshup" size="sm" />
                        </span>
                      </div>
                    );
                  })()}

                  <div className="min-w-0 flex-1 pt-10 sm:pt-14 pb-0.5 space-y-0.5 sm:space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h2 className="text-lg sm:text-2xl font-extrabold text-white tracking-tight leading-tight">
                        {user.display_name}
                      </h2>
                      <VerificationBadge tier="gupshup" size="sm" />
                    </div>
                    <div className="text-xs text-violet-200/80 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="font-semibold text-white/90 truncate">@{user.handle}</span>
                      <span aria-hidden="true">·</span>
                      <span>Tashaan Official</span>
                      {followsMe && !isMe && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-zinc-300">
                            {iFollow ? 'Mutual friends' : 'Follows you'}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Bio, Interests & Links */}
                <div className="space-y-1.5">
                  {user.bio && (
                    <p className="text-sm text-zinc-100 leading-relaxed">{user.bio}</p>
                  )}

                  {user.interests && user.interests.length > 0 && (
                    <div className="text-xs text-zinc-400 pt-0.5">{user.interests.join(' · ')}</div>
                  )}

                  {targetBirthdayStatus && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-violet-200/80 pt-0.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Cake className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>
                          {targetBirthday?.showYear
                            ? targetBirthdayStatus.formattedFull
                            : targetBirthdayStatus.formattedShort}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {targetBirthdayStatus.zodiac.emoji} {targetBirthdayStatus.zodiac.name}
                      </span>
                      {targetBirthdayStatus.isToday && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-300 font-bold">Birthday today!</span>
                        </>
                      )}
                    </div>
                  )}

                  {user.links && user.links.length > 0 && (
                    <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
                      {user.links.map((lnk, idx) => (
                        <a
                          key={idx}
                          href={lnk.startsWith('http') ? lnk : `https://${lnk}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-violet-300 hover:underline inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{lnk.replace(/^https?:\/\//, '')}</span>
                        </a>
                      ))}
                    </div>
                  )}

                  {!isMe && mutualFollowers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFollowListType('mutual')}
                      className="pt-1.5 flex items-center gap-2 text-left group"
                    >
                      <div className="flex items-center -space-x-2 shrink-0">
                        {mutualFollowers.slice(0, 3).map((mf) => (
                          <img
                            key={mf.id}
                            src={mf.avatar_url || getUserAvatarFallback(mf.handle)}
                            alt={mf.display_name}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-full object-cover ring-2 ring-[#131024]"
                          />
                        ))}
                      </div>
                      <span className="text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors leading-snug">
                        Followed by{' '}
                        <span className="font-semibold text-zinc-200">
                          @{mutualFollowers[0].handle}
                        </span>
                        {mutualFollowers.length === 2 && (
                          <>
                            {' '}
                            and{' '}
                            <span className="font-semibold text-zinc-200">
                              @{mutualFollowers[1].handle}
                            </span>
                          </>
                        )}
                        {mutualFollowers.length > 2 && (
                          <>
                            ,{' '}
                            <span className="font-semibold text-zinc-200">
                              @{mutualFollowers[1].handle}
                            </span>{' '}
                            and{' '}
                            <span className="font-semibold text-zinc-200">
                              {mutualFollowers.length - 2}{' '}
                              {mutualFollowers.length - 2 === 1 ? 'other' : 'others'}
                            </span>
                          </>
                        )}
                      </span>
                    </button>
                  )}
                </div>

                {/* Authoritative Full-Width Divided Metrics Strip */}
                <div className="grid grid-cols-3 divide-x divide-violet-400/15 border-y border-violet-400/15 py-2.5 text-center">
                  <div className="py-1">
                    <div className="text-lg sm:text-xl font-extrabold text-white font-mono-num leading-tight">
                      {userSparks.length}
                    </div>
                    <div className="text-[11px] text-violet-200/70">Dispatches</div>
                  </div>
                  <button
                    type="button"
                    disabled={!canViewPrivate}
                    onClick={() => canViewPrivate && setFollowListType('followers')}
                    className="py-1 hover:bg-violet-500/10 disabled:opacity-70 transition-colors"
                  >
                    <div className="text-lg sm:text-xl font-extrabold text-white font-mono-num leading-tight">
                      {followers.length}
                    </div>
                    <div className="text-[11px] text-violet-200/70">Followers</div>
                  </button>
                  <button
                    type="button"
                    disabled={!canViewPrivate}
                    onClick={() => canViewPrivate && setFollowListType('following')}
                    className="py-1 hover:bg-violet-500/10 disabled:opacity-70 transition-colors"
                  >
                    <div className="text-lg sm:text-xl font-extrabold text-white font-mono-num leading-tight">
                      {following.length}
                    </div>
                    <div className="text-[11px] text-violet-200/70">Following</div>
                  </button>
                </div>
                </>
              ) : (
                <>
                {/* Avatar + Floating Note + Stats Row */}
                <div className="flex items-start gap-4 sm:gap-6">
                  {(() => {
                    const userCustomAvatar =
                      user.vault_settings?.customAvatar || (isMe ? loadCustomAvatarConfig(user.id) : null);
                    if (userCustomAvatar) {
                      return (
                        <SwipeableProfileAvatar
                          photoUrl={optimizeCloudinaryUrl(
                            user.avatar_url || getUserAvatarFallback(user.handle),
                            { width: 240 }
                          )}
                          avatarConfig={userCustomAvatar}
                          alt={user.display_name}
                          displayName={user.display_name}
                          handle={user.handle}
                          isOwnProfile={isMe}
                          sizeClass="w-20 h-20 sm:w-24 sm:h-24"
                          ringWrapperClass={
                            hasActiveBlink
                              ? hasCloseFriendsBlink
                                ? 'p-[3px] bg-gradient-to-tr from-emerald-500 via-green-400 to-teal-300'
                                : 'p-[3px] bg-gradient-to-tr from-violet-500 via-fuchsia-500 to-amber-400'
                              : getAvatarFrameRingClass(user.vault_settings?.rewards?.equippedFrame)
                          }
                          innerBorderClass="border-4 border-[#11121A]"
                          onAvatarTap={
                            hasActiveBlink && onOpenBlink
                              ? () => {
                                  onClose();
                                  onOpenBlink(user.id);
                                }
                              : undefined
                          }
                        >
                          {canViewPrivate && (
                            <FloatingProfileNote
                              note={activeUserNote}
                              isOwnProfile={isMe}
                              onClick={() => {
                                if (activeUserNote) {
                                  setShowNoteViewer(true);
                                } else if (isMe) {
                                  setShowNoteComposer(true);
                                }
                              }}
                            />
                          )}
                          {isOnline && (
                            <span className="absolute bottom-1 right-1 z-20 w-4 h-4 rounded-full bg-[#22c55e] border-2 border-[#11121A] pointer-events-none" />
                          )}
                        </SwipeableProfileAvatar>
                      );
                    }
                    return (
                      <div className="relative shrink-0">
                        {canViewPrivate && (
                          <FloatingProfileNote
                            note={activeUserNote}
                            isOwnProfile={isMe}
                            onClick={() => {
                              if (activeUserNote) {
                                setShowNoteViewer(true);
                              } else if (isMe) {
                                setShowNoteComposer(true);
                              }
                            }}
                          />
                        )}
                        <button
                          type="button"
                          disabled={!hasActiveBlink || !onOpenBlink}
                          onClick={() => {
                            if (hasActiveBlink && onOpenBlink) {
                              onClose();
                              onOpenBlink(user.id);
                            }
                          }}
                          className={`relative block rounded-full ${
                            hasActiveBlink
                              ? hasCloseFriendsBlink
                                ? 'p-[3px] bg-gradient-to-tr from-emerald-500 via-green-400 to-teal-300 cursor-pointer active:scale-95 transition-transform'
                                : 'p-[3px] bg-gradient-to-tr from-violet-500 via-fuchsia-500 to-amber-400 cursor-pointer active:scale-95 transition-transform'
                              : `${getAvatarFrameRingClass(user.vault_settings?.rewards?.equippedFrame)} cursor-default`
                          }`}
                          title={
                            hasActiveBlink
                              ? hasCloseFriendsBlink
                                ? 'View Close Friends Blink'
                                : 'View active Blink story'
                              : undefined
                          }
                        >
                          <img
                            src={optimizeCloudinaryUrl(
                              user.avatar_url || getUserAvatarFallback(user.handle),
                              { width: 240 }
                            )}
                            alt={user.display_name}
                            referrerPolicy="no-referrer"
                            className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-[#11121A] shadow-xl"
                          />
                          {isOnline && (
                            <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#22c55e] border-2 border-[#11121A]" />
                          )}
                        </button>
                      </div>
                    );
                  })()}

                  <div className="flex-1 grid grid-cols-3 gap-1 pt-6 sm:pt-8 text-center">
                    <div className="py-1.5 rounded-xl">
                      <div className="text-base sm:text-lg font-extrabold text-white font-mono-num leading-tight">
                        {userSparks.length}
                      </div>
                      <div className="text-[11px] text-zinc-400">Sparks</div>
                    </div>
                    <button
                      type="button"
                      disabled={!canViewPrivate}
                      onClick={() => canViewPrivate && setFollowListType('followers')}
                      className="py-1.5 rounded-xl hover:bg-white/[0.04] disabled:opacity-70 transition-colors"
                    >
                      <div className="text-base sm:text-lg font-extrabold text-white font-mono-num leading-tight">
                        {followers.length}
                      </div>
                      <div className="text-[11px] text-zinc-400">Followers</div>
                    </button>
                    <button
                      type="button"
                      disabled={!canViewPrivate}
                      onClick={() => canViewPrivate && setFollowListType('following')}
                      className="py-1.5 rounded-xl hover:bg-white/[0.04] disabled:opacity-70 transition-colors"
                    >
                      <div className="text-base sm:text-lg font-extrabold text-white font-mono-num leading-tight">
                        {following.length}
                      </div>
                      <div className="text-[11px] text-zinc-400">Following</div>
                    </button>
                  </div>
                </div>

                {/* Name, Bio, Interests & Links */}
                <div className="space-y-1.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                      {user.display_name}
                    </h2>
                    <VerificationBadge
                      tier={verificationTier}
                      size="sm"
                      showLabel={isElevatedVerificationTier(verificationTier)}
                    />
                  </div>

                  {(() => {
                    const targetRewards = user.vault_settings?.rewards;
                    const targetLevel = targetRewards ? getLevelProgress(targetRewards.xp || 0) : null;
                    const targetTitleDef = getProfileTitleDef(targetRewards?.equippedTitle);
                    const targetBadgeDef = getRewardBadgeDef(targetRewards?.equippedBadge);
                    const hasSummary =
                      (targetLevel && targetLevel.xpIntoLevel > 0 || (targetRewards?.xp || 0) > 0) ||
                      Boolean(targetTitleDef) ||
                      Boolean(targetBadgeDef);
                    if (!hasSummary) return null;
                    return (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400">
                        {targetLevel && (targetRewards?.xp || 0) > 0 && (
                          <span className="font-semibold text-amber-300 font-mono-num">
                            Lv.{targetLevel.level} {targetLevel.title}
                          </span>
                        )}
                        {targetTitleDef && (
                          <span className={`font-bold ${targetTitleDef.accentClass}`}>
                            {targetLevel && (targetRewards?.xp || 0) > 0 ? '· ' : ''}
                            {targetTitleDef.name}
                          </span>
                        )}
                        {targetBadgeDef && (
                          <span>
                            · {targetBadgeDef.emoji} {targetBadgeDef.name}
                          </span>
                        )}
                      </div>
                    );
                  })()}

                  {followsMe && !isMe && (
                    <div className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                      <span>{iFollow ? 'Mutual friends' : 'Follows you'}</span>
                    </div>
                  )}

                  {user.bio && (
                    <p className="text-sm text-zinc-200 leading-relaxed">{user.bio}</p>
                  )}

                  {user.interests && user.interests.length > 0 && (
                    <div className="text-xs text-zinc-400 pt-0.5">{user.interests.join(' · ')}</div>
                  )}

                  {targetBirthdayStatus && (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-300 pt-0.5">
                      <span className="inline-flex items-center gap-1.5">
                        <Cake className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                        <span>
                          {targetBirthday?.showYear
                            ? targetBirthdayStatus.formattedFull
                            : targetBirthdayStatus.formattedShort}
                        </span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {targetBirthdayStatus.zodiac.emoji} {targetBirthdayStatus.zodiac.name}
                      </span>
                      {targetBirthdayStatus.isToday && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-amber-300 font-bold">Birthday today!</span>
                        </>
                      )}
                    </div>
                  )}

                  {user.links && user.links.length > 0 && (
                    <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
                      {user.links.map((lnk, idx) => (
                        <a
                          key={idx}
                          href={lnk.startsWith('http') ? lnk : `https://${lnk}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-fuchsia-400 hover:underline inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{lnk.replace(/^https?:\/\//, '')}</span>
                        </a>
                      ))}
                    </div>
                  )}

                  {/* Instagram-Style Mutual Followers Row */}
                  {!isMe && mutualFollowers.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setFollowListType('mutual')}
                      className="pt-1.5 flex items-center gap-2 text-left group"
                    >
                      <div className="flex items-center -space-x-2 shrink-0">
                        {mutualFollowers.slice(0, 3).map((mf) => (
                          <img
                            key={mf.id}
                            src={mf.avatar_url || getUserAvatarFallback(mf.handle)}
                            alt={mf.display_name}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-full object-cover ring-2 ring-[#11121A]"
                          />
                        ))}
                      </div>
                      <span className="text-xs text-zinc-400 group-hover:text-zinc-200 transition-colors leading-snug">
                        Followed by{' '}
                        <span className="font-semibold text-zinc-200">
                          @{mutualFollowers[0].handle}
                        </span>
                        {mutualFollowers.length === 2 && (
                          <>
                            {' '}
                            and{' '}
                            <span className="font-semibold text-zinc-200">
                              @{mutualFollowers[1].handle}
                            </span>
                          </>
                        )}
                        {mutualFollowers.length > 2 && (
                          <>
                            ,{' '}
                            <span className="font-semibold text-zinc-200">
                              @{mutualFollowers[1].handle}
                            </span>{' '}
                            and{' '}
                            <span className="font-semibold text-zinc-200">
                              {mutualFollowers.length - 2}{' '}
                              {mutualFollowers.length - 2 === 1 ? 'other' : 'others'}
                            </span>
                          </>
                        )}
                      </span>
                    </button>
                  )}
                </div>
                </>
              )}

              {/* Profile Anthem */}
              {canViewPrivate && user.profile_song && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <div className="text-xs font-bold text-zinc-400 flex items-center gap-1.5">
                    <Music2 className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Profile Anthem</span>
                  </div>
                  <MusicMessageBubble
                    track={user.profile_song}
                    contextId={`user_profile_song_${user.id}`}
                    compact
                  />
                </div>
              )}

              {/* Birthday Wish Banner CTA */}
              {!isMe && !isBlocked && targetBirthdayStatus?.isToday && (
                <button
                  type="button"
                  onClick={() => openBirthdayWishComposer(user.id)}
                  className="w-full min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-400 via-fuchsia-500 to-violet-600 text-zinc-950 font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 hover:brightness-105 active:scale-[0.98] transition-all"
                >
                  <Cake className="w-4 h-4 shrink-0" />
                  <span>Wish {user.display_name.split(' ')[0]} Happy Birthday</span>
                </button>
              )}

              {/* Action Buttons */}
              {!isMe && (
                <div className="flex items-center gap-2 sm:gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => (iFollow || requested ? unfollowUser(user.id) : followUser(user.id))}
                    className={`flex-1 min-h-[44px] py-2.5 px-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-all ${
                      iFollow
                        ? 'bg-white/10 hover:bg-white/15 text-zinc-100 border border-white/10'
                        : requested
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-fuchsia-950/30'
                    }`}
                  >
                    {iFollow ? (
                      <>
                        <UserCheck className="w-4 h-4 shrink-0" />
                        <span>Following</span>
                      </>
                    ) : requested ? (
                      <>
                        <Clock className="w-4 h-4 shrink-0" />
                        <span>Requested</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="w-4 h-4 shrink-0" />
                        {followsMe ? (
                          <span>Follow Back</span>
                        ) : user.is_private ? (
                          <>
                            <span className="sm:hidden">Request</span>
                            <span className="hidden sm:inline">Request Follow</span>
                          </>
                        ) : (
                          <span>Follow</span>
                        )}
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await openOrCreateDirectChat(user.id);
                      onClose();
                    }}
                    className="flex-1 min-h-[44px] py-2.5 px-3 rounded-2xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-[0.98] transition-all"
                  >
                    <MessageCircle className="w-4 h-4 text-fuchsia-400 shrink-0" />
                    <span>Message</span>
                  </button>
                  {!isBlocked && canViewPrivate && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        void startCall(user, null);
                      }}
                      disabled={Boolean(activeCall && activeCall.stage !== 'ended')}
                      title={`Voice call ${user.display_name}`}
                      aria-label={`Voice call ${user.display_name}`}
                      className="min-h-[44px] px-3.5 sm:px-4 py-2.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-40 active:scale-[0.98] transition-all shrink-0"
                    >
                      <Phone className="w-4 h-4 shrink-0" />
                      <span>Call</span>
                    </button>
                  )}
                </div>
              )}

              {/* Anonymous Q&A Box (True Anonymity) */}
              {!isMe && !isBlocked && canViewPrivate && user.vault_settings?.amaEnabled !== false && (
                <div className="pt-3 border-t border-white/10">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const clean = amaDraft.trim().slice(0, 180);
                      if (!clean || amaSending) return;
                      if (containsRestrictedEmoji(clean)) {
                        notifyRestrictedEmoji();
                        return;
                      }
                      setAmaSending(true);
                      try {
                        const ok = await sendAnonymousQuestion(
                          user.id,
                          clean,
                          user.vault_settings?.amaPrompt || DEFAULT_AMA_PROMPT
                        );
                        if (ok) {
                          setAmaDraft('');
                          setAmaSentBanner(true);
                          window.setTimeout(() => setAmaSentBanner(false), 2600);
                        }
                      } finally {
                        setAmaSending(false);
                      }
                    }}
                    className="rounded-2xl overflow-hidden bg-[#0c0e15] border border-fuchsia-500/30"
                  >
                    <div className="px-3.5 py-2.5 bg-gradient-to-r from-rose-500/85 via-fuchsia-600/85 to-violet-600/85 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-white/90 inline-flex items-center gap-1">
                          <EyeOff className="w-3 h-3" />
                          <span>Ask Me Anything</span>
                        </div>
                        <div className="text-xs font-extrabold text-white truncate">
                          {user.vault_settings?.amaPrompt || DEFAULT_AMA_PROMPT}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const randomQ =
                            AMA_ICEBREAKER_QUESTIONS[
                              Math.floor(Math.random() * AMA_ICEBREAKER_QUESTIONS.length)
                            ];
                          if (randomQ) setAmaDraft(randomQ);
                        }}
                        title="Roll random question"
                        aria-label="Roll random anonymous question"
                        className="min-w-[32px] min-h-[32px] rounded-xl bg-black/30 hover:bg-black/45 text-white flex items-center justify-center shrink-0 active:scale-95 transition-all"
                      >
                        <Dices className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="p-3 space-y-2">
                      {amaSentBanner ? (
                        <div className="min-h-[42px] rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5">
                          <Check className="w-4 h-4" />
                          <span>Sent anonymously to @{user.handle}!</span>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={amaDraft}
                              onChange={(e) => setAmaDraft(sanitizeRestrictedInput(e.target.value.slice(0, 180)).value)}
                              placeholder={`Send anonymous message to @${user.handle}...`}
                              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-400"
                            />
                            <button
                              type="submit"
                              disabled={!amaDraft.trim() || amaSending}
                              aria-label="Send anonymous question"
                              className="min-w-[40px] min-h-[40px] px-3 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all shrink-0"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Send</span>
                            </button>
                          </div>
                          <p className="text-[10px] text-zinc-500">
                            100% anonymous — your identity is never saved or shared.
                          </p>
                        </>
                      )}
                    </div>
                  </form>
                </div>
              )}
            </div>
          </div>

          {/* Blink Highlights */}
          {canViewPrivate && (
            <HighlightsBar
              profileUser={user}
              isOwnProfile={isMe}
              onViewProfile={(uid) => setProfileStack((prev) => [...prev, uid])}
              onHashtagClick={
                onHashtagClick
                  ? (tag) => {
                      onClose();
                      onHashtagClick(tag);
                    }
                  : undefined
              }
            />
          )}

          {/* Instagram-Style 3-Column Sparks & Tagged Grid */}
          <div className="space-y-3">
            <div className="grid grid-cols-2 border-b border-white/10">
              <button
                type="button"
                onClick={() => setProfileTab('sparks')}
                className={`min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold border-b-2 transition-colors ${
                  profileTab === 'sparks'
                    ? isGupShupOfficial
                      ? 'border-violet-400 text-white'
                      : 'border-fuchsia-400 text-white'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Grid3X3 className={`w-4 h-4 ${isGupShupOfficial ? 'text-violet-400' : 'text-fuchsia-400'}`} />
                <span>{isGupShupOfficial ? 'Dispatches' : 'Sparks'}</span>
                <span className="font-mono-num text-[11px] opacity-75">{userSparks.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('tagged')}
                className={`min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold border-b-2 transition-colors ${
                  profileTab === 'tagged'
                    ? isGupShupOfficial
                      ? 'border-violet-400 text-white'
                      : 'border-fuchsia-400 text-white'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Tag className={`w-4 h-4 ${isGupShupOfficial ? 'text-violet-400' : 'text-fuchsia-400'}`} />
                <span>Tagged</span>
                <span className="font-mono-num text-[11px] opacity-75">{taggedSparks.length}</span>
              </button>
            </div>

            {!canViewPrivate ? (
              <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center space-y-1.5">
                <Lock className="w-6 h-6 text-zinc-500 mx-auto" />
                <div className="text-xs font-bold text-zinc-200">This account is private</div>
                <div className="text-[11px] text-zinc-400">
                  Follow @{user.handle} to see their Blinks, Notes, Sparks, followers, and following.
                </div>
              </div>
            ) : (profileTab === 'sparks' ? userSparks : taggedSparks).length === 0 ? (
              <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center text-xs text-zinc-500">
                {profileTab === 'sparks'
                  ? 'No Spark posts yet.'
                  : `No photos tagged with @${user.handle} yet.`}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1 sm:gap-2">
                {(profileTab === 'sparks' ? userSparks : taggedSparks).map((s) => {
                  const isPinnedTile = profileTab === 'sparks' && userPinnedSet.has(s.id);
                  const likesHidden = isSparkLikeCountHidden(s, hideFeedLikes);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSpark(s)}
                      className="group relative aspect-square rounded-lg sm:rounded-2xl overflow-hidden bg-[#11121A] border border-white/10 text-left active:scale-[0.98] transition-transform"
                    >
                      <SparkVisualCard
                        spark={s}
                        author={usersById[s.author_id] || user}
                        currentUserId={currentUser.id}
                        variant="tile"
                      />
                      {isPinnedTile && (
                        <span
                          title="Pinned Spark"
                          className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-fuchsia-600/95 md:bg-fuchsia-600/85 md:backdrop-blur-md flex items-center justify-center text-white shadow"
                        >
                          <Pin className="w-3 h-3 fill-white" />
                        </span>
                      )}
                      {s.music_track && (
                        <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/75 md:bg-black/55 md:backdrop-blur-md flex items-center justify-center">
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
            )}
          </div>
        </div>
      </div>

      {/* Followers / Following Nested Sheet */}
      {followListType && (
        <div
          onClick={() => setFollowListType(null)}
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col max-h-[80dvh] shadow-2xl"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="text-sm font-bold text-white capitalize">
                @{user.handle} ·{' '}
                {followListType === 'mutual' ? 'Mutual Followers' : followListType}
              </span>
              <button
                type="button"
                onClick={() => setFollowListType(null)}
                aria-label="Close list"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto py-3 space-y-2">
              {(followListType === 'mutual'
                ? mutualFollowers
                : (followListType === 'followers' ? followers : following)
                    .map((rel) =>
                      usersById[
                        followListType === 'followers' ? rel.follower_id : rel.following_id
                      ]
                    )
                    .filter((u): u is UserProfile => Boolean(u))
              ).map((listed) => (
                <button
                  key={listed.id}
                  type="button"
                  onClick={() => {
                    setFollowListType(null);
                    setProfileStack((prev) => [...prev, listed.id]);
                  }}
                  className="w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-[#0c0e14] hover:bg-white/[0.06] border border-white/5 text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={listed.avatar_url || getUserAvatarFallback(listed.handle)}
                      alt={listed.display_name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                        <span className="truncate">{listed.display_name}</span>
                        <VerificationBadge tier={getUserVerificationTier(listed)} size="xs" />
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">@{listed.handle}</div>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-fuchsia-400 shrink-0">View</span>
                </button>
              ))}
              {(followListType === 'mutual'
                ? mutualFollowers.length === 0
                : (followListType === 'followers' ? followers : following).length === 0) && (
                <div className="py-10 text-center text-xs text-zinc-500">
                  No {followListType === 'mutual' ? 'mutual followers' : followListType} yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Spark Lightbox Modal */}
      {activeSelectedSpark && (
        <div
          onClick={() => setSelectedSpark(null)}
          className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl overflow-hidden max-h-[90dvh] flex flex-col shadow-2xl"
          >
            {(() => {
              const collab = getSparkCollab(activeSelectedSpark);
              const acceptedCollab = collab?.status === 'accepted' ? collab : null;
              const origAuthor = usersById[activeSelectedSpark.author_id] || user;
              return (
                <>
                  <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        @{origAuthor.handle}
                        {acceptedCollab ? ` & @${acceptedCollab.handle}` : ''}
                      </div>
                      {activeSelectedSpark.location && (
                        <div className="text-[11px] text-zinc-400 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-fuchsia-400 shrink-0" />
                          <span className="truncate">{activeSelectedSpark.location}</span>
                        </div>
                      )}
                    </div>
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
                      author={origAuthor}
                onViewAuthor={(uid) => {
                  setSelectedSpark(null);
                  setProfileStack((prev) => [...prev, uid]);
                }}
                onHashtagClick={
                  onHashtagClick
                    ? (tag) => {
                        setSelectedSpark(null);
                        onClose();
                        onHashtagClick(tag);
                      }
                    : undefined
                }
                currentUserId={currentUser.id}
                onVotePoll={handleVoteProfilePoll}
                variant="lightbox"
              />
              <div className="p-4 space-y-3">
                <div className="flex items-center gap-4">
                  <button
                    type="button"
                    onClick={() => toggleSparkLike(activeSelectedSpark)}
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
                    className="flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-white transition-colors"
                  >
                    <MessageCircle className="w-5 h-5" />
                    <span className="font-mono-num">{activeSelectedSpark.comments_count}</span>
                  </button>
                  {(!origAuthor?.is_private || origAuthor.id === currentUser.id) && (
                    <button
                      type="button"
                      onClick={() => setRepostTarget(activeSelectedSpark)}
                      className="flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-emerald-300 transition-colors"
                      aria-label="Repost Spark"
                    >
                      <Repeat2 className="w-5 h-5" />
                    </button>
                  )}
                </div>

                {activeSelectedSpark.caption && (
                  <p className="text-sm text-zinc-200 leading-relaxed">
                    <MentionText
                      text={activeSelectedSpark.caption}
                      onMentionClick={(uid) => {
                        setSelectedSpark(null);
                        setProfileStack((prev) => [...prev, uid]);
                      }}
                      onHashtagClick={
                        onHashtagClick
                          ? (tag) => {
                              setSelectedSpark(null);
                              onClose();
                              onHashtagClick(tag);
                            }
                          : undefined
                      }
                    />
                  </p>
                )}

                {activeSelectedSpark.music_track && (
                  <button
                    type="button"
                    onClick={() => {
                      const playingThis =
                        isPlaying && currentTrack?.id === activeSelectedSpark.music_track?.id;
                      if (playingThis) pause();
                      else playTrack(activeSelectedSpark.music_track!);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-left"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Music2 className="w-4 h-4 text-fuchsia-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {activeSelectedSpark.music_track.title}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">
                          {activeSelectedSpark.music_track.artist}
                        </div>
                      </div>
                    </div>
                    {isPlaying && currentTrack?.id === activeSelectedSpark.music_track.id ? (
                      <Pause className="w-4 h-4 text-fuchsia-400 shrink-0" />
                    ) : (
                      <Play className="w-4 h-4 text-fuchsia-400 shrink-0" />
                    )}
                  </button>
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
        spark={
          commentSpark ? userSparks.find((s) => s.id === commentSpark.id) || commentSpark : null
        }
        onClose={() => setCommentSpark(null)}
        onViewProfile={(uid) => {
          setCommentSpark(null);
          setSelectedSpark(null);
          setProfileStack((prev) => [...prev, uid]);
        }}
        onHashtagClick={
          onHashtagClick
            ? (tag) => {
                setCommentSpark(null);
                setSelectedSpark(null);
                onClose();
                onHashtagClick(tag);
              }
            : undefined
        }
      />

      <RepostModal
        spark={repostTarget}
        onClose={() => setRepostTarget(null)}
      />

      <QRCodeCardModal
        isOpen={showQrModal}
        user={user}
        onClose={() => setShowQrModal(false)}
      />

      <ReportModal
        target={reportTarget}
        onClose={() => setReportTarget(null)}
        onSubmitted={(msg) => {
          setReportToast(msg);
          window.setTimeout(() => setReportToast(''), 2600);
        }}
      />

      {reportToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-2xl bg-[#11121A] border border-emerald-500/40 text-xs font-semibold text-emerald-200 shadow-2xl">
          {reportToast}
        </div>
      )}

      <NoteViewerModal
        user={showNoteViewer && canViewPrivate ? user : null}
        onEditOwnNote={() => setShowNoteComposer(true)}
        onClose={() => setShowNoteViewer(false)}
        onViewProfile={(uid) => setProfileStack((prev) => [...prev, uid])}
        onHashtagClick={
          onHashtagClick
            ? (tag) => {
                onClose();
                onHashtagClick(tag);
              }
            : undefined
        }
      />

      <NoteComposerModal
        isOpen={showNoteComposer}
        onClose={() => setShowNoteComposer(false)}
      />
    </div>
  );
}
