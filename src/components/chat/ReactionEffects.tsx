import React from 'react';
import { CustomAvatarConfig } from '../../services/avatarStickerService';
import { CustomAvatarSvg } from './AvatarStickerStudio';

export interface BurstParticle {
  id: string;
  emoji: string;
  leftPct: number;
  delayMs: number;
  scale?: number;
  swayPx?: number;
  rotDeg?: number;
  blur?: boolean;
  avatarUrl?: string | null;
  avatarConfig?: CustomAvatarConfig;
  tagLabel?: string;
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
          {p.avatarConfig || p.avatarUrl ? (
            <span className="relative inline-flex items-center justify-center">
              <span className="w-9 h-9 rounded-full p-0.5 bg-gradient-to-tr from-fuchsia-500 to-violet-500 shadow-lg flex items-center justify-center overflow-hidden">
                {p.avatarConfig ? (
                  <CustomAvatarSvg
                    config={p.avatarConfig}
                    size={32}
                    className="rounded-full"
                  />
                ) : (
                  <img
                    src={p.avatarUrl!}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover"
                  />
                )}
              </span>
              <span className="absolute -bottom-1 -right-1 text-sm leading-none drop-shadow">
                {p.emoji}
              </span>
            </span>
          ) : p.tagLabel ? (
            <span className="inline-block px-2.5 py-0.5 rounded-full bg-gradient-to-r from-fuchsia-600 to-violet-600 border border-white/40 text-xs font-black tracking-wide text-white shadow-lg">
              {p.tagLabel}
            </span>
          ) : (
            p.emoji
          )}
        </span>
      ))}
    </div>
  );
}
