import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpDown,
  BadgeCheck,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Flame,
  Lock,
  Mail,
  MessageCircle,
  Music2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { canAccessAdminPanel, isOwnerAdminEmail } from '../../lib/admin';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { getUserAvatarFallback } from '../../services/avatarService';
import { UserProfile } from '../../types';

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
  isOwnerAdmin: boolean;
  authenticatedEmail?: string;
  onViewProfile?: (userId: string) => void;
  onStartChat?: (userId: string) => Promise<void> | void;
}

type UserFilter = 'all' | 'online' | 'active24h' | 'verified' | 'pending' | 'private';
type UserSort = 'last_active' | 'newest' | 'sparks' | 'messages' | 'name';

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
  fetchedAt: string;
}

function isUserLiveOnline(user: UserProfile, onlineUserIds: Set<string>): boolean {
  if (onlineUserIds.has(user.id)) return true;
  if (!user.is_online || !user.last_seen) return false;
  const ageMs = Date.now() - new Date(user.last_seen).getTime();
  return ageMs >= 0 && ageMs < 3 * 60 * 1000;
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
    onlineUserIds,
    toggleUserVerified,
    refreshWorkspaceData,
  } = useApp();

  const verifiedAccess =
    isOwnerAdmin &&
    canAccessAdminPanel({
      isPreviewMode,
      authenticatedEmail,
      currentUser,
    });

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<UserFilter>('all');
  const [sortBy, setSortBy] = useState<UserSort>('last_active');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [statsSnapshot, setStatsSnapshot] = useState<PlatformStatsSnapshot | null>(null);

  const loadDetailedStats = useCallback(async () => {
    if (!verifiedAccess || !isOpen) return;
    setLoadingStats(true);
    try {
      await refreshWorkspaceData();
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
        supabase.from('chats').select('id, is_group, participants'),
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
              participants: string[];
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

      setStatsSnapshot({
        totalChats: chatRows.length,
        groupChats: chatRows.filter((c) => c.is_group).length,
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
    refreshWorkspaceData,
    sparks.length,
    verifiedAccess,
  ]);

  useEffect(() => {
    if (isOpen && verifiedAccess) {
      loadDetailedStats();
    }
  }, [isOpen, verifiedAccess, loadDetailedStats]);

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
    const onlineCount = users.filter((u) => isUserLiveOnline(u, onlineUserIds)).length;
    const active24hCount = users.filter(
      (u) => isUserLiveOnline(u, onlineUserIds) || isWithinHours(u.last_seen, 24)
    ).length;
    const verifiedCount = users.filter((u) => u.is_verified).length;
    const onboardedCount = users.filter((u) => u.onboarding_completed).length;
    const pendingOnboardingCount = totalUsers - onboardedCount;
    const privateCount = users.filter((u) => u.is_private).length;
    const nowIso = new Date().toISOString();
    const activeNotesCount = users.filter(
      (u) => u.active_note && u.active_note.expiresAt > nowIso
    ).length;

    return {
      totalUsers,
      onlineCount,
      active24hCount,
      verifiedCount,
      onboardedCount,
      pendingOnboardingCount,
      privateCount,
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
    onlineUserIds,
    sparks.length,
    statsSnapshot,
    users,
  ]);

  const filteredUsers = useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = users.filter((u) => {
      if (filter === 'online' && !isUserLiveOnline(u, onlineUserIds)) return false;
      if (
        filter === 'active24h' &&
        !isUserLiveOnline(u, onlineUserIds) &&
        !isWithinHours(u.last_seen, 24)
      ) {
        return false;
      }
      if (filter === 'verified' && !u.is_verified) return false;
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
      // Default: online first, then most recent last_seen
      const aOnline = isUserLiveOnline(a, onlineUserIds) ? 1 : 0;
      const bOnline = isUserLiveOnline(b, onlineUserIds) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;
      return new Date(b.last_seen).getTime() - new Date(a.last_seen).getTime();
    });
  }, [filter, onlineUserIds, query, sortBy, userStatsMap, users]);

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

  const handleToggleVerified = (targetUserId: string, nextVerified: boolean) => {
    if (!verifiedAccess) return;
    toggleUserVerified(targetUserId, nextVerified);
  };

  const handleExportCsv = () => {
    const headers = [
      'Display Name',
      'Handle',
      'Email',
      'Status',
      'Last Active',
      'Joined At',
      'Verified',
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
      const live = isUserLiveOnline(u, onlineUserIds);
      return [
        u.display_name,
        `@${u.handle}`,
        u.email || '',
        live ? 'Online' : 'Offline',
        u.last_seen,
        u.created_at,
        u.is_verified ? 'Yes' : 'No',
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
    a.download = `gupshup-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filterChips: { id: UserFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: overview.totalUsers },
    { id: 'online', label: 'Online', count: overview.onlineCount },
    { id: 'active24h', label: '24h Active', count: overview.active24hCount },
    { id: 'verified', label: 'Verified', count: overview.verifiedCount },
    { id: 'pending', label: 'Incomplete', count: overview.pendingOnboardingCount },
    { id: 'private', label: 'Private', count: overview.privateCount },
  ];

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-6xl bg-[#0b0d14] border border-white/10 rounded-t-3xl sm:rounded-2xl flex flex-col h-[94dvh] sm:h-[88dvh] shadow-2xl overflow-hidden"
      >
        {/* Mobile Handle */}
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        {/* Sticky Top Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 bg-[#0f121b] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-500/15 border border-blue-500/30 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4.5 h-4.5 text-blue-400" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-white truncate">
                  GupShup Admin Console
                </h2>
                <span className="hidden sm:inline text-[11px] font-mono-num text-zinc-400">
                  · {authenticatedEmail || currentUser?.email}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate font-mono-num">
                {overview.totalUsers} registered · {overview.onlineCount} online now
                {statsSnapshot?.fetchedAt
                  ? ` · synced ${formatRelativeTime(statsSnapshot.fetchedAt)}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={loadDetailedStats}
              disabled={loadingStats}
              title="Refresh live user & platform stats"
              className="min-h-[40px] px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              title="Export filtered users CSV"
              className="min-h-[40px] px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 whitespace-nowrap active:scale-95 transition-all"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 text-zinc-300 hover:text-white active:scale-95 transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* KPI Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="rounded-xl bg-[#111420] border border-white/10 p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                <span>Total Accounts</span>
                <Users className="w-3.5 h-3.5 text-violet-400" />
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-white font-mono-num">
                {overview.totalUsers}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono-num">
                {overview.onboardedCount} onboarded · {overview.pendingOnboardingCount} pending
              </div>
            </div>

            <div className="rounded-xl bg-[#111420] border border-white/10 p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                <span>Live &amp; Active</span>
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-white font-mono-num">
                {overview.onlineCount}
                <span className="text-xs font-semibold text-emerald-400 ml-1.5">online</span>
              </div>
              <div className="text-[11px] text-zinc-400 font-mono-num">
                {overview.active24hCount} active in 24h ({overview.active24hPct}%)
              </div>
            </div>

            <div className="rounded-xl bg-[#111420] border border-white/10 p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                <span>Sparks &amp; Blinks</span>
                <Flame className="w-3.5 h-3.5 text-fuchsia-400" />
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-white font-mono-num">
                {overview.totalSparks}
                <span className="text-xs font-normal text-zinc-400 ml-1.5">sparks</span>
              </div>
              <div className="text-[11px] text-zinc-400 font-mono-num">
                {overview.activeBlinks} live blinks · {overview.activeNotesCount} notes
              </div>
            </div>

            <div className="rounded-xl bg-[#111420] border border-white/10 p-3.5 space-y-1">
              <div className="flex items-center justify-between text-[11px] font-medium text-zinc-400">
                <span>Chats &amp; Messages</span>
                <MessageCircle className="w-3.5 h-3.5 text-sky-400" />
              </div>
              <div className="text-xl sm:text-2xl font-extrabold text-white font-mono-num">
                {overview.totalMessages}
                <span className="text-xs font-normal text-zinc-400 ml-1.5">msgs</span>
              </div>
              <div className="text-[11px] text-zinc-400 font-mono-num">
                {overview.totalChats} chats ({overview.groupChats} groups) · {overview.messages24h}{' '}
                today
              </div>
            </div>
          </div>

          {/* Compact Platform Breakdown Strip */}
          <div className="rounded-xl bg-[#111420] border border-white/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-x-5 gap-y-2 text-[11px] text-zinc-300 font-mono-num">
            <span>
              Onboarding{' '}
              <strong className="text-white">{overview.onboardingPct}%</strong>
            </span>
            <span>
              Verified <strong className="text-blue-400">{overview.verifiedCount}</strong>
            </span>
            <span>
              Private Profiles <strong className="text-white">{overview.privateCount}</strong>
            </span>
            <span>
              Follow Edges <strong className="text-white">{overview.totalFollows}</strong>
            </span>
            <span>
              Total Blinks <strong className="text-white">{overview.totalBlinks}</strong>
            </span>
            <span>
              Pending Requests <strong className="text-amber-300">{overview.pendingRequests}</strong>
            </span>
          </div>

          {/* Search, Filters, and Sort Toolbar */}
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name, @handle, email ID, or user ID..."
                  className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-xl bg-[#111420] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center gap-1.5 px-3 min-h-[44px] rounded-xl bg-[#111420] border border-white/10 w-full sm:w-auto">
                  <ArrowUpDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as UserSort)}
                    aria-label="Sort users"
                    className="bg-transparent text-base sm:text-xs text-zinc-200 focus:outline-none w-full"
                  >
                    <option value="last_active" className="bg-[#111420]">
                      Sort: Last Active
                    </option>
                    <option value="newest" className="bg-[#111420]">
                      Sort: Newest Joined
                    </option>
                    <option value="messages" className="bg-[#111420]">
                      Sort: Most Messages
                    </option>
                    <option value="sparks" className="bg-[#111420]">
                      Sort: Most Sparks
                    </option>
                    <option value="name" className="bg-[#111420]">
                      Sort: Name A–Z
                    </option>
                  </select>
                </div>
              </div>
            </div>

            {/* Filter Segments */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
              {filterChips.map((chip) => {
                const active = filter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => setFilter(chip.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors border ${
                      active
                        ? 'bg-blue-500/20 border-blue-500/40 text-blue-200'
                        : 'bg-[#111420] border-white/10 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span>{chip.label}</span>
                    <span className="font-mono-num text-[11px] opacity-80">{chip.count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Empty State */}
          {filteredUsers.length === 0 ? (
            <div className="rounded-xl bg-[#111420] border border-white/10 py-12 px-4 text-center space-y-2">
              <div className="text-sm font-semibold text-white">No matching users found</div>
              <p className="text-xs text-zinc-400">
                Try clearing your search filter or switching to the All tab.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile Card Directory */}
              <div className="md:hidden space-y-2.5">
                {filteredUsers.map((u) => {
                  const st = userStatsMap[u.id];
                  const live = isUserLiveOnline(u, onlineUserIds);
                  const isOwner = isOwnerAdminEmail(u.email);

                  return (
                    <div
                      key={u.id}
                      className="rounded-2xl bg-[#111420] border border-white/10 p-3.5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedUserId(u.id)}
                          className="flex items-center gap-3 min-w-0 text-left flex-1"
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
                              {u.is_verified && (
                                <BadgeCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                              )}
                              {u.is_private && (
                                <Lock className="w-3 h-3 text-zinc-400 shrink-0" />
                              )}
                              {isOwner && (
                                <span className="text-[10px] font-bold text-blue-400 shrink-0">
                                  OWNER
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-zinc-400 truncate">
                              @{u.handle} · {u.vibe}
                            </div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleToggleVerified(u.id, !u.is_verified)}
                          className={`min-h-[36px] px-2.5 py-1 rounded-xl text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                            u.is_verified
                              ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                              : 'bg-white/5 text-zinc-300 border border-white/10 hover:bg-white/10'
                          }`}
                        >
                          {u.is_verified ? 'Verified' : 'Verify'}
                        </button>
                      </div>

                      {/* Email & Status Row */}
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
                              className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 shrink-0"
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

                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span
                            className={`font-semibold flex items-center gap-1.5 ${
                              live ? 'text-emerald-400' : 'text-zinc-400'
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                live ? 'bg-emerald-400' : 'bg-zinc-600'
                              }`}
                            />
                            {live ? 'Online now' : `Last active ${formatRelativeTime(u.last_seen)}`}
                          </span>
                          <span className="text-zinc-500 font-mono-num">
                            Joined {formatRelativeTime(u.created_at)}
                          </span>
                        </div>
                      </div>

                      {/* Compact User Stats + Inspect */}
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                        <div className="text-[11px] text-zinc-400 font-mono-num truncate">
                          {st?.sparksCount ?? 0} sparks · {st?.followersCount ?? 0} followers ·{' '}
                          {st?.messagesSent ?? 0} msgs
                          {!u.onboarding_completed ? ' · Onboarding pending' : ''}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedUserId(u.id)}
                          className="min-h-[34px] px-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.09] text-xs font-semibold text-zinc-200 flex items-center gap-1 shrink-0 whitespace-nowrap"
                        >
                          <span>Details</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Full Table */}
              <div className="hidden md:block rounded-xl bg-[#111420] border border-white/10 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 bg-[#0d1019] text-[11px] uppercase tracking-wider text-zinc-400 font-semibold">
                        <th className="py-3 px-4">User</th>
                        <th className="py-3 px-4">Email ID</th>
                        <th className="py-3 px-4">Last Active</th>
                        <th className="py-3 px-4">Stats</th>
                        <th className="py-3 px-4">Joined</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06] text-xs">
                      {filteredUsers.map((u) => {
                        const st = userStatsMap[u.id];
                        const live = isUserLiveOnline(u, onlineUserIds);
                        const isOwner = isOwnerAdminEmail(u.email);

                        return (
                          <tr
                            key={u.id}
                            className="hover:bg-white/[0.025] transition-colors group"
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
                                    <span className="truncate max-w-[160px]">
                                      {u.display_name}
                                    </span>
                                    {u.is_verified && (
                                      <BadgeCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                    )}
                                    {u.is_private && (
                                      <Lock className="w-3 h-3 text-zinc-400 shrink-0" />
                                    )}
                                    {isOwner && (
                                      <span className="text-[10px] font-bold text-blue-400">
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
                              <div className="flex items-center gap-1.5 max-w-[230px]">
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

                            <td className="py-3 px-4 whitespace-nowrap">
                              <div
                                className={`font-semibold flex items-center gap-1.5 ${
                                  live ? 'text-emerald-400' : 'text-zinc-200'
                                }`}
                              >
                                <span
                                  className={`w-2 h-2 rounded-full ${
                                    live ? 'bg-emerald-400' : 'bg-zinc-600'
                                  }`}
                                />
                                <span>
                                  {live ? 'Online now' : formatRelativeTime(u.last_seen)}
                                </span>
                              </div>
                              <div className="text-[11px] text-zinc-500 font-mono-num">
                                {formatExactDateTime(u.last_seen)}
                              </div>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap font-mono-num">
                              <div className="text-zinc-200">
                                {st?.sparksCount ?? 0} sparks · {st?.messagesSent ?? 0} msgs ·{' '}
                                {st?.chatsCount ?? 0} chats
                              </div>
                              <div className="text-[11px] text-zinc-500">
                                {st?.followersCount ?? 0} followers · {st?.followingCount ?? 0}{' '}
                                following · {st?.activeBlinksCount ?? 0} live blinks
                              </div>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap font-mono-num text-zinc-300">
                              <div>{formatRelativeTime(u.created_at)}</div>
                              <div className="text-[11px] text-zinc-500">
                                {formatExactDateTime(u.created_at)}
                              </div>
                            </td>

                            <td className="py-3 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleToggleVerified(u.id, !u.is_verified)}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors ${
                                    u.is_verified
                                      ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                                      : 'bg-white/[0.06] text-zinc-300 hover:bg-white/[0.12]'
                                  }`}
                                >
                                  {u.is_verified ? 'Verified' : 'Verify'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setSelectedUserId(u.id)}
                                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-zinc-200 text-[11px] font-semibold"
                                >
                                  Inspect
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
        </div>
      </div>

      {/* Selected User Inspector Sub-Modal */}
      {selectedUser && selectedStats && (
        <div
          onClick={() => setSelectedUserId(null)}
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-[#111420] border border-white/15 rounded-t-3xl sm:rounded-2xl max-h-[88dvh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
              <span className="text-sm font-bold text-white">User Account Details</span>
              <button
                type="button"
                onClick={() => setSelectedUserId(null)}
                aria-label="Close user details"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={selectedUser.avatar_url || getUserAvatarFallback(selectedUser.handle)}
                    alt={selectedUser.display_name}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-full object-cover border border-white/15 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-base font-extrabold text-white truncate">
                        {selectedUser.display_name}
                      </h3>
                      {selectedUser.is_verified && (
                        <BadgeCheck className="w-4 h-4 text-blue-400 shrink-0" />
                      )}
                    </div>
                    <div className="text-xs text-zinc-400 truncate">
                      @{selectedUser.handle} · {selectedUser.vibe}
                    </div>
                    <div className="text-[11px] font-mono-num mt-0.5">
                      {isUserLiveOnline(selectedUser, onlineUserIds) ? (
                        <span className="text-emerald-400 font-semibold">Online now</span>
                      ) : (
                        <span className="text-zinc-400">
                          Last active {formatRelativeTime(selectedUser.last_seen)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Identity & Contact */}
              <div className="rounded-xl bg-[#0b0d14] border border-white/10 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400 flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    Email ID
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('detail-email', selectedUser.email || '')}
                    className="font-mono text-zinc-100 hover:text-blue-300 flex items-center gap-1.5 truncate max-w-[260px]"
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
                  <span className="text-zinc-400">User ID</span>
                  <button
                    type="button"
                    onClick={() => handleCopy('detail-id', selectedUser.id)}
                    className="font-mono text-[11px] text-zinc-300 hover:text-blue-300 flex items-center gap-1.5 truncate max-w-[240px]"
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
                  <span className="text-zinc-400 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" />
                    Last Seen
                  </span>
                  <span className="font-mono-num text-zinc-200">
                    {formatExactDateTime(selectedUser.last_seen)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    Joined
                  </span>
                  <span className="font-mono-num text-zinc-200">
                    {formatExactDateTime(selectedUser.created_at)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-400">Account Flags</span>
                  <span className="text-zinc-200 font-mono-num">
                    {selectedUser.onboarding_completed ? 'Onboarded' : 'Setup pending'} ·{' '}
                    {selectedUser.is_private ? 'Private' : 'Public'} ·{' '}
                    {selectedUser.vault_pin_hash ? 'Vault PIN set' : 'No Vault PIN'}
                  </span>
                </div>
              </div>

              {/* Activity Stats Grid */}
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-[#0b0d14] border border-white/10 p-2.5">
                  <div className="text-base font-extrabold text-white font-mono-num">
                    {selectedStats.messagesSent}
                  </div>
                  <div className="text-[11px] text-zinc-400">Messages</div>
                </div>
                <div className="rounded-xl bg-[#0b0d14] border border-white/10 p-2.5">
                  <div className="text-base font-extrabold text-white font-mono-num">
                    {selectedStats.chatsCount}
                  </div>
                  <div className="text-[11px] text-zinc-400">Chats</div>
                </div>
                <div className="rounded-xl bg-[#0b0d14] border border-white/10 p-2.5">
                  <div className="text-base font-extrabold text-white font-mono-num">
                    {selectedStats.sparksCount}
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    Sparks ({selectedStats.sparkLikesReceived} likes)
                  </div>
                </div>
                <div className="rounded-xl bg-[#0b0d14] border border-white/10 p-2.5">
                  <div className="text-base font-extrabold text-white font-mono-num">
                    {selectedStats.followersCount}
                  </div>
                  <div className="text-[11px] text-zinc-400">Followers</div>
                </div>
                <div className="rounded-xl bg-[#0b0d14] border border-white/10 p-2.5">
                  <div className="text-base font-extrabold text-white font-mono-num">
                    {selectedStats.followingCount}
                  </div>
                  <div className="text-[11px] text-zinc-400">Following</div>
                </div>
                <div className="rounded-xl bg-[#0b0d14] border border-white/10 p-2.5">
                  <div className="text-base font-extrabold text-white font-mono-num">
                    {selectedStats.activeBlinksCount}/{selectedStats.blinksCount}
                  </div>
                  <div className="text-[11px] text-zinc-400">Live/All Blinks</div>
                </div>
              </div>

              {/* Bio, Interests, Note, Song */}
              {(selectedUser.bio ||
                selectedUser.interests?.length > 0 ||
                selectedUser.links?.length > 0 ||
                selectedUser.active_note ||
                selectedUser.profile_song) && (
                <div className="rounded-xl bg-[#0b0d14] border border-white/10 p-3.5 space-y-2.5 text-xs">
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
                      <div className="text-[11px] font-semibold text-zinc-400 mb-0.5">Links</div>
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

              {/* Actions */}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    handleToggleVerified(selectedUser.id, !selectedUser.is_verified)
                  }
                  className={`flex-1 min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                    selectedUser.is_verified
                      ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                      : 'bg-white/10 text-white hover:bg-white/15'
                  }`}
                >
                  {selectedUser.is_verified ? 'Remove Verified Badge' : 'Grant Verified Badge'}
                </button>
                {onViewProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedUserId(null);
                      onViewProfile(selectedUser.id);
                    }}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-zinc-200"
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
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-xs font-bold text-white"
                  >
                    Message
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
