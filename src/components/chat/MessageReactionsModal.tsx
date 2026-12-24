import React, { useEffect, useMemo, useState } from 'react';
import { SmilePlus, Trash2, Users, X } from 'lucide-react';
import { isAlertPollReactionKey } from '../../lib/officialAlerts';
import { getUserAvatarFallback } from '../../services/avatarService';
import {
  getAvatarReactionMood,
  getDefaultAvatarConfig,
  getTagReactionText,
  isAvatarReactionKey,
  isTagReactionKey,
  loadCustomAvatarConfig,
} from '../../services/avatarStickerService';
import { Message, UserProfile } from '../../types';
import { AnimatedEmoji } from '../common/AnimatedEmoji';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { CustomAvatarSvg } from './AvatarStickerStudio';

interface MessageReactionsModalProps {
  message: Message | null;
  initialEmoji?: string | null;
  currentUserId: string;
  usersById: Record<string, UserProfile>;
  nicknames?: Record<string, string>;
  onClose: () => void;
  onToggleReaction: (msg: Message, emoji: string) => void;
  onViewProfile?: (userId: string) => void;
}

function renderReactionGlyph(key: string, size: 'xs' | 'sm' = 'xs') {
  if (isTagReactionKey(key)) {
    return (
      <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-400/35 text-[10px] font-black tracking-wide text-fuchsia-200 leading-none">
        {getTagReactionText(key)}
      </span>
    );
  }
  if (isAvatarReactionKey(key)) {
    const mood = getAvatarReactionMood(key);
    return (
      <span className="inline-flex items-center gap-1">
        <AnimatedEmoji emoji={mood?.emoji || '😎'} size={size} />
        {mood?.label && (
          <span className="text-[11px] font-semibold text-zinc-200">{mood.label}</span>
        )}
      </span>
    );
  }
  return <AnimatedEmoji emoji={key} size={size} />;
}

export function MessageReactionsModal({
  message,
  initialEmoji,
  currentUserId,
  usersById,
  nicknames,
  onClose,
  onToggleReaction,
  onViewProfile,
}: MessageReactionsModalProps) {
  const [selectedTab, setSelectedTab] = useState<string>(initialEmoji || 'all');

  const reactionEntries = useMemo(() => {
    if (!message?.reactions) return [];
    return Object.entries(message.reactions).filter(
      ([key, userIds]) => !isAlertPollReactionKey(key) && Array.isArray(userIds) && userIds.length > 0
    );
  }, [message?.reactions]);

  useEffect(() => {
    if (!message) return;
    if (
      initialEmoji &&
      initialEmoji !== 'all' &&
      reactionEntries.some(([key]) => key === initialEmoji)
    ) {
      setSelectedTab(initialEmoji);
    } else {
      setSelectedTab('all');
    }
  }, [initialEmoji, message?.id]);

  // If the currently selected emoji tab gets removed (last user unreacted), fall back cleanly to 'all'
  useEffect(() => {
    if (
      selectedTab !== 'all' &&
      reactionEntries.length > 0 &&
      !reactionEntries.some(([key]) => key === selectedTab)
    ) {
      setSelectedTab('all');
    }
  }, [reactionEntries, selectedTab]);

  const totalReactions = useMemo(
    () => reactionEntries.reduce((sum, [, uids]) => sum + uids.length, 0),
    [reactionEntries]
  );

  const visibleRows = useMemo(() => {
    const entriesToShow =
      selectedTab === 'all'
        ? reactionEntries
        : reactionEntries.filter(([key]) => key === selectedTab);

    const rows: { uid: string; emoji: string; name: string }[] = [];
    for (const [emoji, userIds] of entriesToShow) {
      for (const uid of userIds) {
        const user = usersById[uid];
        const name =
          uid === currentUserId
            ? 'You'
            : nicknames?.[uid] || user?.display_name || 'Member';
        rows.push({ uid, emoji, name });
      }
    }

    return rows.sort((a, b) => {
      if (a.uid === currentUserId && b.uid !== currentUserId) return -1;
      if (b.uid === currentUserId && a.uid !== currentUserId) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [currentUserId, nicknames, reactionEntries, selectedTab, usersById]);

  if (!message) return null;

  const activeEmojiHasMine =
    selectedTab !== 'all' &&
    Boolean(message.reactions?.[selectedTab]?.includes(currentUserId));

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Message reactions"
        className="w-full sm:max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[82dvh] shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-4 h-4 text-fuchsia-400 shrink-0" />
            <h3 className="text-sm font-bold text-white truncate">Reactions</h3>
            <span className="text-xs font-mono-num text-zinc-400">
              {totalReactions}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reactions"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Tabs */}
        {reactionEntries.length > 0 && (
          <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 bg-[#0d0e16]">
            <button
              type="button"
              onClick={() => setSelectedTab('all')}
              className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 border transition-colors shrink-0 ${
                selectedTab === 'all'
                  ? 'bg-fuchsia-600/25 border-fuchsia-400/50 text-white'
                  : 'bg-white/[0.04] border-white/10 text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <span>All</span>
              <span className="font-mono-num text-[11px] opacity-80">{totalReactions}</span>
            </button>

            {reactionEntries.map(([emoji, userIds]) => {
              const isActive = selectedTab === emoji;
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setSelectedTab(emoji)}
                  className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 border transition-colors shrink-0 ${
                    isActive
                      ? 'bg-fuchsia-600/25 border-fuchsia-400/50 text-white'
                      : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.08]'
                  }`}
                >
                  {renderReactionGlyph(emoji, 'xs')}
                  <span className="font-mono-num text-[11px] opacity-85">
                    {userIds.length}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Reactor List */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-1.5">
          {visibleRows.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <SmilePlus className="w-7 h-7 text-zinc-600 mx-auto" />
              <p className="text-xs font-semibold text-zinc-300">No reactions yet</p>
              <p className="text-[11px] text-zinc-500">
                Long-press or hover any message to react.
              </p>
            </div>
          ) : (
            visibleRows.map(({ uid, emoji, name }) => {
              const user = usersById[uid];
              const isMe = uid === currentUserId;
              const isAvatarReact = isAvatarReactionKey(emoji);
              const syncedCustom = user?.vault_settings?.customAvatar;
              const showCustomAvatar =
                isAvatarReact && (Boolean(syncedCustom) || isMe || !user?.avatar_url);
              const customAvatarCfg =
                syncedCustom ||
                (isMe ? loadCustomAvatarConfig(uid) : getDefaultAvatarConfig(uid));

              return (
                <button
                  key={`${emoji}_${uid}`}
                  type="button"
                  onClick={() => {
                    if (isMe) {
                      onToggleReaction(message, emoji);
                      if (totalReactions <= 1) {
                        onClose();
                      }
                    } else if (onViewProfile && user) {
                      onClose();
                      onViewProfile(uid);
                    }
                  }}
                  className="w-full min-h-[52px] px-3 py-2 rounded-2xl bg-[#0c0e14] hover:bg-white/[0.06] border border-white/[0.06] flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {showCustomAvatar ? (
                      <span className="w-9 h-9 rounded-full overflow-hidden border border-white/15 bg-zinc-900 inline-flex items-center justify-center shrink-0">
                        <CustomAvatarSvg
                          config={customAvatarCfg}
                          size={36}
                          className="rounded-full"
                        />
                      </span>
                    ) : (
                      <img
                        src={user?.avatar_url || getUserAvatarFallback(user?.handle || uid)}
                        alt={name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-white/10 shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-xs font-bold text-white truncate">{name}</span>
                        {!isMe && (
                          <VerificationBadge
                            tier={getUserVerificationTier(user)}
                            size="xs"
                          />
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {isMe
                          ? 'Tap to remove your reaction'
                          : user?.handle
                          ? `@${user.handle}`
                          : 'Group member'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {renderReactionGlyph(emoji, 'sm')}
                    {isMe && (
                      <Trash2 className="w-3.5 h-3.5 text-zinc-500" aria-hidden="true" />
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Quick Toggle Footer when viewing a specific reaction tab */}
        {selectedTab !== 'all' && (
          <div className="px-4 py-3 border-t border-white/10 bg-[#0d0e16] pb-[max(0.85rem,env(safe-area-inset-bottom))] shrink-0">
            <button
              type="button"
              onClick={() => {
                onToggleReaction(message, selectedTab);
                if (activeEmojiHasMine && totalReactions <= 1) {
                  onClose();
                }
              }}
              className={`w-full min-h-[42px] px-4 py-2 rounded-2xl text-xs font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                activeEmojiHasMine
                  ? 'bg-white/10 hover:bg-white/15 border border-white/15 text-zinc-200'
                  : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white shadow-lg shadow-fuchsia-950/30'
              }`}
            >
              <span>{activeEmojiHasMine ? 'Remove your reaction' : 'Add this reaction'}</span>
              {renderReactionGlyph(selectedTab, 'xs')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
