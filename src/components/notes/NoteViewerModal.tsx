import React, { useState } from 'react';
import { Send, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { NOTE_THEMES } from '../../lib/constants';
import { getUserAvatarFallback } from '../../services/avatarService';
import { UserProfile } from '../../types';
import { MusicMessageBubble } from '../chat/MusicMessageBubble';

interface NoteViewerModalProps {
  user: UserProfile | null;
  onClose: () => void;
}

export function NoteViewerModal({ user, onClose }: NoteViewerModalProps) {
  const { currentUser, openOrCreateDirectChat, sendMessage } = useApp();
  const [replyText, setReplyText] = useState('');

  if (!user || !user.active_note || !currentUser) return null;

  const note = user.active_note;
  const theme = NOTE_THEMES.find((t) => t.id === note.themeId) || NOTE_THEMES[0];
  const isMe = user.id === currentUser.id;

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
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className={`w-full max-w-sm rounded-3xl p-6 space-y-5 shadow-2xl ${theme.cardClass}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src={user.avatar_url || getUserAvatarFallback(user.handle)}
              alt={user.display_name}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-white/25"
            />
            <div>
              <div className={`text-sm font-bold ${theme.textClass}`}>{user.display_name}</div>
              <div className={`text-xs opacity-75 ${theme.textClass}`}>@{user.handle}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-black/25 text-white hover:bg-black/40"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className={`text-lg font-bold leading-snug ${theme.textClass}`}>{note.text}</p>

        {note.musicTrack && <MusicMessageBubble track={note.musicTrack} compact />}

        {!isMe && (
          <form onSubmit={handleReply} className="flex items-center gap-2 pt-2">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              placeholder={`Reply to ${user.display_name}'s note...`}
              className="flex-1 px-4 py-2.5 rounded-2xl bg-black/35 border border-white/20 text-xs text-white placeholder:text-white/60 focus:outline-none"
            />
            <button
              type="submit"
              className="p-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
