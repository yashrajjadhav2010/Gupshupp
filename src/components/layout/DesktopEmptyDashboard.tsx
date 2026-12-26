import React, { useMemo } from 'react';
import {
  Cake,
  Camera,
  Compass,
  Flame,
  Gift,
  Keyboard,
  Lock,
  MessageSquarePlus,
  Tv,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  getBirthdayStatus,
  getVisibleBirthdayFriends,
  openBirthdayPromptModal,
  openBirthdayWishComposer,
} from '../../lib/birthdays';
import { getFollowingIdSet } from '../../lib/privacy';
import { getUserAvatarFallback } from '../../services/avatarService';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface DesktopEmptyDashboardProps {
  onNewChat: () => void;
  onNewGroup: () => void;
  onNewBlink: () => void;
  onNewSpark: () => void;
  onOpenWatchParty: () => void;
  onOpenInviteFriends?: () => void;
  onOpenShortcuts: () => void;
}

export function DesktopEmptyDashboard({
  onNewChat,
  onNewGroup,
  onNewBlink,
  onNewSpark,
  onOpenWatchParty,
  onOpenInviteFriends,
  onOpenShortcuts,
}: DesktopEmptyDashboardProps) {
  const {
    currentUser,
    users,
    follows,
    chats,
    isUserOnline,
    openOrCreateDirectChat,
    setActiveTab,
  } = useApp();

  const followingIds = useMemo(
    () => getFollowingIdSet(follows, currentUser?.id),
    [follows, currentUser?.id]
  );

  const myBirthdayStatus = useMemo(
    () => getBirthdayStatus(currentUser?.vault_settings?.birthday?.date),
    [currentUser?.vault_settings?.birthday?.date]
  );

  const birthdayFriends = useMemo(
    () =>
      getVisibleBirthdayFriends(users, currentUser?.id, followingIds, {
        maxDaysAhead: 7,
      }),
    [currentUser?.id, followingIds, users]
  );

  const onlineFriends = useMemo(
    () =>
      users.filter(
        (u) => u.id !== currentUser?.id && u.onboarding_completed && isUserOnline(u)
      ),
    [currentUser?.id, isUserOnline, users]
  );

  const unreadCount = useMemo(
    () =>
      chats.reduce((sum, c) => {
        if (!currentUser || c.deleted_by?.includes(currentUser.id)) return sum;
        return sum + (c.unread_counts?.[currentUser.id] || 0);
      }, 0),
    [chats, currentUser]
  );

  const groupCount = useMemo(
    () =>
      chats.filter(
        (c) => c.is_group && !c.deleted_by?.includes(currentUser?.id || '')
      ).length,
    [chats, currentUser?.id]
  );

  const quickActions = [
    {
      title: 'Start a Direct Chat',
      desc: 'Jump into real-time 1-on-1 messaging',
      icon: <MessageSquarePlus className="w-5 h-5 text-violet-400" />,
      onClick: onNewChat,
    },
    {
      title: 'Create Group Room',
      desc: 'Add friends, nicknames & live themes',
      icon: <Users className="w-5 h-5 text-fuchsia-400" />,
      onClick: onNewGroup,
    },
    {
      title: 'Drop a 24h Blink',
      desc: 'Share a photo or gradient mood story',
      icon: <Camera className="w-5 h-5 text-pink-400" />,
      onClick: onNewBlink,
    },
    {
      title: 'Post a Spark',
      desc: 'Publish to the full-screen Spark feed',
      icon: <Flame className="w-5 h-5 text-amber-400" />,
      onClick: onNewSpark,
    },
  ];

  return (
    <div className="hidden md:flex flex-1 h-full flex-col items-center justify-center bg-[#08090f] p-8 overflow-y-auto relative">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-1/4 left-1/3 w-72 h-72 rounded-full bg-violet-600/10 blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 w-72 h-72 rounded-full bg-fuchsia-600/10 blur-[120px]" />
      </div>

      <div className="relative z-10 w-full max-w-2xl space-y-6">
        {/* Hero */}
        <div className="text-center space-y-2.5">
          <img
            src="/assets/aistudio/tashan_icon_transparent_47183a69.png"
            alt="Tashaan"
            className="w-16 h-16 mx-auto object-contain drop-shadow-[0_6px_18px_rgba(217,70,239,0.3)] mb-1"
          />
          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            Welcome back, {currentUser?.display_name || 'Friend'}
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-zinc-400">
            {currentUser?.vibe && (
              <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-zinc-200 font-medium">
                {currentUser.vibe}
              </span>
            )}
            <span>Select a conversation on the left or kick off a new moment below.</span>
            {!currentUser?.vault_settings?.birthday?.date && (
              <button
                type="button"
                onClick={openBirthdayPromptModal}
                className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold transition-colors"
              >
                <Cake className="w-3.5 h-3.5" />
                <span>Add birthday</span>
              </button>
            )}
          </div>
        </div>

        {/* Own Birthday Banner */}
        {myBirthdayStatus?.isToday && (
          <div className="rounded-2xl bg-gradient-to-r from-amber-500/20 via-fuchsia-600/20 to-violet-600/20 border border-amber-400/35 px-4 py-3.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-fuchsia-500 flex items-center justify-center shrink-0 text-zinc-950 shadow-lg shadow-amber-500/20">
                <Cake className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white truncate">
                  Happy Birthday, {currentUser?.display_name?.split(' ')[0] || 'Friend'}!
                </div>
                <div className="text-xs text-amber-200/90 truncate">
                  {myBirthdayStatus.zodiac.emoji} {myBirthdayStatus.zodiac.name} · Celebrate with your circle today
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onNewBlink}
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-fuchsia-500 text-zinc-950 text-xs font-extrabold whitespace-nowrap shrink-0 hover:brightness-110 transition-all"
            >
              Drop a Birthday Blink
            </button>
          </div>
        )}

        {/* Unread & Group Counters + Online Friends */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-[#11121A] border border-white/10 ring-1 ring-inset ring-white/[0.04] p-4">
            <div className="text-xs text-zinc-400">Unread Messages</div>
            <div className="text-2xl font-extrabold text-white mt-1 font-mono-num">
              {unreadCount}
            </div>
          </div>
          <div className="rounded-2xl bg-[#11121A] border border-white/10 ring-1 ring-inset ring-white/[0.04] p-4">
            <div className="text-xs text-zinc-400">Active Groups</div>
            <div className="text-2xl font-extrabold text-white mt-1 font-mono-num">
              {groupCount}
            </div>
          </div>
          <div className="rounded-2xl bg-[#11121A] border border-white/10 ring-1 ring-inset ring-white/[0.04] p-4">
            <div className="text-xs text-zinc-400">Friends Online</div>
            <div className="text-2xl font-extrabold text-emerald-400 mt-1 font-mono-num">
              {onlineFriends.length}
            </div>
          </div>
        </div>

        {/* Birthdays & Celebrations */}
        {(birthdayFriends.today.length > 0 || birthdayFriends.upcoming.length > 0) && (
          <div className="rounded-2xl bg-[#11121A] border border-amber-400/25 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-200 inline-flex items-center gap-1.5">
                <Cake className="w-3.5 h-3.5 text-amber-400" />
                <span>Birthdays &amp; Celebrations</span>
              </span>
              {birthdayFriends.today.length > 0 && (
                <span className="text-[11px] font-semibold text-fuchsia-300 font-mono-num">
                  {birthdayFriends.today.length} today
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {birthdayFriends.today.map((entry) => (
                <div
                  key={`bday_today_${entry.user.id}`}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-gradient-to-r from-amber-500/12 to-fuchsia-500/10 border border-amber-400/25"
                >
                  <button
                    type="button"
                    onClick={() => openOrCreateDirectChat(entry.user.id)}
                    className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                  >
                    <img
                      src={entry.user.avatar_url || getUserAvatarFallback(entry.user.handle)}
                      alt={entry.user.display_name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border-2 border-amber-400 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                        <span className="truncate">{entry.user.display_name}</span>
                        <VerificationBadge tier={getUserVerificationTier(entry.user)} size="xs" />
                      </div>
                      <div className="text-[11px] text-amber-200/90 truncate">
                        Today · {entry.status.zodiac.emoji} {entry.status.zodiac.name}
                        {entry.settings.showYear ? ` · Turning ${entry.status.turningAge}` : ''}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => openBirthdayWishComposer(entry.user.id)}
                    className="min-h-[34px] px-3 rounded-xl bg-gradient-to-r from-amber-400 to-fuchsia-500 text-zinc-950 text-[11px] font-extrabold whitespace-nowrap shrink-0 hover:brightness-110 transition-all"
                  >
                    Send Card
                  </button>
                </div>
              ))}
              {birthdayFriends.upcoming.slice(0, 4).map((entry) => (
                <button
                  key={`bday_up_${entry.user.id}`}
                  type="button"
                  onClick={() => openOrCreateDirectChat(entry.user.id)}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/10 text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={entry.user.avatar_url || getUserAvatarFallback(entry.user.handle)}
                      alt={entry.user.display_name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                        <span className="truncate">{entry.user.display_name}</span>
                        <VerificationBadge tier={getUserVerificationTier(entry.user)} size="xs" />
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {entry.status.formattedShort} · {entry.status.zodiac.emoji} {entry.status.zodiac.name}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-bold text-amber-300 font-mono-num shrink-0">
                    {entry.status.isTomorrow ? 'Tomorrow' : `${entry.status.daysUntil}d`}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Online Friends Strip */}
        <div className="rounded-2xl bg-[#11121A] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-zinc-300">Online Right Now</span>
            <button
              type="button"
              onClick={() => setActiveTab('explore')}
              className="text-xs text-fuchsia-400 hover:text-fuchsia-300 font-semibold flex items-center gap-1"
            >
              <Compass className="w-3.5 h-3.5" />
              <span>Find people</span>
            </button>
          </div>
          {onlineFriends.length === 0 ? (
            <p className="text-xs text-zinc-500">
              No friends are online right now — send a message or explore new people.
            </p>
          ) : (
            <div className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1">
              {onlineFriends.slice(0, 10).map((friend) => (
                <button
                  key={friend.id}
                  type="button"
                  onClick={() => openOrCreateDirectChat(friend.id)}
                  className="flex flex-col items-center gap-1.5 shrink-0 group"
                >
                  <div className="relative">
                    <img
                      src={friend.avatar_url || getUserAvatarFallback(friend.handle)}
                      alt={friend.display_name}
                      referrerPolicy="no-referrer"
                      className="w-11 h-11 rounded-full object-cover border border-white/10 group-hover:border-fuchsia-400 transition-colors"
                    />
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#22c55e] border-2 border-[#11121A] animate-pulse" />
                  </div>
                  <span className="text-[11px] text-zinc-300 max-w-[74px] truncate inline-flex items-center gap-0.5">
                    <span className="truncate">{friend.display_name.split(' ')[0]}</span>
                    <VerificationBadge tier={getUserVerificationTier(friend)} size="xs" />
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 4 Quick Action Cards */}
        <div className="grid grid-cols-2 gap-3">
          {quickActions.map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={card.onClick}
              className="text-left p-4 rounded-2xl bg-[#11121A] hover:bg-[#151721] border border-white/10 hover:border-violet-500/40 transition-all group"
            >
              <div className="w-10 h-10 rounded-xl bg-white/[0.04] flex items-center justify-center mb-3 group-hover:scale-105 transition-transform">
                {card.icon}
              </div>
              <div className="text-sm font-bold text-white">{card.title}</div>
              <div className="text-xs text-zinc-400 mt-0.5">{card.desc}</div>
            </button>
          ))}
        </div>

        {/* Watch Party Feature Banner */}
        <button
          type="button"
          onClick={onOpenWatchParty}
          className="w-full p-4 rounded-2xl bg-gradient-to-r from-violet-950/60 via-[#11121A] to-fuchsia-950/50 border border-fuchsia-500/30 hover:border-fuchsia-400/55 flex items-center justify-between gap-4 text-left transition-all group"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center shrink-0 shadow-lg shadow-fuchsia-950/40">
              <Tv className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-white">Tashaan Watch Party</div>
              <div className="text-xs text-zinc-400 truncate">
                Watch YouTube videos in real-time sync with live chat &amp; reactions
              </div>
            </div>
          </div>
          <span className="px-3.5 py-2 rounded-xl bg-white/10 group-hover:bg-fuchsia-600 text-xs font-bold text-white shrink-0 transition-colors">
            Launch ⌘5
          </span>
        </button>

        {/* Share & Earn Profile Ring Invite Banner */}
        {onOpenInviteFriends && (
          <button
            type="button"
            onClick={onOpenInviteFriends}
            className="w-full p-4 rounded-2xl bg-gradient-to-r from-amber-500/12 via-[#11121A] to-fuchsia-600/12 border border-amber-400/30 hover:border-amber-300/55 flex items-center justify-between gap-4 text-left transition-all group"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 to-fuchsia-600 flex items-center justify-center shrink-0 shadow-lg shadow-amber-950/30">
                <Gift className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-white">
                  Invite Friends · Unlock the Starlight Ring
                </div>
                <div className="text-xs text-zinc-400 truncate">
                  Share your Tashaan invite link — both of you earn the Starlight Invite Ring &amp; +150 XP
                </div>
              </div>
            </div>
            <span className="px-3.5 py-2 rounded-xl bg-amber-500/20 group-hover:bg-amber-500 text-amber-200 group-hover:text-zinc-950 text-xs font-extrabold shrink-0 transition-colors">
              Invite
            </span>
          </button>
        )}

        {/* Keyboard Shortcut Hints */}
        <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-zinc-500 pt-1">
          <span className="inline-flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-300 font-mono-num">
              ⌘K
            </kbd>
            Search & Secret Vault
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-zinc-300 font-mono-num">
              ⌘\
            </kbd>
            Toggle Sidebar
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5 text-zinc-400" />
            Type Vault code in Search
          </span>
          <button
            type="button"
            onClick={onOpenShortcuts}
            className="inline-flex items-center gap-1 text-fuchsia-400 hover:text-fuchsia-300"
          >
            <Keyboard className="w-3.5 h-3.5" />
            <span>All Shortcuts (?)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
