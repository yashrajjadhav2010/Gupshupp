import React from 'react';

export interface BurstParticle {
  id: string;
  emoji: string;
  leftPct: number;
  delayMs: number;
  scale?: number;
  swayPx?: number;
  rotDeg?: number;
  blur?: boolean;
}

export function ReactionEffects({ particles }: { particles: BurstParticle[] }) {
  if (particles.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] overflow-hidden"
    >
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute bottom-20 select-none animate-float-burst"
          style={{
            left: `${p.leftPct}%`,
            fontSize: `${Math.round(24 * (p.scale ?? 1))}px`,
            animationDelay: `${p.delayMs}ms`,
            filter: p.blur ? 'blur(0.8px)' : 'drop-shadow(0 6px 14px rgba(0,0,0,0.45))',
            opacity: p.blur ? 0.78 : 1,
            ['--sway-x' as string]: `${p.swayPx ?? 14}px`,
            ['--rot-deg' as string]: `${p.rotDeg ?? 12}deg`,
          }}
        >
          {p.emoji}
        </span>
      ))}
    </div>
  );
}
