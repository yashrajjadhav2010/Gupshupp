import React from 'react';
import { BadgeCheck } from 'lucide-react';
import { Chat, UserProfile } from '../../types';

export type VerificationTier = 'none' | 'verified' | 'official' | 'gupshup';

export const GUPSHUP_BADGE_MARKER = 'Tashaan Official';
export const LEGACY_GUPSHUP_BADGE_MARKER = 'GupShup Official';
export const OFFICIAL_BADGE_MARKER = 'Official Channel';
export const OFFICIAL_CHAT_KEY = '__official_channel__';
export const GUPSHUP_CHAT_VALUE = 'gupshup';
export const BROADCAST_CHAT_KEY = '__broadcast_mode__';
export const OFFICIAL_UPDATES_THREAD_KEY = '__official_updates_thread__';

export function isElevatedVerificationTier(tier: VerificationTier): boolean {
  return tier === 'official' || tier === 'gupshup';
}

export function isOfficialUpdatesThread(
  chat?: Pick<Chat, 'is_group' | 'nicknames' | 'participants'> | null,
  usersById?: Record<string, { is_verified?: boolean; badges?: string[] }> | null
): boolean {
  if (!chat || chat.is_group || chat.nicknames?.[OFFICIAL_UPDATES_THREAD_KEY] !== '1') {
    return false;
  }
  if (usersById) {
    return chat.participants.some(
      (pid) => getUserVerificationTier(usersById[pid]) === 'gupshup'
    );
  }
  return true;
}

export function isChatOfficialChannel(
  chat?: Pick<Chat, 'is_group' | 'nicknames'> | null
): boolean {
  const value = chat?.nicknames?.[OFFICIAL_CHAT_KEY];
  return Boolean(chat?.is_group && (value === '1' || value === GUPSHUP_CHAT_VALUE));
}

export function isChatGupShupOfficial(
  chat?: Pick<Chat, 'is_group' | 'nicknames'> | null
): boolean {
  return Boolean(chat?.is_group && chat.nicknames?.[OFFICIAL_CHAT_KEY] === GUPSHUP_CHAT_VALUE);
}

export function isChatBroadcastMode(
  chat?: Pick<Chat, 'is_group' | 'nicknames'> | null
): boolean {
  return Boolean(chat?.is_group && chat.nicknames?.[BROADCAST_CHAT_KEY] === '1');
}

export function isChatAdmin(
  chat?: Pick<Chat, 'is_group' | 'admins'> | null,
  userId?: string | null
): boolean {
  if (!chat?.is_group || !userId) return false;
  return Boolean(chat.admins?.includes(userId));
}

export function canUserPostToChannel(
  chat?: Pick<Chat, 'is_group' | 'admins' | 'nicknames' | 'participants'> | null,
  userId?: string | null,
  usersById?: Record<string, { is_verified?: boolean; badges?: string[] }> | null
): boolean {
  if (isOfficialUpdatesThread(chat, usersById)) {
    return Boolean(userId && chat?.admins?.includes(userId));
  }
  if (!isChatBroadcastMode(chat)) return true;
  return isChatAdmin(chat, userId);
}

export function isChannelCommentMessage(msg?: {
  reply_to_id?: string | null;
  media_meta?: Record<string, any> | null;
} | null): boolean {
  return Boolean(msg?.media_meta?.isChannelComment && msg?.reply_to_id);
}

export function getUserVerificationTier(
  user?: { is_verified?: boolean; badges?: string[] } | null
): VerificationTier {
  if (!user) return 'none';
  if (
    Array.isArray(user.badges) &&
    (user.badges.includes(GUPSHUP_BADGE_MARKER) ||
      user.badges.includes('Tashan Official') ||
      user.badges.includes(LEGACY_GUPSHUP_BADGE_MARKER))
  ) {
    return 'gupshup';
  }
  if (Array.isArray(user.badges) && user.badges.includes(OFFICIAL_BADGE_MARKER)) {
    return 'official';
  }
  if (user.is_verified) {
    return 'verified';
  }
  return 'none';
}

export function getChatVerificationTier(
  chat: Pick<Chat, 'is_group' | 'participants' | 'nicknames'>,
  usersById: Record<string, UserProfile>,
  currentUserId?: string
): VerificationTier {
  if (chat.is_group) {
    const channelVal = chat.nicknames?.[OFFICIAL_CHAT_KEY];
    if (channelVal === GUPSHUP_CHAT_VALUE) return 'gupshup';
    return channelVal === '1' ? 'official' : 'none';
  }
  const otherId = chat.participants.find((id) => id !== currentUserId) || '';
  return getUserVerificationTier(otherId ? usersById[otherId] : null);
}

interface VerificationBadgeProps {
  tier: VerificationTier;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showLabel?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', string> = {
  xs: 'w-3.5 h-3.5',
  sm: 'w-4 h-4',
  md: 'w-[18px] h-[18px]',
  lg: 'w-5 h-5',
};

export function VerificationBadge({
  tier,
  size = 'sm',
  showLabel = false,
  className = '',
}: VerificationBadgeProps) {
  const uid = React.useId().replace(/:/g, '');

  if (tier === 'none') return null;

  const iconSize = SIZE_CLASSES[size];
  const emeraldGradId = `gupshupOfficialEmerald_${uid}`;
  const brandGradId = `gupshupBrandSeal_${uid}`;

  if (tier === 'gupshup') {
    return (
      <span
        title="Tashaan Official"
        aria-label="Tashaan Official"
        className={`inline-flex items-center shrink-0 align-middle ${className}`}
      >
        <svg
          viewBox="0 0 24 24"
          className={`${iconSize} shrink-0 drop-shadow-[0_0_5px_rgba(168,85,247,0.5)]`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={brandGradId} x1="15%" y1="10%" x2="88%" y2="92%">
              <stop offset="0%" stopColor="#F0ABFC" />
              <stop offset="42%" stopColor="#A855F7" />
              <stop offset="100%" stopColor="#4F46E5" />
            </linearGradient>
          </defs>
          {/* Precision 8-lobe scalloped verification seal */}
          <path
            fill={`url(#${brandGradId})`}
            d="M8.71 4.05A3.6 3.6 0 0 1 15.29 4.05A3.6 3.6 0 0 1 19.95 8.71A3.6 3.6 0 0 1 19.95 15.29A3.6 3.6 0 0 1 15.29 19.95A3.6 3.6 0 0 1 8.71 19.95A3.6 3.6 0 0 1 4.05 15.29A3.6 3.6 0 0 1 4.05 8.71A3.6 3.6 0 0 1 8.71 4.05Z"
          />
          {/* Subtle inner metallic halo ring */}
          <circle
            cx="12"
            cy="12"
            r="7.35"
            fill="none"
            stroke="rgba(255,255,255,0.32)"
            strokeWidth="0.85"
          />
          {/* Crisp classic verification tick */}
          <path
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.35"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.6 12.15l2.25 2.25 4.65-4.9"
          />
        </svg>
      </span>
    );
  }

  if (tier === 'official') {
    return (
      <span
        title="Official Main Channel"
        aria-label="Official Main Channel"
        className={`inline-flex items-center gap-1 shrink-0 align-middle ${className}`}
      >
        <svg
          viewBox="0 0 24 24"
          className={`${iconSize} shrink-0 drop-shadow-[0_0_5px_rgba(16,185,129,0.45)]`}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={emeraldGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#6EE7B7" />
              <stop offset="50%" stopColor="#10B981" />
              <stop offset="100%" stopColor="#047857" />
            </linearGradient>
          </defs>
          <path
            fill={`url(#${emeraldGradId})`}
            d="M12 1.75L4 5v5.75c0 5.3 3.42 10.15 8 11.5 4.58-1.35 8-6.2 8-11.5V5l-8-3.25z"
          />
          <path
            fill="none"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="0.95"
            d="M12 2.95L5.15 5.7v5.05c0 4.62 2.97 8.85 6.85 10.08 3.88-1.23 6.85-5.46 6.85-10.08V5.7L12 2.95z"
          />
          <path
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.5 12.15l2.25 2.25 4.85-5.05"
          />
        </svg>
        {showLabel && (
          <span className="text-[11px] font-bold text-emerald-300 tracking-tight whitespace-nowrap">
            Official
          </span>
        )}
      </span>
    );
  }

  return (
    <span
      title="Verified account"
      aria-label="Verified account"
      className={`inline-flex items-center gap-1 shrink-0 align-middle ${className}`}
    >
      <BadgeCheck className={`${iconSize} text-sky-400 shrink-0`} />
      {showLabel && (
        <span className="text-[11px] font-semibold text-sky-300 tracking-tight whitespace-nowrap">
          Verified
        </span>
      )}
    </span>
  );
}
