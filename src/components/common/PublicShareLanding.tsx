import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  ExternalLink,
  Film,
  Gift,
  Link2,
  Loader2,
  Lock,
  Megaphone,
  MessageCircle,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
} from 'lucide-react';
import { PublicGroupInvitePreview } from '../../lib/groupInvites';
import {
  getAvatarFrameRingClass,
  REFERRAL_REWARD_SHIELDS,
  REFERRAL_REWARD_XP,
} from '../../lib/rewards';
import { lookupWatchPartyApi } from '../../lib/watchParty';
import { AvatarFrameId, WatchPartyLookupPreview } from '../../types';
import {
  buildPublicProfileUrl,
  buildReferralInviteUrl,
  PublicShareRoute,
  savePendingReferralRef,
  shareOrCopyLink,
} from '../../lib/publicLinks';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { VerificationBadge, VerificationTier } from './VerificationBadge';

export interface PublicProfileData {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string;
  bio: string;
  vibe: string;
  interests: string[];
  links: string[];
  badges: string[];
  is_verified: boolean;
  is_private: boolean;
  followersCount: number;
  sparksCount: number;
  equippedFrame?: AvatarFrameId | string;
}

interface PublicShareLandingProps {
  route: PublicShareRoute;
  primaryActionLabel?: string;
  onPrimaryAction: () => void;
  onSecondaryAction?: () => void;
  secondaryActionLabel?: string;
}

function resolveProfileTier(profile: PublicProfileData): VerificationTier {
  if (profile.badges.some((b) => b.toLowerCase().includes('official'))) return 'official';
  return profile.is_verified ? 'verified' : 'none';
}

export function PublicShareLanding({
  route,
  primaryActionLabel,
  onPrimaryAction,
  onSecondaryAction,
  secondaryActionLabel = 'Go to Tashaan Home',
}: PublicShareLandingProps) {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [invite, setInvite] = useState<PublicGroupInvitePreview | null>(null);
  const [watchPreview, setWatchPreview] = useState<WatchPartyLookupPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedState, setCopiedState] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setProfile(null);
    setInvite(null);
    setWatchPreview(null);

    if (route.kind === 'referral') {
      savePendingReferralRef(route.refCode);
      fetch(`/api/referrals?ref=${encodeURIComponent(route.refCode)}`)
        .then(async (res) => {
          const data = (await res.json().catch(() => ({}))) as {
            inviter?: PublicProfileData;
          };
          if (cancelled) return;
          if (res.ok && data.inviter) {
            setProfile(data.inviter);
            document.title = `${data.inviter.display_name} (@${data.inviter.handle}) invited you to Tashaan`;
          } else {
            // Graceful fallback (e.g., Preview Mode / offline) so referral attribution still works
            setProfile({
              id: `ref_${route.refCode}`,
              handle: route.refCode,
              display_name: `@${route.refCode}`,
              avatar_url: getUserAvatarFallback(route.refCode),
              bio: 'Invited you to join Tashaan — unlock the Starlight Invite Ring together.',
              vibe: '✨ Good Vibes',
              interests: [],
              links: [],
              badges: [],
              is_verified: false,
              is_private: false,
              followersCount: 0,
              sparksCount: 0,
              equippedFrame: 'frame-starlight-invite',
            });
            document.title = `@${route.refCode} invited you to Tashaan`;
          }
          setLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          setProfile({
            id: `ref_${route.refCode}`,
            handle: route.refCode,
            display_name: `@${route.refCode}`,
            avatar_url: getUserAvatarFallback(route.refCode),
            bio: 'Invited you to join Tashaan — unlock the Starlight Invite Ring together.',
            vibe: '✨ Good Vibes',
            interests: [],
            links: [],
            badges: [],
            is_verified: false,
            is_private: false,
            followersCount: 0,
            sparksCount: 0,
            equippedFrame: 'frame-starlight-invite',
          });
          setLoading(false);
        });
    } else if (route.kind === 'profile') {
      fetch(`/api/public/profile/${encodeURIComponent(route.handle)}`)
        .then(async (res) => {
          const data = (await res.json()) as { profile?: PublicProfileData; error?: string };
          if (cancelled) return;
          if (!res.ok || !data.profile) {
            setError(data.error || `We couldn't find @${route.handle} on Tashaan.`);
          } else {
            setProfile(data.profile);
            document.title = `${data.profile.display_name} (@${data.profile.handle}) — Tashaan`;
          }
          setLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          setError('Unable to load profile details right now.');
          setLoading(false);
        });
    } else if (route.kind === 'watch') {
      lookupWatchPartyApi({ code: route.code })
        .then((data) => {
          if (cancelled) return;
          if (!data.preview) {
            setError(data.error || 'This Watch Party room is unavailable or has ended.');
          } else {
            setWatchPreview(data.preview);
            document.title = `Join "${data.preview.name}" Watch Party — Tashaan`;
          }
          setLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          setError('Unable to load Watch Party details right now.');
          setLoading(false);
        });
    } else {
      fetch(`/api/invites/${encodeURIComponent(route.code)}`)
        .then(async (res) => {
          const data = (await res.json()) as {
            invite?: PublicGroupInvitePreview;
            error?: string;
          };
          if (cancelled) return;
          if (!res.ok || !data.invite) {
            setError(data.error || 'This group invite link is expired or unavailable.');
          } else {
            setInvite(data.invite);
            document.title = `Join ${data.invite.groupName} — Tashaan`;
          }
          setLoading(false);
        })
        .catch(() => {
          if (cancelled) return;
          setError('Unable to load group invite details right now.');
          setLoading(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [route]);

  const handleShare = async () => {
    const shareUrl =
      route.kind === 'referral'
        ? buildReferralInviteUrl(profile?.handle || route.refCode)
        : route.kind === 'profile'
        ? buildPublicProfileUrl(profile?.handle || route.handle)
        : route.kind === 'watch'
        ? `${window.location.origin}/watch/${encodeURIComponent(route.code)}`
        : `${window.location.origin}/join/${encodeURIComponent(route.code)}`;
    const title =
      route.kind === 'referral'
        ? `Join @${profile?.handle || route.refCode} on Tashaan & unlock the Starlight Ring`
        : route.kind === 'profile'
        ? `${profile?.display_name || `@${route.handle}`} on Tashaan`
        : route.kind === 'watch'
        ? `Join ${watchPreview?.name || 'Watch Party'} on Tashaan`
        : `Join ${invite?.groupName || 'Group Chat'} on Tashaan`;
    const text =
      route.kind === 'referral'
        ? `Join Tashaan with @${profile?.handle || route.refCode}'s invite link and both of us unlock the Starlight Invite Ring & +${REFERRAL_REWARD_XP} XP!`
        : route.kind === 'profile'
        ? `Connect with @${profile?.handle || route.handle} on Tashaan`
        : route.kind === 'watch'
        ? `Watch together in "${watchPreview?.name || 'Watch Party'}" on Tashaan`
        : `You're invited to join ${invite?.groupName || 'this group'} on Tashaan`;

    const result = await shareOrCopyLink({ url: shareUrl, title, text });
    if (result === 'copied' || result === 'shared') {
      setCopiedState(true);
      window.setTimeout(() => setCopiedState(false), 1800);
    }
  };

  const groupInitials = (invite?.groupName || 'T')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#05030A] text-zinc-100 flex items-center justify-center px-3 sm:px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] overflow-y-auto">
      {/* Ambient Brand Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-violet-600/25 blur-[130px]" />
        <div className="absolute top-1/3 -right-24 w-[380px] h-[380px] rounded-full bg-fuchsia-600/20 blur-[130px]" />
        <div className="absolute -bottom-32 left-1/3 w-[360px] h-[360px] rounded-full bg-pink-600/15 blur-[130px]" />
      </div>

      <div className="relative z-10 w-full max-w-[440px] space-y-4">
        {/* Top Brand Bar */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <img
              src="/assets/aistudio/tashan_icon_transparent_47183a69.png"
              alt="Tashaan"
              className="w-8 h-8 object-contain drop-shadow-[0_3px_10px_rgba(217,70,239,0.3)]"
            />
            <span className="text-lg font-extrabold tracking-tight text-white">
              Tashaan<span className="text-fuchsia-400">.</span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => void handleShare()}
            className="min-h-[36px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 active:scale-95 transition-all"
          >
            {copiedState ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Share2 className="w-3.5 h-3.5 text-fuchsia-300" />
            )}
            <span>{copiedState ? 'Copied!' : 'Share'}</span>
          </button>
        </div>

        {/* Main Public Preview Card */}
        <div className="bg-[#11121A]/92 backdrop-blur-2xl border border-white/10 rounded-3xl p-5 sm:p-7 shadow-2xl shadow-violet-950/35 space-y-5">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center gap-3 text-xs text-zinc-400">
              <Loader2 className="w-7 h-7 animate-spin text-fuchsia-400" />
              <span>
                {route.kind === 'referral'
                  ? `Loading @${route.refCode}'s invite rewards...`
                  : route.kind === 'profile'
                  ? `Loading @${route.handle}'s Tashaan profile...`
                  : route.kind === 'watch'
                  ? 'Loading Watch Party room...'
                  : 'Loading group invite preview...'}
              </span>
            </div>
          ) : error ? (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-300">
                <Link2 className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h1 className="text-lg font-extrabold text-white">
                  {route.kind === 'profile'
                    ? 'Profile Not Found'
                    : route.kind === 'watch'
                    ? 'Watch Party Unavailable'
                    : 'Invite Unavailable'}
                </h1>
                <p className="text-xs text-zinc-400 leading-relaxed max-w-xs mx-auto">{error}</p>
              </div>
              <button
                type="button"
                onClick={onSecondaryAction || onPrimaryAction}
                className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-sm font-bold flex items-center justify-center gap-2 hover:brightness-110 active:scale-[0.98] transition-all"
              >
                <span>Open Tashaan</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : route.kind === 'referral' && profile ? (
            <>
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-amber-300 inline-flex items-center gap-1.5">
                  <Gift className="w-3.5 h-3.5" />
                  <span>Friend Invite &amp; Dual Reward</span>
                </div>

                <div
                  className={`relative rounded-full ${
                    getAvatarFrameRingClass(profile.equippedFrame as AvatarFrameId) ||
                    getAvatarFrameRingClass('frame-starlight-invite')
                  }`}
                >
                  <img
                    src={optimizeCloudinaryUrl(
                      profile.avatar_url || getUserAvatarFallback(profile.handle),
                      { width: 220 }
                    )}
                    alt={profile.display_name}
                    referrerPolicy="no-referrer"
                    className="w-24 h-24 rounded-full object-cover border-4 border-[#11121A]"
                  />
                </div>

                <div className="space-y-1 min-w-0 w-full">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center justify-center gap-1.5">
                    <span className="truncate">{profile.display_name}</span>
                    <VerificationBadge tier={resolveProfileTier(profile)} size="md" />
                  </h1>
                  <p className="text-xs text-zinc-300">
                    <span className="font-semibold text-fuchsia-300">@{profile.handle}</span>{' '}
                    invited you to join Tashaan
                  </p>
                </div>
              </div>

              {/* Mutual Reward Showcase */}
              <div className="rounded-2xl bg-[#0c0e14] border border-amber-400/25 p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-12 h-12 rounded-full shrink-0 ${getAvatarFrameRingClass(
                      'frame-starlight-invite'
                    )}`}
                  >
                    <div className="w-full h-full rounded-full bg-[#11121A] border-2 border-[#0c0e14] flex items-center justify-center">
                      <Sparkles className="w-5 h-5 text-amber-300" />
                    </div>
                  </div>
                  <div className="min-w-0 text-left">
                    <div className="text-sm font-extrabold text-white">
                      Starlight Invite Profile Ring
                    </div>
                    <p className="text-xs text-zinc-400 leading-snug">
                      Sign in with this link and both you and @{profile.handle} unlock this exclusive ring.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 pt-3 text-center">
                  <div>
                    <div className="text-sm font-extrabold text-amber-300 font-mono-num">
                      +{REFERRAL_REWARD_XP} XP
                    </div>
                    <div className="text-[10px] text-zinc-400">Starter Boost</div>
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-sky-300 font-mono-num inline-flex items-center justify-center gap-1">
                      <Shield className="w-3.5 h-3.5" />+{REFERRAL_REWARD_SHIELDS}
                    </div>
                    <div className="text-[10px] text-zinc-400">Streak Shield</div>
                  </div>
                  <div>
                    <div className="text-sm font-extrabold text-fuchsia-300">🤝 Badge</div>
                    <div className="text-[10px] text-zinc-400">Friend Magnet</div>
                  </div>
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    savePendingReferralRef(route.refCode);
                    onPrimaryAction();
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-amber-500 via-fuchsia-600 to-violet-600 hover:brightness-110 text-white text-sm font-extrabold flex items-center justify-center gap-2 shadow-lg shadow-fuchsia-900/35 active:scale-[0.98] transition-all"
                >
                  <span>{primaryActionLabel || 'Join Tashaan & Unlock Ring'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {onSecondaryAction && (
                  <button
                    type="button"
                    onClick={() => {
                      savePendingReferralRef(route.refCode);
                      onSecondaryAction();
                    }}
                    className="w-full min-h-[42px] px-4 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-zinc-300 transition-colors"
                  >
                    {secondaryActionLabel}
                  </button>
                )}
              </div>
            </>
          ) : route.kind === 'profile' && profile ? (
            <>
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="relative">
                  <img
                    src={optimizeCloudinaryUrl(
                      profile.avatar_url || getUserAvatarFallback(profile.handle),
                      { width: 220 }
                    )}
                    alt={profile.display_name}
                    referrerPolicy="no-referrer"
                    className={`w-24 h-24 rounded-full object-cover shadow-xl shadow-fuchsia-950/40 ${
                      getAvatarFrameRingClass(profile.equippedFrame as AvatarFrameId) ||
                      'ring-2 ring-fuchsia-500/50'
                    }`}
                  />
                  {profile.is_private && (
                    <span
                      title="Private profile"
                      className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#151721] border border-white/15 flex items-center justify-center text-amber-300"
                    >
                      <Lock className="w-3.5 h-3.5" />
                    </span>
                  )}
                </div>

                <div className="space-y-1 min-w-0 w-full">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center justify-center gap-1.5">
                    <span className="truncate">{profile.display_name}</span>
                    <VerificationBadge tier={resolveProfileTier(profile)} size="md" />
                  </h1>
                  <div className="text-xs font-semibold text-fuchsia-300">@{profile.handle}</div>
                </div>

                {profile.vibe && (
                  <span className="px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-xs font-medium text-zinc-200">
                    {profile.vibe}
                  </span>
                )}

                {profile.bio && (
                  <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed max-w-sm">
                    {profile.bio}
                  </p>
                )}
              </div>

              {/* Public Stats */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[#0c0e14] border border-white/[0.08] p-3 text-center">
                  <div className="text-lg font-extrabold text-white font-mono-num">
                    {profile.followersCount}
                  </div>
                  <div className="text-[11px] text-zinc-400">Followers</div>
                </div>
                <div className="rounded-2xl bg-[#0c0e14] border border-white/[0.08] p-3 text-center">
                  <div className="text-lg font-extrabold text-white font-mono-num">
                    {profile.sparksCount}
                  </div>
                  <div className="text-[11px] text-zinc-400">Sparks</div>
                </div>
              </div>

              {profile.interests.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {profile.interests.slice(0, 5).map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-1 rounded-xl bg-white/[0.05] border border-white/10 text-[11px] text-zinc-300"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {profile.links.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {profile.links.slice(0, 2).map((link) => {
                    const href = link.startsWith('http') ? link : `https://${link}`;
                    return (
                      <a
                        key={link}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-fuchsia-300 hover:text-fuchsia-200 underline-offset-4 hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{link.replace(/^https?:\/\//i, '')}</span>
                      </a>
                    );
                  })}
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-fuchsia-900/35 active:scale-[0.98] transition-all"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>
                    {primaryActionLabel || `Message @${profile.handle} on Tashaan`}
                  </span>
                </button>
                {onSecondaryAction && (
                  <button
                    type="button"
                    onClick={onSecondaryAction}
                    className="w-full min-h-[42px] px-4 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-zinc-300 transition-colors"
                  >
                    {secondaryActionLabel}
                  </button>
                )}
              </div>
            </>
          ) : invite ? (
            <>
              <div className="flex flex-col items-center text-center space-y-3">
                {invite.groupAvatar ? (
                  <img
                    src={optimizeCloudinaryUrl(invite.groupAvatar, { width: 220 })}
                    alt={invite.groupName}
                    referrerPolicy="no-referrer"
                    className="w-20 h-20 rounded-3xl object-cover border border-white/15 shadow-xl shadow-fuchsia-950/35"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center text-2xl font-extrabold text-white shadow-xl shadow-fuchsia-950/35">
                    {groupInitials || 'T'}
                  </div>
                )}

                <div className="space-y-1.5 w-full min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-fuchsia-500/15 border border-fuchsia-400/30 text-[11px] font-bold text-fuchsia-200">
                    {invite.isBroadcast ? (
                      <>
                        <Megaphone className="w-3 h-3" />
                        <span>Broadcast Channel Invite</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3" />
                        <span>Group Chat Invite</span>
                      </>
                    )}
                  </div>

                  <h1 className="text-xl sm:text-2xl font-extrabold text-white flex items-center justify-center gap-1.5">
                    <span className="truncate">{invite.groupName}</span>
                    <VerificationBadge tier={invite.verifiedTier} size="md" />
                  </h1>

                  <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-zinc-400 font-mono-num">
                    <span className="inline-flex items-center gap-1 font-sans">
                      <Users className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{invite.memberCount} members</span>
                    </span>
                    <span className="inline-flex items-center gap-1 font-sans text-sky-300">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{invite.requireApproval ? 'Admin approval' : 'Instant join'}</span>
                    </span>
                  </div>
                </div>

                {invite.groupDescription && (
                  <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed max-w-sm">
                    {invite.groupDescription}
                  </p>
                )}
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-fuchsia-900/35 active:scale-[0.98] transition-all"
                >
                  <span>{primaryActionLabel || `Join ${invite.groupName}`}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {onSecondaryAction && (
                  <button
                    type="button"
                    onClick={onSecondaryAction}
                    className="w-full min-h-[42px] px-4 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-zinc-300 transition-colors"
                  >
                    {secondaryActionLabel}
                  </button>
                )}
              </div>
            </>
          ) : route.kind === 'watch' && watchPreview ? (
            <>
              <div className="flex flex-col items-center text-center space-y-3">
                <div className="w-16 h-16 rounded-2xl bg-[#1a130b] border border-[#D4AF37]/35 flex items-center justify-center text-[#F5D061] shadow-xl shadow-black/50">
                  <Film className="w-7 h-7" />
                </div>

                <div className="space-y-1.5 w-full min-w-0">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D4AF37] inline-flex items-center gap-1.5">
                    {watchPreview.visibility === 'private' ? (
                      <>
                        <Lock className="w-3 h-3 text-[#BE123C]" />
                        <span>Private Screening Suite</span>
                      </>
                    ) : (
                      <>
                        <Ticket className="w-3 h-3" />
                        <span>Tashaan Cinema Screening</span>
                      </>
                    )}
                  </div>

                  <h1 className="font-editorial text-2xl font-bold text-[#F7F3EA] truncate">
                    {watchPreview.name}
                  </h1>

                  <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-[#A89F94] font-mono-num">
                    <span className="font-sans">
                      {watchPreview.participantCount}/{watchPreview.maxParticipants} seated
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-sans text-[#D6CFC4]">
                      Hosted by <b className="text-[#F7F3EA]">{watchPreview.host.display_name}</b>
                    </span>
                    {watchPreview.hasPassword && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-sans text-[#F5D061]">Passcode required</span>
                      </>
                    )}
                  </div>
                </div>

                {watchPreview.currentVideo && (
                  <div className="w-full rounded-2xl bg-[#0e0b10] border border-[#D4AF37]/20 p-2.5 flex items-center gap-3 text-left">
                    <img
                      src={watchPreview.currentVideo.thumbnail}
                      alt={watchPreview.currentVideo.title}
                      className="w-20 h-12 rounded-xl object-cover shrink-0 border border-[#D4AF37]/20"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D4AF37]">
                        Now Showing
                      </div>
                      <div className="text-xs font-semibold text-[#F7F3EA] truncate">
                        {watchPreview.currentVideo.title}
                      </div>
                      <div className="text-[11px] text-[#A89F94] truncate">
                        {watchPreview.currentVideo.channel}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  onClick={onPrimaryAction}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-[#D4AF37] hover:bg-[#E5C158] text-[#140E05] text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/15 active:scale-[0.98] transition-all"
                >
                  <span>{primaryActionLabel || `Take a Seat in "${watchPreview.name}"`}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {onSecondaryAction && (
                  <button
                    type="button"
                    onClick={onSecondaryAction}
                    className="w-full min-h-[42px] px-4 rounded-2xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-semibold text-[#D6CFC4] transition-colors"
                  >
                    {secondaryActionLabel}
                  </button>
                )}
              </div>
            </>
          ) : null}
        </div>

        <p className="text-center text-[11px] text-zinc-500">
          Tashaan · Real-time chat, disappearing messages, 24h Blinks &amp; Music Jams
        </p>
      </div>
    </div>
  );
}
