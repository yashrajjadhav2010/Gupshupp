import React, { useEffect, useRef, useState } from 'react';
import { AtSign, Loader2, Music2, Pause, Play, Sparkles, Trash2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { NOTE_THEMES } from '../../lib/constants';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import { getActiveNote, MAX_NOTE_CHARS, NOTE_QUICK_PROMPTS } from '../../lib/notes';
import {
  containsRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { getTrackAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';
import { MusicTrack, UserProfile } from '../../types';
import { MusicPickerModal } from '../chat/MusicPickerModal';
import { MentionSuggestionList, MentionText } from '../common/MentionAutocomplete';

interface NoteComposerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function NoteComposerModal({ isOpen, onClose }: NoteComposerModalProps) {
  const { currentUser, publishNote, clearNote } = useApp();
  const { currentTrack, isPlaying, activeContextId, togglePlay, pause } = useMusicPlayer();
  const [noteText, setNoteText] = useState('');
  const [cursorPos, setCursorPos] = useState(0);
  const [themeId, setThemeId] = useState(NOTE_THEMES[0].id);
  const [musicTrack, setMusicTrack] = useState<MusicTrack | null>(null);
  const [musicPickerOpen, setMusicPickerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const noteInputRef = useRef<HTMLTextAreaElement | null>(null);

  const activeExistingNote = getActiveNote(currentUser);

  useEffect(() => {
    if (!isOpen) {
      setMusicPickerOpen(false);
      return;
    }
    const existing = getActiveNote(currentUser);
    const initialText = existing?.text || '';
    setNoteText(initialText);
    setCursorPos(initialText.length);
    setThemeId(existing?.themeId || NOTE_THEMES[0].id);
    setMusicTrack(existing?.musicTrack || null);
    setMusicPickerOpen(false);
    setErrorMsg(null);
    setSaving(false);
    setClearing(false);
  }, [isOpen, currentUser?.id]);

  if (!isOpen || !currentUser) return null;

  const activeMention = getActiveMentionQuery(noteText, cursorPos);
  const previewTheme = NOTE_THEMES.find((t) => t.id === themeId) || NOTE_THEMES[0];
  const canSubmit = Boolean(noteText.trim() || musicTrack) && !saving && !clearing;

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

  const composerTrackCtx = `note_composer_${musicTrack?.id || 'none'}`;
  const isAttachedPreviewPlaying =
    Boolean(musicTrack) &&
    isPlaying &&
    currentTrack?.id === musicTrack?.id &&
    (!activeContextId || activeContextId === composerTrackCtx);

  const handleCloseComposer = () => {
    if (
      isPlaying &&
      (activeContextId?.startsWith('note_composer_') || activeContextId?.startsWith('picker_modal_'))
    ) {
      pause();
    }
    setMusicPickerOpen(false);
    onClose();
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    if (containsRestrictedEmoji(noteText)) {
      setErrorMsg(RESTRICTED_EMOJI_ERROR);
      return;
    }
    setSaving(true);
    setErrorMsg(null);
    try {
      await publishNote({
        text: noteText.trim(),
        themeId,
        musicTrack,
      });
      handleCloseComposer();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not publish your Note. Please try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleClear = async () => {
    if (clearing || saving) return;
    setClearing(true);
    setErrorMsg(null);
    try {
      await clearNote();
      handleCloseComposer();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not clear your Note. Please try again.'
      );
    } finally {
      setClearing(false);
    }
  };

  return (
    <>
      <div
        onClick={handleCloseComposer}
        className="fixed inset-0 z-[75] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      >
        <form
          onClick={(e) => e.stopPropagation()}
          onSubmit={handleSave}
          className="w-full sm:max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto"
        >
          <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-fuchsia-400" />
                <span>{activeExistingNote ? 'Update Your 24h Note' : 'Drop a 24h Note'}</span>
              </h3>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                Visible to friends for 24 hours across Explore &amp; Profile.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCloseComposer}
              aria-label="Close note composer"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Live Card Preview */}
          <div className={`rounded-2xl p-3.5 space-y-2 transition-colors ${previewTheme.cardClass}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={currentUser.avatar_url || getUserAvatarFallback(currentUser.handle)}
                  alt={currentUser.display_name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-white/20 shrink-0"
                />
                <span className={`text-xs font-bold truncate ${previewTheme.textClass}`}>
                  {currentUser.display_name}
                </span>
              </div>
              <span className={`text-[10px] font-mono-num opacity-75 ${previewTheme.textClass}`}>
                24h preview
              </span>
            </div>
            <p className={`text-sm font-semibold leading-snug break-words ${previewTheme.textClass}`}>
              {noteText.trim() ? (
                <MentionText
                  text={noteText}
                  mentionClassName="font-bold underline decoration-current/60"
                  hashtagClassName="font-semibold opacity-90"
                />
              ) : musicTrack ? (
                <span className="opacity-85">Vibing to {musicTrack.title}</span>
              ) : (
                <span className="opacity-55">Your quick thought will show here...</span>
              )}
            </p>
            {musicTrack && (
              <div className={`text-[11px] flex items-center gap-1.5 truncate ${previewTheme.accentClass}`}>
                <Music2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate font-semibold">
                  {musicTrack.title} · {musicTrack.artist}
                </span>
              </div>
            )}
          </div>

          {/* Quick Vibe Prompts */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {NOTE_QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => {
                  const clipped = prompt.slice(0, MAX_NOTE_CHARS);
                  setNoteText(clipped);
                  setCursorPos(clipped.length);
                  noteInputRef.current?.focus();
                }}
                className="min-h-[32px] px-2.5 py-1 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-medium text-zinc-200 whitespace-nowrap shrink-0 active:scale-95 transition-all"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Textarea & Mentions */}
          <div>
            <textarea
              ref={noteInputRef}
              rows={3}
              value={noteText}
              onChange={(e) => {
                const { value: cleaned } = sanitizeRestrictedInput(e.target.value, (msg) =>
                  setErrorMsg(msg)
                );
                const next = cleaned.slice(0, MAX_NOTE_CHARS);
                setNoteText(next);
                setCursorPos(e.target.selectionStart ?? next.length);
              }}
              onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? noteText.length)}
              onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? noteText.length)}
              placeholder="Share a quick thought, @mention, or #vibe..."
              className="w-full px-4 py-3 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500 resize-none"
            />
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleTriggerMentionAt}
                className="inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-semibold text-fuchsia-300 transition-colors"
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
                  className={`min-h-[36px] p-2 rounded-xl text-[11px] font-semibold truncate border transition-all ${t.cardClass} ${
                    t.textClass
                  } ${themeId === t.id ? 'ring-2 ring-white scale-[1.02]' : 'opacity-80 hover:opacity-100'}`}
                >
                  {t.name}
                </button>
              ))}
            </div>
          </div>

          {/* Attach Music */}
          {musicTrack ? (
            <div className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[#0c0e14] border border-fuchsia-500/30">
              <div className="relative w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-zinc-900 border border-white/10">
                <img
                  src={musicTrack.artworkUrl || getTrackAvatarFallback(musicTrack.title)}
                  alt={musicTrack.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {musicTrack.previewUrl && (
                  <button
                    type="button"
                    onClick={() => togglePlay(musicTrack, composerTrackCtx)}
                    aria-label={isAttachedPreviewPlaying ? 'Pause song preview' : 'Play song preview'}
                    className="absolute inset-0 bg-black/45 hover:bg-black/60 flex items-center justify-center text-white transition-colors"
                  >
                    {isAttachedPreviewPlaying ? (
                      <Pause className="w-4 h-4 fill-white" />
                    ) : (
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    )}
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMusicPickerOpen(true)}
                className="flex-1 min-w-0 text-left group"
              >
                <div className="text-xs font-bold text-white truncate group-hover:text-fuchsia-300 transition-colors">
                  {musicTrack.title}
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {musicTrack.artist} · Tap to change
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (isAttachedPreviewPlaying) pause();
                  setMusicTrack(null);
                }}
                aria-label="Remove attached song"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setMusicPickerOpen(true)}
              className="w-full min-h-[42px] py-2.5 px-3 rounded-xl bg-[#0c0e14] hover:bg-white/5 border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1.5 transition-colors"
            >
              <Music2 className="w-4 h-4 text-fuchsia-400 shrink-0" />
              <span>Attach Song Preview</span>
            </button>
          )}

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-3 py-2 text-xs text-rose-200">
              {errorMsg}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            {activeExistingNote && (
              <button
                type="button"
                disabled={clearing || saving}
                onClick={() => void handleClear()}
                className="min-h-[46px] px-4 py-3 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/25 text-rose-300 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                {clearing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Clear</span>
              </button>
            )}
            <button
              type="submit"
              disabled={!canSubmit}
              className="flex-1 min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{activeExistingNote ? 'Update Note' : 'Share Note'}</span>
            </button>
          </div>
        </form>
      </div>

      <MusicPickerModal
        isOpen={musicPickerOpen}
        onClose={() => setMusicPickerOpen(false)}
        onSelect={(t) => setMusicTrack(t)}
        selectedTrackId={musicTrack?.id}
        zIndexClass="z-[110]"
      />
    </>
  );
}
