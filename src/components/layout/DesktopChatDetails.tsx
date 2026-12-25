import React, { useState } from 'react';
import {
  ArrowUpRight,
  Ban,
  BarChart2,
  Crown,
  ExternalLink,
  Flame,
  Hourglass,
  Image as ImageIcon,
  Link2,
  Lock,
  Megaphone,
  Music2,
  Palette,
  Phone,
  Pin,
  Search,
  Shield,
  Tag,
  Timer,
  Unlock,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useCall } from '../../contexts/CallContext';
import { CHAT_THEMES } from '../../lib/constants';
import {
  DISAPPEARING_TIMER_OPTIONS,
  formatDisappearingDuration,
  getChatDisappearingSeconds,
  isMessageDisappeared,
} from '../../lib/disappearingMessages';
import { getGroupAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { splitTextWithUrls } from '../../services/linkPreviewService';
import { formatStreakPromptText, getChatStreakStatus } from '../../services/streakService';
import { Chat } from '../../types';
import {
  getChatVerificationTier,
  getUserVerificationTier,
  isChatBroadcastMode,
  isElevatedVerificationTier,
  VerificationBadge,
} from '../common/VerificationBadge';
import { GroupInviteAdminSection } from '../chat/GroupInviteAdminSection';

interface DesktopChatDetailsProps {
  chat: Chat;
  onClose: () => void;
  onOpenSettings: () => void;
  onOpenSearch?: () => void;
  onViewProfile: (userId: string) => void;
  onPromptSetVaultPin?: () => void;
}

export function DesktopChatDetails({
  chat,
  onClose,
  onOpenSettings,
  onOpenSearch,
  onViewProfile,
  onPromptSetVaultPin,
}: DesktopChatDetailsProps) {
  const {
    currentUser,
    users,
    usersById,
    messagesByChat,
    isUserOnline,
    togglePinChat,
    toggleLockChat,
    toggleChatBroadcastMode,
    setChatDisappearingTimer,
    updateChatSettings,
    toggleBlockUser,
    blockedUsers,
    jumpToChatMessage,
  } = useApp();
  const { startCall, activeCall } = useCall();

  const [addingMember, setAddingMember] = useState(false);
  const [editingNicknameFor, setEditingNicknameFor] = useState<string | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [savingTimer, setSavingTimer] = useState(false);
  const [sharedTab, setSharedTab] = useState<'media' | 'songs' | 'links' | 'polls'>('media');

  if (!currentUser) return null;

  const isPinned = chat.pinned_by?.includes(currentUser.id);
  const isLocked = chat.locked_by?.includes(currentUser.id);
  const isAdmin = chat.admins?.includes(currentUser.id);
  const isBroadcastMode = isChatBroadcastMode(chat);
  const disappearingSec = getChatDisappearingSeconds(chat);
  const canEditDisappearing =
    !chat.is_group || ((!chat.restrict_group_info && !isBroadcastMode) || isAdmin);
  const theme =
    CHAT_THEMES.find((t) => t.id === chat.theme_id) ||
    CHAT_THEMES.find((t) => t.id === 'y-signature') ||
    CHAT_THEMES[0];
  const streakStatus = getChatStreakStatus(chat, currentUser.id);
  const streakPrompt = formatStreakPromptText(streakStatus, chat, currentUser.id, usersById);

  const otherId = !chat.is_group
    ? chat.participants.find((id) => id !== currentUser.id) || ''
    : '';
  const otherUser = otherId ? usersById[otherId] : null;
  const isBlocked = otherId
    ? blockedUsers.some((b) => b.blocker_id === currentUser.id && b.blocked_id === otherId)
    : false;

  const title = chat.is_group
    ? chat.group_name || 'Group Chat'
    : chat.nicknames?.[otherId] || otherUser?.display_name || 'Chat';

  const avatar = chat.is_group
    ? chat.group_avatar || getGroupAvatarFallback(title)
    : otherUser?.avatar_url || getUserAvatarFallback(otherUser?.handle || 'user');

  const activeChatMessages = (messagesByChat[chat.id] || []).filter(
    (m) => !m.is_deleted && !isMessageDisappeared(m)
  );

  const mediaMessages = activeChatMessages
    .filter((m) => (m.type === 'image' || m.type === 'doodle') && Boolean(m.media_url))
    .slice()
    .reverse();

  const songMessages = activeChatMessages
    .filter(
      (m) =>
        (m.type === 'music' && Boolean(m.music_track)) ||
        (m.media_meta?.cardKind === 'jam_invite' && Boolean(m.media_meta?.jamInvite))
    )
    .slice()
    .reverse();

  const linkItems: {
    id: string;
    messageId: string;
    href: string;
    domain: string;
    senderName: string;
  }[] = [];
  for (let i = activeChatMessages.length - 1; i >= 0; i -= 1) {
    const m = activeChatMessages[i];
    if (!m.text) continue;
    if (m.is_hidden && m.sender_id !== currentUser.id && !m.revealed_by.includes(currentUser.id)) {
      continue;
    }
    const segments = splitTextWithUrls(m.text);
    for (let j = 0; j < segments.length; j += 1) {
      const seg = segments[j];
      if (seg.type === 'url' && seg.href) {
        let domain = seg.href;
        try {
          domain = new URL(seg.href).hostname.replace(/^www\./i, '');
        } catch {
          // keep raw href fallback
        }
        linkItems.push({
          id: `${m.id}-${j}`,
          messageId: m.id,
          href: seg.href,
          domain,
          senderName: usersById[m.sender_id]?.display_name || 'Member',
        });
      }
    }
  }

  const pollMessages = activeChatMessages
    .filter((m) => m.type === 'poll' && Boolean(m.poll_data))
    .slice()
    .reverse();

  const handleJumpFromHub = (messageId: string) => {
    jumpToChatMessage(chat.id, messageId);
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      onClose();
    }
  };

  const nonMembers = users.filter(
    (u) => !chat.participants.includes(u.id) && u.onboarding_completed
  );

  const handleSaveNickname = async (uid: string) => {
    if (containsRestrictedEmoji(nicknameDraft)) {
      notifyRestrictedEmoji();
      return;
    }
    const nextNicknames = { ...(chat.nicknames || {}) };
    if (nicknameDraft.trim()) {
      nextNicknames[uid] = nicknameDraft.trim();
    } else {
      delete nextNicknames[uid];
    }
    await updateChatSettings(chat.id, { nicknames: nextNicknames });
    setEditingNicknameFor(null);
    setNicknameDraft('');
  };

  const handleAddMember = async (uid: string) => {
    const next = Array.from(new Set([...chat.participants, uid]));
    await updateChatSettings(chat.id, { participants: next });
    setAddingMember(false);
  };

  const handleToggleMemberAdmin = async (uid: string) => {
    if (!isAdmin || uid === currentUser.id) return;
    const currentAdmins = chat.admins || [];
    const nextAdmins = currentAdmins.includes(uid)
      ? currentAdmins.filter((id) => id !== uid)
      : [...currentAdmins, uid];
    await updateChatSettings(chat.id, { admins: nextAdmins });
  };

  return (
    <aside className="fixed inset-0 z-40 md:static md:inset-auto w-full md:w-[320px] shrink-0 h-full bg-[#0c0e14] border-l border-white/10 flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3.5 md:py-3.5 border-b border-white/10">
        <span className="text-sm font-bold text-white">Chat Details</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chat details"
          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-6">
        {/* Identity Header */}
        <div className="flex flex-col items-center text-center space-y-2.5 pt-2">
          <img
            src={avatar}
            alt={title}
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-full object-cover border-2 border-white/10"
          />
          <div>
            <div className="flex items-center justify-center gap-1.5">
              <h3 className="text-base font-bold text-white">{title}</h3>
              <VerificationBadge
                tier={getChatVerificationTier(chat, usersById, currentUser.id)}
                size="sm"
                showLabel={isElevatedVerificationTier(
                  getChatVerificationTier(chat, usersById, currentUser.id)
                )}
              />
            </div>
            <p className="text-xs text-zinc-400 mt-0.5">
              {chat.is_group
                ? chat.group_description || `${chat.participants.length} members`
                : `@${otherUser?.handle || 'user'} · ${otherUser?.vibe || ''}`}
            </p>
          </div>
          {!chat.is_group && otherUser && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onViewProfile(otherUser.id)}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 active:scale-95 text-xs font-semibold text-white transition-all"
              >
                View Full Profile
              </button>
              {!isBlocked && (
                <button
                  type="button"
                  onClick={() => void startCall(otherUser, chat.id)}
                  disabled={Boolean(activeCall && activeCall.stage !== 'ended')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 active:scale-95 disabled:opacity-40 text-xs font-semibold text-emerald-300 flex items-center gap-1.5 transition-all"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Call</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Quick Toggles */}
        <div className="grid grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenSearch?.();
            }}
            className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-2xl bg-[#151721] hover:bg-white/10 active:scale-95 border border-white/5 text-xs text-zinc-200 transition-all"
          >
            <Search className="w-4 h-4 text-sky-400" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            title={`Theme: ${theme.name}`}
            className="min-h-[60px] flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-2xl bg-[#151721] hover:bg-white/10 active:scale-95 border border-white/5 text-xs text-zinc-200 transition-all"
          >
            <Palette className="w-4 h-4 text-fuchsia-400" />
            <span>Theme</span>
          </button>
          <button
            type="button"
            onClick={() => togglePinChat(chat.id)}
            className={`min-h-[60px] flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-2xl border text-xs active:scale-95 transition-all ${
              isPinned
                ? 'bg-violet-600/20 border-violet-500/40 text-violet-200'
                : 'bg-[#151721] hover:bg-white/10 border-white/5 text-zinc-200'
            }`}
          >
            <Pin className="w-4 h-4" />
            <span>{isPinned ? 'Pinned' : 'Pin'}</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              const locking = !isLocked;
              await toggleLockChat(chat.id);
              if (locking && !currentUser.vault_pin_hash) {
                onPromptSetVaultPin?.();
              }
            }}
            className={`min-h-[60px] flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-2xl border text-xs active:scale-95 transition-all ${
              isLocked
                ? 'bg-amber-500/20 border-amber-500/40 text-amber-200'
                : 'bg-[#151721] hover:bg-white/10 border-white/5 text-zinc-200'
            }`}
          >
            {isLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            <span>{isLocked ? 'Unlock' : 'Lock'}</span>
          </button>
        </div>

        {/* Daily Chat Streak Card */}
        <div className="rounded-2xl bg-[#151721] border border-white/10 p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
              <Flame
                className={`w-4 h-4 ${
                  streakStatus.count > 0 ? `${streakStatus.tier.accentText} fill-current` : 'text-zinc-500'
                }`}
              />
              <span>Daily Chat Streak</span>
            </span>
            <span className="text-xs font-extrabold font-mono-num text-white">
              {streakStatus.count}d
              {streakStatus.bestCount > 0 ? (
                <span className="text-zinc-500 font-normal"> · Best {streakStatus.bestCount}d</span>
              ) : null}
            </span>
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed flex items-center gap-1.5">
            {streakStatus.state === 'at_risk' && !streakStatus.myChattedToday && (
              <Hourglass className="w-3 h-3 text-amber-300 shrink-0" />
            )}
            <span>{streakPrompt}</span>
          </p>
        </div>

        {/* Disappearing Messages Timer Card */}
        <div className="rounded-2xl bg-[#151721] border border-white/10 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Timer
                className={`w-4 h-4 shrink-0 ${
                  disappearingSec > 0 ? 'text-cyan-400' : 'text-zinc-400'
                }`}
              />
              <span>Disappearing Messages</span>
            </span>
            <span
              className={`text-[11px] font-bold px-2 py-0.5 rounded-lg border whitespace-nowrap shrink-0 ${
                disappearingSec > 0
                  ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200'
                  : 'bg-white/5 border-white/10 text-zinc-400'
              }`}
            >
              {formatDisappearingDuration(disappearingSec)}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {DISAPPEARING_TIMER_OPTIONS.map((opt) => {
              const active = disappearingSec === opt.seconds;
              return (
                <button
                  key={opt.seconds}
                  type="button"
                  disabled={!canEditDisappearing || savingTimer}
                  onClick={async () => {
                    if (!canEditDisappearing || active || savingTimer) return;
                    setSavingTimer(true);
                    try {
                      await setChatDisappearingTimer(chat.id, opt.seconds);
                    } finally {
                      setSavingTimer(false);
                    }
                  }}
                  className={`min-h-[32px] px-1.5 rounded-lg text-[11px] font-bold border transition-colors disabled:opacity-50 ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-100'
                      : 'bg-[#0c0e14] border-white/10 text-zinc-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {opt.shortLabel}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-zinc-400 leading-relaxed">
            {disappearingSec > 0
              ? `New messages automatically vanish after ${formatDisappearingDuration(disappearingSec)}.`
              : 'Set a timer so new messages automatically expire.'}
          </p>
        </div>

        {/* Channel Announcement Broadcast Card */}
        {chat.is_group && (isAdmin || isBroadcastMode) && (
          <div className="rounded-2xl bg-[#151721] border border-white/10 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Broadcast Mode</span>
              </span>
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() =>
                    void toggleChatBroadcastMode(chat.id, !isBroadcastMode, chat.nicknames)
                  }
                  className={`min-h-[30px] px-2.5 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 border transition-colors ${
                    isBroadcastMode
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/30'
                      : 'bg-white/5 border-white/10 text-zinc-300 hover:bg-white/10'
                  }`}
                >
                  {isBroadcastMode ? 'On · Admins Only' : 'Turn On'}
                </button>
              ) : (
                <span className="text-[11px] font-semibold text-emerald-300">Active</span>
              )}
            </div>
            <p className="text-[11px] text-zinc-400 leading-relaxed">
              {isBroadcastMode
                ? 'Only channel admins can post updates. Members can react, vote in polls, and reply in comments.'
                : 'Enable to make this an announcement-only channel without member chat noise.'}
            </p>
          </div>
        )}

        {/* Group Invite Link & Member Approvals */}
        {chat.is_group && isAdmin && <GroupInviteAdminSection chat={chat} compact />}

        {/* Members & Nicknames */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-zinc-300">
              {chat.is_group ? `Members (${chat.participants.length})` : 'Nicknames'}
            </span>
            {chat.is_group && (!chat.restrict_group_info || isAdmin) && (
              <button
                type="button"
                onClick={() => setAddingMember((s) => !s)}
                className="text-xs text-fuchsia-400 hover:text-fuchsia-300 font-semibold flex items-center gap-1"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            )}
          </div>

          {addingMember && (
            <div className="rounded-xl bg-[#151721] border border-white/10 p-2 max-h-40 overflow-y-auto space-y-1">
              {nonMembers.length === 0 ? (
                <div className="text-xs text-zinc-500 p-2 text-center">No more users to add</div>
              ) : (
                nonMembers.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleAddMember(u.id)}
                    className="w-full flex items-center gap-2 p-2 rounded-lg hover:bg-white/5 text-left text-xs text-zinc-200"
                  >
                    <img
                      src={u.avatar_url || getUserAvatarFallback(u.handle)}
                      alt={u.display_name}
                      referrerPolicy="no-referrer"
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span className="truncate">{u.display_name}</span>
                    <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                  </button>
                ))
              )}
            </div>
          )}

          <div className="space-y-1.5">
            {chat.participants.map((pid) => {
              const member = usersById[pid];
              if (!member) return null;
              const isOnline = isUserOnline(member);
              const memberIsAdmin = chat.admins?.includes(pid);
              const nickname = chat.nicknames?.[pid];

              return (
                <div
                  key={pid}
                  className="p-2.5 rounded-xl bg-[#151721] border border-white/5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onViewProfile(pid)}
                      className="flex items-center gap-2.5 min-w-0 text-left"
                    >
                      <div className="relative shrink-0">
                        <img
                          src={member.avatar_url || getUserAvatarFallback(member.handle)}
                          alt={member.display_name}
                          referrerPolicy="no-referrer"
                          className="w-8 h-8 rounded-full object-cover"
                        />
                        {isOnline && (
                          <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#22c55e] border-2 border-[#151721]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate flex items-center gap-1">
                          <span className="truncate">{nickname || member.display_name}</span>
                          <VerificationBadge tier={getUserVerificationTier(member)} size="xs" />
                          {memberIsAdmin && chat.is_group && (
                            <Crown className="w-3 h-3 text-amber-400 shrink-0" />
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">@{member.handle}</div>
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {chat.is_group && isAdmin && pid !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() => void handleToggleMemberAdmin(pid)}
                          title={memberIsAdmin ? 'Remove channel admin' : 'Make channel admin'}
                          className={`min-h-[30px] px-2 rounded-lg text-[10px] font-bold whitespace-nowrap transition-colors ${
                            memberIsAdmin
                              ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                              : 'bg-white/[0.05] text-zinc-400 hover:text-white hover:bg-white/10'
                          }`}
                        >
                          {memberIsAdmin ? 'Admin' : '+ Admin'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingNicknameFor(pid);
                          setNicknameDraft(nickname || '');
                        }}
                        title="Set nickname"
                        aria-label="Set nickname"
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
                      >
                        <Tag className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {editingNicknameFor === pid && (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={nicknameDraft}
                        onChange={(e) => setNicknameDraft(sanitizeRestrictedInput(e.target.value).value)}
                        placeholder="Nickname..."
                        className="flex-1 min-w-0 px-2.5 py-2 rounded-lg bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white focus:outline-none focus:border-violet-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveNickname(pid)}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg bg-violet-600 text-xs font-semibold text-white shrink-0 active:scale-95 transition-all"
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Shared in Chat Hub */}
        <div className="rounded-2xl bg-[#151721] border border-white/10 p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white">Shared in Chat</span>
            <span className="text-[11px] text-zinc-500">Tap to jump</span>
          </div>

          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0c0e14] border border-white/10">
            {[
              { id: 'media' as const, label: 'Media', count: mediaMessages.length, icon: ImageIcon },
              { id: 'songs' as const, label: 'Songs', count: songMessages.length, icon: Music2 },
              { id: 'links' as const, label: 'Links', count: linkItems.length, icon: Link2 },
              { id: 'polls' as const, label: 'Polls', count: pollMessages.length, icon: BarChart2 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = sharedTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSharedTab(tab.id)}
                  className={`min-h-[34px] px-1.5 py-1 rounded-lg text-[10px] font-bold flex flex-col items-center justify-center gap-0.5 transition-all ${
                    active
                      ? 'bg-gradient-to-br from-fuchsia-500/25 to-violet-500/25 text-white border border-fuchsia-400/35'
                      : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <Icon className="w-3 h-3 shrink-0" />
                    <span>{tab.count}</span>
                  </div>
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {sharedTab === 'media' && (
            mediaMessages.length === 0 ? (
              <div className="rounded-xl bg-[#0c0e14]/70 border border-white/5 p-4 text-center text-xs text-zinc-500">
                No shared photos or doodles yet
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 max-h-64 overflow-y-auto pr-0.5">
                {mediaMessages.slice(0, 18).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleJumpFromHub(m.id)}
                    className="group relative aspect-square rounded-xl overflow-hidden border border-white/10 hover:border-fuchsia-400/50 active:scale-95 transition-all"
                  >
                    <img
                      src={m.media_url!}
                      alt={m.type === 'doodle' ? 'Shared doodle' : 'Shared media'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {m.type === 'doodle' && (
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded-md bg-black/70 text-[9px] font-semibold text-white">
                        Doodle
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )
          )}

          {sharedTab === 'songs' && (
            songMessages.length === 0 ? (
              <div className="rounded-xl bg-[#0c0e14]/70 border border-white/5 p-4 text-center text-xs text-zinc-500">
                No shared songs or jams yet
              </div>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                {songMessages.slice(0, 15).map((m) => {
                  const jam = m.media_meta?.jamInvite as
                    | { title?: string; channel?: string; thumbnail?: string }
                    | undefined;
                  const titleText = m.music_track?.title || jam?.title || 'Shared Track';
                  const artistText = m.music_track?.artist || jam?.channel || 'Music Jam';
                  const artwork = m.music_track?.artworkUrl || jam?.thumbnail;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleJumpFromHub(m.id)}
                      className="w-full min-h-[48px] flex items-center gap-2.5 p-2 rounded-xl bg-[#0c0e14]/80 hover:bg-white/[0.06] border border-white/5 text-left transition-colors"
                    >
                      {artwork ? (
                        <img
                          src={artwork}
                          alt={titleText}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-lg object-cover shrink-0 border border-white/10"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg bg-fuchsia-500/15 border border-fuchsia-500/30 flex items-center justify-center shrink-0">
                          <Music2 className="w-4 h-4 text-fuchsia-300" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">{titleText}</div>
                        <div className="text-[11px] text-zinc-400 truncate">{artistText}</div>
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    </button>
                  );
                })}
              </div>
            )
          )}

          {sharedTab === 'links' && (
            linkItems.length === 0 ? (
              <div className="rounded-xl bg-[#0c0e14]/70 border border-white/5 p-4 text-center text-xs text-zinc-500">
                No shared links yet
              </div>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                {linkItems.slice(0, 15).map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 p-2 rounded-xl bg-[#0c0e14]/80 border border-white/5 hover:border-white/15 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => handleJumpFromHub(item.messageId)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="text-[11px] font-bold text-sky-300 truncate">{item.domain}</div>
                      <div className="text-[10px] text-zinc-400 truncate">{item.href}</div>
                      <div className="text-[10px] text-zinc-500 truncate mt-0.5">
                        Shared by {item.senderName}
                      </div>
                    </button>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${item.domain}`}
                      className="min-w-[34px] min-h-[34px] rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white flex items-center justify-center shrink-0 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                ))}
              </div>
            )
          )}

          {sharedTab === 'polls' && (
            pollMessages.length === 0 ? (
              <div className="rounded-xl bg-[#0c0e14]/70 border border-white/5 p-4 text-center text-xs text-zinc-500">
                No polls in this chat yet
              </div>
            ) : (
              <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                {pollMessages.slice(0, 15).map((m) => {
                  const poll = m.poll_data!;
                  const totalVotes = poll.options.reduce((acc, opt) => acc + opt.votes.length, 0);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleJumpFromHub(m.id)}
                      className="w-full p-2.5 rounded-xl bg-[#0c0e14]/80 hover:bg-white/[0.06] border border-white/5 text-left transition-colors space-y-1"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-semibold text-white line-clamp-2">
                          {poll.question}
                        </span>
                        <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        {poll.options.length} options · {totalVotes}{' '}
                        {totalVotes === 1 ? 'vote' : 'votes'}
                      </div>
                    </button>
                  );
                })}
              </div>
            )
          )}
        </div>

        {/* Privacy / Block */}
        {!chat.is_group && otherUser && (
          <button
            type="button"
            onClick={() => toggleBlockUser(otherUser.id)}
            className="w-full min-h-[44px] py-2.5 px-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 active:scale-[0.99] border border-rose-500/25 text-rose-400 text-xs font-semibold flex items-center justify-center gap-2 transition-all"
          >
            <Ban className="w-4 h-4" />
            <span>{isBlocked ? 'Unblock User' : 'Block User'}</span>
          </button>
        )}

        {chat.is_group && (
          <div className="flex items-center gap-2 text-[11px] text-zinc-500 pt-1">
            <Shield className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
            <span>
              {chat.restrict_group_info
                ? 'Only group admins can edit info & add members'
                : 'All members can edit group info'}
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}
