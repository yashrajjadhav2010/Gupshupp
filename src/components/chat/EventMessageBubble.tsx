import React, { useEffect, useState } from 'react';
import { CalendarClock, Check, HelpCircle, MapPin, Users, XCircle } from 'lucide-react';
import { getUserAvatarFallback } from '../../services/avatarService';
import { ChatEventData, EventAccentId, EventRsvpStatus, UserProfile } from '../../types';

interface EventMessageBubbleProps {
  event: ChatEventData;
  currentUserId: string;
  usersById: Record<string, UserProfile>;
  onRespond: (status: EventRsvpStatus) => void;
}

const ACCENT_GRADIENTS: Record<EventAccentId, string> = {
  violet: 'from-violet-600/90 via-fuchsia-600/85 to-pink-600/90',
  sunset: 'from-amber-500/90 via-orange-500/85 to-rose-600/90',
  emerald: 'from-emerald-600/90 via-teal-600/85 to-cyan-600/90',
  sky: 'from-sky-600/90 via-indigo-600/85 to-violet-600/90',
};

export function formatCountdownParts(targetIso: string, nowMs: number) {
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs)) {
    return { status: 'ended' as const, days: 0, hours: 0, mins: 0, secs: 0 };
  }
  const diff = targetMs - nowMs;
  if (diff <= 0 && diff > -2 * 60 * 60 * 1000) {
    return { status: 'live' as const, days: 0, hours: 0, mins: 0, secs: 0 };
  }
  if (diff <= -2 * 60 * 60 * 1000) {
    return { status: 'ended' as const, days: 0, hours: 0, mins: 0, secs: 0 };
  }
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return { status: 'upcoming' as const, days, hours, mins, secs };
}

export function EventMessageBubble({
  event,
  currentUserId,
  usersById,
  onRespond,
}: EventMessageBubbleProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [showGuests, setShowGuests] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const countdown = formatCountdownParts(event.startsAt, nowMs);
  const rsvps = event.rsvps || {};
  const myStatus = rsvps[currentUserId] || null;

  const goingIds = Object.entries(rsvps)
    .filter(([, s]) => s === 'going')
    .map(([uid]) => uid);
  const maybeIds = Object.entries(rsvps)
    .filter(([, s]) => s === 'maybe')
    .map(([uid]) => uid);
  const declinedIds = Object.entries(rsvps)
    .filter(([, s]) => s === 'declined')
    .map(([uid]) => uid);

  const formattedWhen = new Date(event.startsAt).toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const gradient = ACCENT_GRADIENTS[event.accentId || 'violet'] || ACCENT_GRADIENTS.violet;
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="w-[260px] sm:w-[290px] rounded-2xl overflow-hidden bg-[#0c0e16] border border-white/15 shadow-xl text-left">
      {/* Header Gradient */}
      <div className={`px-3.5 py-3 bg-gradient-to-r ${gradient} space-y-1.5`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-lg leading-none shrink-0">{event.emoji || '🎉'}</span>
            <h4 className="text-sm font-extrabold text-white leading-snug break-words">
              {event.title}
            </h4>
          </div>
          <CalendarClock className="w-4 h-4 text-white/80 shrink-0 mt-0.5" />
        </div>

        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-semibold text-white/90">
          <span>{formattedWhen}</span>
          {event.location && (
            <span className="inline-flex items-center gap-0.5 truncate max-w-[160px]">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="truncate">{event.location}</span>
            </span>
          )}
        </div>
      </div>

      {/* Live Countdown Display */}
      <div className="px-3.5 py-3 space-y-3">
        {countdown.status === 'upcoming' ? (
          <div className="grid grid-cols-4 gap-1.5 text-center">
            {[
              { label: 'DAYS', val: pad(countdown.days) },
              { label: 'HRS', val: pad(countdown.hours) },
              { label: 'MIN', val: pad(countdown.mins) },
              { label: 'SEC', val: pad(countdown.secs) },
            ].map((cell) => (
              <div
                key={cell.label}
                className="rounded-xl bg-white/[0.05] border border-white/10 py-1.5 px-1"
              >
                <div className="text-sm font-extrabold text-white font-mono-num leading-tight">
                  {cell.val}
                </div>
                <div className="text-[9px] font-bold tracking-wider text-zinc-400">
                  {cell.label}
                </div>
              </div>
            ))}
          </div>
        ) : countdown.status === 'live' ? (
          <div className="py-2 px-3 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-center text-xs font-extrabold text-emerald-300 flex items-center justify-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Happening Now!</span>
          </div>
        ) : (
          <div className="py-2 px-3 rounded-xl bg-white/[0.05] border border-white/10 text-center text-xs font-bold text-zinc-400">
            Event Wrapped
          </div>
        )}

        {event.description && (
          <p className="text-xs text-zinc-300 leading-snug">{event.description}</p>
        )}

        {/* Interactive RSVP Controls */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRespond('going');
            }}
            className={`min-h-[36px] px-2 py-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition-all active:scale-95 ${
              myStatus === 'going'
                ? 'bg-emerald-500/25 border-emerald-400/60 text-emerald-200'
                : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-zinc-200'
            }`}
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>Going</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRespond('maybe');
            }}
            className={`min-h-[36px] px-2 py-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition-all active:scale-95 ${
              myStatus === 'maybe'
                ? 'bg-amber-500/25 border-amber-400/60 text-amber-200'
                : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-zinc-200'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Maybe</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onRespond('declined');
            }}
            className={`min-h-[36px] px-2 py-1.5 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1 transition-all active:scale-95 ${
              myStatus === 'declined'
                ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-zinc-300'
            }`}
          >
            <XCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Can&apos;t</span>
          </button>
        </div>

        {/* Attendee Summary Footer */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowGuests((s) => !s);
          }}
          className="w-full pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0">
            {goingIds.length > 0 ? (
              <div className="flex items-center -space-x-1.5 shrink-0">
                {goingIds.slice(0, 3).map((uid) => {
                  const u = usersById[uid];
                  return (
                    <img
                      key={uid}
                      src={u?.avatar_url || getUserAvatarFallback(u?.handle || 'u')}
                      alt={u?.display_name || 'Guest'}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover ring-2 ring-[#0c0e16]"
                    />
                  );
                })}
              </div>
            ) : (
              <Users className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            )}
            <span className="truncate font-mono-num">
              {goingIds.length} going
              {maybeIds.length > 0 ? ` · ${maybeIds.length} maybe` : ''}
            </span>
          </div>
          <span className="text-[10px] font-semibold text-fuchsia-300 shrink-0">
            {showGuests ? 'Hide' : 'RSVPs'}
          </span>
        </button>

        {showGuests && (
          <div className="pt-1 space-y-1.5 text-[11px]">
            {goingIds.length === 0 && maybeIds.length === 0 && declinedIds.length === 0 ? (
              <div className="text-zinc-500 text-center py-1">No responses yet</div>
            ) : (
              <>
                {goingIds.length > 0 && (
                  <div className="text-emerald-300">
                    <span className="font-bold">Going:</span>{' '}
                    {goingIds.map((id) => usersById[id]?.display_name || 'Friend').join(', ')}
                  </div>
                )}
                {maybeIds.length > 0 && (
                  <div className="text-amber-300">
                    <span className="font-bold">Maybe:</span>{' '}
                    {maybeIds.map((id) => usersById[id]?.display_name || 'Friend').join(', ')}
                  </div>
                )}
                {declinedIds.length > 0 && (
                  <div className="text-zinc-400">
                    <span className="font-bold">Can&apos;t go:</span>{' '}
                    {declinedIds.map((id) => usersById[id]?.display_name || 'Friend').join(', ')}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
