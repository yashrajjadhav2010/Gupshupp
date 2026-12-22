import React from 'react';
import { CustomAvatarConfig } from '../../services/avatarStickerService';
import { AnimatedEmoji } from '../common/AnimatedEmoji';
import { CustomAvatarSvg } from './AvatarStickerStudio';
import { ReactionEffectKind } from './ReactionBubbleEffects';

export interface RadialBurstItem {
  id: string;
  glyph: string;
  tx: number;
  ty: number;
  rotDeg: number;
  scale: number;
  endScale: number;
  delayMs: number;
  useAvatar?: boolean;
  useTag?: boolean;
}

export interface AmbientBurstItem {
  id: string;
  leftPct: number;
  delayMs: number;
  driftPx: number;
  spinDeg: number;
  color: string;
  glyph?: string;
  sizePx?: number;
}

export interface ReactionBurstSequence {
  id: string;
  kind: ReactionEffectKind;
  emoji: string;
  originX: number;
  originY: number;
  avatarUrl?: string | null;
  avatarConfig?: CustomAvatarConfig;
  tagLabel?: string;
  radialItems: RadialBurstItem[];
  ambientItems: AmbientBurstItem[];
}

const ACCENT_BY_KIND: Record<
  ReactionEffectKind,
  {
    ringColor: string;
    ringBorder: string;
    rayColor: string;
    screenFlashBg: string;
    extras: string[];
    ambientMode: 'confetti' | 'embers' | 'rain' | 'hearts' | 'none';
  }
> = {
  love: {
    ringColor: 'rgba(244, 63, 94, 0.35)',
    ringBorder: 'border-rose-400/80',
    rayColor: 'from-rose-400 via-pink-300 to-transparent',
    screenFlashBg: 'bg-[radial-gradient(circle_at_center,rgba(244,63,94,0.28),transparent_68%)]',
    extras: ['❤️', '💖', '💕', '✨'],
    ambientMode: 'hearts',
  },
  laugh: {
    ringColor: 'rgba(251, 191, 36, 0.35)',
    ringBorder: 'border-amber-300/85',
    rayColor: 'from-amber-300 via-yellow-200 to-transparent',
    screenFlashBg: 'bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.24),transparent_68%)]',
    extras: ['😂', '🤣', '✨', '⭐'],
    ambientMode: 'confetti',
  },
  thumbs_up: {
    ringColor: 'rgba(245, 158, 11, 0.35)',
    ringBorder: 'border-amber-400/85',
    rayColor: 'from-amber-400 via-yellow-200 to-transparent',
    screenFlashBg: 'bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.22),transparent_68%)]',
    extras: ['👍', '✨', '⭐', '🌟'],
    ambientMode: 'confetti',
  },
  thumbs_down: {
    ringColor: 'rgba(148, 163, 184, 0.25)',
    ringBorder: 'border-slate-400/70',
    rayColor: 'from-slate-300 via-zinc-400 to-transparent',
    screenFlashBg: 'bg-[radial-gradient(circle_at_center,rgba(100,116,139,0.2),transparent_68%)]',
    extras: ['👎', '💨', '💢'],
    ambientMode: 'none',
  },
  fire: {
    ringColor: 'rgba(249, 115, 22, 0.4)',
    ringBorder: 'border-orange-400/85',
    rayColor: 'from-orange-400 via-amber-300 to-transparent',
    screenFlashBg: 'bg-[linear-gradient(to_top,rgba(234,88,12,0.34),rgba(249,115,22,0.1)_45%,transparent_80%)]',
    extras: ['🔥', '❤️‍🔥', '💥', '✨'],
    ambientMode: 'embers',
  },
  shock: {
    ringColor: 'rgba(56, 189, 248, 0.38)',
    ringBorder: 'border-cyan-300/85',
    rayColor: 'from-cyan-300 via-sky-200 to-transparent',
    screenFlashBg: 'bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.28),transparent_70%)]',
    extras: ['😮', '⚡', '💥', '✨'],
    ambientMode: 'none',
  },
  sad: {
    ringColor: 'rgba(56, 189, 248, 0.28)',
    ringBorder: 'border-sky-400/75',
    rayColor: 'from-sky-400 via-blue-300 to-transparent',
    screenFlashBg: 'bg-[linear-gradient(to_bottom,rgba(30,58,138,0.34),transparent_75%)]',
    extras: ['💧', '😢', '💧', '🌧️'],
    ambientMode: 'rain',
  },
  angry: {
    ringColor: 'rgba(239, 68, 68, 0.42)',
    ringBorder: 'border-red-500/85',
    rayColor: 'from-red-500 via-orange-400 to-transparent',
    screenFlashBg: 'bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.3),transparent_68%)]',
    extras: ['😡', '💢', '💨', '🔥'],
    ambientMode: 'embers',
  },
  blessed: {
    ringColor: 'rgba(253, 224, 71, 0.35)',
    ringBorder: 'border-yellow-300/85',
    rayColor: 'from-yellow-300 via-amber-200 to-transparent',
    screenFlashBg: 'bg-[radial-gradient(circle_at_center,rgba(253,224,71,0.24),transparent_68%)]',
    extras: ['✨', '🌟', '💫', '🙌'],
    ambientMode: 'confetti',
  },
  spooky: {
    ringColor: 'rgba(168, 85, 247, 0.36)',
    ringBorder: 'border-purple-400/85',
    rayColor: 'from-purple-400 via-emerald-300 to-transparent',
    screenFlashBg: 'bg-[radial-gradient(circle_at_center,rgba(147,51,234,0.28),transparent_68%)]',
    extras: ['💀', '👻', '🦇', '✨'],
    ambientMode: 'none',
  },
  hype: {
    ringColor: 'rgba(52, 211, 153, 0.36)',
    ringBorder: 'border-emerald-400/85',
    rayColor: 'from-emerald-300 via-fuchsia-300 to-transparent',
    screenFlashBg: 'bg-[radial-gradient(circle_at_center,rgba(217,70,239,0.25),transparent_68%)]',
    extras: ['🎉', '🎊', '⭐', '✨'],
    ambientMode: 'confetti',
  },
  custom: {
    ringColor: 'rgba(217, 70, 239, 0.34)',
    ringBorder: 'border-fuchsia-400/80',
    rayColor: 'from-fuchsia-400 via-violet-300 to-transparent',
    screenFlashBg: 'bg-[radial-gradient(circle_at_center,rgba(217,70,239,0.22),transparent_68%)]',
    extras: ['✨', '⭐'],
    ambientMode: 'none',
  },
  none: {
    ringColor: 'rgba(255,255,255,0.2)',
    ringBorder: 'border-white/40',
    rayColor: 'from-white to-transparent',
    screenFlashBg: '',
    extras: [],
    ambientMode: 'none',
  },
};

const CONFETTI_COLORS = ['#f43f5e', '#f59e0b', '#10b981', '#38bdf8', '#d946ef', '#fde047'];

export function buildReactionBurst({
  id,
  kind,
  emoji,
  originX,
  originY,
  avatarUrl,
  avatarConfig,
  tagLabel,
}: {
  id: string;
  kind: ReactionEffectKind;
  emoji: string;
  originX: number;
  originY: number;
  avatarUrl?: string | null;
  avatarConfig?: CustomAvatarConfig;
  tagLabel?: string;
}): ReactionBurstSequence {
  const cfg = ACCENT_BY_KIND[kind] || ACCENT_BY_KIND.custom;
  const radialCount = 16;

  const radialItems: RadialBurstItem[] = Array.from({ length: radialCount }, (_, idx) => {
    const baseAngle = (idx / radialCount) * Math.PI * 2;
    const jitterAngle = baseAngle + (Math.random() - 0.5) * 0.28;
    const distance =
      kind === 'thumbs_down' || kind === 'sad'
        ? 48 + Math.random() * 68
        : 64 + Math.random() * 96;

    // Directional bias for Google Messages personality
    let tx = Math.cos(jitterAngle) * distance;
    let ty = Math.sin(jitterAngle) * distance;
    if (kind === 'thumbs_up' || kind === 'fire') {
      ty -= 34;
    } else if (kind === 'thumbs_down' || kind === 'sad') {
      ty += 24;
    }

    const usePrimary = idx % 2 === 0 || cfg.extras.length === 0;
    const glyph = usePrimary
      ? emoji
      : cfg.extras[idx % cfg.extras.length];

    return {
      id: `${id}_r_${idx}`,
      glyph,
      tx: Math.round(tx),
      ty: Math.round(ty),
      rotDeg: Math.round((Math.random() - 0.5) * 90),
      scale: 0.72 + Math.random() * 0.55,
      endScale: 0.35 + Math.random() * 0.4,
      delayMs: (idx % 4) * 32,
      useAvatar: Boolean(avatarConfig || avatarUrl) && idx % 4 === 0,
      useTag: Boolean(tagLabel) && idx % 4 === 0,
    };
  });

  const ambientCount =
    cfg.ambientMode === 'confetti'
      ? 24
      : cfg.ambientMode === 'embers'
      ? 18
      : cfg.ambientMode === 'rain'
      ? 20
      : cfg.ambientMode === 'hearts'
      ? 12
      : 0;

  const ambientItems: AmbientBurstItem[] = Array.from({ length: ambientCount }, (_, idx) => ({
    id: `${id}_a_${idx}`,
    leftPct: 6 + Math.random() * 88,
    delayMs: idx * 45,
    driftPx: Math.round((Math.random() - 0.5) * 90),
    spinDeg: Math.round((Math.random() > 0.5 ? 1 : -1) * (300 + Math.random() * 420)),
    color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
    glyph:
      cfg.ambientMode === 'hearts'
        ? idx % 3 === 0
          ? '💖'
          : '❤️'
        : cfg.ambientMode === 'embers'
        ? idx % 4 === 0
          ? '🔥'
          : undefined
        : undefined,
    sizePx: 14 + Math.round(Math.random() * 12),
  }));

  return {
    id,
    kind,
    emoji,
    originX,
    originY,
    avatarUrl,
    avatarConfig,
    tagLabel,
    radialItems,
    ambientItems,
  };
}

function getHeroAnimClass(kind: ReactionEffectKind): string {
  switch (kind) {
    case 'love':
      return 'animate-gm-hero-love';
    case 'laugh':
      return 'animate-gm-hero-laugh';
    case 'thumbs_up':
      return 'animate-gm-hero-thumbsup';
    case 'thumbs_down':
      return 'animate-gm-hero-thumbsdown';
    case 'fire':
      return 'animate-gm-hero-fire';
    case 'shock':
      return 'animate-gm-hero-shock';
    case 'sad':
      return 'animate-gm-hero-sad';
    case 'angry':
      return 'animate-gm-hero-angry';
    default:
      return 'animate-gm-hero-generic';
  }
}

export function ReactionEffects({ bursts }: { bursts: ReactionBurstSequence[] }) {
  if (bursts.length === 0) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[90] overflow-hidden"
    >
      {bursts.map((burst) => {
        const cfg = ACCENT_BY_KIND[burst.kind] || ACCENT_BY_KIND.custom;
        const heroAnim = getHeroAnimClass(burst.kind);

        return (
          <React.Fragment key={burst.id}>
            {/* Subtle full-screen atmospheric pulse */}
            {cfg.screenFlashBg && (
              <div
                className={`fixed inset-0 ${cfg.screenFlashBg} animate-gm-screen-flash`}
              />
            )}

            {/* Ambient Viewport Effect (Confetti, Rain, Rising Embers, Floating Hearts) */}
            {cfg.ambientMode === 'confetti' &&
              burst.ambientItems.map((item) => (
                <span
                  key={item.id}
                  className="fixed -top-4 rounded-sm animate-gm-confetti"
                  style={{
                    left: `${item.leftPct}%`,
                    width: `${Math.max(7, (item.sizePx || 12) * 0.55)}px`,
                    height: `${Math.max(10, (item.sizePx || 14) * 0.85)}px`,
                    backgroundColor: item.color,
                    animationDelay: `${item.delayMs}ms`,
                    boxShadow: `0 0 8px ${item.color}66`,
                    ['--drift-x' as string]: `${item.driftPx}px`,
                    ['--spin-deg' as string]: `${item.spinDeg}deg`,
                  }}
                />
              ))}

            {cfg.ambientMode === 'rain' &&
              burst.ambientItems.map((item) => (
                <span
                  key={item.id}
                  className="fixed -top-6 w-[2px] h-7 rounded-full bg-gradient-to-b from-transparent via-sky-300/75 to-cyan-100 animate-gm-rain"
                  style={{
                    left: `${item.leftPct}%`,
                    animationDelay: `${item.delayMs}ms`,
                  }}
                />
              ))}

            {cfg.ambientMode === 'embers' &&
              burst.ambientItems.map((item) => (
                <span
                  key={item.id}
                  className="fixed bottom-4 animate-gm-ember-rise select-none"
                  style={{
                    left: `${item.leftPct}%`,
                    animationDelay: `${item.delayMs}ms`,
                    fontSize: `${item.sizePx || 16}px`,
                    ['--drift-x' as string]: `${item.driftPx}px`,
                  }}
                >
                  {item.glyph ? (
                    item.glyph
                  ) : (
                    <span className="block w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_10px_#fb923c]" />
                  )}
                </span>
              ))}

            {cfg.ambientMode === 'hearts' &&
              burst.ambientItems.map((item) => (
                <span
                  key={item.id}
                  className="fixed bottom-8 animate-gm-ember-rise select-none drop-shadow-[0_4px_12px_rgba(244,63,94,0.6)]"
                  style={{
                    left: `${item.leftPct}%`,
                    animationDelay: `${item.delayMs}ms`,
                    fontSize: `${item.sizePx || 18}px`,
                    ['--drift-x' as string]: `${item.driftPx}px`,
                  }}
                >
                  {item.glyph}
                </span>
              ))}

            {/* Origin-Anchored Google Messages Reaction Stage */}
            <div
              className="fixed"
              style={{
                left: `${burst.originX}px`,
                top: `${burst.originY}px`,
              }}
            >
              {/* Dual Concentric Shockwave Rings */}
              <span
                className={`absolute left-0 top-0 w-24 h-24 rounded-full border-2 ${cfg.ringBorder} animate-gm-shockwave`}
                style={{ boxShadow: `0 0 28px ${cfg.ringColor}` }}
              />
              <span
                className={`absolute left-0 top-0 w-16 h-16 rounded-full border ${cfg.ringBorder} animate-gm-shockwave`}
                style={{ animationDelay: '90ms' }}
              />

              {/* Radial Comic Starburst Rays */}
              {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
                <span
                  key={angle}
                  className={`absolute left-0 top-0 w-[3px] h-7 rounded-full bg-gradient-to-t ${cfg.rayColor} animate-gm-ray`}
                  style={{
                    ['--ray-angle' as string]: `${angle}deg`,
                  }}
                />
              ))}

              {/* 360-degree Radial Particle Explosion */}
              {burst.radialItems.map((item) => (
                <span
                  key={item.id}
                  className="absolute left-0 top-0 select-none animate-gm-radial"
                  style={{
                    fontSize: `${Math.round(24 * item.scale)}px`,
                    animationDelay: `${item.delayMs}ms`,
                    filter: 'drop-shadow(0 4px 10px rgba(0,0,0,0.45))',
                    ['--tx' as string]: `${item.tx}px`,
                    ['--ty' as string]: `${item.ty}px`,
                    ['--rot' as string]: `${item.rotDeg}deg`,
                    ['--end-scale' as string]: String(item.endScale),
                  }}
                >
                  {item.useAvatar && (burst.avatarConfig || burst.avatarUrl) ? (
                    <span className="inline-flex w-7 h-7 rounded-full p-0.5 bg-gradient-to-tr from-fuchsia-500 to-violet-500 shadow-md overflow-hidden">
                      {burst.avatarConfig ? (
                        <CustomAvatarSvg
                          config={burst.avatarConfig}
                          size={24}
                          className="rounded-full"
                        />
                      ) : (
                        <img
                          src={burst.avatarUrl!}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover"
                        />
                      )}
                    </span>
                  ) : item.useTag && burst.tagLabel ? (
                    <span className="inline-block px-2 py-0.5 rounded-full bg-gradient-to-r from-fuchsia-600 to-violet-600 border border-white/40 text-[10px] font-black text-white shadow-md">
                      {burst.tagLabel}
                    </span>
                  ) : (
                    item.glyph
                  )}
                </span>
              ))}

              {/* Hero Animated Reaction Pop Sticker */}
              <div
                className={`absolute left-0 top-0 select-none ${heroAnim}`}
                style={{
                  filter: `drop-shadow(0 12px 26px ${cfg.ringColor}) drop-shadow(0 4px 12px rgba(0,0,0,0.65))`,
                }}
              >
                {burst.avatarConfig || burst.avatarUrl ? (
                  <div className="relative inline-flex items-center justify-center">
                    <div className="w-16 h-16 rounded-full p-1 bg-gradient-to-tr from-fuchsia-500 via-violet-500 to-amber-400 shadow-2xl">
                      {burst.avatarConfig ? (
                        <CustomAvatarSvg
                          config={burst.avatarConfig}
                          size={56}
                          className="rounded-full"
                        />
                      ) : (
                        <img
                          src={burst.avatarUrl!}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover"
                        />
                      )}
                    </div>
                    <span className="absolute -bottom-1 -right-1 leading-none">
                      <AnimatedEmoji emoji={burst.emoji} size="lg" />
                    </span>
                  </div>
                ) : burst.tagLabel ? (
                  <div className="px-4 py-1.5 rounded-full bg-gradient-to-r from-fuchsia-600 via-violet-600 to-indigo-600 border-2 border-white/60 text-base font-black tracking-wider text-white shadow-2xl">
                    {burst.tagLabel}
                  </div>
                ) : (
                  <AnimatedEmoji emoji={burst.emoji} size="jumbo1" showAmbient />
                )}
              </div>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}
