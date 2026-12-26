import React, { useMemo, useState } from 'react';
import {
  Archive,
  Award,
  BarChart3,
  Bookmark,
  Cake,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FolderPlus,
  Gift,
  Grid3X3,
  Heart,
  Layers,
  Lock,
  MapPin,
  Megaphone,
  Menu,
  MessageCircle,
  MessageSquareOff,
  Music2,
  Pause,
  Pin,
  Play,
  QrCode,
  Repeat2,
  Search,
  Share2,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Trophy,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { getUserAvatarFallback } from '../../services/avatarService';
import { loadCustomAvatarConfig, saveCustomAvatarConfig } from '../../services/avatarStickerService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { SparkCommentPolicy, SparkPost } from '../../types';
import { CloseFriendsModal } from '../blinks/CloseFriendsModal';
import { HighlightsBar } from '../blinks/HighlightsBar';
import { MusicMessageBubble } from '../chat/MusicMessageBubble';
import { getBirthdayStatus, openBirthdayPromptModal } from '../../lib/birthdays';
import { getActiveNote } from '../../lib/notes';
import {
  getUserVerificationTier,
  GUPSHUP_BADGE_MARKER,
  isElevatedVerificationTier,
  LEGACY_GUPSHUP_BADGE_MARKER,
  OFFICIAL_BADGE_MARKER,
  VerificationBadge,
} from '../common/VerificationBadge';
import { MentionText } from '../common/MentionAutocomplete';
import { FloatingProfileNote } from '../notes/FloatingProfileNote';
import { NoteComposerModal } from '../notes/NoteComposerModal';
import { NoteViewerModal } from '../notes/NoteViewerModal';
import { CommentsSheet } from '../sparks/CommentsSheet';
import { RepostModal } from '../sparks/RepostModal';
import { SaveToCollectionModal } from '../sparks/SaveToCollectionModal';
import { SparkVisualCard } from '../sparks/SparkVisualCard';
import {
  canViewerSeeSpark,
  getSparkAudience,
  getSparkCollab,
  getSparkCommentPolicy,
  getSparkPhotoTags,
  isSparkAuthorOrCollab,
  isSparkLikeCountHidden,
} from '../../lib/sparkContent';
import { getFollowingIdSet } from '../../lib/privacy';
import { DEFAULT_AMA_PROMPT, parseAmaNotification } from '../../lib/ama';
import {
  getAvatarFrameRingClass,
  getLevelProgress,
  getProfileAuraDef,
  getProfileTitleDef,
  getRewardBadgeDef,
} from '../../lib/rewards';
import { RewardsHubModal } from '../games/RewardsHubModal';
import { AmaInboxModal } from './AmaInboxModal';
import { ArchiveModal } from './ArchiveModal';
import { CreatorInsightsModal } from './CreatorInsightsModal';
import { OfficialBannerDecor } from './OfficialBannerDecor';
import { QRCodeCardModal } from './QRCodeCardModal';
import { SettingsModal } from './SettingsModal';
import { TimeSpentModal } from './TimeSpentModal';
import { VibeRecapModal } from './VibeRecapModal';
import { OfficialAlertModal } from '../modals/OfficialAlertModal';
import { AvatarCreatorModal } from '../avatar/AvatarCreatorModal';
import { CustomAvatarSvg } from '../avatar/CustomAvatarSvg';
import { SwipeableProfileAvatar } from '../avatar/SwipeableProfileAvatar';

interface ProfileProps {
  onOpenEditProfile: () => void;
  onOpenVaultSettings?: () => void;
  onOpenInviteFriends?: () => void;
  canOpenAdminPanel?: boolean;
  onOpenAdminPanel?: () => void;
  onOpenCreateSpark: () => void;
  onViewProfile?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
  onSignOut?: () => void;
  onOpenAuthSetup?: () => void;
}

export function Profile({
  onOpenEditProfile,
  onOpenVaultSettings,
  onOpenInviteFriends,
  canOpenAdminPanel = false,
  onOpenAdminPanel,
  onOpenCreateSpark,
  onViewProfile,
  onHashtagClick,
  onSignOut,
  onOpenAuthSetup,
}: ProfileProps) {
  const {
    currentUser,
    usersById,
    follows,
    followRequests,
    notifications,
    sparks,
    toggleSparkLike,
    voteSparkPoll,
    followUser,
    unfollowUser,
    removeFollower,
    savedSparkIds,
    savedCollections,
    createSparkCollection,
    deleteSparkCollection,
    togglePinSpark,
    toggleArchiveSpark,
    updateSparkControls,
    deleteSpark,
    updateCurrentUser,
    updateVaultSettings,
    userRewards,
  } = useApp();
  const { currentTrack, isPlaying, playTrack, pause } = useMusicPlayer();

  const [followModalType, setFollowModalType] = useState<'followers' | 'following' | null>(null);
  const [confirmUnfollowId, setConfirmUnfollowId] = useState<string | null>(null);
  const [confirmRemoveFollowerId, setConfirmRemoveFollowerId] = useState<string | null>(null);
  const [followListQuery, setFollowListQuery] = useState('');
  const [showQrModal, setShowQrModal] = useState(false);
  const [showArchive, setShowArchive] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showTimeSpent, setShowTimeSpent] = useState(false);
  const [showCloseFriends, setShowCloseFriends] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [showVibeRecap, setShowVibeRecap] = useState(false);
  const [showRewardsHub, setShowRewardsHub] = useState(false);
  const [showAmaInbox, setShowAmaInbox] = useState(false);
  const [commentSpark, setCommentSpark] = useState<SparkPost | null>(null);
  const [repostTarget, setRepostTarget] = useState<SparkPost | null>(null);
  const [collectionModalSpark, setCollectionModalSpark] = useState<SparkPost | null>(null);
  const [profileTab, setProfileTab] = useState<'sparks' | 'tagged' | 'saved'>('sparks');
  const [activeCollectionId, setActiveCollectionId] = useState<string>('all');
  const [showNewCollectionForm, setShowNewCollectionForm] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [selectedSpark, setSelectedSpark] = useState<SparkPost | null>(null);
  const [pinNotice, setPinNotice] = useState<string | null>(null);
  const [confirmDeleteSparkId, setConfirmDeleteSparkId] = useState<string | null>(null);
  const [showNoteComposer, setShowNoteComposer] = useState(false);
  const [showNoteViewer, setShowNoteViewer] = useState(false);
  const [showOfficialAlertModal, setShowOfficialAlertModal] = useState(false);
  const [showAvatarStudio, setShowAvatarStudio] = useState(false);
  const [showSwipeAvatarAlert, setShowSwipeAvatarAlert] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('tashaan_avatar_swipe_alert_dismissed_v1') !== '1';
    } catch {
      return true;
    }
  });

  const dismissSwipeAvatarAlert = () => {
    setShowSwipeAvatarAlert(false);
    try {
      window.localStorage.setItem('tashaan_avatar_swipe_alert_dismissed_v1', '1');
    } catch {
      // Ignore storage errors
    }
  };
  const activeSelectedSpark = selectedSpark
    ? sparks.find((s) => s.id === selectedSpark.id) || selectedSpark
    : null;
  const activeCommentSpark = commentSpark
    ? sparks.find((s) => s.id === commentSpark.id) || commentSpark
    : null;

  const followingIds = useMemo(
    () => getFollowingIdSet(follows, currentUser?.id),
    [follows, currentUser?.id]
  );

  const savedSparks = useMemo(
    () =>
      sparks.filter(
        (s) =>
          savedSparkIds.includes(s.id) &&
          (!currentUser ||
            canViewerSeeSpark(s, currentUser.id, usersById[s.author_id], followingIds, usersById))
      ),
    [currentUser, followingIds, savedSparkIds, sparks, usersById]
  );

  const activeCollection = useMemo(
    () =>
      activeCollectionId === 'all'
        ? null
        : savedCollections.find((c) => c.id === activeCollectionId) || null,
    [activeCollectionId, savedCollections]
  );

  const filteredSavedSparks = useMemo(() => {
    if (!activeCollection) return savedSparks;
    return savedSparks.filter((s) => activeCollection.sparkIds.includes(s.id));
  }, [activeCollection, savedSparks]);

  const unansweredAmaCount = useMemo(
    () =>
      notifications.reduce((acc, n) => {
        const item = parseAmaNotification(n);
        return item && !item.answered ? acc + 1 : acc;
      }, 0),
    [notifications]
  );

  const archivedSet = useMemo(
    () => new Set(currentUser?.vault_settings?.archivedSparkIds || []),
    [currentUser?.vault_settings?.archivedSparkIds]
  );

  const pinnedIds = useMemo(
    () => currentUser?.vault_settings?.pinnedSparkIds || [],
    [currentUser?.vault_settings?.pinnedSparkIds]
  );

  const pinnedSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);

  const mySparks = useMemo(() => {
    if (!currentUser) return [];
    const own = sparks.filter(
      (s) => isSparkAuthorOrCollab(s, currentUser.id) && !archivedSet.has(s.id)
    );
    return [...own].sort((a, b) => {
      const aPin = pinnedIds.indexOf(a.id);
      const bPin = pinnedIds.indexOf(b.id);
      if (aPin !== -1 && bPin !== -1) return aPin - bPin;
      if (aPin !== -1) return -1;
      if (bPin !== -1) return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [archivedSet, currentUser, pinnedIds, sparks]);

  const taggedSparks = useMemo(() => {
    if (!currentUser) return [];
    const mutedSet = new Set(currentUser.vault_settings?.mutedUserIds || []);
    return sparks.filter((s) => {
      if (archivedSet.has(s.id) || mutedSet.has(s.author_id)) return false;
      const author = usersById[s.author_id];
      const authorArchived = author?.vault_settings?.archivedSparkIds || [];
      if (authorArchived.includes(s.id)) return false;
      if (!canViewerSeeSpark(s, currentUser.id, author, followingIds, usersById)) return false;
      return getSparkPhotoTags(s).some((t) => t.userId === currentUser.id);
    });
  }, [archivedSet, currentUser, followingIds, sparks, usersById]);

  if (!currentUser) return null;

  const followers = follows.filter((f) => f.following_id === currentUser.id);
  const following = follows.filter((f) => f.follower_id === currentUser.id);
  const displayedSparks =
    profileTab === 'sparks'
      ? mySparks
      : profileTab === 'tagged'
      ? taggedSparks
      : filteredSavedSparks;
  const amaEnabled = currentUser.vault_settings?.amaEnabled !== false;
  const amaPrompt = currentUser.vault_settings?.amaPrompt || DEFAULT_AMA_PROMPT;
  const hideFeedLikes = Boolean(currentUser.vault_settings?.hideFeedLikeCounts);

  const songPlaying =
    Boolean(currentUser.profile_song) &&
    isPlaying &&
    currentTrack?.id === currentUser.profile_song?.id;

  const showPinToast = (msg: string) => {
    setPinNotice(msg);
    window.setTimeout(() => setPinNotice(null), 2400);
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCollectionName.trim();
    if (!clean) return;
    if (containsRestrictedEmoji(clean)) {
      notifyRestrictedEmoji();
      return;
    }
    const created = await createSparkCollection(clean);
    setNewCollectionName('');
    setShowNewCollectionForm(false);
    if (created) {
      setActiveCollectionId(created.id);
    }
  };

  const verificationTier = getUserVerificationTier(currentUser);
  const isGupShupOfficial = verificationTier === 'gupshup';
  const myBirthday = currentUser.vault_settings?.birthday;
  const myBirthdayStatus = getBirthdayStatus(myBirthday?.date);

  return (
    <div
      className={`flex-1 h-full overflow-y-auto pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10 ${
        isGupShupOfficial ? 'bg-gradient-to-b from-[#0e0b1d] via-[#090912] to-[#08090f]' : 'bg-[#08090f]'
      }`}
    >
      <div className="max-w-3xl mx-auto px-3.5 sm:px-8 pt-[max(0.85rem,env(safe-area-inset-top))] pb-6 space-y-4 sm:space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0 flex-1">
            <h1 className="text-base sm:text-xl font-extrabold text-white truncate">
              @{currentUser.handle}
            </h1>
            <VerificationBadge tier={verificationTier} size="sm" />
            {currentUser.is_private && <Lock className="w-4 h-4 text-zinc-400 shrink-0" />}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowVibeRecap(true)}
              title="My Tashaan Vibe Recap"
              aria-label="My Tashaan Vibe Recap"
              className="min-w-[40px] min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-gradient-to-r from-violet-600/25 to-fuchsia-600/25 hover:from-violet-600/35 hover:to-fuchsia-600/35 border border-fuchsia-500/35 text-fuchsia-200 text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-95 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              <span className="hidden sm:inline">Recap</span>
            </button>
            <button
              type="button"
              onClick={() => setShowQrModal(true)}
              title="QR & Share Link"
              aria-label="QR and Share Link"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#11121A] border border-white/10 text-zinc-200 hover:bg-white/10 active:scale-95 transition-all"
            >
              <QrCode className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              title="Settings, archive and activity"
              aria-label="Settings, archive and activity"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#11121A] border border-white/10 text-zinc-100 hover:bg-white/10 active:scale-95 transition-all"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>

        {showSwipeAvatarAlert && (
          <div
            role="status"
            className="rounded-2xl bg-gradient-to-r from-fuchsia-950/75 via-violet-950/65 to-[#131424] border border-fuchsia-400/35 px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3 shadow-lg shadow-fuchsia-950/20"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-fuchsia-500 to-violet-600 text-white flex items-center justify-center shrink-0 shadow">
                <Sparkles className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded-md bg-[#FFFC00] text-zinc-950 text-[10px] font-black uppercase tracking-wide">
                    New
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-white truncate">
                    Swipe Profile Photo ↔ 3D Avatar
                  </span>
                </div>
                <p className="text-[11px] text-zinc-300 leading-snug mt-0.5">
                  Swipe left on your profile picture—or tap Photo / 3D—to reveal your live 3D avatar anytime!
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  dismissSwipeAvatarAlert();
                  setShowAvatarStudio(true);
                }}
                className="min-h-[34px] px-2.5 sm:px-3 rounded-xl bg-white text-zinc-950 hover:bg-zinc-100 text-[11px] font-extrabold whitespace-nowrap transition-colors"
              >
                Try 3D Studio
              </button>
              <button
                type="button"
                onClick={dismissSwipeAvatarAlert}
                aria-label="Dismiss feature alert"
                className="w-8 h-8 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {myBirthdayStatus?.isToday && (
          <div className="rounded-2xl bg-gradient-to-r from-amber-500/20 via-fuchsia-600/20 to-violet-600/20 border border-amber-400/35 px-3.5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-fuchsia-500 text-zinc-950 flex items-center justify-center shrink-0">
                <Cake className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                  Happy Birthday, {currentUser.display_name.split(' ')[0]}!
                </div>
                <div className="text-[11px] text-amber-200/90 truncate">
                  {myBirthdayStatus.zodiac.emoji} {myBirthdayStatus.zodiac.name} · Today is your celebration day
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={openBirthdayPromptModal}
              className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white whitespace-nowrap shrink-0 transition-colors"
            >
              Birthday Settings
            </button>
          </div>
        )}

        <div
          className={
            isGupShupOfficial
              ? 'rounded-3xl bg-gradient-to-b from-[#17122c] via-[#10101c] to-[#0d0e16] border border-violet-400/25 shadow-2xl shadow-violet-950/35'
              : 'rounded-3xl bg-[#11121A] border border-white/10 shadow-xl shadow-black/40'
          }
        >
          {isGupShupOfficial ? (
            <OfficialBannerDecor vibe={currentUser.vibe} />
          ) : (() => {
            const auraDef = getProfileAuraDef(userRewards.equippedAura);
            return (
              <div className={`relative h-24 sm:h-28 rounded-t-3xl ${auraDef.bannerClass} overflow-hidden`}>
                <div className={`absolute -top-10 -left-10 w-44 h-44 rounded-full ${auraDef.glowTopClass} blur-3xl`} />
                <div className={`absolute -bottom-8 right-0 w-44 h-44 rounded-full ${auraDef.glowBottomClass} blur-3xl`} />
                <div className="absolute top-2.5 right-3 text-[11px] font-semibold text-zinc-200 bg-black/65 md:bg-black/45 md:backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-lg">
                  {currentUser.vibe}
                </div>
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
                <SwipeableProfileAvatar
                  photoUrl={optimizeCloudinaryUrl(
                    currentUser.avatar_url || getUserAvatarFallback(currentUser.handle),
                    { width: 280 }
                  )}
                  avatarConfig={currentUser.vault_settings?.customAvatar || loadCustomAvatarConfig(currentUser.id)}
                  alt={currentUser.display_name}
                  displayName={currentUser.display_name}
                  handle={currentUser.handle}
                  isOwnProfile
                  sizeClass="w-20 h-20 sm:w-28 sm:h-28"
                  ringWrapperClass="p-[3px] bg-gradient-to-tr from-fuchsia-300 via-violet-500 to-indigo-400 shadow-[0_0_24px_rgba(168,85,247,0.35)]"
                  innerBorderClass="border-[3px] sm:border-4 border-[#131024]"
                  onEditAvatar={() => setShowAvatarStudio(true)}
                  onEditPhoto={onOpenEditProfile}
                >
                  <FloatingProfileNote
                    note={getActiveNote(currentUser)}
                    isOwnProfile
                    onClick={() => {
                      if (getActiveNote(currentUser)) {
                        setShowNoteViewer(true);
                      } else {
                        setShowNoteComposer(true);
                      }
                    }}
                  />
                  <span className="absolute -bottom-0.5 -right-0.5 z-20 rounded-full bg-[#131024] p-0.5 sm:p-1 border border-violet-400/35 shadow-lg pointer-events-none">
                    <VerificationBadge tier="gupshup" size="sm" />
                  </span>
                </SwipeableProfileAvatar>

                <div className="min-w-0 flex-1 pt-10 sm:pt-14 pb-0.5 space-y-0.5 sm:space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h2 className="text-lg sm:text-2xl font-extrabold text-white tracking-tight leading-tight">
                      {currentUser.display_name}
                    </h2>
                    <VerificationBadge tier="gupshup" size="sm" />
                  </div>
                  <div className="text-xs text-violet-200/80 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <span className="font-semibold text-white/90 truncate">@{currentUser.handle}</span>
                    <span aria-hidden="true">·</span>
                    <span>Tashaan Official</span>
                  </div>
                </div>
              </div>

              {/* Bio, Links & Rewards summary */}
              <div className="space-y-1.5">
                {currentUser.bio && (
                  <p className="text-sm text-zinc-100 leading-relaxed">{currentUser.bio}</p>
                )}

                {(() => {
                  const displayBadges = (currentUser.badges || []).filter(
                    (b) =>
                      b !== GUPSHUP_BADGE_MARKER &&
                      b !== 'Tashan Official' &&
                      b !== LEGACY_GUPSHUP_BADGE_MARKER &&
                      b !== OFFICIAL_BADGE_MARKER
                  );
                  const levelInfo = getLevelProgress(userRewards.xp);
                  const equippedBadgeDef = getRewardBadgeDef(userRewards.equippedBadge);
                  const equippedTitleDef = getProfileTitleDef(userRewards.equippedTitle);
                  return (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-violet-200/70">
                      <button
                        type="button"
                        onClick={() => setShowRewardsHub(true)}
                        className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200 transition-colors font-mono-num"
                      >
                        <Award className="w-3 h-3" />
                        <span>
                          Lv.{levelInfo.level} {levelInfo.title}
                        </span>
                      </button>
                      {equippedTitleDef && (
                        <span className={`font-bold ${equippedTitleDef.accentClass}`}>
                          · {equippedTitleDef.name}
                        </span>
                      )}
                      {equippedBadgeDef && (
                        <span>
                          · {equippedBadgeDef.emoji} {equippedBadgeDef.name}
                        </span>
                      )}
                      {displayBadges.length > 0 && <span>· {displayBadges.join(' · ')}</span>}
                    </div>
                  );
                })()}

                {currentUser.interests && currentUser.interests.length > 0 && (
                  <div className="text-xs text-zinc-400 pt-0.5">
                    {currentUser.interests.join(' · ')}
                  </div>
                )}

                {myBirthdayStatus ? (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-violet-200/80 pt-0.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Cake className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>
                        {myBirthday?.showYear
                          ? myBirthdayStatus.formattedFull
                          : myBirthdayStatus.formattedShort}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {myBirthdayStatus.zodiac.emoji} {myBirthdayStatus.zodiac.name}
                    </span>
                    {myBirthdayStatus.isToday && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300 font-bold">Birthday today!</span>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={openBirthdayPromptModal}
                      className="text-[11px] font-semibold text-violet-300 hover:text-white underline underline-offset-2 ml-1"
                    >
                      Edit
                    </button>
                  </div>
                ) : (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      onClick={openBirthdayPromptModal}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 transition-colors"
                    >
                      <Cake className="w-3.5 h-3.5" />
                      <span>Add birthday · Unlock your Zodiac</span>
                    </button>
                  </div>
                )}

                {currentUser.links && currentUser.links.length > 0 && (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
                    {currentUser.links.map((lnk, idx) => (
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
              </div>

              {/* Authoritative Full-Width Divided Metrics Strip */}
              <div className="grid grid-cols-3 divide-x divide-violet-400/15 border-y border-violet-400/15 py-2.5 text-center">
                <div className="py-1">
                  <div className="text-lg sm:text-xl font-extrabold text-white font-mono-num leading-tight">
                    {mySparks.length}
                  </div>
                  <div className="text-[11px] text-violet-200/70">Dispatches</div>
                </div>
                <button
                  type="button"
                  onClick={() => setFollowModalType('followers')}
                  className="py-1 hover:bg-violet-500/10 transition-colors"
                >
                  <div className="text-lg sm:text-xl font-extrabold text-white font-mono-num leading-tight">
                    {followers.length}
                  </div>
                  <div className="text-[11px] text-violet-200/70">Followers</div>
                </button>
                <button
                  type="button"
                  onClick={() => setFollowModalType('following')}
                  className="py-1 hover:bg-violet-500/10 transition-colors"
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
              {/* Avatar + Floating Note + Inline Stats Row (Instagram Style) */}
              <div className="flex items-start gap-4 sm:gap-6">
                <SwipeableProfileAvatar
                  photoUrl={optimizeCloudinaryUrl(
                    currentUser.avatar_url || getUserAvatarFallback(currentUser.handle),
                    { width: 240 }
                  )}
                  avatarConfig={currentUser.vault_settings?.customAvatar || loadCustomAvatarConfig(currentUser.id)}
                  alt={currentUser.display_name}
                  displayName={currentUser.display_name}
                  handle={currentUser.handle}
                  isOwnProfile
                  sizeClass="w-20 h-20 sm:w-24 sm:h-24"
                  ringWrapperClass={
                    userRewards.equippedFrame && userRewards.equippedFrame !== 'none'
                      ? getAvatarFrameRingClass(userRewards.equippedFrame)
                      : 'p-[2px] bg-gradient-to-tr from-fuchsia-500 via-violet-500 to-indigo-400'
                  }
                  innerBorderClass="border-4 border-[#11121A]"
                  onEditAvatar={() => setShowAvatarStudio(true)}
                  onEditPhoto={onOpenEditProfile}
                >
                  <FloatingProfileNote
                    note={getActiveNote(currentUser)}
                    isOwnProfile
                    onClick={() => {
                      if (getActiveNote(currentUser)) {
                        setShowNoteViewer(true);
                      } else {
                        setShowNoteComposer(true);
                      }
                    }}
                  />
                  <span className="absolute bottom-1 right-1 z-20 w-4 h-4 rounded-full bg-[#22c55e] border-2 border-[#11121A] pointer-events-none" />
                </SwipeableProfileAvatar>

                {/* Stats cleanly aligned beside avatar on mobile & desktop */}
                <div className="flex-1 grid grid-cols-3 gap-1 pt-6 sm:pt-8 text-center">
                  <div className="py-1.5 rounded-xl">
                    <div className="text-base sm:text-lg font-extrabold text-white font-mono-num leading-tight">
                      {mySparks.length}
                    </div>
                    <div className="text-[11px] text-zinc-400">Sparks</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFollowModalType('followers')}
                    className="py-1.5 rounded-xl hover:bg-white/[0.04] active:bg-white/[0.08] transition-colors"
                  >
                    <div className="text-base sm:text-lg font-extrabold text-white font-mono-num leading-tight">
                      {followers.length}
                    </div>
                    <div className="text-[11px] text-zinc-400">Followers</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowModalType('following')}
                    className="py-1.5 rounded-xl hover:bg-white/[0.04] active:bg-white/[0.08] transition-colors"
                  >
                    <div className="text-base sm:text-lg font-extrabold text-white font-mono-num leading-tight">
                      {following.length}
                    </div>
                    <div className="text-[11px] text-zinc-400">Following</div>
                  </button>
                </div>
              </div>

              {/* Name, Badges & Bio */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h2 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                    {currentUser.display_name}
                  </h2>
                  <VerificationBadge
                    tier={verificationTier}
                    size="sm"
                    showLabel={isElevatedVerificationTier(verificationTier)}
                  />
                </div>

                {(() => {
                  const displayBadges = (currentUser.badges || []).filter(
                    (b) =>
                      b !== GUPSHUP_BADGE_MARKER &&
                      b !== 'Tashan Official' &&
                      b !== LEGACY_GUPSHUP_BADGE_MARKER &&
                      b !== OFFICIAL_BADGE_MARKER
                  );
                  const levelInfo = getLevelProgress(userRewards.xp);
                  const equippedBadgeDef = getRewardBadgeDef(userRewards.equippedBadge);
                  const equippedTitleDef = getProfileTitleDef(userRewards.equippedTitle);
                  return (
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400">
                      <button
                        type="button"
                        onClick={() => setShowRewardsHub(true)}
                        className="inline-flex items-center gap-1 font-semibold text-amber-300 hover:text-amber-200 transition-colors font-mono-num"
                      >
                        <Award className="w-3 h-3" />
                        <span>
                          Lv.{levelInfo.level} {levelInfo.title}
                        </span>
                      </button>
                      {equippedTitleDef && (
                        <span className={`font-bold ${equippedTitleDef.accentClass}`}>
                          · {equippedTitleDef.name}
                        </span>
                      )}
                      {equippedBadgeDef && (
                        <span>
                          · {equippedBadgeDef.emoji} {equippedBadgeDef.name}
                        </span>
                      )}
                      {displayBadges.length > 0 && <span>· {displayBadges.join(' · ')}</span>}
                    </div>
                  );
                })()}

                {currentUser.bio && (
                  <p className="text-sm text-zinc-200 leading-relaxed">{currentUser.bio}</p>
                )}

                {currentUser.interests && currentUser.interests.length > 0 && (
                  <div className="text-xs text-zinc-400 pt-0.5">
                    {currentUser.interests.join(' · ')}
                  </div>
                )}

                {myBirthdayStatus ? (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-300 pt-0.5">
                    <span className="inline-flex items-center gap-1.5">
                      <Cake className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>
                        {myBirthday?.showYear
                          ? myBirthdayStatus.formattedFull
                          : myBirthdayStatus.formattedShort}
                      </span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {myBirthdayStatus.zodiac.emoji} {myBirthdayStatus.zodiac.name}
                    </span>
                    {myBirthdayStatus.isToday && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-300 font-bold">Birthday today!</span>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={openBirthdayPromptModal}
                      className="text-[11px] font-semibold text-fuchsia-400 hover:text-fuchsia-300 underline underline-offset-2 ml-1"
                    >
                      Edit
                    </button>
                  </div>
                ) : (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      onClick={openBirthdayPromptModal}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200 transition-colors"
                    >
                      <Cake className="w-3.5 h-3.5" />
                      <span>Add birthday · Unlock your Zodiac</span>
                    </button>
                  </div>
                )}

                {currentUser.links && currentUser.links.length > 0 && (
                  <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5">
                    {currentUser.links.map((lnk, idx) => (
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
              </div>
              </>
            )}

            {/* Pinned Profile Song */}
            {currentUser.profile_song && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-400 flex items-center gap-2">
                    <Music2 className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Pinned Profile Song</span>
                  </span>
                  {songPlaying && (
                    <span className="text-[11px] font-semibold text-fuchsia-400">Now Playing</span>
                  )}
                </div>
                <MusicMessageBubble
                  track={currentUser.profile_song}
                  contextId={`profile_song_${currentUser.id}`}
                  compact
                />
              </div>
            )}

            {/* Streamlined Primary Action Row + Compact Quick Tools Strip */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onOpenEditProfile}
                  className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-fuchsia-950/30 hover:opacity-95 active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5 shrink-0" />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  className="flex-1 min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-zinc-100 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowAvatarStudio(true)}
                  title="Open 3D Avatar Studio"
                  className="min-h-[44px] px-3 py-2 rounded-2xl bg-fuchsia-500/12 hover:bg-fuchsia-500/22 border border-fuchsia-400/35 text-fuchsia-100 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
                >
                  <span className="w-5 h-5 rounded-full overflow-hidden border border-white/25 shrink-0">
                    <CustomAvatarSvg
                      config={
                        currentUser.vault_settings?.customAvatar ||
                        loadCustomAvatarConfig(currentUser.id)
                      }
                      size={20}
                    />
                  </span>
                  <span>3D Avatar</span>
                </button>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setShowAmaInbox(true)}
                  title={amaPrompt}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all border ${
                    unansweredAmaCount > 0
                      ? 'bg-gradient-to-r from-rose-500/25 via-fuchsia-600/25 to-violet-600/25 border-fuchsia-400/45 text-white'
                      : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-zinc-200'
                  }`}
                >
                  <EyeOff className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                  <span>Anon Q&amp;A</span>
                  {unansweredAmaCount > 0 ? (
                    <span className="px-1.5 py-0.5 rounded-md bg-fuchsia-500 text-white text-[10px] font-mono-num leading-none">
                      {unansweredAmaCount}
                    </span>
                  ) : !amaEnabled ? (
                    <span className="text-[10px] text-zinc-500">Paused</span>
                  ) : null}
                </button>

                {onOpenInviteFriends && (
                  <button
                    type="button"
                    onClick={onOpenInviteFriends}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/15 via-fuchsia-500/15 to-violet-500/15 hover:from-amber-500/25 hover:to-fuchsia-500/25 border border-amber-400/35 text-amber-100 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all"
                  >
                    <Gift className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>Invite &amp; Earn</span>
                    {(userRewards.referralCount || 0) > 0 && (
                      <span className="text-[10px] text-amber-300 font-mono-num">
                        {userRewards.referralCount}
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShowRewardsHub(true)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/25 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all"
                >
                  <Trophy className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>Rewards</span>
                  <span className="text-[10px] text-amber-300/90 font-mono-num">
                    {userRewards.xp} XP
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowInsights(true)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-zinc-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all"
                >
                  <BarChart3 className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                  <span>Insights</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCloseFriends(true)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all"
                >
                  <Star className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400 shrink-0" />
                  <span>
                    Close Friends
                    {(currentUser.vault_settings?.closeFriendsIds?.length || 0) > 0
                      ? ` (${currentUser.vault_settings?.closeFriendsIds?.length})`
                      : ''}
                  </span>
                </button>

                {isGupShupOfficial && (
                  <button
                    type="button"
                    onClick={() => setShowOfficialAlertModal(true)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500/20 to-violet-600/20 hover:from-emerald-500/30 hover:to-violet-600/30 border border-emerald-400/40 text-emerald-100 text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.98] transition-all"
                  >
                    <Megaphone className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    <span>Official Alert</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Blink Highlights */}
        <HighlightsBar
          profileUser={currentUser}
          isOwnProfile={true}
          onViewProfile={onViewProfile}
          onHashtagClick={onHashtagClick}
        />

        {/* Instagram-Style Profile Tabs + 3-Column Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between border-b border-white/10">
            <div className="flex items-center flex-1">
              <button
                type="button"
                onClick={() => setProfileTab('sparks')}
                className={`flex-1 min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold border-b-2 transition-colors ${
                  profileTab === 'sparks'
                    ? isGupShupOfficial
                      ? 'border-violet-400 text-white'
                      : 'border-fuchsia-400 text-white'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Grid3X3 className="w-4 h-4" />
                <span>{isGupShupOfficial ? 'Dispatches' : 'Sparks'}</span>
                <span className="font-mono-num text-[11px] opacity-75">{mySparks.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('tagged')}
                className={`flex-1 min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold border-b-2 transition-colors ${
                  profileTab === 'tagged'
                    ? isGupShupOfficial
                      ? 'border-violet-400 text-white'
                      : 'border-fuchsia-400 text-white'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Tag className="w-4 h-4" />
                <span>Tagged</span>
                <span className="font-mono-num text-[11px] opacity-75">{taggedSparks.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('saved')}
                className={`flex-1 min-h-[44px] flex items-center justify-center gap-1.5 text-xs font-bold border-b-2 transition-colors ${
                  profileTab === 'saved'
                    ? isGupShupOfficial
                      ? 'border-violet-400 text-white'
                      : 'border-fuchsia-400 text-white'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Bookmark className="w-4 h-4" />
                <span>Saved</span>
                <span className="font-mono-num text-[11px] opacity-75">{savedSparks.length}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onOpenCreateSpark}
              className="min-h-[40px] px-2.5 sm:px-3 text-xs font-bold text-fuchsia-400 hover:text-fuchsia-300 whitespace-nowrap shrink-0"
            >
              + New
            </button>
          </div>

          {/* Private Saved Collections Folder Bar */}
          {profileTab === 'saved' && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setActiveCollectionId('all')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors shrink-0 ${
                    !activeCollection
                      ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                      : 'bg-[#11121A] border-white/10 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  All Saved ({savedSparks.length})
                </button>

                {savedCollections.map((col) => {
                  const isActive = activeCollection?.id === col.id;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => setActiveCollectionId(col.id)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap inline-flex items-center gap-1.5 transition-colors shrink-0 ${
                        isActive
                          ? 'bg-fuchsia-500/20 border-fuchsia-400/55 text-fuchsia-200'
                          : 'bg-[#11121A] border-white/10 text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5 text-fuchsia-400" />
                      <span>{col.name}</span>
                      <span className="font-mono-num opacity-75">({col.sparkIds.length})</span>
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setShowNewCollectionForm((v) => !v)}
                  className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border border-dashed border-white/20 bg-white/[0.03] hover:bg-white/[0.08] text-zinc-200 whitespace-nowrap inline-flex items-center gap-1.5 shrink-0"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-fuchsia-400" />
                  <span>New Collection</span>
                </button>
              </div>

              {showNewCollectionForm && (
                <form onSubmit={handleCreateCollection} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newCollectionName}
                    onChange={(e) => setNewCollectionName(sanitizeRestrictedInput(e.target.value.slice(0, 32)).value)}
                    placeholder="Collection name (e.g. Weekend Vibes, Quotes)..."
                    autoFocus
                    className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#11121A] border border-white/15 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                  />
                  <button
                    type="submit"
                    disabled={!newCollectionName.trim()}
                    className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-xs font-bold text-white shrink-0"
                  >
                    Create
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewCollectionForm(false);
                      setNewCollectionName('');
                    }}
                    className="min-h-[40px] px-3 rounded-xl bg-white/10 text-xs font-semibold text-zinc-300 shrink-0"
                  >
                    Cancel
                  </button>
                </form>
              )}

              {activeCollection && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#11121A] border border-white/10">
                  <div className="flex items-center gap-2 min-w-0">
                    <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="text-xs font-semibold text-zinc-200 truncate">
                      Private collection · {activeCollection.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      const targetId = activeCollection.id;
                      setActiveCollectionId('all');
                      await deleteSparkCollection(targetId);
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-400 hover:bg-rose-500/15 inline-flex items-center gap-1 shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete folder</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {displayedSparks.length === 0 ? (
            <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center space-y-3">
              {profileTab === 'tagged' ? (
                <Tag className="w-6 h-6 text-fuchsia-400 mx-auto" />
              ) : (
                <Sparkles className="w-6 h-6 text-fuchsia-400 mx-auto" />
              )}
              <p className="text-xs text-zinc-400">
                {profileTab === 'sparks'
                  ? 'You haven’t shared any Spark posts yet.'
                  : profileTab === 'tagged'
                  ? 'No one has tagged you in a photo Spark yet.'
                  : activeCollection
                  ? `No Sparks in "${activeCollection.name}" yet. Tap the bookmark on any Spark to organize it here.`
                  : 'You haven’t saved any Sparks yet.'}
              </p>
              {profileTab === 'sparks' && (
                <button
                  type="button"
                  onClick={onOpenCreateSpark}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
                >
                  Create First Spark
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1 sm:gap-2">
              {displayedSparks.map((s) => {
                const isPinnedTile = profileTab === 'sparks' && pinnedSet.has(s.id);
                const likesHidden = isSparkLikeCountHidden(s, hideFeedLikes);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setConfirmDeleteSparkId(null);
                      setSelectedSpark(s);
                    }}
                    className="group relative aspect-square rounded-lg sm:rounded-2xl overflow-hidden bg-[#11121A] border border-white/10 text-left active:scale-[0.98] transition-transform"
                  >
                    <SparkVisualCard
                      spark={s}
                      author={usersById[s.author_id] || currentUser}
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
          )}
        </div>

        {/* Developer Credit */}
        <footer className="pt-4 pb-2 border-t border-white/10 text-center">
          <p className="text-[11px] text-zinc-500 tracking-wide">
            Crafted with <span aria-hidden="true">💙</span> by{' '}
            <span className="font-semibold text-zinc-200">YASHRAJ JADHAV</span>
          </p>
        </footer>
      </div>

      {/* Spark Lightbox Modal (tap-to-view on mobile & desktop) */}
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
              const collab = getSparkCollab(activeSelectedSpark);
              const acceptedCollab = collab?.status === 'accepted' ? collab : null;
              return (
                <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex items-center -space-x-2 shrink-0">
                      <img
                        src={
                          usersById[activeSelectedSpark.author_id]?.avatar_url ||
                          getUserAvatarFallback(usersById[activeSelectedSpark.author_id]?.handle || 'u')
                        }
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border-2 border-[#11121A] relative z-10"
                      />
                      {acceptedCollab && (
                        <img
                          src={
                            acceptedCollab.avatarUrl ||
                            getUserAvatarFallback(acceptedCollab.handle || 'u')
                          }
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover border-2 border-[#11121A]"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">
                        @{usersById[activeSelectedSpark.author_id]?.handle || currentUser.handle}
                        {acceptedCollab ? ` & @${acceptedCollab.handle}` : ''}
                      </div>
                      {activeSelectedSpark.location && (
                        <div className="text-[11px] text-zinc-400 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 text-fuchsia-400 shrink-0" />
                          <span className="truncate">{activeSelectedSpark.location}</span>
                        </div>
                      )}
                    </div>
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
              );
            })()}

            <div className="flex-1 overflow-y-auto pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              <SparkVisualCard
                spark={activeSelectedSpark}
                author={usersById[activeSelectedSpark.author_id] || currentUser}
                onViewAuthor={
                  onViewProfile
                    ? (uid) => {
                        setSelectedSpark(null);
                        onViewProfile(uid);
                      }
                    : undefined
                }
                onHashtagClick={
                  onHashtagClick
                    ? (tag) => {
                        setSelectedSpark(null);
                        onHashtagClick(tag);
                      }
                    : undefined
                }
                currentUserId={currentUser.id}
                onVotePoll={(targetSpark, optId) => void voteSparkPoll(targetSpark, optId)}
                variant="lightbox"
              />
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between">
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
                    <button
                      type="button"
                      onClick={() => setRepostTarget(activeSelectedSpark)}
                      className="flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-emerald-300 transition-colors"
                      aria-label="Repost Spark"
                    >
                      <Repeat2 className="w-5 h-5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCollectionModalSpark(activeSelectedSpark)}
                    aria-label="Organize saved Spark"
                    className="p-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-zinc-200 transition-colors"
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
                      onMentionClick={
                        onViewProfile
                          ? (uid) => {
                              setSelectedSpark(null);
                              onViewProfile(uid);
                            }
                          : undefined
                      }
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

                {/* Creator Controls Bar */}
                {isSparkAuthorOrCollab(activeSelectedSpark, currentUser.id) && (() => {
                  const isPinned = pinnedSet.has(activeSelectedSpark.id);
                  const sparkHiddenLikes = isSparkLikeCountHidden(activeSelectedSpark, false);
                  const policy = getSparkCommentPolicy(activeSelectedSpark);
                  const nextPolicy: SparkCommentPolicy =
                    policy === 'everyone'
                      ? 'followers'
                      : policy === 'followers'
                      ? 'off'
                      : 'everyone';
                  return (
                    <div className="pt-2 border-t border-white/10 space-y-2">
                      {pinNotice && (
                        <div className="px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-[11px] font-semibold text-amber-200">
                          {pinNotice}
                        </div>
                      )}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await togglePinSpark(activeSelectedSpark.id);
                            if (res === 'limit') {
                              showPinToast('You can pin up to 3 Sparks. Unpin one first.');
                            } else if (res === 'pinned') {
                              showPinToast('Pinned to top of your profile!');
                            } else {
                              showPinToast('Unpinned from profile.');
                            }
                          }}
                          className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1 transition-colors ${
                            isPinned
                              ? 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200'
                              : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/10'
                          }`}
                        >
                          <Pin className="w-3 h-3" />
                          <span>{isPinned ? 'Unpin' : 'Pin'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={async () => {
                            await toggleArchiveSpark(activeSelectedSpark.id);
                            setSelectedSpark(null);
                          }}
                          className="min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold bg-white/[0.04] hover:bg-amber-500/15 border border-white/10 text-zinc-300 hover:text-amber-200 inline-flex items-center gap-1 transition-colors"
                        >
                          <Archive className="w-3 h-3" />
                          <span>Archive</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void updateSparkControls(activeSelectedSpark, {
                              hideLikes: !sparkHiddenLikes,
                            })
                          }
                          className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1 transition-colors ${
                            sparkHiddenLikes
                              ? 'bg-violet-500/20 border-violet-400/45 text-violet-200'
                              : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/10'
                          }`}
                        >
                          {sparkHiddenLikes ? (
                            <Eye className="w-3 h-3" />
                          ) : (
                            <EyeOff className="w-3 h-3" />
                          )}
                          <span>{sparkHiddenLikes ? 'Show Likes' : 'Hide Likes'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const nextAudience =
                              getSparkAudience(activeSelectedSpark) === 'close_friends'
                                ? 'everyone'
                                : 'close_friends';
                            void updateSparkControls(activeSelectedSpark, {
                              audience: nextAudience,
                            });
                            showPinToast(
                              nextAudience === 'close_friends'
                                ? 'Audience set to Close Friends'
                                : 'Audience set to Everyone'
                            );
                          }}
                          className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1 transition-colors ${
                            getSparkAudience(activeSelectedSpark) === 'close_friends'
                              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                              : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/10'
                          }`}
                        >
                          <Star
                            className={`w-3 h-3 ${
                              getSparkAudience(activeSelectedSpark) === 'close_friends'
                                ? 'fill-emerald-400 text-emerald-400'
                                : ''
                            }`}
                          />
                          <span>
                            {getSparkAudience(activeSelectedSpark) === 'close_friends'
                              ? 'Close Friends'
                              : 'Everyone'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void updateSparkControls(activeSelectedSpark, {
                              commentPolicy: nextPolicy,
                            })
                          }
                          className="min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold bg-white/[0.04] hover:bg-white/10 border border-white/10 text-zinc-300 inline-flex items-center gap-1 transition-colors"
                        >
                          <MessageSquareOff className="w-3 h-3 text-fuchsia-300" />
                          <span>
                            Comments:{' '}
                            {policy === 'everyone'
                              ? 'Everyone'
                              : policy === 'followers'
                              ? 'Followers'
                              : 'Off'}
                          </span>
                        </button>

                        {confirmDeleteSparkId === activeSelectedSpark.id ? (
                          <div className="flex items-center gap-1 ml-auto">
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteSpark(activeSelectedSpark.id);
                                setConfirmDeleteSparkId(null);
                                setSelectedSpark(null);
                              }}
                              className="min-h-[34px] px-2.5 py-1 rounded-xl bg-rose-600 text-white text-[11px] font-bold"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSparkId(null)}
                              className="min-h-[34px] px-2 py-1 rounded-xl bg-white/10 text-zinc-300 text-[11px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSparkId(activeSelectedSpark.id)}
                            aria-label="Delete Spark"
                            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-[11px] font-bold inline-flex items-center gap-1 ml-auto"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Followers / Following Modal */}
      {followModalType && (() => {
        const rawList = followModalType === 'followers' ? followers : following;
        const normalizedFollowQuery = followListQuery.trim().toLowerCase();
        const closeFollowModal = () => {
          setFollowModalType(null);
          setConfirmUnfollowId(null);
          setConfirmRemoveFollowerId(null);
          setFollowListQuery('');
        };
        const visibleFollowRows = rawList.filter((rel) => {
          const uid = followModalType === 'followers' ? rel.follower_id : rel.following_id;
          const u = usersById[uid];
          if (!u) return false;
          if (!normalizedFollowQuery) return true;
          return (
            u.display_name.toLowerCase().includes(normalizedFollowQuery) ||
            u.handle.toLowerCase().includes(normalizedFollowQuery)
          );
        });

        return (
          <div
            onClick={closeFollowModal}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col max-h-[82dvh] shadow-2xl"
            >
              <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />
              <div className="flex items-center justify-between pb-3 border-b border-white/10">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-white capitalize">{followModalType}</span>
                  <span className="text-xs font-mono-num text-zinc-400">
                    {rawList.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={closeFollowModal}
                  aria-label="Close list"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {rawList.length > 0 && (
                <div className="pt-3 relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3.5 top-1/2 translate-y-[1px] pointer-events-none" />
                  <input
                    type="text"
                    value={followListQuery}
                    onChange={(e) => setFollowListQuery(e.target.value)}
                    placeholder={`Search ${followModalType}...`}
                    className="w-full min-h-[38px] pl-9 pr-8 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
                  />
                  {followListQuery && (
                    <button
                      type="button"
                      onClick={() => setFollowListQuery('')}
                      aria-label="Clear search"
                      className="absolute right-2.5 top-1/2 translate-y-[1px] p-1 text-zinc-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              <div className="flex-1 overflow-y-auto py-3 space-y-2">
                {visibleFollowRows.map((rel) => {
                  const uid =
                    followModalType === 'followers' ? rel.follower_id : rel.following_id;
                  const u = usersById[uid];
                  if (!u) return null;

                  return (
                    <div
                      key={rel.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-[#0c0e14] border border-white/5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          closeFollowModal();
                          onViewProfile?.(u.id);
                        }}
                        className="flex items-center gap-3 min-w-0 text-left flex-1"
                      >
                        <img
                          src={u.avatar_url || getUserAvatarFallback(u.handle)}
                          alt={u.display_name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                            <span className="truncate">{u.display_name}</span>
                            <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">@{u.handle}</div>
                        </div>
                      </button>

                      {followModalType === 'followers' && (() => {
                        const iFollow = followingIds.has(u.id);
                        const requested = followRequests.some(
                          (r) =>
                            r.requester_id === currentUser.id &&
                            r.target_id === u.id &&
                            r.status === 'pending'
                        );
                        return confirmRemoveFollowerId === u.id ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                await removeFollower(u.id);
                                setConfirmRemoveFollowerId(null);
                              }}
                              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold"
                            >
                              Remove
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveFollowerId(null)}
                              className="min-h-[34px] px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-300 text-[11px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 shrink-0">
                            {!iFollow && (
                              <button
                                type="button"
                                onClick={() =>
                                  requested ? unfollowUser(u.id) : followUser(u.id)
                                }
                                className={`min-h-[34px] px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 active:scale-95 transition-all ${
                                  requested
                                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                    : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white'
                                }`}
                              >
                                {requested ? (
                                  <>
                                    <Clock className="w-3 h-3" />
                                    <span>Requested</span>
                                  </>
                                ) : (
                                  <>
                                    <UserPlus className="w-3 h-3" />
                                    <span>Follow Back</span>
                                  </>
                                )}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmUnfollowId(null);
                                setConfirmRemoveFollowerId(u.id);
                              }}
                              className="min-h-[34px] px-2.5 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-400 text-[11px] font-semibold flex items-center gap-1 transition-colors"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          </div>
                        );
                      })()}

                      {followModalType === 'following' && (
                        confirmUnfollowId === u.id ? (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={async () => {
                                await unfollowUser(u.id);
                                setConfirmUnfollowId(null);
                              }}
                              className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmUnfollowId(null)}
                              className="min-h-[34px] px-2 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-zinc-300 text-[11px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmRemoveFollowerId(null);
                              setConfirmUnfollowId(u.id);
                            }}
                            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-400 text-xs font-semibold flex items-center gap-1 shrink-0 transition-colors"
                          >
                            <UserMinus className="w-3.5 h-3.5" />
                            <span>Unfollow</span>
                          </button>
                        )
                      )}
                    </div>
                  );
                })}
                {visibleFollowRows.length === 0 && (
                  <div className="py-10 text-center text-xs text-zinc-500">
                    {rawList.length === 0
                      ? `No ${followModalType} yet.`
                      : `No ${followModalType} match "${followListQuery.trim()}".`}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      <QRCodeCardModal
        isOpen={showQrModal}
        user={currentUser}
        onClose={() => setShowQrModal(false)}
      />

      <ArchiveModal
        isOpen={showArchive}
        onClose={() => setShowArchive(false)}
      />

      <CloseFriendsModal
        isOpen={showCloseFriends}
        onClose={() => setShowCloseFriends(false)}
      />

      <CreatorInsightsModal
        isOpen={showInsights}
        onClose={() => setShowInsights(false)}
        onOpenCreateSpark={onOpenCreateSpark}
        onSelectSpark={(s) => setSelectedSpark(s)}
      />

      <CommentsSheet
        spark={activeCommentSpark}
        onClose={() => setCommentSpark(null)}
        onViewProfile={
          onViewProfile
            ? (uid) => {
                setCommentSpark(null);
                setSelectedSpark(null);
                onViewProfile(uid);
              }
            : undefined
        }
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

      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        onOpenEditProfile={onOpenEditProfile}
        onOpenQr={() => setShowQrModal(true)}
        onOpenArchive={() => setShowArchive(true)}
        onOpenCloseFriends={() => setShowCloseFriends(true)}
        onOpenInsights={() => setShowInsights(true)}
        onOpenVibeRecap={() => setShowVibeRecap(true)}
        onOpenSavedCollections={() => {
          setProfileTab('saved');
          setActiveCollectionId('all');
        }}
        onOpenTimeSpent={() => setShowTimeSpent(true)}
        onOpenVaultSettings={onOpenVaultSettings}
        canOpenAdminPanel={canOpenAdminPanel}
        onOpenAdminPanel={onOpenAdminPanel}
        onOpenAuthSetup={onOpenAuthSetup}
        onSignOut={onSignOut}
      />

      <TimeSpentModal
        isOpen={showTimeSpent}
        onClose={() => setShowTimeSpent(false)}
        onViewProfile={onViewProfile}
      />

      <VibeRecapModal isOpen={showVibeRecap} onClose={() => setShowVibeRecap(false)} />

      <RepostModal
        spark={repostTarget}
        onClose={() => setRepostTarget(null)}
      />

      <SaveToCollectionModal
        spark={collectionModalSpark}
        onClose={() => setCollectionModalSpark(null)}
      />

      <AmaInboxModal isOpen={showAmaInbox} onClose={() => setShowAmaInbox(false)} />

      <RewardsHubModal
        isOpen={showRewardsHub}
        onClose={() => setShowRewardsHub(false)}
        onOpenInviteFriends={onOpenInviteFriends}
      />

      <NoteViewerModal
        user={showNoteViewer ? currentUser : null}
        onEditOwnNote={() => setShowNoteComposer(true)}
        onClose={() => setShowNoteViewer(false)}
        onViewProfile={onViewProfile}
        onHashtagClick={onHashtagClick}
      />

      <NoteComposerModal
        isOpen={showNoteComposer}
        onClose={() => setShowNoteComposer(false)}
      />

      <OfficialAlertModal
        isOpen={showOfficialAlertModal}
        onClose={() => setShowOfficialAlertModal(false)}
      />

      <AvatarCreatorModal
        isOpen={showAvatarStudio}
        userId={currentUser.id}
        initialConfig={currentUser.vault_settings?.customAvatar || loadCustomAvatarConfig(currentUser.id)}
        onClose={() => setShowAvatarStudio(false)}
        onSaveConfig={async (cfg) => {
          saveCustomAvatarConfig(currentUser.id, cfg);
          await updateVaultSettings({ customAvatar: cfg });
        }}
        onSetProfileAvatarUrl={async (nextAvatarUrl, cfg) => {
          saveCustomAvatarConfig(currentUser.id, cfg);
          await updateCurrentUser({
            avatar_url: nextAvatarUrl,
            vault_settings: {
              ...(currentUser.vault_settings || {}),
              customAvatar: cfg,
            },
          });
        }}
      />
    </div>
  );
}
