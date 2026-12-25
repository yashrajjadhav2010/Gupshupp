import React, { useMemo, useState } from 'react';
import { Heart, MessageSquare, Send, ShieldCheck, Trash2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getUserAvatarFallback } from '../../services/avatarService';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { Chat, Message } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface ChannelThreadModalProps {
  chat: Chat;
  post: Message | null;
  comments: Message[];
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
}

function formatCommentTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function ChannelThreadModal({
  chat,
  post,
  comments,
  onClose,
  onViewProfile,
}: ChannelThreadModalProps) {
  const { currentUser, usersById, sendMessage, toggleReaction, deleteMessage } = useApp();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const visibleComments = useMemo(
    () =>
      comments
        .filter((c) => !c.is_deleted)
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
    [comments]
  );

  if (!post || !currentUser) return null;

  const postAuthor = usersById[post.sender_id];
  const isViewerAdmin = Boolean(chat.admins?.includes(currentUser.id));

  const postSummaryText =
    post.text ||
    (post.type === 'poll'
      ? `Poll: ${post.poll_data?.question || 'Vote below'}`
      : post.type === 'image'
      ? 'Shared photo update'
      : post.type === 'voice'
      ? 'Voice announcement'
      : post.type === 'music'
      ? `Track: ${post.music_track?.title || 'Song'}`
      : 'Channel update');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;
    if (containsRestrictedEmoji(trimmed)) {
      notifyRestrictedEmoji();
      return;
    }
    setSending(true);
    try {
      await sendMessage({
        chatId: chat.id,
        text: trimmed,
        type: 'text',
        replyTo: {
          id: post.id,
          senderId: post.sender_id,
          senderName: postAuthor?.display_name || 'Admin',
          text: postSummaryText,
          type: post.type,
        },
        mediaMeta: {
          isChannelComment: true,
        },
      });
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[86dvh] shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MessageSquare className="w-4 h-4 text-emerald-400 shrink-0" />
            <h3 className="text-sm font-bold text-white truncate">Channel Comments</h3>
            <span className="text-xs font-mono-num text-zinc-400">
              {visibleComments.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close channel comments"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Original Broadcast Post Context */}
        <div className="px-5 py-3 bg-[#0b0d14] border-b border-white/[0.08] flex items-start gap-3 shrink-0">
          <img
            src={postAuthor?.avatar_url || getUserAvatarFallback(postAuthor?.handle || 'admin')}
            alt={postAuthor?.display_name || 'Channel Admin'}
            referrerPolicy="no-referrer"
            className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/10"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-bold text-white truncate">
                {postAuthor?.display_name || 'Channel Admin'}
              </span>
              <VerificationBadge tier={getUserVerificationTier(postAuthor)} size="xs" />
              <span className="text-[11px] text-zinc-500 font-mono-num">
                · {formatCommentTime(post.created_at)}
              </span>
            </div>
            <p className="text-xs text-zinc-300 line-clamp-2 mt-0.5 break-words">
              {postSummaryText}
            </p>
          </div>
        </div>

        {/* Comments Stream */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
          {visibleComments.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <p className="text-sm font-semibold text-white">No comments yet</p>
              <p className="text-xs text-zinc-400">
                Be the first member to reply to this announcement.
              </p>
            </div>
          ) : (
            visibleComments.map((c) => {
              const author = usersById[c.sender_id];
              const authorIsChannelAdmin = Boolean(chat.admins?.includes(c.sender_id));
              const canDelete = c.sender_id === currentUser.id || isViewerAdmin;
              const heartUsers = c.reactions?.['❤️'] || [];
              const liked = heartUsers.includes(currentUser.id);

              return (
                <div key={c.id} className="flex items-start gap-2.5">
                  <button
                    type="button"
                    onClick={() => onViewProfile?.(c.sender_id)}
                    className="shrink-0"
                  >
                    <img
                      src={author?.avatar_url || getUserAvatarFallback(author?.handle || 'u')}
                      alt={author?.display_name || 'Member'}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover border border-white/10"
                    />
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => onViewProfile?.(c.sender_id)}
                          className="text-xs font-bold text-white hover:underline truncate"
                        >
                          {chat.nicknames?.[c.sender_id] || author?.display_name || 'Member'}
                        </button>
                        <VerificationBadge tier={getUserVerificationTier(author)} size="xs" />
                        {authorIsChannelAdmin && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-300 shrink-0">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Admin</span>
                          </span>
                        )}
                        <span className="text-[11px] text-zinc-500 font-mono-num shrink-0">
                          {formatCommentTime(c.created_at)}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void toggleReaction(c, '❤️')}
                          aria-label="Like comment"
                          className={`min-h-[28px] px-1.5 rounded-lg text-[11px] font-mono-num flex items-center gap-1 transition-colors ${
                            liked
                              ? 'text-rose-400 bg-rose-500/15'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-current' : ''}`} />
                          {heartUsers.length > 0 && <span>{heartUsers.length}</span>}
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void deleteMessage(c.id, chat.id)}
                            aria-label="Delete comment"
                            className="min-w-[28px] min-h-[28px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-xs text-zinc-200 leading-relaxed mt-0.5 break-words">
                      {c.text}
                    </p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Comment Input */}
        <form
          onSubmit={handleSubmit}
          className="px-4 py-3 border-t border-white/10 bg-[#0d0f17] flex items-center gap-2 shrink-0 pb-[max(0.85rem,env(safe-area-inset-bottom))]"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(sanitizeRestrictedInput(e.target.value).value)}
            placeholder="Write a comment on this post..."
            className="flex-1 min-w-0 min-h-[42px] px-3.5 rounded-xl bg-[#151721] border border-white/10 focus:border-emerald-500 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Post comment"
            className="min-w-[44px] min-h-[42px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center shrink-0 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
