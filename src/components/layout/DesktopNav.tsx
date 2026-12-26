import React from 'react';
import { motion } from 'motion/react';
import {
  Bell,
  Compass,
  Flame,
  Keyboard,
  KeyRound,
  MessageCircle,
  Phone,
  Plus,
  Settings,
  ShieldCheck,
  Tv,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useCall } from '../../contexts/CallContext';
import { useWatchParty } from '../../contexts/WatchPartyContext';
import { AppTab } from '../../types';
import { getAvatarFrameRingClass } from '../../lib/rewards';
import { getUserAvatarFallback } from '../../services/avatarService';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface DesktopNavProps {
  onOpenNotifications: () => void;
  onOpenCallHistory: () => void;
  onOpenCreateSpark: () => void;
  onOpenShortcuts: () => void;
  onOpenEditProfile: () => void;
  onNavigateTab?: (tab: AppTab) => void;
  onOpenAuthSetup?: () => void;
  canOpenAdminPanel?: boolean;
  onOpenAdminPanel?: () => void;
}

export function DesktopNav({
  onOpenNotifications,
  onOpenCallHistory,
  onOpenCreateSpark,
  onOpenShortcuts,
  onOpenEditProfile,
  onNavigateTab,
  onOpenAuthSetup,
  canOpenAdminPanel = false,
  onOpenAdminPanel,
}: DesktopNavProps) {
  const {
    isPreviewMode,
    currentUser,
    activeTab,
    setActiveTab,
    chats,
    notifications,
    soundEnabled,
    setSoundEnabled,
  } = useApp();
  const { missedCallsCount } = useCall();
  const { activeRoom, publicRooms } = useWatchParty();

  const totalUnreadChats = chats.reduce((sum, c) => {
    if (!currentUser) return sum;
    if (c.deleted_by?.includes(currentUser.id)) return sum;
    if (c.locked_by?.includes(currentUser.id) && currentUser.vault_settings?.hideLockedChats) {
      return sum;
    }
    return sum + (c.unread_counts?.[currentUser.id] || 0);
  }, 0);

  const unreadNotifs = notifications.filter((n) => !n.is_read).length;

  const navItems: { id: AppTab; label: string; shortcut: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: 'chats',
      label: 'Messages',
      shortcut: '⌘1',
      icon: <MessageCircle className="w-5 h-5" />,
      badge: totalUnreadChats,
    },
    {
      id: 'sparks',
      label: 'Spark',
      shortcut: '⌘2',
      icon: <Flame className="w-5 h-5" />,
    },
    {
      id: 'explore',
      label: 'Explore',
      shortcut: '⌘3',
      icon: <Compass className="w-5 h-5" />,
    },
    {
      id: 'watch',
      label: 'Watch Party',
      shortcut: '⌘5',
      icon: <Tv className="w-5 h-5" />,
      badge: activeRoom ? 1 : publicRooms.length > 0 ? publicRooms.length : undefined,
    },
    {
      id: 'profile',
      label: 'Profile',
      shortcut: '⌘4',
      icon: <User className="w-5 h-5" />,
    },
  ];

  return (
    <aside className="hidden md:flex flex-col justify-between h-full w-[84px] lg:w-[265px] shrink-0 bg-[#08090f] border-r border-white/10 p-3 lg:p-4 select-none">
      <div className="space-y-5">
        {/* Brand Header */}
        <div className="flex items-center gap-3 px-1.5 pt-1">
          <img
            src="/assets/aistudio/tashan_icon_transparent_47183a69.png"
            alt="Tashaan"
            className="w-11 h-11 object-contain drop-shadow-[0_4px_12px_rgba(217,70,239,0.28)] shrink-0"
          />
          <div className="hidden lg:block min-w-0">
            <div className="text-lg font-extrabold tracking-tight text-white leading-tight truncate">
              Tashaan<span className="text-fuchsia-400">.</span>
            </div>
            <div className="text-[11px] text-zinc-400 truncate">
              {isPreviewMode ? 'UI Preview Mode' : 'Social Messenger'}
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  onNavigateTab?.(item.id);
                }}
                className={`relative w-full flex items-center justify-center lg:justify-between px-3 py-3 rounded-2xl text-sm font-semibold transition-colors whitespace-nowrap ${
                  active ? 'text-white' : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktopNavPill"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    className="absolute inset-0 rounded-2xl bg-white/[0.09] border border-white/10 shadow-sm"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3">
                  <span className={active ? 'text-fuchsia-400' : ''}>{item.icon}</span>
                  <span className="hidden lg:inline">{item.label}</span>
                </span>
                <span className="relative z-10 hidden lg:flex items-center gap-2">
                  {item.badge && item.badge > 0 ? (
                    <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-500 text-white font-mono-num">
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  ) : (
                    <span className="text-[11px] text-zinc-500 font-mono-num">{item.shortcut}</span>
                  )}
                </span>
              </button>
            );
          })}

          {/* Notifications Button */}
          <button
            type="button"
            onClick={onOpenNotifications}
            className="w-full flex items-center justify-center lg:justify-between px-3 py-3 rounded-2xl text-sm font-semibold text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition-all whitespace-nowrap"
          >
            <span className="flex items-center gap-3 relative">
              <Bell className="w-5 h-5" />
              {unreadNotifs > 0 && (
                <span className="lg:hidden absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500" />
              )}
              <span className="hidden lg:inline">Notifications</span>
            </span>
            {unreadNotifs > 0 && (
              <span className="hidden lg:inline-flex px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-500 text-white font-mono-num">
                {unreadNotifs}
              </span>
            )}
          </button>

          {/* Voice Calls History Button */}
          <button
            type="button"
            onClick={onOpenCallHistory}
            className="w-full flex items-center justify-center lg:justify-between px-3 py-3 rounded-2xl text-sm font-semibold text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition-all whitespace-nowrap"
          >
            <span className="flex items-center gap-3 relative">
              <Phone className="w-5 h-5" />
              {missedCallsCount > 0 && (
                <span className="lg:hidden absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500" />
              )}
              <span className="hidden lg:inline">Calls</span>
            </span>
            {missedCallsCount > 0 && (
              <span className="hidden lg:inline-flex px-2 py-0.5 text-[11px] font-bold rounded-full bg-rose-500 text-white font-mono-num">
                {missedCallsCount}
              </span>
            )}
          </button>
        </nav>

        {/* Gradient Create Post CTA */}
        <button
          type="button"
          onClick={onOpenCreateSpark}
          className="w-full py-3 px-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-semibold text-sm shadow-lg shadow-fuchsia-900/30 hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2 whitespace-nowrap ring-1 ring-inset ring-white/20"
        >
          <Plus className="w-5 h-5 shrink-0" />
          <span className="hidden lg:inline">Create Post</span>
        </button>
      </div>

      {/* Bottom Controls & User Snippet */}
      <div className="space-y-2.5">
        {canOpenAdminPanel && onOpenAdminPanel && (
          <button
            type="button"
            onClick={onOpenAdminPanel}
            title="Admin Panel"
            className="w-full flex items-center justify-center lg:justify-between gap-2 px-3 py-2.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/25 text-xs font-semibold text-blue-300 transition-colors whitespace-nowrap"
          >
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-400 shrink-0" />
              <span className="hidden lg:inline">Admin Panel</span>
            </span>
            <span className="hidden lg:inline text-[10px] font-mono-num text-blue-300/80">
              OWNER
            </span>
          </button>
        )}

        {isPreviewMode && onOpenAuthSetup && (
          <button
            type="button"
            onClick={onOpenAuthSetup}
            title="Connect Clerk & Supabase Keys"
            className="w-full flex items-center justify-center lg:justify-start gap-2 px-3 py-2 rounded-xl bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/25 text-xs font-semibold text-violet-300 transition-colors whitespace-nowrap"
          >
            <KeyRound className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
            <span className="hidden lg:inline truncate">Connect Auth & DB</span>
          </button>
        )}

        <PWAInstallButton variant="rail" />

        <div className="flex flex-col lg:flex-row items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSoundEnabled(!soundEnabled)}
            title={soundEnabled ? 'Sound Chimes ON' : 'Sound Chimes OFF'}
            className="w-full flex items-center justify-center lg:justify-start gap-2 px-3 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/5 text-xs font-medium text-zinc-300 transition-colors whitespace-nowrap"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <VolumeX className="w-4 h-4 text-zinc-500 shrink-0" />
            )}
            <span className="hidden lg:inline truncate">
              Chimes: {soundEnabled ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenShortcuts}
            title="Keyboard Shortcuts (?)"
            className="w-full lg:w-auto flex items-center justify-center px-3 py-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/5 text-xs font-medium text-zinc-300 transition-colors shrink-0"
          >
            <Keyboard className="w-4 h-4 text-zinc-400" />
          </button>
        </div>

        {currentUser && (
          <div className="flex items-center justify-center lg:justify-between gap-2.5 p-2 rounded-2xl bg-[#11121A] border border-white/10">
            <button
              type="button"
              onClick={() => {
                setActiveTab('profile');
                onNavigateTab?.('profile');
              }}
              className="flex items-center gap-2.5 min-w-0 text-left"
            >
              <div className="relative shrink-0">
                <img
                  src={currentUser.avatar_url || getUserAvatarFallback(currentUser.handle)}
                  alt={currentUser.display_name}
                  referrerPolicy="no-referrer"
                  className={`w-9 h-9 rounded-full object-cover ${
                    getAvatarFrameRingClass(currentUser.vault_settings?.rewards?.equippedFrame)
                  }`}
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22c55e] border-2 border-[#11121A]" />
              </div>
              <div className="hidden lg:block min-w-0">
                <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                  <span className="truncate">{currentUser.display_name}</span>
                  <VerificationBadge tier={getUserVerificationTier(currentUser)} size="xs" />
                </div>
                <div className="text-[11px] text-zinc-400 truncate">@{currentUser.handle}</div>
              </div>
            </button>
            <button
              type="button"
              onClick={onOpenEditProfile}
              title="Profile Settings"
              className="hidden lg:flex p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        )}

        <p className="hidden lg:block text-center text-[10px] text-zinc-500 tracking-wide pt-0.5">
          Crafted with <span aria-hidden="true">💙</span> by{' '}
          <span className="font-semibold text-zinc-300">YASHRAJ JADHAV</span>
        </p>
      </div>
    </aside>
  );
}
