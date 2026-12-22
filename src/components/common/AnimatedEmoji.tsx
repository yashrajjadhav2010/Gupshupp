import React, { useMemo, useState } from 'react';
import {
  EmojiParticleKind,
  getEmojiAnimationMeta,
  getEmojiMotionClass,
} from '../../lib/animatedEmojis';

export type AnimatedEmojiSize =
  | 'xs'
  | 'sm'
  | 'md'
  | 'lg'
  | 'xl'
  | 'jumbo1'
  | 'jumbo2'
  | 'jumbo3'
  | 'inline';

interface AnimatedEmojiProps {
  emoji: string;
  size?: AnimatedEmojiSize;
  animate?: 'always' | 'hover' | 'none';
  showAmbient?: boolean;
  interactive?: boolean;
  className?: string;
  delayMs?: number;
  title?: string;
}

const SIZE_CLASSES: Record<AnimatedEmojiSize, string> = {
  inline: 'text-[1.12em] leading-[1.1] align-[-0.1em]',
  xs: 'text-[13px] leading-none',
  sm: 'text-[16px] leading-none',
  md: 'text-[22px] leading-none',
  lg: 'text-[28px] leading-none',
  xl: 'text-[36px] leading-none',
  jumbo3: 'text-[36px] sm:text-[40px] leading-none',
  jumbo2: 'text-[44px] sm:text-[48px] leading-none',
  jumbo1: 'text-[54px] sm:text-[60px] leading-none',
};

const AMBIENT_GLYPHS: Record<Exclude<EmojiParticleKind, 'none'>, { glyphs: string[]; drop?: boolean }> = {
  hearts: { glyphs: ['💗', '✨', '💕'] },
  sparkles: { glyphs: ['✨', '⭐', '💫'] },
  embers: { glyphs: ['✨', '🔥', '⚡'] },
  tears: { glyphs: ['💧', '💧'], drop: true },
  confetti: { glyphs: ['🎊', '✨', '⭐'] },
  zzz: { glyphs: ['💤', '✨'] },
};

export function AnimatedEmoji({
  emoji,
  size = 'md',
  animate = 'always',
  showAmbient = false,
  interactive = false,
  className = '',
  delayMs = 0,
  title,
}: AnimatedEmojiProps) {
  const [burstKey, setBurstKey] = useState(0);
  const [hovered, setHovered] = useState(false);

  const meta = useMemo(() => getEmojiAnimationMeta(emoji), [emoji]);
  const motionClass = getEmojiMotionClass(meta.motion);

  const shouldAnimate =
    animate === 'always' || (animate === 'hover' && hovered);

  const ambientSpec =
    showAmbient && meta.particles !== 'none'
      ? AMBIENT_GLYPHS[meta.particles]
      : null;

  const isBursting = burstKey > 0;

  return (
    <span
      title={title}
      onMouseEnter={animate === 'hover' || interactive ? () => setHovered(true) : undefined}
      onMouseLeave={animate === 'hover' || interactive ? () => setHovered(false) : undefined}
      onClick={
        interactive
          ? (e) => {
              e.stopPropagation();
              setBurstKey((k) => k + 1);
            }
          : undefined
      }
      className={`relative inline-flex items-center justify-center select-none ${
        interactive ? 'cursor-pointer' : ''
      } ${className}`}
      style={{
        fontFamily:
          '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif',
      }}
    >
      {/* Soft expressive ambient glow for Jumbo chat emojis */}
      {showAmbient && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[-20%] rounded-full blur-xl opacity-55"
          style={{
            background: `radial-gradient(circle, ${meta.glow} 0%, transparent 72%)`,
          }}
        />
      )}

      {/* Ambient micro-particles for Jumbo WhatsApp-style animated emojis */}
      {ambientSpec && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-visible"
        >
          {ambientSpec.glyphs.map((glyph, idx) => {
            const xOffset = idx === 0 ? -16 : idx === 1 ? 16 : 2;
            const leftPct = idx === 0 ? '12%' : idx === 1 ? '76%' : '48%';
            const topPct = ambientSpec.drop
              ? '52%'
              : idx === 0
              ? '10%'
              : idx === 1
              ? '14%'
              : '-4%';
            return (
              <span
                key={`${glyph}-${idx}`}
                style={
                  {
                    left: leftPct,
                    top: topPct,
                    animationDelay: `${idx * 420}ms`,
                    '--px': `${xOffset}px`,
                  } as React.CSSProperties
                }
                className={`absolute text-[11px] sm:text-xs leading-none ${
                  ambientSpec.drop
                    ? 'animate-emoji-particle-drop'
                    : 'animate-emoji-particle-rise'
                }`}
              >
                {glyph}
              </span>
            );
          })}
        </span>
      )}

      <span
        key={isBursting ? `burst-${burstKey}` : 'idle'}
        style={{
          animationDelay: isBursting ? '0ms' : `${delayMs}ms`,
          filter: showAmbient
            ? `drop-shadow(0 8px 18px ${meta.glow}) drop-shadow(0 3px 6px rgba(0,0,0,0.45))`
            : undefined,
        }}
        className={`relative inline-block ${SIZE_CLASSES[size]} ${
          isBursting
            ? 'animate-emoji-tap-burst'
            : shouldAnimate
            ? motionClass
            : ''
        }`}
      >
        {emoji}
      </span>
    </span>
  );
}
