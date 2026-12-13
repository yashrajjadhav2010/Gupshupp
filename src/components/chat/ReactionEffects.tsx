import React from 'react';

export interface BurstParticle {
  id: string;
  emoji: string;
  leftPct: number;
  delayMs: number;
}

export function ReactionEffects({ particles }: { particles: BurstParticle[] }) {
  if (particles.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[90] overflow-hidden">
      {particles.map((p) => (
        <span
          key={p.id}
          className="absolute bottom-16 text-4xl animate-float-burst select-none"
          style={{
            left: `${p.leftPct}%`,
            animationDelay: `${p.delayMs}ms`,
          }}
        >
          {p.emoji}
        </span>
      ))}
    </div>
  );
}
