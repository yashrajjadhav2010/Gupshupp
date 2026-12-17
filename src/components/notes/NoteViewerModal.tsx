import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Loader2,
  Music2,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { NOTE_THEMES } from '../../lib/constants';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import {
  canViewerSeeNote,
  formatNoteAge,
  formatNoteTimeLeft,
  getActiveNote,
  NOTE_QUICK_REACTIONS,
} from '../../lib/notes';
import { getFollowingIdSet } from '../../lib/privacy';
import { getUserAvatarFallback } from '../../services/avatarService';
import { UserProfile } from '../../types';
import { MusicMessageBubble } from '../chat/MusicMessageBubble';
import { MentionSuggestionList, MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface NoteViewerModalProps {
  user: UserProfile | null;
  orderedUsers?: UserProfile[];
  onSelectUser?: (user: UserProfile) => void;
  onEditOwnNote?: () => void;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
}

export function NoteViewerModal({
  user,
  orderedUsers = [],
  onSelectUser,
  onEditOwnNote,
  onClose,
  onViewProfile,
  onHashtagClick,
}: NoteViewerModalProps) {
  const {
    currentUser,
    usersById,
    follows,
    openOrCreateDirectChat,
    sendMessage,
    clearNote,
  } = useApp();
  const { currentTrack, isPlaying, playTrack, pause } = useMusicPlayer();

  const [replyText, setReplyText] = useState('');
  const [replyCursor, setReplyCursor] = useState(0);
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const replyInputRef = useRef<HTMLInputElement | null>(null);

  const freshUser = user
    ? user.id === currentUser?.id
      ? currentUser
      : usersById[user.id] || user
    : null;
  const followingIds = getFollowingIdSet(follows, currentUser?.id);
  const canViewThisNote = canViewerSeeNote(freshUser, currentUser?.id, followingIds);
  const note = canViewThisNote ? getActiveNote(freshUser) : null;

  const navList = orderedUsers.filter((u) =>
    canViewerSeeNote(usersById[u.id] || u, currentUser?.id, followingIds)
  );
  const currentIdx = freshUser ? navList.findIndex((u) => u.id === freshUser.id) : -1;
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx !== -1 && currentIdx < navList.length - 1;

  useEffect(() => {
    setFeedback(null);
    setReplyText('');
    setReplyCursor(0);
  }, [freshUser?.id, note?.id]);

  useEffect(() => {
    if (!note?.musicTrack?.previewUrl) return;
    playTrack(note.musicTrack, `note_${note.id}`);
    return () => {
      pause();
    };
  }, [freshUser?.id, note?.id, note?.musicTrack?.id, playTrack, pause]);

  if (!freshUser || !note || !currentUser) return null;

  const theme = NOTE_THEMES.find((t) => t.id === note.themeId) || NOTE_THEMES[0];
  const isMe = freshUser.id === currentUser.id;
  const isTrackPlaying =
    Boolean(note.musicTrack) && isPlaying && currentTrack?.id === note.musicTrack?.id;
  const quoteLabel =
    note.text || (note.musicTrack ? `🎵 ${note.musicTrack.title}` : '24h Note');

  const sendNoteResponse = async (rawText: string, stayOnScreen: boolean) => {
    const clean = rawText.trim();
    if (!clean || isMe || sending) return;
    setSending(true);
    setFeedback(null);
    try {
      const res = await openOrCreateDirectChat(freshUser.id, clean, {
        stayOnCurrentScreen: stayOnScreen,
      });

      if (res.requested) {
        setReplyText('');
        setFeedback({
          type: 'ok',
          text: `Message request sent to @${freshUser.handle}`,
        });
        return;
      }

      if (res.chatId) {
        await sendMessage({
          chatId: res.chatId,
          text: clean,
          type: 'note_reply',
          mediaMeta: { quote: quoteLabel, noteId: note.id },
        });
        setReplyText('');
        if (stayOnScreen) {
          setFeedback({
            type: 'ok',
            text: `Sent ${clean} to ${freshUser.display_name}`,
          });
        } else {
          onClose();
        }
        return;
      }

      setFeedback({
        type: 'err',
        text: 'Could not open a chat to deliver your reply.',
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Failed to send reply. Please try again.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendNoteResponse(replyText, false);
  };

  const handleClearOwnNote = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      await clearNote();
      onClose();
    } catch {
      setFeedback({ type: 'err', text: 'Could not clear note. Please try again.' });
    } finally {
      setClearing(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[65] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5 shadow-2xl ${theme.cardClass}`}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/30 mx-auto -mt-1" />

        {/* Header: Author + Time Left + Prev/Next + Close */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (onViewProfile) {
                onClose();
                onViewProfile(freshUser.id);
              }
            }}
            className="flex items-center gap-3 min-w-0 text-left"
          >
            <img
              src={freshUser.avatar_url || getUserAvatarFallback(freshUser.handle)}
              alt={freshUser.display_name}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-white/25 shrink-0"
            />
            <div className="min-w-0">
              <div
                className={`text-sm font-bold truncate flex items-center gap-1 ${theme.textClass}`}
              >
                <span className="truncate">{freshUser.display_name}</span>
                <VerificationBadge tier={getUserVerificationTier(freshUser)} size="xs" />
              </div>
              <div className={`text-[11px] opacity-80 truncate flex items-center gap-1 ${theme.textClass}`}>
                <span>@{freshUser.handle}</span>
                <span className="font-mono-num">
                  · {formatNoteAge(note.createdAt)} · {formatNoteTimeLeft(note.expiresAt)}
                </span>
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            {onSelectUser && navList.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={!hasPrev}
                  onClick={() => hasPrev && onSelectUser(navList[currentIdx - 1])}
                  aria-label="Previous note"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-black/25 text-white hover:bg-black/40 disabled:opacity-30 transition-all"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!hasNext}
                  onClick={() => hasNext && onSelectUser(navList[currentIdx + 1])}
                  aria-label="Next note"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-black/25 text-white hover:bg-black/40 disabled:opacity-30 transition-all"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close note"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-black/25 text-white hover:bg-black/40 active:scale-95 transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Note Copy */}
        <p className={`text-lg sm:text-xl font-bold leading-snug break-words ${theme.textClass}`}>
          {note.text ? (
            <MentionText
              text={note.text}
              onMentionClick={
                onViewProfile
                  ? (mentionedId) => {
                      onClose();
                      onViewProfile(mentionedId);
                    }
                  : undefined
              }
              onHashtagClick={
                onHashtagClick
                  ? (tag) => {
                      onClose();
                      onHashtagClick(tag);
                    }
                  : undefined
              }
              mentionClassName="underline decoration-2 underline-offset-2 hover:opacity-80 font-extrabold"
              hashtagClassName="underline decoration-2 underline-offset-2 hover:opacity-80 font-extrabold"
            />
          ) : (
            <span className="opacity-90 flex items-center gap-2 text-base">
              <Music2 className="w-4 h-4 shrink-0" />
              <span>Sharing a 24h soundtrack</span>
            </span>
          )}
        </p>

        {/* Attached Soundtrack */}
        {note.musicTrack && (
          <div className="space-y-2">
            {isTrackPlaying && (
              <div className={`flex items-center gap-1.5 text-[11px] font-semibold ${theme.accentClass}`}>
                <Music2 className="w-3.5 h-3.5 animate-pulse" />
                <span>Playing note soundtrack</span>
              </div>
            )}
            <MusicMessageBubble track={note.musicTrack} contextId={`note_${note.id}`} compact />
          </div>
        )}

        {feedback && (
          <div
            className={`rounded-xl px-3 py-2 text-xs font-semibold ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/20 border border-emerald-400/35 text-emerald-100'
                : 'bg-rose-500/20 border border-rose-400/35 text-rose-100'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Own Note Management */}
        {isMe ? (
          <div className="pt-1 flex items-center justify-between gap-2">
            <div className={`text-[11px] opacity-80 flex items-center gap-1 font-mono-num ${theme.textClass}`}>
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Expires in {formatNoteTimeLeft(note.expiresAt)}</span>
            </div>
            <div className="flex items-center gap-2">
              {onEditOwnNote && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditOwnNote();
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-black/30 hover:bg-black/45 border border-white/20 text-xs font-bold text-white flex items-center gap-1.5"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
              )}
              <button
                type="button"
                disabled={clearing}
                onClick={() => void handleClearOwnNote()}
                className="min-h-[38px] px-3.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/35 text-xs font-bold text-rose-100 flex items-center gap-1.5 disabled:opacity-50"
              >
                {clearing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Clear</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-1 space-y-2.5">
            {/* One-tap Quick Reactions */}
            <div className="flex items-center justify-between gap-1.5">
              {NOTE_QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendNoteResponse(emoji, true)}
                  aria-label={`React ${emoji} to note`}
                  className="flex-1 min-h-[38px] rounded-xl bg-black/25 hover:bg-black/40 border border-white/15 text-base flex items-center justify-center active:scale-90 transition-transform disabled:opacity-50"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {(() => {
              const activeReplyMention = getActiveMentionQuery(replyText, replyCursor);
              return (
                <MentionSuggestionList
                  query={activeReplyMention ? activeReplyMention.query : null}
                  excludeUserId={currentUser.id}
                  placement="above"
                  onSelect={(u) => {
                    if (!activeReplyMention) return;
                    const { nextText, nextCursor } = applyMentionSuggestion(
                      replyText,
                      activeReplyMention.startIndex,
                      activeReplyMention.endIndex,
                      u.handle
                    );
                    setReplyText(nextText);
                    setReplyCursor(nextCursor);
                    window.requestAnimationFrame(() => {
                      replyInputRef.current?.focus();
                      replyInputRef.current?.setSelectionRange(nextCursor, nextCursor);
                    });
                  }}
                />
              );
            })()}
            <form onSubmit={handleReply} className="flex items-center gap-2">
              <input
                ref={replyInputRef}
                type="text"
                value={replyText}
                onChange={(e) => {
                  setReplyText(e.target.value);
                  setReplyCursor(e.target.selectionStart ?? e.target.value.length);
                }}
                onClick={(e) => setReplyCursor(e.currentTarget.selectionStart ?? replyText.length)}
                onKeyUp={(e) => setReplyCursor(e.currentTarget.selectionStart ?? replyText.length)}
                placeholder={`Reply to ${freshUser.display_name}'s note...`}
                className="flex-1 min-w-0 px-4 py-3 rounded-2xl bg-black/35 border border-white/20 text-base sm:text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-white/40"
              />
              <button
                type="submit"
                disabled={sending || !replyText.trim()}
                aria-label="Send reply"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-50 text-white active:scale-95 transition-transform shrink-0"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
