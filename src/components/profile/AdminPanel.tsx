import React, { useCallback, useEffect, useMemo, useState } from 'react';
import EmojiPicker, { EmojiClickData, EmojiStyle, Theme } from 'emoji-picker-react';
import {
  Activity,
  ArrowLeft,
  ArrowUpDown,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Flag,
  Flame,
  LayoutDashboard,
  Lock,
  Mail,
  Megaphone,
  MessageCircle,
  Music2,
  Plus,
  Radio,
  RefreshCw,
  Search,
  ShieldCheck,
  SmilePlus,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { canAccessAdminPanel, isOwnerAdminEmail } from '../../lib/admin';
import {
  CANDLE_EMOJI,
  DIYA_EMOJI,
  extractEmojisFromText,
  getEffectiveRestrictedEmojis,
  MAX_RESTRICTED_EMOJIS_PER_USER,
  normalizeEmojiKey,
} from '../../lib/restrictedEmoji';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { getUserAvatarFallback } from '../../services/avatarService';
import {
  fetchModerationReports,
  ModerationReportRecord,
  REPORTS_UPDATED_EVENT,
  ReportStatus,
  updateModerationReportStatus,
} from '../../services/reportService';
import { UserProfile } from '../../types';
import {
  BROADCAST_CHAT_KEY,
  getUserVerificationTier,
  GUPSHUP_CHAT_VALUE,
  isElevatedVerificationTier,
  OFFICIAL_CHAT_KEY,
  VerificationBadge,
  VerificationTier,
} from '../common/VerificationBadge';

import { OfficialAlertComposer } from '../modals/OfficialAlertComposer';

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  isOwnerAdmin: boolean;
  authenticatedEmail?: string;
  onViewProfile?: (userId: string) => void;
  onStartChat?: (userId: string) => Promise<void> | void;
}

type UserFilter =
  | 'all'
  | 'online'
  | 'active24h'
  | 'gupshup'
  | 'official'
  | 'verified'
  | 'emoji_restricted'
  | 'pending'
  | 'private';
type UserSort = 'last_active' | 'newest' | 'sparks' | 'messages' | 'name';
type AdminSection = 'overview' | 'users' | 'channels' | 'alerts' | 'reports' | 'chat_opens';

interface GroupChannelSnapshot {
  id: string;
  group_name?: string | null;
  group_description?: string | null;
  group_avatar?: string | null;
  participants: string[];
  nicknames?: Record<string, string>;
  last_message_at?: string | null;
}

interface UserActivityStats {
  sparksCount: number;
  sparkLikesReceived: number;
  blinksCount: number;
  activeBlinksCount: number;
  followersCount: number;
  followingCount: number;
  messagesSent: number;
  chatsCount: number;
}

interface PlatformStatsSnapshot {
  totalChats: number;
  groupChats: number;
  totalMessages: number;
  messages24h: number;
  totalSparks: number;
  totalBlinks: number;
  activeBlinks: number;
  pendingMessageRequests: number;
  pendingFollowRequests: number;
  perUserMessages: Record<string, number>;
  perUserChats: Record<string, number>;
  perUserTotalBlinks: Record<string, number>;
  groupChannels: GroupChannelSnapshot[];
  fetchedAt: string;
}

function isWithinHours(iso: string | undefined | null, hours: number): boolean {
  if (!iso) return false;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return false;
  return Date.now() - ms <= hours * 60 * 60 * 1000;
}

function formatRelativeTime(iso?: string | null): string {
  if (!iso) return 'Never';
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return 'Unknown';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 45) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ms).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatExactDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function escapeCsvCell(value: unknown): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function AdminPanel({
  isOpen,
  onClose,
  isOwnerAdmin,
  authenticatedEmail,
  onViewProfile,
  onStartChat,
}: AdminPanelProps) {
  const {
    isPreviewMode,
    currentUser,
    users,
    sparks,
    blinks,
    follows,
    chats,
    messagesByChat,
    messageRequests,
    followRequests,
    isUserOnline,
    setUserVerificationTier,
    setUserRestrictedEmojis,
    toggleChatOfficialChannel,
    toggleChatBroadcastMode,
    refreshWorkspaceData,
  } = useApp();

  const verifiedAccess =
    isOwnerAdmin &&
    canAccessAdminPanel({
      isPreviewMode,
      authenticatedEmail,
      currentUser,
    });

  const [activeSection, setActiveSection] = useState<AdminSection>('overview');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [sortBy, setSortBy] = useState<UserSort>('last_active');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [emojiRestrictionInput, setEmojiRestrictionInput] = useState('');
  const [emojiRestrictionError, setEmojiRestrictionError] = useState<string | null>(null);
  const [showAdminEmojiPicker, setShowAdminEmojiPicker] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [statsSnapshot, setStatsSnapshot] = useState<PlatformStatsSnapshot | null>(null);
  const [reports, setReports] = useState<ModerationReportRecord[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportFilter, setReportFilter] = useState<'all' | ReportStatus>('open');
  const [chatOpenLogs, setChatOpenLogs] = useState<
    Array<{
      viewerUserId: string;
      chatId: string;
      targetUserId?: string | null;
      targetName?: string;
      isGroup?: boolean;
      openedAt: string;
    }>
  >([]);
  const [serverChatOpens, setServerChatOpens] = useState<
    Array<{
      viewerUserId: string;
      chatId: string;
      targetUserId?: string | null;
      targetName?: string;
      isGroup?: boolean;
      openCount: number;
      lastOpenedAt: string;
    }>
  >([]);
  const [chatOpenQuery, setChatOpenQuery] = useState('');
  const [chatOpenUserFilter, setChatOpenUserFilter] = useState<string>('all');

  const loadChatOpenLogs = useCallback(() => {
    try {
      const raw = localStorage.getItem('tashaan_chat_open_logs_v1');
      const parsed = raw ? JSON.parse(raw) : [];
      setChatOpenLogs(Array.isArray(parsed) ? parsed : []);
    } catch {
      setChatOpenLogs([]);
    }

    if (typeof fetch !== 'undefined') {
      void fetch('/api/chat-opens', { cache: 'no-store' })
        .then(async (res) => {
          if (!res.ok) return;
          const json = (await res.json()) as {
            records?: Array<{
              viewerUserId: string;
              chatId: string;
              targetUserId?: string | null;
              targetName?: string;
              isGroup?: boolean;
              openCount: number;
              lastOpenedAt: string;
            }>;
          };
          if (Array.isArray(json.records)) {
            setServerChatOpens(json.records);
          }
        })
        .catch(() => {
          // ignore fetch errors when offline
        });
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      loadChatOpenLogs();
    }
  }, [isOpen, loadChatOpenLogs]);

  useEffect(() => {
    if (!isOpen || !verifiedAccess || (activeSection !== 'chat_opens' && !selectedUserId)) return;
    loadChatOpenLogs();
    const localTimer = window.setInterval(() => {
      loadChatOpenLogs();
    }, 3000);
    const remoteTimer = window.setInterval(() => {
      void refreshWorkspaceData();
    }, 10000);
    return () => {
      window.clearInterval(localTimer);
      window.clearInterval(remoteTimer);
    };
  }, [isOpen, verifiedAccess, activeSection, selectedUserId, loadChatOpenLogs, refreshWorkspaceData]);

  const usersById = useMemo(() => {
    const map = new Map<string, UserProfile>();
    for (const u of users) {
      map.set(u.id, u);
    }
    return map;
  }, [users]);

  const aggregatedChatOpens = useMemo(() => {
    type AggregatedOpenItem = {
      viewerUserId: string;
      chatId: string;
      targetUserId: string | null;
      targetName?: string;
      isGroup: boolean;
      openCount: number;
      lastOpenedAt: string;
    };

    const localMap = new Map<string, AggregatedOpenItem>();
    for (const log of chatOpenLogs) {
      if (!log.viewerUserId || !log.chatId) continue;
      const key = `${log.viewerUserId}:${log.chatId}`;
      const existing = localMap.get(key);
      if (existing) {
        existing.openCount += 1;
        if (log.targetUserId && !existing.targetUserId) existing.targetUserId = log.targetUserId;
        if (log.targetName && !existing.targetName) existing.targetName = log.targetName;
        if (log.isGroup) existing.isGroup = true;
        if (new Date(log.openedAt).getTime() > new Date(existing.lastOpenedAt).getTime()) {
          existing.lastOpenedAt = log.openedAt;
        }
      } else {
        localMap.set(key, {
          viewerUserId: log.viewerUserId,
          chatId: log.chatId,
          targetUserId: log.targetUserId ?? null,
          targetName: log.targetName,
          isGroup: Boolean(log.isGroup),
          openCount: 1,
          lastOpenedAt: log.openedAt || new Date().toISOString(),
        });
      }
    }

    const mergedMap = new Map<string, AggregatedOpenItem>(localMap);

    const mergeRecord = (
      viewerId: string,
      entry: {
        chatId: string;
        targetUserId?: string | null;
        targetName?: string;
        isGroup?: boolean;
        openCount?: number;
        lastOpenedAt?: string;
      }
    ) => {
      if (!viewerId || !entry.chatId) return;
      const key = `${viewerId}:${entry.chatId}`;
      const existing = mergedMap.get(key);
      const entryTime = new Date(entry.lastOpenedAt || 0).getTime();
      const existingTime = existing ? new Date(existing.lastOpenedAt || 0).getTime() : 0;
      if (existing) {
        existing.openCount = Math.max(existing.openCount, entry.openCount || 1);
        if (entry.targetUserId && !existing.targetUserId) existing.targetUserId = entry.targetUserId;
        if (entry.targetName && !existing.targetName) existing.targetName = entry.targetName;
        if (entry.isGroup) existing.isGroup = true;
        if (entryTime > existingTime && entry.lastOpenedAt) {
          existing.lastOpenedAt = entry.lastOpenedAt;
        }
      } else {
        mergedMap.set(key, {
          viewerUserId: viewerId,
          chatId: entry.chatId,
          targetUserId: entry.targetUserId ?? null,
          targetName: entry.targetName,
          isGroup: Boolean(entry.isGroup),
          openCount: Math.max(1, entry.openCount || 1),
          lastOpenedAt: entry.lastOpenedAt || new Date().toISOString(),
        });
      }
    };

    for (const rec of serverChatOpens) {
      mergeRecord(rec.viewerUserId, rec);
    }

    for (const u of users) {
      const stats = u.vault_settings?.chatOpenStats;
      if (!stats || typeof stats !== 'object') continue;
      for (const entry of Object.values(stats)) {
        if (entry) mergeRecord(u.id, entry);
      }
    }

    // Enrich missing target info from known chats
    for (const item of mergedMap.values()) {
      const chat = chats.find((c) => c.id === item.chatId);
      if (chat) {
        if (chat.is_group) {
          item.isGroup = true;
          item.targetName = item.targetName || chat.group_name || 'Group Chat';
        } else if (!item.targetUserId) {
          const otherId = chat.participants.find((p) => p !== item.viewerUserId) || null;
          if (otherId) item.targetUserId = otherId;
        }
      }
      if (!item.isGroup && item.targetUserId && !item.targetName) {
        const tUser = usersById.get(item.targetUserId);
        if (tUser) item.targetName = tUser.display_name || tUser.handle;
      }
    }

    return Array.from(mergedMap.values()).sort(
      (a, b) =>
        new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime() ||
        b.openCount - a.openCount
    );
  }, [chatOpenLogs, chats, serverChatOpens, users, usersById]);

  const filteredChatOpens = useMemo(() => {
    const q = chatOpenQuery.trim().toLowerCase();
    return aggregatedChatOpens.filter((item) => {
      if (chatOpenUserFilter !== 'all' && item.viewerUserId !== chatOpenUserFilter) {
        return false;
      }
      if (!q) return true;
      const viewer = usersById.get(item.viewerUserId);
      const viewerName = (viewer?.display_name || viewer?.handle || item.viewerUserId).toLowerCase();
      const targetUser = item.targetUserId ? usersById.get(item.targetUserId) : null;
      const targetName = (
        item.targetName ||
        (targetUser ? `${targetUser.display_name} ${targetUser.handle}` : '') ||
        item.chatId
      ).toLowerCase();
      return viewerName.includes(q) || targetName.includes(q);
    });
  }, [aggregatedChatOpens, chatOpenQuery, chatOpenUserFilter, usersById]);

  const groupedChatOpensByUser = useMemo(() => {
    const groups = new Map<
      string,
      {
        viewerUserId: string;
        viewer: UserProfile | undefined;
        totalOpens: number;
        lastOpenedAt: string;
        items: typeof filteredChatOpens;
      }
    >();

    for (const item of filteredChatOpens) {
      const existing = groups.get(item.viewerUserId);
      if (existing) {
        existing.totalOpens += item.openCount;
        if (new Date(item.lastOpenedAt).getTime() > new Date(existing.lastOpenedAt).getTime()) {
          existing.lastOpenedAt = item.lastOpenedAt;
        }
        existing.items.push(item);
      } else {
        groups.set(item.viewerUserId, {
          viewerUserId: item.viewerUserId,
          viewer: usersById.get(item.viewerUserId),
          totalOpens: item.openCount,
          lastOpenedAt: item.lastOpenedAt,
          items: [item],
        });
      }
    }

    const list = Array.from(groups.values());
    for (const g of list) {
      g.items.sort(
        (a, b) =>
          b.openCount - a.openCount ||
          new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime()
      );
    }
    return list.sort(
      (a, b) =>
        new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime() ||
        b.totalOpens - a.totalOpens
    );
  }, [filteredChatOpens, usersById]);

  const clearChatOpenLogs = () => {
    try {
      localStorage.removeItem('tashaan_chat_open_logs_v1');
      setChatOpenLogs([]);
    } catch {
      // ignore
    }
  };

  const refreshReportsList = useCallback(async () => {
    setLoadingReports(true);
    try {
      const nextReports = await fetchModerationReports();
      setReports(nextReports);
    } finally {
      setLoadingReports(false);
    }
  }, []);

  const loadDetailedStats = useCallback(async () => {
    if (!verifiedAccess || !isOpen) return;
    setLoadingStats(true);
    try {
      await Promise.all([refreshWorkspaceData(), refreshReportsList()]);
      if (!isSupabaseConfigured) return;

      const dayAgoIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const nowIso = new Date().toISOString();

      const [
        chatsRes,
        messagesCountRes,
        messagesRecentCountRes,
        messagesSendersRes,
        sparksCountRes,
        allBlinksRes,
        pendingMsgReqRes,
        pendingFollowReqRes,
      ] = await Promise.allSettled([
        supabase
          .from('chats')
          .select(
            'id, is_group, group_name, group_description, group_avatar, participants, nicknames, last_message_at'
          ),
        supabase.from('messages').select('id', { count: 'exact', head: true }),
        supabase
          .from('messages')
          .select('id', { count: 'exact', head: true })
          .gte('created_at', dayAgoIso),
        supabase
          .from('messages')
          .select('sender_id')
          .order('created_at', { ascending: false })
          .limit(3000),
        supabase.from('sparks').select('id', { count: 'exact', head: true }),
        supabase.from('blinks').select('id, author_id, expires_at'),
        supabase
          .from('message_requests')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending'),
        supabase
          .from('follow_requests')
          .select('id', { count: 'exact', head: true })
          .eq('status', 'pending'),
      ]);

      const chatRows =
        chatsRes.status === 'fulfilled' && chatsRes.value.data
          ? (chatsRes.value.data as Array<{
              id: string;
              is_group: boolean;
              group_name?: string | null;
              group_description?: string | null;
              group_avatar?: string | null;
              participants: string[];
              nicknames?: Record<string, string>;
              last_message_at?: string | null;
            }>)
          : chats;

      const perUserChats: Record<string, number> = {};
      for (const c of chatRows) {
        for (const pid of c.participants || []) {
          perUserChats[pid] = (perUserChats[pid] || 0) + 1;
        }
      }

      const perUserMessages: Record<string, number> = {};
      if (messagesSendersRes.status === 'fulfilled' && messagesSendersRes.value.data) {
        for (const m of messagesSendersRes.value.data as Array<{ sender_id: string }>) {
          perUserMessages[m.sender_id] = (perUserMessages[m.sender_id] || 0) + 1;
        }
      }

      const blinkRows =
        allBlinksRes.status === 'fulfilled' && allBlinksRes.value.data
          ? (allBlinksRes.value.data as Array<{ id: string; author_id: string; expires_at: string }>)
          : blinks;

      const perUserTotalBlinks: Record<string, number> = {};
      let activeBlinkTotal = 0;
      for (const b of blinkRows) {
        perUserTotalBlinks[b.author_id] = (perUserTotalBlinks[b.author_id] || 0) + 1;
        if (b.expires_at > nowIso) activeBlinkTotal += 1;
      }

      const groupChannels: GroupChannelSnapshot[] = chatRows
        .filter((c) => c.is_group)
        .map((c) => ({
          id: c.id,
          group_name: c.group_name,
          group_description: c.group_description,
          group_avatar: c.group_avatar,
          participants: c.participants || [],
          nicknames: c.nicknames || {},
          last_message_at: c.last_message_at,
        }));

      setStatsSnapshot({
        totalChats: chatRows.length,
        groupChats: groupChannels.length,
        totalMessages:
          messagesCountRes.status === 'fulfilled' && typeof messagesCountRes.value.count === 'number'
            ? messagesCountRes.value.count
            : Object.values(messagesByChat).reduce((acc, arr) => acc + arr.length, 0),
        messages24h:
          messagesRecentCountRes.status === 'fulfilled' &&
          typeof messagesRecentCountRes.value.count === 'number'
            ? messagesRecentCountRes.value.count
            : 0,
        totalSparks:
          sparksCountRes.status === 'fulfilled' && typeof sparksCountRes.value.count === 'number'
            ? sparksCountRes.value.count
            : sparks.length,
        totalBlinks: blinkRows.length,
        activeBlinks: activeBlinkTotal,
        pendingMessageRequests:
          pendingMsgReqRes.status === 'fulfilled' && typeof pendingMsgReqRes.value.count === 'number'
            ? pendingMsgReqRes.value.count
            : messageRequests.filter((r) => r.status === 'pending').length,
        pendingFollowRequests:
          pendingFollowReqRes.status === 'fulfilled' &&
          typeof pendingFollowReqRes.value.count === 'number'
            ? pendingFollowReqRes.value.count
            : followRequests.filter((r) => r.status === 'pending').length,
        perUserMessages,
        perUserChats,
        perUserTotalBlinks,
        groupChannels,
        fetchedAt: new Date().toISOString(),
      });
    } finally {
      setLoadingStats(false);
    }
  }, [
    blinks,
    chats,
    followRequests,
    isOpen,
    messageRequests,
    messagesByChat,
    refreshReportsList,
    refreshWorkspaceData,
    sparks.length,
    verifiedAccess,
  ]);

  useEffect(() => {
    if (isOpen && verifiedAccess) {
      loadDetailedStats();
    }
  }, [isOpen, verifiedAccess, loadDetailedStats]);

  useEffect(() => {
    if (!isOpen || !verifiedAccess) return;
    if (activeSection === 'reports') {
      void refreshReportsList();
    }

    const onReportsUpdated = () => {
      void refreshReportsList();
    };
    window.addEventListener(REPORTS_UPDATED_EVENT, onReportsUpdated);

    const pollIntervalMs = activeSection === 'reports' ? 6000 : 15000;
    const pollTimer = window.setInterval(() => {
      void refreshReportsList();
    }, pollIntervalMs);

    const channel = isSupabaseConfigured
      ? supabase
          .channel('admin-moderation-reports')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'moderation_reports' },
            () => {
              void refreshReportsList();
            }
          )
          .subscribe()
      : null;

    return () => {
      window.removeEventListener(REPORTS_UPDATED_EVENT, onReportsUpdated);
      window.clearInterval(pollTimer);
      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [activeSection, isOpen, refreshReportsList, verifiedAccess]);

  // Close the docked inspector before closing the full-screen console on Escape
  useEffect(() => {
    if (!isOpen || !verifiedAccess || !selectedUserId) return;
    const onCaptureEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setSelectedUserId(null);
      }
    };
    window.addEventListener('keydown', onCaptureEscape, true);
    return () => window.removeEventListener('keydown', onCaptureEscape, true);
  }, [isOpen, selectedUserId, verifiedAccess]);

  const userStatsMap = useMemo(() => {
    const map: Record<string, UserActivityStats> = {};
    const nowIso = new Date().toISOString();

    for (const u of users) {
      map[u.id] = {
        sparksCount: 0,
        sparkLikesReceived: 0,
        blinksCount: statsSnapshot?.perUserTotalBlinks[u.id] ?? 0,
        activeBlinksCount: 0,
        followersCount: 0,
        followingCount: 0,
        messagesSent: statsSnapshot?.perUserMessages[u.id] ?? 0,
        chatsCount: statsSnapshot?.perUserChats[u.id] ?? 0,
      };
    }

    for (const s of sparks) {
      if (!map[s.author_id]) continue;
      map[s.author_id].sparksCount += 1;
      map[s.author_id].sparkLikesReceived += s.likes?.length || 0;
    }

    for (const b of blinks) {
      if (!map[b.author_id]) continue;
      if (b.expires_at > nowIso) {
        map[b.author_id].activeBlinksCount += 1;
      }
      if (!statsSnapshot) {
        map[b.author_id].blinksCount += 1;
      }
    }

    for (const f of follows) {
      if (map[f.following_id]) map[f.following_id].followersCount += 1;
      if (map[f.follower_id]) map[f.follower_id].followingCount += 1;
    }

    if (!statsSnapshot) {
      for (const c of chats) {
        for (const pid of c.participants || []) {
          if (map[pid]) map[pid].chatsCount += 1;
        }
      }
      for (const arr of Object.values(messagesByChat)) {
        for (const m of arr) {
          if (map[m.sender_id]) map[m.sender_id].messagesSent += 1;
        }
      }
    }

    return map;
  }, [blinks, chats, follows, messagesByChat, sparks, statsSnapshot, users]);

  const overview = useMemo(() => {
    const totalUsers = users.length;
    const onlineCount = users.filter((u) => isUserOnline(u)).length;
    const active24hCount = users.filter(
      (u) => isUserOnline(u) || isWithinHours(u.last_seen, 24)
    ).length;
    const gupshupCount = users.filter((u) => getUserVerificationTier(u) === 'gupshup').length;
    const officialCount = users.filter((u) => getUserVerificationTier(u) === 'official').length;
    const verifiedCount = users.filter((u) => u.is_verified).length;
    const blueOnlyCount = users.filter((u) => getUserVerificationTier(u) === 'verified').length;
    const onboardedCount = users.filter((u) => u.onboarding_completed).length;
    const pendingOnboardingCount = totalUsers - onboardedCount;
    const privateCount = users.filter((u) => u.is_private).length;
    const emojiRestrictedCount = users.filter(
      (u) => getEffectiveRestrictedEmojis(u.vault_settings).length > 0
    ).length;
    const nowIso = new Date().toISOString();
    const activeNotesCount = users.filter(
      (u) => u.active_note && u.active_note.expiresAt > nowIso
    ).length;

    return {
      totalUsers,
      onlineCount,
      active24hCount,
      gupshupCount,
      officialCount,
      verifiedCount,
      blueOnlyCount,
      onboardedCount,
      pendingOnboardingCount,
      privateCount,
      emojiRestrictedCount,
      activeNotesCount,
      onboardingPct: totalUsers > 0 ? Math.round((onboardedCount / totalUsers) * 100) : 0,
      active24hPct: totalUsers > 0 ? Math.round((active24hCount / totalUsers) * 100) : 0,
      totalChats: statsSnapshot?.totalChats ?? chats.length,
      groupChats: statsSnapshot?.groupChats ?? chats.filter((c) => c.is_group).length,
      totalMessages:
        statsSnapshot?.totalMessages ??
        Object.values(messagesByChat).reduce((sum, arr) => sum + arr.length, 0),
      messages24h: statsSnapshot?.messages24h ?? 0,
      totalSparks: statsSnapshot?.totalSparks ?? sparks.length,
      totalBlinks: statsSnapshot?.totalBlinks ?? blinks.length,
      activeBlinks:
        statsSnapshot?.activeBlinks ?? blinks.filter((b) => b.expires_at > nowIso).length,
      totalFollows: follows.length,
      pendingRequests:
        (statsSnapshot?.pendingMessageRequests ??
          messageRequests.filter((r) => r.status === 'pending').length) +
        (statsSnapshot?.pendingFollowRequests ??
          followRequests.filter((r) => r.status === 'pending').length),
    };
  }, [
    blinks,
    chats,
    followRequests,
    follows.length,
    messageRequests,
    messagesByChat,
    isUserOnline,
    sparks.length,
    statsSnapshot,
    users,
  ]);

  const allGroupChannels = useMemo<GroupChannelSnapshot[]>(() => {
    const source: GroupChannelSnapshot[] =
      statsSnapshot?.groupChannels ??
      chats
        .filter((c) => c.is_group)
        .map((c) => ({
          id: c.id,
          group_name: c.group_name,
          group_description: c.group_description,
          group_avatar: c.group_avatar,
          participants: c.participants || [],
          nicknames: c.nicknames || {},
          last_message_at: c.last_message_at,
        }));

    return [...source].sort((a, b) => {
      const aRank =
        a.nicknames?.[OFFICIAL_CHAT_KEY] === GUPSHUP_CHAT_VALUE
          ? 2
          : a.nicknames?.[OFFICIAL_CHAT_KEY] === '1'
          ? 1
          : 0;
      const bRank =
        b.nicknames?.[OFFICIAL_CHAT_KEY] === GUPSHUP_CHAT_VALUE
          ? 2
          : b.nicknames?.[OFFICIAL_CHAT_KEY] === '1'
          ? 1
          : 0;
      if (aRank !== bRank) return bRank - aRank;
      return (b.last_message_at || '').localeCompare(a.last_message_at || '');
    });
  }, [chats, statsSnapshot?.groupChannels]);

  const groupChannels = useMemo<GroupChannelSnapshot[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allGroupChannels;
    return allGroupChannels.filter(
      (ch) =>
        (ch.group_name || '').toLowerCase().includes(q) ||
        (ch.group_description || '').toLowerCase().includes(q) ||
        ch.id.toLowerCase().includes(q)
    );
  }, [allGroupChannels, query]);

  const officialChannelsCount = useMemo(
    () =>
      allGroupChannels.filter((c) => {
        const val = c.nicknames?.[OFFICIAL_CHAT_KEY];
        return val === '1' || val === GUPSHUP_CHAT_VALUE;
      }).length,
    [allGroupChannels]
  );

  const recentActiveUsers = useMemo(
    () =>
      [...users]
        .sort((a, b) => {
          const aOnline = isUserOnline(a) ? 1 : 0;
          const bOnline = isUserOnline(b) ? 1 : 0;
          if (aOnline !== bOnline) return bOnline - aOnline;
          return new Date(b.last_seen).getTime() - new Date(a.last_seen).getTime();
        })
        .slice(0, 5),
    [isUserOnline, users]
  );

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = users.filter((u) => {
      if (filter === 'online' && !isUserOnline(u)) return false;
      if (
        filter === 'active24h' &&
        !isUserOnline(u) &&
        !isWithinHours(u.last_seen, 24)
      ) {
        return false;
      }
      if (filter === 'gupshup' && getUserVerificationTier(u) !== 'gupshup') return false;
      if (filter === 'official' && getUserVerificationTier(u) !== 'official') return false;
      if (filter === 'verified' && getUserVerificationTier(u) !== 'verified') return false;
      if (
        filter === 'emoji_restricted' &&
        getEffectiveRestrictedEmojis(u.vault_settings).length === 0
      ) {
        return false;
      }
      if (filter === 'pending' && u.onboarding_completed) return false;
      if (filter === 'private' && !u.is_private) return false;

      if (!q) return true;
      return (
        u.display_name.toLowerCase().includes(q) ||
        u.handle.toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.vibe || '').toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });

    return [...base].sort((a, b) => {
      if (sortBy === 'name') {
        return a.display_name.localeCompare(b.display_name);
      }
      if (sortBy === 'newest') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      if (sortBy === 'sparks') {
        return (userStatsMap[b.id]?.sparksCount || 0) - (userStatsMap[a.id]?.sparksCount || 0);
      }
      if (sortBy === 'messages') {
        return (userStatsMap[b.id]?.messagesSent || 0) - (userStatsMap[a.id]?.messagesSent || 0);
      }
      const aOnline = isUserOnline(a) ? 1 : 0;
      const bOnline = isUserOnline(b) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      return new Date(b.last_seen).getTime() - new Date(a.last_seen).getTime();
    });
  }, [filter, isUserOnline, query, sortBy, userStatsMap, users]);

  const openReportsCount = useMemo(
    () => reports.filter((r) => r.status === 'open').length,
    [reports]
  );

  const filteredReports = useMemo(
    () => (reportFilter === 'all' ? reports : reports.filter((r) => r.status === reportFilter)),
    [reportFilter, reports]
  );

  if (!isOpen || !verifiedAccess) return null;

  const selectedUser = selectedUserId
    ? users.find((u) => u.id === selectedUserId) || null
    : null;
  const selectedStats = selectedUser ? userStatsMap[selectedUser.id] : null;

  const handleCopy = (key: string, text: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSetVerificationTier = (targetUserId: string, tier: VerificationTier) => {
    if (!verifiedAccess) return;
    setUserVerificationTier(targetUserId, tier);
  };

  const handleAddRestrictedEmojis = (targetUser: UserProfile, rawInput: string) => {
    if (!verifiedAccess) return;
    const parsed = extractEmojisFromText(rawInput);
    if (parsed.length === 0) {
      setEmojiRestrictionError('Enter or pick at least one valid emoji.');
      return;
    }
    const existing = getEffectiveRestrictedEmojis(targetUser.vault_settings);
    const seen = new Set(existing.map((em) => normalizeEmojiKey(em)));
    const additions: string[] = [];
    for (const emoji of parsed) {
      const key = normalizeEmojiKey(emoji);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      additions.push(emoji);
    }
    if (additions.length === 0) {
      setEmojiRestrictionError('That emoji is already restricted for this user.');
      return;
    }
    const next = [...existing, ...additions].slice(0, MAX_RESTRICTED_EMOJIS_PER_USER);
    setEmojiRestrictionError(null);
    setEmojiRestrictionInput('');
    void setUserRestrictedEmojis(targetUser.id, next);
  };

  const handleToggleSingleRestrictedEmoji = (targetUser: UserProfile, emoji: string) => {
    if (!verifiedAccess) return;
    const targetKey = normalizeEmojiKey(emoji);
    const existing = getEffectiveRestrictedEmojis(targetUser.vault_settings);
    const exists = existing.some((em) => normalizeEmojiKey(em) === targetKey);
    const next = exists
      ? existing.filter((em) => normalizeEmojiKey(em) !== targetKey)
      : [...existing, emoji].slice(0, MAX_RESTRICTED_EMOJIS_PER_USER);
    setEmojiRestrictionError(null);
    void setUserRestrictedEmojis(targetUser.id, next);
  };

  const handleClearRestrictedEmojis = (targetUser: UserProfile) => {
    if (!verifiedAccess) return;
    setEmojiRestrictionError(null);
    void setUserRestrictedEmojis(targetUser.id, []);
  };

  const handleSetChannelTier = (
    channel: GroupChannelSnapshot,
    nextTier: 'none' | 'official' | 'gupshup'
  ) => {
    if (!verifiedAccess) return;
    const nextNicknames = { ...(channel.nicknames || {}) };
    if (nextTier === 'gupshup') {
      nextNicknames[OFFICIAL_CHAT_KEY] = GUPSHUP_CHAT_VALUE;
    } else if (nextTier === 'official') {
      nextNicknames[OFFICIAL_CHAT_KEY] = '1';
    } else {
      delete nextNicknames[OFFICIAL_CHAT_KEY];
    }
    setStatsSnapshot((prev) =>
      prev
        ? {
            ...prev,
            groupChannels: prev.groupChannels.map((c) =>
              c.id === channel.id ? { ...c, nicknames: nextNicknames } : c
            ),
          }
        : prev
    );
    toggleChatOfficialChannel(channel.id, nextTier, channel.nicknames);
  };

  const handleToggleChannelBroadcast = (channel: GroupChannelSnapshot, nextBroadcast: boolean) => {
    if (!verifiedAccess) return;
    const nextNicknames = { ...(channel.nicknames || {}) };
    if (nextBroadcast) {
      nextNicknames[BROADCAST_CHAT_KEY] = '1';
    } else {
      delete nextNicknames[BROADCAST_CHAT_KEY];
    }
    setStatsSnapshot((prev) =>
      prev
        ? {
            ...prev,
            groupChannels: prev.groupChannels.map((c) =>
              c.id === channel.id ? { ...c, nicknames: nextNicknames } : c
            ),
          }
        : prev
    );
    toggleChatBroadcastMode(channel.id, nextBroadcast, channel.nicknames);
  };

  const handleExportCsv = () => {
    const headers = [
      'Display Name',
      'Handle',
      'Email',
      'Status',
      'Last Active',
      'Joined At',
      'Verification Tier',
      'Onboarding Completed',
      'Private Account',
      'Sparks',
      'Active Blinks',
      'Followers',
      'Following',
      'Messages Sent',
      'Chats',
      'User ID',
    ];
    const rows = filteredUsers.map((u) => {
      const st = userStatsMap[u.id];
      const live = isUserOnline(u);
      const tier = getUserVerificationTier(u);
      return [
        u.display_name,
        `@${u.handle}`,
        u.email || '',
        live ? 'Online' : 'Offline',
        u.last_seen,
        u.created_at,
        tier === 'gupshup'
          ? 'Tashaan Official'
          : tier === 'official'
          ? 'Official'
          : tier === 'verified'
          ? 'Verified'
          : 'None',
        u.onboarding_completed ? 'Yes' : 'No',
        u.is_private ? 'Yes' : 'No',
        st?.sparksCount ?? 0,
        st?.activeBlinksCount ?? 0,
        st?.followersCount ?? 0,
        st?.followingCount ?? 0,
        st?.messagesSent ?? 0,
        st?.chatsCount ?? 0,
        u.id,
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    const csv = [headers.map(escapeCsvCell).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tashaan-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const openUsersWithFilter = (nextFilter: UserFilter) => {
    setActiveSection('users');
    setFilter(nextFilter);
  };

  const filterChips: { id: UserFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: overview.totalUsers },
    { id: 'online', label: 'Online', count: overview.onlineCount },
    { id: 'active24h', label: '24h Active', count: overview.active24hCount },
    { id: 'gupshup', label: 'Tashaan Official', count: overview.gupshupCount },
    { id: 'official', label: 'Official Main', count: overview.officialCount },
    { id: 'verified', label: 'Blue Tick', count: overview.blueOnlyCount },
    { id: 'emoji_restricted', label: 'Emoji Restricted', count: overview.emojiRestrictedCount },
    { id: 'pending', label: 'Incomplete', count: overview.pendingOnboardingCount },
    { id: 'private', label: 'Private', count: overview.privateCount },
  ];

  const handleReportStatusChange = async (reportId: string, nextStatus: ReportStatus) => {
    const resolvedAt = nextStatus === 'open' ? null : new Date().toISOString();
    setReports((prev) =>
      prev.map((r) => (r.id === reportId ? { ...r, status: nextStatus, resolved_at: resolvedAt } : r))
    );
    await updateModerationReportStatus(reportId, nextStatus);
  };

  const sectionMeta: Record<AdminSection, { title: string; subtitle: string }> = {
    overview: {
      title: 'Platform Overview',
      subtitle: `${overview.totalUsers} accounts · ${overview.onlineCount} online · ${officialChannelsCount} official channels`,
    },
    users: {
      title: 'Accounts & Verification',
      subtitle: `${filteredUsers.length} of ${overview.totalUsers} accounts shown · manage profiles & badges`,
    },
    channels: {
      title: 'Official Channels & Groups',
      subtitle: `${officialChannelsCount} official main channels across ${overview.groupChats} group chats`,
    },
    alerts: {
      title: 'Official Updates & Alert Broadcasts',
      subtitle: `Deliver verified announcements, release notes & alerts to all ${overview.totalUsers} users`,
    },
    reports: {
      title: 'Moderation & Safety Queue',
      subtitle: `${openReportsCount} open report${openReportsCount === 1 ? '' : 's'} · ${reports.length} total logged`,
    },
    chat_opens: {
      title: 'Chat Open Analytics',
      subtitle: `${aggregatedChatOpens.length} total chat open records · track who opened whose chat & how many times`,
    },
  };

  const navItems: {
    id: AdminSection;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard },
    {
      id: 'users',
      label: 'Accounts & Badges',
      shortLabel: 'Accounts',
      icon: Users,
      count: overview.totalUsers,
    },
    {
      id: 'channels',
      label: 'Official Channels',
      shortLabel: 'Channels',
      icon: Radio,
      count: overview.groupChats,
    },
    {
      id: 'alerts',
      label: 'Official Alerts',
      shortLabel: 'Alerts',
      icon: Megaphone,
    },
    {
      id: 'reports',
      label: 'Moderation Reports',
      shortLabel: 'Reports',
      icon: Flag,
      count: openReportsCount,
    },
    {
      id: 'chat_opens',
      label: 'Chat Open Analytics',
      shortLabel: 'Chat Opens',
      icon: MessageCircle,
      count: aggregatedChatOpens.length,
    },
  ];

  const renderBadgeSegmented = (user: UserProfile, compact = false) => {
    const tier = getUserVerificationTier(user);
    return (
      <div className="inline-flex items-center p-0.5 rounded-lg bg-[#06070c] border border-white/[0.08]">
        {(['none', 'verified', 'official', 'gupshup'] as VerificationTier[]).map((option) => {
          const active = tier === option;
          const label =
            option === 'none'
              ? 'None'
              : option === 'verified'
              ? 'Blue Tick'
              : option === 'official'
              ? 'Official'
              : 'Tashaan';
          return (
            <button
              key={option}
              type="button"
              onClick={() => handleSetVerificationTier(user.id, option)}
              title={
                option === 'gupshup'
                  ? 'Tashaan Official — exclusive to first-party Tashaan accounts'
                  : undefined
              }
              className={`${
                compact ? 'min-h-[34px] px-2 text-[11px]' : 'min-h-[30px] px-2 text-[11px]'
              } rounded-md font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? option === 'gupshup'
                    ? 'bg-gradient-to-r from-fuchsia-500/25 via-purple-500/25 to-indigo-500/25 text-fuchsia-200 border border-fuchsia-400/45'
                    : option === 'official'
                    ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/35'
                    : option === 'verified'
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-500/35'
                    : 'bg-white/12 text-white border border-white/15'
                  : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div
      role="region"
      aria-label="Tashaan Owner Admin Workspace"
      className="fixed inset-0 z-50 w-full h-[100dvh] bg-[#06070c] text-zinc-100 flex flex-col md:flex-row overflow-hidden"
    >
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:flex md:w-60 lg:w-64 shrink-0 flex-col bg-[#0a0c13] border-r border-white/[0.08]">
        <div className="px-4 h-16 border-b border-white/[0.08] flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4.5 h-4.5 text-blue-400" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-white tracking-tight truncate">
              Tashaan Admin
            </div>
            <div className="text-[11px] text-zinc-400 truncate">Owner Workspace</div>
          </div>
        </div>

        <div className="px-3 pt-3 pb-2 border-b border-white/[0.07]">
          <button
            type="button"
            onClick={onClose}
            className="w-full min-h-[40px] px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-semibold text-zinc-200 hover:text-white flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span>Back to Tashaan</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <nav aria-label="Admin sections" className="space-y-1">
            <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Console
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`w-full min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white/[0.09] text-white border border-white/[0.12]'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active
                          ? item.id === 'channels'
                            ? 'text-emerald-300'
                            : 'text-blue-400'
                          : 'text-zinc-500'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {typeof item.count === 'number' && (
                    <span className="font-mono-num text-[11px] text-zinc-400 shrink-0">
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="space-y-1 pt-2 border-t border-white/[0.07]">
            <div className="px-2.5 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
              Quick Segments
            </div>
            {[
              { id: 'online' as UserFilter, label: 'Online Now', count: overview.onlineCount },
              {
                id: 'gupshup' as UserFilter,
                label: 'Tashaan Official',
                count: overview.gupshupCount,
              },
              { id: 'official' as UserFilter, label: 'Official Main', count: overview.officialCount },
              { id: 'verified' as UserFilter, label: 'Blue Tick Only', count: overview.blueOnlyCount },
              {
                id: 'pending' as UserFilter,
                label: 'Setup Pending',
                count: overview.pendingOnboardingCount,
              },
              { id: 'private' as UserFilter, label: 'Private Accounts', count: overview.privateCount },
            ].map((seg) => {
              const isSegActive = activeSection === 'users' && filter === seg.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  onClick={() => openUsersWithFilter(seg.id)}
                  className={`w-full min-h-[36px] px-3 rounded-lg text-xs font-medium flex items-center justify-between gap-2 whitespace-nowrap transition-colors ${
                    isSegActive
                      ? 'bg-blue-500/15 text-blue-200'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                  }`}
                >
                  <span className="truncate">{seg.label}</span>
                  <span className="font-mono-num text-[11px] text-zinc-500 shrink-0">
                    {seg.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="px-4 py-3.5 border-t border-white/[0.08] bg-[#080a10] space-y-1 shrink-0">
          <div className="text-[11px] font-semibold text-zinc-400">Signed in as Owner</div>
          <div className="text-xs font-mono text-zinc-200 truncate">
            {authenticatedEmail || currentUser?.email}
          </div>
          {statsSnapshot?.fetchedAt && (
            <div className="text-[11px] font-mono-num text-zinc-500">
              Synced {formatRelativeTime(statsSnapshot.fetchedAt)}
            </div>
          )}
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Mobile Top Navigation */}
        <header className="md:hidden shrink-0 bg-[#0a0c13] border-b border-white/[0.08]">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to Tashaan"
                className="min-h-[44px] px-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>App</span>
              </button>
              <div className="min-w-0">
                <div className="text-sm font-bold text-white truncate">Tashaan Admin</div>
                <div className="text-[11px] font-mono-num text-zinc-400 truncate">
                  {overview.totalUsers} accounts · {overview.onlineCount} online
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={loadDetailedStats}
                disabled={loadingStats}
                aria-label="Refresh stats"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/[0.05] border border-white/[0.08] text-zinc-200 disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${loadingStats ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                aria-label="Export CSV"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-white/[0.05] border border-white/[0.08] text-zinc-200"
              >
                <Download className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="px-3.5 pb-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveSection(item.id)}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 border transition-colors ${
                    active
                      ? 'bg-blue-500/20 border-blue-500/40 text-white'
                      : 'bg-[#06070c] border-white/[0.08] text-zinc-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.shortLabel}</span>
                  {typeof item.count === 'number' && (
                    <span className="font-mono-num text-[11px] opacity-80">{item.count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {/* Desktop Sticky Top Workspace Bar */}
        <header className="hidden md:flex items-center justify-between gap-6 px-6 h-16 shrink-0 border-b border-white/[0.08] bg-[#080a10]">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-zinc-400">
              <span>Admin Console</span>
              <span>/</span>
              <h1 className="text-sm font-bold text-white truncate">
                {sectionMeta[activeSection].title}
              </h1>
            </div>
            <p className="text-[11px] font-mono-num text-zinc-400 truncate mt-0.5">
              {sectionMeta[activeSection].subtitle}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadDetailedStats}
              disabled={loadingStats}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-xs font-semibold text-zinc-200 flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
              <span>{loadingStats ? 'Syncing...' : 'Refresh'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[40px] px-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-xs font-semibold text-zinc-200 flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Exit full-screen admin panel"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] text-zinc-300 hover:text-white shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Workspace Split: Main Content + Docked Right Inspector */}
        <div className="flex-1 min-h-0 flex overflow-hidden relative">
          <main className="flex-1 min-w-0 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            {activeSection === 'overview' && (
              <>
                {/* Unified 4-Column Metric Band */}
                <section
                  aria-label="Platform metrics"
                  className="grid grid-cols-2 xl:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08] rounded-xl border border-white/[0.08] bg-[#0b0e17] overflow-hidden"
                >
                  <div className="p-4 sm:p-5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
                      <span>Total Accounts</span>
                      <Users className="w-4 h-4 text-violet-400 shrink-0" />
                    </div>
                    <div className="text-2xl font-extrabold text-white font-mono-num">
                      {overview.totalUsers}
                    </div>
                    <div className="text-[11px] text-zinc-400 font-mono-num">
                      {overview.onboardedCount} onboarded · {overview.pendingOnboardingCount} pending
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
                      <span>Live &amp; Active</span>
                      <Activity className="w-4 h-4 text-emerald-400 shrink-0" />
                    </div>
                    <div className="text-2xl font-extrabold text-white font-mono-num">
                      {overview.onlineCount}
                      <span className="text-xs font-semibold text-emerald-400 ml-1.5">online</span>
                    </div>
                    <div className="text-[11px] text-zinc-400 font-mono-num">
                      {overview.active24hCount} active in 24h · {overview.active24hPct}%
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
                      <span>Sparks &amp; Blinks</span>
                      <Flame className="w-4 h-4 text-fuchsia-400 shrink-0" />
                    </div>
                    <div className="text-2xl font-extrabold text-white font-mono-num">
                      {overview.totalSparks}
                      <span className="text-xs font-normal text-zinc-400 ml-1.5">sparks</span>
                    </div>
                    <div className="text-[11px] text-zinc-400 font-mono-num">
                      {overview.activeBlinks} live blinks · {overview.activeNotesCount} notes
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 space-y-1.5">
                    <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
                      <span>Chats &amp; Messages</span>
                      <MessageCircle className="w-4 h-4 text-sky-400 shrink-0" />
                    </div>
                    <div className="text-2xl font-extrabold text-white font-mono-num">
                      {overview.totalMessages}
                      <span className="text-xs font-normal text-zinc-400 ml-1.5">msgs</span>
                    </div>
                    <div className="text-[11px] text-zinc-400 font-mono-num">
                      {overview.totalChats} chats ({overview.groupChats} groups) ·{' '}
                      {overview.messages24h} today
                    </div>
                  </div>
                </section>

                {/* 2-Column Platform Health & Recent Active Accounts */}
                <section className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
                  <div className="rounded-xl border border-white/[0.08] bg-[#0b0e17] p-5 flex flex-col justify-between gap-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold text-white">
                          Verification &amp; Health
                        </h2>
                        <p className="text-xs text-zinc-400">
                          Adoption rates and badge allotment across the circle
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openUsersWithFilter('all')}
                        className="text-xs font-semibold text-blue-400 hover:text-blue-300 whitespace-nowrap shrink-0"
                      >
                        Open directory →
                      </button>
                    </div>

                    <div className="space-y-3.5">
                      {[
                        {
                          label: 'Onboarding Completed',
                          valueText: `${overview.onboardedCount}/${overview.totalUsers} (${overview.onboardingPct}%)`,
                          pct: overview.onboardingPct,
                          barClass: 'bg-blue-500',
                        },
                        {
                          label: '24h Active Accounts',
                          valueText: `${overview.active24hCount}/${overview.totalUsers} (${overview.active24hPct}%)`,
                          pct: overview.active24hPct,
                          barClass: 'bg-emerald-500',
                        },
                        {
                          label: 'Tashaan Official Accounts',
                          valueText: `${overview.gupshupCount} allotted`,
                          pct:
                            overview.totalUsers > 0
                              ? Math.round((overview.gupshupCount / overview.totalUsers) * 100)
                              : 0,
                          barClass: 'bg-gradient-to-r from-fuchsia-500 via-purple-500 to-indigo-500',
                        },
                        {
                          label: 'Official Main Accounts',
                          valueText: `${overview.officialCount} allotted`,
                          pct:
                            overview.totalUsers > 0
                              ? Math.round((overview.officialCount / overview.totalUsers) * 100)
                              : 0,
                          barClass: 'bg-emerald-400',
                        },
                        {
                          label: 'Verified Blue Accounts',
                          valueText: `${overview.blueOnlyCount} allotted`,
                          pct:
                            overview.totalUsers > 0
                              ? Math.round((overview.blueOnlyCount / overview.totalUsers) * 100)
                              : 0,
                          barClass: 'bg-sky-400',
                        },
                      ].map((row) => (
                        <div key={row.label} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-zinc-300 font-medium">{row.label}</span>
                            <span className="font-mono-num text-zinc-200">{row.valueText}</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${row.barClass} transition-all duration-300`}
                              style={{ width: `${Math.min(100, Math.max(0, row.pct))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-white/[0.07] flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-zinc-400 font-mono-num">
                      <span>
                        Official Channels{' '}
                        <strong className="text-emerald-300">{officialChannelsCount}</strong>
                      </span>
                      <span>
                        Private <strong className="text-white">{overview.privateCount}</strong>
                      </span>
                      <span>
                        Follow Edges <strong className="text-white">{overview.totalFollows}</strong>
                      </span>
                      <span>
                        Pending Requests{' '}
                        <strong className="text-amber-300">{overview.pendingRequests}</strong>
                      </span>
                    </div>
                  </div>

                  {/* Recent Active Accounts */}
                  <div className="rounded-xl border border-white/[0.08] bg-[#0b0e17] p-5 flex flex-col justify-between gap-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold text-white">Recent Active Accounts</h2>
                        <p className="text-xs text-zinc-400">
                          Click any member to inspect details and allot badges
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openUsersWithFilter('online')}
                        className="text-xs font-semibold text-blue-400 hover:text-blue-300 whitespace-nowrap shrink-0"
                      >
                        {overview.onlineCount} online →
                      </button>
                    </div>

                    {recentActiveUsers.length === 0 ? (
                      <div className="py-8 text-center text-xs text-zinc-400">
                        No registered user accounts available yet.
                      </div>
                    ) : (
                      <div className="divide-y divide-white/[0.06]">
                        {recentActiveUsers.map((u) => {
                          const live = isUserOnline(u);
                          const tier = getUserVerificationTier(u);
                          const st = userStatsMap[u.id];
                          const isSelected = selectedUserId === u.id;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => setSelectedUserId(u.id)}
                              className={`w-full py-2.5 px-2 -mx-2 rounded-lg flex items-center justify-between gap-3 text-left transition-colors ${
                                isSelected ? 'bg-blue-500/10' : 'hover:bg-white/[0.03]'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <img
                                  src={u.avatar_url || getUserAvatarFallback(u.handle)}
                                  alt={u.display_name}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-full object-cover shrink-0 border border-white/10"
                                />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 min-w-0">
                                    <span className="text-xs font-bold text-white truncate">
                                      {u.display_name}
                                    </span>
                                    <VerificationBadge tier={tier} size="sm" />
                                  </div>
                                  <div className="text-[11px] text-zinc-400 truncate font-mono-num">
                                    @{u.handle} · {st?.messagesSent ?? 0} msgs ·{' '}
                                    {st?.sparksCount ?? 0} sparks
                                  </div>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div
                                  className={`text-[11px] font-semibold font-mono-num ${
                                    live ? 'text-emerald-400' : 'text-zinc-400'
                                  }`}
                                >
                                  {live ? 'Online' : formatRelativeTime(u.last_seen)}
                                </div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>

                {/* Official Channels Quick Summary */}
                <section className="rounded-xl border border-white/[0.08] bg-[#0b0e17] overflow-hidden">
                  <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-sm font-bold text-white">
                        Official &amp; Group Channels
                      </h2>
                      <p className="text-xs text-zinc-400 font-mono-num">
                        {officialChannelsCount} official main channels · {allGroupChannels.length}{' '}
                        total groups
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection('channels')}
                      className="min-h-[36px] px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-zinc-200 whitespace-nowrap shrink-0 transition-colors"
                    >
                      Manage Channels
                    </button>
                  </div>

                  {allGroupChannels.length === 0 ? (
                    <div className="py-10 px-5 text-center space-y-1.5">
                      <div className="text-sm font-semibold text-white">No group channels yet</div>
                      <p className="text-xs text-zinc-400">
                        Group chats created on Tashaan appear here for Official Channel
                        allotment.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {allGroupChannels.slice(0, 4).map((ch) => {
                        const rawTier = ch.nicknames?.[OFFICIAL_CHAT_KEY];
                        const channelTier: 'none' | 'official' | 'gupshup' =
                          rawTier === GUPSHUP_CHAT_VALUE
                            ? 'gupshup'
                            : rawTier === '1'
                            ? 'official'
                            : 'none';
                        const isBroadcast = ch.nicknames?.[BROADCAST_CHAT_KEY] === '1';
                        const title = ch.group_name || 'Untitled Group';
                        return (
                          <div
                            key={ch.id}
                            className="px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-white/[0.02] transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={ch.group_avatar || getUserAvatarFallback(title)}
                                alt={title}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-full object-cover shrink-0 border border-white/10"
                              />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-xs font-bold text-white truncate">
                                    {title}
                                  </span>
                                  <VerificationBadge tier={channelTier} size="sm" showLabel />
                                  {isBroadcast && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 shrink-0">
                                      <Megaphone className="w-3 h-3" />
                                      <span>Broadcast</span>
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-zinc-400 truncate font-mono-num">
                                  {ch.participants.length} members
                                  {ch.last_message_at
                                    ? ` · active ${formatRelativeTime(ch.last_message_at)}`
                                    : ''}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleToggleChannelBroadcast(ch, !isBroadcast)}
                                className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                                  isBroadcast
                                    ? 'bg-sky-500/20 border-sky-500/40 text-sky-200 hover:bg-sky-500/30'
                                    : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.09]'
                                }`}
                              >
                                {isBroadcast ? 'Broadcast On' : 'Broadcast Off'}
                              </button>
                              <div className="inline-flex items-center p-0.5 rounded-lg bg-[#06070c] border border-white/[0.08]">
                                {(['none', 'official', 'gupshup'] as const).map((opt) => {
                                  const active = channelTier === opt;
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() => handleSetChannelTier(ch, opt)}
                                      className={`min-h-[30px] px-2 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                                        active
                                          ? opt === 'gupshup'
                                            ? 'bg-gradient-to-r from-fuchsia-500/25 via-purple-500/25 to-indigo-500/25 text-fuchsia-200 border border-fuchsia-400/45'
                                            : opt === 'official'
                                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/35'
                                            : 'bg-white/12 text-white border border-white/15'
                                          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                                      }`}
                                    >
                                      {opt === 'none'
                                        ? 'None'
                                        : opt === 'official'
                                        ? 'Official'
                                        : 'Tashaan'}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}

            {(activeSection === 'users' || activeSection === 'channels') && (
              <>
                {/* Search, Sort & Filter Toolbar */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder={
                          activeSection === 'channels'
                            ? 'Search group channels by name, topic, or chat ID...'
                            : 'Search accounts by name, @handle, email ID, or user ID...'
                        }
                        className="w-full min-h-[44px] pl-10 pr-10 py-2 rounded-xl bg-[#0b0e17] border border-white/[0.09] text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
                      />
                      {query && (
                        <button
                          type="button"
                          onClick={() => setQuery('')}
                          aria-label="Clear search"
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-zinc-400 hover:text-white"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {activeSection === 'users' && (
                      <div className="flex items-center gap-2 px-3 min-h-[44px] rounded-xl bg-[#0b0e17] border border-white/[0.09] shrink-0">
                        <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <select
                          value={sortBy}
                          onChange={(e) => setSortBy(e.target.value as UserSort)}
                          aria-label="Sort users"
                          className="bg-transparent text-base sm:text-xs text-zinc-200 focus:outline-none w-full"
                        >
                          <option value="last_active" className="bg-[#0b0e17]">
                            Sort: Last Active
                          </option>
                          <option value="newest" className="bg-[#0b0e17]">
                            Sort: Newest Joined
                          </option>
                          <option value="messages" className="bg-[#0b0e17]">
                            Sort: Most Messages
                          </option>
                          <option value="sparks" className="bg-[#0b0e17]">
                            Sort: Most Sparks
                          </option>
                          <option value="name" className="bg-[#0b0e17]">
                            Sort: Name A–Z
                          </option>
                        </select>
                      </div>
                    )}
                  </div>

                  {activeSection === 'users' && (
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                      {filterChips.map((chip) => {
                        const active = filter === chip.id;
                        return (
                          <button
                            key={chip.id}
                            type="button"
                            onClick={() => setFilter(chip.id)}
                            className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors border ${
                              active
                                ? chip.id === 'gupshup'
                                  ? 'bg-gradient-to-r from-fuchsia-500/25 via-purple-500/25 to-indigo-500/25 border-fuchsia-400/45 text-fuchsia-200'
                                  : chip.id === 'official'
                                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200'
                                  : chip.id === 'emoji_restricted'
                                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
                                  : 'bg-blue-500/20 border-blue-500/40 text-blue-200'
                                : 'bg-[#0b0e17] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            <span>{chip.label}</span>
                            <span className="font-mono-num text-[11px] opacity-80">
                              {chip.count}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Channels View */}
                {activeSection === 'channels' ? (
                  groupChannels.length === 0 ? (
                    <div className="rounded-xl bg-[#0b0e17] border border-white/[0.08] py-14 px-4 text-center space-y-2.5">
                      <div className="text-sm font-semibold text-white">
                        No matching group channels
                      </div>
                      <p className="text-xs text-zinc-400 max-w-md mx-auto">
                        Group chats created on Tashaan appear here so you can grant Official
                        Channel badges.
                      </p>
                      {query && (
                        <button
                          type="button"
                          onClick={() => setQuery('')}
                          className="min-h-[38px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-white"
                        >
                          Clear search
                        </button>
                      )}
                    </div>
                  ) : (
                    <div
                      className={`grid grid-cols-1 gap-3 ${
                        selectedUser ? 'xl:grid-cols-1' : 'lg:grid-cols-2'
                      }`}
                    >
                      {groupChannels.map((ch) => {
                        const rawTier = ch.nicknames?.[OFFICIAL_CHAT_KEY];
                        const channelTier: 'none' | 'official' | 'gupshup' =
                          rawTier === GUPSHUP_CHAT_VALUE
                            ? 'gupshup'
                            : rawTier === '1'
                            ? 'official'
                            : 'none';
                        const isBroadcast = ch.nicknames?.[BROADCAST_CHAT_KEY] === '1';
                        const title = ch.group_name || 'Untitled Group';
                        return (
                          <div
                            key={ch.id}
                            className="rounded-xl bg-[#0b0e17] border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-white/[0.15] transition-colors"
                          >
                            <div className="flex items-center gap-3.5 min-w-0 flex-1">
                              <img
                                src={ch.group_avatar || getUserAvatarFallback(title)}
                                alt={title}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-full object-cover shrink-0 border border-white/10"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-sm font-bold text-white truncate">
                                    {title}
                                  </span>
                                  <VerificationBadge tier={channelTier} size="sm" showLabel />
                                  {isBroadcast && (
                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-300 shrink-0">
                                      <Megaphone className="w-3 h-3" />
                                      <span>Broadcast</span>
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-zinc-400 truncate font-mono-num">
                                  {ch.participants.length} members
                                  {ch.last_message_at
                                    ? ` · active ${formatRelativeTime(ch.last_message_at)}`
                                    : ''}
                                  {ch.group_description ? ` · ${ch.group_description}` : ''}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleToggleChannelBroadcast(ch, !isBroadcast)}
                                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                                  isBroadcast
                                    ? 'bg-sky-500/20 border-sky-500/40 text-sky-200 hover:bg-sky-500/30'
                                    : 'bg-white/[0.05] border-white/10 text-zinc-300 hover:bg-white/[0.1]'
                                }`}
                              >
                                {isBroadcast ? 'Broadcast On' : 'Broadcast Off'}
                              </button>
                              <div className="inline-flex items-center p-0.5 rounded-xl bg-[#06070c] border border-white/[0.08]">
                                {(['none', 'official', 'gupshup'] as const).map((opt) => {
                                  const active = channelTier === opt;
                                  return (
                                    <button
                                      key={opt}
                                      type="button"
                                      onClick={() => handleSetChannelTier(ch, opt)}
                                      className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                                        active
                                          ? opt === 'gupshup'
                                            ? 'bg-gradient-to-r from-fuchsia-500/25 via-purple-500/25 to-indigo-500/25 text-fuchsia-200 border border-fuchsia-400/45'
                                            : opt === 'official'
                                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                                            : 'bg-white/12 text-white border border-white/15'
                                          : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                                      }`}
                                    >
                                      {opt === 'none'
                                        ? 'None'
                                        : opt === 'official'
                                        ? 'Official'
                                        : 'Tashaan'}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : filteredUsers.length === 0 ? (
                  <div className="rounded-xl bg-[#0b0e17] border border-white/[0.08] py-14 px-4 text-center space-y-2.5">
                    <div className="text-sm font-semibold text-white">No matching users found</div>
                    <p className="text-xs text-zinc-400">
                      Try clearing your search query or switching back to the All accounts view.
                    </p>
                    {(query || filter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuery('');
                          setFilter('all');
                        }}
                        className="min-h-[38px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-white"
                      >
                        Reset filters
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Mobile Account Cards */}
                    <div className="md:hidden space-y-2.5">
                      {filteredUsers.map((u) => {
                        const st = userStatsMap[u.id];
                        const live = isUserOnline(u);
                        const isOwner = isOwnerAdminEmail(u.email);
                        const tier = getUserVerificationTier(u);

                        return (
                          <div
                            key={u.id}
                            className="rounded-xl bg-[#0b0e17] border border-white/[0.08] p-3.5 space-y-3"
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedUserId(u.id)}
                              className="w-full flex items-center gap-3 min-w-0 text-left"
                            >
                              <img
                                src={u.avatar_url || getUserAvatarFallback(u.handle)}
                                alt={u.display_name}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-full object-cover shrink-0 border border-white/10"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-sm font-bold text-white truncate">
                                    {u.display_name}
                                  </span>
                                  <VerificationBadge tier={tier} size="sm" />
                                  {u.is_private && (
                                    <Lock className="w-3 h-3 text-zinc-400 shrink-0" />
                                  )}
                                  {isOwner && (
                                    <span className="text-[10px] font-bold tracking-wider text-blue-400 shrink-0">
                                      OWNER
                                    </span>
                                  )}
                                </div>
                                <div className="text-xs text-zinc-400 truncate">
                                  @{u.handle} · {u.vibe}
                                </div>
                              </div>
                            </button>

                            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#06070c] border border-white/[0.08]">
                              {(['none', 'verified', 'official', 'gupshup'] as VerificationTier[]).map(
                                (option) => {
                                  const active = tier === option;
                                  return (
                                    <button
                                      key={option}
                                      type="button"
                                      onClick={() => handleSetVerificationTier(u.id, option)}
                                      className={`min-h-[36px] rounded-lg text-[11px] font-semibold transition-colors ${
                                        active
                                          ? option === 'gupshup'
                                            ? 'bg-gradient-to-r from-fuchsia-500/25 via-purple-500/25 to-indigo-500/25 text-fuchsia-200 border border-fuchsia-400/45'
                                            : option === 'official'
                                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                                            : option === 'verified'
                                            ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                                            : 'bg-white/12 text-white'
                                          : 'text-zinc-400 hover:text-zinc-200'
                                      }`}
                                    >
                                      {option === 'none'
                                        ? 'None'
                                        : option === 'verified'
                                        ? 'Blue Tick'
                                        : option === 'official'
                                        ? 'Official'
                                        : 'Tashaan'}
                                    </button>
                                  );
                                }
                              )}
                            </div>

                            {(() => {
                              const userRestricted = getEffectiveRestrictedEmojis(u.vault_settings);
                              const hasRestricted = userRestricted.length > 0;
                              return (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedUserId(u.id);
                                    setEmojiRestrictionError(null);
                                    setShowAdminEmojiPicker(false);
                                  }}
                                  className={`w-full min-h-[38px] px-3 rounded-xl text-xs font-semibold border flex items-center justify-between gap-2 transition-colors ${
                                    hasRestricted
                                      ? 'bg-rose-500/15 border-rose-400/40 text-rose-200 hover:bg-rose-500/25'
                                      : 'bg-white/[0.03] border-white/[0.08] text-zinc-300 hover:bg-white/[0.07]'
                                  }`}
                                >
                                  <span className="truncate">
                                    {hasRestricted
                                      ? `Restricted: ${userRestricted.slice(0, 4).join(' ')}${
                                          userRestricted.length > 4
                                            ? ` +${userRestricted.length - 4}`
                                            : ''
                                        }`
                                      : 'Emoji Restrictions'}
                                  </span>
                                  <span className="font-bold shrink-0">
                                    {hasRestricted ? 'Manage' : 'All Allowed'}
                                  </span>
                                </button>
                              );
                            })()}

                            <div className="space-y-1.5 text-xs border-t border-white/[0.06] pt-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-zinc-300 min-w-0">
                                  <Mail className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                  <span className="truncate font-mono text-[11px]">
                                    {u.email || 'No email recorded'}
                                  </span>
                                </span>
                                {u.email && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(`email:${u.id}`, u.email || '')}
                                    className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 shrink-0 min-h-[32px] px-1.5"
                                  >
                                    {copiedKey === `email:${u.id}` ? (
                                      <>
                                        <Check className="w-3 h-3 text-emerald-400" />
                                        <span className="text-emerald-400">Copied</span>
                                      </>
                                    ) : (
                                      <>
                                        <Copy className="w-3 h-3" />
                                        <span>Copy</span>
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>

                              <div className="flex items-center justify-between gap-2 text-[11px] font-mono-num">
                                <span className={live ? 'text-emerald-400 font-semibold' : 'text-zinc-400'}>
                                  {live ? 'Online now' : `Active ${formatRelativeTime(u.last_seen)}`}
                                </span>
                                <span className="text-zinc-500">
                                  Joined {formatRelativeTime(u.created_at)}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.06]">
                              <div className="text-[11px] text-zinc-400 font-mono-num truncate">
                                {st?.sparksCount ?? 0} sparks · {st?.followersCount ?? 0} followers ·{' '}
                                {st?.messagesSent ?? 0} msgs
                              </div>
                              <button
                                type="button"
                                onClick={() => setSelectedUserId(u.id)}
                                className="min-h-[38px] px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs font-semibold text-zinc-200 flex items-center gap-1 shrink-0 whitespace-nowrap"
                              >
                                <span>Inspect</span>
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Desktop High-Density Directory Table */}
                    <div className="hidden md:block rounded-xl bg-[#0b0e17] border border-white/[0.08] overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                          <thead className="sticky top-0 z-10 bg-[#101421] border-b border-white/[0.08]">
                            <tr className="text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                              <th className="py-3 px-4">Account</th>
                              <th className="py-3 px-4">Email ID</th>
                              <th className="py-3 px-4">Presence</th>
                              <th className="py-3 px-4">Activity</th>
                              <th className="py-3 px-4">Joined</th>
                              <th className="py-3 px-4 text-right">Badge &amp; Inspect</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/[0.06] text-xs">
                            {filteredUsers.map((u) => {
                              const st = userStatsMap[u.id];
                              const live = isUserOnline(u);
                              const isOwner = isOwnerAdminEmail(u.email);
                              const tier = getUserVerificationTier(u);
                              const isSelected = selectedUserId === u.id;

                              return (
                                <tr
                                  key={u.id}
                                  className={`transition-colors ${
                                    isSelected
                                      ? 'bg-blue-500/[0.09]'
                                      : 'hover:bg-white/[0.025]'
                                  }`}
                                >
                                  <td className="py-3 px-4">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedUserId(u.id)}
                                      className="flex items-center gap-3 min-w-0 text-left"
                                    >
                                      <img
                                        src={u.avatar_url || getUserAvatarFallback(u.handle)}
                                        alt={u.display_name}
                                        referrerPolicy="no-referrer"
                                        className="w-9 h-9 rounded-full object-cover shrink-0 border border-white/10"
                                      />
                                      <div className="min-w-0">
                                        <div className="font-bold text-white flex items-center gap-1.5">
                                          <span className="truncate max-w-[170px]">
                                            {u.display_name}
                                          </span>
                                          <VerificationBadge tier={tier} size="sm" />
                                          {u.is_private && (
                                            <Lock className="w-3 h-3 text-zinc-400 shrink-0" />
                                          )}
                                          {(() => {
                                            const userRestricted = getEffectiveRestrictedEmojis(
                                              u.vault_settings
                                            );
                                            if (userRestricted.length === 0) return null;
                                            return (
                                              <span
                                                title={`Restricted emojis: ${userRestricted.join(' ')}`}
                                                className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-200 border border-rose-400/35 shrink-0"
                                              >
                                                {userRestricted.slice(0, 3).join('')}
                                                {userRestricted.length > 3
                                                  ? ` +${userRestricted.length - 3}`
                                                  : ''}
                                              </span>
                                            );
                                          })()}
                                          {isOwner && (
                                            <span className="text-[10px] font-bold tracking-wider text-blue-400 shrink-0">
                                              OWNER
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-[11px] text-zinc-400 truncate max-w-[200px]">
                                          @{u.handle}
                                          {!u.onboarding_completed && (
                                            <span className="text-amber-400 ml-1.5">
                                              · Pending setup
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    </button>
                                  </td>

                                  <td className="py-3 px-4">
                                    <div className="flex items-center gap-1.5 max-w-[220px]">
                                      <span className="font-mono text-[11px] text-zinc-200 truncate">
                                        {u.email || '—'}
                                      </span>
                                      {u.email && (
                                        <button
                                          type="button"
                                          onClick={() => handleCopy(`email:${u.id}`, u.email || '')}
                                          title="Copy email"
                                          className="p-1 rounded text-zinc-500 hover:text-white shrink-0"
                                        >
                                          {copiedKey === `email:${u.id}` ? (
                                            <Check className="w-3 h-3 text-emerald-400" />
                                          ) : (
                                            <Copy className="w-3 h-3" />
                                          )}
                                        </button>
                                      )}
                                    </div>
                                  </td>

                                  <td className="py-3 px-4 whitespace-nowrap font-mono-num">
                                    <div
                                      className={`font-semibold ${
                                        live ? 'text-emerald-400' : 'text-zinc-200'
                                      }`}
                                    >
                                      {live ? 'Online' : formatRelativeTime(u.last_seen)}
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                      {formatExactDateTime(u.last_seen)}
                                    </div>
                                  </td>

                                  <td className="py-3 px-4 whitespace-nowrap font-mono-num">
                                    <div className="text-zinc-200">
                                      {st?.sparksCount ?? 0} sparks · {st?.messagesSent ?? 0} msgs ·{' '}
                                      {st?.chatsCount ?? 0} chats
                                    </div>
                                    <div className="text-[11px] text-zinc-500">
                                      {st?.followersCount ?? 0} followers ·{' '}
                                      {st?.followingCount ?? 0} following ·{' '}
                                      {st?.activeBlinksCount ?? 0} blinks
                                    </div>
                                  </td>

                                  <td className="py-3 px-4 whitespace-nowrap font-mono-num text-zinc-300">
                                    <div>{formatRelativeTime(u.created_at)}</div>
                                    <div className="text-[11px] text-zinc-500">
                                      {formatExactDateTime(u.created_at)}
                                    </div>
                                  </td>

                                  <td className="py-3 px-4 text-right whitespace-nowrap">
                                    <div className="inline-flex items-center gap-2">
                                      {renderBadgeSegmented(u)}
                                      {(() => {
                                        const userRestricted = getEffectiveRestrictedEmojis(
                                          u.vault_settings
                                        );
                                        const hasRestricted = userRestricted.length > 0;
                                        return (
                                          <button
                                            type="button"
                                            title={
                                              hasRestricted
                                                ? `Manage restricted emojis (${userRestricted.join(' ')})`
                                                : 'Restrict any emoji for this user'
                                            }
                                            onClick={() => {
                                              setSelectedUserId(u.id);
                                              setEmojiRestrictionError(null);
                                              setShowAdminEmojiPicker(false);
                                            }}
                                            className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap shrink-0 transition-colors ${
                                              hasRestricted
                                                ? 'bg-rose-500/20 text-rose-200 border-rose-400/45 hover:bg-rose-500/30'
                                                : 'bg-white/[0.04] hover:bg-white/[0.1] text-zinc-300 border-white/[0.08]'
                                            }`}
                                          >
                                            {hasRestricted
                                              ? `Emojis (${userRestricted.length})`
                                              : 'Restrict Emoji'}
                                          </button>
                                        );
                                      })()}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSelectedUserId(isSelected ? null : u.id)
                                        }
                                        className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                                          isSelected
                                            ? 'bg-blue-500/20 text-blue-200 border border-blue-500/35'
                                            : 'bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 border border-transparent'
                                        }`}
                                      >
                                        {isSelected ? 'Open' : 'Inspect'}
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </>
                )}
              </>
            )}

            {activeSection === 'alerts' && (
              <section className="space-y-4">
                <OfficialAlertComposer
                  mode="admin"
                  authenticatedEmail={authenticatedEmail}
                  onSent={() => {
                    void refreshWorkspaceData();
                  }}
                />
              </section>
            )}

            {activeSection === 'reports' && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {(
                      [
                        { id: 'open', label: 'Open', count: openReportsCount },
                        {
                          id: 'resolved',
                          label: 'Resolved',
                          count: reports.filter((r) => r.status === 'resolved').length,
                        },
                        {
                          id: 'dismissed',
                          label: 'Dismissed',
                          count: reports.filter((r) => r.status === 'dismissed').length,
                        },
                        { id: 'all', label: 'All', count: reports.length },
                      ] as const
                    ).map((tab) => {
                      const active = reportFilter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setReportFilter(tab.id)}
                          className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                            active
                              ? 'bg-rose-500/20 border-rose-500/40 text-white'
                              : 'bg-[#0b0e17] border-white/[0.08] text-zinc-400 hover:text-white'
                          }`}
                        >
                          <span>{tab.label}</span>
                          <span className="font-mono-num text-[11px] opacity-80">{tab.count}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => void refreshReportsList()}
                    disabled={loadingReports}
                    className="min-h-[36px] px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingReports ? 'animate-spin' : ''}`} />
                    <span>{loadingReports ? 'Syncing...' : 'Refresh Queue'}</span>
                  </button>
                </div>

                {filteredReports.length === 0 ? (
                  <div className="rounded-2xl bg-[#0b0e17] border border-white/[0.08] p-10 text-center space-y-2">
                    <Flag className="w-7 h-7 text-zinc-500 mx-auto" />
                    <div className="text-sm font-bold text-white">
                      {reportFilter === 'open' ? 'No open reports' : 'No matching reports'}
                    </div>
                    <p className="text-xs text-zinc-400">
                      User, Spark, Blink, and message safety reports submitted across Tashaan will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredReports.map((rep) => {
                      const reportedUser = users.find((u) => u.id === rep.reported_user_id);
                      const reporterUser = users.find((u) => u.id === rep.reporter_id);
                      const statusStyle =
                        rep.status === 'open'
                          ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                          : rep.status === 'resolved'
                          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          : 'bg-zinc-500/15 border-white/15 text-zinc-300';

                      return (
                        <div
                          key={rep.id}
                          className="rounded-2xl bg-[#0b0e17] border border-white/[0.08] p-4 space-y-3"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/10 text-[10px] font-bold uppercase tracking-wider text-zinc-200">
                                {rep.target_type}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${statusStyle}`}
                              >
                                {rep.status}
                              </span>
                              <span className="text-xs font-bold text-white">{rep.reason}</span>
                            </div>
                            <span className="text-[11px] font-mono-num text-zinc-500">
                              {formatRelativeTime(rep.created_at)} · {formatExactDateTime(rep.created_at)}
                            </span>
                          </div>

                          {(rep.content_preview || rep.details) && (
                            <div className="rounded-xl bg-[#06070c] border border-white/[0.06] px-3 py-2.5 space-y-1">
                              {rep.content_preview && (
                                <p className="text-xs text-zinc-200 line-clamp-2">
                                  {rep.content_preview}
                                </p>
                              )}
                              {rep.details && (
                                <p className="text-[11px] text-zinc-400">
                                  Note: {rep.details}
                                </p>
                              )}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                            <div className="flex flex-wrap items-center gap-4 text-[11px] text-zinc-400">
                              <div>
                                Reported:{' '}
                                {reportedUser ? (
                                  <button
                                    type="button"
                                    onClick={() => setSelectedUserId(reportedUser.id)}
                                    className="text-white font-semibold hover:text-blue-300 underline underline-offset-2"
                                  >
                                    @{reportedUser.handle}
                                  </button>
                                ) : (
                                  <span className="font-mono text-zinc-300">{rep.reported_user_id}</span>
                                )}
                              </div>
                              <div>
                                By:{' '}
                                <span className="text-zinc-200 font-medium">
                                  {reporterUser ? `@${reporterUser.handle}` : rep.reporter_id}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {reportedUser && onViewProfile && (
                                <button
                                  type="button"
                                  onClick={() => onViewProfile(reportedUser.id)}
                                  className="min-h-[34px] px-2.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-semibold text-zinc-200"
                                >
                                  View Profile
                                </button>
                              )}
                              {rep.status === 'open' ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleReportStatusChange(rep.id, 'resolved')}
                                    className="min-h-[34px] px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-[11px] font-bold text-emerald-200"
                                  >
                                    Resolve
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void handleReportStatusChange(rep.id, 'dismissed')}
                                    className="min-h-[34px] px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-semibold text-zinc-300"
                                  >
                                    Dismiss
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => void handleReportStatusChange(rep.id, 'open')}
                                  className="min-h-[34px] px-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-semibold text-zinc-200"
                                >
                                  Reopen
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {activeSection === 'chat_opens' && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
                    <div className="relative flex-1 min-w-[200px] max-w-sm">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                      <input
                        type="text"
                        value={chatOpenQuery}
                        onChange={(e) => setChatOpenQuery(e.target.value)}
                        placeholder="Search by user or opened chat..."
                        className="w-full min-h-[38px] pl-10 pr-3.5 rounded-xl bg-[#0b0e17] border border-white/[0.08] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <select
                      value={chatOpenUserFilter}
                      onChange={(e) => setChatOpenUserFilter(e.target.value)}
                      aria-label="Filter by user account"
                      className="min-h-[38px] px-3 rounded-xl bg-[#0b0e17] border border-white/[0.08] text-xs font-semibold text-zinc-200 focus:outline-none focus:border-blue-500"
                    >
                      <option value="all">All Accounts ({users.length})</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.display_name} (@{u.handle})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        loadChatOpenLogs();
                        void refreshWorkspaceData();
                      }}
                      className="min-h-[38px] px-3.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-semibold text-zinc-200 flex items-center gap-1.5 transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Sync</span>
                    </button>
                    <button
                      type="button"
                      onClick={clearChatOpenLogs}
                      className="min-h-[38px] px-3.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-xs font-semibold text-rose-300 flex items-center gap-1.5 transition-colors"
                    >
                      <span>Clear Local Cache</span>
                    </button>
                  </div>
                </div>

                {groupedChatOpensByUser.length === 0 ? (
                  <div className="rounded-2xl bg-[#0b0e17] border border-white/[0.08] p-12 text-center space-y-2">
                    <MessageCircle className="w-8 h-8 text-zinc-500 mx-auto" />
                    <div className="text-sm font-bold text-white">No chat open logs yet</div>
                    <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                      Each user’s chat opens are grouped neatly under their account here and inside their Account Inspector log.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {groupedChatOpensByUser.map((group) => {
                      const viewerAvatar =
                        group.viewer?.avatar_url ||
                        getUserAvatarFallback(group.viewer?.handle || group.viewerUserId);
                      return (
                        <div
                          key={group.viewerUserId}
                          className="rounded-2xl bg-[#0b0e17] border border-white/[0.08] overflow-hidden"
                        >
                          <div className="px-4 py-3.5 bg-[#0e121e] border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={viewerAvatar}
                                alt={group.viewer?.display_name || 'User'}
                                referrerPolicy="no-referrer"
                                className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                                  <span>{group.viewer?.display_name || group.viewerUserId}</span>
                                  <span className="text-xs font-normal text-zinc-400">
                                    @{group.viewer?.handle || 'unknown'}
                                  </span>
                                </div>
                                <div className="text-[11px] font-mono-num text-zinc-400">
                                  Opened {group.items.length} chat{group.items.length === 1 ? '' : 's'} ·{' '}
                                  <span className="text-blue-300 font-semibold">{group.totalOpens} total opens</span> ·{' '}
                                  Last {formatRelativeTime(group.lastOpenedAt)}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setSelectedUserId(group.viewerUserId)}
                              className="min-h-[34px] px-3 rounded-xl bg-blue-500/15 hover:bg-blue-500/25 border border-blue-500/35 text-xs font-semibold text-blue-200 flex items-center gap-1.5 shrink-0 transition-colors"
                            >
                              <span>Open Account Log</span>
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="divide-y divide-white/[0.06]">
                            {group.items.map((item) => {
                              const targetUser = item.targetUserId
                                ? usersById.get(item.targetUserId)
                                : null;
                              const chat = chats.find((c) => c.id === item.chatId);
                              const chatTitle = item.isGroup || chat?.is_group
                                ? item.targetName || chat?.group_name || 'Group Chat'
                                : targetUser
                                ? targetUser.display_name
                                : item.targetName || 'Direct Chat';
                              const targetAvatar =
                                targetUser?.avatar_url ||
                                getUserAvatarFallback(targetUser?.handle || chatTitle);

                              return (
                                <div
                                  key={`${item.viewerUserId}:${item.chatId}`}
                                  className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02]"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <img
                                      src={targetAvatar}
                                      alt={chatTitle}
                                      referrerPolicy="no-referrer"
                                      className="w-8 h-8 rounded-full object-cover border border-white/10 shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <div className="text-xs font-semibold text-zinc-100 truncate">
                                        {chatTitle}
                                        {targetUser && (
                                          <span className="text-zinc-400 font-normal ml-1.5">
                                            @{targetUser.handle}
                                          </span>
                                        )}
                                      </div>
                                      <div className="text-[11px] font-mono-num text-zinc-500">
                                        Last opened {formatRelativeTime(item.lastOpenedAt)} ·{' '}
                                        {formatExactDateTime(item.lastOpenedAt)}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="px-3 py-1 rounded-lg bg-blue-500/15 border border-blue-500/30 text-xs font-extrabold text-blue-200 font-mono-num shrink-0">
                                    {item.openCount}x
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </main>

          {/* Docked User Inspector Workspace Pane (Full-screen detail on mobile, docked side pane on desktop) */}
          {selectedUser && selectedStats && (
            <aside
              aria-label="Account Inspector"
              className="fixed inset-0 z-20 lg:static lg:w-[390px] xl:w-[420px] shrink-0 bg-[#0a0c13] lg:border-l border-white/[0.08] flex flex-col h-full overflow-hidden"
            >
              <div className="px-5 h-14 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0 bg-[#0d1019]">
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedUserId(null)}
                    className="lg:hidden min-h-[36px] px-2.5 rounded-lg bg-white/[0.05] text-xs font-semibold text-zinc-200 flex items-center gap-1 whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back</span>
                  </button>
                  <span className="text-sm font-bold text-white truncate">Account Inspector</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedUserId(null)}
                  aria-label="Close account inspector"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5">
                {/* Identity Summary */}
                <div className="flex items-start gap-3.5">
                  <img
                    src={selectedUser.avatar_url || getUserAvatarFallback(selectedUser.handle)}
                    alt={selectedUser.display_name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-full object-cover border border-white/15 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="text-base font-extrabold text-white truncate">
                        {selectedUser.display_name}
                      </h3>
                      <VerificationBadge
                        tier={getUserVerificationTier(selectedUser)}
                        size="md"
                        showLabel={isElevatedVerificationTier(
                          getUserVerificationTier(selectedUser)
                        )}
                      />
                    </div>
                    <div className="text-xs text-zinc-400 truncate mt-0.5">
                      @{selectedUser.handle} · {selectedUser.vibe}
                    </div>
                    <div className="text-[11px] font-mono-num mt-1">
                      {isUserOnline(selectedUser) ? (
                        <span className="text-emerald-400 font-semibold">Online now</span>
                      ) : (
                        <span className="text-zinc-400">
                          Last active {formatRelativeTime(selectedUser.last_seen)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Badge Allotment */}
                <div className="space-y-2.5 pt-4 border-t border-white/[0.08]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Badge Allotment
                    </div>
                    <span className="text-[10px] text-fuchsia-300/90 font-semibold">
                      Owner-exclusive tiers
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(['none', 'verified', 'official', 'gupshup'] as VerificationTier[]).map(
                      (t) => {
                        const active = getUserVerificationTier(selectedUser) === t;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => handleSetVerificationTier(selectedUser.id, t)}
                            className={`min-h-[42px] px-3 py-1.5 rounded-xl text-xs font-bold border whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors ${
                              active
                                ? t === 'gupshup'
                                  ? 'bg-gradient-to-r from-fuchsia-500/25 via-purple-500/25 to-indigo-500/25 border-fuchsia-400/50 text-fuchsia-100'
                                  : t === 'official'
                                  ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-200'
                                  : t === 'verified'
                                  ? 'bg-sky-500/20 border-sky-500/45 text-sky-200'
                                  : 'bg-white/15 border-white/25 text-white'
                                : 'bg-white/[0.03] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            {t !== 'none' && <VerificationBadge tier={t} size="xs" />}
                            <span>
                              {t === 'none'
                                ? 'No Badge'
                                : t === 'verified'
                                ? 'Blue Tick'
                                : t === 'official'
                                ? 'Official Main'
                                : 'Tashaan Official'}
                            </span>
                          </button>
                        );
                      }
                    )}
                  </div>
                  <p className="text-[11px] text-zinc-500 leading-relaxed">
                    Tashaan Official is reserved exclusively for accounts operated by the Tashaan
                    team.
                  </p>
                </div>

                {/* Emoji Restrictions */}
                {(() => {
                  const selectedRestricted = getEffectiveRestrictedEmojis(
                    selectedUser.vault_settings
                  );
                  const quickEmojis = [DIYA_EMOJI, CANDLE_EMOJI, '🔥', '💔', '🤡', '🖕'];
                  const isEmojiBlocked = (em: string) =>
                    selectedRestricted.some(
                      (item) => normalizeEmojiKey(item) === normalizeEmojiKey(em)
                    );

                  return (
                    <div className="space-y-3 pt-4 border-t border-white/[0.08]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                          Emoji Restrictions
                        </div>
                        <span
                          className={`text-[10px] font-bold ${
                            selectedRestricted.length > 0 ? 'text-rose-300' : 'text-emerald-300'
                          }`}
                        >
                          {selectedRestricted.length > 0
                            ? `${selectedRestricted.length} restricted`
                            : 'All emojis allowed'}
                        </span>
                      </div>

                      {/* Active restricted emoji chips */}
                      {selectedRestricted.length > 0 && (
                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-1.5">
                            {selectedRestricted.map((emoji) => (
                              <button
                                key={normalizeEmojiKey(emoji)}
                                type="button"
                                onClick={() =>
                                  handleToggleSingleRestrictedEmoji(selectedUser, emoji)
                                }
                                title={`Click to allow ${emoji} again`}
                                className="min-h-[34px] pl-2.5 pr-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-100 text-sm flex items-center gap-1.5 transition-colors"
                              >
                                <span className="leading-none text-base">{emoji}</span>
                                <X className="w-3.5 h-3.5 opacity-80" />
                              </button>
                            ))}
                          </div>
                          {selectedRestricted.length >= 2 && (
                            <button
                              type="button"
                              onClick={() => handleClearRestrictedEmojis(selectedUser)}
                              className="text-[11px] font-semibold text-zinc-400 hover:text-white underline underline-offset-2"
                            >
                              Allow all emojis (clear {selectedRestricted.length})
                            </button>
                          )}
                        </div>
                      )}

                      {/* Type or paste any emoji + picker toggle */}
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={emojiRestrictionInput}
                          onChange={(e) => {
                            setEmojiRestrictionInput(e.target.value);
                            if (emojiRestrictionError) setEmojiRestrictionError(null);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddRestrictedEmojis(selectedUser, emojiRestrictionInput);
                            }
                          }}
                          placeholder="Paste or type any emoji..."
                          aria-label="Restrict any emoji for this user"
                          className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl bg-white/[0.04] border border-white/10 focus:border-rose-400/60 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            handleAddRestrictedEmojis(selectedUser, emojiRestrictionInput)
                          }
                          className="min-h-[38px] px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-bold text-rose-100 flex items-center gap-1 shrink-0 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Block</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowAdminEmojiPicker((prev) => !prev)}
                          title="Browse all emojis to restrict"
                          aria-label="Browse all emojis to restrict"
                          className={`min-h-[38px] min-w-[38px] rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                            showAdminEmojiPicker
                              ? 'bg-rose-500/25 border-rose-400/50 text-rose-100'
                              : 'bg-white/[0.04] hover:bg-white/[0.09] border-white/10 text-zinc-200'
                          }`}
                        >
                          <SmilePlus className="w-4 h-4" />
                        </button>
                      </div>

                      {emojiRestrictionError && (
                        <p className="text-[11px] font-medium text-rose-300">
                          {emojiRestrictionError}
                        </p>
                      )}

                      {showAdminEmojiPicker && (
                        <div className="rounded-xl overflow-hidden border border-white/10 bg-[#0b0e17]">
                          <EmojiPicker
                            theme={Theme.DARK}
                            emojiStyle={EmojiStyle.NATIVE}
                            previewConfig={{ showPreview: false }}
                            searchPlaceholder="Pick any emoji to restrict..."
                            width="100%"
                            height={300}
                            onEmojiClick={(data: EmojiClickData) =>
                              handleToggleSingleRestrictedEmoji(selectedUser, data.emoji)
                            }
                          />
                        </div>
                      )}

                      {/* Quick toggles */}
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                          Quick Toggle
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {quickEmojis.map((emoji) => {
                            const blocked = isEmojiBlocked(emoji);
                            return (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() =>
                                  handleToggleSingleRestrictedEmoji(selectedUser, emoji)
                                }
                                title={
                                  blocked
                                    ? `Click to allow ${emoji} for this user`
                                    : `Click to restrict ${emoji} for this user`
                                }
                                className={`min-h-[34px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                                  blocked
                                    ? 'bg-rose-500/20 border-rose-400/45 text-rose-100 hover:bg-rose-500/30'
                                    : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:bg-white/[0.08]'
                                }`}
                              >
                                <span className="text-base leading-none">{emoji}</span>
                                <span className="text-[10px]">
                                  {blocked ? 'Blocked' : 'Allow'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <p className="text-[11px] text-zinc-500 leading-relaxed">
                        No emoji is blocked globally. Every emoji (including {DIYA_EMOJI} and{' '}
                        {CANDLE_EMOJI}) works normally unless you restrict it for this user here.
                      </p>
                    </div>
                  );
                })()}

                {/* Account Metadata */}
                <div className="space-y-2.5 pt-4 border-t border-white/[0.08] text-xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Identity &amp; Status
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-400 flex items-center gap-1.5 shrink-0">
                      <Mail className="w-3.5 h-3.5" />
                      Email
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy('detail-email', selectedUser.email || '')}
                      className="font-mono text-zinc-100 hover:text-blue-300 flex items-center gap-1.5 truncate max-w-[230px]"
                    >
                      <span className="truncate">{selectedUser.email || 'Not recorded'}</span>
                      {selectedUser.email &&
                        (copiedKey === 'detail-email' ? (
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        ))}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-400 shrink-0">User ID</span>
                    <button
                      type="button"
                      onClick={() => handleCopy('detail-id', selectedUser.id)}
                      className="font-mono text-[11px] text-zinc-300 hover:text-blue-300 flex items-center gap-1.5 truncate max-w-[220px]"
                    >
                      <span className="truncate">{selectedUser.id}</span>
                      {copiedKey === 'detail-id' ? (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-400 flex items-center gap-1.5 shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                      Last Seen
                    </span>
                    <span className="font-mono-num text-zinc-200 text-right">
                      {formatExactDateTime(selectedUser.last_seen)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-400 flex items-center gap-1.5 shrink-0">
                      <Calendar className="w-3.5 h-3.5" />
                      Joined
                    </span>
                    <span className="font-mono-num text-zinc-200 text-right">
                      {formatExactDateTime(selectedUser.created_at)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-400 shrink-0">Flags</span>
                    <span className="text-zinc-200 font-mono-num text-right">
                      {selectedUser.onboarding_completed ? 'Onboarded' : 'Setup pending'} ·{' '}
                      {selectedUser.is_private ? 'Private' : 'Public'} ·{' '}
                      {selectedUser.vault_pin_hash ? 'Vault PIN set' : 'No PIN'}
                    </span>
                  </div>
                </div>

                {/* Activity Matrix */}
                <div className="space-y-2 pt-4 border-t border-white/[0.08]">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Activity Snapshot
                  </div>
                  <div className="grid grid-cols-3 border border-white/[0.08] rounded-xl divide-x divide-y divide-white/[0.08] bg-[#06070c] overflow-hidden text-center">
                    <div className="p-3">
                      <div className="text-base font-extrabold text-white font-mono-num">
                        {selectedStats.messagesSent}
                      </div>
                      <div className="text-[11px] text-zinc-400">Messages</div>
                    </div>
                    <div className="p-3">
                      <div className="text-base font-extrabold text-white font-mono-num">
                        {selectedStats.chatsCount}
                      </div>
                      <div className="text-[11px] text-zinc-400">Chats</div>
                    </div>
                    <div className="p-3">
                      <div className="text-base font-extrabold text-white font-mono-num">
                        {selectedStats.sparksCount}
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Sparks ({selectedStats.sparkLikesReceived})
                      </div>
                    </div>
                    <div className="p-3">
                      <div className="text-base font-extrabold text-white font-mono-num">
                        {selectedStats.followersCount}
                      </div>
                      <div className="text-[11px] text-zinc-400">Followers</div>
                    </div>
                    <div className="p-3">
                      <div className="text-base font-extrabold text-white font-mono-num">
                        {selectedStats.followingCount}
                      </div>
                      <div className="text-[11px] text-zinc-400">Following</div>
                    </div>
                    <div className="p-3">
                      <div className="text-base font-extrabold text-white font-mono-num">
                        {selectedStats.activeBlinksCount}/{selectedStats.blinksCount}
                      </div>
                      <div className="text-[11px] text-zinc-400">Live Blinks</div>
                    </div>
                  </div>
                </div>

                {/* Account Chat Open Log */}
                {(() => {
                  const openedByUser = aggregatedChatOpens
                    .filter((item) => item.viewerUserId === selectedUser.id)
                    .sort(
                      (a, b) =>
                        b.openCount - a.openCount ||
                        new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime()
                    );
                  const openedByOthers = aggregatedChatOpens
                    .filter(
                      (item) =>
                        item.viewerUserId !== selectedUser.id &&
                        item.targetUserId === selectedUser.id
                    )
                    .sort(
                      (a, b) =>
                        b.openCount - a.openCount ||
                        new Date(b.lastOpenedAt).getTime() - new Date(a.lastOpenedAt).getTime()
                    );
                  const totalOpensByUser = openedByUser.reduce((sum, x) => sum + x.openCount, 0);

                  return (
                    <div className="space-y-3 pt-4 border-t border-white/[0.08]">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                          <MessageCircle className="w-3.5 h-3.5 text-blue-400" />
                          <span>Chat Open Log</span>
                        </div>
                        <span className="text-[11px] font-mono-num text-blue-300 font-semibold">
                          {totalOpensByUser} opens · {openedByUser.length} chats
                        </span>
                      </div>

                      {openedByUser.length === 0 ? (
                        <div className="rounded-xl bg-[#06070c] border border-white/[0.07] p-3.5 text-xs text-zinc-400">
                          No chat opens recorded for @{selectedUser.handle} yet.
                        </div>
                      ) : (
                        <div className="rounded-xl bg-[#06070c] border border-white/[0.08] divide-y divide-white/[0.06] max-h-64 overflow-y-auto">
                          {openedByUser.map((item) => {
                            const targetUser = item.targetUserId
                              ? usersById.get(item.targetUserId)
                              : null;
                            const chat = chats.find((c) => c.id === item.chatId);
                            const chatTitle = item.isGroup || chat?.is_group
                              ? item.targetName || chat?.group_name || 'Group Chat'
                              : targetUser
                              ? targetUser.display_name
                              : item.targetName || 'Direct Chat';
                            const targetAvatar =
                              targetUser?.avatar_url ||
                              getUserAvatarFallback(targetUser?.handle || chatTitle);

                            return (
                              <div
                                key={`${item.viewerUserId}:${item.chatId}`}
                                className="px-3 py-2.5 flex items-center justify-between gap-2.5"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <img
                                    src={targetAvatar}
                                    alt={chatTitle}
                                    referrerPolicy="no-referrer"
                                    className="w-7 h-7 rounded-full object-cover border border-white/10 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="text-xs font-semibold text-zinc-100 truncate">
                                      {targetUser ? (
                                        <button
                                          type="button"
                                          onClick={() => setSelectedUserId(targetUser.id)}
                                          className="hover:text-blue-300 underline-offset-2 hover:underline text-left truncate"
                                        >
                                          {chatTitle}
                                        </button>
                                      ) : (
                                        <span>{chatTitle}</span>
                                      )}
                                    </div>
                                    <div className="text-[10px] font-mono-num text-zinc-500">
                                      {targetUser ? `@${targetUser.handle} · ` : ''}
                                      {formatRelativeTime(item.lastOpenedAt)}
                                    </div>
                                  </div>
                                </div>
                                <span className="px-2 py-0.5 rounded-md bg-blue-500/15 border border-blue-500/30 text-[11px] font-bold text-blue-200 font-mono-num shrink-0">
                                  {item.openCount}x
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {openedByOthers.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                            Opened @{selectedUser.handle}’s Chat ({openedByOthers.length})
                          </div>
                          <div className="rounded-xl bg-[#06070c] border border-white/[0.08] divide-y divide-white/[0.06] max-h-44 overflow-y-auto">
                            {openedByOthers.map((item) => {
                              const viewer = usersById.get(item.viewerUserId);
                              const viewerAvatar =
                                viewer?.avatar_url ||
                                getUserAvatarFallback(viewer?.handle || item.viewerUserId);
                              return (
                                <div
                                  key={`in:${item.viewerUserId}:${item.chatId}`}
                                  className="px-3 py-2 flex items-center justify-between gap-2.5"
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <img
                                      src={viewerAvatar}
                                      alt={viewer?.display_name || item.viewerUserId}
                                      referrerPolicy="no-referrer"
                                      className="w-6 h-6 rounded-full object-cover border border-white/10 shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedUserId(item.viewerUserId)}
                                        className="text-[11px] font-semibold text-zinc-200 hover:text-blue-300 truncate block"
                                      >
                                        {viewer?.display_name || item.viewerUserId}
                                      </button>
                                      <div className="text-[10px] font-mono-num text-zinc-500">
                                        {formatRelativeTime(item.lastOpenedAt)}
                                      </div>
                                    </div>
                                  </div>
                                  <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-200 font-mono-num shrink-0">
                                    {item.openCount}x
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Bio, Interests, Links, Note, Song */}
                {(selectedUser.bio ||
                  selectedUser.interests?.length > 0 ||
                  selectedUser.links?.length > 0 ||
                  selectedUser.active_note ||
                  selectedUser.profile_song) && (
                  <div className="space-y-3 pt-4 border-t border-white/[0.08] text-xs">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                      Profile Content
                    </div>
                    {selectedUser.bio && (
                      <div>
                        <div className="text-[11px] font-semibold text-zinc-400 mb-0.5">Bio</div>
                        <p className="text-zinc-200 leading-relaxed">{selectedUser.bio}</p>
                      </div>
                    )}
                    {selectedUser.interests?.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold text-zinc-400 mb-0.5">
                          Interests
                        </div>
                        <div className="text-zinc-300">{selectedUser.interests.join(' · ')}</div>
                      </div>
                    )}
                    {selectedUser.links?.length > 0 && (
                      <div>
                        <div className="text-[11px] font-semibold text-zinc-400 mb-1">Links</div>
                        <div className="flex flex-wrap gap-2">
                          {selectedUser.links.map((lnk, idx) => (
                            <a
                              key={idx}
                              href={lnk.startsWith('http') ? lnk : `https://${lnk}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-400 hover:underline inline-flex items-center gap-1"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>{lnk.replace(/^https?:\/\//, '')}</span>
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                    {selectedUser.active_note && (
                      <div>
                        <div className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1 mb-0.5">
                          <Sparkles className="w-3 h-3 text-fuchsia-400" />
                          Active 24h Note
                        </div>
                        <div className="text-zinc-200">
                          “{selectedUser.active_note.text}”{' '}
                          <span className="text-zinc-500 font-mono-num">
                            (expires {formatExactDateTime(selectedUser.active_note.expiresAt)})
                          </span>
                        </div>
                      </div>
                    )}
                    {selectedUser.profile_song && (
                      <div className="flex items-center gap-2 text-zinc-300">
                        <Music2 className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                        <span className="truncate">
                          {selectedUser.profile_song.title} — {selectedUser.profile_song.artist}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Sticky Inspector Actions */}
              <div className="px-5 py-3.5 border-t border-white/[0.08] bg-[#0d1019] flex items-center gap-2.5 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
                {onViewProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUserId(null);
                      onViewProfile(selectedUser.id);
                    }}
                    className="flex-1 min-h-[42px] px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.11] text-xs font-semibold text-zinc-100 whitespace-nowrap transition-colors"
                  >
                    View Profile
                  </button>
                )}
                {onStartChat && selectedUser.id !== currentUser?.id && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUserId(null);
                      onStartChat(selectedUser.id);
                    }}
                    className="flex-1 min-h-[42px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-95 text-xs font-bold text-white whitespace-nowrap transition-opacity"
                  >
                    Message
                  </button>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
