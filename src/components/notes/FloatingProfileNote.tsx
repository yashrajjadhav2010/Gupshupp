import React from 'react';
import { Heart, Music2, Plus } from 'lucide-react';
import { NOTE_THEMES } from '../../lib/constants';
import { UserNote } from '../../types';

interface FloatingProfileNoteProps {
  note: UserNote | null;
  isOwnProfile?: boolean;
  onClick: () => void;
}

export function FloatingProfileNote({
  note,
  isOwnProfile = false,
  onClick,
}: FloatingProfileNoteProps) {
  if (!note && !isOwnProfile) return null;

  const theme = note
    ? NOTE_THEMES.find((t) => t.id === note.themeId) || NOTE_THEMES[0]
    : null;

  return (
    <div className="absolute bottom-[calc(100%-6px)] -left-1 z-30 pointer-events-auto">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        title={note ? 'View 24h Note' : 'Share a 24h Note'}
        aria-label={note ? 'View 24h Note' : 'Share a 24h Note'}
        className={`group relative block w-max max-w-[162px] sm:max-w-[205px] rounded-2xl px-3 py-1.5 text-left shadow-xl shadow-black/55 backdrop-blur-md transition-transform active:scale-95 ${
          note && theme
            ? theme.cardClass
            : 'bg-[#1a1d2b]/95 hover:bg-[#222638] border border-white/15 text-zinc-300'
        }`}
      >
        {note && theme ? (
          <div className="space-y-0.5 min-w-0">
            {note.text ? (
              <p
                className={`text-[11px] sm:text-xs font-semibold leading-snug line-clamp-2 break-words ${theme.textClass}`}
              >
                {note.text}
              </p>
            ) : null}
            {note.musicTrack && (
              <div
                className={`flex items-center gap-1 text-[10px] font-semibold truncate ${theme.accentClass}`}
              >
                <Music2 className="w-2.5 h-2.5 shrink-0 animate-pulse" />
                <span className="truncate">{note.musicTrack.title}</span>
              </div>
            )}
            {((note.likes?.length || 0) > 0 || !isOwnProfile) && (
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold">
                {(note.likes?.length || 0) > 0 ? (
                  <span className="flex items-center gap-1 font-bold text-rose-300 font-mono-num">
                    <Heart className="w-2.5 h-2.5 fill-rose-500 text-rose-500 shrink-0" />
                    <span>{note.likes!.length}</span>
                  </span>
                ) : (
                  <span />
                )}
                {!isOwnProfile && (
                  <span className={`opacity-80 ${theme.textClass}`}>Tap to reply</span>
                )}
              </div>
            )}
          </div>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-zinc-400 group-hover:text-zinc-200">
            <Plus className="w-3 h-3 text-fuchsia-400 shrink-0" />
            <span>Note...</span>
          </span>
        )}
      </button>

      {/* Instagram-style descending thought-bubble dots */}
      <div className="ml-4 mt-0.5 flex flex-col items-start pointer-events-none" aria-hidden="true">
        <span
          className={`w-2.5 h-2.5 rounded-full border shadow-sm ${
            note ? 'bg-[#1f2335] border-white/20' : 'bg-[#1a1d2b] border-white/15'
          }`}
        />
        <span
          className={`ml-1.5 mt-0.5 w-1.5 h-1.5 rounded-full border shadow-sm ${
            note ? 'bg-[#1f2335] border-white/20' : 'bg-[#1a1d2b] border-white/15'
          }`}
        />
      </div>
    </div>
  );
}
