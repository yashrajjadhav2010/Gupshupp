import React, { useMemo, useState } from 'react';
import { Check, CheckCheck, ChevronDown, Clock, Eye, EyeOff, Info, X } from 'lucide-react';
import { getUserAvatarFallback } from '../../services/avatarService';
import { Chat, Message, UserProfile } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface MessageInfoModalProps {
  message: Message | null;
  chat: Chat;
  currentUserId: string;
  usersById: Record<string, UserProfile>;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
}

export function MessageInfoModal({
  message,
  chat,
  currentUserId,
  usersById,
  onClose,
  onViewProfile,
}: MessageInfoModalProps) {
  const [showUnseen, setShowUnseen] = useState(false);

  const { seenUserIds, unseenUserIds, viewedOnceIds, revealedIds } = useMemo(() => {
    if (!message) {
      return {
        seenUserIds: [] as string[],
        unseenUserIds: [] as string[],
        viewedOnceIds: [] as string[],
        revealedIds: [] as string[],
      };
    }

    const otherParticipants = chat.participants.filter((uid) => uid !== message.sender_id);
    const seenSet = new Set(
      (message.seen_by || []).filter((uid) => uid !== message.sender_id)
    );
    // In 1-on-1 DMs, legacy rows may only mark `is_read` without populating `seen_by`
    if (!chat.is_group && message.is_read && otherParticipants.length === 1) {
      seenSet.add(otherParticipants[0]);
    }

    const seen = Array.from(seenSet);
    const unseen = otherParticipants.filter((uid) => !seenSet.has(uid));
    const viewedOnce = (message.viewed_by || []).filter((uid) => uid !== message.sender_id);
    const revealed = (message.revealed_by || []).filter((uid) => uid !== message.sender_id);

    return {
      seenUserIds: seen,
      unseenUserIds: unseen,
      viewedOnceIds: viewedOnce,
      revealedIds: revealed,
    };
  }, [chat.is_group, chat.participants, message]);

  if (!message) return null;

  const sentLabel = new Date(message.created_at).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const readLabel = message.read_at
    ? new Date(message.read_at).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const previewText = message.is_deleted
    ? 'Deleted message'
    : message.is_hidden && !message.revealed_by?.includes(currentUserId)
    ? `${message.hidden_emoji || '👀'} Hidden spoiler message`
    : message.is_view_once
    ? '👁️ View-once ephemeral message'
    : message.text?.trim()
    ? message.text
    : message.type === 'poll'
    ? `📊 ${message.poll_data?.question || 'Poll'}`
    : message.type === 'voice'
    ? '🎤 Voice note'
    : message.type === 'music'
    ? `🎵 ${message.music_track?.title || 'Shared song'}`
    : message.type === 'image'
    ? '📷 Photo'
    : message.type === 'gif'
    ? 'GIF'
    : message.type === 'sticker'
    ? '✨ Sticker'
    : message.type === 'doodle'
    ? '🎨 Hand-drawn doodle'
    : 'Message';

  const totalRecipients = chat.participants.filter((uid) => uid !== message.sender_id).length;

  const renderUserRow = (uid: string, subtitle?: string) => {
    const user = usersById[uid];
    const isMe = uid === currentUserId;
    const displayName = isMe
      ? 'You'
      : chat.nicknames?.[uid] || user?.display_name || 'Member';
    return (
      <button
        key={uid}
        type="button"
        disabled={isMe || !onViewProfile || !user}
        onClick={() => {
          if (isMe || !onViewProfile || !user) return;
          onClose();
          onViewProfile(uid);
        }}
        className="w-full min-h-[48px] px-3 py-2 rounded-2xl bg-[#0c0e14] hover:bg-white/[0.06] disabled:hover:bg-[#0c0e14] border border-white/[0.06] flex items-center justify-between gap-3 text-left transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <img
            src={user?.avatar_url || getUserAvatarFallback(user?.handle || uid)}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-full object-cover border border-white/10 shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-xs font-bold text-white truncate">{displayName}</span>
              {!isMe && <VerificationBadge tier={getUserVerificationTier(user)} size="xs" />}
            </div>
            <div className="text-[11px] text-zinc-400 truncate">
              {subtitle || (user?.handle ? `@${user.handle}` : 'Chat member')}
            </div>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Message info"
        className="w-full sm:max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[84dvh] shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Info className="w-4 h-4 text-fuchsia-400 shrink-0" />
            <h3 className="text-sm font-bold text-white truncate">Message Info</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close message info"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4">
          {/* Message Preview */}
          <div className="px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 space-y-1">
            <p className="text-xs text-zinc-100 line-clamp-3 break-words">{previewText}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-zinc-400 font-mono-num">
              <span>Sent {sentLabel}</span>
              {!chat.is_group && readLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-fuchsia-300">Read {readLabel}</span>
                </>
              )}
              {message.is_edited && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Edited</span>
                </>
              )}
            </div>
          </div>

          {/* Read / Seen By */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-zinc-200 inline-flex items-center gap-1.5">
                {seenUserIds.length > 0 ? (
                  <CheckCheck className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                ) : (
                  <Check className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                )}
                <span>Seen By</span>
              </span>
              <span className="text-[11px] font-mono-num text-zinc-400">
                {totalRecipients > 0
                  ? `${seenUserIds.length} / ${totalRecipients}`
                  : seenUserIds.length}
              </span>
            </div>

            {seenUserIds.length === 0 ? (
              <div className="rounded-2xl bg-[#0c0e14] border border-white/[0.06] px-3.5 py-3 text-xs text-zinc-400 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <span>Delivered · Waiting for members to open this chat</span>
              </div>
            ) : (
              <div className="space-y-1.5">
                {seenUserIds.map((uid) =>
                  renderUserRow(
                    uid,
                    !chat.is_group && readLabel ? `Seen ${readLabel}` : undefined
                  )
                )}
              </div>
            )}
          </div>

          {/* View-Once Opened By */}
          {message.is_view_once && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold text-amber-300 inline-flex items-center gap-1.5">
                  <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  <span>Opened View-Once</span>
                </span>
                <span className="text-[11px] font-mono-num text-zinc-400">
                  {viewedOnceIds.length}
                </span>
              </div>
              {viewedOnceIds.length === 0 ? (
                <div className="rounded-2xl bg-[#0c0e14] border border-white/[0.06] px-3.5 py-2.5 text-xs text-zinc-500">
                  Nobody has opened this view-once message yet
                </div>
              ) : (
                <div className="space-y-1.5">
                  {viewedOnceIds.map((uid) => renderUserRow(uid, 'Opened once'))}
                </div>
              )}
            </div>
          )}

          {/* Spoiler Revealed By */}
          {message.is_hidden && (
            <div className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold text-violet-300 inline-flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 shrink-0" />
                  <span>Spoiler Revealed By</span>
                </span>
                <span className="text-[11px] font-mono-num text-zinc-400">
                  {revealedIds.length}
                </span>
              </div>
              {revealedIds.length === 0 ? (
                <div className="rounded-2xl bg-[#0c0e14] border border-white/[0.06] px-3.5 py-2.5 text-xs text-zinc-500">
                  Nobody has revealed this hidden message yet
                </div>
              ) : (
                <div className="space-y-1.5">
                  {revealedIds.map((uid) => renderUserRow(uid, 'Revealed message'))}
                </div>
              )}
            </div>
          )}

          {/* Waiting to be Seen (Group Chats) */}
          {chat.is_group && unseenUserIds.length > 0 && (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowUnseen((s) => !s)}
                className="w-full px-1 py-1 flex items-center justify-between text-xs font-semibold text-zinc-400 hover:text-zinc-200 transition-colors"
              >
                <span>Not seen yet ({unseenUserIds.length})</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${showUnseen ? 'rotate-180' : ''}`}
                />
              </button>
              {showUnseen && (
                <div className="space-y-1.5 opacity-80">
                  {unseenUserIds.map((uid) => renderUserRow(uid, 'Delivered'))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
