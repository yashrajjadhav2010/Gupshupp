import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bookmark,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  EyeOff,
  FolderPlus,
  Grid3X3,
  Heart,
  Layers,
  Lock,
  MapPin,
  Menu,
  MessageCircle,
  Music2,
  Pause,
  Play,
  QrCode,
  Repeat2,
  Share2,
  Sparkles,
  Star,
  Trash2,
  UserMinus,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { SparkPost } from '../../types';
import { CloseFriendsModal } from '../blinks/CloseFriendsModal';
import { HighlightsBar } from '../blinks/HighlightsBar';
import { MusicMessageBubble } from '../chat/MusicMessageBubble';
import {
  getUserVerificationTier,
  GUPSHUP_BADGE_MARKER,
  isElevatedVerificationTier,
  OFFICIAL_BADGE_MARKER,
  VerificationBadge,
} from '../common/VerificationBadge';
import { MentionText } from '../common/MentionAutocomplete';
import { CommentsSheet } from '../sparks/CommentsSheet';
import { RepostModal } from '../sparks/RepostModal';
import { SaveToCollectionModal } from '../sparks/SaveToCollectionModal';
import { SparkVisualCard } from '../sparks/SparkVisualCard';
import { DEFAULT_AMA_PROMPT, parseAmaNotification } from '../../lib/ama';
import { AmaInboxModal } from './AmaInboxModal';
import { CreatorInsightsModal } from './CreatorInsightsModal';
import { SettingsModal } from './SettingsModal';
import { VibeRecapModal } from './VibeRecapModal';

interface ProfileProps {
  onOpenEditProfile: () => void;
  onOpenVaultSettings?: () => void;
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
    notifications,
    sparks,
    toggleSparkLike,
    voteSparkPoll,
    unfollowUser,
    savedSparkIds,
    savedCollections,
    createSparkCollection,
    deleteSparkCollection,
  } = useApp();
  const { currentTrack, isPlaying, playTrack, pause } = useMusicPlayer();

  const [followModalType, setFollowModalType] = useState<'followers' | 'following' | null>(null);
  const [confirmUnfollowId, setConfirmUnfollowId] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCloseFriends, setShowCloseFriends] = useState(false);
  const [showInsights, setShowInsights] = useState(false);
  const [showVibeRecap, setShowVibeRecap] = useState(false);
  const [showAmaInbox, setShowAmaInbox] = useState(false);
  const [commentSpark, setCommentSpark] = useState<SparkPost | null>(null);
  const [repostTarget, setRepostTarget] = useState<SparkPost | null>(null);
  const [collectionModalSpark, setCollectionModalSpark] = useState<SparkPost | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [profileTab, setProfileTab] = useState<'sparks' | 'saved'>('sparks');
  const [activeCollectionId, setActiveCollectionId] = useState<string>('all');
  const [showNewCollectionForm, setShowNewCollectionForm] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState('');
  const [selectedSpark, setSelectedSpark] = useState<SparkPost | null>(null);
  const activeSelectedSpark = selectedSpark
    ? sparks.find((s) => s.id === selectedSpark.id) || selectedSpark
    : null;
  const activeCommentSpark = commentSpark
    ? sparks.find((s) => s.id === commentSpark.id) || commentSpark
    : null;

  const savedSparks = useMemo(
    () => sparks.filter((s) => savedSparkIds.includes(s.id)),
    [savedSparkIds, sparks]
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
    return sparks.filter((s) => activeCollection.sparkIds.includes(s.id));
  }, [activeCollection, savedSparks, sparks]);

  const unansweredAmaCount = useMemo(
    () =>
      notifications.reduce((acc, n) => {
        const item = parseAmaNotification(n);
        return item && !item.answered ? acc + 1 : acc;
      }, 0),
    [notifications]
  );

  if (!currentUser) return null;

  const followers = follows.filter((f) => f.following_id === currentUser.id);
  const following = follows.filter((f) => f.follower_id === currentUser.id);
  const mySparks = sparks.filter((s) => s.author_id === currentUser.id);
  const displayedSparks = profileTab === 'sparks' ? mySparks : filteredSavedSparks;
  const amaEnabled = currentUser.vault_settings?.amaEnabled !== false;
  const amaPrompt = currentUser.vault_settings?.amaPrompt || DEFAULT_AMA_PROMPT;

  const songPlaying =
    Boolean(currentUser.profile_song) &&
    isPlaying &&
    currentTrack?.id === currentUser.profile_song?.id;

  const shareUrl = `${window.location.origin}/?u=${encodeURIComponent(currentUser.handle)}`;

  const handleCopyShareLink = () => {
    navigator.clipboard.writeText(shareUrl).catch(() => {});
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCollectionName.trim();
    if (!clean) return;
    const created = await createSparkCollection(clean);
    setNewCollectionName('');
    setShowNewCollectionForm(false);
    if (created) {
      setActiveCollectionId(created.id);
    }
  };

  return (
    <div className="flex-1 h-full bg-[#08090f] overflow-y-auto pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10">
      <div className="max-w-3xl mx-auto px-3.5 sm:px-8 pt-[max(0.85rem,env(safe-area-inset-top))] pb-6 space-y-4 sm:space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-white truncate">
              @{currentUser.handle}
            </h1>
            <VerificationBadge tier={getUserVerificationTier(currentUser)} size="md" />
            {currentUser.is_private && <Lock className="w-4 h-4 text-zinc-400 shrink-0" />}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowVibeRecap(true)}
              title="My GupShup Vibe Recap"
              className="min-h-[40px] px-3 rounded-xl bg-gradient-to-r from-violet-600/25 to-fuchsia-600/25 hover:from-violet-600/35 hover:to-fuchsia-600/35 border border-fuchsia-500/35 text-fuchsia-200 text-xs font-bold inline-flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />
              <span>Recap</span>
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
              title="Settings and activity"
              aria-label="Settings and activity"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#11121A] border border-white/10 text-zinc-100 hover:bg-white/10 active:scale-95 transition-all"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile-Optimized Instagram-Style Profile Card */}
        <div className="rounded-3xl bg-[#11121A] border border-white/10 overflow-hidden shadow-xl shadow-black/40">
          {/* Compact Ambient Banner */}
          <div className="relative h-16 sm:h-24 bg-gradient-to-r from-violet-900/55 via-fuchsia-800/40 to-indigo-900/55 overflow-hidden">
            <div className="absolute -top-10 -left-10 w-44 h-44 rounded-full bg-violet-500/25 blur-3xl" />
            <div className="absolute -bottom-8 right-0 w-44 h-44 rounded-full bg-fuchsia-500/20 blur-3xl" />
            <div className="absolute top-2.5 right-3 text-[11px] font-semibold text-zinc-200 bg-black/45 backdrop-blur-md border border-white/10 px-2.5 py-1 rounded-lg">
              {currentUser.vibe}
            </div>
          </div>

          <div className="px-4 sm:px-6 pb-5 -mt-8 sm:-mt-10 space-y-4 relative z-10">
            {/* Avatar + Inline Stats Row (Instagram Style) */}
            <div className="flex items-center gap-4 sm:gap-6">
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0">
                <img
                  src={optimizeCloudinaryUrl(
                    currentUser.avatar_url || getUserAvatarFallback(currentUser.handle),
                    { width: 240 }
                  )}
                  alt={currentUser.display_name}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-[#11121A] ring-2 ring-fuchsia-500/60 shadow-xl"
                />
                <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#22c55e] border-2 border-[#11121A]" />
              </div>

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
                  tier={getUserVerificationTier(currentUser)}
                  size="sm"
                  showLabel={isElevatedVerificationTier(getUserVerificationTier(currentUser))}
                />
              </div>

              {(() => {
                const displayBadges = (currentUser.badges || []).filter(
                  (b) => b !== GUPSHUP_BADGE_MARKER && b !== OFFICIAL_BADGE_MARKER
                );
                return displayBadges.length ? (
                  <div className="text-[11px] text-zinc-400">{displayBadges.join(' · ')}</div>
                ) : null;
              })()}

              {currentUser.bio && (
                <p className="text-sm text-zinc-200 leading-relaxed">{currentUser.bio}</p>
              )}

              {currentUser.interests && currentUser.interests.length > 0 && (
                <div className="text-xs text-zinc-400 pt-0.5">
                  {currentUser.interests.join(' · ')}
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

            {/* Mobile-First Thumb-Friendly Action Row */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={onOpenEditProfile}
                className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-fuchsia-950/30 hover:opacity-95 active:scale-[0.98] transition-all"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.11] border border-white/10 text-zinc-100 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share Profile</span>
              </button>
              <button
                type="button"
                onClick={() => setShowInsights(true)}
                className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-100 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
              >
                <BarChart3 className="w-3.5 h-3.5 text-fuchsia-400" />
                <span>Creator Insights</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCloseFriends(true)}
                className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
              >
                <Star className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                <span>
                  Close Friends
                  {(currentUser.vault_settings?.closeFriendsIds?.length || 0) > 0
                    ? ` (${currentUser.vault_settings?.closeFriendsIds?.length})`
                    : ''}
                </span>
              </button>
            </div>

            {/* Anonymous Q&A Box Entry */}
            <button
              type="button"
              onClick={() => setShowAmaInbox(true)}
              className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-gradient-to-r from-rose-500/15 via-fuchsia-600/15 to-violet-600/15 hover:from-rose-500/20 hover:via-fuchsia-600/20 hover:to-violet-600/20 border border-fuchsia-500/30 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-all"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 via-fuchsia-600 to-amber-500 flex items-center justify-center shrink-0">
                  <EyeOff className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white truncate">
                    Anonymous Q&amp;A Box
                  </div>
                  <div className="text-[11px] text-zinc-300 truncate">{amaPrompt}</div>
                </div>
              </div>
              <span
                className={`text-[11px] font-bold px-2.5 py-1 rounded-xl shrink-0 ${
                  unansweredAmaCount > 0
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                    : amaEnabled
                    ? 'bg-white/10 text-zinc-200'
                    : 'bg-white/[0.05] text-zinc-400'
                }`}
              >
                {unansweredAmaCount > 0
                  ? `${unansweredAmaCount} new`
                  : amaEnabled
                  ? 'Inbox'
                  : 'Paused'}
              </span>
            </button>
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
                className={`flex-1 min-h-[44px] flex items-center justify-center gap-2 text-xs font-bold border-b-2 transition-colors ${
                  profileTab === 'sparks'
                    ? 'border-fuchsia-400 text-white'
                    : 'border-transparent text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Grid3X3 className="w-4 h-4" />
                <span>Sparks</span>
                <span className="font-mono-num text-[11px] opacity-75">{mySparks.length}</span>
              </button>
              <button
                type="button"
                onClick={() => setProfileTab('saved')}
                className={`flex-1 min-h-[44px] flex items-center justify-center gap-2 text-xs font-bold border-b-2 transition-colors ${
                  profileTab === 'saved'
                    ? 'border-fuchsia-400 text-white'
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
              className="min-h-[40px] px-3 text-xs font-bold text-fuchsia-400 hover:text-fuchsia-300 whitespace-nowrap shrink-0"
            >
              + New Spark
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
                    onChange={(e) => setNewCollectionName(e.target.value.slice(0, 32))}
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
              <Sparkles className="w-6 h-6 text-fuchsia-400 mx-auto" />
              <p className="text-xs text-zinc-400">
                {profileTab === 'sparks'
                  ? 'You haven’t shared any Spark posts yet.'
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
              {displayedSparks.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSpark(s)}
                  className="group relative aspect-square rounded-lg sm:rounded-2xl overflow-hidden bg-[#11121A] border border-white/10 text-left active:scale-[0.98] transition-transform"
                >
                  <SparkVisualCard
                    spark={s}
                    author={usersById[s.author_id] || currentUser}
                    currentUserId={currentUser.id}
                    variant="tile"
                  />
                  {s.music_track && (
                    <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/55 backdrop-blur-md flex items-center justify-center text-white">
                      <Music2 className="w-3 h-3 text-fuchsia-300" />
                    </span>
                  )}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent px-2 py-1.5 flex items-center justify-between text-[11px] font-bold text-white">
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <Heart className="w-3 h-3 fill-rose-500 text-rose-500" />
                      {s.likes.length}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <MessageCircle className="w-3 h-3" />
                      {s.comments_count}
                    </span>
                  </div>
                </button>
              ))}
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
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={
                    usersById[activeSelectedSpark.author_id]?.avatar_url ||
                    getUserAvatarFallback(usersById[activeSelectedSpark.author_id]?.handle || 'u')
                  }
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full object-cover"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    @{usersById[activeSelectedSpark.author_id]?.handle || currentUser.handle}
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
                      <span className="font-mono-num">{activeSelectedSpark.likes.length}</span>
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
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Followers / Following Modal */}
      {followModalType && (
        <div
          onClick={() => setFollowModalType(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col max-h-[82dvh] shadow-2xl"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <span className="text-sm font-bold text-white capitalize">{followModalType}</span>
              <button
                type="button"
                onClick={() => setFollowModalType(null)}
                aria-label="Close list"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-2">
              {(followModalType === 'followers' ? followers : following).map((rel) => {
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
                        setFollowModalType(null);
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

                    {followModalType === 'following' && (
                      confirmUnfollowId === u.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await unfollowUser(u.id);
                              setConfirmUnfollowId(null);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmUnfollowId(null)}
                            className="px-2 py-1.5 rounded-lg bg-white/10 text-zinc-300 text-[11px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmUnfollowId(u.id)}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-400 text-xs font-semibold flex items-center gap-1 shrink-0"
                        >
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>Unfollow</span>
                        </button>
                      )
                    )}
                  </div>
                );
              })}
              {(followModalType === 'followers' ? followers : following).length === 0 && (
                <div className="py-10 text-center text-xs text-zinc-500">
                  No {followModalType} yet.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* QR & Share Modal */}
      {showQrModal && (
        <div
          onClick={() => setShowQrModal(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs bg-[#11121A] border border-white/15 rounded-3xl p-6 text-center space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Share GupShup Profile</span>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mx-auto w-44 h-44 rounded-2xl bg-white p-3 flex items-center justify-center">
              <svg viewBox="0 0 21 21" className="w-full h-full text-zinc-950">
                <rect x="0" y="0" width="7" height="7" fill="currentColor" />
                <rect x="1" y="1" width="5" height="5" fill="#fff" />
                <rect x="2" y="2" width="3" height="3" fill="currentColor" />
                <rect x="14" y="0" width="7" height="7" fill="currentColor" />
                <rect x="15" y="1" width="5" height="5" fill="#fff" />
                <rect x="16" y="2" width="3" height="3" fill="currentColor" />
                <rect x="0" y="14" width="7" height="7" fill="currentColor" />
                <rect x="1" y="15" width="5" height="5" fill="#fff" />
                <rect x="2" y="16" width="3" height="3" fill="currentColor" />
                {Array.from({ length: 12 }, (_, i) => {
                  const seed = currentUser.handle.charCodeAt(i % currentUser.handle.length) + i * 7;
                  const x = 8 + (seed % 5);
                  const y = 8 + ((seed * 3) % 5);
                  return <rect key={i} x={x} y={y} width="1" height="1" fill="currentColor" />;
                })}
                <rect x="8" y="2" width="4" height="2" fill="currentColor" />
                <rect x="14" y="9" width="5" height="2" fill="currentColor" />
                <rect x="9" y="14" width="3" height="5" fill="currentColor" />
                <rect x="14" y="14" width="4" height="4" fill="currentColor" />
              </svg>
            </div>

            <div className="text-xs text-zinc-400 truncate">@{currentUser.handle}</div>

            <button
              type="button"
              onClick={handleCopyShareLink}
              className="w-full min-h-[44px] py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLink ? 'Profile Link Copied!' : 'Copy Profile Link'}</span>
            </button>
          </div>
        </div>
      )}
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
        onOpenCloseFriends={() => setShowCloseFriends(true)}
        onOpenInsights={() => setShowInsights(true)}
        onOpenVibeRecap={() => setShowVibeRecap(true)}
        onOpenSavedCollections={() => {
          setProfileTab('saved');
          setActiveCollectionId('all');
        }}
        onOpenVaultSettings={onOpenVaultSettings}
        canOpenAdminPanel={canOpenAdminPanel}
        onOpenAdminPanel={onOpenAdminPanel}
        onOpenAuthSetup={onOpenAuthSetup}
        onSignOut={onSignOut}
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
    </div>
  );
}
