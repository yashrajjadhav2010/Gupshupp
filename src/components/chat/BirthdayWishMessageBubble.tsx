import React from 'react';
import { Cake, Reply, Sparkles } from 'lucide-react';
import { BirthdayWishCardMeta } from '../../types';

interface BirthdayWishMessageBubbleProps {
  wish: BirthdayWishCardMeta;
  isMine: boolean;
  onQuickThanks?: () => void;
}

const ACCENT_STYLES: Record<
  NonNullable<BirthdayWishCardMeta['themeAccent']>,
  {
    wrapper: string;
    badge: string;
    title: string;
    accentLine: string;
  }
> = {
  gold: {
    wrapper:
      'bg-gradient-to-br from-amber-950/85 via-[#181223] to-fuchsia-950/75 border-amber-400/40',
    badge: 'bg-amber-400/20 text-amber-200 border-amber-300/35',
    title: 'text-amber-200',
    accentLine: 'from-amber-400 via-fuchsia-400 to-violet-400',
  },
  violet: {
    wrapper:
      'bg-gradient-to-br from-violet-950/85 via-[#131223] to-fuchsia-950/75 border-violet-400/40',
    badge: 'bg-violet-400/20 text-violet-200 border-violet-300/35',
    title: 'text-violet-200',
    accentLine: 'from-violet-400 via-fuchsia-400 to-pink-400',
  },
  rose: {
    wrapper:
      'bg-gradient-to-br from-rose-950/85 via-[#181120] to-amber-950/65 border-rose-400/40',
    badge: 'bg-rose-400/20 text-rose-200 border-rose-300/35',
    title: 'text-rose-200',
    accentLine: 'from-rose-400 via-pink-400 to-amber-300',
  },
};

export function BirthdayWishMessageBubble({
  wish,
  isMine,
  onQuickThanks,
}: BirthdayWishMessageBubbleProps) {
  const accent = ACCENT_STYLES[wish.themeAccent || 'gold'];

  return (
    <div
      className={`w-[260px] sm:w-[290px] rounded-2xl border overflow-hidden shadow-xl ${accent.wrapper}`}
    >
      <div className={`h-1 w-full bg-gradient-to-r ${accent.accentLine}`} />
      <div className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${accent.badge}`}
            >
              <Cake className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className={`text-xs font-extrabold truncate ${accent.title}`}>
                Happy Birthday, {wish.recipientName.split(' ')[0]}!
              </div>
              <div className="text-[11px] text-zinc-400 truncate">
                {wish.zodiacEmoji && wish.zodiacName
                  ? `${wish.zodiacEmoji} ${wish.zodiacName}`
                  : 'Birthday Card'}
                {wish.turningAge ? ` · Turning ${wish.turningAge}` : ''}
              </div>
            </div>
          </div>
          <Sparkles className="w-4 h-4 text-amber-300 shrink-0 opacity-85" />
        </div>

        <p className="text-[13px] text-zinc-100 leading-relaxed whitespace-pre-wrap break-words">
          {wish.wishText}
        </p>

        <div className="pt-1 border-t border-white/10 flex items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-400 truncate">
            From {wish.senderName.split(' ')[0]}
          </span>
          {!isMine && onQuickThanks && (
            <button
              type="button"
              onClick={onQuickThanks}
              className="min-h-[30px] px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white inline-flex items-center gap-1 transition-colors shrink-0"
            >
              <Reply className="w-3 h-3" />
              <span>Say Thanks</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
