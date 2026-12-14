import React, { useEffect, useRef, useState } from 'react';
import { Music2, Send, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { NOTE_THEMES } from '../../lib/constants';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import { getUserAvatarFallback } from '../../services/avatarService';
import { UserProfile } from '../../types';
import { MusicMessageBubble } from '../chat/MusicMessageBubble';
import { MentionSuggestionList, MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface NoteViewerModalProps {
  user: UserProfile | null;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
}

export function NoteViewerModal({
  user,
  onClose,
  onViewProfile,
  onHashtagClick,
}: NoteViewerModalProps) {
  const { currentUser, openOrCreateDirectChat, sendMessage } = useApp();
  const { currentTrack, isPlaying, playTrack, pause } = useMusicPlayer();
  const [replyText, setReplyText] = useState('');
  const [replyCursor, setReplyCursor] = useState(0);
  const replyInputRef = useRef<HTMLInputElement | null>(null);

  const note = user?.active_note;

  useEffect(() => {
    if (!note?.musicTrack?.previewUrl) return;
    playTrack(note.musicTrack, `note_${note.id}`);
    return () => {
      pause();
    };
  }, [user?.id, note?.id, note?.musicTrack?.id, playTrack, pause]);

  if (!user || !note || !currentUser) return null;

  const theme = NOTE_THEMES.find((t) => t.id === note.themeId) || NOTE_THEMES[0];
  const isMe = user.id === currentUser.id;
  const isTrackPlaying =
    Boolean(note.musicTrack) && isPlaying && currentTrack?.id === note.musicTrack?.id;

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || isMe) return;
    const res = await openOrCreateDirectChat(user.id);
    if (res.chatId) {
      await sendMessage({
        chatId: res.chatId,
        text: replyText.trim(),
        type: 'note_reply',
        mediaMeta: { quote: note.text },
      });
    }
    setReplyText('');
    onClose();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5 shadow-2xl ${theme.cardClass}`}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/30 mx-auto -mt-1" />

        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (onViewProfile) {
                onClose();
                onViewProfile(user.id);
              }
            }}
            className="flex items-center gap-3 min-w-0 text-left"
          >
            <img
              src={user.avatar_url || getUserAvatarFallback(user.handle)}
              alt={user.display_name}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-white/25 shrink-0"
            />
            <div className="min-w-0">
              <div className={`text-sm font-bold truncate flex items-center gap-1 ${theme.textClass}`}>
                <span className="truncate">{user.display_name}</span>
                <VerificationBadge tier={getUserVerificationTier(user)} size="xs" />
              </div>
              <div className={`text-xs opacity-75 truncate ${theme.textClass}`}>@{user.handle}</div>
            </div>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close note"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-black/25 text-white hover:bg-black/40 active:scale-95 transition-all shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className={`text-lg sm:text-xl font-bold leading-snug break-words ${theme.textClass}`}>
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
        </p>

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

        {!isMe && (
          <div className="pt-1">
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
                placeholder={`Reply to ${user.display_name}'s note...`}
                className="flex-1 min-w-0 px-4 py-3 rounded-2xl bg-black/35 border border-white/20 text-base sm:text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-white/40"
              />
              <button
                type="submit"
                aria-label="Send reply"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white active:scale-95 transition-transform shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
