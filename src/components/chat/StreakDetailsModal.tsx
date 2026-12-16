import React, { useState } from 'react';
import { CheckCircle2, Clock, Flame, Hourglass, Shield, Trophy, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { Chat, UserProfile } from '../../types';
import { getUserAvatarFallback } from '../../services/avatarService';
import {
  canRescueStreakWithShield,
  formatStreakPromptText,
  getChatStreakStatus,
} from '../../services/streakService';

interface StreakDetailsModalProps {
  chat: Chat | null;
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
  usersById: Record<string, UserProfile>;
}

export function StreakDetailsModal({
  chat,
  isOpen,
  onClose,
  currentUserId,
  usersById,
}: StreakDetailsModalProps) {
  const { userRewards, useStreakShield } = useApp();
  const [shieldFeedback, setShieldFeedback] = useState<string | null>(null);
  const [applyingShield, setApplyingShield] = useState(false);

  if (!isOpen || !chat) return null;

  const status = getChatStreakStatus(chat, currentUserId);
  const promptText = formatStreakPromptText(status, chat, currentUserId, usersById);
  const milestone = status.tier.nextMilestone;
  const progressPct = Math.min(100, Math.round((status.count / Math.max(1, milestone)) * 100));
  const shieldOpportunity = canRescueStreakWithShield(chat);

  const otherId = !chat.is_group
    ? chat.participants.find((id) => id !== currentUserId) || ''
    : '';
  const chatName = chat.is_group
    ? chat.group_name || 'Group Chat'
    : chat.nicknames?.[otherId] || usersById[otherId]?.display_name || 'Friend';

  const handleUseShield = async () => {
    if (applyingShield) return;
    setApplyingShield(true);
    setShieldFeedback(null);
    try {
      const res = await useStreakShield(chat.id);
      if (res.ok) {
        setShieldFeedback(
          res.mode === 'rescue_missed'
            ? 'Missed day restored! Send a message today to lock in your next streak day.'
            : 'Streak Shield activated for today — your streak is protected!'
        );
      } else if (res.error) {
        setShieldFeedback(res.error);
      }
    } finally {
      setApplyingShield(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-sm bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl space-y-4 max-h-[88dvh] overflow-y-auto"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto" />

        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-white truncate">
              Daily Chat Streak
            </h3>
            <p className="text-xs text-zinc-400 truncate">with {chatName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close streak details"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Hero Flame Counter */}
        <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-5 text-center space-y-2 relative overflow-hidden">
          <div className="absolute inset-x-10 -bottom-6 h-16 bg-gradient-to-t from-orange-500/20 to-transparent blur-xl pointer-events-none" />
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500/20 via-rose-500/15 to-amber-500/20 border border-orange-400/30 mx-auto">
            <Flame
              className={`w-8 h-8 ${
                status.count > 0
                  ? `${status.tier.accentText} ${status.tier.glowClass}`
                  : 'text-zinc-500'
              }`}
            />
          </div>

          <div className="flex items-baseline justify-center gap-1.5">
            <span className="text-4xl font-extrabold text-white font-mono-num">
              {status.count}
            </span>
            <span className="text-sm font-semibold text-zinc-400">
              {status.count === 1 ? 'day' : 'days'}
            </span>
          </div>

          <div className="flex items-center justify-center gap-2 text-xs text-zinc-400">
            <span className={status.count > 0 ? status.tier.accentText : 'text-zinc-400'}>
              {status.count > 0 ? status.tier.label : 'Unlit'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-mono-num">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              Best {status.bestCount}d
            </span>
          </div>

          <p className="text-xs text-zinc-300 pt-1 leading-relaxed">{promptText}</p>
        </div>

        {/* Streak Shield Inventory & Rescue */}
        <div className="rounded-2xl bg-sky-500/10 border border-sky-400/25 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Shield className="w-4 h-4 text-sky-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">Streak Shields</div>
                <div className="text-[11px] text-zinc-300 font-mono-num">
                  {userRewards.streakShields} available · Earned via Game Lounge &amp; milestones
                </div>
              </div>
            </div>
          </div>

          {shieldOpportunity && (
            <button
              type="button"
              disabled={applyingShield || userRewards.streakShields <= 0}
              onClick={() => void handleUseShield()}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-zinc-950 text-xs font-extrabold transition-colors"
            >
              {applyingShield
                ? 'Activating Shield...'
                : shieldOpportunity === 'rescue_missed'
                ? 'Rescue Missed Streak (Use 1 Shield)'
                : 'Protect Today’s Streak (Use 1 Shield)'}
            </button>
          )}

          {shieldFeedback && (
            <div className="text-[11px] text-sky-200 leading-snug">{shieldFeedback}</div>
          )}
        </div>

        {/* Next Milestone Progress */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Next milestone</span>
            <span className="font-mono-num font-bold text-amber-300">
              {status.count} / {milestone} days
            </span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-orange-500 via-amber-400 to-fuchsia-500 transition-all duration-500"
              style={{ width: `${Math.max(status.count > 0 ? 6 : 0, progressPct)}%` }}
            />
          </div>
        </div>

        {/* Today's Check-in Participants */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-zinc-300">Today&apos;s Activity</span>
            <span className="text-zinc-400 font-mono-num flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {status.timeRemainingLabel}
            </span>
          </div>

          <div className="space-y-1.5 max-h-40 overflow-y-auto">
            {chat.participants.slice(0, 6).map((pid) => {
              const user = usersById[pid];
              if (!user) return null;
              const doneToday = status.chattedTodayIds.includes(pid);
              return (
                <div
                  key={pid}
                  className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[#0c0e14] border border-white/5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={user.avatar_url || getUserAvatarFallback(user.handle)}
                      alt={user.display_name}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                    <span className="text-xs font-semibold text-white truncate">
                      {pid === currentUserId ? 'You' : user.display_name}
                    </span>
                  </div>
                  {doneToday ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 shrink-0">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Chatted
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300/90 shrink-0">
                      <Hourglass className="w-3 h-3" />
                      Waiting
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] text-zinc-500 text-center leading-relaxed">
          Send at least one message each day to grow your streak before midnight.
        </p>
      </div>
    </div>
  );
}
