import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  Gift,
  MessageCircle,
  QrCode,
  Share2,
  Shield,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { buildReferralInviteUrl, shareOrCopyLink } from '../../lib/publicLinks';
import {
  AMBASSADOR_REFERRAL_GOAL,
  AVATAR_FRAMES,
  getAvatarFrameRingClass,
  REFERRAL_REWARD_SHIELDS,
  REFERRAL_REWARD_XP,
} from '../../lib/rewards';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { VerificationBadge, getUserVerificationTier } from '../common/VerificationBadge';

interface InviteFriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
}

export function InviteFriendsModal({
  isOpen,
  onClose,
  onViewProfile,
}: InviteFriendsModalProps) {
  const { currentUser, usersById, userRewards, equipAvatarFrame, setActiveTab } = useApp();
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const inviteUrl = useMemo(
    () => (currentUser ? buildReferralInviteUrl(currentUser.handle) : ''),
    [currentUser]
  );

  useEffect(() => {
    if (!isOpen || !showQr || !inviteUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(inviteUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#09090b', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [inviteUrl, isOpen, showQr]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !currentUser) return null;

  const referralIds = userRewards.rewardedReferralUserIds || [];
  const referralCount = Math.max(userRewards.referralCount || 0, referralIds.length);
  const ambassadorProgressPct = Math.min(
    100,
    Math.round((referralCount / AMBASSADOR_REFERRAL_GOAL) * 100)
  );
  const starlightUnlocked = userRewards.unlockedFrames.includes('frame-starlight-invite');
  const ambassadorUnlocked = userRewards.unlockedFrames.includes('frame-ambassador-halo');
  const starlightFrame = AVATAR_FRAMES.find((f) => f.id === 'frame-starlight-invite');
  const ambassadorFrame = AVATAR_FRAMES.find((f) => f.id === 'frame-ambassador-halo');

  const avatarSrc = optimizeCloudinaryUrl(
    currentUser.avatar_url || getUserAvatarFallback(currentUser.handle),
    { width: 200 }
  );

  const shareText = `Join me on Tashaan using my invite link and both of us unlock the Starlight Invite Profile Ring, +${REFERRAL_REWARD_XP} XP & 1 Streak Shield! ${inviteUrl}`;
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(inviteUrl).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleNativeShare = async () => {
    const res = await shareOrCopyLink({
      url: inviteUrl,
      title: `Join @${currentUser.handle} on Tashaan`,
      text: `Sign in via my Tashaan invite link so we both unlock the Starlight Invite Ring & +${REFERRAL_REWARD_XP} XP!`,
    });
    if (res === 'copied' || res === 'shared') {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `tashaan-invite-${currentUser.handle}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 space-y-4 shadow-2xl max-h-[90dvh] flex flex-col"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-500/20 to-fuchsia-600/25 border border-amber-400/35 flex items-center justify-center shrink-0">
              <Gift className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-white truncate">
                Invite Friends &amp; Earn Rings
              </h3>
              <p className="text-[11px] text-zinc-400 truncate">
                Share your link — both of you unlock rewards on sign-in
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite friends modal"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 pr-0.5">
          {/* Dual Ring Hero + Unboxed Referral Metrics */}
          <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-4 space-y-3.5">
            <div className="flex items-center justify-center gap-5">
              <div className="flex flex-col items-center gap-1.5">
                <div className={`rounded-full ${getAvatarFrameRingClass('frame-starlight-invite')}`}>
                  <img
                    src={avatarSrc}
                    alt={currentUser.display_name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-full object-cover border-[3px] border-[#0c0e14]"
                  />
                </div>
                <span className="text-[11px] font-bold text-amber-300">
                  {starlightFrame?.name || 'Starlight Invite'}
                </span>
              </div>

              <div className="text-xs font-extrabold text-zinc-500">→</div>

              <div className="flex flex-col items-center gap-1.5">
                <div
                  className={`rounded-full ${getAvatarFrameRingClass('frame-ambassador-halo')} ${
                    ambassadorUnlocked ? '' : 'opacity-85'
                  }`}
                >
                  <div className="w-16 h-16 rounded-full bg-[#151722] border-[3px] border-[#0c0e14] flex items-center justify-center">
                    <Sparkles className="w-6 h-6 text-rose-300" />
                  </div>
                </div>
                <span className="text-[11px] font-bold text-rose-300">
                  {ambassadorFrame?.name || 'Ambassador Halo'}
                </span>
              </div>
            </div>

            {/* Unboxed Hairline Metrics */}
            <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 pt-3 text-center">
              <div>
                <div className="text-lg font-extrabold text-white font-mono-num">
                  {referralCount}
                </div>
                <div className="text-[11px] text-zinc-400">Friends Joined</div>
              </div>
              <div>
                <div className="text-lg font-extrabold text-amber-300 font-mono-num">
                  +{referralCount * REFERRAL_REWARD_XP}
                </div>
                <div className="text-[11px] text-zinc-400">XP Earned</div>
              </div>
              <div>
                <div className="text-lg font-extrabold text-sky-300 font-mono-num inline-flex items-center justify-center gap-1">
                  <Shield className="w-4 h-4" />
                  <span>{referralCount * REFERRAL_REWARD_SHIELDS}</span>
                </div>
                <div className="text-[11px] text-zinc-400">Shields Earned</div>
              </div>
            </div>

            {/* Progress bar to 3-friend Ambassador Halo Ring */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-zinc-300">
                  {ambassadorUnlocked
                    ? 'Tashaan Ambassador Ring unlocked!'
                    : `Invite ${Math.max(0, AMBASSADOR_REFERRAL_GOAL - referralCount)} more ${
                        AMBASSADOR_REFERRAL_GOAL - referralCount === 1 ? 'friend' : 'friends'
                      } for Ambassador Halo`}
                </span>
                <span className="font-mono-num font-bold text-fuchsia-300">
                  {Math.min(referralCount, AMBASSADOR_REFERRAL_GOAL)}/{AMBASSADOR_REFERRAL_GOAL}
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-fuchsia-500 to-rose-400 transition-all duration-500"
                  style={{ width: `${Math.max(4, ambassadorProgressPct)}%` }}
                />
              </div>
            </div>
          </div>

          {/* Share Link & Actions */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10">
              <span className="text-xs font-mono text-fuchsia-200 truncate flex-1">
                {inviteUrl.replace(/^https?:\/\//i, '')}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy invite link"
                className="min-h-[34px] px-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1 shrink-0 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="col-span-2 min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-amber-500 hover:brightness-110 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-lg shadow-fuchsia-950/35 active:scale-[0.98] transition-all"
              >
                <Share2 className="w-4 h-4 shrink-0" />
                <span>Share Invite Link</span>
              </button>

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp</span>
              </a>
            </div>

            <button
              type="button"
              onClick={() => setShowQr((v) => !v)}
              className="w-full min-h-[40px] px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1.5 transition-colors"
            >
              <QrCode className="w-3.5 h-3.5 text-fuchsia-300" />
              <span>{showQr ? 'Hide Invite QR Code' : 'Show Scannable Invite QR Code'}</span>
            </button>

            {showQr && (
              <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-4 flex flex-col items-center gap-3">
                <div className="w-44 h-44 rounded-2xl bg-white p-2.5 flex items-center justify-center">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`Invite QR code for @${currentUser.handle}`}
                      className="w-full h-full object-contain rounded-lg"
                    />
                  ) : (
                    <span className="text-xs text-zinc-500">Generating QR...</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  disabled={!qrDataUrl}
                  className="min-h-[38px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold text-white inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Save QR Card</span>
                </button>
              </div>
            )}
          </div>

          {/* Reward Milestones & Quick Equip */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-zinc-300">Unlockable Profile Rings</div>
            {[
              {
                id: 'frame-starlight-invite' as const,
                title: starlightFrame?.name || 'Starlight Invite',
                desc: `1st friend signs in · Both get this ring, +${REFERRAL_REWARD_XP} XP, 🤝 Badge & +1 Shield`,
                unlocked: starlightUnlocked,
              },
              {
                id: 'frame-ambassador-halo' as const,
                title: ambassadorFrame?.name || 'Tashaan Ambassador',
                desc: '3 friends sign in · Radiant rose-violet halo ring & +100 bonus XP',
                unlocked: ambassadorUnlocked,
              },
            ].map((item) => {
              const isEquipped = userRewards.equippedFrame === item.id;
              return (
                <div
                  key={item.id}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                    isEquipped
                      ? 'bg-fuchsia-500/10 border-fuchsia-400/45'
                      : 'bg-[#0c0e14] border-white/10'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`rounded-full shrink-0 ${getAvatarFrameRingClass(item.id)}`}>
                      <img
                        src={avatarSrc}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border-2 border-[#0c0e14]"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{item.title}</div>
                      <div className="text-[11px] text-zinc-400 leading-snug">{item.desc}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!item.unlocked || isEquipped}
                    onClick={() => void equipAvatarFrame(item.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold shrink-0 transition-colors ${
                      isEquipped
                        ? 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/35'
                        : item.unlocked
                        ? 'bg-white/10 hover:bg-white/20 text-white'
                        : 'bg-white/[0.04] text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {isEquipped ? 'Equipped' : item.unlocked ? 'Equip' : 'Locked'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Friends Who Joined */}
          {(referralIds.length > 0 || userRewards.referredByHandle) && (
            <div className="space-y-2 pt-1">
              {userRewards.referredByHandle && (
                <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/25 text-[11px] text-amber-200 flex items-center gap-2">
                  <UserPlus className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    You joined via <b className="font-semibold">@{userRewards.referredByHandle}</b>&apos;s invite link
                  </span>
                </div>
              )}

              {referralIds.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-zinc-300">
                    Friends Who Joined ({referralIds.length})
                  </div>
                  <div className="space-y-1.5">
                    {referralIds.map((uid) => {
                      const friend = usersById[uid];
                      if (!friend) {
                        return (
                          <div
                            key={uid}
                            className="p-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-xs text-zinc-300"
                          >
                            Friend joined via your link
                          </div>
                        );
                      }
                      const ring = getAvatarFrameRingClass(
                        friend.vault_settings?.rewards?.equippedFrame
                      );
                      return (
                        <button
                          key={uid}
                          type="button"
                          onClick={() => {
                            if (onViewProfile) {
                              onClose();
                              onViewProfile(friend.id);
                            } else {
                              setActiveTab('chats');
                              onClose();
                            }
                          }}
                          className="w-full p-2.5 rounded-xl bg-[#0c0e14] hover:bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2.5 text-left transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={optimizeCloudinaryUrl(
                                friend.avatar_url || getUserAvatarFallback(friend.handle),
                                { width: 96 }
                              )}
                              alt={friend.display_name}
                              referrerPolicy="no-referrer"
                              className={`w-9 h-9 rounded-full object-cover shrink-0 ${ring}`}
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                                <span className="truncate">{friend.display_name}</span>
                                <VerificationBadge tier={getUserVerificationTier(friend)} size="xs" />
                              </div>
                              <div className="text-[11px] text-zinc-400 truncate">
                                @{friend.handle}
                              </div>
                            </div>
                          </div>
                          <span className="text-[11px] font-bold text-amber-300 shrink-0">
                            +150 XP
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
