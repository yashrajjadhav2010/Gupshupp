import React, { useEffect, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  Ban,
  BarChart3,
  Bell,
  BellRing,
  Bookmark,
  Cake,
  ChevronRight,
  Clock,
  Edit3,
  EyeOff,
  FileText,
  Globe,
  HardDrive,
  KeyRound,
  Lock,
  LogOut,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Scale,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  VolumeX,
  Wand2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  ensureSeedScreenTimeForPreview,
  formatDurationSeconds,
  getWeeklyScreenTime,
  parseHiddenWordInput,
} from '../../lib/safetyFilters';
import { getUserAvatarFallback } from '../../services/avatarService';
import { formatBytesCompact, OfflineCacheStats } from '../../services/offlineCacheService';
import {
  getActivePushSubscription,
  getNotificationPermission,
  isPushSupported,
  sendTestWebPush,
  subscribeToWebPush,
  unsubscribeFromWebPush,
} from '../../services/pushService';
import { StarredMessagesModal } from '../chat/StarredMessagesModal';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { getBirthdayStatus } from '../../lib/birthdays';
import { LegalPoliciesModal, LegalTab } from '../modals/LegalPoliciesModal';
import { BirthdayPromptModal } from '../modals/BirthdayPromptModal';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenEditProfile: () => void;
  onOpenQr: () => void;
  onOpenArchive?: () => void;
  onOpenCloseFriends: () => void;
  onOpenInsights: () => void;
  onOpenVibeRecap?: () => void;
  onOpenSavedCollections?: () => void;
  onOpenTimeSpent?: () => void;
  onOpenVaultSettings?: () => void;
  canOpenAdminPanel?: boolean;
  onOpenAdminPanel?: () => void;
  onOpenAuthSetup?: () => void;
  onSignOut?: () => void;
}

export function SettingsModal({
  isOpen,
  onClose,
  onOpenEditProfile,
  onOpenQr,
  onOpenArchive,
  onOpenCloseFriends,
  onOpenInsights,
  onOpenVibeRecap,
  onOpenSavedCollections,
  onOpenTimeSpent,
  onOpenVaultSettings,
  canOpenAdminPanel = false,
  onOpenAdminPanel,
  onOpenAuthSetup,
  onSignOut,
}: SettingsModalProps) {
  const {
    isPreviewMode,
    setPreviewOnboarding,
    resetPreviewData,
    currentUser,
    usersById,
    blockedUsers,
    messagesByChat,
    starredMessages,
    savedSparkIds,
    savedCollections,
    isOnlineNetwork,
    pendingOutboxCount,
    getOfflineCacheStats,
    clearOfflineCache,
    refreshWorkspaceData,
    updateCurrentUser,
    toggleBlockUser,
    toggleMuteUser,
    toggleRestrictUser,
    toggleHideFeedLikeCounts,
    updateHiddenWords,
    updatePushPreferences,
  } = useApp();

  const [cacheStats, setCacheStats] = useState<OfflineCacheStats | null>(null);
  const [syncingCache, setSyncingCache] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [confirmClearCache, setConfirmClearCache] = useState(false);
  const [showBlockedList, setShowBlockedList] = useState(false);
  const [showMutedList, setShowMutedList] = useState(false);
  const [showRestrictedList, setShowRestrictedList] = useState(false);
  const [showHiddenWords, setShowHiddenWords] = useState(false);
  const [hiddenWordDraft, setHiddenWordDraft] = useState('');
  const [showStarredMessages, setShowStarredMessages] = useState(false);
  const [showBirthdayModal, setShowBirthdayModal] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);
  const [togglingPrivacy, setTogglingPrivacy] = useState(false);
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [pushNotice, setPushNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void getOfflineCacheStats().then((stats) => {
      if (active) setCacheStats(stats);
    });
    void getActivePushSubscription().then((sub) => {
      if (active) setPushSubscribed(Boolean(sub));
    });
    return () => {
      active = false;
    };
  }, [isOpen, getOfflineCacheStats, messagesByChat]);

  useEffect(() => {
    if (!isOpen || showStarredMessages || showBirthdayModal || Boolean(legalTab)) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, showStarredMessages, showBirthdayModal, legalTab]);

  if (!isOpen || !currentUser) return null;

  const closeFriendsCount = currentUser.vault_settings?.closeFriendsIds?.length || 0;
  const archivedSparksCount = currentUser.vault_settings?.archivedSparkIds?.length || 0;
  const hideFeedLikeCounts = Boolean(currentUser.vault_settings?.hideFeedLikeCounts);
  const mutedIds = currentUser.vault_settings?.mutedUserIds || [];
  const restrictedIds = currentUser.vault_settings?.restrictedUserIds || [];
  const myBlocked = blockedUsers.filter((b) => b.blocker_id === currentUser.id);

  const handleTogglePrivate = async () => {
    if (togglingPrivacy) return;
    setTogglingPrivacy(true);
    try {
      await updateCurrentUser({ is_private: !currentUser.is_private });
    } finally {
      setTogglingPrivacy(false);
    }
  };

  const pushMessagesEnabled = currentUser.vault_settings?.pushMessages ?? true;
  const pushCallsEnabled = currentUser.vault_settings?.pushCalls ?? true;
  const pushGamesAndStreaksEnabled =
    currentUser.vault_settings?.pushGamesAndStreaks ?? true;
  const pushSocialEnabled = currentUser.vault_settings?.pushSocial ?? true;
  const maskNotificationsEnabled = Boolean(currentUser.vault_settings?.maskNotifications);
  const pushSupported = isPushSupported();
  const pushPermission = getNotificationPermission();
  const pushActive =
    pushSubscribed &&
    pushPermission === 'granted' &&
    currentUser.vault_settings?.pushEnabled !== false;

  const handleTogglePush = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    setPushNotice(null);
    try {
      if (pushActive) {
        await unsubscribeFromWebPush(currentUser.id);
        await updatePushPreferences({ pushEnabled: false });
        setPushSubscribed(false);
        setPushNotice('Web Push alerts paused on this device.');
      } else {
        const res = await subscribeToWebPush(currentUser.id, {
          maskNotifications: maskNotificationsEnabled,
          messages: pushMessagesEnabled,
          calls: pushCallsEnabled,
          gamesAndStreaks: pushGamesAndStreaksEnabled,
          social: pushSocialEnabled,
        });
        if (res.ok) {
          await updatePushPreferences({ pushEnabled: true });
          setPushSubscribed(true);
          setPushNotice('Web Push enabled! You will now receive background alerts.');
        } else {
          setPushNotice(res.error);
        }
      }
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async () => {
    if (testingPush) return;
    setTestingPush(true);
    setPushNotice(null);
    try {
      if (!pushSubscribed) {
        const subRes = await subscribeToWebPush(currentUser.id, {
          maskNotifications: maskNotificationsEnabled,
          messages: pushMessagesEnabled,
          calls: pushCallsEnabled,
          gamesAndStreaks: pushGamesAndStreaksEnabled,
          social: pushSocialEnabled,
        });
        if (!subRes.ok) {
          setPushNotice(subRes.error);
          return;
        }
        await updatePushPreferences({ pushEnabled: true });
        setPushSubscribed(true);
      }
      const res = await sendTestWebPush(currentUser.id);
      if (!res.ok) {
        setPushNotice(res.error || 'Could not deliver test alert.');
      } else if ((res.sent || 0) > 0) {
        setPushNotice('Test Web Push sent! Check your device notification tray.');
      } else {
        setPushNotice(
          'Push endpoint accepted request, or waiting on browser push channel delivery.'
        );
      }
    } finally {
      setTestingPush(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 md:left-[84px] lg:left-[265px] bg-[#08090f] flex flex-col overflow-hidden">
      {/* Sticky Full-Screen Instagram-Style Header */}
      <header className="shrink-0 bg-[#08090f]/95 backdrop-blur-xl border-b border-white/10 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 px-3.5 sm:px-6">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to profile"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-200 hover:bg-white/10 active:scale-95 transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h1 className="text-base sm:text-lg font-extrabold text-white tracking-tight truncate">
              Settings and activity
            </h1>
            <p className="text-[11px] text-zinc-400 truncate">@{currentUser.handle}</p>
          </div>
        </div>
      </header>

      {/* Scrollable Settings Body */}
      <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-5 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto space-y-6">
          {/* Section 1: Your Account */}
          <section className="space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Your account
            </div>
            <div className="rounded-2xl bg-[#11121A] border border-white/10 divide-y divide-white/[0.07] overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEditProfile();
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/25 flex items-center justify-center shrink-0">
                    <Edit3 className="w-4 h-4 text-violet-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Edit Profile</div>
                    <div className="text-xs text-zinc-400 truncate">
                      Photo, display name, bio, anthem &amp; links
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setShowBirthdayModal(true)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/25 flex items-center justify-center shrink-0">
                    <Cake className="w-4 h-4 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Birthday &amp; Zodiac</div>
                    <div className="text-xs text-zinc-400 truncate">
                      {(() => {
                        const bday = currentUser.vault_settings?.birthday;
                        const st = bday?.date ? getBirthdayStatus(bday.date) : null;
                        if (!st) return 'Add your birthday to celebrate with friends';
                        const visLabel =
                          bday?.visibility === 'private'
                            ? 'Only Me'
                            : bday?.visibility === 'close_friends'
                            ? 'Close Friends'
                            : 'Friends';
                        return `${bday?.showYear ? st.formattedFull : st.formattedShort} · ${st.zodiac.emoji} ${st.zodiac.name} · ${visLabel}`;
                      })()}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenQr();
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/25 flex items-center justify-center shrink-0">
                    <QrCode className="w-4 h-4 text-fuchsia-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">QR Code &amp; Share Link</div>
                    <div className="text-xs text-zinc-400 truncate">
                      Share your profile card with friends
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>

              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                    {currentUser.is_private ? (
                      <Lock className="w-4 h-4 text-amber-300" />
                    ) : (
                      <Globe className="w-4 h-4 text-sky-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Account Privacy</div>
                    <div className="text-xs text-zinc-400">
                      {currentUser.is_private
                        ? 'Private — only approved followers see your Blinks, Notes, Sparks & profile'
                        : 'Public — anyone can view your Blinks, Notes, Sparks & follow you'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={currentUser.is_private}
                  disabled={togglingPrivacy}
                  onClick={() => void handleTogglePrivate()}
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                    currentUser.is_private ? 'bg-fuchsia-600' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      currentUser.is_private ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Section 1.25: Web Push Notifications */}
          <section className="space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Notifications &amp; push alerts
            </div>
            <div className="rounded-2xl bg-[#11121A] border border-white/10 divide-y divide-white/[0.07] overflow-hidden">
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/25 flex items-center justify-center shrink-0">
                    <BellRing className="w-4 h-4 text-fuchsia-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">
                      Web Push Notifications
                    </div>
                    <div className="text-xs text-zinc-400">
                      {!pushSupported
                        ? 'Not supported in this browser'
                        : pushPermission === 'denied'
                        ? 'Permission blocked in browser settings'
                        : pushActive
                        ? 'Active · Instant alerts even when tab is closed'
                        : 'Get real-time alerts for messages, calls & games'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pushActive}
                  disabled={!pushSupported || pushBusy}
                  onClick={() => void handleTogglePush()}
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 disabled:opacity-40 ${
                    pushActive ? 'bg-fuchsia-600' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      pushActive ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                    <EyeOff className="w-4 h-4 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">
                      Hide Lock-Screen Previews
                    </div>
                    <div className="text-xs text-zinc-400">
                      Mask sender names and message text in push banners
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={maskNotificationsEnabled}
                  onClick={() =>
                    void updatePushPreferences({
                      maskNotifications: !maskNotificationsEnabled,
                    })
                  }
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                    maskNotificationsEnabled ? 'bg-fuchsia-600' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      maskNotificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Granular Categories */}
              <div className="px-4 py-3 space-y-2.5 bg-[#0c0e14]">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Alert Categories
                </div>
                {(
                  [
                    {
                      key: 'pushMessages',
                      label: 'Direct & Group Messages',
                      enabled: pushMessagesEnabled,
                    },
                    {
                      key: 'pushCalls',
                      label: 'Incoming & Missed Voice Calls',
                      enabled: pushCallsEnabled,
                    },
                    {
                      key: 'pushGamesAndStreaks',
                      label: 'Game Lounge Turns & Streak Milestones',
                      enabled: pushGamesAndStreaksEnabled,
                    },
                    {
                      key: 'pushSocial',
                      label: 'Follows, Requests & Anonymous AMAs',
                      enabled: pushSocialEnabled,
                    },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-3 cursor-pointer py-0.5"
                  >
                    <span className="text-xs font-medium text-zinc-200">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(e) =>
                        void updatePushPreferences({ [item.key]: e.target.checked })
                      }
                      className="accent-fuchsia-500 w-4 h-4 shrink-0"
                    />
                  </label>
                ))}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-zinc-400 min-w-0">
                  <Bell className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span className="truncate">
                    Verify browser delivery &amp; click deep-link
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!pushSupported || testingPush}
                  onClick={() => void handleTestPush()}
                  className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold text-white shrink-0"
                >
                  {testingPush ? 'Sending...' : 'Send Test Push'}
                </button>
              </div>

              {pushNotice && (
                <div className="px-4 py-2.5 bg-violet-500/10 text-xs text-violet-200 leading-snug">
                  {pushNotice}
                </div>
              )}
            </div>
          </section>

          {/* Section 1.25: Web Push Notifications */}
          <section className="space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Notifications &amp; push alerts
            </div>
            <div className="rounded-2xl bg-[#11121A] border border-white/10 divide-y divide-white/[0.07] overflow-hidden">
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/25 flex items-center justify-center shrink-0">
                    <BellRing className="w-4 h-4 text-fuchsia-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">
                      Web Push Notifications
                    </div>
                    <div className="text-xs text-zinc-400">
                      {!pushSupported
                        ? 'Not supported in this browser'
                        : pushPermission === 'denied'
                        ? 'Permission blocked in browser settings'
                        : pushActive
                        ? 'Active · Instant alerts even when tab is closed'
                        : 'Get real-time alerts for messages, calls & games'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={pushActive}
                  disabled={!pushSupported || pushBusy}
                  onClick={() => void handleTogglePush()}
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 disabled:opacity-40 ${
                    pushActive ? 'bg-fuchsia-600' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      pushActive ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-white/10 flex items-center justify-center shrink-0">
                    <EyeOff className="w-4 h-4 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">
                      Hide Lock-Screen Previews
                    </div>
                    <div className="text-xs text-zinc-400">
                      Mask sender names and message text in push banners
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={maskNotificationsEnabled}
                  onClick={() =>
                    void updatePushPreferences({
                      maskNotifications: !maskNotificationsEnabled,
                    })
                  }
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                    maskNotificationsEnabled ? 'bg-fuchsia-600' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      maskNotificationsEnabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Granular Categories */}
              <div className="px-4 py-3 space-y-2.5 bg-[#0c0e14]">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Alert Categories
                </div>
                {(
                  [
                    {
                      key: 'pushMessages',
                      label: 'Direct & Group Messages',
                      enabled: pushMessagesEnabled,
                    },
                    {
                      key: 'pushCalls',
                      label: 'Incoming & Missed Voice Calls',
                      enabled: pushCallsEnabled,
                    },
                    {
                      key: 'pushGamesAndStreaks',
                      label: 'Game Lounge Turns & Streak Milestones',
                      enabled: pushGamesAndStreaksEnabled,
                    },
                    {
                      key: 'pushSocial',
                      label: 'Follows, Requests & Anonymous AMAs',
                      enabled: pushSocialEnabled,
                    },
                  ] as const
                ).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between gap-3 cursor-pointer py-0.5"
                  >
                    <span className="text-xs font-medium text-zinc-200">{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.enabled}
                      onChange={(e) =>
                        void updatePushPreferences({ [item.key]: e.target.checked })
                      }
                      className="accent-fuchsia-500 w-4 h-4 shrink-0"
                    />
                  </label>
                ))}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-zinc-400 min-w-0">
                  <Bell className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <span className="truncate">
                    Verify browser delivery &amp; click deep-link
                  </span>
                </div>
                <button
                  type="button"
                  disabled={!pushSupported || testingPush}
                  onClick={() => void handleTestPush()}
                  className="min-h-[36px] px-3 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold text-white shrink-0"
                >
                  {testingPush ? 'Sending...' : 'Send Test Push'}
                </button>
              </div>

              {pushNotice && (
                <div className="px-4 py-2.5 bg-violet-500/10 text-xs text-violet-200 leading-snug">
                  {pushNotice}
                </div>
              )}
            </div>
          </section>

          {/* Section 1.5: Saved & Starred */}
          <section className="space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Saved &amp; activity
            </div>
            <div className="rounded-2xl bg-[#11121A] border border-white/10 divide-y divide-white/[0.07] overflow-hidden">
              {onOpenTimeSpent && (() => {
                if (isPreviewMode) ensureSeedScreenTimeForPreview(currentUser.id);
                const todaySec = getWeeklyScreenTime(currentUser.id).todaySeconds;
                const favCount = (currentUser.vault_settings?.favoriteUserIds || []).length;
                return (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenTimeSpent();
                    }}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
                        <Clock className="w-4 h-4 text-emerald-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white">
                          Time Spent &amp; Your Activity
                        </div>
                        <div className="text-xs text-zinc-400">
                          Today: {formatDurationSeconds(todaySec)} · {favCount} Favorites · Break alerts
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                  </button>
                );
              })()}
              <button
                type="button"
                onClick={() => setShowStarredMessages(true)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0">
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Starred Messages</div>
                    <div className="text-xs text-zinc-400">
                      {starredMessages.length > 0
                        ? `${starredMessages.length} starred ${starredMessages.length === 1 ? 'message' : 'messages'} · Jump back anytime`
                        : 'Save important messages from any chat'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>

              {onOpenSavedCollections && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenSavedCollections();
                  }}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/25 flex items-center justify-center shrink-0">
                      <Bookmark className="w-4 h-4 text-fuchsia-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">
                        Saved Sparks &amp; Collections
                      </div>
                      <div className="text-xs text-zinc-400">
                        {savedSparkIds.length} saved · {savedCollections.length}{' '}
                        {savedCollections.length === 1 ? 'collection' : 'collections'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                </button>
              )}

              {onOpenArchive && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenArchive();
                  }}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0">
                      <Archive className="w-4 h-4 text-amber-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Archive</div>
                      <div className="text-xs text-zinc-400">
                        {archivedSparksCount > 0
                          ? `${archivedSparksCount} archived ${archivedSparksCount === 1 ? 'Spark' : 'Sparks'} & expired Blinks`
                          : 'View archived Sparks & expired 24h Blinks'}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                </button>
              )}
            </div>
          </section>

          {/* Section 2: Who can see your content & Privacy */}
          <section className="space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Who can see your content
            </div>
            <div className="rounded-2xl bg-[#11121A] border border-white/10 divide-y divide-white/[0.07] overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCloseFriends();
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
                    <Star className="w-4 h-4 text-emerald-400 fill-emerald-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Close Friends</div>
                    <div className="text-xs text-zinc-400">
                      {closeFriendsCount > 0
                        ? `${closeFriendsCount} ${closeFriendsCount === 1 ? 'person' : 'people'} in your circle`
                        : 'Share private Blinks with select friends'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>

              {onOpenVaultSettings && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenVaultSettings();
                  }}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/25 flex items-center justify-center shrink-0">
                      <Shield className="w-4 h-4 text-indigo-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Secret Vault &amp; Chat Lock</div>
                      <div className="text-xs text-zinc-400">
                        Manage Vault PIN, auto-lock &amp; hidden chats
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                </button>
              )}

              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/25 flex items-center justify-center shrink-0">
                    <EyeOff className="w-4 h-4 text-violet-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Hide Like Counts</div>
                    <div className="text-xs text-zinc-400">
                      Hide total like counts across Sparks, Explore &amp; Profiles
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={hideFeedLikeCounts}
                  onClick={() => void toggleHideFeedLikeCounts()}
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 ${
                    hideFeedLikeCounts ? 'bg-fuchsia-600' : 'bg-zinc-700'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      hideFeedLikeCounts ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowHiddenWords((s) => !s)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0">
                      <Shield className="w-4 h-4 text-amber-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Hidden Words Filter</div>
                      <div className="text-xs text-zinc-400">
                        {(currentUser.vault_settings?.hiddenWords || []).length === 0
                          ? 'Auto-hide comments & requests with custom words'
                          : `${(currentUser.vault_settings?.hiddenWords || []).length} filtered keywords active`}
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform ${
                      showHiddenWords ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                {showHiddenWords && (() => {
                  const words = currentUser.vault_settings?.hiddenWords || [];
                  const handleAddHiddenWords = (e: React.FormEvent) => {
                    e.preventDefault();
                    const parsed = parseHiddenWordInput(hiddenWordDraft);
                    if (parsed.length === 0) return;
                    void updateHiddenWords([...words, ...parsed]);
                    setHiddenWordDraft('');
                  };
                  return (
                    <div className="px-4 pb-3.5 pt-2.5 space-y-2.5 border-t border-white/5 bg-[#0c0e14]">
                      <form onSubmit={handleAddHiddenWords} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={hiddenWordDraft}
                          onChange={(e) => setHiddenWordDraft(e.target.value)}
                          placeholder="Add words or phrases (comma-separated)..."
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                        />
                        <button
                          type="submit"
                          disabled={!hiddenWordDraft.trim()}
                          className="min-h-[38px] px-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-40 border border-amber-400/40 text-xs font-bold text-amber-200 inline-flex items-center gap-1 shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add</span>
                        </button>
                      </form>
                      {words.length === 0 ? (
                        <div className="text-[11px] text-zinc-500">
                          Comments &amp; message requests containing these words will be hidden automatically.
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          {words.map((word) => (
                            <span
                              key={word}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.06] border border-white/10 text-xs text-zinc-200"
                            >
                              <span>{word}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  void updateHiddenWords(words.filter((w) => w !== word))
                                }
                                aria-label={`Remove ${word}`}
                                className="text-zinc-400 hover:text-rose-300"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowMutedList((s) => !s)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center shrink-0">
                      <VolumeX className="w-4 h-4 text-amber-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Muted Accounts</div>
                      <div className="text-xs text-zinc-400">
                        {mutedIds.length === 0
                          ? 'No muted users'
                          : `${mutedIds.length} muted ${mutedIds.length === 1 ? 'account' : 'accounts'}`}
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform ${
                      showMutedList ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                {showMutedList && (
                  <div className="px-4 pb-3.5 pt-1 space-y-2 border-t border-white/5 bg-[#0c0e14]">
                    {mutedIds.length === 0 ? (
                      <div className="py-3 text-center text-xs text-zinc-500">
                        No muted accounts.
                      </div>
                    ) : (
                      mutedIds.map((uid) => {
                        const target = usersById[uid];
                        if (!target) return null;
                        return (
                          <div
                            key={uid}
                            className="flex items-center justify-between gap-2 py-1.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={target.avatar_url || getUserAvatarFallback(target.handle)}
                                alt={target.display_name}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                                  <span className="truncate">{target.display_name}</span>
                                  <VerificationBadge
                                    tier={getUserVerificationTier(target)}
                                    size="xs"
                                  />
                                </div>
                                <div className="text-[11px] text-zinc-400 truncate">
                                  @{target.handle}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void toggleMuteUser(target.id)}
                              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-200 shrink-0"
                            >
                              Unmute
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowRestrictedList((s) => !s)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/25 flex items-center justify-center shrink-0">
                      <ShieldAlert className="w-4 h-4 text-violet-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Restricted Accounts</div>
                      <div className="text-xs text-zinc-400">
                        {restrictedIds.length === 0
                          ? 'No restricted users'
                          : `${restrictedIds.length} restricted ${restrictedIds.length === 1 ? 'account' : 'accounts'}`}
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform ${
                      showRestrictedList ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                {showRestrictedList && (
                  <div className="px-4 pb-3.5 pt-1 space-y-2 border-t border-white/5 bg-[#0c0e14]">
                    {restrictedIds.length === 0 ? (
                      <div className="py-3 text-center text-xs text-zinc-500">
                        No restricted accounts.
                      </div>
                    ) : (
                      restrictedIds.map((uid) => {
                        const target = usersById[uid];
                        if (!target) return null;
                        return (
                          <div
                            key={uid}
                            className="flex items-center justify-between gap-2 py-1.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={target.avatar_url || getUserAvatarFallback(target.handle)}
                                alt={target.display_name}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                                  <span className="truncate">{target.display_name}</span>
                                  <VerificationBadge
                                    tier={getUserVerificationTier(target)}
                                    size="xs"
                                  />
                                </div>
                                <div className="text-[11px] text-zinc-400 truncate">
                                  @{target.handle}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void toggleRestrictUser(target.id)}
                              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-200 shrink-0"
                            >
                              Unrestrict
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowBlockedList((s) => !s)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/25 flex items-center justify-center shrink-0">
                      <Ban className="w-4 h-4 text-rose-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Blocked Accounts</div>
                      <div className="text-xs text-zinc-400">
                        {myBlocked.length === 0
                          ? 'No blocked users'
                          : `${myBlocked.length} blocked ${myBlocked.length === 1 ? 'account' : 'accounts'}`}
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className={`w-4 h-4 text-zinc-500 shrink-0 transition-transform ${
                      showBlockedList ? 'rotate-90' : ''
                    }`}
                  />
                </button>

                {showBlockedList && (
                  <div className="px-4 pb-3.5 pt-1 space-y-2 border-t border-white/5 bg-[#0c0e14]">
                    {myBlocked.length === 0 ? (
                      <div className="py-3 text-center text-xs text-zinc-500">
                        You haven&apos;t blocked anyone.
                      </div>
                    ) : (
                      myBlocked.map((b) => {
                        const target = usersById[b.blocked_id];
                        if (!target) return null;
                        return (
                          <div
                            key={b.id}
                            className="flex items-center justify-between gap-2 py-1.5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={target.avatar_url || getUserAvatarFallback(target.handle)}
                                alt={target.display_name}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                                  <span className="truncate">{target.display_name}</span>
                                  <VerificationBadge
                                    tier={getUserVerificationTier(target)}
                                    size="xs"
                                  />
                                </div>
                                <div className="text-[11px] text-zinc-400 truncate">
                                  @{target.handle}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void toggleBlockUser(target.id)}
                              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-zinc-200 shrink-0"
                            >
                              Unblock
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Section 3: Creator & Tools */}
          <section className="space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              For creators &amp; tools
            </div>
            <div className="rounded-2xl bg-[#11121A] border border-white/10 divide-y divide-white/[0.07] overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenInsights();
                }}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/25 flex items-center justify-center shrink-0">
                    <BarChart3 className="w-4 h-4 text-fuchsia-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Creator Insights</div>
                    <div className="text-xs text-zinc-400">
                      Spark reach, engagement &amp; Blink viewer analytics
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>

              {onOpenVibeRecap && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenVibeRecap();
                  }}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/25 flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4 text-violet-300" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Tashaan Vibe Recap</div>
                      <div className="text-xs text-zinc-400">
                        Your shareable archetype card, streak &amp; anthem
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                </button>
              )}

              {canOpenAdminPanel && onOpenAdminPanel && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminPanel();
                  }}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-4 h-4 text-blue-400" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">Admin Console</div>
                      <div className="text-xs text-zinc-400">
                        Manage users, verification badges &amp; platform stats
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                </button>
              )}
            </div>
          </section>

          {/* Section 4: Data Usage & Offline Storage */}
          <section className="space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Data usage &amp; storage
            </div>
            <div className="rounded-2xl bg-[#11121A] border border-white/10 p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
                    <HardDrive className="w-4 h-4 text-emerald-400" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Offline Chat Cache</div>
                    <div className="text-xs text-zinc-400 font-mono-num mt-0.5">
                      {cacheStats
                        ? `${cacheStats.cachedMessagesCount.toLocaleString()} messages · ${cacheStats.cachedChatsCount} chats · ${formatBytesCompact(cacheStats.estimatedSizeBytes)}`
                        : 'Saving chats locally for instant offline access'}
                    </div>
                    <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-zinc-400">
                      {isOnlineNetwork ? (
                        <>
                          <Wifi className="w-3 h-3 text-emerald-400" />
                          <span>Connected · Delta sync active</span>
                        </>
                      ) : (
                        <>
                          <WifiOff className="w-3 h-3 text-amber-400" />
                          <span>Offline mode · Reading from local device storage</span>
                        </>
                      )}
                      {pendingOutboxCount > 0 && (
                        <span className="text-amber-300 font-semibold">
                          · {pendingOutboxCount} queued
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {!isPreviewMode && (
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/[0.07]">
                  {isOnlineNetwork && (
                    <button
                      type="button"
                      disabled={syncingCache}
                      onClick={async () => {
                        setSyncingCache(true);
                        try {
                          await refreshWorkspaceData();
                          const fresh = await getOfflineCacheStats();
                          setCacheStats(fresh);
                        } finally {
                          setSyncingCache(false);
                        }
                      }}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 text-fuchsia-400 ${
                          syncingCache ? 'animate-spin' : ''
                        }`}
                      />
                      <span>{syncingCache ? 'Syncing...' : 'Sync Now'}</span>
                    </button>
                  )}

                  {confirmClearCache ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={clearingCache}
                        onClick={async () => {
                          setClearingCache(true);
                          try {
                            await clearOfflineCache();
                            const fresh = await getOfflineCacheStats();
                            setCacheStats(fresh);
                            setConfirmClearCache(false);
                          } finally {
                            setClearingCache(false);
                          }
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold"
                      >
                        {clearingCache ? 'Clearing...' : 'Confirm Clear'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearCache(false)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/10 text-zinc-300 text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmClearCache(true)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-xs font-semibold text-zinc-300 hover:text-rose-300 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Cache</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <PWAInstallButton variant="card" />
          </section>

          {/* Section 5: Workspace & Session */}
          {(isPreviewMode || onOpenAuthSetup || onSignOut) && (
            <section className="space-y-2">
              <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                App &amp; login
              </div>
              <div className="rounded-2xl bg-[#11121A] border border-white/10 divide-y divide-white/[0.07] overflow-hidden">
                {isPreviewMode && (
                  <div className="p-4 space-y-3">
                    <div>
                      <div className="text-sm font-semibold text-white">UI Preview Workspace</div>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        Changes save locally in your browser until Clerk &amp; Supabase keys are connected.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          setPreviewOnboarding(true);
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5"
                      >
                        <Wand2 className="w-3.5 h-3.5 text-fuchsia-400" />
                        <span>Test Onboarding</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          resetPreviewData();
                          onClose();
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                        <span>Reset Demo</span>
                      </button>
                    </div>
                  </div>
                )}

                {onOpenAuthSetup && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuthSetup();
                    }}
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition-colors text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/25 flex items-center justify-center shrink-0">
                        <KeyRound className="w-4 h-4 text-violet-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white">
                          Connect Clerk &amp; Supabase Keys
                        </div>
                        <div className="text-xs text-zinc-400">
                          Switch from local preview to live sync
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
                  </button>
                )}

                {onSignOut && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignOut();
                    }}
                    className="w-full px-4 py-3.5 flex items-center gap-3 hover:bg-rose-500/10 transition-colors text-left text-rose-400"
                  >
                    <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/25 flex items-center justify-center shrink-0">
                      <LogOut className="w-4 h-4 text-rose-400" />
                    </div>
                    <div className="text-sm font-bold">Log out</div>
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Section: Legal & Safety Policies */}
          <section className="space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-zinc-500">
              Legal &amp; community safety
            </div>
            <div className="rounded-2xl bg-[#11121A] border border-white/10 divide-y divide-white/[0.07] overflow-hidden">
              <button
                type="button"
                onClick={() => setLegalTab('privacy')}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/25 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-violet-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Privacy Policy</div>
                    <div className="text-xs text-zinc-400">How your profile, media &amp; messages are handled</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setLegalTab('terms')}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/25 flex items-center justify-center shrink-0">
                    <Scale className="w-4 h-4 text-fuchsia-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Terms of Service</div>
                    <div className="text-xs text-zinc-400">Rules for using Tashaan &amp; embedded music</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setLegalTab('guidelines')}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/[0.04] active:bg-white/[0.06] transition-colors text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4 text-emerald-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-white">Community Guidelines</div>
                    <div className="text-xs text-zinc-400">Safety standards, reporting &amp; moderation rules</div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
              </button>
            </div>
          </section>

          <footer className="pt-2 pb-4 text-center">
            <p className="text-[11px] text-zinc-500 tracking-wide">
              Crafted with <span aria-hidden="true">💙</span> by{' '}
              <span className="font-semibold text-zinc-300">YASHRAJ JADHAV</span>
            </p>
          </footer>
        </div>
      </div>

      <StarredMessagesModal
        isOpen={showStarredMessages}
        onClose={() => setShowStarredMessages(false)}
        onJumped={() => {
          setShowStarredMessages(false);
          onClose();
        }}
      />

      <LegalPoliciesModal
        isOpen={Boolean(legalTab)}
        initialTab={legalTab || 'privacy'}
        onClose={() => setLegalTab(null)}
      />

      <BirthdayPromptModal
        isOpen={showBirthdayModal}
        onClose={() => setShowBirthdayModal(false)}
        isManualEdit
      />
    </div>
  );
}
