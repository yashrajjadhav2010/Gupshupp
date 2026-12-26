import {
  AvatarFrameId,
  GameType,
  ProfileAuraId,
  ProfileTitleId,
  RewardBadgeId,
  UserProfile,
  UserRewardsData,
} from '../types';

export interface LevelProgressInfo {
  level: number;
  title: string;
  totalXp: number;
  currentLevelFloorXp: number;
  nextLevelXp: number;
  xpIntoLevel: number;
  xpNeededForLevel: number;
  progressPct: number;
}

export interface AvatarFrameDef {
  id: AvatarFrameId;
  name: string;
  description: string;
  unlockLabel: string;
  ringClass: string;
  previewSwatch: string;
}

export interface RewardBadgeDef {
  id: RewardBadgeId;
  name: string;
  emoji: string;
  description: string;
  unlockLabel: string;
  accentClass: string;
}

export interface ProfileTitleDef {
  id: ProfileTitleId;
  name: string;
  tagline: string;
  unlockLabel: string;
  accentClass: string;
}

export interface ProfileAuraDef {
  id: ProfileAuraId;
  name: string;
  description: string;
  unlockLabel: string;
  bannerClass: string;
  glowTopClass: string;
  glowBottomClass: string;
  previewSwatch: string;
}

export interface RewardActivityStats {
  sparksCount?: number;
  friendsCount?: number;
}

export interface RewardGrantSummary {
  matchKey?: string;
  grantedXp: number;
  shieldsEarned: number;
  leveledUpTo: number | null;
  newlyUnlockedBadges: RewardBadgeId[];
  newlyUnlockedFrames: AvatarFrameId[];
  newlyUnlockedThemes: string[];
  newlyUnlockedTitles?: ProfileTitleId[];
  newlyUnlockedAuras?: ProfileAuraId[];
}

export const REWARD_THEME_IDS = [
  'reward-arcade-neon',
  'reward-solar-gold',
  'reward-celestial-prism',
  'reward-emerald-zen',
  'reward-crimson-eclipse',
  'reward-midnight-velvet',
] as const;

export const REWARD_THEME_REQUIREMENTS: Record<string, string> = {
  'reward-arcade-neon': 'Reach Level 3 or win 5 Lounge games',
  'reward-solar-gold': 'Reach a 7-day Chat Streak or Level 4',
  'reward-celestial-prism': 'Reach Level 5 or win 15 Lounge games',
  'reward-emerald-zen': '3-Day Check-In Streak or publish 3 Sparks',
  'reward-crimson-eclipse': '7-Day Check-In Streak or win 10 Lounge games',
  'reward-midnight-velvet': 'Invite 3 friends or reach Level 7',
};

const LEVEL_THRESHOLDS = [0, 100, 250, 450, 700, 1000, 1400, 1900, 2500, 3200];

const LEVEL_TITLES = [
  'Rookie Spark',
  'Lounge Challenger',
  'Vibe Contender',
  'Arcade Tactician',
  'Streak Guardian',
  'Prism Champion',
  'Mythic Duelist',
  'Grandmaster',
];

export const DAILY_CHECKIN_REWARD_SCHEDULE = [
  { day: 1, xp: 35, shields: 0, label: 'Day 1 Spark' },
  { day: 2, xp: 45, shields: 0, label: 'Day 2 Boost' },
  { day: 3, xp: 60, shields: 1, label: 'Day 3 Shield Crate' },
  { day: 4, xp: 75, shields: 0, label: 'Day 4 Momentum' },
  { day: 5, xp: 90, shields: 0, label: 'Day 5 Surge' },
  { day: 6, xp: 110, shields: 0, label: 'Day 6 Surge+' },
  { day: 7, xp: 150, shields: 1, label: 'Day 7 Jackpot Crate' },
] as const;

export const AVATAR_FRAMES: AvatarFrameDef[] = [
  {
    id: 'none',
    name: 'Classic Ring',
    description: 'Clean signature Tashaan avatar border.',
    unlockLabel: 'Unlocked by default',
    ringClass: 'ring-2 ring-white/15',
    previewSwatch: 'linear-gradient(135deg, #27272a, #52525b)',
  },
  {
    id: 'frame-emerald-spark',
    name: 'Emerald Spark',
    description: 'Crisp mint-to-cyan halo for early Lounge winners.',
    unlockLabel: '1 Lounge Win or Level 2',
    ringClass:
      'ring-[3px] ring-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.45)]',
    previewSwatch: 'linear-gradient(135deg, #10b981, #06b6d4)',
  },
  {
    id: 'frame-aurora-wave',
    name: 'Aurora Wave',
    description: 'Dreamy teal-indigo northern lights aura from daily check-ins.',
    unlockLabel: '3-Day Check-In Streak',
    ringClass:
      'p-[2.5px] bg-gradient-to-tr from-teal-300 via-sky-400 to-indigo-400 ring-2 ring-teal-300/70 shadow-[0_0_20px_rgba(45,212,191,0.5)]',
    previewSwatch: 'linear-gradient(135deg, #5eead4, #38bdf8, #818cf8)',
  },
  {
    id: 'frame-velvet-eclipse',
    name: 'Velvet Eclipse',
    description: 'Rich magenta-crimson halo for active creators and socialites.',
    unlockLabel: 'Publish 3 Sparks or follow 5 friends',
    ringClass:
      'p-[2.5px] bg-gradient-to-tr from-fuchsia-500 via-rose-500 to-amber-300 ring-2 ring-rose-400/70 shadow-[0_0_20px_rgba(244,63,94,0.5)]',
    previewSwatch: 'linear-gradient(135deg, #d946ef, #f43f5e, #fcd34d)',
  },
  {
    id: 'frame-arcade-prism',
    name: 'Arcade Prism',
    description: 'Vibrant violet-fuchsia ring earned in the Game Lounge.',
    unlockLabel: '3-Win Streak or 10 Games Played',
    ringClass:
      'ring-[3px] ring-fuchsia-400 shadow-[0_0_20px_rgba(232,121,249,0.5)]',
    previewSwatch: 'linear-gradient(135deg, #8b5cf6, #ec4899, #22d3ee)',
  },
  {
    id: 'frame-cyber-glitch',
    name: 'Cyber Mint',
    description: 'Electric lime-and-cyan frame for sharp Lounge strategists.',
    unlockLabel: 'Win 10 Lounge games or Level 4',
    ringClass:
      'p-[2.5px] bg-gradient-to-tr from-lime-300 via-emerald-400 to-cyan-400 ring-2 ring-lime-300/75 shadow-[0_0_22px_rgba(163,230,53,0.55)]',
    previewSwatch: 'linear-gradient(135deg, #bef264, #34d399, #22d3ee)',
  },
  {
    id: 'frame-inferno-flame',
    name: 'Inferno Flame',
    description: 'Blazing amber-orange border for dedicated streak keepers.',
    unlockLabel: '7-Day Chat Streak',
    ringClass:
      'ring-[3px] ring-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.55)]',
    previewSwatch: 'linear-gradient(135deg, #f97316, #f59e0b, #ef4444)',
  },
  {
    id: 'frame-starlight-invite',
    name: 'Starlight Invite',
    description: 'Luminous rose-gold halo gifted to both you and a friend on their first invite login.',
    unlockLabel: 'Join via a friend invite or invite 1 friend',
    ringClass:
      'p-[2.5px] bg-gradient-to-tr from-rose-400 via-amber-300 to-cyan-300 ring-2 ring-rose-300/70 shadow-[0_0_22px_rgba(251,113,133,0.55)]',
    previewSwatch: 'linear-gradient(135deg, #fb7185, #fcd34d, #67e8f9)',
  },
  {
    id: 'frame-obsidian-gold',
    name: 'Obsidian Gold',
    description: 'Forged molten-gold border reserved for Tashaan veterans.',
    unlockLabel: '7-Day Check-In Streak or Level 7',
    ringClass:
      'p-[3px] bg-gradient-to-tr from-amber-200 via-yellow-500 to-orange-500 ring-2 ring-amber-200/80 shadow-[0_0_24px_rgba(245,158,11,0.6)]',
    previewSwatch: 'linear-gradient(135deg, #fef08a, #eab308, #ea580c)',
  },
  {
    id: 'frame-diamond-crown',
    name: 'Diamond Crown',
    description: 'Iridescent prestige halo for Tashaan champions.',
    unlockLabel: 'Level 6 or 30-Day Chat Streak',
    ringClass:
      'ring-[3px] ring-cyan-300 shadow-[0_0_24px_rgba(103,232,249,0.6)]',
    previewSwatch: 'linear-gradient(135deg, #22d3ee, #818cf8, #f472b6)',
  },
  {
    id: 'frame-ambassador-halo',
    name: 'Tashaan Ambassador',
    description: 'Royal gold-and-violet aura unlocked by bringing 3 friends onto Tashaan.',
    unlockLabel: 'Invite 3 friends who sign in to Tashaan',
    ringClass:
      'p-[3px] bg-gradient-to-tr from-amber-300 via-fuchsia-400 to-violet-500 ring-2 ring-amber-300/80 shadow-[0_0_26px_rgba(251,191,36,0.6)]',
    previewSwatch: 'linear-gradient(135deg, #fbbf24, #e879f9, #7c3aed)',
  },
];

export const REWARD_BADGES: RewardBadgeDef[] = [
  {
    id: 'first_win',
    name: 'First Victory',
    emoji: '🏆',
    description: 'Won your first match in the Tashaan Game Lounge.',
    unlockLabel: 'Win 1 Lounge match',
    accentClass: 'text-amber-300 border-amber-400/35 bg-amber-500/15',
  },
  {
    id: 'daily_devotee',
    name: 'Daily Regular',
    emoji: '🎁',
    description: 'Opened daily reward crates for 3 consecutive days.',
    unlockLabel: '3-Day Check-In Streak',
    accentClass: 'text-teal-300 border-teal-400/35 bg-teal-500/15',
  },
  {
    id: 'spark_creator',
    name: 'Spark Creator',
    emoji: '✨',
    description: 'Shared 3 original Sparks with your circle on Tashaan.',
    unlockLabel: 'Publish 3 Sparks',
    accentClass: 'text-fuchsia-300 border-fuchsia-400/35 bg-fuchsia-500/15',
  },
  {
    id: 'social_butterfly',
    name: 'Circle Builder',
    emoji: '🦋',
    description: 'Connected and followed at least 5 people on Tashaan.',
    unlockLabel: 'Follow 5 friends',
    accentClass: 'text-pink-300 border-pink-400/35 bg-pink-500/15',
  },
  {
    id: 'hot_streak_3',
    name: 'Hot Streak ×3',
    emoji: '⚡',
    description: 'Won 3 Game Lounge matches in a row.',
    unlockLabel: '3 consecutive wins',
    accentClass: 'text-fuchsia-300 border-fuchsia-400/35 bg-fuchsia-500/15',
  },
  {
    id: 'arcade_regular',
    name: 'Arcade Regular',
    emoji: '🕹️',
    description: 'Completed 10 Game Lounge matches with friends or bots.',
    unlockLabel: 'Play 10 Lounge games',
    accentClass: 'text-violet-300 border-violet-400/35 bg-violet-500/15',
  },
  {
    id: 'all_rounder',
    name: 'All-Rounder',
    emoji: '🎯',
    description: 'Played at least 3 different games in the Lounge.',
    unlockLabel: 'Play 3 game types',
    accentClass: 'text-sky-300 border-sky-400/35 bg-sky-500/15',
  },
  {
    id: 'trivia_ace',
    name: 'Trivia Ace',
    emoji: '🧠',
    description: 'Outsmarted your opponent in Speed Trivia.',
    unlockLabel: 'Win a Speed Trivia duel',
    accentClass: 'text-cyan-300 border-cyan-400/35 bg-cyan-500/15',
  },
  {
    id: 'ludo_dasher',
    name: 'Ludo Dasher',
    emoji: '🎲',
    description: 'Crossed the finish line first in Ludo Boost Dash.',
    unlockLabel: 'Win a Ludo Dash match',
    accentClass: 'text-emerald-300 border-emerald-400/35 bg-emerald-500/15',
  },
  {
    id: 'shield_guardian',
    name: 'Shield Guardian',
    emoji: '🛡️',
    description: 'Stockpiled 3 Streak Shields or completed a full 7-day check-in week.',
    unlockLabel: 'Hold 3 Shields or 7-Day Check-In',
    accentClass: 'text-sky-200 border-sky-400/40 bg-sky-500/15',
  },
  {
    id: 'flame_keeper_7',
    name: 'Flame Keeper',
    emoji: '🔥',
    description: 'Kept a daily chat streak alive for 7 straight days.',
    unlockLabel: 'Reach 7-Day Chat Streak',
    accentClass: 'text-orange-300 border-orange-400/35 bg-orange-500/15',
  },
  {
    id: 'century_flame_30',
    name: 'Supernova Flame',
    emoji: '🌟',
    description: 'Sustained a 30-day chat streak milestone.',
    unlockLabel: 'Reach 30-Day Chat Streak',
    accentClass: 'text-rose-300 border-rose-400/35 bg-rose-500/15',
  },
  {
    id: 'invite_pioneer',
    name: 'Friend Magnet',
    emoji: '🤝',
    description: 'Connected friends onto Tashaan through your personal invite link.',
    unlockLabel: 'Invite a friend or join with a friend invite',
    accentClass: 'text-rose-200 border-amber-300/40 bg-gradient-to-r from-rose-500/20 to-amber-500/20',
  },
  {
    id: 'squad_captain',
    name: 'Squad Captain',
    emoji: '👑',
    description: 'Brought 3 friends onto Tashaan with your referral link.',
    unlockLabel: 'Invite 3 friends to Tashaan',
    accentClass: 'text-amber-200 border-amber-300/45 bg-gradient-to-r from-amber-500/20 to-violet-500/20',
  },
];

export const PROFILE_TITLES: ProfileTitleDef[] = [
  {
    id: 'none',
    name: 'No Title',
    tagline: 'Keep your profile tagline minimal.',
    unlockLabel: 'Default',
    accentClass: 'text-zinc-400',
  },
  {
    id: 'title-vibe-architect',
    name: '✦ Vibe Architect',
    tagline: 'Displayed beneath your profile name across Tashaan.',
    unlockLabel: 'Reach Level 2 or 2-Day Check-In',
    accentClass: 'text-fuchsia-300',
  },
  {
    id: 'title-midnight-poet',
    name: '◈ Spark Storyteller',
    tagline: 'For creators sharing moments that light up the feed.',
    unlockLabel: 'Publish 3 Sparks',
    accentClass: 'text-rose-300',
  },
  {
    id: 'title-arcade-ace',
    name: '⚡ Arcade Ace',
    tagline: 'Earned by dominating the Tashaan Game Lounge.',
    unlockLabel: 'Win 5 Lounge games or 3-win streak',
    accentClass: 'text-cyan-300',
  },
  {
    id: 'title-streak-guardian',
    name: '🔥 Flame Keeper',
    tagline: 'Symbol of unbreakable daily conversations.',
    unlockLabel: '7-Day Chat or Check-In Streak',
    accentClass: 'text-amber-300',
  },
  {
    id: 'title-cosmic-connector',
    name: '❖ Circle Connector',
    tagline: 'For builders bringing friends together.',
    unlockLabel: 'Follow 5 friends or invite 1 friend',
    accentClass: 'text-emerald-300',
  },
  {
    id: 'title-grandmaster',
    name: '♛ Tashaan Sovereign',
    tagline: 'Prestige title for top-tier Tashaan members.',
    unlockLabel: 'Level 6 or Invite 3 friends',
    accentClass: 'text-yellow-200',
  },
];

export const PROFILE_AURAS: ProfileAuraDef[] = [
  {
    id: 'none',
    name: 'Royal Violet (Default)',
    description: 'Classic Tashaan twilight header wash.',
    unlockLabel: 'Default',
    bannerClass: 'bg-gradient-to-r from-violet-900/55 via-fuchsia-800/40 to-indigo-900/55',
    glowTopClass: 'bg-violet-500/25',
    glowBottomClass: 'bg-fuchsia-500/20',
    previewSwatch: 'linear-gradient(135deg, #4c1d95, #86198f, #312e81)',
  },
  {
    id: 'aura-aurora-mist',
    name: 'Northern Aurora',
    description: 'Shifting emerald, cyan, and deep ocean teal backdrop.',
    unlockLabel: '3-Day Check-In or Level 3',
    bannerClass: 'bg-gradient-to-r from-emerald-900/65 via-teal-800/50 to-cyan-900/60',
    glowTopClass: 'bg-emerald-400/25',
    glowBottomClass: 'bg-cyan-400/25',
    previewSwatch: 'linear-gradient(135deg, #065f46, #0f766e, #155e75)',
  },
  {
    id: 'aura-solar-ember',
    name: 'Solar Ember',
    description: 'Warm amber, sunset crimson, and molten gold sheen.',
    unlockLabel: '7-Day Chat Streak or 5 Wins',
    bannerClass: 'bg-gradient-to-r from-amber-900/65 via-orange-800/55 to-rose-900/60',
    glowTopClass: 'bg-amber-400/30',
    glowBottomClass: 'bg-rose-500/25',
    previewSwatch: 'linear-gradient(135deg, #78350f, #c2410c, #881337)',
  },
  {
    id: 'aura-velvet-rose',
    name: 'Velvet Rose',
    description: 'Luxe rose-magenta satin backdrop for creators.',
    unlockLabel: 'Publish 3 Sparks or Invite 1 friend',
    bannerClass: 'bg-gradient-to-r from-rose-900/65 via-pink-800/50 to-purple-900/65',
    glowTopClass: 'bg-rose-400/30',
    glowBottomClass: 'bg-fuchsia-500/25',
    previewSwatch: 'linear-gradient(135deg, #881337, #be185d, #581c87)',
  },
  {
    id: 'aura-cyber-mint',
    name: 'Prism Obsidian',
    description: 'Ultra-deep obsidian-to-electric cyan prestige banner.',
    unlockLabel: 'Level 5 or Invite 3 friends',
    bannerClass: 'bg-gradient-to-r from-slate-900/90 via-indigo-900/65 to-cyan-900/60',
    glowTopClass: 'bg-indigo-400/30',
    glowBottomClass: 'bg-lime-400/20',
    previewSwatch: 'linear-gradient(135deg, #0f172a, #3730a3, #0e7490)',
  },
];

export function getLocalDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDateKey(date = new Date()): string {
  const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
  return getLocalDateKey(prev);
}

export function createDefaultRewards(user?: UserProfile | null): UserRewardsData {
  const existing = user?.vault_settings?.rewards;
  return {
    xp: typeof existing?.xp === 'number' ? Math.max(0, existing.xp) : 0,
    wins: typeof existing?.wins === 'number' ? Math.max(0, existing.wins) : 0,
    losses: typeof existing?.losses === 'number' ? Math.max(0, existing.losses) : 0,
    draws: typeof existing?.draws === 'number' ? Math.max(0, existing.draws) : 0,
    gamesPlayed:
      typeof existing?.gamesPlayed === 'number' ? Math.max(0, existing.gamesPlayed) : 0,
    currentWinStreak:
      typeof existing?.currentWinStreak === 'number'
        ? Math.max(0, existing.currentWinStreak)
        : 0,
    bestWinStreak:
      typeof existing?.bestWinStreak === 'number' ? Math.max(0, existing.bestWinStreak) : 0,
    streakShields:
      typeof existing?.streakShields === 'number' ? Math.max(0, existing.streakShields) : 1, // Starter Streak Shield
    bestChatStreak:
      typeof existing?.bestChatStreak === 'number' ? Math.max(0, existing.bestChatStreak) : 0,
    gamesPlayedByType:
      existing?.gamesPlayedByType && typeof existing.gamesPlayedByType === 'object'
        ? { ...existing.gamesPlayedByType }
        : {},
    gameWinsByType:
      existing?.gameWinsByType && typeof existing.gameWinsByType === 'object'
        ? { ...existing.gameWinsByType }
        : {},
    unlockedBadges: Array.isArray(existing?.unlockedBadges)
      ? [...existing.unlockedBadges]
      : [],
    unlockedFrames: Array.isArray(existing?.unlockedFrames)
      ? Array.from(new Set<AvatarFrameId>(['none', ...existing.unlockedFrames]))
      : ['none'],
    unlockedThemes: Array.isArray(existing?.unlockedThemes)
      ? [...existing.unlockedThemes]
      : [],
    unlockedTitles: Array.isArray(existing?.unlockedTitles)
      ? Array.from(new Set<ProfileTitleId>(['none', ...existing.unlockedTitles]))
      : ['none'],
    unlockedAuras: Array.isArray(existing?.unlockedAuras)
      ? Array.from(new Set<ProfileAuraId>(['none', ...existing.unlockedAuras]))
      : ['none'],
    equippedFrame: existing?.equippedFrame || 'none',
    equippedBadge: existing?.equippedBadge || null,
    equippedTitle: existing?.equippedTitle || 'none',
    equippedAura: existing?.equippedAura || 'none',
    lastDailyCheckInDate:
      typeof existing?.lastDailyCheckInDate === 'string' && existing.lastDailyCheckInDate.trim()
        ? existing.lastDailyCheckInDate.trim()
        : null,
    dailyCheckInStreak:
      typeof existing?.dailyCheckInStreak === 'number'
        ? Math.max(0, existing.dailyCheckInStreak)
        : 0,
    totalDailyCheckIns:
      typeof existing?.totalDailyCheckIns === 'number'
        ? Math.max(0, existing.totalDailyCheckIns)
        : 0,
    rewardedMatchKeys: Array.isArray(existing?.rewardedMatchKeys)
      ? existing.rewardedMatchKeys.slice(-80)
      : [],
    rewardedStreakMilestones: Array.isArray(existing?.rewardedStreakMilestones)
      ? existing.rewardedStreakMilestones.slice(-40)
      : [],
    referredByUserId:
      typeof existing?.referredByUserId === 'string' && existing.referredByUserId.trim()
        ? existing.referredByUserId.trim()
        : null,
    referredByHandle:
      typeof existing?.referredByHandle === 'string' && existing.referredByHandle.trim()
        ? existing.referredByHandle.trim()
        : null,
    referralJoinedAt:
      typeof existing?.referralJoinedAt === 'string' ? existing.referralJoinedAt : null,
    referralCount:
      typeof existing?.referralCount === 'number'
        ? Math.max(
            0,
            existing.referralCount,
            Array.isArray(existing?.rewardedReferralUserIds)
              ? existing.rewardedReferralUserIds.length
              : 0
          )
        : Array.isArray(existing?.rewardedReferralUserIds)
        ? existing.rewardedReferralUserIds.length
        : 0,
    rewardedReferralUserIds: Array.isArray(existing?.rewardedReferralUserIds)
      ? Array.from(new Set(existing.rewardedReferralUserIds.filter((x) => typeof x === 'string' && x.trim())))
      : [],
    lastUpdatedAt: existing?.lastUpdatedAt,
  };
}

export function getLevelProgress(xp: number): LevelProgressInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  let level = 1;
  for (let i = 0; i < LEVEL_THRESHOLDS.length; i += 1) {
    if (safeXp >= LEVEL_THRESHOLDS[i]) {
      level = i + 1;
    }
  }
  if (safeXp >= LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1]) {
    const extra = safeXp - LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1];
    level = LEVEL_THRESHOLDS.length + Math.floor(extra / 800);
  }

  const floorXp =
    level <= LEVEL_THRESHOLDS.length
      ? LEVEL_THRESHOLDS[level - 1]
      : LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1] +
        (level - LEVEL_THRESHOLDS.length) * 800;

  const nextXp =
    level < LEVEL_THRESHOLDS.length
      ? LEVEL_THRESHOLDS[level]
      : floorXp + 800;

  const xpIntoLevel = Math.max(0, safeXp - floorXp);
  const xpNeededForLevel = Math.max(1, nextXp - floorXp);
  const progressPct = Math.min(100, Math.round((xpIntoLevel / xpNeededForLevel) * 100));
  const title = LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];

  return {
    level,
    title,
    totalXp: safeXp,
    currentLevelFloorXp: floorXp,
    nextLevelXp: nextXp,
    xpIntoLevel,
    xpNeededForLevel,
    progressPct,
  };
}

export function getAvatarFrameRingClass(frameId?: AvatarFrameId | null): string {
  const found = AVATAR_FRAMES.find((f) => f.id === frameId);
  return found ? found.ringClass : '';
}

export function getRewardBadgeDef(badgeId?: RewardBadgeId | null): RewardBadgeDef | null {
  if (!badgeId) return null;
  return REWARD_BADGES.find((b) => b.id === badgeId) || null;
}

export function getProfileTitleDef(titleId?: ProfileTitleId | null): ProfileTitleDef | null {
  if (!titleId || titleId === 'none') return null;
  return PROFILE_TITLES.find((t) => t.id === titleId) || null;
}

export function getProfileAuraDef(auraId?: ProfileAuraId | null): ProfileAuraDef {
  return PROFILE_AURAS.find((a) => a.id === auraId) || PROFILE_AURAS[0];
}

export function isThemeUnlocked(themeId: string, rewards?: UserRewardsData | null): boolean {
  if (!REWARD_THEME_REQUIREMENTS[themeId]) return true;
  if (!rewards) return false;
  return rewards.unlockedThemes.includes(themeId);
}

export function reconcileRewardsUnlocks(
  rewards: UserRewardsData,
  bestChatStreakOverride = 0,
  activity?: RewardActivityStats
): {
  rewards: UserRewardsData;
  newlyUnlockedBadges: RewardBadgeId[];
  newlyUnlockedFrames: AvatarFrameId[];
  newlyUnlockedThemes: string[];
  newlyUnlockedTitles: ProfileTitleId[];
  newlyUnlockedAuras: ProfileAuraId[];
} {
  const next: UserRewardsData = {
    ...rewards,
    bestChatStreak: Math.max(rewards.bestChatStreak || 0, bestChatStreakOverride),
    unlockedBadges: [...rewards.unlockedBadges],
    unlockedFrames: Array.from(new Set<AvatarFrameId>(['none', ...rewards.unlockedFrames])),
    unlockedThemes: [...rewards.unlockedThemes],
    unlockedTitles: Array.from(
      new Set<ProfileTitleId>(['none', ...(rewards.unlockedTitles || [])])
    ),
    unlockedAuras: Array.from(
      new Set<ProfileAuraId>(['none', ...(rewards.unlockedAuras || [])])
    ),
  };

  const levelInfo = getLevelProgress(next.xp);
  const distinctGamesPlayed = Object.values(next.gamesPlayedByType || {}).filter(
    (count) => (count || 0) > 0
  ).length;
  const checkInStreak = next.dailyCheckInStreak || 0;
  const totalCheckIns = next.totalDailyCheckIns || 0;
  const sparksCount = activity?.sparksCount || 0;
  const friendsCount = activity?.friendsCount || 0;

  const newlyUnlockedBadges: RewardBadgeId[] = [];
  const newlyUnlockedFrames: AvatarFrameId[] = [];
  const newlyUnlockedThemes: string[] = [];
  const newlyUnlockedTitles: ProfileTitleId[] = [];
  const newlyUnlockedAuras: ProfileAuraId[] = [];

  const grantBadge = (id: RewardBadgeId, condition: boolean) => {
    if (condition && !next.unlockedBadges.includes(id)) {
      next.unlockedBadges.push(id);
      newlyUnlockedBadges.push(id);
      if (!next.equippedBadge) {
        next.equippedBadge = id;
      }
    }
  };

  const grantFrame = (id: AvatarFrameId, condition: boolean) => {
    if (condition && !next.unlockedFrames.includes(id)) {
      next.unlockedFrames.push(id);
      newlyUnlockedFrames.push(id);
    }
  };

  const grantTheme = (id: string, condition: boolean) => {
    if (condition && !next.unlockedThemes.includes(id)) {
      next.unlockedThemes.push(id);
      newlyUnlockedThemes.push(id);
    }
  };

  const grantTitle = (id: ProfileTitleId, condition: boolean) => {
    if (condition && !next.unlockedTitles!.includes(id)) {
      next.unlockedTitles!.push(id);
      newlyUnlockedTitles.push(id);
    }
  };

  const grantAura = (id: ProfileAuraId, condition: boolean) => {
    if (condition && !next.unlockedAuras!.includes(id)) {
      next.unlockedAuras!.push(id);
      newlyUnlockedAuras.push(id);
    }
  };

  grantBadge('first_win', next.wins >= 1);
  grantBadge('daily_devotee', checkInStreak >= 3 || totalCheckIns >= 5);
  grantBadge('spark_creator', sparksCount >= 3);
  grantBadge('social_butterfly', friendsCount >= 5);
  grantBadge('hot_streak_3', next.bestWinStreak >= 3);
  grantBadge('arcade_regular', next.gamesPlayed >= 10);
  grantBadge('all_rounder', distinctGamesPlayed >= 3);
  grantBadge('trivia_ace', (next.gameWinsByType.trivia || 0) >= 1);
  grantBadge('ludo_dasher', (next.gameWinsByType.ludo || 0) >= 1);
  grantBadge('shield_guardian', (next.streakShields || 0) >= 3 || checkInStreak >= 7);
  grantBadge('flame_keeper_7', next.bestChatStreak >= 7);
  grantBadge('century_flame_30', next.bestChatStreak >= 30);

  const referralCount = Math.max(
    next.referralCount || 0,
    (next.rewardedReferralUserIds || []).length
  );
  const hasReferralUnlock = referralCount >= 1 || Boolean(next.referredByUserId);

  grantBadge('invite_pioneer', hasReferralUnlock);
  grantBadge('squad_captain', referralCount >= 3);

  grantFrame('frame-emerald-spark', next.wins >= 1 || levelInfo.level >= 2);
  grantFrame('frame-aurora-wave', checkInStreak >= 3 || totalCheckIns >= 5);
  grantFrame('frame-velvet-eclipse', sparksCount >= 3 || friendsCount >= 5);
  grantFrame('frame-arcade-prism', next.bestWinStreak >= 3 || next.gamesPlayed >= 10);
  grantFrame('frame-cyber-glitch', next.wins >= 10 || levelInfo.level >= 4);
  grantFrame('frame-inferno-flame', next.bestChatStreak >= 7);
  grantFrame('frame-obsidian-gold', checkInStreak >= 7 || levelInfo.level >= 7);
  grantFrame('frame-diamond-crown', levelInfo.level >= 6 || next.bestChatStreak >= 30);
  grantFrame('frame-starlight-invite', hasReferralUnlock);
  grantFrame('frame-ambassador-halo', referralCount >= 3);

  grantTheme('reward-arcade-neon', levelInfo.level >= 3 || next.wins >= 5);
  grantTheme('reward-solar-gold', next.bestChatStreak >= 7 || levelInfo.level >= 4);
  grantTheme('reward-celestial-prism', levelInfo.level >= 5 || next.wins >= 15);
  grantTheme('reward-emerald-zen', checkInStreak >= 3 || sparksCount >= 3);
  grantTheme('reward-crimson-eclipse', checkInStreak >= 7 || next.wins >= 10);
  grantTheme('reward-midnight-velvet', referralCount >= 3 || levelInfo.level >= 7);

  grantTitle('title-vibe-architect', levelInfo.level >= 2 || checkInStreak >= 2);
  grantTitle('title-midnight-poet', sparksCount >= 3);
  grantTitle('title-arcade-ace', next.wins >= 5 || next.bestWinStreak >= 3);
  grantTitle('title-streak-guardian', next.bestChatStreak >= 7 || checkInStreak >= 7);
  grantTitle('title-cosmic-connector', friendsCount >= 5 || hasReferralUnlock);
  grantTitle('title-grandmaster', levelInfo.level >= 6 || referralCount >= 3);

  grantAura('aura-aurora-mist', checkInStreak >= 3 || levelInfo.level >= 3);
  grantAura('aura-solar-ember', next.bestChatStreak >= 7 || next.wins >= 5);
  grantAura('aura-velvet-rose', sparksCount >= 3 || hasReferralUnlock);
  grantAura('aura-cyber-mint', levelInfo.level >= 5 || referralCount >= 3);

  return {
    rewards: next,
    newlyUnlockedBadges,
    newlyUnlockedFrames,
    newlyUnlockedThemes,
    newlyUnlockedTitles,
    newlyUnlockedAuras,
  };
}

export function claimDailyCheckInReward(
  prevRewards: UserRewardsData,
  activity?: RewardActivityStats,
  now = new Date()
): {
  nextRewards: UserRewardsData;
  summary: RewardGrantSummary;
  alreadyClaimedToday: boolean;
  dayNumber: number;
} {
  const todayKey = getLocalDateKey(now);
  const yesterdayKey = getYesterdayDateKey(now);
  if (prevRewards.lastDailyCheckInDate === todayKey) {
    const dayIdx = ((Math.max(1, prevRewards.dailyCheckInStreak || 1) - 1) % 7) + 1;
    return {
      nextRewards: prevRewards,
      alreadyClaimedToday: true,
      dayNumber: dayIdx,
      summary: {
        grantedXp: 0,
        shieldsEarned: 0,
        leveledUpTo: null,
        newlyUnlockedBadges: [],
        newlyUnlockedFrames: [],
        newlyUnlockedThemes: [],
        newlyUnlockedTitles: [],
        newlyUnlockedAuras: [],
      },
    };
  }

  const beforeLevel = getLevelProgress(prevRewards.xp).level;
  const continued = prevRewards.lastDailyCheckInDate === yesterdayKey;
  const nextStreak = continued ? (prevRewards.dailyCheckInStreak || 0) + 1 : 1;
  const cycleIndex = (nextStreak - 1) % DAILY_CHECKIN_REWARD_SCHEDULE.length;
  const crate = DAILY_CHECKIN_REWARD_SCHEDULE[cycleIndex];

  const draft: UserRewardsData = {
    ...prevRewards,
    xp: prevRewards.xp + crate.xp,
    streakShields: Math.min(5, (prevRewards.streakShields || 0) + crate.shields),
    lastDailyCheckInDate: todayKey,
    dailyCheckInStreak: nextStreak,
    totalDailyCheckIns: (prevRewards.totalDailyCheckIns || 0) + 1,
    lastUpdatedAt: now.toISOString(),
  };

  const reconciled = reconcileRewardsUnlocks(draft, draft.bestChatStreak, activity);
  const afterLevel = getLevelProgress(reconciled.rewards.xp).level;

  return {
    nextRewards: reconciled.rewards,
    alreadyClaimedToday: false,
    dayNumber: crate.day,
    summary: {
      matchKey: `daily_checkin_${todayKey}`,
      grantedXp: crate.xp,
      shieldsEarned: crate.shields,
      leveledUpTo: afterLevel > beforeLevel ? afterLevel : null,
      newlyUnlockedBadges: reconciled.newlyUnlockedBadges,
      newlyUnlockedFrames: reconciled.newlyUnlockedFrames,
      newlyUnlockedThemes: reconciled.newlyUnlockedThemes,
      newlyUnlockedTitles: reconciled.newlyUnlockedTitles,
      newlyUnlockedAuras: reconciled.newlyUnlockedAuras,
    },
  };
}

export function evaluateMatchRewards(
  prevRewards: UserRewardsData,
  params: {
    matchKey: string;
    gameType: GameType;
    outcome: 'win' | 'loss' | 'draw';
    vsBot?: boolean;
    maxChatStreak?: number;
    activity?: RewardActivityStats;
  }
): { nextRewards: UserRewardsData; summary: RewardGrantSummary } {
  const alreadyRewarded = (prevRewards.rewardedMatchKeys || []).includes(params.matchKey);
  if (alreadyRewarded) {
    return {
      nextRewards: prevRewards,
      summary: {
        matchKey: params.matchKey,
        grantedXp: 0,
        shieldsEarned: 0,
        leveledUpTo: null,
        newlyUnlockedBadges: [],
        newlyUnlockedFrames: [],
        newlyUnlockedThemes: [],
        newlyUnlockedTitles: [],
        newlyUnlockedAuras: [],
      },
    };
  }

  const beforeLevel = getLevelProgress(prevRewards.xp).level;
  let grantedXp = params.outcome === 'win' ? (params.vsBot ? 30 : 40) : params.outcome === 'draw' ? 20 : 15;

  const nextWinStreak = params.outcome === 'win' ? prevRewards.currentWinStreak + 1 : 0;
  if (params.outcome === 'win' && nextWinStreak >= 2) {
    grantedXp += 10;
  }

  const nextWins = prevRewards.wins + (params.outcome === 'win' ? 1 : 0);
  let shieldsEarned = 0;
  if (params.outcome === 'win' && nextWins > 0 && nextWins % 5 === 0) {
    shieldsEarned += 1;
  }
  if (params.outcome === 'win' && nextWinStreak === 3 && prevRewards.bestWinStreak < 3) {
    shieldsEarned += 1;
  }

  const nextGamesPlayedByType = {
    ...(prevRewards.gamesPlayedByType || {}),
    [params.gameType]: (prevRewards.gamesPlayedByType?.[params.gameType] || 0) + 1,
  };
  const nextGameWinsByType = {
    ...(prevRewards.gameWinsByType || {}),
    [params.gameType]:
      (prevRewards.gameWinsByType?.[params.gameType] || 0) + (params.outcome === 'win' ? 1 : 0),
  };

  const draft: UserRewardsData = {
    ...prevRewards,
    xp: prevRewards.xp + grantedXp,
    wins: nextWins,
    losses: prevRewards.losses + (params.outcome === 'loss' ? 1 : 0),
    draws: prevRewards.draws + (params.outcome === 'draw' ? 1 : 0),
    gamesPlayed: prevRewards.gamesPlayed + 1,
    currentWinStreak: nextWinStreak,
    bestWinStreak: Math.max(prevRewards.bestWinStreak, nextWinStreak),
    streakShields: Math.min(5, (prevRewards.streakShields || 0) + shieldsEarned),
    gamesPlayedByType: nextGamesPlayedByType,
    gameWinsByType: nextGameWinsByType,
    rewardedMatchKeys: [...(prevRewards.rewardedMatchKeys || []), params.matchKey].slice(-80),
    lastUpdatedAt: new Date().toISOString(),
  };

  const reconciled = reconcileRewardsUnlocks(draft, params.maxChatStreak || 0, params.activity);
  const afterLevel = getLevelProgress(reconciled.rewards.xp).level;

  return {
    nextRewards: reconciled.rewards,
    summary: {
      matchKey: params.matchKey,
      grantedXp,
      shieldsEarned,
      leveledUpTo: afterLevel > beforeLevel ? afterLevel : null,
      newlyUnlockedBadges: reconciled.newlyUnlockedBadges,
      newlyUnlockedFrames: reconciled.newlyUnlockedFrames,
      newlyUnlockedThemes: reconciled.newlyUnlockedThemes,
      newlyUnlockedTitles: reconciled.newlyUnlockedTitles,
      newlyUnlockedAuras: reconciled.newlyUnlockedAuras,
    },
  };
}

export function evaluateChatStreakRewards(
  prevRewards: UserRewardsData,
  params: {
    streakCount: number;
    didIncrement: boolean;
    maxChatStreak?: number;
  }
): { nextRewards: UserRewardsData; summary: RewardGrantSummary } {
  const beforeLevel = getLevelProgress(prevRewards.xp).level;
  const milestoneThresholds = [3, 7, 14, 30];
  const existingMilestones = new Set(prevRewards.rewardedStreakMilestones || []);

  let shieldsEarned = 0;
  let grantedXp = params.didIncrement ? 25 : 0;
  const newMilestones: string[] = [];

  for (const m of milestoneThresholds) {
    const key = `streak_${m}`;
    if (params.streakCount >= m && !existingMilestones.has(key)) {
      existingMilestones.add(key);
      newMilestones.push(key);
      shieldsEarned += 1;
      grantedXp += m * 5;
    }
  }

  const draft: UserRewardsData = {
    ...prevRewards,
    xp: prevRewards.xp + grantedXp,
    streakShields: Math.min(5, (prevRewards.streakShields || 0) + shieldsEarned),
    bestChatStreak: Math.max(
      prevRewards.bestChatStreak || 0,
      params.streakCount,
      params.maxChatStreak || 0
    ),
    rewardedStreakMilestones: Array.from(existingMilestones).slice(-40),
    lastUpdatedAt: new Date().toISOString(),
  };

  const reconciled = reconcileRewardsUnlocks(draft, draft.bestChatStreak);
  const afterLevel = getLevelProgress(reconciled.rewards.xp).level;

  return {
    nextRewards: reconciled.rewards,
    summary: {
      grantedXp,
      shieldsEarned,
      leveledUpTo: afterLevel > beforeLevel ? afterLevel : null,
      newlyUnlockedBadges: reconciled.newlyUnlockedBadges,
      newlyUnlockedFrames: reconciled.newlyUnlockedFrames,
      newlyUnlockedThemes: reconciled.newlyUnlockedThemes,
      newlyUnlockedTitles: reconciled.newlyUnlockedTitles,
      newlyUnlockedAuras: reconciled.newlyUnlockedAuras,
    },
  };
}

export const REFERRAL_REWARD_XP = 150;
export const REFERRAL_REWARD_SHIELDS = 1;
export const AMBASSADOR_REFERRAL_GOAL = 3;

export function applyInviteeReferralReward(
  prevRewards: UserRewardsData,
  inviterUserId: string,
  inviterHandle: string
): { nextRewards: UserRewardsData; summary: RewardGrantSummary; alreadyClaimed: boolean } {
  if (prevRewards.referredByUserId) {
    return {
      nextRewards: prevRewards,
      alreadyClaimed: true,
      summary: {
        grantedXp: 0,
        shieldsEarned: 0,
        leveledUpTo: null,
        newlyUnlockedBadges: [],
        newlyUnlockedFrames: [],
        newlyUnlockedThemes: [],
        newlyUnlockedTitles: [],
        newlyUnlockedAuras: [],
      },
    };
  }

  const beforeLevel = getLevelProgress(prevRewards.xp).level;
  const nowIso = new Date().toISOString();
  const draft: UserRewardsData = {
    ...prevRewards,
    xp: prevRewards.xp + REFERRAL_REWARD_XP,
    streakShields: Math.min(5, (prevRewards.streakShields || 0) + REFERRAL_REWARD_SHIELDS),
    referredByUserId: inviterUserId,
    referredByHandle: inviterHandle,
    referralJoinedAt: nowIso,
    lastUpdatedAt: nowIso,
  };

  const reconciled = reconcileRewardsUnlocks(draft, draft.bestChatStreak);
  const nextRewards: UserRewardsData = {
    ...reconciled.rewards,
    equippedFrame:
      reconciled.rewards.equippedFrame === 'none'
        ? 'frame-starlight-invite'
        : reconciled.rewards.equippedFrame,
  };
  const afterLevel = getLevelProgress(nextRewards.xp).level;

  return {
    nextRewards,
    alreadyClaimed: false,
    summary: {
      matchKey: `referral_joined_${inviterUserId}`,
      grantedXp: REFERRAL_REWARD_XP,
      shieldsEarned: REFERRAL_REWARD_SHIELDS,
      leveledUpTo: afterLevel > beforeLevel ? afterLevel : null,
      newlyUnlockedBadges: reconciled.newlyUnlockedBadges,
      newlyUnlockedFrames: reconciled.newlyUnlockedFrames,
      newlyUnlockedThemes: reconciled.newlyUnlockedThemes,
      newlyUnlockedTitles: reconciled.newlyUnlockedTitles,
      newlyUnlockedAuras: reconciled.newlyUnlockedAuras,
    },
  };
}

export function applyInviterReferralReward(
  prevRewards: UserRewardsData,
  invitedUserId: string
): { nextRewards: UserRewardsData; summary: RewardGrantSummary; alreadyRewarded: boolean } {
  const existingIds = new Set(prevRewards.rewardedReferralUserIds || []);
  if (existingIds.has(invitedUserId)) {
    return {
      nextRewards: prevRewards,
      alreadyRewarded: true,
      summary: {
        grantedXp: 0,
        shieldsEarned: 0,
        leveledUpTo: null,
        newlyUnlockedBadges: [],
        newlyUnlockedFrames: [],
        newlyUnlockedThemes: [],
        newlyUnlockedTitles: [],
        newlyUnlockedAuras: [],
      },
    };
  }

  const beforeLevel = getLevelProgress(prevRewards.xp).level;
  existingIds.add(invitedUserId);
  const nextReferralCount = Math.max(prevRewards.referralCount || 0, existingIds.size);
  const bonusXp = nextReferralCount === AMBASSADOR_REFERRAL_GOAL ? 100 : 0;
  const totalXp = REFERRAL_REWARD_XP + bonusXp;
  const nowIso = new Date().toISOString();

  const draft: UserRewardsData = {
    ...prevRewards,
    xp: prevRewards.xp + totalXp,
    streakShields: Math.min(5, (prevRewards.streakShields || 0) + REFERRAL_REWARD_SHIELDS),
    referralCount: nextReferralCount,
    rewardedReferralUserIds: Array.from(existingIds).slice(-200),
    lastUpdatedAt: nowIso,
  };

  const reconciled = reconcileRewardsUnlocks(draft, draft.bestChatStreak);
  const nextFrame: AvatarFrameId =
    nextReferralCount >= AMBASSADOR_REFERRAL_GOAL &&
    (reconciled.rewards.equippedFrame === 'none' ||
      reconciled.rewards.equippedFrame === 'frame-starlight-invite')
      ? 'frame-ambassador-halo'
      : reconciled.rewards.equippedFrame === 'none'
      ? 'frame-starlight-invite'
      : reconciled.rewards.equippedFrame;

  const nextRewards: UserRewardsData = {
    ...reconciled.rewards,
    equippedFrame: nextFrame,
  };
  const afterLevel = getLevelProgress(nextRewards.xp).level;

  return {
    nextRewards,
    alreadyRewarded: false,
    summary: {
      matchKey: `referral_invited_${invitedUserId}`,
      grantedXp: totalXp,
      shieldsEarned: REFERRAL_REWARD_SHIELDS,
      leveledUpTo: afterLevel > beforeLevel ? afterLevel : null,
      newlyUnlockedBadges: reconciled.newlyUnlockedBadges,
      newlyUnlockedFrames: reconciled.newlyUnlockedFrames,
      newlyUnlockedThemes: reconciled.newlyUnlockedThemes,
      newlyUnlockedTitles: reconciled.newlyUnlockedTitles,
      newlyUnlockedAuras: reconciled.newlyUnlockedAuras,
    },
  };
}

