import React, { useEffect, useState } from 'react';
import {
  Award,
  Check,
  Flame,
  Lock,
  Palette,
  Shield,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { CHAT_THEMES } from '../../lib/constants';
import {
  AVATAR_FRAMES,
  getLevelProgress,
  REWARD_BADGES,
  REWARD_THEME_IDS,
  REWARD_THEME_REQUIREMENTS,
} from '../../lib/rewards';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';

interface RewardsHubModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function RewardsHubModal({ isOpen, onClose }: RewardsHubModalProps) {
  const { currentUser, userRewards, equipAvatarFrame, equipRewardBadge } = useApp();
  const [tab, setTab] = useState<'frames' | 'badges' | 'themes'>('frames');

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

  const levelInfo = getLevelProgress(userRewards.xp);
  const avatarSrc = optimizeCloudinaryUrl(
    currentUser.avatar_url || getUserAvatarFallback(currentUser.handle),
    { width: 200 }
  );
  const rewardThemes = CHAT_THEMES.filter((t) =>
    (REWARD_THEME_IDS as readonly string[]).includes(t.id)
  );

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 space-y-4 shadow-2xl max-h-[90dvh] flex flex-col"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto shrink-0" />

        <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" />
            <div>
              <h3 className="text-sm font-extrabold text-white">
                Streak &amp; Game Lounge Rewards
              </h3>
              <p className="text-[11px] text-zinc-400">
                Earn XP from chat streaks and mini-games to unlock cosmetics &amp; shields
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rewards hub"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Hero Rank & Progress Card */}
        <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-4 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600/30 to-fuchsia-600/30 border border-fuchsia-400/35 flex items-center justify-center shrink-0">
                <span className="text-base font-extrabold text-white font-mono-num">
                  L{levelInfo.level}
                </span>
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white truncate">
                  {levelInfo.title}
                </div>
                <div className="text-[11px] text-zinc-400 font-mono-num">
                  {levelInfo.totalXp} XP total · {levelInfo.xpIntoLevel}/{levelInfo.xpNeededForLevel} XP to Lv.{levelInfo.level + 1}
                </div>
              </div>
            </div>

            <div className="text-right shrink-0">
              <div className="inline-flex items-center gap-1 text-xs font-extrabold text-sky-300 font-mono-num">
                <Shield className="w-3.5 h-3.5 text-sky-400" />
                <span>{userRewards.streakShields}</span>
              </div>
              <div className="text-[10px] text-zinc-400">Streak Shields</div>
            </div>
          </div>

          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400 transition-all duration-500"
              style={{ width: `${Math.max(4, levelInfo.progressPct)}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] text-zinc-400 pt-0.5 font-mono-num">
            <span>
              Wins {userRewards.wins} · Played {userRewards.gamesPlayed}
            </span>
            <span>
              Win Streak {userRewards.currentWinStreak} (Best {userRewards.bestWinStreak})
            </span>
            <span className="inline-flex items-center gap-1 text-orange-300">
              <Flame className="w-3 h-3" />
              Best {userRewards.bestChatStreak}d
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0a0c12] border border-white/10 shrink-0">
          {(
            [
              {
                id: 'frames',
                label: `Frames (${userRewards.unlockedFrames.length}/${AVATAR_FRAMES.length})`,
                icon: Sparkles,
              },
              {
                id: 'badges',
                label: `Badges (${userRewards.unlockedBadges.length}/${REWARD_BADGES.length})`,
                icon: Award,
              },
              {
                id: 'themes',
                label: `Themes (${userRewards.unlockedThemes.length}/${rewardThemes.length})`,
                icon: Palette,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[38px] px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
          {tab === 'frames' &&
            AVATAR_FRAMES.map((frame) => {
              const unlocked =
                frame.id === 'none' || userRewards.unlockedFrames.includes(frame.id);
              const equipped = userRewards.equippedFrame === frame.id;
              return (
                <div
                  key={frame.id}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-3 transition-all ${
                    equipped
                      ? 'bg-fuchsia-500/10 border-fuchsia-400/45'
                      : unlocked
                      ? 'bg-[#0c0e14] border-white/10'
                      : 'bg-[#090b10] border-white/5 opacity-80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={avatarSrc}
                      alt={frame.name}
                      referrerPolicy="no-referrer"
                      className={`w-11 h-11 rounded-full object-cover shrink-0 ${frame.ringClass}`}
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span className="truncate">{frame.name}</span>
                        {!unlocked && <Lock className="w-3 h-3 text-zinc-400 shrink-0" />}
                      </div>
                      <div className="text-[11px] text-zinc-400 leading-snug">
                        {unlocked ? frame.description : `Unlock: ${frame.unlockLabel}`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked || equipped}
                    onClick={() => void equipAvatarFrame(frame.id)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
                      equipped
                        ? 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-400/35'
                        : unlocked
                        ? 'bg-white/10 hover:bg-white/20 text-white'
                        : 'bg-white/[0.04] text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      <span className="inline-flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        Equipped
                      </span>
                    ) : unlocked ? (
                      'Equip'
                    ) : (
                      'Locked'
                    )}
                  </button>
                </div>
              );
            })}

          {tab === 'badges' &&
            REWARD_BADGES.map((badge) => {
              const unlocked = userRewards.unlockedBadges.includes(badge.id);
              const equipped = userRewards.equippedBadge === badge.id;
              return (
                <div
                  key={badge.id}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                    equipped
                      ? 'bg-amber-500/10 border-amber-400/45'
                      : unlocked
                      ? 'bg-[#0c0e14] border-white/10'
                      : 'bg-[#090b10] border-white/5 opacity-80'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl border flex items-center justify-center text-xl shrink-0 ${
                        unlocked
                          ? badge.accentClass
                          : 'bg-white/[0.04] border-white/10 grayscale opacity-60'
                      }`}
                    >
                      {badge.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span className="truncate">{badge.name}</span>
                        {!unlocked && <Lock className="w-3 h-3 text-zinc-400 shrink-0" />}
                      </div>
                      <div className="text-[11px] text-zinc-400 leading-snug">
                        {unlocked ? badge.description : `Unlock: ${badge.unlockLabel}`}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked}
                    onClick={() => void equipRewardBadge(equipped ? null : badge.id)}
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold shrink-0 transition-all ${
                      equipped
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40'
                        : unlocked
                        ? 'bg-white/10 hover:bg-white/20 text-white'
                        : 'bg-white/[0.04] text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? 'Shown' : unlocked ? 'Showcase' : 'Locked'}
                  </button>
                </div>
              );
            })}

          {tab === 'themes' && (
            <div className="space-y-2.5">
              {rewardThemes.map((theme) => {
                const unlocked = userRewards.unlockedThemes.includes(theme.id);
                const reqText =
                  REWARD_THEME_REQUIREMENTS[theme.id] || theme.unlockRequirementLabel || '';
                return (
                  <div
                    key={theme.id}
                    className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                      unlocked
                        ? 'bg-[#0c0e14] border-emerald-400/30'
                        : 'bg-[#090b10] border-white/5 opacity-85'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-14 h-11 rounded-xl border border-white/15 shrink-0"
                        style={{ background: theme.previewSwatch }}
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-1.5">
                          <span className="truncate">{theme.name}</span>
                          {!unlocked && <Lock className="w-3 h-3 text-zinc-400 shrink-0" />}
                        </div>
                        <div className="text-[11px] text-zinc-400">
                          {unlocked
                            ? `${theme.category === 'Live' ? 'Animated Live Wallpaper' : 'Classic Wallpaper'} · Available in Chat Settings`
                            : `Unlock: ${reqText}`}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-bold shrink-0 ${
                        unlocked ? 'text-emerald-400' : 'text-zinc-500'
                      }`}
                    >
                      {unlocked ? 'Unlocked' : 'Locked'}
                    </span>
                  </div>
                );
              })}
              <p className="text-[11px] text-zinc-500 text-center pt-1">
                Apply unlocked themes inside any conversation via Chat Settings → Wallpapers &amp; Themes.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
