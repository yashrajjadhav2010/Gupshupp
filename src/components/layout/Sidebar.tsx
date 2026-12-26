import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Cake,
  Edit,
  Flame,
  Gift,
  Hourglass,
  Inbox,
  Lock,
  Megaphone,
  MoreVertical,
  Phone,
  Pin,
  Search,
  ShieldCheck,
  Timer,
  Trash2,
  Tv,
  Undo2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useCall } from '../../contexts/CallContext';
import { useWatchParty } from '../../contexts/WatchPartyContext';
import { getVisibleBirthdayFriends, openBirthdayWishComposer } from '../../lib/birthdays';
import { getFollowingIdSet } from '../../lib/privacy';
import { ChatFilterTab } from '../../types';
import { getGroupAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';
import { getChatStreakStatus } from '../../services/streakService';
import { verifyPinOrSecretCode } from '../../services/vaultCrypto';
import { BlinkFeed } from '../blinks/BlinkFeed';
import {
  getChatVerificationTier,
  getUserVerificationTier,
  isChatBroadcastMode,
  isOfficialUpdatesThread,
  VerificationBadge,
} from '../common/VerificationBadge';
import { formatOfficialInboxDate } from '../../lib/officialAlerts';
import {
  formatDisappearingDuration,
  getChatDisappearingSeconds,
} from '../../lib/disappearingMessages';
import { getAvatarFrameRingClass } from '../../lib/rewards';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface SidebarProps {
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  onOpenNewChat: () => void;
  onOpenNewGroup: () => void;
  onOpenRequests: () => void;
  onOpenNotifications: () => void;
  onOpenCallHistory: () => void;
  onOpenBlinkCreator: () => void;
  onOpenBlinkViewer: (authorId: string) => void;
  onOpenLockedVault: (alreadyVerified?: boolean, targetChatId?: string) => void;
  onOpenInviteFriends?: () => void;
  canOpenAdminPanel?: boolean;
  onOpenAdminPanel?: () => void;
  onOpenOfficialAlert?: () => void;
}

function formatChatTime(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export function Sidebar({
  searchInputRef,
  onOpenNewChat,
  onOpenNewGroup,
  onOpenRequests,
  onOpenNotifications,
  onOpenCallHistory,
  onOpenBlinkCreator,
  onOpenBlinkViewer,
  onOpenLockedVault,
  onOpenInviteFriends,
  canOpenAdminPanel = false,
  onOpenAdminPanel,
  onOpenOfficialAlert,
}: SidebarProps) {
  const {
    currentUser,
    users,
    usersById,
    follows,
    chats,
    activeChatId,
    setActiveChatId,
    chatFilter,
    setChatFilter,
    messageRequests,
    notifications,
    isUserOnline,
    typingByChat,
    deleteChatWithUndo,
    pendingDeleteChat,
    undoDeleteChat,
    sidebarCollapsed,
    setActiveTab,
    vaultUnlocked,
  } = useApp();
  const { missedCallsCount } = useCall();
  const { activeRoom: activeWatchRoom, publicRooms: publicWatchRooms } = useWatchParty();

  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [vaultTriggered, setVaultTriggered] = useState(false);
  const [swipedChatId, setSwipedChatId] = useState<string | null>(null);
  const [headerMenuOpen, setHeaderMenuOpen] = useState(false);
  const headerMenuRef = useRef<HTMLDivElement | null>(null);
  const touchStartX = useRef<number>(0);
  const vaultCheckTimerRef = useRef<number | null>(null);
  const latestSearchRef = useRef('');

  useEffect(() => {
    return () => {
      if (vaultCheckTimerRef.current !== null) {
        window.clearTimeout(vaultCheckTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!headerMenuOpen) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (headerMenuRef.current && !headerMenuRef.current.contains(e.target as Node)) {
        setHeaderMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHeaderMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [headerMenuOpen]);

  const pendingIncomingRequests = useMemo(
    () =>
      messageRequests.filter(
        (r) => r.recipient_id === currentUser?.id && r.status === 'pending'
      ),
    [currentUser?.id, messageRequests]
  );
  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.is_read).length,
    [notifications]
  );
  const [visibleChatLimit, setVisibleChatLimit] = useState(50);

  const handleSearchChange = (val: string) => {
    setSearchQuery(val);
    latestSearchRef.current = val;
    if (vaultCheckTimerRef.current !== null) {
      window.clearTimeout(vaultCheckTimerRef.current);
      vaultCheckTimerRef.current = null;
    }

    const trimmed = val.trim();
    if (!currentUser || !currentUser.vault_pin_hash || trimmed.length < 2 || trimmed.length > 32) {
      setVaultTriggered(false);
      return;
    }

    const pinHash = currentUser.vault_pin_hash;
    vaultCheckTimerRef.current = window.setTimeout(async () => {
      const isCode = await verifyPinOrSecretCode(val, pinHash);
      if (latestSearchRef.current === val) {
        setVaultTriggered(isCode);
      }
    }, 90);
  };

  const lockedChatsCount = useMemo(() => {
    if (!currentUser) return 0;
    return chats.filter(
      (c) =>
        c.locked_by?.includes(currentUser.id) && !c.deleted_by?.includes(currentUser.id)
    ).length;
  }, [chats, currentUser]);

  const restrictedSet = useMemo(
    () => new Set(currentUser?.vault_settings?.restrictedUserIds || []),
    [currentUser?.vault_settings?.restrictedUserIds]
  );

  const todayBirthdays = useMemo(() => {
    if (!currentUser) return [];
    const followingIds = getFollowingIdSet(follows, currentUser.id);
    return getVisibleBirthdayFriends(users, currentUser.id, followingIds).today;
  }, [currentUser, follows, users]);

  const filteredChats = useMemo(() => {
    if (!currentUser) return [];
    const q = deferredSearchQuery.trim().toLowerCase();

    return chats
      .filter((c) => {
        if (c.deleted_by?.includes(currentUser.id)) return false;
        const isLocked = c.locked_by?.includes(currentUser.id);
        if (isLocked && (currentUser.vault_settings?.hideLockedChats ?? true)) {
          return false;
        }
        if (chatFilter === 'Unread' && (c.unread_counts?.[currentUser.id] || 0) === 0) {
          return false;
        }
        if (chatFilter === 'Streaks' && getChatStreakStatus(c, currentUser.id).count <= 0) {
          return false;
        }
        if (chatFilter === 'Groups' && !c.is_group) return false;
        if (chatFilter === 'Pinned' && !c.pinned_by?.includes(currentUser.id)) return false;

        if (!q || vaultTriggered) return true;
        if (c.is_group) {
          return (c.group_name || '').toLowerCase().includes(q);
        }
        const otherId = c.participants.find((id) => id !== currentUser.id) || '';
        const other = usersById[otherId];
        const nick = c.nicknames?.[otherId] || '';
        return (
          (other?.display_name || '').toLowerCase().includes(q) ||
          (other?.handle || '').toLowerCase().includes(q) ||
          nick.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aPin = a.pinned_by?.includes(currentUser.id) ? 1 : 0;
        const bPin = b.pinned_by?.includes(currentUser.id) ? 1 : 0;
        if (aPin !== bPin) return bPin - aPin;
        return (
          new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
        );
      });
  }, [chats, chatFilter, currentUser, deferredSearchQuery, usersById, vaultTriggered]);

  if (sidebarCollapsed) return null;

  const filterTabs: ChatFilterTab[] = ['All', 'Unread', 'Streaks', 'Groups', 'Pinned'];

  return (
    <section
      className={`w-full md:w-[360px] lg:w-[390px] shrink-0 h-full bg-[#09090b] border-r border-white/10 flex flex-col overflow-hidden ${
        activeChatId ? 'hidden md:flex' : 'flex'
      }`}
    >
      {/* Top Header */}
      <div className="relative z-30 px-3 sm:px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            aria-label="Open profile"
            className="md:hidden shrink-0 active:scale-95 transition-transform"
          >
            <img
              src={
                currentUser?.avatar_url ||
                getUserAvatarFallback(currentUser?.handle || 'tashaan')
              }
              alt="Profile"
              referrerPolicy="no-referrer"
              className={`w-9 h-9 rounded-full object-cover ${
                getAvatarFrameRingClass(currentUser?.vault_settings?.rewards?.equippedFrame) ||
                'border border-white/15'
              }`}
            />
          </button>
          <h1 className="text-xl font-extrabold tracking-tight text-white whitespace-nowrap">
            Chats
          </h1>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('watch')}
            title="Tashaan Watch Party"
            aria-label="Open Watch Party"
            className="relative w-9 h-9 sm:w-[38px] sm:h-[38px] flex items-center justify-center rounded-xl bg-white/[0.05] hover:bg-fuchsia-500/15 text-zinc-300 hover:text-fuchsia-300 active:scale-95 transition-all"
          >
            <Tv className="w-4 h-4" />
            {(activeWatchRoom || publicWatchRooms.length > 0) && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-fuchsia-400 animate-pulse" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenCallHistory}
            title="Voice Calls & History"
            aria-label="Voice Calls & History"
            className="relative w-9 h-9 sm:w-[38px] sm:h-[38px] flex items-center justify-center rounded-xl bg-white/[0.05] hover:bg-emerald-500/15 text-zinc-300 hover:text-emerald-300 active:scale-95 transition-all"
          >
            <Phone className="w-4 h-4" />
            {missedCallsCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>
          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label="Notifications"
            className="md:hidden relative w-9 h-9 flex items-center justify-center rounded-xl bg-white/[0.05] hover:bg-white/10 text-zinc-300 active:scale-95 transition-all"
          >
            <Bell className="w-4 h-4" />
            {unreadNotifs > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
            )}
          </button>

          {/* More Chat Tools Menu (Vault, New Group, Admin, Official Alert, Install) */}
          <div className="relative" ref={headerMenuRef}>
            <button
              type="button"
              onClick={() => setHeaderMenuOpen((v) => !v)}
              title="More chat options"
              aria-label="More chat options"
              aria-expanded={headerMenuOpen}
              aria-haspopup="menu"
              className={`relative w-9 h-9 sm:w-[38px] sm:h-[38px] flex items-center justify-center rounded-xl border active:scale-95 transition-all ${
                headerMenuOpen
                  ? 'bg-white/12 border-white/20 text-white'
                  : 'bg-white/[0.05] border-transparent hover:bg-white/10 text-zinc-300'
              }`}
            >
              <MoreVertical className="w-4 h-4" />
              {lockedChatsCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-amber-400" />
              )}
            </button>

            {headerMenuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-2 w-56 rounded-2xl bg-[#11121A]/98 backdrop-blur-xl border border-white/15 shadow-2xl p-1.5 space-y-0.5 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    onOpenNewGroup();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-white/[0.07] transition-colors"
                >
                  <Users className="w-4 h-4 text-violet-400 shrink-0" />
                  <span>New Group Chat</span>
                </button>

                {onOpenInviteFriends && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setHeaderMenuOpen(false);
                      onOpenInviteFriends();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-amber-200 hover:bg-amber-500/10 transition-colors"
                  >
                    <Gift className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Invite Friends &amp; Rings</span>
                  </button>
                )}

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setHeaderMenuOpen(false);
                    onOpenLockedVault(false);
                  }}
                  className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-zinc-200 hover:bg-amber-500/10 transition-colors"
                >
                  <span className="flex items-center gap-2.5">
                    <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Secret Vault</span>
                  </span>
                  {lockedChatsCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 text-[10px] font-mono-num">
                      {lockedChatsCount}
                    </span>
                  )}
                </button>

                {getUserVerificationTier(currentUser) === 'gupshup' && onOpenOfficialAlert && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setHeaderMenuOpen(false);
                      onOpenOfficialAlert();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-emerald-200 hover:bg-emerald-500/15 transition-colors"
                  >
                    <Megaphone className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Send Official Alert</span>
                  </button>
                )}

                {canOpenAdminPanel && onOpenAdminPanel && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setHeaderMenuOpen(false);
                      onOpenAdminPanel();
                    }}
                    className="w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left text-xs font-semibold text-blue-200 hover:bg-blue-500/15 transition-colors"
                  >
                    <span className="flex items-center gap-2.5">
                      <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
                      <span>Admin Panel</span>
                    </span>
                    <span className="text-[10px] font-mono-num text-blue-400/80">OWNER</span>
                  </button>
                )}

                <PWAInstallButton variant="menu" onAction={() => setHeaderMenuOpen(false)} />
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenNewChat}
            title="New Message"
            aria-label="New Message"
            className="w-9 h-9 sm:w-[38px] sm:h-[38px] flex items-center justify-center rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white hover:opacity-95 active:scale-95 transition-all shadow-sm shadow-fuchsia-900/30"
          >
            <Edit className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Search Bar with Secret Vault detection */}
      <div className="px-4 pb-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search chats or Vault code..."
            className="w-full pl-10 pr-10 py-2.5 rounded-2xl bg-[#11121A] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setVaultTriggered(false);
              }}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-w-[32px] min-h-[32px] flex items-center justify-center text-zinc-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Secret Vault Reveal Card */}
        {vaultTriggered && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setVaultTriggered(false);
              onOpenLockedVault(true);
            }}
            className="mt-2 w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500/20 to-fuchsia-600/20 border border-amber-400/40 text-left hover:border-amber-300 transition-all"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center">
                <Lock className="w-4 h-4 text-amber-300" />
              </div>
              <div>
                <div className="text-xs font-bold text-amber-200">Tashaan Locked Chats</div>
                <div className="text-[11px] text-zinc-300">
                  {lockedChatsCount} hidden conversation{lockedChatsCount === 1 ? '' : 's'}
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-amber-300">Open Vault →</span>
          </button>
        )}
      </div>

      {/* Horizontal BlinkFeed (Stories) */}
      <BlinkFeed
        onOpenCreator={onOpenBlinkCreator}
        onOpenViewer={onOpenBlinkViewer}
      />

      {/* Birthdays Today Spotlight Strip */}
      {todayBirthdays.length > 0 && (
        <div className="px-4 py-2 border-b border-white/5 bg-gradient-to-r from-amber-500/[0.08] via-fuchsia-500/[0.06] to-transparent">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <span className="text-[11px] font-bold text-amber-200 flex items-center gap-1.5">
              <Cake className="w-3.5 h-3.5 text-amber-300" />
              <span>Birthdays Today</span>
            </span>
            <span className="text-[11px] text-zinc-500 font-mono-num">
              {todayBirthdays.length}
            </span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {todayBirthdays.slice(0, 8).map((entry) => (
              <div
                key={entry.user.id}
                className="flex items-center gap-2 pl-1.5 pr-2 py-1 rounded-xl bg-[#11121A] border border-amber-400/25 shrink-0"
              >
                <img
                  src={
                    entry.user.avatar_url ||
                    getUserAvatarFallback(entry.user.handle)
                  }
                  alt={entry.user.display_name}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover shrink-0"
                />
                <span className="text-xs font-semibold text-white max-w-[92px] truncate">
                  {entry.user.display_name.split(' ')[0]}
                </span>
                <button
                  type="button"
                  onClick={() => openBirthdayWishComposer(entry.user.id)}
                  className="px-2 py-0.5 rounded-lg bg-gradient-to-r from-amber-500 to-fuchsia-600 text-[10px] font-bold text-white hover:brightness-110 active:scale-95 transition-all"
                >
                  Wish
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category Filter Pills */}
      <div className="px-4 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {filterTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setChatFilter(tab)}
            className={`min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-semibold active:scale-95 transition-all whitespace-nowrap shrink-0 ${
              chatFilter === tab
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                : 'bg-[#11121A] text-zinc-400 hover:text-zinc-200 border border-white/5'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Message Requests Banner */}
      {pendingIncomingRequests.length > 0 && (
        <div className="px-4 pb-2">
          <button
            type="button"
            onClick={onOpenRequests}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-2xl bg-violet-600/15 hover:bg-violet-600/25 border border-violet-500/30 transition-colors"
          >
            <span className="flex items-center gap-2 text-xs font-semibold text-violet-200">
              <Inbox className="w-4 h-4 text-fuchsia-400" />
              <span>Message Requests</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-fuchsia-600 text-white text-[11px] font-bold font-mono-num">
              {pendingIncomingRequests.length}
            </span>
          </button>
        </div>
      )}

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto px-2.5 pb-[calc(5.25rem+env(safe-area-inset-bottom))] md:pb-4 space-y-1">
        {filteredChats.length === 0 ? (
          <div className="px-4 py-12 text-center space-y-3">
            <p className="text-sm text-zinc-400">
              {searchQuery ? 'No matching chats found.' : 'No conversations yet.'}
            </p>
            {!searchQuery && (
              <button
                type="button"
                onClick={onOpenNewChat}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-xs font-semibold text-white"
              >
                Start a Conversation
              </button>
            )}
          </div>
        ) : (
          <>
          {filteredChats.slice(0, visibleChatLimit).map((chat) => {
            const otherId = !chat.is_group
              ? chat.participants.find((id) => id !== currentUser?.id) || ''
              : '';
            const otherUser = otherId ? usersById[otherId] : null;
            const title = chat.is_group
              ? chat.group_name || 'Group Chat'
              : chat.nicknames?.[otherId] || otherUser?.display_name || 'User';
            const avatar = chat.is_group
              ? chat.group_avatar || getGroupAvatarFallback(title)
              : otherUser?.avatar_url || getUserAvatarFallback(otherUser?.handle || 'user');
            const isOnline = !chat.is_group && isUserOnline(otherUser || otherId);
            const isOfficialUpdates = isOfficialUpdatesThread(chat, usersById);
            const unread = currentUser ? chat.unread_counts?.[currentUser.id] || 0 : 0;
            const isRestrictedSender = Boolean(!chat.is_group && otherId && restrictedSet.has(otherId));
            const isPinned = currentUser ? chat.pinned_by?.includes(currentUser.id) : false;
            const isLocked = currentUser ? chat.locked_by?.includes(currentUser.id) : false;
            const typingUsers = typingByChat[chat.id] || [];
            const isActive = activeChatId === chat.id;
            const isSwiped = swipedChatId === chat.id;
            const streakStatus = currentUser
              ? getChatStreakStatus(chat, currentUser.id)
              : null;

            return (
              <div
                key={chat.id}
                className="relative overflow-hidden rounded-2xl group"
                onTouchStart={(e) => {
                  touchStartX.current = e.touches[0].clientX;
                }}
                onTouchEnd={(e) => {
                  const diff = touchStartX.current - e.changedTouches[0].clientX;
                  if (diff > 55) setSwipedChatId(chat.id);
                  else if (diff < -35) setSwipedChatId(null);
                }}
              >
                {/* Swipe Reveal Delete Action */}
                {isSwiped && (
                  <button
                    type="button"
                    onClick={() => {
                      setSwipedChatId(null);
                      deleteChatWithUndo(chat.id);
                    }}
                    className="absolute right-0 top-0 bottom-0 w-20 bg-rose-600 text-white flex flex-col items-center justify-center gap-1 text-[11px] font-bold z-10"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete</span>
                  </button>
                )}

                <div
                  onClick={() => {
                    if (isSwiped) {
                      setSwipedChatId(null);
                      return;
                    }
                    if (isLocked && !vaultUnlocked) {
                      onOpenLockedVault(false, chat.id);
                      return;
                    }
                    setActiveChatId(chat.id);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (isLocked && !vaultUnlocked) {
                        onOpenLockedVault(false, chat.id);
                        return;
                      }
                      setActiveChatId(chat.id);
                    }
                  }}
                  className={`relative min-h-[68px] flex items-center gap-3 p-3 rounded-2xl cursor-pointer active:bg-white/[0.06] transition-all ${
                    isSwiped ? '-translate-x-20' : ''
                  } ${
                    isActive
                      ? 'bg-white/10 border border-white/10'
                      : 'hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <div className="relative shrink-0">
                    <img
                      src={avatar}
                      alt={title}
                      referrerPolicy="no-referrer"
                      className={`w-12 h-12 rounded-full object-cover ${
                        isOfficialUpdates
                          ? 'border border-emerald-400/35'
                          : (!chat.is_group &&
                              getAvatarFrameRingClass(
                                otherUser?.vault_settings?.rewards?.equippedFrame
                              )) ||
                            'border border-white/10'
                      }`}
                    />
                    {isOnline && !isOfficialUpdates && (
                      <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#22c55e] border-2 border-[#09090b] animate-pulse" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                        <span className="truncate">{title}</span>
                        <VerificationBadge
                          tier={getChatVerificationTier(chat, usersById, currentUser?.id)}
                          size="xs"
                        />
                        {isChatBroadcastMode(chat) && !isOfficialUpdates && (
                          <span title="Announcement Broadcast Channel" className="inline-flex shrink-0">
                            <Megaphone className="w-3 h-3 text-sky-400 shrink-0" />
                          </span>
                        )}
                        {isLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                        {isPinned && <Pin className="w-3 h-3 text-fuchsia-400 shrink-0" />}
                        {!isOfficialUpdates && getChatDisappearingSeconds(chat) > 0 && (
                          <span
                            title={`Disappearing messages: ${formatDisappearingDuration(
                              getChatDisappearingSeconds(chat)
                            )}`}
                            className="inline-flex shrink-0"
                          >
                            <Timer className="w-3 h-3 text-cyan-400 shrink-0" />
                          </span>
                        )}
                        {streakStatus && streakStatus.count > 0 && !isOfficialUpdates && (
                          <span
                            title={
                              streakStatus.state === 'at_risk'
                                ? `${streakStatus.count}-day streak · ${streakStatus.timeRemainingLabel}`
                                : `${streakStatus.count}-day chat streak`
                            }
                            className={`inline-flex items-center gap-0.5 text-[11px] font-bold font-mono-num shrink-0 ${streakStatus.tier.accentText}`}
                          >
                            <Flame className="w-3 h-3 fill-current" />
                            <span>{streakStatus.count}</span>
                            {streakStatus.state === 'at_risk' && !streakStatus.myChattedToday && (
                              <Hourglass className="w-2.5 h-2.5 text-amber-300 ml-0.5" />
                            )}
                          </span>
                        )}
                      </span>
                      <span
                        className={`text-[11px] font-mono-num shrink-0 ${
                          isOfficialUpdates && unread > 0
                            ? 'text-emerald-400 font-semibold'
                            : 'text-zinc-500'
                        }`}
                      >
                        {isOfficialUpdates
                          ? formatOfficialInboxDate(chat.last_message_at)
                          : formatChatTime(chat.last_message_at)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <span
                        className={`text-xs truncate ${
                          typingUsers.length > 0 && !isRestrictedSender
                            ? 'text-fuchsia-400 font-medium'
                            : unread > 0 && !isRestrictedSender
                            ? 'text-zinc-200 font-semibold'
                            : 'text-zinc-400'
                        }`}
                      >
                        {typingUsers.length > 0 && !isRestrictedSender
                          ? 'typing...'
                          : chat.last_message_text?.startsWith('🏷️ Mentioned you ') &&
                            chat.last_message_sender_id === currentUser?.id
                          ? chat.last_message_text.replace(
                              '🏷️ Mentioned you ',
                              '🏷️ You mentioned them '
                            )
                          : chat.last_message_text || 'Start chatting'}
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isRestrictedSender ? (
                          <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-zinc-400 text-[10px] font-semibold">
                            Restricted
                          </span>
                        ) : (
                          unread > 0 && (
                            <span
                              className={`px-2 min-w-[20px] h-5 rounded-full text-[11px] font-bold flex items-center justify-center font-mono-num ${
                                isOfficialUpdates
                                  ? 'bg-emerald-500 text-zinc-950 font-extrabold'
                                  : 'bg-rose-500 text-white'
                              }`}
                            >
                              {unread > 99 ? '99+' : unread}
                            </span>
                          )
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteChatWithUndo(chat.id);
                          }}
                          title="Delete chat"
                          className="hidden md:flex opacity-0 group-hover:opacity-100 p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          {filteredChats.length > visibleChatLimit && (
            <button
              type="button"
              onClick={() => setVisibleChatLimit((n) => n + 50)}
              className="w-full py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-semibold text-zinc-300 transition-colors"
            >
              Show more chats ({filteredChats.length - visibleChatLimit} remaining)
            </button>
          )}
          </>
        )}
      </div>

      {/* 5.5-second Undo Delete Chat Toast */}
      {pendingDeleteChat && (
        <div className="mx-3 mt-2 mb-[calc(4.75rem+env(safe-area-inset-bottom))] md:mb-3 p-3 rounded-2xl bg-[#151721] border border-white/15 shadow-2xl flex items-center justify-between gap-3">
          <div className="text-xs text-zinc-200 truncate">
            Deleted <span className="font-bold text-white">{pendingDeleteChat.title}</span>
          </div>
          <button
            type="button"
            onClick={undoDeleteChat}
            className="min-h-[36px] px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 active:scale-95 text-white text-xs font-bold flex items-center gap-1 shrink-0 transition-all"
          >
            <Undo2 className="w-3.5 h-3.5" />
            <span>Undo</span>
          </button>
        </div>
      )}
    </section>
  );
}
