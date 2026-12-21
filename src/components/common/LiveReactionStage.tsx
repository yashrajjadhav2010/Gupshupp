import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Sparkles } from 'lucide-react';

export interface LiveReactionBurstItem {
  id: string;
  emoji: string;
  combo?: number;
  userId: string;
  senderName: string;
  createdAtMs: number;
  lanePct: number;
  swayPx: number;
}

export type LiveReactionTheme = 'cinema' | 'jam';

interface ReactionMoodMeta {
  label: string;
  glowRgba: string;
  badgeClasses: string;
  hoverRing: string;
  sparkles: [string, string];
}

const DEFAULT_MOOD: ReactionMoodMeta = {
  label: 'Vibe',
  glowRgba: 'rgba(212, 175, 55, 0.28)',
  badgeClasses: 'bg-[#D4AF37] text-[#140E05]',
  hoverRing: 'hover:border-[#D4AF37]/60 hover:bg-[#D4AF37]/20',
  sparkles: ['✨', '⭐'],
};

const MOOD_MAP: Record<string, ReactionMoodMeta> = {
  '❤️': {
    label: 'Love',
    glowRgba: 'rgba(244, 63, 94, 0.34)',
    badgeClasses: 'bg-rose-500 text-white',
    hoverRing: 'hover:border-rose-400/60 hover:bg-rose-500/20',
    sparkles: ['💖', '✨'],
  },
  '😂': {
    label: 'Laugh',
    glowRgba: 'rgba(251, 191, 36, 0.3)',
    badgeClasses: 'bg-amber-400 text-[#140E05]',
    hoverRing: 'hover:border-amber-400/60 hover:bg-amber-500/20',
    sparkles: ['✨', '💫'],
  },
  '😮': {
    label: 'Shocked',
    glowRgba: 'rgba(56, 189, 248, 0.32)',
    badgeClasses: 'bg-sky-400 text-[#071521]',
    hoverRing: 'hover:border-sky-400/60 hover:bg-sky-500/20',
    sparkles: ['⚡', '✨'],
  },
  '🔥': {
    label: 'Fire',
    glowRgba: 'rgba(249, 115, 22, 0.38)',
    badgeClasses: 'bg-gradient-to-r from-orange-500 to-amber-400 text-[#140E05]',
    hoverRing: 'hover:border-orange-400/65 hover:bg-orange-500/20',
    sparkles: ['🔥', '✨'],
  },
  '👏': {
    label: 'Applause',
    glowRgba: 'rgba(212, 175, 55, 0.32)',
    badgeClasses: 'bg-[#D4AF37] text-[#140E05]',
    hoverRing: 'hover:border-[#D4AF37]/60 hover:bg-[#D4AF37]/20',
    sparkles: ['🌟', '✨'],
  },
  '🎉': {
    label: 'Celebrate',
    glowRgba: 'rgba(16, 185, 129, 0.32)',
    badgeClasses: 'bg-emerald-400 text-[#041b11]',
    hoverRing: 'hover:border-emerald-400/60 hover:bg-emerald-500/20',
    sparkles: ['🎊', '✨'],
  },
  '😭': {
    label: 'Feels',
    glowRgba: 'rgba(96, 165, 250, 0.3)',
    badgeClasses: 'bg-blue-400 text-[#081326]',
    hoverRing: 'hover:border-blue-400/60 hover:bg-blue-500/20',
    sparkles: ['💧', '✨'],
  },
  '🤯': {
    label: 'Mindblown',
    glowRgba: 'rgba(232, 121, 249, 0.35)',
    badgeClasses: 'bg-fuchsia-400 text-[#1a051d]',
    hoverRing: 'hover:border-fuchsia-400/60 hover:bg-fuchsia-500/20',
    sparkles: ['💥', '⚡'],
  },
  '🍿': {
    label: 'Cinema',
    glowRgba: 'rgba(212, 175, 55, 0.35)',
    badgeClasses: 'bg-[#D4AF37] text-[#140E05]',
    hoverRing: 'hover:border-[#D4AF37]/65 hover:bg-[#D4AF37]/20',
    sparkles: ['🎬', '✨'],
  },
  '🎧': {
    label: 'Vibe',
    glowRgba: 'rgba(168, 85, 247, 0.34)',
    badgeClasses: 'bg-violet-400 text-[#130522]',
    hoverRing: 'hover:border-violet-400/60 hover:bg-violet-500/20',
    sparkles: ['🎵', '✨'],
  },
  '✨': {
    label: 'Magic',
    glowRgba: 'rgba(250, 204, 21, 0.32)',
    badgeClasses: 'bg-yellow-300 text-[#181204]',
    hoverRing: 'hover:border-yellow-300/60 hover:bg-yellow-400/20',
    sparkles: ['✨', '💫'],
  },
  '🕺': {
    label: 'Dance',
    glowRgba: 'rgba(217, 70, 239, 0.35)',
    badgeClasses: 'bg-fuchsia-400 text-[#1d0521]',
    hoverRing: 'hover:border-fuchsia-400/60 hover:bg-fuchsia-500/20',
    sparkles: ['🎶', '✨'],
  },
  '🎸': {
    label: 'Drop',
    glowRgba: 'rgba(239, 68, 68, 0.35)',
    badgeClasses: 'bg-rose-500 text-white',
    hoverRing: 'hover:border-rose-400/60 hover:bg-rose-500/20',
    sparkles: ['⚡', '🔥'],
  },
  '💜': {
    label: 'Soul',
    glowRgba: 'rgba(192, 132, 252, 0.34)',
    badgeClasses: 'bg-purple-400 text-[#150624]',
    hoverRing: 'hover:border-purple-400/60 hover:bg-purple-500/20',
    sparkles: ['💜', '✨'],
  },
};

export function getReactionMoodMeta(emoji: string): ReactionMoodMeta {
  return MOOD_MAP[emoji] || DEFAULT_MOOD;
}

interface LiveReactionOverlayProps {
  bursts: LiveReactionBurstItem[];
  theme: LiveReactionTheme;
  compact?: boolean;
  allowOverflow?: boolean;
  className?: string;
}

export function LiveReactionOverlay({
  bursts,
  theme,
  compact = false,
  allowOverflow = false,
  className = '',
}: LiveReactionOverlayProps) {
  const latestBurst = bursts[bursts.length - 1];
  const latestMood = latestBurst ? getReactionMoodMeta(latestBurst.emoji) : null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 z-20 ${
        allowOverflow ? 'overflow-visible' : 'overflow-hidden'
      } ${className}`}
    >
      {/* Dynamic Mood Stage Ambient Flash on newest reaction */}
      {latestBurst && latestMood && !compact && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            key={`glow-${latestBurst.id}`}
            style={{
              background: `radial-gradient(ellipse 75% 42% at 50% 100%, ${latestMood.glowRgba}, transparent 72%)`,
            }}
            className="absolute inset-x-0 bottom-0 h-44 animate-stage-mood-glow"
          />
        </div>
      )}

      {/* Floating Multi-Particle Bursts */}
      <div className="absolute inset-x-0 bottom-3 h-64">
        {bursts.map((burst) => {
          const combo = Math.min(10, Math.max(1, burst.combo || 1));
          const scaleFactor = 1 + Math.min(combo - 1, 6) * 0.1;
          const mood = getReactionMoodMeta(burst.emoji);
          const showSparkles = !compact && (combo >= 2 || burst.emoji === '🔥' || burst.emoji === '🎉' || burst.emoji === '🍿' || burst.emoji === '✨');
          const firstName = (burst.senderName || 'Friend').split(' ')[0];

          return (
            <div
              key={burst.id}
              style={
                {
                  left: `${burst.lanePct}%`,
                  bottom: 0,
                  '--sway-x': `${burst.swayPx}px`,
                  '--rot-deg': `${Math.round(burst.swayPx * 0.35)}deg`,
                  '--burst-scale': `${scaleFactor}`,
                } as React.CSSProperties
              }
              className="absolute -translate-x-1/2 flex flex-col items-center animate-float-burst-rich"
            >
              {/* Companion Sparkle Particles */}
              {showSparkles && (
                <>
                  <span
                    style={{ '--spark-x': '-22px' } as React.CSSProperties}
                    className="absolute -top-2 left-0 text-xs sm:text-sm animate-reaction-sparkle"
                  >
                    {mood.sparkles[0]}
                  </span>
                  <span
                    style={{ '--spark-x': '24px' } as React.CSSProperties}
                    className="absolute -top-1 right-0 text-xs sm:text-sm animate-reaction-sparkle"
                  >
                    {mood.sparkles[1]}
                  </span>
                </>
              )}

              <div className="relative flex items-center justify-center">
                <span
                  style={{
                    filter: `drop-shadow(0 6px 14px ${mood.glowRgba}) drop-shadow(0 2px 6px rgba(0,0,0,0.85))`,
                  }}
                  className={
                    compact
                      ? 'text-2xl leading-none select-none'
                      : 'text-3xl sm:text-4xl leading-none select-none'
                  }
                >
                  {burst.emoji}
                </span>

                {combo >= 2 && (
                  <span
                    className={`ml-1 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold font-mono-num shadow-lg leading-none ${mood.badgeClasses}`}
                  >
                    ×{combo}
                  </span>
                )}
              </div>

              {!compact && firstName && (
                <span
                  className={`mt-1 px-2 py-0.5 rounded-md text-[9px] font-semibold whitespace-nowrap shadow-md border ${
                    theme === 'cinema'
                      ? 'bg-[#0b080d]/85 border-[#D4AF37]/30 text-[#F7F3EA]'
                      : 'bg-black/80 border-white/15 text-white'
                  }`}
                >
                  {firstName}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface LiveReactionDockProps {
  emojis: readonly string[];
  recentBursts: LiveReactionBurstItem[];
  onReact: (emoji: string, combo: number) => void;
  theme: LiveReactionTheme;
  compact?: boolean;
}

export function LiveReactionDock({
  emojis,
  recentBursts,
  onReact,
  theme,
  compact = false,
}: LiveReactionDockProps) {
  const [activeStreak, setActiveStreak] = useState<{ emoji: string; combo: number } | null>(null);
  const [poppedEmoji, setPoppedEmoji] = useState<string | null>(null);
  const streakTimerRef = useRef<number | null>(null);
  const lastTapRef = useRef<{ emoji: string; combo: number; ts: number }>({
    emoji: '',
    combo: 0,
    ts: 0,
  });

  useEffect(() => {
    return () => {
      if (streakTimerRef.current) {
        window.clearTimeout(streakTimerRef.current);
      }
    };
  }, []);

  // Tally how active each emoji is in the room over the current burst window
  const activeTallies = useMemo(() => {
    const map: Record<string, number> = {};
    for (const b of recentBursts) {
      map[b.emoji] = (map[b.emoji] || 0) + Math.max(1, b.combo || 1);
    }
    return map;
  }, [recentBursts]);

  const totalCrowdVibes = useMemo(
    () => recentBursts.reduce((acc, b) => acc + Math.max(1, b.combo || 1), 0),
    [recentBursts]
  );

  const handleTapEmoji = (emoji: string) => {
    const now = Date.now();
    const prev = lastTapRef.current;
    const isContinuingStreak = prev.emoji === emoji && now - prev.ts < 1450;
    const nextCombo = isContinuingStreak ? Math.min(10, prev.combo + 1) : 1;

    lastTapRef.current = { emoji, combo: nextCombo, ts: now };
    setActiveStreak({ emoji, combo: nextCombo });
    setPoppedEmoji(emoji);

    if (streakTimerRef.current) {
      window.clearTimeout(streakTimerRef.current);
    }
    streakTimerRef.current = window.setTimeout(() => {
      setActiveStreak(null);
      setPoppedEmoji(null);
    }, 1450);

    onReact(emoji, nextCombo);
  };

  const isCinema = theme === 'cinema';

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <div className="flex items-center gap-1 flex-wrap">
        {emojis.map((emoji) => {
          const mood = getReactionMoodMeta(emoji);
          const count = activeTallies[emoji] || 0;
          const isHot = activeStreak?.emoji === emoji;
          const isPopping = poppedEmoji === emoji;

          return (
            <button
              key={emoji}
              type="button"
              onClick={() => handleTapEmoji(emoji)}
              title={`${mood.label} — tap repeatedly for combo!`}
              aria-label={`React ${mood.label} (${emoji})`}
              className={`relative select-none border transition-all active:scale-125 inline-flex items-center justify-center gap-1 shrink-0 ${
                compact ? 'min-w-[36px] h-8 px-2 rounded-lg text-sm' : 'min-w-[38px] min-h-[38px] px-2.5 rounded-xl text-base'
              } ${
                isCinema
                  ? `bg-[#151118] border-white/[0.08] ${mood.hoverRing}`
                  : `bg-white/[0.06] border-white/10 ${mood.hoverRing}`
              } ${
                isHot
                  ? isCinema
                    ? 'border-[#D4AF37]/70 bg-[#D4AF37]/15 ring-1 ring-[#D4AF37]/40'
                    : 'border-fuchsia-400/70 bg-fuchsia-500/20 ring-1 ring-fuchsia-400/40'
                  : ''
              } ${isPopping ? 'scale-110' : ''}`}
            >
              <span className="leading-none">{emoji}</span>
              {count >= 2 && (
                <span
                  className={`text-[10px] font-mono-num font-bold leading-none ${
                    isCinema ? 'text-[#F5D061]' : 'text-fuchsia-200'
                  }`}
                >
                  {count > 99 ? '99+' : count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Rapid-Tap Combo Streak or Crowd Energy Indicator */}
      {activeStreak && activeStreak.combo >= 2 ? (
        <div
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold font-mono-num whitespace-nowrap shrink-0 shadow-sm ${
            getReactionMoodMeta(activeStreak.emoji).badgeClasses
          }`}
        >
          <Flame className="w-3 h-3" />
          <span>
            {activeStreak.emoji} ×{activeStreak.combo} Combo
          </span>
        </div>
      ) : (
        totalCrowdVibes > 0 && (
          <div
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 ${
              isCinema
                ? 'bg-[#151118] border border-[#D4AF37]/25 text-[#F5D061]'
                : 'bg-white/[0.06] border border-white/10 text-fuchsia-200'
            }`}
          >
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="font-mono-num tabular-nums">{totalCrowdVibes}</span>
          </div>
        )
      )}
    </div>
  );
}
