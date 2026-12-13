import React from 'react';
import { Pin } from 'lucide-react';
import { Message, UserProfile } from '../../types';

interface PunchBoardThreadsProps {
  messages: Message[];
  currentUserId: string;
  usersById: Record<string, UserProfile>;
  onSelectMessage: (msg: Message) => void;
}

export function PushPin({ color = 'bg-amber-400' }: { color?: string }) {
  return (
    <div className="relative flex items-center justify-center w-5 h-5">
      <span className={`w-3.5 h-3.5 rounded-full ${color} shadow-md border border-black/30`} />
      <span className="absolute w-1.5 h-1.5 rounded-full bg-white/70 top-1 left-1.5" />
    </div>
  );
}

const CARD_TILTS = ['-rotate-1', 'rotate-1', '-rotate-[0.6deg]', 'rotate-[0.8deg]'];
const PIN_COLORS = ['bg-amber-400', 'bg-rose-400', 'bg-emerald-400', 'bg-sky-400'];

export function PunchBoardThreads({
  messages,
  currentUserId,
  usersById,
  onSelectMessage,
}: PunchBoardThreadsProps) {
  const pinnedOrRecent = messages.filter((m) => !m.is_deleted && m.text).slice(-12);

  return (
    <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {pinnedOrRecent.map((msg, idx) => {
        const isMine = msg.sender_id === currentUserId;
        const sender = usersById[msg.sender_id];
        const tilt = CARD_TILTS[idx % CARD_TILTS.length];
        const pinColor = PIN_COLORS[idx % PIN_COLORS.length];

        return (
          <button
            key={msg.id}
            type="button"
            onClick={() => onSelectMessage(msg)}
            className={`relative text-left p-4 pt-6 rounded-2xl transition-transform hover:scale-[1.02] ${tilt} ${
              isMine
                ? 'bg-amber-200 text-zinc-950 shadow-xl shadow-black/40'
                : 'bg-[#221f1c] text-amber-50 border border-amber-500/25 shadow-xl shadow-black/40'
            }`}
          >
            <div className="absolute -top-2 left-1/2 -translate-x-1/2">
              <PushPin color={pinColor} />
            </div>

            <div className="flex items-center justify-between gap-2 mb-2 text-[11px] opacity-75 font-semibold">
              <span className="truncate">{isMine ? 'You' : sender?.display_name || 'Friend'}</span>
              <Pin className="w-3 h-3 shrink-0" />
            </div>

            {msg.media_url && (msg.type === 'image' || msg.type === 'doodle' || msg.type === 'gif') && (
              <img
                src={msg.media_url}
                alt="Pinned media"
                referrerPolicy="no-referrer"
                className="w-full h-32 object-cover rounded-xl mb-2"
              />
            )}

            <p className="text-sm font-medium leading-snug break-words">
              {msg.text || (msg.type === 'voice' ? '🎤 Voice Note' : 'Media attachment')}
            </p>

            <div className="mt-3 text-[10px] opacity-60 font-mono-num">
              {new Date(msg.created_at).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          </button>
        );
      })}
    </div>
  );
}
