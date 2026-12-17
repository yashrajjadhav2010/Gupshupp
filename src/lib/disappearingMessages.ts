import { Chat, Message } from '../types';

export const DISAPPEARING_TIMER_KEY = '__disappearing_sec__';
export const DISAPPEARING_SET_BY_KEY = '__disappearing_set_by__';
export const DISAPPEARING_SET_AT_KEY = '__disappearing_set_at__';

export interface DisappearingTimerOption {
  seconds: number;
  label: string;
  shortLabel: string;
  description: string;
}

export const DISAPPEARING_TIMER_OPTIONS: DisappearingTimerOption[] = [
  {
    seconds: 0,
    label: 'Off',
    shortLabel: 'Off',
    description: 'Messages stay in this chat until deleted manually.',
  },
  {
    seconds: 86400,
    label: '24 hours',
    shortLabel: '24h',
    description: 'New messages disappear 24 hours after being sent.',
  },
  {
    seconds: 604800,
    label: '7 days',
    shortLabel: '7d',
    description: 'New messages disappear 7 days after being sent.',
  },
  {
    seconds: 7776000,
    label: '90 days',
    shortLabel: '90d',
    description: 'New messages disappear 90 days after being sent.',
  },
];

export function getChatDisappearingSeconds(
  chat?: Pick<Chat, 'nicknames'> | null
): number {
  const raw = chat?.nicknames?.[DISAPPEARING_TIMER_KEY];
  if (!raw) return 0;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.floor(parsed);
}

export function formatDisappearingDuration(seconds: number, compact = false): string {
  if (!seconds || seconds <= 0) return 'Off';
  const match = DISAPPEARING_TIMER_OPTIONS.find((opt) => opt.seconds === seconds);
  if (match) return compact ? match.shortLabel : match.label;
  if (seconds < 3600) {
    const mins = Math.max(1, Math.round(seconds / 60));
    return compact ? `${mins}m` : `${mins} minute${mins === 1 ? '' : 's'}`;
  }
  if (seconds < 86400) {
    const hrs = Math.round(seconds / 3600);
    return compact ? `${hrs}h` : `${hrs} hour${hrs === 1 ? '' : 's'}`;
  }
  const days = Math.round(seconds / 86400);
  return compact ? `${days}d` : `${days} day${days === 1 ? '' : 's'}`;
}

export function isDisappearingSystemMessage(
  msg?: Pick<Message, 'media_meta'> | null
): boolean {
  return msg?.media_meta?.systemEvent === 'disappearing_timer';
}

export function getMessageDisappearingExpiresAt(
  msg?: Pick<Message, 'media_meta'> | null
): string | null {
  if (!msg || isDisappearingSystemMessage(msg)) return null;
  const raw = msg.media_meta?.disappearingExpiresAt;
  return typeof raw === 'string' && raw.trim() ? raw : null;
}

export function isMessageDisappeared(
  msg?: Pick<Message, 'media_meta'> | null,
  nowMs = Date.now()
): boolean {
  const expiresAt = getMessageDisappearingExpiresAt(msg);
  if (!expiresAt) return false;
  const expMs = new Date(expiresAt).getTime();
  if (!Number.isFinite(expMs)) return false;
  return expMs <= nowMs;
}

export function formatDisappearingRemaining(
  expiresAt: string,
  nowMs = Date.now()
): string {
  const expMs = new Date(expiresAt).getTime();
  if (!Number.isFinite(expMs)) return '';
  const diffMs = expMs - nowMs;
  if (diffMs <= 0) return 'Expiring';
  const totalMinutes = Math.ceil(diffMs / 60000);
  if (totalMinutes < 60) return `${Math.max(1, totalMinutes)}m`;
  const totalHours = Math.ceil(diffMs / 3600000);
  if (totalHours < 24) return `${totalHours}h`;
  const totalDays = Math.ceil(diffMs / 86400000);
  return `${totalDays}d`;
}
