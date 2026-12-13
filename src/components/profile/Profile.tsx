import React, { useState } from 'react';
import {
  BadgeCheck,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Heart,
  KeyRound,
  Lock,
  LogOut,
  MessageCircle,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  UserMinus,
  Wand2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { getUserAvatarFallback } from '../../services/avatarService';
import { MusicMessageBubble } from '../chat/MusicMessageBubble';

interface ProfileProps {
  onOpenEditProfile: () => void;
  onOpenAdminPanel: () => void;
  onOpenCreateSpark: () => void;
  onSignOut?: () => void;
  onOpenAuthSetup?: () => void;
}

export function Profile({
  onOpenEditProfile,
  onOpenAdminPanel,
  onOpenCreateSpark,
  onSignOut,
  onOpenAuthSetup,
}: ProfileProps) {
  const {
    isPreviewMode,
    setPreviewOnboarding,
    resetPreviewData,
    currentUser,
    usersById,
    follows,
    sparks,
    unfollowUser,
  } = useApp();
  const { currentTrack, isPlaying } = useMusicPlayer();

  const [followModalType, setFollowModalType] = useState<'followers' | 'following' | null>(null);
  const [confirmUnfollowId, setConfirmUnfollowId] = useState<string | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (!currentUser) return null;

  const followers = follows.filter((f) => f.following_id === currentUser.id);
  const following = follows.filter((f) => f.follower_id === currentUser.id);
  const mySparks = sparks.filter((s) => s.author_id === currentUser.id);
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

  return (
    <div className="flex-1 h-full bg-[#08090f] overflow-y-auto pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-10">
      <div className="max-w-3xl mx-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:p-8 space-y-5 sm:space-y-6">
        {/* Top Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <h1 className="text-lg sm:text-xl font-extrabold text-white truncate">
              @{currentUser.handle}
            </h1>
            {currentUser.is_verified && <BadgeCheck className="w-5 h-5 text-blue-400 shrink-0" />}
            {currentUser.is_private && <Lock className="w-4 h-4 text-zinc-400 shrink-0" />}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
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
              onClick={onOpenAdminPanel}
              title="Verification & Admin Panel"
              aria-label="Verification and Admin Panel"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#11121A] border border-white/10 text-zinc-200 hover:bg-white/10 active:scale-95 transition-all"
            >
              <ShieldCheck className="w-4 h-4 text-violet-400" />
            </button>
            {onOpenAuthSetup && (
              <button
                type="button"
                onClick={onOpenAuthSetup}
                title="Connect Clerk & Supabase Keys"
                aria-label="Connect Keys"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-violet-500/15 border border-violet-500/30 text-violet-300 hover:bg-violet-500/25 active:scale-95 transition-all"
              >
                <KeyRound className="w-4 h-4" />
              </button>
            )}
            {onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                title="Sign Out"
                aria-label="Sign Out"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 hover:bg-rose-500/20 active:scale-95 transition-all"
              >
                <LogOut className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Profile Hero Card with Gradient Banner */}
        <div className="rounded-3xl bg-[#11121A] border border-white/10 overflow-hidden shadow-xl shadow-black/40 ring-1 ring-inset ring-white/[0.04]">
          {/* Ambient Cover Banner */}
          <div className="relative h-28 sm:h-32 bg-gradient-to-r from-violet-900/60 via-fuchsia-800/45 to-indigo-900/60 overflow-hidden">
            <div className="absolute -top-12 -left-10 w-52 h-52 rounded-full bg-violet-500/30 blur-3xl" />
            <div className="absolute -bottom-10 right-0 w-56 h-56 rounded-full bg-fuchsia-500/25 blur-3xl" />
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-black/45 backdrop-blur-md border border-white/10 text-[11px] font-semibold text-zinc-200">
                {currentUser.vibe}
              </span>
            </div>
          </div>

          <div className="px-4 sm:px-6 pb-5 sm:pb-6 -mt-10 sm:-mt-12 space-y-5 relative z-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="flex items-end gap-3.5 sm:gap-4">
                <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0">
                  <img
                    src={currentUser.avatar_url || getUserAvatarFallback(currentUser.handle)}
                    alt={currentUser.display_name}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 sm:w-24 sm:h-24 rounded-full object-cover border-4 border-[#11121A] ring-2 ring-fuchsia-500/60 shadow-xl"
                  />
                  <span className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#22c55e] border-2 border-[#11121A]" />
                </div>

                <div className="pb-1 min-w-0">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight truncate">
                    {currentUser.display_name}
                  </h2>
                  {currentUser.badges?.length ? (
                    <div className="text-xs text-zinc-400 mt-0.5 truncate">
                      {currentUser.badges.join(' · ')}
                    </div>
                  ) : null}
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenEditProfile}
                className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 shadow-lg shadow-fuchsia-950/30 hover:opacity-95 active:scale-[0.98] transition-all"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile</span>
              </button>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-[#0c0e14]/90 border border-white/5 text-center">
              <button
                type="button"
                onClick={() => setFollowModalType('followers')}
                className="py-1.5 rounded-xl hover:bg-white/[0.04] transition-colors"
              >
                <div className="text-lg font-extrabold text-white font-mono-num">
                  {followers.length}
                </div>
                <div className="text-[11px] text-zinc-400">Followers</div>
              </button>
              <button
                type="button"
                onClick={() => setFollowModalType('following')}
                className="py-1.5 rounded-xl hover:bg-white/[0.04] transition-colors"
              >
                <div className="text-lg font-extrabold text-white font-mono-num">
                  {following.length}
                </div>
                <div className="text-[11px] text-zinc-400">Following</div>
              </button>
              <div className="py-1.5 rounded-xl">
                <div className="text-lg font-extrabold text-white font-mono-num">
                  {mySparks.length}
                </div>
                <div className="text-[11px] text-zinc-400">Sparks</div>
              </div>
            </div>

            {currentUser.bio && (
              <p className="text-sm text-zinc-200 leading-relaxed">{currentUser.bio}</p>
            )}

            {currentUser.interests && currentUser.interests.length > 0 && (
              <div className="text-xs text-zinc-400">{currentUser.interests.join(' · ')}</div>
            )}

            {currentUser.links && currentUser.links.length > 0 && (
              <div className="flex flex-wrap gap-3">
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

            {currentUser.profile_song && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-zinc-400 flex items-center gap-2">
                    <span
                      className={`inline-block w-2.5 h-2.5 rounded-full bg-fuchsia-400 ${
                        songPlaying ? 'animate-ping' : ''
                      }`}
                    />
                    Pinned Profile Song
                  </span>
                  {songPlaying && (
                    <span className="text-[11px] font-semibold text-fuchsia-400">Now Playing</span>
                  )}
                </div>
                <MusicMessageBubble track={currentUser.profile_song} />
              </div>
            )}
          </div>
        </div>

        {/* Preview Controls Banner when running without Auth/DB keys */}
        {isPreviewMode && (
          <div className="rounded-2xl bg-[#11121A] border border-violet-500/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-white">UI Preview Workspace</div>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Changes save locally in your browser until Clerk & Supabase keys are added.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewOnboarding(true)}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5"
              >
                <Wand2 className="w-3.5 h-3.5 text-fuchsia-400" />
                <span>Test Onboarding</span>
              </button>
              <button
                type="button"
                onClick={resetPreviewData}
                className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                <span>Reset Demo</span>
              </button>
            </div>
          </div>
        )}

        {/* Sparks Grid */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-fuchsia-400" />
              <span>Your Sparks ({mySparks.length})</span>
            </h3>
            <button
              type="button"
              onClick={onOpenCreateSpark}
              className="text-xs font-bold text-fuchsia-400 hover:text-fuchsia-300"
            >
              + Post Spark
            </button>
          </div>

          {mySparks.length === 0 ? (
            <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center space-y-3">
              <p className="text-xs text-zinc-400">You haven’t shared any Spark posts yet.</p>
              <button
                type="button"
                onClick={onOpenCreateSpark}
                className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
              >
                Create First Spark
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {mySparks.map((s) => (
                <div
                  key={s.id}
                  className="group relative aspect-[4/5] rounded-2xl overflow-hidden bg-[#11121A] border border-white/10"
                >
                  <img
                    src={s.image_url}
                    alt={s.caption || 'Spark'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-3 text-xs font-bold text-white">
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500" />
                      {s.likes.length}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <MessageCircle className="w-3.5 h-3.5" />
                      {s.comments_count}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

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
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={u.avatar_url || getUserAvatarFallback(u.handle)}
                        alt={u.display_name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {u.display_name}
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">@{u.handle}</div>
                      </div>
                    </div>

                    {followModalType === 'following' && (
                      confirmUnfollowId === u.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await unfollowUser(u.id);
                              setConfirmUnfollowId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmUnfollowId(null)}
                            className="px-2 py-1 rounded-lg bg-white/10 text-zinc-300 text-[11px]"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmUnfollowId(u.id)}
                          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-rose-500/15 text-zinc-300 hover:text-rose-400 text-xs font-semibold flex items-center gap-1"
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
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              {copiedLink ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedLink ? 'Profile Link Copied!' : 'Copy Profile Link'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
