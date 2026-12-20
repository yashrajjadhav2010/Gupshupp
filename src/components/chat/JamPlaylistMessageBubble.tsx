import React, { useState } from 'react';
import {
  BookmarkCheck,
  BookmarkPlus,
  FolderHeart,
  ListPlus,
  Music2,
  Play,
} from 'lucide-react';
import { getJamPlaylistTheme, YOUTUBE_VIDEO_ID_REGEX, YouTubeLookupResult } from '../../lib/musicJam';
import { JamPlaylistShareMeta } from '../../types';

interface JamPlaylistMessageBubbleProps {
  playlist: JamPlaylistShareMeta;
  isJamActive: boolean;
  onPlayPlaylist: (tracks: YouTubeLookupResult[], name?: string) => void;
  onQueuePlaylist?: (tracks: YouTubeLookupResult[], name?: string) => void;
  onSavePlaylist?: (playlist: JamPlaylistShareMeta) => Promise<void> | void;
}

function safeThumb(raw: string | undefined, videoId: string): string {
  const fallback = YOUTUBE_VIDEO_ID_REGEX.test(videoId)
    ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
    : '';
  if (!raw) return fallback;
  try {
    const parsed = new URL(raw);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'i.ytimg.com' || parsed.hostname.endsWith('.ytimg.com'))
    ) {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function JamPlaylistMessageBubble({
  playlist,
  isJamActive,
  onPlayPlaylist,
  onQueuePlaylist,
  onSavePlaylist,
}: JamPlaylistMessageBubbleProps) {
  const [savedJustNow, setSavedJustNow] = useState(false);

  const validTracks: YouTubeLookupResult[] = (playlist.tracks || [])
    .filter((t) => t && YOUTUBE_VIDEO_ID_REGEX.test(t.videoId))
    .map((t) => ({
      videoId: t.videoId,
      title: t.title || `YouTube Track (${t.videoId})`,
      channel: t.channel || 'YouTube',
      thumbnail: safeThumb(t.thumbnail, t.videoId),
    }));

  const theme = getJamPlaylistTheme(playlist.themeId);

  return (
    <div
      className={`w-[266px] sm:w-[300px] rounded-2xl overflow-hidden bg-[#0c0e17] border ${theme.border} shadow-xl text-left`}
    >
      {/* Top Banner */}
      <div className={`relative p-3 bg-gradient-to-br ${theme.cardGradient} border-b border-white/10`}>
        <div className="flex items-start gap-3">
          {validTracks.length >= 4 ? (
            <div className="w-14 h-14 rounded-xl overflow-hidden grid grid-cols-2 grid-rows-2 gap-[1px] bg-black border border-white/15 shrink-0">
              {validTracks.slice(0, 4).map((t, i) => (
                <img
                  key={`${t.videoId}-${i}`}
                  src={t.thumbnail}
                  alt={t.title}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ))}
            </div>
          ) : validTracks[0]?.thumbnail ? (
            <img
              src={validTracks[0].thumbnail}
              alt={playlist.name}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-xl object-cover bg-black border border-white/15 shrink-0"
            />
          ) : (
            <div
              className={`w-14 h-14 rounded-xl bg-gradient-to-br ${theme.gradient} flex items-center justify-center shrink-0`}
            >
              <Music2 className="w-6 h-6 text-white" />
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/55 border border-white/10 text-[9px] font-bold uppercase tracking-wider text-fuchsia-200 mb-1">
              <FolderHeart className="w-2.5 h-2.5 text-fuchsia-300" />
              <span>Jam Playlist · {validTracks.length} songs</span>
            </div>
            <h4 className="text-xs sm:text-sm font-extrabold text-white leading-snug line-clamp-2">
              {playlist.name}
            </h4>
            <p className="text-[11px] text-zinc-300 truncate mt-0.5">
              by {playlist.hostName || 'Friend'}
            </p>
          </div>
        </div>

        {playlist.description && (
          <p className="text-[11px] text-zinc-300/90 line-clamp-2 mt-2">{playlist.description}</p>
        )}
      </div>

      {/* Track Preview List */}
      {validTracks.length > 0 && (
        <div className="px-3 py-2 space-y-1 bg-black/25 border-b border-white/[0.07]">
          {validTracks.slice(0, 3).map((t, idx) => (
            <div key={`${t.videoId}-${idx}`} className="flex items-center gap-2 text-[11px]">
              <span className="w-3.5 text-zinc-500 font-mono-num shrink-0">{idx + 1}.</span>
              <span className="text-zinc-200 truncate flex-1">{t.title}</span>
            </div>
          ))}
          {validTracks.length > 3 && (
            <p className="text-[10px] text-zinc-400 pl-5">
              +{validTracks.length - 3} more {validTracks.length - 3 === 1 ? 'song' : 'songs'}
            </p>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="p-2.5 flex items-center gap-1.5">
        <button
          type="button"
          disabled={validTracks.length === 0}
          onClick={(e) => {
            e.stopPropagation();
            onPlayPlaylist(validTracks, playlist.name);
          }}
          className={`flex-1 min-h-[38px] px-3 rounded-xl bg-gradient-to-r ${theme.gradient} text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md hover:brightness-110 active:scale-95 transition-all disabled:opacity-40`}
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>Play Playlist</span>
        </button>

        {isJamActive && onQueuePlaylist && (
          <button
            type="button"
            disabled={validTracks.length === 0}
            onClick={(e) => {
              e.stopPropagation();
              onQueuePlaylist(validTracks, playlist.name);
            }}
            title="Queue all songs in current Jam"
            aria-label="Queue playlist"
            className="min-w-[38px] min-h-[38px] px-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-zinc-100 text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-all disabled:opacity-40 shrink-0"
          >
            <ListPlus className="w-3.5 h-3.5 text-fuchsia-300" />
          </button>
        )}

        {onSavePlaylist && (
          <button
            type="button"
            disabled={validTracks.length === 0}
            onClick={async (e) => {
              e.stopPropagation();
              await onSavePlaylist(playlist);
              setSavedJustNow(true);
              window.setTimeout(() => setSavedJustNow(false), 2400);
            }}
            title="Save a copy to your Playlists"
            aria-label="Save playlist to your library"
            className={`min-h-[38px] px-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-all disabled:opacity-40 shrink-0 ${
              savedJustNow
                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-200'
                : 'bg-white/[0.07] hover:bg-white/[0.14] border-white/10 text-zinc-100'
            }`}
          >
            {savedJustNow ? (
              <>
                <BookmarkCheck className="w-3.5 h-3.5" />
                <span>Saved</span>
              </>
            ) : (
              <>
                <BookmarkPlus className="w-3.5 h-3.5 text-violet-300" />
                <span>Save</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
