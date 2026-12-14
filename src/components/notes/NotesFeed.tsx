import React, { useRef, useState } from 'react';
import { AtSign, Music2, Plus, Trash2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { NOTE_THEMES } from '../../lib/constants';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import { getUserAvatarFallback } from '../../services/avatarService';
import { MusicTrack, UserProfile } from '../../types';
import { MusicPickerModal } from '../chat/MusicPickerModal';
import { MentionSuggestionList, MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface NotesFeedProps {
  onSelectNoteUser: (user: UserProfile) => void;
}

const MAX_NOTE_CHARS = 100;

export function NotesFeed({ onSelectNoteUser }: NotesFeedProps) {
  const { currentUser, users, publishNote, clearNote } = useApp();
  const [composerOpen, setComposerOpen] = useState(false);
  const [noteText, setNoteText] = useState(currentUser?.active_note?.text || '');
  const [cursorPos, setCursorPos] = useState<number>(0);
  const [themeId, setThemeId] = useState(currentUser?.active_note?.themeId || NOTE_THEMES[0].id);
  const [musicTrack, setMusicTrack] = useState<MusicTrack | null>(
    currentUser?.active_note?.musicTrack || null
  );
  const [musicPickerOpen, setMusicPickerOpen] = useState(false);
  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);

  if (!currentUser) return null;

  const activeNotesUsers = users.filter((u) => {
    if (!u.active_note) return false;
    return new Date(u.active_note.expiresAt) > new Date();
  });

  const activeMention = getActiveMentionQuery(noteText, cursorPos);

  const handleInsertMention = (user: UserProfile) => {
    if (!activeMention) return;
    const { nextText, nextCursor } = applyMentionSuggestion(
      noteText,
      activeMention.startIndex,
      activeMention.endIndex,
      user.handle,
      MAX_NOTE_CHARS
    );
    setNoteText(nextText);
    setCursorPos(nextCursor);
    window.requestAnimationFrame(() => {
      if (noteInputRef.current) {
        noteInputRef.current.focus();
        noteInputRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleTriggerMentionAt = () => {
    const pos = noteInputRef.current?.selectionStart ?? noteText.length;
    const needsSpace = pos > 0 && !/\s/.test(noteText[pos - 1]);
    const insert = needsSpace ? ' @' : '@';
    const combined = `${noteText.slice(0, pos)}${insert}${noteText.slice(pos)}`.slice(
      0,
      MAX_NOTE_CHARS
    );
    const nextPos = Math.min(combined.length, pos + insert.length);
    setNoteText(combined);
    setCursorPos(nextPos);
    window.requestAnimationFrame(() => {
      if (noteInputRef.current) {
        noteInputRef.current.focus();
        noteInputRef.current.setSelectionRange(nextPos, nextPos);
      }
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    await publishNote({ text: noteText, themeId, musicTrack });
    setComposerOpen(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-white">24h Notes</h3>
        <button
          type="button"
          onClick={() => {
            const initialText = currentUser.active_note?.text || '';
            setNoteText(initialText);
            setCursorPos(initialText.length);
            setThemeId(currentUser.active_note?.themeId || NOTE_THEMES[0].id);
            setMusicTrack(currentUser.active_note?.musicTrack || null);
            setComposerOpen(true);
          }}
          className="text-xs font-semibold text-fuchsia-400 hover:text-fuchsia-300 flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{currentUser.active_note ? 'Update Note' : 'Drop a Note'}</span>
        </button>
      </div>

      <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
        {/* Drop / Edit My Note Tile */}
        <button
          type="button"
          onClick={() => {
            const initialText = currentUser.active_note?.text || '';
            setNoteText(initialText);
            setCursorPos(initialText.length);
            setComposerOpen(true);
          }}
          className="w-36 shrink-0 rounded-2xl bg-[#11121A] border border-dashed border-white/20 hover:border-fuchsia-400/60 p-3 flex flex-col items-center justify-center gap-2 text-center transition-colors"
        >
          <img
            src={currentUser.avatar_url || getUserAvatarFallback(currentUser.handle)}
            alt={currentUser.display_name}
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full object-cover"
          />
          <span className="text-xs font-semibold text-zinc-300">
            {currentUser.active_note ? 'Edit Your Note' : '+ Leave a Note'}
          </span>
        </button>

        {activeNotesUsers.map((u) => {
          const note = u.active_note!;
          const nTheme = NOTE_THEMES.find((t) => t.id === note.themeId) || NOTE_THEMES[0];
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => onSelectNoteUser(u)}
              className={`w-44 shrink-0 rounded-2xl p-3.5 text-left flex flex-col justify-between gap-2 transition-transform hover:scale-[1.02] ${nTheme.cardClass}`}
            >
              <div className="flex items-center gap-2">
                <img
                  src={u.avatar_url || getUserAvatarFallback(u.handle)}
                  alt={u.display_name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-white/20 shrink-0"
                />
                <span
                  className={`text-xs font-bold truncate flex items-center gap-1 min-w-0 ${nTheme.textClass}`}
                >
                  <span className="truncate">{u.display_name}</span>
                  <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                </span>
              </div>
              <p className={`text-xs font-medium line-clamp-2 ${nTheme.textClass}`}>
                <MentionText
                  text={note.text}
                  mentionClassName="font-bold underline decoration-current/60"
                  hashtagClassName="font-semibold opacity-90"
                />
              </p>
              {note.musicTrack && (
                <div
                  className={`text-[10px] truncate flex items-center gap-1 ${nTheme.accentClass}`}
                >
                  <Music2 className="w-3 h-3 shrink-0" />
                  <span className="truncate">{note.musicTrack.title}</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Note Composer Modal */}
      {composerOpen && (
        <div
          onClick={() => setComposerOpen(false)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSave}
            className="w-full sm:max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Drop a 24h Note</span>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close note composer"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <textarea
                ref={noteInputRef}
                rows={3}
                value={noteText}
                onChange={(e) => {
                  const next = e.target.value.slice(0, MAX_NOTE_CHARS);
                  setNoteText(next);
                  setCursorPos(e.target.selectionStart ?? next.length);
                }}
                onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? noteText.length)}
                onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? noteText.length)}
                placeholder="Share a quick thought... type @ to mention"
                required
                className="w-full px-4 py-3 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
              />
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleTriggerMentionAt}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-semibold text-fuchsia-300 transition-colors"
                >
                  <AtSign className="w-3 h-3" />
                  <span>Mention</span>
                </button>
                <span className="text-[11px] font-mono-num text-zinc-500">
                  {noteText.length}/{MAX_NOTE_CHARS}
                </span>
              </div>
              <MentionSuggestionList
                query={activeMention ? activeMention.query : null}
                excludeUserId={currentUser.id}
                onSelect={handleInsertMention}
              />
            </div>

            {/* 9 Note Themes */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-zinc-400">Note Theme</div>
              <div className="grid grid-cols-3 gap-1.5">
                {NOTE_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    className={`p-2 rounded-xl text-[11px] font-semibold truncate border ${t.cardClass} ${
                      t.textClass
                    } ${themeId === t.id ? 'ring-2 ring-white' : 'opacity-80'}`}
                  >
                    {t.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMusicPickerOpen(true)}
                className="flex-1 py-2.5 px-3 rounded-xl bg-[#0c0e14] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1.5"
              >
                <Music2 className="w-4 h-4 text-fuchsia-400" />
                <span className="truncate">
                  {musicTrack ? musicTrack.title : 'Attach iTunes Song'}
                </span>
              </button>
              {musicTrack && (
                <button
                  type="button"
                  onClick={() => setMusicTrack(null)}
                  className="p-2.5 rounded-xl bg-white/5 text-zinc-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 pt-1">
              {currentUser.active_note && (
                <button
                  type="button"
                  onClick={async () => {
                    await clearNote();
                    setComposerOpen(false);
                  }}
                  className="px-4 py-3 rounded-2xl bg-rose-500/15 text-rose-400 text-xs font-bold flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
              <button
                type="submit"
                className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold"
              >
                Share Note
              </button>
            </div>
          </form>
        </div>
      )}

      <MusicPickerModal
        isOpen={musicPickerOpen}
        onClose={() => setMusicPickerOpen(false)}
        onSelect={(t) => setMusicTrack(t)}
        selectedTrackId={musicTrack?.id}
      />
    </div>
  );
}
