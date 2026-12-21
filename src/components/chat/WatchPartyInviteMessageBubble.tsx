import React, { useState } from 'react';
import { Armchair, Film, Globe, Lock, Play, Ticket } from 'lucide-react';
import { WATCH_PARTY_CODE_REGEX } from '../../lib/watchParty';
import { YOUTUBE_VIDEO_ID_REGEX } from '../../lib/musicJam';
import { WatchPartyInviteMeta } from '../../types';

interface WatchPartyInviteMessageBubbleProps {
  invite: WatchPartyInviteMeta;
  activeRoomCode?: string | null;
  onJoinParty: (code: string, hasPassword?: boolean) => void;
  onOpenActiveRoom?: () => void;
}

function safeYouTubeThumb(raw: string | undefined, videoId?: string): string {
  const fallback =
    videoId && YOUTUBE_VIDEO_ID_REGEX.test(videoId)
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

export function WatchPartyInviteMessageBubble({
  invite,
  activeRoomCode,
  onJoinParty,
  onOpenActiveRoom,
}: WatchPartyInviteMessageBubbleProps) {
  const [imgFailed, setImgFailed] = useState(false);

  const cleanCode = (invite.code || '').trim().toUpperCase();
  const isValidCode = WATCH_PARTY_CODE_REGEX.test(cleanCode);
  const isSeatedHere = Boolean(isValidCode && activeRoomCode === cleanCode);
  const thumb = !imgFailed ? safeYouTubeThumb(invite.videoThumbnail, invite.videoId) : '';

  return (
    <div className="w-[264px] sm:w-[300px] rounded-2xl overflow-hidden bg-[#0e0b10] border border-[#D4AF37]/30 shadow-xl shadow-black/50 text-left">
      <div className="relative h-32 bg-[#070508] overflow-hidden">
        {thumb ? (
          <img
            src={thumb}
            alt={invite.videoTitle || invite.roomName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover opacity-85"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#3a0716] via-[#120b14] to-[#1a130b] flex items-center justify-center">
            <Film className="w-9 h-9 text-[#D4AF37]/45" />
          </div>
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0e0b10] via-[#0e0b10]/45 to-black/35" />

        <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.12em]">
          <span className="inline-flex items-center gap-1.5 text-[#F5D061] drop-shadow">
            <Ticket className="w-3 h-3" />
            <span>Cinema Screening Ticket</span>
          </span>
          <span className="font-mono-num text-[#E5C158] drop-shadow">#{cleanCode || 'ROOM'}</span>
        </div>

        <div className="absolute bottom-2.5 left-3 right-3">
          <h4 className="font-editorial text-base font-bold text-[#F7F3EA] leading-snug line-clamp-2 drop-shadow">
            {invite.roomName || 'Watch Party Screening'}
          </h4>
          <p className="text-[11px] text-[#C7BEB2] truncate mt-0.5 flex items-center gap-1.5">
            {invite.visibility === 'private' ? (
              <Lock className="w-3 h-3 text-[#BE123C] shrink-0" />
            ) : (
              <Globe className="w-3 h-3 text-emerald-400 shrink-0" />
            )}
            <span className="truncate">
              {invite.visibility === 'private' ? 'Private Suite' : 'Open Hall'} · Host:{' '}
              {invite.hostName || 'Friend'}
            </span>
          </p>
        </div>
      </div>

      <div className="p-3 space-y-2.5">
        {invite.videoTitle && (
          <div className="text-[11px] text-[#A89F94] truncate">
            <span className="text-[#D4AF37] font-semibold">Feature:</span>{' '}
            <span className="text-[#E3DDD4]">{invite.videoTitle}</span>
          </div>
        )}

        <button
          type="button"
          disabled={!isValidCode}
          onClick={(e) => {
            e.stopPropagation();
            if (!isValidCode) return;
            if (isSeatedHere && onOpenActiveRoom) {
              onOpenActiveRoom();
            } else {
              onJoinParty(cleanCode, invite.hasPassword);
            }
          }}
          className={`w-full min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-all active:scale-95 disabled:opacity-40 ${
            isSeatedHere
              ? 'bg-emerald-500/20 border border-emerald-400/45 text-emerald-200 hover:bg-emerald-500/30'
              : 'bg-[#D4AF37] hover:bg-[#E5C158] text-[#140E05] shadow-md shadow-[#D4AF37]/15'
          }`}
        >
          {isSeatedHere ? (
            <>
              <Armchair className="w-3.5 h-3.5" />
              <span>Return to Screening</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{invite.hasPassword ? 'Enter Passcode & Join' : 'Take a Seat'}</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
