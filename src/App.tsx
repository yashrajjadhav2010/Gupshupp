import React, { useEffect, useRef, useState } from 'react';
import { ClerkProvider, useAuth, useClerk, useUser } from '@clerk/react';
import { Coffee, Film, Loader2, MessageCircle, Shield, ShieldAlert, Sparkles, Tv, X } from 'lucide-react';
import { AuthScreen } from './components/auth/AuthScreen';
import { OnboardingFlow } from './components/auth/OnboardingFlow';
import { StoryCreatorModal } from './components/blinks/StoryCreatorModal';
import { StoryViewerModal } from './components/blinks/StoryViewerModal';
import { BlinkAddYoursChainSeed, canViewerSeeBlink } from './lib/blinkExtras';
import { CallHistoryModal } from './components/calls/CallHistoryModal';
import { CallOverlayModal } from './components/calls/CallOverlayModal';
import { ChatArea } from './components/chat/ChatArea';
import { ChatSettingsModal } from './components/chat/ChatSettingsModal';
import { CreateGroupModal } from './components/chat/CreateGroupModal';
import { GroupInvitePreviewModal } from './components/chat/GroupInvitePreviewModal';
import { MessageRequestsInbox } from './components/chat/MessageRequestsInbox';
import { NewChatModal } from './components/chat/NewChatModal';
import { extractInviteCodeFromInput } from './lib/groupInvites';
import { parsePublicShareRoute, savePendingReferralRef } from './lib/publicLinks';
import { Explore } from './components/explore/Explore';
import { HashtagFeedModal } from './components/explore/HashtagFeedModal';
import { UserProfileModal } from './components/explore/UserProfileModal';
import { PublicShareLanding } from './components/common/PublicShareLanding';
import { SeoHeadSync } from './components/common/SeoHeadSync';
import { BottomNav } from './components/layout/BottomNav';
import { DesktopChatDetails } from './components/layout/DesktopChatDetails';
import { DesktopEmptyDashboard } from './components/layout/DesktopEmptyDashboard';
import { DesktopNav } from './components/layout/DesktopNav';
import { OfflineIndicator } from './components/layout/OfflineIndicator';
import { Sidebar } from './components/layout/Sidebar';
import { SplashScreen } from './components/layout/SplashScreen';
import { BirthdayWishCardModal } from './components/chat/BirthdayWishCardModal';
import { BirthdayPromptModal } from './components/modals/BirthdayPromptModal';
import { InviteFriendsModal } from './components/modals/InviteFriendsModal';
import { KeyboardShortcutsModal } from './components/modals/KeyboardShortcutsModal';
import { NotificationsModal } from './components/modals/NotificationsModal';
import { OfficialAlertModal } from './components/modals/OfficialAlertModal';
import { NoteViewerModal } from './components/notes/NoteViewerModal';
import {
  hasUserBirthdayDate,
  isBirthdayPromptSnoozed,
  markBirthdayCompletedLocally,
} from './lib/birthdays';
import { canViewerSeeNote } from './lib/notes';
import { getFollowingIdSet } from './lib/privacy';
import { canViewerSeeSpark } from './lib/sparkContent';
import { RESTRICTED_EMOJI_ERROR, RESTRICTED_EMOJI_EVENT } from './lib/restrictedEmoji';
import { AdminPanel } from './components/profile/AdminPanel';
import { EditProfileModal } from './components/profile/EditProfileModal';
import { Profile } from './components/profile/Profile';
import { SparkCreatorModal } from './components/sparks/SparkCreatorModal';
import { SparkFeed } from './components/sparks/SparkFeed';
import { ChatLockSettingsModal } from './components/vault/ChatLockSettingsModal';
import { LockedChatsView } from './components/vault/LockedChatsView';
import { PinPadModal } from './components/vault/PinPadModal';
import { CreateWatchPartyModal } from './components/watch/CreateWatchPartyModal';
import { JoinWatchPartyModal } from './components/watch/JoinWatchPartyModal';
import { WatchPartyHub } from './components/watch/WatchPartyHub';
import { AppProvider, useApp } from './contexts/AppContext';
import { CallProvider } from './contexts/CallContext';
import { MusicPlayerProvider } from './contexts/MusicPlayerContext';
import { useWatchParty, WatchPartyProvider } from './contexts/WatchPartyContext';
import { isClerkConfigured, isSupabaseConfigured } from './lib/supabase';
import { canAccessAdminPanel } from './lib/admin';
import { ensureSeedScreenTimeForPreview, recordActiveSeconds } from './lib/safetyFilters';
import {
  ensurePushServiceWorker,
  syncActivePushSubscription,
} from './services/pushService';
import { requestBrowserNotifications } from './services/soundService';

interface GupShupShellProps {
  onSignOut?: () => void;
  onOpenAuthSetup?: () => void;
  authenticatedEmail?: string;
}

function GupShupShell({ onSignOut, onOpenAuthSetup, authenticatedEmail }: GupShupShellProps) {
  const {
    isPreviewMode,
    currentUser,
    profileServerSynced,
    users,
    usersById,
    follows,
    sparks,
    blinks,
    chats,
    activeChatId,
    setActiveChatId,
    activeTab,
    setActiveTab,
    setSidebarCollapsed,
    showChatDetails,
    setShowChatDetails,
    vaultUnlocked,
    setVaultUnlocked,
    openOrCreateDirectChat,
    setBreakReminderMinutes,
    lastRewardBanner,
    clearLastRewardBanner,
    updatePushPreferences,
  } = useApp();
  const {
    activeRoom: activeWatchRoom,
    createModalOpen: watchCreateModalOpen,
    closeCreateModal: closeWatchCreateModal,
    joinModalOpen: watchJoinModalOpen,
    joinModalInitialCode: watchJoinModalInitialCode,
    openJoinModal: openWatchJoinModal,
    closeJoinModal: closeWatchJoinModal,
  } = useWatchParty();

  const isOwnerAdmin = canAccessAdminPanel({
    isPreviewMode,
    authenticatedEmail,
    currentUser,
  });

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const [showNewChat, setShowNewChat] = useState(false);
  const [showNewGroup, setShowNewGroup] = useState(false);
  const [showRequests, setShowRequests] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showCallHistory, setShowCallHistory] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showCreateSpark, setShowCreateSpark] = useState(false);
  const [showBlinkCreator, setShowBlinkCreator] = useState(false);
  const [addYoursSeed, setAddYoursSeed] = useState<BlinkAddYoursChainSeed | null>(null);
  const [blinkViewerAuthorId, setBlinkViewerAuthorId] = useState<string | null>(null);
  const [blinkViewerInitialId, setBlinkViewerInitialId] = useState<string | null>(null);
  const [noteViewerUserId, setNoteViewerUserId] = useState<string | null>(null);
  const [focusSparkId, setFocusSparkId] = useState<string | null>(null);
  const [showChatSettings, setShowChatSettings] = useState(false);
  const [chatSearchTrigger, setChatSearchTrigger] = useState(0);
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showInviteFriends, setShowInviteFriends] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showOfficialAlert, setShowOfficialAlert] = useState(false);
  const [viewProfileUserId, setViewProfileUserId] = useState<string | null>(null);
  const [activeHashtag, setActiveHashtag] = useState<string | null>(null);
  const [sparkPrefillTag, setSparkPrefillTag] = useState<string | null>(null);
  const [restrictedEmojiToast, setRestrictedEmojiToast] = useState<string | null>(null);

  useEffect(() => {
    let timer: number | null = null;
    const onRestricted = (ev: Event) => {
      const detail = (ev as CustomEvent<{ message?: string }>).detail;
      setRestrictedEmojiToast(detail?.message || RESTRICTED_EMOJI_ERROR);
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => setRestrictedEmojiToast(null), 3500);
    };
    window.addEventListener(RESTRICTED_EMOJI_EVENT, onRestricted);
    return () => {
      window.removeEventListener(RESTRICTED_EMOJI_EVENT, onRestricted);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  // Secret Vault Modals
  const [pinPadMode, setPinPadMode] = useState<'unlock' | 'set_pin' | null>(null);
  const [pinPadSubtitle, setPinPadSubtitle] = useState<string | undefined>(undefined);
  const [pendingLockedChatId, setPendingLockedChatId] = useState<string | null>(null);
  const [showLockedChats, setShowLockedChats] = useState(false);
  const [showVaultSettings, setShowVaultSettings] = useState(false);
  const [showBreakPrompt, setShowBreakPrompt] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteModalCode, setInviteModalCode] = useState<string | null>(null);
  const [showBirthdayPrompt, setShowBirthdayPrompt] = useState(false);
  const [birthdayPromptManual, setBirthdayPromptManual] = useState(false);
  const [birthdayWishUserId, setBirthdayWishUserId] = useState<string | null>(null);
  const [inAppAlert, setInAppAlert] = useState<{
    chatId: string;
    title: string;
    body: string;
  } | null>(null);
  const birthdayAutoPromptedUserRef = useRef<string | null>(null);
  const pushAutoSyncedUserRef = useRef<string | null>(null);
  const continuousSecondsRef = useRef(0);

  const activeChat = chats.find((c) => c.id === activeChatId) || null;
  const handledDeepLinkRef = useRef(false);
  const handledJoinDeepLinkRef = useRef(false);
  const handledWatchDeepLinkRef = useRef(false);
  const handledReferralDeepLinkRef = useRef(false);

  const breakReminderMinutes = currentUser?.vault_settings?.breakReminderMinutes ?? 0;

  // Track active daily usage & continuous session for Take a Break reminder
  useEffect(() => {
    if (!currentUser) return;
    if (isPreviewMode) {
      ensureSeedScreenTimeForPreview(currentUser.id);
    }
    const tick = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      recordActiveSeconds(currentUser.id, 15);
      continuousSecondsRef.current += 15;
      if (
        breakReminderMinutes > 0 &&
        continuousSecondsRef.current >= breakReminderMinutes * 60
      ) {
        setShowBreakPrompt(true);
      }
    }, 15000);
    return () => window.clearInterval(tick);
  }, [breakReminderMinutes, currentUser, isPreviewMode]);

  // Support /@handle, /u/handle, and ?u=<handle> deep links from public share cards
  useEffect(() => {
    if (handledDeepLinkRef.current || !currentUser || users.length === 0) return;
    const shareRoute = parsePublicShareRoute(window.location.pathname, window.location.search);
    if (!shareRoute || shareRoute.kind !== 'profile') {
      handledDeepLinkRef.current = true;
      return;
    }
    const targetHandle = shareRoute.handle;
    const matched = users.find((u) => u.handle.toLowerCase() === targetHandle);
    if (matched) {
      handledDeepLinkRef.current = true;
      if (matched.id === currentUser.id) {
        setActiveTab('profile');
      } else {
        setViewProfileUserId(matched.id);
      }
      if (window.location.search.includes('u=')) {
        const params = new URLSearchParams(window.location.search);
        params.delete('u');
        const nextQuery = params.toString();
        window.history.replaceState(
          {},
          '',
          `/@${encodeURIComponent(matched.handle)}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`
        );
      }
    }
  }, [currentUser, setActiveTab, users]);

  // Support /join/<code> and ?join=<code> group invite deep links & in-app invite link clicks
  useEffect(() => {
    if (!currentUser) return;
    if (!handledJoinDeepLinkRef.current) {
      handledJoinDeepLinkRef.current = true;
      const shareRoute = parsePublicShareRoute(window.location.pathname, window.location.search);
      if (shareRoute?.kind === 'invite') {
        setInviteModalCode(shareRoute.code);
        setInviteModalOpen(true);
        if (window.location.search.includes('join=')) {
          const params = new URLSearchParams(window.location.search);
          params.delete('join');
          const nextQuery = params.toString();
          window.history.replaceState(
            {},
            '',
            `/join/${encodeURIComponent(shareRoute.code)}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`
          );
        }
      }
    }

    const onOpenInvite = (event: Event) => {
      const detail = (event as CustomEvent<{ code?: string }>).detail;
      const code = detail?.code ? extractInviteCodeFromInput(detail.code) : '';
      setInviteModalCode(code || null);
      setInviteModalOpen(true);
    };

    window.addEventListener('gupshup:open-invite', onOpenInvite);
    return () => window.removeEventListener('gupshup:open-invite', onOpenInvite);
  }, [currentUser]);

  // Support /watch/<code> and ?watch=<code> deep links
  useEffect(() => {
    if (!currentUser || handledWatchDeepLinkRef.current) return;
    handledWatchDeepLinkRef.current = true;
    const shareRoute = parsePublicShareRoute(window.location.pathname, window.location.search);
    if (shareRoute?.kind === 'watch') {
      setActiveTab('watch');
      openWatchJoinModal(shareRoute.code);
      if (window.location.search.includes('watch=')) {
        const params = new URLSearchParams(window.location.search);
        params.delete('watch');
        const nextQuery = params.toString();
        window.history.replaceState(
          {},
          '',
          `/watch/${encodeURIComponent(shareRoute.code)}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`
        );
      }
    }
  }, [currentUser, openWatchJoinModal, setActiveTab]);

  // Persist /invite/<handle> or ?ref=<handle> attribution and clean URL once inside shell
  useEffect(() => {
    if (!currentUser || handledReferralDeepLinkRef.current) return;
    handledReferralDeepLinkRef.current = true;
    const shareRoute = parsePublicShareRoute(window.location.pathname, window.location.search);
    if (shareRoute?.kind === 'referral') {
      savePendingReferralRef(shareRoute.refCode);
      const params = new URLSearchParams(window.location.search);
      params.delete('ref');
      params.delete('invite');
      const nextQuery = params.toString();
      window.history.replaceState(
        {},
        '',
        `/${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`
      );
    }
  }, [currentUser]);

  useEffect(() => {
    if (!activeChatId && showChatSettings) {
      setShowChatSettings(false);
    }
  }, [activeChatId, showChatSettings]);

  // Prompt already-logged-in users who haven't added a birthdate yet + handle manual birthday events
  useEffect(() => {
    if (!currentUser || !currentUser.onboarding_completed || !profileServerSynced) return;
    if (currentUser.vault_settings?.birthday?.date?.trim()) {
      markBirthdayCompletedLocally(currentUser.id, currentUser.vault_settings.birthday.date);
    }
    const hasBirthday = hasUserBirthdayDate(currentUser);
    if (hasBirthday) return;
    if (
      birthdayAutoPromptedUserRef.current !== currentUser.id &&
      !isBirthdayPromptSnoozed(currentUser.id)
    ) {
      birthdayAutoPromptedUserRef.current = currentUser.id;
      const timer = window.setTimeout(() => {
        setBirthdayPromptManual(false);
        setShowBirthdayPrompt(true);
      }, 900);
      return () => window.clearTimeout(timer);
    }
  }, [currentUser, profileServerSynced]);

  useEffect(() => {
    const onOpenPrompt = () => {
      setBirthdayPromptManual(true);
      setShowBirthdayPrompt(true);
    };
    const onOpenWish = (event: Event) => {
      const uid = (event as CustomEvent<{ userId?: string }>).detail?.userId;
      if (uid) setBirthdayWishUserId(uid);
    };
    window.addEventListener('gupshup:open-birthday-prompt', onOpenPrompt);
    window.addEventListener('gupshup:open-birthday-wish', onOpenWish);
    return () => {
      window.removeEventListener('gupshup:open-birthday-prompt', onOpenPrompt);
      window.removeEventListener('gupshup:open-birthday-wish', onOpenWish);
    };
  }, []);

  // Support "Immediate" (autoLockMinutes === 0) re-locking once user closes locked chats
  useEffect(() => {
    if (!vaultUnlocked || !currentUser) return;
    if (currentUser.vault_settings?.autoLockMinutes !== 0) return;
    const viewingLocked = Boolean(activeChat && currentUser && activeChat.locked_by?.includes(currentUser.id));
    if (!showLockedChats && !viewingLocked && !showVaultSettings && pinPadMode === null) {
      setVaultUnlocked(false);
    }
  }, [activeChat, currentUser, pinPadMode, setVaultUnlocked, showLockedChats, showVaultSettings, vaultUnlocked]);

  useEffect(() => {
    if (!isOwnerAdmin && showAdminPanel) {
      setShowAdminPanel(false);
    }
  }, [isOwnerAdmin, showAdminPanel]);

  // Request notification permission once logged in & ensure push SW registration
  useEffect(() => {
    void ensurePushServiceWorker();
    const ask = () => {
      requestBrowserNotifications().catch(() => {});
      window.removeEventListener('click', ask);
    };
    window.addEventListener('click', ask, { once: true });
    return () => window.removeEventListener('click', ask);
  }, []);

  // Automatically verify/refresh Web Push subscription & sync endpoint into Supabase when notifications are enabled
  useEffect(() => {
    if (!currentUser?.id || currentUser.vault_settings?.pushEnabled === false) return;
    if (pushAutoSyncedUserRef.current === currentUser.id) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    pushAutoSyncedUserRef.current = currentUser.id;
    void syncActivePushSubscription({
      userId: currentUser.id,
      prefs: {
        maskNotifications: Boolean(currentUser.vault_settings?.maskNotifications),
        messages: currentUser.vault_settings?.pushMessages ?? true,
        calls: currentUser.vault_settings?.pushCalls ?? true,
        gamesAndStreaks: currentUser.vault_settings?.pushGamesAndStreaks ?? true,
        social: currentUser.vault_settings?.pushSocial ?? true,
      },
      knownSubscriptions: currentUser.vault_settings?.pushSubscriptions,
    }).then((res) => {
      if (res.synced && res.pushSubscriptions) {
        void updatePushPreferences({ pushSubscriptions: res.pushSubscriptions });
      }
    });
  }, [currentUser, updatePushPreferences]);

  // Foreground interactive banner when a message arrives while browsing another chat or tab
  useEffect(() => {
    let hideTimer: number | null = null;
    const onAlert = (event: Event) => {
      const detail = (
        event as CustomEvent<{ chatId?: string; title?: string; body?: string }>
      ).detail;
      if (!detail?.chatId || !detail?.title) return;
      setInAppAlert({
        chatId: detail.chatId,
        title: detail.title,
        body: detail.body || 'Sent a message',
      });
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setInAppAlert(null), 4500);
    };
    window.addEventListener('tashaan:inapp-alert', onAlert);
    return () => {
      window.removeEventListener('tashaan:inapp-alert', onAlert);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    };
  }, []);

  // Support deep links from Web Push notifications (?pushChat=...&pushTab=... and SW postMessage)
  useEffect(() => {
    if (!currentUser) return;
    const params = new URLSearchParams(window.location.search);
    const pushChat = params.get('pushChat')?.trim();
    const pushTab = params.get('pushTab')?.trim();
    if (pushChat || pushTab) {
      if (
        pushTab === 'chats' ||
        pushTab === 'sparks' ||
        pushTab === 'explore' ||
        pushTab === 'watch' ||
        pushTab === 'profile'
      ) {
        setActiveTab(pushTab);
      }
      if (pushChat && chats.some((c) => c.id === pushChat)) {
        setActiveTab('chats');
        setActiveChatId(pushChat);
      }
      params.delete('pushChat');
      params.delete('pushTab');
      const nextQuery = params.toString();
      const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    }

    if (!('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; chatId?: string; tab?: string } | null;
      if (!data || data.type !== 'GUPSHUP_OPEN_TARGET') return;
      if (
        data.tab === 'chats' ||
        data.tab === 'sparks' ||
        data.tab === 'explore' ||
        data.tab === 'watch' ||
        data.tab === 'profile'
      ) {
        setActiveTab(data.tab);
      }
      if (data.chatId && chats.some((c) => c.id === data.chatId)) {
        setActiveTab('chats');
        setActiveChatId(data.chatId);
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onSwMessage);
  }, [chats, currentUser, setActiveChatId, setActiveTab]);

  // Auto-dismiss floating streak/game reward toast after 4.5s
  useEffect(() => {
    if (!lastRewardBanner) return;
    const t = window.setTimeout(() => clearLastRewardBanner(), 4500);
    return () => window.clearTimeout(t);
  }, [clearLastRewardBanner, lastRewardBanner]);

  // Global keyboard shortcuts: ⌘K, ⌘1-4, ⌘\, ?, Esc
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveTab('chats');
        setSidebarCollapsed(false);
        setTimeout(() => searchInputRef.current?.focus(), 40);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key === '\\') {
        e.preventDefault();
        setSidebarCollapsed((s) => !s);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && ['1', '2', '3', '4', '5'].includes(e.key)) {
        e.preventDefault();
        const map = {
          '1': 'chats',
          '2': 'sparks',
          '3': 'explore',
          '4': 'profile',
          '5': 'watch',
        } as const;
        setViewProfileUserId(null);
        setActiveTab(map[e.key as '1' | '2' | '3' | '4' | '5']);
        return;
      }

      if (!isTyping && e.key === '?') {
        e.preventDefault();
        setShowShortcuts((s) => !s);
        return;
      }

      if (e.key === 'Escape') {
        if (showShortcuts) setShowShortcuts(false);
        else if (showNotifications) setShowNotifications(false);
        else if (showCallHistory) setShowCallHistory(false);
        else if (showChatSettings) setShowChatSettings(false);
        else if (showEditProfile) setShowEditProfile(false);
        else if (showAdminPanel) setShowAdminPanel(false);
        else if (showOfficialAlert) setShowOfficialAlert(false);
        else if (showNewChat) setShowNewChat(false);
        else if (showNewGroup) setShowNewGroup(false);
        else if (showRequests) setShowRequests(false);
        else if (showCreateSpark) {
          setShowCreateSpark(false);
          setSparkPrefillTag(null);
        }
        else if (showBlinkCreator) setShowBlinkCreator(false);
        else if (blinkViewerAuthorId) setBlinkViewerAuthorId(null);
        else if (activeHashtag) setActiveHashtag(null);
        else if (viewProfileUserId) setViewProfileUserId(null);
        else if (showLockedChats) setShowLockedChats(false);
        else if (showVaultSettings) setShowVaultSettings(false);
        else if (pinPadMode) setPinPadMode(null);
        else if (activeChatId) setActiveChatId(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeChatId,
    activeHashtag,
    blinkViewerAuthorId,
    pinPadMode,
    setActiveChatId,
    setActiveTab,
    setSidebarCollapsed,
    showAdminPanel,
    showBlinkCreator,
    showCallHistory,
    showChatSettings,
    showCreateSpark,
    showEditProfile,
    showLockedChats,
    showNewChat,
    showNewGroup,
    showNotifications,
    showOfficialAlert,
    showRequests,
    showShortcuts,
    showVaultSettings,
    viewProfileUserId,
  ]);

  const handleOpenLockedVault = (alreadyVerified = false, targetChatId?: string) => {
    if (vaultUnlocked || alreadyVerified) {
      if (!vaultUnlocked) setVaultUnlocked(true);
      if (targetChatId) {
        setActiveChatId(targetChatId);
      } else {
        setShowLockedChats(true);
      }
    } else {
      setPendingLockedChatId(targetChatId || null);
      setPinPadSubtitle(undefined);
      setPinPadMode('unlock');
    }
  };

  if (!currentUser) return null;

  return (
    <div className="h-[100dvh] w-full bg-[#05030A] text-zinc-100 flex overflow-hidden">
      <OfflineIndicator />

      {/* Left Desktop Navigation Rail */}
      <DesktopNav
        onOpenNotifications={() => setShowNotifications(true)}
        onOpenCallHistory={() => setShowCallHistory(true)}
        onOpenCreateSpark={() => setShowCreateSpark(true)}
        onOpenShortcuts={() => setShowShortcuts(true)}
        onOpenEditProfile={() => setShowEditProfile(true)}
        onNavigateTab={() => setViewProfileUserId(null)}
        onOpenAuthSetup={onOpenAuthSetup}
        canOpenAdminPanel={isOwnerAdmin}
        onOpenAdminPanel={isOwnerAdmin ? () => setShowAdminPanel(true) : undefined}
      />

      {/* Main Content Area */}
      <main className="relative flex-1 h-full flex min-w-0 overflow-hidden">
        {activeTab === 'chats' && (
          <>
            <Sidebar
              searchInputRef={searchInputRef}
              onOpenNewChat={() => setShowNewChat(true)}
              onOpenNewGroup={() => setShowNewGroup(true)}
              onOpenRequests={() => setShowRequests(true)}
              onOpenNotifications={() => setShowNotifications(true)}
              onOpenCallHistory={() => setShowCallHistory(true)}
              onOpenBlinkCreator={() => setShowBlinkCreator(true)}
              onOpenBlinkViewer={(authorId) => setBlinkViewerAuthorId(authorId)}
              onOpenLockedVault={handleOpenLockedVault}
              onOpenInviteFriends={() => setShowInviteFriends(true)}
              canOpenAdminPanel={isOwnerAdmin}
              onOpenAdminPanel={isOwnerAdmin ? () => setShowAdminPanel(true) : undefined}
              onOpenOfficialAlert={() => setShowOfficialAlert(true)}
            />

            {activeChat ? (
              <>
                <ChatArea
                  chat={activeChat}
                  authenticatedEmail={authenticatedEmail}
                  onOpenSettings={() => setShowChatSettings(true)}
                  onViewProfile={(uid) => setViewProfileUserId(uid)}
                  onOpenSpark={(sparkId) => {
                    const followingIds = getFollowingIdSet(follows, currentUser?.id);
                    const targetSpark = sparks.find((s) => s.id === sparkId);
                    if (
                      targetSpark &&
                      !canViewerSeeSpark(
                        targetSpark,
                        currentUser?.id,
                        usersById[targetSpark.author_id],
                        followingIds,
                        usersById
                      )
                    ) {
                      setViewProfileUserId(targetSpark.author_id);
                      return;
                    }
                    setFocusSparkId(sparkId);
                    setActiveTab('sparks');
                  }}
                  onOpenBlink={(authorId, blinkId) => {
                    const followingIds = getFollowingIdSet(follows, currentUser?.id);
                    const hasActiveBlink = blinks.some(
                      (b) =>
                        b.author_id === authorId &&
                        new Date(b.expires_at).getTime() > Date.now() &&
                        canViewerSeeBlink(
                          b,
                          currentUser?.id,
                          usersById[authorId],
                          followingIds,
                          usersById
                        )
                    );
                    if (hasActiveBlink) {
                      setBlinkViewerAuthorId(authorId);
                      setBlinkViewerInitialId(blinkId || null);
                    } else {
                      setViewProfileUserId(authorId);
                    }
                  }}
                  onOpenNote={(authorId) => {
                    const followingIds = getFollowingIdSet(follows, currentUser?.id);
                    const target = usersById[authorId];
                    if (canViewerSeeNote(target, currentUser?.id, followingIds)) {
                      setNoteViewerUserId(authorId);
                    } else {
                      setViewProfileUserId(authorId);
                    }
                  }}
                  onNavigateTab={(tab) => {
                    setViewProfileUserId(null);
                    setActiveTab(tab);
                  }}
                  searchOpenTrigger={chatSearchTrigger}
                />
                {showChatDetails && (
                  <DesktopChatDetails
                    chat={activeChat}
                    onClose={() => setShowChatDetails(false)}
                    onOpenSettings={() => setShowChatSettings(true)}
                    onOpenSearch={() => setChatSearchTrigger((n) => n + 1)}
                    onViewProfile={(uid) => setViewProfileUserId(uid)}
                    onPromptSetVaultPin={() => {
                      setPinPadSubtitle('Chat locked! Set a 4–6 digit PIN (or close to use default 1234).');
                      setPinPadMode('set_pin');
                    }}
                  />
                )}
              </>
            ) : (
              <DesktopEmptyDashboard
                onNewChat={() => setShowNewChat(true)}
                onNewGroup={() => setShowNewGroup(true)}
                onNewBlink={() => setShowBlinkCreator(true)}
                onNewSpark={() => setShowCreateSpark(true)}
                onOpenWatchParty={() => setActiveTab('watch')}
                onOpenInviteFriends={() => setShowInviteFriends(true)}
                onOpenShortcuts={() => setShowShortcuts(true)}
              />
            )}
          </>
        )}

        {activeTab === 'sparks' && (
          <SparkFeed
            onOpenCreateSpark={() => setShowCreateSpark(true)}
            onViewProfile={(uid) => setViewProfileUserId(uid)}
            onHashtagClick={(tag) => setActiveHashtag(tag)}
            focusSparkId={focusSparkId}
            onClearFocusSpark={() => setFocusSparkId(null)}
          />
        )}

        {activeTab === 'explore' && (
          <Explore
            onViewProfile={(uid) => setViewProfileUserId(uid)}
            onHashtagClick={(tag) => setActiveHashtag(tag)}
            onOpenWatchParty={() => setActiveTab('watch')}
          />
        )}

        {activeTab === 'watch' && <WatchPartyHub />}

        {activeTab === 'profile' && (
          <Profile
            onOpenEditProfile={() => setShowEditProfile(true)}
            onOpenVaultSettings={() => setShowVaultSettings(true)}
            onOpenInviteFriends={() => setShowInviteFriends(true)}
            canOpenAdminPanel={isOwnerAdmin}
            onOpenAdminPanel={isOwnerAdmin ? () => setShowAdminPanel(true) : undefined}
            onOpenCreateSpark={() => setShowCreateSpark(true)}
            onViewProfile={(uid) => setViewProfileUserId(uid)}
            onHashtagClick={(tag) => setActiveHashtag(tag)}
            onSignOut={onSignOut}
            onOpenAuthSetup={onOpenAuthSetup}
          />
        )}

        {/* Full-Screen Other User Profile (keeps DesktopNav visible on desktop) */}
        <UserProfileModal
          userId={viewProfileUserId}
          onClose={() => setViewProfileUserId(null)}
          onOpenBlink={(authorId) => setBlinkViewerAuthorId(authorId)}
          onHashtagClick={(tag) => setActiveHashtag(tag)}
        />
      </main>

      {/* Mobile Fixed Bottom Navigation */}
      <BottomNav onOpenCreateSpark={() => setShowCreateSpark(true)} />

      {/* Global Modals */}
      <NewChatModal
        isOpen={showNewChat}
        onClose={() => setShowNewChat(false)}
        onOpenJoinInvite={() => {
          setInviteModalCode(null);
          setInviteModalOpen(true);
        }}
      />
      <CreateGroupModal isOpen={showNewGroup} onClose={() => setShowNewGroup(false)} />
      <GroupInvitePreviewModal
        isOpen={inviteModalOpen}
        initialCode={inviteModalCode}
        onClose={() => {
          setInviteModalOpen(false);
          setInviteModalCode(null);
        }}
      />
      <MessageRequestsInbox isOpen={showRequests} onClose={() => setShowRequests(false)} />
      <NotificationsModal
        isOpen={showNotifications}
        onClose={() => setShowNotifications(false)}
        onOpenBlink={(authorId, blinkId) => {
          setBlinkViewerAuthorId(authorId);
          setBlinkViewerInitialId(blinkId || null);
        }}
        onOpenChat={(chatId) => {
          setViewProfileUserId(null);
          setActiveTab('chats');
          setActiveChatId(chatId);
        }}
        onNavigateTab={(tab) => {
          setViewProfileUserId(null);
          setActiveTab(tab);
        }}
        onViewProfile={(uid) => setViewProfileUserId(uid)}
        onJoinWatchParty={(code) => {
          setViewProfileUserId(null);
          setActiveTab('watch');
          openWatchJoinModal(code);
        }}
      />
      <OfficialAlertModal
        isOpen={showOfficialAlert}
        onClose={() => setShowOfficialAlert(false)}
        authenticatedEmail={authenticatedEmail}
      />
      <KeyboardShortcutsModal
        isOpen={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />
      <SparkCreatorModal
        isOpen={showCreateSpark}
        initialHashtag={sparkPrefillTag}
        onClose={() => {
          setShowCreateSpark(false);
          setSparkPrefillTag(null);
        }}
      />
      <StoryCreatorModal
        isOpen={showBlinkCreator}
        initialAddYoursChain={addYoursSeed}
        onClose={() => {
          setShowBlinkCreator(false);
          setAddYoursSeed(null);
        }}
      />
      <StoryViewerModal
        authorId={blinkViewerAuthorId}
        initialBlinkId={blinkViewerInitialId}
        onClose={() => {
          setBlinkViewerAuthorId(null);
          setBlinkViewerInitialId(null);
        }}
        onViewProfile={(uid) => setViewProfileUserId(uid)}
        onHashtagClick={(tag) => setActiveHashtag(tag)}
        onOpenSpark={(sparkId) => {
          setFocusSparkId(sparkId);
          setActiveTab('sparks');
        }}
        onJoinAddYours={(seed) => {
          setBlinkViewerAuthorId(null);
          setBlinkViewerInitialId(null);
          setAddYoursSeed(seed);
          setShowBlinkCreator(true);
        }}
        onSwitchBlink={(targetAuthorId, targetBlinkId) => {
          setBlinkViewerAuthorId(targetAuthorId);
          setBlinkViewerInitialId(targetBlinkId);
        }}
      />
      <NoteViewerModal
        user={noteViewerUserId ? usersById[noteViewerUserId] || null : null}
        onClose={() => setNoteViewerUserId(null)}
        onViewProfile={(uid) => {
          setNoteViewerUserId(null);
          setViewProfileUserId(uid);
        }}
        onHashtagClick={(tag) => {
          setNoteViewerUserId(null);
          setActiveHashtag(tag);
        }}
      />
      <ChatSettingsModal
        chat={activeChat}
        isOpen={showChatSettings}
        onClose={() => setShowChatSettings(false)}
        onOpenVaultSettings={() => {
          setShowChatSettings(false);
          setShowVaultSettings(true);
        }}
        onPromptSetVaultPin={() => {
          setPinPadSubtitle('Chat locked! Set a 4–6 digit PIN (or close to use default 1234).');
          setPinPadMode('set_pin');
        }}
      />
      <EditProfileModal
        isOpen={showEditProfile}
        onClose={() => setShowEditProfile(false)}
      />
      <InviteFriendsModal
        isOpen={showInviteFriends}
        onClose={() => setShowInviteFriends(false)}
        onViewProfile={(uid) => setViewProfileUserId(uid)}
      />
      {isOwnerAdmin && (
        <AdminPanel
          isOpen={showAdminPanel}
          onClose={() => setShowAdminPanel(false)}
          isOwnerAdmin={isOwnerAdmin}
          authenticatedEmail={authenticatedEmail}
          onViewProfile={(uid) => {
            setShowAdminPanel(false);
            setViewProfileUserId(uid);
          }}
          onStartChat={async (uid) => {
            const res = await openOrCreateDirectChat(uid);
            if (res.chatId) {
              setShowAdminPanel(false);
              setActiveTab('chats');
              setActiveChatId(res.chatId);
            }
          }}
        />
      )}
      <HashtagFeedModal
        tag={activeHashtag}
        onClose={() => setActiveHashtag(null)}
        onViewProfile={(uid) => setViewProfileUserId(uid)}
        onSelectTag={(nextTag) => setActiveHashtag(nextTag)}
        onPostWithTag={(tag) => {
          setActiveHashtag(null);
          setSparkPrefillTag(tag);
          setShowCreateSpark(true);
        }}
      />

      {/* Secret Vault Modals */}
      <PinPadModal
        isOpen={pinPadMode !== null}
        mode={pinPadMode || 'unlock'}
        subtitleOverride={pinPadSubtitle}
        onClose={() => {
          setPinPadMode(null);
          setPinPadSubtitle(undefined);
          setPendingLockedChatId(null);
        }}
        onSuccess={() => {
          const prevMode = pinPadMode;
          const targetId = pendingLockedChatId;
          setPinPadMode(null);
          setPinPadSubtitle(undefined);
          setPendingLockedChatId(null);
          if (prevMode === 'unlock') {
            if (targetId) {
              setActiveChatId(targetId);
            } else {
              setShowLockedChats(true);
            }
          }
        }}
      />
      <LockedChatsView
        isOpen={showLockedChats}
        onClose={() => setShowLockedChats(false)}
        onOpenSettings={() => {
          setShowLockedChats(false);
          setShowVaultSettings(true);
        }}
      />
      <ChatLockSettingsModal
        isOpen={showVaultSettings}
        onClose={() => setShowVaultSettings(false)}
        onOpenSetPin={() => {
          setPinPadSubtitle(undefined);
          setPinPadMode('set_pin');
        }}
      />

      {/* 1-to-1 Voice Calling Modals */}
      <CallHistoryModal
        isOpen={showCallHistory}
        onClose={() => setShowCallHistory(false)}
        onViewProfile={(uid) => setViewProfileUserId(uid)}
      />
      <CallOverlayModal />

      {/* Watch Party Modals */}
      <CreateWatchPartyModal
        isOpen={watchCreateModalOpen}
        onClose={closeWatchCreateModal}
      />
      <JoinWatchPartyModal
        isOpen={watchJoinModalOpen}
        initialCode={watchJoinModalInitialCode}
        onClose={closeWatchJoinModal}
      />

      {/* Birthday Collection Prompt & Wish Card Composer */}
      <BirthdayPromptModal
        isOpen={showBirthdayPrompt}
        onClose={() => setShowBirthdayPrompt(false)}
        isManualEdit={birthdayPromptManual}
      />
      <BirthdayWishCardModal
        recipient={birthdayWishUserId ? usersById[birthdayWishUserId] || null : null}
        onClose={() => setBirthdayWishUserId(null)}
      />

      {/* Floating Watch Party Return Card when browsing other tabs while in a screening */}
      {activeWatchRoom && activeTab !== 'watch' && (
        <button
          type="button"
          onClick={() => {
            setViewProfileUserId(null);
            setActiveTab('watch');
          }}
          className="fixed bottom-[calc(4.9rem+env(safe-area-inset-bottom))] md:bottom-5 left-4 md:left-[284px] z-[55] px-3.5 py-2.5 rounded-2xl bg-[#0e0b10]/95 backdrop-blur-xl border border-[#D4AF37]/40 shadow-xl shadow-black/60 flex items-center gap-2.5 text-left hover:border-[#D4AF37]/75 active:scale-95 transition-all"
        >
          <span className="w-8 h-8 rounded-xl bg-[#D4AF37] flex items-center justify-center shrink-0 text-[#140E05]">
            <Film className="w-4 h-4" />
          </span>
          <div className="min-w-0 max-w-[175px]">
            <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#F5D061]">
              Screening Live
            </div>
            <div className="text-xs font-semibold text-[#F7F3EA] truncate">
              {activeWatchRoom.name}
            </div>
          </div>
        </button>
      )}

      {/* Take a Break Wellbeing Prompt */}
      {showBreakPrompt && (
        <div
          onClick={() => {
            continuousSecondsRef.current = 0;
            setShowBreakPrompt(false);
          }}
          className="fixed inset-0 z-[75] bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#11121A] border border-emerald-500/35 p-6 text-center space-y-4 shadow-2xl"
          >
            <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center">
              <Coffee className="w-7 h-7 text-emerald-300" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-extrabold text-white">Time for a quick break?</h3>
              <p className="text-xs text-zinc-400 leading-relaxed">
                You&apos;ve been active for {breakReminderMinutes || 20} minutes. Stretch, hydrate, or rest your eyes for a moment.
              </p>
            </div>
            <div className="space-y-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  continuousSecondsRef.current = 0;
                  setShowBreakPrompt(false);
                }}
                className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold"
              >
                Got it · Snooze timer
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    continuousSecondsRef.current = 0;
                    setShowBreakPrompt(false);
                    void setBreakReminderMinutes(0);
                  }}
                  className="min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-[11px] font-semibold text-zinc-300"
                >
                  Turn off reminders
                </button>
                <button
                  type="button"
                  onClick={() => {
                    continuousSecondsRef.current = 0;
                    setShowBreakPrompt(false);
                  }}
                  className="min-h-[40px] rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/10 text-[11px] font-semibold text-zinc-200"
                >
                  Keep browsing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Streak & Game Lounge Reward Unlock Toast */}
      {lastRewardBanner &&
        (lastRewardBanner.shieldsEarned > 0 ||
          lastRewardBanner.newlyUnlockedBadges.length > 0 ||
          lastRewardBanner.newlyUnlockedFrames.length > 0 ||
          lastRewardBanner.newlyUnlockedThemes.length > 0 ||
          (lastRewardBanner.newlyUnlockedTitles?.length || 0) > 0 ||
          (lastRewardBanner.newlyUnlockedAuras?.length || 0) > 0 ||
          lastRewardBanner.leveledUpTo) && (
          <div className="fixed bottom-[calc(5.2rem+env(safe-area-inset-bottom))] md:bottom-6 right-4 z-[60] max-w-xs rounded-2xl bg-[#11121A]/95 backdrop-blur-xl border border-amber-400/40 px-3.5 py-3 shadow-2xl flex items-start gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-amber-500/20 border border-amber-400/35 flex items-center justify-center shrink-0">
              {lastRewardBanner.shieldsEarned > 0 ? (
                <Shield className="w-4 h-4 text-sky-300" />
              ) : (
                <Sparkles className="w-4 h-4 text-amber-300" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="text-xs font-extrabold text-white">
                {lastRewardBanner.leveledUpTo
                  ? `Level ${lastRewardBanner.leveledUpTo} Reached!`
                  : 'Reward Unlocked!'}
              </div>
              <div className="text-[11px] text-zinc-300 font-mono-num">
                {lastRewardBanner.grantedXp > 0 && `+${lastRewardBanner.grantedXp} XP`}
                {lastRewardBanner.shieldsEarned > 0 &&
                  ` · +${lastRewardBanner.shieldsEarned} Streak Shield`}
                {lastRewardBanner.newlyUnlockedFrames.includes('frame-ambassador-halo')
                  ? ' · Tashaan Ambassador Ring unlocked!'
                  : lastRewardBanner.newlyUnlockedFrames.includes('frame-starlight-invite')
                  ? ' · Starlight Invite Ring unlocked!'
                  : (lastRewardBanner.newlyUnlockedBadges.length > 0 ||
                      lastRewardBanner.newlyUnlockedFrames.length > 0 ||
                      lastRewardBanner.newlyUnlockedThemes.length > 0 ||
                      (lastRewardBanner.newlyUnlockedTitles?.length || 0) > 0 ||
                      (lastRewardBanner.newlyUnlockedAuras?.length || 0) > 0) &&
                    ' · New collectible unlocked in Rewards'}
              </div>
            </div>
            <button
              type="button"
              onClick={clearLastRewardBanner}
              aria-label="Dismiss reward banner"
              className="text-zinc-400 hover:text-white p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

      {/* Foreground In-App Message Alert Banner */}
      {inAppAlert && (
        <div className="fixed top-[calc(0.75rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[80] w-[calc(100%-1.5rem)] max-w-sm">
          <div className="rounded-2xl bg-[#11121A]/95 backdrop-blur-xl border border-fuchsia-500/40 px-3.5 py-2.5 shadow-2xl flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setViewProfileUserId(null);
                setActiveTab('chats');
                setActiveChatId(inAppAlert.chatId);
                setInAppAlert(null);
              }}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
            >
              <span className="w-9 h-9 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/35 flex items-center justify-center shrink-0">
                <MessageCircle className="w-4 h-4 text-fuchsia-300" />
              </span>
              <span className="min-w-0 flex-1 block">
                <span className="block text-xs font-bold text-white truncate">
                  {inAppAlert.title}
                </span>
                <span className="block text-[11px] text-zinc-300 truncate">
                  {inAppAlert.body}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setInAppAlert(null)}
              aria-label="Dismiss message notification"
              className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Restricted Emoji Alert Toast */}
      {restrictedEmojiToast && (
        <div
          role="alert"
          className="fixed top-[calc(0.85rem+env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[140] w-[calc(100%-1.5rem)] max-w-md pointer-events-auto"
        >
          <div className="rounded-2xl bg-[#181018]/95 backdrop-blur-xl border border-rose-500/50 px-3.5 py-2.5 shadow-2xl flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-rose-500/20 border border-rose-400/35 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-4 h-4 text-rose-300" />
            </span>
            <p className="flex-1 text-xs font-semibold text-rose-100 leading-snug">
              {restrictedEmojiToast}
            </p>
            <button
              type="button"
              onClick={() => setRestrictedEmojiToast(null)}
              aria-label="Dismiss restriction notice"
              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PreviewGate() {
  const { previewOnboarding } = useApp();
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [publicRoute] = useState(() => {
    if (typeof window === 'undefined') return null;
    const parsed = parsePublicShareRoute(window.location.pathname, window.location.search);
    if (parsed?.kind === 'referral') {
      savePendingReferralRef(parsed.refCode);
    }
    return parsed;
  });
  const [enteredFromLanding, setEnteredFromLanding] = useState(false);

  if (publicRoute && !enteredFromLanding) {
    return (
      <>
        <PublicShareLanding
          route={publicRoute}
          primaryActionLabel={
            publicRoute.kind === 'referral'
              ? 'Join Tashaan & Unlock Starlight Ring'
              : publicRoute.kind === 'invite'
              ? 'Open Group Invite in Tashaan'
              : publicRoute.kind === 'watch'
              ? 'Join Watch Party in Tashaan'
              : `Open @${publicRoute.handle} in Tashaan`
          }
          onPrimaryAction={() => {
            if (publicRoute.kind === 'referral') {
              savePendingReferralRef(publicRoute.refCode);
            }
            setEnteredFromLanding(true);
          }}
          onSecondaryAction={() => {
            if (publicRoute.kind === 'referral') {
              savePendingReferralRef(publicRoute.refCode);
            }
            window.history.replaceState({}, '', '/');
            setEnteredFromLanding(true);
          }}
        />
        <SplashScreen isAppReady />
      </>
    );
  }

  return (
    <>
      {previewOnboarding ? (
        <OnboardingFlow />
      ) : (
        <CallProvider>
          <WatchPartyProvider>
            <GupShupShell onOpenAuthSetup={() => setShowAuthModal(true)} />
            {showAuthModal && (
              <div className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md overflow-y-auto">
                <div className="relative min-h-full flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAuthModal(false)}
                    aria-label="Close setup modal"
                    className="fixed top-4 right-4 z-[80] p-2.5 rounded-2xl bg-[#151721] border border-white/15 text-zinc-300 hover:text-white"
                  >
                    <X className="w-5 h-5" />
                  </button>
                  <AuthScreen onClose={() => setShowAuthModal(false)} />
                </div>
              </div>
            )}
          </WatchPartyProvider>
        </CallProvider>
      )}
      <SplashScreen isAppReady />
    </>
  );
}

function ClerkAuthenticatedGate() {
  const { isLoaded, isSignedIn, user } = useUser();
  const { getToken } = useAuth();
  const { signOut } = useClerk();
  const {
    currentUser,
    loadingProfile,
    profileSyncError,
    syncClerkUser,
    clearOfflineCache,
    markCurrentUserOffline,
  } = useApp();

  const primaryEmail =
    user?.primaryEmailAddress?.emailAddress ||
    user?.emailAddresses?.[0]?.emailAddress ||
    '';

  useEffect(() => {
    if (isLoaded && isSignedIn && user && isSupabaseConfigured) {
      syncClerkUser({
        id: user.id,
        email: primaryEmail || undefined,
        fullName: user.fullName || user.firstName || undefined,
        imageUrl: user.imageUrl,
        username: user.username || undefined,
      });
    }
  }, [isLoaded, isSignedIn, user?.id, primaryEmail, syncClerkUser]);

  const isAppReady =
    isLoaded &&
    (!isSignedIn || Boolean(profileSyncError) || (!loadingProfile && Boolean(currentUser)));

  let gateContent: React.ReactNode;

  if (!isLoaded) {
    gateContent = (
      <div className="h-[100dvh] w-full bg-[#05030A] flex flex-col items-center justify-center gap-4">
        <div className="text-3xl font-extrabold tracking-[-0.04em] text-white">
          Tashaan<span className="text-fuchsia-400">.</span>
        </div>
        <Loader2 className="w-5 h-5 animate-spin text-fuchsia-400" />
      </div>
    );
  } else if (!isSignedIn) {
    gateContent = <AuthScreen />;
  } else if (profileSyncError) {
    gateContent = (
      <div className="h-[100dvh] w-full bg-[#05030A] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-3xl bg-[#11121A] border border-white/10 p-6 text-center space-y-4">
          <div className="text-base font-bold text-white">Couldn’t sync your workspace</div>
          <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-xl p-3">
            {profileSyncError}
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                user &&
                syncClerkUser({
                  id: user.id,
                  email: primaryEmail || undefined,
                  fullName: user.fullName || user.firstName || undefined,
                  imageUrl: user.imageUrl,
                  username: user.username || undefined,
                })
              }
              className="flex-1 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-xs font-bold text-white"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => {
                void markCurrentUserOffline().finally(() => {
                  void signOut();
                });
              }}
              className="px-4 py-2.5 rounded-2xl bg-white/10 text-xs font-semibold text-zinc-200"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  } else if (loadingProfile || !currentUser) {
    gateContent = (
      <div className="h-[100dvh] w-full bg-[#05030A] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-6 h-6 animate-spin text-fuchsia-400" />
        <p className="text-xs text-zinc-400">Syncing your Tashaan workspace...</p>
      </div>
    );
  } else if (!currentUser.onboarding_completed) {
    gateContent = <OnboardingFlow />;
  } else {
    gateContent = (
      <CallProvider getAuthToken={getToken}>
        <WatchPartyProvider>
          <GupShupShell
            onSignOut={() => {
              void Promise.allSettled([markCurrentUserOffline(), clearOfflineCache()]).finally(() => {
                void signOut();
              });
            }}
            authenticatedEmail={primaryEmail}
          />
        </WatchPartyProvider>
      </CallProvider>
    );
  }

  return (
    <>
      {gateContent}
      <SplashScreen isAppReady={isAppReady} />
    </>
  );
}

export default function App() {
  const clerkKey = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined)?.trim() || '';

  if (!isClerkConfigured || !isSupabaseConfigured) {
    return (
      <MusicPlayerProvider>
        <AppProvider>
          <SeoHeadSync />
          <PreviewGate />
        </AppProvider>
      </MusicPlayerProvider>
    );
  }

  return (
    <ClerkProvider publishableKey={clerkKey}>
      <MusicPlayerProvider>
        <AppProvider>
          <SeoHeadSync />
          <ClerkAuthenticatedGate />
        </AppProvider>
      </MusicPlayerProvider>
    </ClerkProvider>
  );
}
