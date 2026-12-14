import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, MessageSquare, Music2, Search, Star, Trash2 } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getGroupAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';
import { Message } from '../../types';

interface StarredMessagesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onJumped?: () => void;
}

export function StarredMessagesModal({ isOpen, onClose, onJumped }: StarredMessagesModalProps) {
  const {
    currentUser,
    chats,
    usersById,
    starredMessages,
    toggleStarMessage,
    jumpToChatMessage,
  } = useApp();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const chatsById = useMemo(() => {
    const map: Record<string, (typeof chats)[number]> = {};
    for (const c of chats) map[c.id] = c;
    return map;
  }, [chats]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return starredMessages;
    return starredMessages.filter((entry) => {
      const sender = usersById[entry.senderId];
      const chat = chatsById[entry.chatId];
      const chatTitle = chat?.is_group ? chat.group_name || '' : sender?.display_name || '';
      return (
        entry.text.toLowerCase().includes(q) ||
        (entry.musicTitle || '').toLowerCase().includes(q) ||
        (sender?.display_name || '').toLowerCase().includes(q) ||
        chatTitle.toLowerCase().includes(q)
      );
    });
  }, [chatsById, query, starredMessages, usersById]);

  if (!isOpen || !currentUser) return null;

  return (
    <div className="fixed inset-0 z-50 md:left-[84px] lg:left-[265px] bg-[#08090f] flex flex-col overflow-hidden">
      <header className="shrink-0 bg-[#08090f]/95 backdrop-blur-xl border-b border-white/10 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 px-3.5 sm:px-6 space-y-3">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-200 hover:bg-white/10 active:scale-95 transition-all"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-base sm:text-lg font-extrabold text-white tracking-tight flex items-center gap-2">
              <Star className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0" />
              <span>Starred Messages</span>
              <span className="text-xs font-mono-num text-zinc-400">
                ({starredMessages.length})
              </span>
            </h1>
            <p className="text-[11px] text-zinc-400 truncate">
              Important chats &amp; quotes saved for quick access
            </p>
          </div>
        </div>

        <div className="max-w-2xl mx-auto relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search starred messages..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400/60"
          />
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 pb-[calc(2.5rem+env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto space-y-2.5">
          {filtered.length === 0 ? (
            <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/25 flex items-center justify-center mx-auto">
                <Star className="w-6 h-6 text-amber-400" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-white">
                  {starredMessages.length === 0
                    ? 'No starred messages yet'
                    : 'No matching starred messages'}
                </h2>
                <p className="text-xs text-zinc-400 max-w-xs mx-auto">
                  Long-press or right-click any message in a chat and tap Star to keep it here.
                </p>
              </div>
            </div>
          ) : (
            filtered.map((entry) => {
              const chat = chatsById[entry.chatId];
              const sender = usersById[entry.senderId];
              const otherId =
                chat && !chat.is_group
                  ? chat.participants.find((id) => id !== currentUser.id) || ''
                  : '';
              const otherUser = otherId ? usersById[otherId] : null;
              const chatTitle = chat
                ? chat.is_group
                  ? chat.group_name || 'Group Chat'
                  : otherUser?.display_name || sender?.display_name || 'Direct Chat'
                : 'Chat';
              const avatar = chat?.is_group
                ? chat.group_avatar || getGroupAvatarFallback(chatTitle)
                : sender?.avatar_url || getUserAvatarFallback(sender?.handle || 'u');
              const isMine = entry.senderId === currentUser.id;
              const dateLabel = new Date(entry.createdAt).toLocaleDateString([], {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div
                  key={entry.messageId}
                  className="rounded-2xl bg-[#11121A] border border-white/10 p-3.5 space-y-2.5 hover:border-amber-400/30 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={avatar}
                        alt={chatTitle}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border border-white/15 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {isMine ? 'You' : sender?.display_name || 'User'}
                          {chat?.is_group && (
                            <span className="text-zinc-400 font-medium"> · {chatTitle}</span>
                          )}
                        </div>
                        <div className="text-[11px] text-zinc-500 font-mono-num">{dateLabel}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {chat && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onJumped?.();
                            jumpToChatMessage(entry.chatId, entry.messageId);
                          }}
                          className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-semibold text-zinc-200 inline-flex items-center gap-1"
                        >
                          <span>Jump</span>
                          <ArrowUpRight className="w-3.5 h-3.5 text-fuchsia-400" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const stub = {
                            id: entry.messageId,
                            chat_id: entry.chatId,
                            sender_id: entry.senderId,
                            text: entry.text,
                            type: entry.type,
                            is_deleted: false,
                            created_at: entry.createdAt,
                          } as Message;
                          void toggleStarMessage(stub);
                        }}
                        aria-label="Unstar message"
                        title="Remove star"
                        className="min-w-[34px] min-h-[34px] rounded-xl bg-white/[0.04] hover:bg-rose-500/15 text-zinc-400 hover:text-rose-400 flex items-center justify-center transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#0b0d14] border border-white/[0.06] px-3 py-2.5 text-xs sm:text-sm text-zinc-100 leading-relaxed flex items-start gap-2">
                    {entry.type === 'music' ? (
                      <Music2 className="w-4 h-4 text-fuchsia-400 shrink-0 mt-0.5" />
                    ) : (
                      <MessageSquare className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1 space-y-2">
                      {entry.mediaUrl &&
                        (entry.type === 'image' ||
                          entry.type === 'gif' ||
                          entry.type === 'doodle') && (
                          <img
                            src={entry.mediaUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-28 h-28 rounded-xl object-cover border border-white/10"
                          />
                        )}
                      <p className="break-words whitespace-pre-wrap">{entry.text}</p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
