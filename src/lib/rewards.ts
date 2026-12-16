import {
  AvatarFrameId,
  GameType,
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

export interface RewardGrantSummary {
  matchKey?: string;
  grantedXp: number;
  shieldsEarned: number;
  leveledUpTo: number | null;
  newlyUnlockedBadges: RewardBadgeId[];
  newlyUnlockedFrames: AvatarFrameId[];
  newlyUnlockedThemes: string[];
}

export const REWARD_THEME_IDS = [
  'reward-arcade-neon',
  'reward-solar-gold',
  'reward-celestial-prism',
] as const;

export const REWARD_THEME_REQUIREMENTS: Record<string, string> = {
  'reward-arcade-neon': 'Reach Level 3 or win 5 Lounge games',
  'reward-solar-gold': 'Reach a 7-day Chat Streak or Level 4',
  'reward-celestial-prism': 'Reach Level 5 or win 15 Lounge games',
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

export const AVATAR_FRAMES: AvatarFrameDef[] = [
  {
    id: 'none',
    name: 'Classic Ring',
    description: 'Clean signature GupShup avatar border.',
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
    id: 'frame-arcade-prism',
    name: 'Arcade Prism',
    description: 'Vibrant violet-fuchsia ring earned in the Game Lounge.',
    unlockLabel: '3-Win Streak or 10 Games Played',
    ringClass:
      'ring-[3px] ring-fuchsia-400 shadow-[0_0_20px_rgba(232,121,249,0.5)]',
    previewSwatch: 'linear-gradient(135deg, #8b5cf6, #ec4899, #22d3ee)',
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
    id: 'frame-diamond-crown',
    name: 'Diamond Crown',
    description: 'Iridescent prestige halo for GupShup champions.',
    unlockLabel: 'Level 6 or 30-Day Chat Streak',
    ringClass:
      'ring-[3px] ring-cyan-300 shadow-[0_0_24px_rgba(103,232,249,0.6)]',
    previewSwatch: 'linear-gradient(135deg, #22d3ee, #818cf8, #f472b6)',
  },
];

export const REWARD_BADGES: RewardBadgeDef[] = [
  {
    id: 'first_win',
    name: 'First Victory',
    emoji: '🏆',
    description: 'Won your first match in the GupShup Game Lounge.',
    unlockLabel: 'Win 1 Lounge match',
    accentClass: 'text-amber-300 border-amber-400/35 bg-amber-500/15',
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
];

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
    equippedFrame: existing?.equippedFrame || 'none',
    equippedBadge: existing?.equippedBadge || null,
    rewardedMatchKeys: Array.isArray(existing?.rewardedMatchKeys)
      ? existing.rewardedMatchKeys.slice(-80)
      : [],
    rewardedStreakMilestones: Array.isArray(existing?.rewardedStreakMilestones)
      ? existing.rewardedStreakMilestones.slice(-40)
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

export function isThemeUnlocked(themeId: string, rewards?: UserRewardsData | null): boolean {
  if (!REWARD_THEME_REQUIREMENTS[themeId]) return true;
  if (!rewards) return false;
  return rewards.unlockedThemes.includes(themeId);
}

export function reconcileRewardsUnlocks(
  rewards: UserRewardsData,
  bestChatStreakOverride = 0
): {
  rewards: UserRewardsData;
  newlyUnlockedBadges: RewardBadgeId[];
  newlyUnlockedFrames: AvatarFrameId[];
  newlyUnlockedThemes: string[];
} {
  const next: UserRewardsData = {
    ...rewards,
    bestChatStreak: Math.max(rewards.bestChatStreak || 0, bestChatStreakOverride),
    unlockedBadges: [...rewards.unlockedBadges],
    unlockedFrames: Array.from(new Set<AvatarFrameId>(['none', ...rewards.unlockedFrames])),
    unlockedThemes: [...rewards.unlockedThemes],
  };

  const levelInfo = getLevelProgress(next.xp);
  const distinctGamesPlayed = Object.values(next.gamesPlayedByType || {}).filter(
    (count) => (count || 0) > 0
  ).length;

  const newlyUnlockedBadges: RewardBadgeId[] = [];
  const newlyUnlockedFrames: AvatarFrameId[] = [];
  const newlyUnlockedThemes: string[] = [];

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

  grantBadge('first_win', next.wins >= 1);
  grantBadge('hot_streak_3', next.bestWinStreak >= 3);
  grantBadge('arcade_regular', next.gamesPlayed >= 10);
  grantBadge('all_rounder', distinctGamesPlayed >= 3);
  grantBadge('trivia_ace', (next.gameWinsByType.trivia || 0) >= 1);
  grantBadge('ludo_dasher', (next.gameWinsByType.ludo || 0) >= 1);
  grantBadge('flame_keeper_7', next.bestChatStreak >= 7);
  grantBadge('century_flame_30', next.bestChatStreak >= 30);

  grantFrame('frame-emerald-spark', next.wins >= 1 || levelInfo.level >= 2);
  grantFrame('frame-arcade-prism', next.bestWinStreak >= 3 || next.gamesPlayed >= 10);
  grantFrame('frame-inferno-flame', next.bestChatStreak >= 7);
  grantFrame('frame-diamond-crown', levelInfo.level >= 6 || next.bestChatStreak >= 30);

  grantTheme('reward-arcade-neon', levelInfo.level >= 3 || next.wins >= 5);
  grantTheme('reward-solar-gold', next.bestChatStreak >= 7 || levelInfo.level >= 4);
  grantTheme('reward-celestial-prism', levelInfo.level >= 5 || next.wins >= 15);

  return {
    rewards: next,
    newlyUnlockedBadges,
    newlyUnlockedFrames,
    newlyUnlockedThemes,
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

  const reconciled = reconcileRewardsUnlocks(draft, params.maxChatStreak || 0);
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
    },
  };
}
