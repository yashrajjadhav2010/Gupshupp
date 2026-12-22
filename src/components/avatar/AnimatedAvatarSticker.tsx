import React from 'react';
import { normalizeAvatarConfig } from '../../services/avatarStickerService';
import type { AnimatedAvatarStickerMeta } from '../../types/avatar';
import { CustomAvatarSvg } from './CustomAvatarSvg';

interface AnimatedAvatarStickerProps {
  meta: AnimatedAvatarStickerMeta;
  photoUrl?: string | null;
  animated?: boolean;
  size?: 'sm' | 'lg';
  className?: string;
}

const MOTION_CLASS_MAP: Record<AnimatedAvatarStickerMeta['motion'], string> = {
  wave: 'animate-sticker-wave',
  bounce: 'animate-sticker-bounce',
  pulse_heart: 'animate-sticker-pulse_heart',
  laugh_shake: 'animate-sticker-laugh_shake',
  vibe_groove: 'animate-sticker-vibe_groove',
  hype_jump: 'animate-sticker-hype_jump',
  wink_sparkle: 'animate-sticker-wink_sparkle',
  sleepy_float: 'animate-sticker-sleepy_float',
};

const PARTICLE_BY_MOTION: Record<AnimatedAvatarStickerMeta['motion'], [string, string]> = {
  wave: ['✨', '👋'],
  bounce: ['✨', '⚡'],
  pulse_heart: ['❤️', '💖'],
  laugh_shake: ['😂', '💀'],
  vibe_groove: ['🎵', '✨'],
  hype_jump: ['🔥', '⚡'],
  wink_sparkle: ['✨', '👑'],
  sleepy_float: ['💤', '🌙'],
};

export function AnimatedAvatarSticker({
  meta,
  photoUrl,
  animated = true,
  size = 'lg',
  className = '',
}: AnimatedAvatarStickerProps) {
  const isSmall = size === 'sm';
  const avatarPx = isSmall ? 58 : 114;
  const config = normalizeAvatarConfig(meta.config);
  const motionClass = animated ? MOTION_CLASS_MAP[meta.motion] || 'animate-sticker-bounce' : '';
  const particles = PARTICLE_BY_MOTION[meta.motion] || ['✨', '⚡'];

  return (
    <div
      className={`relative inline-flex flex-col items-center justify-center select-none ${
        isSmall ? 'pt-1 pb-0.5' : 'pt-2 pb-1 px-2'
      } ${className}`}
    >
      {/* Animated Ambient Particles */}
      {animated && (
        <>
          <span
            className={`pointer-events-none absolute ${
              isSmall ? 'left-0.5 top-2 text-[10px]' : 'left-1 top-3 text-sm'
            } animate-sticker-particle z-20`}
            style={{ animationDelay: '0s' }}
          >
            {particles[0]}
          </span>
          <span
            className={`pointer-events-none absolute ${
              isSmall ? 'right-1 bottom-5 text-[10px]' : 'right-2 bottom-9 text-sm'
            } animate-sticker-particle z-20`}
            style={{ animationDelay: '0.85s' }}
          >
            {particles[1]}
          </span>
        </>
      )}

      {/* Main Die-Cut Sticker Body */}
      <div className={`relative ${motionClass}`}>
        <div
          className={`${
            isSmall ? 'p-[3px]' : 'p-[5px]'
          } rounded-full bg-white shadow-[0_10px_24px_rgba(0,0,0,0.48)]`}
        >
          <div
            className={`${isSmall ? 'p-[2px]' : 'p-[3.5px]'} rounded-full`}
            style={{
              background: `linear-gradient(135deg, ${meta.ringGradient[0]}, ${meta.ringGradient[1]})`,
            }}
          >
            {meta.usePhoto && photoUrl ? (
              <img
                src={photoUrl}
                alt={meta.caption}
                referrerPolicy="no-referrer"
                style={{ width: avatarPx, height: avatarPx }}
                className="rounded-full object-cover bg-zinc-900"
              />
            ) : (
              <CustomAvatarSvg
                config={config}
                eyeStyle={meta.eyeStyle}
                mouthStyle={meta.mouthStyle}
                pose={meta.pose}
                animatedMotion={animated ? meta.motion : null}
                size={avatarPx}
                className="rounded-full"
              />
            )}
          </div>
        </div>

        {/* Floating Mood Emoji Badge */}
        <span
          className={`absolute ${
            isSmall
              ? '-top-1 -right-1 w-6 h-6 text-xs border-2'
              : '-top-1 -right-1.5 w-9 h-9 text-lg border-[3px]'
          } rounded-full bg-zinc-900 border-white flex items-center justify-center shadow-lg ${
            animated ? 'animate-sticker-badge' : ''
          }`}
        >
          {meta.badgeEmoji}
        </span>
      </div>

      {/* Die-Cut Caption Pill Ribbon */}
      <span
        className={`relative z-10 rounded-full border-white font-black tracking-wide text-white shadow-lg truncate max-w-full ${
          isSmall
            ? '-mt-3 px-2.5 py-0.5 border-2 text-[10px]'
            : '-mt-4 px-3.5 py-1 border-[3px] text-xs sm:text-sm'
        }`}
        style={{
          background: `linear-gradient(90deg, ${meta.ringGradient[0]}, ${meta.ringGradient[1]})`,
        }}
      >
        {meta.caption}
      </span>
    </div>
  );
}
