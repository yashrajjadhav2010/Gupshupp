import React from 'react';
import { Headphones, Play, Plus, Radio } from 'lucide-react';
import { MusicJamInviteMeta } from '../../types';
import { YOUTUBE_VIDEO_ID_REGEX, YouTubeLookupResult } from '../../lib/musicJam';

interface JamInviteMessageBubbleProps {
  invite: MusicJamInviteMeta;
  activeTrackVideoId?: string | null;
  isJamActive: boolean;
  isJamListening: boolean;
  onJoinOrPlay: (track: YouTubeLookupResult) => void;
  onEnqueue?: (track: YouTubeLookupResult) => void;
}

function safeYouTubeThumb(raw: string | undefined, videoId: string): string {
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

export function JamInviteMessageBubble({
  invite,
  activeTrackVideoId,
  isJamActive,
  isJamListening,
  onJoinOrPlay,
  onEnqueue,
}: JamInviteMessageBubbleProps) {
  const isValidId = YOUTUBE_VIDEO_ID_REGEX.test(invite.videoId);
  const isPlayingThis = Boolean(isJamActive && activeTrackVideoId === invite.videoId);
  const thumb = safeYouTubeThumb(invite.thumbnail, invite.videoId);

  const trackPayload: YouTubeLookupResult = {
    videoId: invite.videoId,
    title: invite.title || 'YouTube Track',
    channel: invite.channel || 'YouTube',
    thumbnail: thumb,
  };

  return (
    <div className="w-[258px] sm:w-[288px] rounded-2xl overflow-hidden bg-[#0c0e17] border border-fuchsia-500/30 shadow-xl text-left">
      <div className="relative h-32 bg-black overflow-hidden">
        {thumb ? (
          <img
            src={thumb}
            alt={invite.title}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-violet-900 to-fuchsia-900" />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0c0e17] via-black/35 to-black/45" />

        <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-md border border-white/15 text-[10px] font-bold uppercase tracking-wider text-fuchsia-200">
            <Radio className={`w-3 h-3 text-fuchsia-400 ${isPlayingThis ? 'animate-pulse' : ''}`} />
            <span>{isPlayingThis ? 'Now Jamming' : 'Music Jam Invite'}</span>
          </div>

          {isPlayingThis && (
            <div className="flex items-end gap-[2px] h-4 px-2 py-1 rounded-lg bg-black/65 backdrop-blur-md border border-white/10">
              <span className="w-[2px] h-2 bg-fuchsia-400 animate-music-eq" />
              <span
                className="w-[2px] h-3 bg-violet-300 animate-music-eq"
                style={{ animationDelay: '0.18s' }}
              />
              <span
                className="w-[2px] h-1.5 bg-fuchsia-400 animate-music-eq"
                style={{ animationDelay: '0.36s' }}
              />
            </div>
          )}
        </div>

        <div className="absolute bottom-2.5 left-3 right-3">
          <h4 className="text-xs sm:text-sm font-extrabold text-white leading-snug line-clamp-2 drop-shadow">
            {invite.title}
          </h4>
          <p className="text-[11px] text-zinc-300 truncate mt-0.5">
            {invite.channel} · {invite.hostName ? `by ${invite.hostName}` : 'Listening Party'}
          </p>
        </div>
      </div>

      <div className="p-2.5 flex items-center gap-2">
        <button
          type="button"
          disabled={!isValidId}
          onClick={(e) => {
            e.stopPropagation();
            onJoinOrPlay(trackPayload);
          }}
          className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all active:scale-95 disabled:opacity-40 ${
            isPlayingThis && isJamListening
              ? 'bg-emerald-500/20 border border-emerald-400/50 text-emerald-200'
              : 'bg-gradient-to-r from-violet-600 to-fuchsia-500 text-white shadow-md shadow-fuchsia-600/25 hover:brightness-110'
          }`}
        >
          {isPlayingThis ? (
            <>
              <Headphones className="w-3.5 h-3.5" />
              <span>{isJamListening ? 'Tuned In' : 'Join Jam'}</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{isJamActive ? 'Play Now' : 'Start Jam'}</span>
            </>
          )}
        </button>

        {isJamActive && !isPlayingThis && onEnqueue && (
          <button
            type="button"
            disabled={!isValidId}
            onClick={(e) => {
              e.stopPropagation();
              onEnqueue(trackPayload);
            }}
            title="Add to Jam Queue"
            className="min-h-[38px] px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/10 text-zinc-100 text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-all disabled:opacity-40 shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-fuchsia-300" />
            <span>Queue</span>
          </button>
        )}
      </div>
    </div>
  );
}
