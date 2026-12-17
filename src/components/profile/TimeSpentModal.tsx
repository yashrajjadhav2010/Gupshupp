import React, { useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  Clock,
  Heart,
  MessageCircle,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { parseSparkCommentBody } from '../../lib/commentMeta';
import {
  ensureSeedScreenTimeForPreview,
  formatDurationSeconds,
  getWeeklyScreenTime,
} from '../../lib/safetyFilters';
import { canViewerSeeSpark, getSparkSummaryText } from '../../lib/sparkContent';
import { getFollowingIdSet } from '../../lib/privacy';
import { getUserAvatarFallback } from '../../services/avatarService';
import { SparkVisualCard } from '../sparks/SparkVisualCard';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface TimeSpentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
}

const BREAK_OPTIONS: { value: 0 | 10 | 20 | 30 | 60; label: string }[] = [
  { value: 0, label: 'Off' },
  { value: 10, label: '10m' },
  { value: 20, label: '20m' },
  { value: 30, label: '30m' },
  { value: 60, label: '60m' },
];

export function TimeSpentModal({ isOpen, onClose, onViewProfile }: TimeSpentModalProps) {
  const {
    isPreviewMode,
    currentUser,
    usersById,
    follows,
    sparks,
    sparkCommentsBySpark,
    toggleFavoriteUser,
    setBreakReminderMinutes,
  } = useApp();
  const [activityTab, setActivityTab] = useState<'favorites' | 'likes' | 'comments'>('favorites');

  const weeklyStats = useMemo(() => {
    if (!currentUser || !isOpen) return null;
    if (isPreviewMode) {
      ensureSeedScreenTimeForPreview(currentUser.id);
    }
    return getWeeklyScreenTime(currentUser.id);
  }, [currentUser, isOpen, isPreviewMode]);

  const favoriteUsers = useMemo(() => {
    const ids = currentUser?.vault_settings?.favoriteUserIds || [];
    return ids.map((id) => usersById[id]).filter(Boolean);
  }, [currentUser?.vault_settings?.favoriteUserIds, usersById]);

  const followingIds = useMemo(
    () => getFollowingIdSet(follows, currentUser?.id),
    [follows, currentUser?.id]
  );

  const likedSparks = useMemo(() => {
    if (!currentUser) return [];
    return sparks.filter(
      (s) =>
        s.likes.includes(currentUser.id) &&
        canViewerSeeSpark(s, currentUser.id, usersById[s.author_id], followingIds, usersById)
    );
  }, [currentUser, followingIds, sparks, usersById]);

  const myComments = useMemo(() => {
    if (!currentUser) return [];
    const items: {
      id: string;
      sparkId: string;
      sparkAuthorHandle: string;
      text: string;
      createdAt: string;
    }[] = [];
    for (const [sparkId, list] of Object.entries(sparkCommentsBySpark)) {
      const spark = sparks.find((s) => s.id === sparkId);
      if (
        spark &&
        !canViewerSeeSpark(spark, currentUser.id, usersById[spark.author_id], followingIds, usersById)
      ) {
        continue;
      }
      const authorHandle = spark ? usersById[spark.author_id]?.handle || 'creator' : 'creator';
      for (const c of list) {
        if (c.author_id === currentUser.id) {
          const parsed = parseSparkCommentBody(c.text);
          items.push({
            id: c.id,
            sparkId,
            sparkAuthorHandle: authorHandle,
            text: parsed.text,
            createdAt: c.created_at,
          });
        }
      }
    }
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [currentUser, followingIds, sparkCommentsBySpark, sparks, usersById]);

  if (!isOpen || !currentUser || !weeklyStats) return null;

  const breakMinutes = (currentUser.vault_settings?.breakReminderMinutes ?? 0) as
    | 0
    | 10
    | 20
    | 30
    | 60;
  const maxDaySec = Math.max(60, ...weeklyStats.days.map((d) => d.seconds));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col max-h-[88dvh] shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-2.5 shrink-0" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Activity className="w-4 h-4 text-fuchsia-400" />
            <span>Your Activity & Time Spent</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close activity"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-3.5 space-y-4">
          {/* Today & Daily Average Hero Metrics */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3.5 rounded-2xl bg-[#0c0e14] border border-white/10">
              <div className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-fuchsia-400" />
                <span>Today</span>
              </div>
              <div className="text-xl font-extrabold text-white font-mono-num mt-1">
                {formatDurationSeconds(weeklyStats.todaySeconds)}
              </div>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#0c0e14] border border-white/10">
              <div className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                <span>7-Day Average</span>
              </div>
              <div className="text-xl font-extrabold text-white font-mono-num mt-1">
                {formatDurationSeconds(weeklyStats.dailyAverageSeconds)}
              </div>
            </div>
          </div>

          {/* 7-Day Usage Bar Chart */}
          <div className="p-3.5 rounded-2xl bg-[#0c0e14] border border-white/10 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-zinc-300">
              <span>Last 7 Days</span>
              <span className="text-[11px] text-zinc-500 font-normal">Daily active time</span>
            </div>
            <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
              {weeklyStats.days.map((d) => {
                const heightPct = Math.max(8, Math.round((d.seconds / maxDaySec) * 100));
                return (
                  <div key={d.dateKey} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="text-[9px] font-mono-num text-zinc-400">
                      {d.seconds >= 60 ? `${Math.round(d.seconds / 60)}m` : d.seconds > 0 ? `${d.seconds}s` : '0m'}
                    </div>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-t-lg transition-all ${
                          d.isToday
                            ? 'bg-gradient-to-t from-violet-600 to-fuchsia-400'
                            : 'bg-white/15 hover:bg-violet-500/45'
                        }`}
                      />
                    </div>
                    <span
                      className={`text-[10px] font-semibold ${
                        d.isToday ? 'text-fuchsia-300 font-bold' : 'text-zinc-500'
                      }`}
                    >
                      {d.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Take a Break Reminder Setting */}
          <div className="p-3.5 rounded-2xl bg-[#0c0e14] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-emerald-400" />
                <div>
                  <div className="text-xs font-bold text-white">Take a Break Reminder</div>
                  <div className="text-[11px] text-zinc-400">
                    Gentle nudge after continuous browsing
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {BREAK_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => void setBreakReminderMinutes(opt.value)}
                  className={`min-h-[36px] rounded-xl text-[11px] font-bold border transition-colors ${
                    breakMinutes === opt.value
                      ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                      : 'bg-[#11121A] border-white/10 text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Your Activity History Tabs */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#0c0e14] border border-white/10">
              <button
                type="button"
                onClick={() => setActivityTab('favorites')}
                className={`min-h-[36px] rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                  activityTab === 'favorites'
                    ? 'bg-amber-500/20 text-amber-200'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Star className="w-3 h-3" />
                <span>Favorites ({favoriteUsers.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActivityTab('likes')}
                className={`min-h-[36px] rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                  activityTab === 'likes'
                    ? 'bg-rose-500/20 text-rose-200'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Heart className="w-3 h-3" />
                <span>Likes ({likedSparks.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActivityTab('comments')}
                className={`min-h-[36px] rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1 transition-colors ${
                  activityTab === 'comments'
                    ? 'bg-violet-500/20 text-violet-200'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <MessageCircle className="w-3 h-3" />
                <span>Comments ({myComments.length})</span>
              </button>
            </div>

            {activityTab === 'favorites' && (
              <div className="space-y-2">
                {favoriteUsers.length === 0 ? (
                  <div className="py-6 text-center text-xs text-zinc-500 rounded-2xl bg-[#0c0e14] border border-white/10">
                    Star creators on their profile to add them to Favorites.
                  </div>
                ) : (
                  favoriteUsers.map((u) => (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-2.5 p-2.5 rounded-2xl bg-[#0c0e14] border border-white/10"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (onViewProfile) {
                            onClose();
                            onViewProfile(u.id);
                          }
                        }}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                      >
                        <img
                          src={u.avatar_url || getUserAvatarFallback(u.handle)}
                          alt={u.display_name}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                            <span className="truncate">{u.display_name}</span>
                            <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">@{u.handle}</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleFavoriteUser(u.id)}
                        aria-label={`Remove ${u.handle} from Favorites`}
                        className="p-2 rounded-xl text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}

            {activityTab === 'likes' && (
              <div>
                {likedSparks.length === 0 ? (
                  <div className="py-6 text-center text-xs text-zinc-500 rounded-2xl bg-[#0c0e14] border border-white/10">
                    Sparks you like will appear here.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-1.5">
                    {likedSparks.map((s) => (
                      <div
                        key={s.id}
                        title={getSparkSummaryText(s)}
                        className="aspect-square rounded-xl overflow-hidden bg-[#0c0e14] border border-white/10"
                      >
                        <SparkVisualCard spark={s} variant="tile" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activityTab === 'comments' && (
              <div className="space-y-2">
                {myComments.length === 0 ? (
                  <div className="py-6 text-center text-xs text-zinc-500 rounded-2xl bg-[#0c0e14] border border-white/10">
                    Your recent Spark comments will show up here.
                  </div>
                ) : (
                  myComments.map((item) => (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl bg-[#0c0e14] border border-white/10 space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <span>On @{item.sparkAuthorHandle}&apos;s Spark</span>
                        <span className="font-mono-num">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-100 break-words">{item.text}</p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
