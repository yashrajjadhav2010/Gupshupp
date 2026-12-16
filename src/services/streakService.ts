import { Chat, ChatStreakData, UserProfile } from '../types';

export const STREAK_NICKNAME_KEY = '__streak';

export type StreakVisualState = 'active_today' | 'at_risk' | 'broken' | 'none';

export interface StreakTierInfo {
  label: string;
  accentText: string;
  glowClass: string;
  badgeBg: string;
  nextMilestone: number;
}

export interface ComputedStreakStatus {
  count: number;
  bestCount: number;
  state: StreakVisualState;
  lastCompletedDate: string | null;
  todayKey: string;
  yesterdayKey: string;
  chattedTodayIds: string[];
  waitingOnUserIds: string[];
  myChattedToday: boolean;
  isUrgentHourglass: boolean;
  timeRemainingLabel: string;
  tier: StreakTierInfo;
}

export function toLocalDayKey(dateInput: Date | number | string = new Date()): string {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getYesterdayDayKey(now: Date = new Date()): string {
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  return toLocalDayKey(y);
}

export function getTwoDaysAgoDayKey(now: Date = new Date()): string {
  const d = new Date(now);
  d.setDate(d.getDate() - 2);
  return toLocalDayKey(d);
}

export function getTimeRemainingTodayLabel(now: Date = new Date()): string {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffMs = Math.max(0, midnight.getTime() - now.getTime());
  const hrs = Math.floor(diffMs / 3_600_000);
  const mins = Math.floor((diffMs % 3_600_000) / 60_000);
  if (hrs >= 1) return `${hrs}h ${mins}m left today`;
  return `${Math.max(1, mins)}m left today`;
}

export function getStreakTier(count: number): StreakTierInfo {
  if (count >= 100) {
    return {
      label: 'Century Flame',
      accentText: 'text-cyan-300',
      glowClass: 'drop-shadow-[0_0_10px_rgba(34,211,238,0.75)]',
      badgeBg: 'from-cyan-500/20 via-fuchsia-500/20 to-amber-400/20 border-cyan-400/40',
      nextMilestone: Math.ceil((count + 1) / 50) * 50,
    };
  }
  if (count >= 30) {
    return {
      label: 'Supernova',
      accentText: 'text-fuchsia-300',
      glowClass: 'drop-shadow-[0_0_10px_rgba(232,121,249,0.75)]',
      badgeBg: 'from-fuchsia-500/20 via-rose-500/20 to-orange-400/20 border-fuchsia-400/40',
      nextMilestone: 100,
    };
  }
  if (count >= 7) {
    return {
      label: 'Blazing',
      accentText: 'text-amber-300',
      glowClass: 'drop-shadow-[0_0_9px_rgba(251,191,36,0.7)]',
      badgeBg: 'from-orange-500/20 via-amber-500/20 to-rose-500/15 border-amber-400/40',
      nextMilestone: 30,
    };
  }
  return {
    label: count >= 3 ? 'Sparking' : 'Ignited',
    accentText: 'text-orange-400',
    glowClass: 'drop-shadow-[0_0_8px_rgba(251,146,60,0.65)]',
    badgeBg: 'from-orange-500/20 to-rose-500/15 border-orange-400/35',
    nextMilestone: count >= 3 ? 7 : 3,
  };
}

export function readChatStreak(chat: Chat): ChatStreakData {
  if (chat.streak && typeof chat.streak.count === 'number') {
    return chat.streak;
  }
  const raw = chat.nicknames?.[STREAK_NICKNAME_KEY];
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<ChatStreakData>;
      if (typeof parsed.count === 'number') {
        return {
          count: parsed.count,
          bestCount: typeof parsed.bestCount === 'number' ? parsed.bestCount : parsed.count,
          lastCompletedDate: parsed.lastCompletedDate ?? null,
          dailySenders:
            parsed.dailySenders && typeof parsed.dailySenders === 'object'
              ? parsed.dailySenders
              : {},
          startedAt: parsed.startedAt ?? null,
          shieldedDays: Array.isArray(parsed.shieldedDays)
            ? parsed.shieldedDays.filter((d): d is string => typeof d === 'string').slice(-30)
            : [],
          shieldsUsed: typeof parsed.shieldsUsed === 'number' ? parsed.shieldsUsed : 0,
        };
      }
    } catch {
      // Ignore malformed stored streak
    }
  }
  return {
    count: 0,
    bestCount: 0,
    lastCompletedDate: null,
    dailySenders: {},
    startedAt: null,
    shieldedDays: [],
    shieldsUsed: 0,
  };
}

export function computeUpdatedChatStreak(
  chat: Chat,
  senderId: string,
  now: Date = new Date()
): {
  streak: ChatStreakData;
  didIncrement: boolean;
  previousCount: number;
} {
  const prev = readChatStreak(chat);
  const todayKey = toLocalDayKey(now);
  const yesterdayKey = getYesterdayDayKey(now);

  // Reset expired streak count if last completed date is older than yesterday
  const liveBaseCount =
    prev.lastCompletedDate === todayKey || prev.lastCompletedDate === yesterdayKey
      ? prev.count
      : 0;

  const nextDailySenders: Record<string, string> = {};
  for (const [uid, day] of Object.entries(prev.dailySenders || {})) {
    if (day === todayKey) {
      nextDailySenders[uid] = day;
    }
  }
  nextDailySenders[senderId] = todayKey;

  const requiredSenders = chat.is_group
    ? Math.min(2, Math.max(1, chat.participants.length))
    : Math.min(2, Math.max(1, chat.participants.length));
  const todaySendersCount = Object.keys(nextDailySenders).length;

  let nextCount = liveBaseCount;
  let nextLastCompleted = prev.lastCompletedDate;
  let nextStartedAt = prev.startedAt || null;
  let didIncrement = false;

  if (todaySendersCount >= requiredSenders && prev.lastCompletedDate !== todayKey) {
    if (prev.lastCompletedDate === yesterdayKey && liveBaseCount > 0) {
      nextCount = liveBaseCount + 1;
    } else {
      nextCount = 1;
      nextStartedAt = now.toISOString();
    }
    nextLastCompleted = todayKey;
    didIncrement = true;
  }

  const nextBest = Math.max(prev.bestCount || 0, nextCount);

  return {
    streak: {
      count: nextCount,
      bestCount: nextBest,
      lastCompletedDate: nextLastCompleted,
      dailySenders: nextDailySenders,
      startedAt: nextStartedAt,
      shieldedDays: prev.shieldedDays || [],
      shieldsUsed: prev.shieldsUsed || 0,
    },
    didIncrement,
    previousCount: liveBaseCount,
  };
}

export function canRescueStreakWithShield(
  chat: Chat,
  now: Date = new Date()
): 'rescue_missed' | 'protect_today' | null {
  const prev = readChatStreak(chat);
  if (prev.count <= 0) return null;
  const todayKey = toLocalDayKey(now);
  const yesterdayKey = getYesterdayDayKey(now);
  const twoDaysAgoKey = getTwoDaysAgoDayKey(now);

  if (prev.lastCompletedDate === twoDaysAgoKey) {
    return 'rescue_missed';
  }
  if (
    prev.lastCompletedDate === yesterdayKey &&
    !(prev.shieldedDays || []).includes(todayKey)
  ) {
    return 'protect_today';
  }
  return null;
}

export function applyStreakShieldToChat(
  chat: Chat,
  now: Date = new Date()
): { streak: ChatStreakData; mode: 'rescue_missed' | 'protect_today' } | null {
  const mode = canRescueStreakWithShield(chat, now);
  if (!mode) return null;

  const prev = readChatStreak(chat);
  const todayKey = toLocalDayKey(now);
  const yesterdayKey = getYesterdayDayKey(now);
  const shieldedDays = Array.from(
    new Set([...(prev.shieldedDays || []), mode === 'rescue_missed' ? yesterdayKey : todayKey])
  ).slice(-30);

  return {
    mode,
    streak: {
      ...prev,
      lastCompletedDate: mode === 'rescue_missed' ? yesterdayKey : todayKey,
      shieldedDays,
      shieldsUsed: (prev.shieldsUsed || 0) + 1,
    },
  };
}

export function getChatStreakStatus(
  chat: Chat,
  currentUserId: string,
  now: Date = new Date()
): ComputedStreakStatus {
  const data = readChatStreak(chat);
  const todayKey = toLocalDayKey(now);
  const yesterdayKey = getYesterdayDayKey(now);

  const chattedTodayIds = chat.participants.filter(
    (pid) => data.dailySenders?.[pid] === todayKey
  );
  const waitingOnUserIds = chat.participants.filter(
    (pid) => data.dailySenders?.[pid] !== todayKey
  );
  const myChattedToday = chattedTodayIds.includes(currentUserId);

  let state: StreakVisualState = 'none';
  let effectiveCount = 0;

  if (data.count > 0 && data.lastCompletedDate === todayKey) {
    state = 'active_today';
    effectiveCount = data.count;
  } else if (data.count > 0 && data.lastCompletedDate === yesterdayKey) {
    state = 'at_risk';
    effectiveCount = data.count;
  } else if (data.bestCount > 0 || data.count > 0) {
    state = 'broken';
    effectiveCount = 0;
  }

  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const msLeft = midnight.getTime() - now.getTime();
  const isUrgentHourglass = state === 'at_risk' && msLeft <= 6 * 3_600_000;

  return {
    count: effectiveCount,
    bestCount: data.bestCount || 0,
    state,
    lastCompletedDate: data.lastCompletedDate,
    todayKey,
    yesterdayKey,
    chattedTodayIds,
    waitingOnUserIds,
    myChattedToday,
    isUrgentHourglass,
    timeRemainingLabel: getTimeRemainingTodayLabel(now),
    tier: getStreakTier(effectiveCount || 1),
  };
}

export function formatStreakPromptText(
  status: ComputedStreakStatus,
  chat: Chat,
  currentUserId: string,
  usersById: Record<string, UserProfile>
): string {
  if (status.state === 'active_today') {
    return 'Both chatted today — streak secured';
  }
  if (status.state === 'at_risk') {
    if (!status.myChattedToday) {
      return `Send a message (${status.timeRemainingLabel}) to continue`;
    }
    if (!chat.is_group) {
      const otherId = chat.participants.find((id) => id !== currentUserId) || '';
      const name = usersById[otherId]?.display_name?.split(' ')[0] || 'them';
      return `You chatted today · Waiting on ${name}`;
    }
    return `Need 1 more member today (${status.timeRemainingLabel})`;
  }
  if (status.chattedTodayIds.length === 1) {
    if (status.myChattedToday) {
      return 'You started today — waiting on a reply to ignite Day 1';
    }
    return 'Reply today to start a Day 1 streak';
  }
  return 'Chat daily with each other to ignite a streak';
}
