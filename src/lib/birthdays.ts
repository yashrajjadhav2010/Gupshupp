import { BirthdaySettings, BirthdayVisibility, UserProfile } from '../types';

export interface ZodiacInfo {
  name: string;
  emoji: string;
  element: 'Fire' | 'Earth' | 'Air' | 'Water';
}

export interface BirthdayStatus {
  valid: boolean;
  month: number;
  day: number;
  year: number;
  isToday: boolean;
  isTomorrow: boolean;
  daysUntil: number;
  currentAge: number;
  turningAge: number;
  formattedShort: string;
  formattedFull: string;
  zodiac: ZodiacInfo;
}

export interface BirthdayFriendEntry {
  user: UserProfile;
  settings: BirthdaySettings;
  status: BirthdayStatus;
}

export const BIRTHDAY_MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export const BIRTHDAY_MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const BIRTHDAY_VISIBILITY_OPTIONS: {
  value: BirthdayVisibility;
  label: string;
  description: string;
}[] = [
  {
    value: 'friends',
    label: 'Friends & Followers',
    description: 'Friends see your birthday badge and get notified today',
  },
  {
    value: 'close_friends',
    label: 'Close Friends Only',
    description: 'Only your Close Friends list sees your birthday',
  },
  {
    value: 'private',
    label: 'Only Me',
    description: 'Kept completely private on your account',
  },
];

export const BIRTHDAY_WISH_PRESETS = [
  'Happy Birthday! Wishing you an unforgettable year ahead 🎂✨',
  'Cheers to another trip around the sun! Have the best day ever 🥳',
  'Happy Birthday legend! May your vibes stay unmatched all year 🔥',
  'Sending warm wishes and big celebrations your way today 🎉💛',
] as const;

const PROMPT_SNOOZE_PREFIX = 'tashaan_bday_prompt_snooze_v1:';
const BIRTHDAY_COMPLETED_PREFIX = 'tashaan_bday_completed_v1:';
const PROMPT_SNOOZE_HOURS = 12;

export function markBirthdayCompletedLocally(userId: string, date?: string | null): void {
  if (!userId) return;
  try {
    window.localStorage.setItem(
      `${BIRTHDAY_COMPLETED_PREFIX}${userId}`,
      (date || '1').trim() || '1'
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function hasBirthdayCompletedLocally(userId: string): boolean {
  if (!userId) return false;
  try {
    const val = window.localStorage.getItem(`${BIRTHDAY_COMPLETED_PREFIX}${userId}`);
    return Boolean(val && val.trim().length > 0);
  } catch {
    return false;
  }
}

export function hasUserBirthdayDate(user?: UserProfile | null): boolean {
  if (!user) return false;
  const dbDate = user.vault_settings?.birthday?.date;
  if (typeof dbDate === 'string' && dbDate.trim().length > 0) {
    return true;
  }
  return hasBirthdayCompletedLocally(user.id);
}

export function getDaysInMonth(year: number, month: number): number {
  if (!month || month < 1 || month > 12) return 31;
  const safeYear = year >= 1900 ? year : 2000;
  return new Date(safeYear, month, 0).getDate();
}

export function buildIsoBirthDate(year: number, month: number, day: number): string {
  const mm = String(month).padStart(2, '0');
  const dd = String(day).padStart(2, '0');
  return `${year}-${mm}-${dd}`;
}

export function parseBirthDateParts(
  isoDate?: string | null
): { year: number; month: number; day: number } | null {
  if (!isoDate || typeof isoDate !== 'string') return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  if (month < 1 || month > 12 || day < 1 || day > getDaysInMonth(year, month)) {
    return null;
  }
  return { year, month, day };
}

export function validateBirthDate(
  isoDate: string,
  now: Date = new Date()
): { ok: true; age: number } | { ok: false; error: string } {
  const parts = parseBirthDateParts(isoDate);
  if (!parts) {
    return { ok: false, error: 'Please enter a valid calendar date.' };
  }
  const { year, month, day } = parts;
  const candidate = new Date(year, month - 1, day);
  if (
    candidate.getFullYear() !== year ||
    candidate.getMonth() !== month - 1 ||
    candidate.getDate() !== day
  ) {
    return { ok: false, error: 'That calendar date does not exist.' };
  }
  if (candidate.getTime() > now.getTime()) {
    return { ok: false, error: 'Birthdate cannot be in the future.' };
  }
  let age = now.getFullYear() - year;
  const monthDiff = now.getMonth() + 1 - month;
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < day)) {
    age -= 1;
  }
  if (age < 13) {
    return { ok: false, error: 'You must be at least 13 years old to use Tashaan.' };
  }
  if (age > 115) {
    return { ok: false, error: 'Please enter a valid birth year.' };
  }
  return { ok: true, age };
}

export function getZodiacSign(month: number, day: number): ZodiacInfo {
  if ((month === 3 && day >= 21) || (month === 4 && day <= 19)) {
    return { name: 'Aries', emoji: '♈', element: 'Fire' };
  }
  if ((month === 4 && day >= 20) || (month === 5 && day <= 20)) {
    return { name: 'Taurus', emoji: '♉', element: 'Earth' };
  }
  if ((month === 5 && day >= 21) || (month === 6 && day <= 20)) {
    return { name: 'Gemini', emoji: '♊', element: 'Air' };
  }
  if ((month === 6 && day >= 21) || (month === 7 && day <= 22)) {
    return { name: 'Cancer', emoji: '♋', element: 'Water' };
  }
  if ((month === 7 && day >= 23) || (month === 8 && day <= 22)) {
    return { name: 'Leo', emoji: '♌', element: 'Fire' };
  }
  if ((month === 8 && day >= 23) || (month === 9 && day <= 22)) {
    return { name: 'Virgo', emoji: '♍', element: 'Earth' };
  }
  if ((month === 9 && day >= 23) || (month === 10 && day <= 22)) {
    return { name: 'Libra', emoji: '♎', element: 'Air' };
  }
  if ((month === 10 && day >= 23) || (month === 11 && day <= 21)) {
    return { name: 'Scorpio', emoji: '♏', element: 'Water' };
  }
  if ((month === 11 && day >= 22) || (month === 12 && day <= 21)) {
    return { name: 'Sagittarius', emoji: '♐', element: 'Fire' };
  }
  if ((month === 12 && day >= 22) || (month === 1 && day <= 19)) {
    return { name: 'Capricorn', emoji: '♑', element: 'Earth' };
  }
  if ((month === 1 && day >= 20) || (month === 2 && day <= 18)) {
    return { name: 'Aquarius', emoji: '♒', element: 'Air' };
  }
  return { name: 'Pisces', emoji: '♓', element: 'Water' };
}

export function getBirthdayStatus(
  isoDate?: string | null,
  now: Date = new Date()
): BirthdayStatus | null {
  const parts = parseBirthDateParts(isoDate);
  if (!parts) return null;

  const { year, month, day } = parts;
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const makeTarget = (targetYear: number) => {
    // Handle Feb 29 cleanly in non-leap years as Feb 28
    const maxDay = getDaysInMonth(targetYear, month);
    return new Date(targetYear, month - 1, Math.min(day, maxDay));
  };

  let nextBday = makeTarget(todayStart.getFullYear());
  if (nextBday.getTime() < todayStart.getTime()) {
    nextBday = makeTarget(todayStart.getFullYear() + 1);
  }

  const daysUntil = Math.round(
    (nextBday.getTime() - todayStart.getTime()) / (24 * 60 * 60 * 1000)
  );
  const isToday = daysUntil === 0;
  const isTomorrow = daysUntil === 1;

  let currentAge = todayStart.getFullYear() - year;
  const hadBirthdayThisYear =
    todayStart.getMonth() + 1 > month ||
    (todayStart.getMonth() + 1 === month && todayStart.getDate() >= day);
  if (!hadBirthdayThisYear) currentAge -= 1;

  const turningAge = isToday ? currentAge : currentAge + 1;
  const monthShort = BIRTHDAY_MONTH_SHORT[month - 1];
  const formattedShort = `${monthShort} ${day}`;
  const formattedFull = `${monthShort} ${day}, ${year}`;

  return {
    valid: true,
    month,
    day,
    year,
    isToday,
    isTomorrow,
    daysUntil,
    currentAge,
    turningAge,
    formattedShort,
    formattedFull,
    zodiac: getZodiacSign(month, day),
  };
}

export function canViewerSeeBirthday(
  targetUser: UserProfile | null | undefined,
  viewerId: string | undefined | null,
  followingIds: Set<string>
): boolean {
  const bday = targetUser?.vault_settings?.birthday;
  if (!targetUser || !bday?.date) return false;
  if (viewerId && targetUser.id === viewerId) return true;

  const visibility = bday.visibility || 'friends';
  if (visibility === 'private') return false;
  if (visibility === 'close_friends') {
    return Boolean(
      viewerId && targetUser.vault_settings?.closeFriendsIds?.includes(viewerId)
    );
  }
  // visibility === 'friends'
  if (targetUser.is_private) {
    return Boolean(viewerId && followingIds.has(targetUser.id));
  }
  return true;
}

export function getVisibleBirthdayFriends(
  users: UserProfile[],
  currentUserId: string | undefined | null,
  followingIds: Set<string>,
  options: { maxDaysAhead?: number; includeUnfollowedPublic?: boolean } = {}
): {
  today: BirthdayFriendEntry[];
  upcoming: BirthdayFriendEntry[];
} {
  const maxDaysAhead = options.maxDaysAhead ?? 7;
  const includeUnfollowedPublic = options.includeUnfollowedPublic ?? false;
  const today: BirthdayFriendEntry[] = [];
  const upcoming: BirthdayFriendEntry[] = [];
  const now = new Date();

  for (const u of users) {
    if (!u || u.id === currentUserId) continue;
    const bday = u.vault_settings?.birthday;
    if (!bday?.date) continue;
    if (!canViewerSeeBirthday(u, currentUserId, followingIds)) continue;

    // For feeds/notifications, focus on people you follow (or close friends),
    // unless caller explicitly opts into unfollowed public profiles.
    const isFollowed = followingIds.has(u.id);
    const isCloseFriend = Boolean(
      currentUserId && u.vault_settings?.closeFriendsIds?.includes(currentUserId)
    );
    if (!includeUnfollowedPublic && !isFollowed && !isCloseFriend) continue;

    const status = getBirthdayStatus(bday.date, now);
    if (!status) continue;

    if (status.isToday) {
      today.push({ user: u, settings: bday, status });
    } else if (status.daysUntil > 0 && status.daysUntil <= maxDaysAhead) {
      upcoming.push({ user: u, settings: bday, status });
    }
  }

  upcoming.sort((a, b) => a.status.daysUntil - b.status.daysUntil);
  return { today, upcoming };
}

export function isBirthdayPromptSnoozed(userId: string): boolean {
  try {
    const raw = window.localStorage.getItem(`${PROMPT_SNOOZE_PREFIX}${userId}`);
    if (!raw) return false;
    const snoozedAt = Number(raw);
    if (!Number.isFinite(snoozedAt)) return false;
    return Date.now() - snoozedAt < PROMPT_SNOOZE_HOURS * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

export function snoozeBirthdayPrompt(userId: string): void {
  try {
    window.localStorage.setItem(`${PROMPT_SNOOZE_PREFIX}${userId}`, String(Date.now()));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearBirthdayPromptSnooze(userId: string): void {
  try {
    window.localStorage.removeItem(`${PROMPT_SNOOZE_PREFIX}${userId}`);
  } catch {
    // Ignore storage errors
  }
}

export function openBirthdayPromptModal(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('gupshup:open-birthday-prompt'));
}

export function openBirthdayWishComposer(userId: string): void {
  if (typeof window === 'undefined' || !userId) return;
  window.dispatchEvent(
    new CustomEvent('gupshup:open-birthday-wish', { detail: { userId } })
  );
}

