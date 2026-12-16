import React, { useId } from 'react';
import {
  getAvatarReactionMood,
  isAvatarReactionKey,
  isTagReactionKey,
} from '../../services/avatarStickerService';

export type ReactionEffectKind =
  | 'fire'
  | 'love'
  | 'laugh'
  | 'thumbs_up'
  | 'thumbs_down'
  | 'shock'
  | 'sad'
  | 'angry'
  | 'blessed'
  | 'spooky'
  | 'hype'
  | 'custom'
  | 'none';

const LOVE_EMOJIS = new Set(['❤️', '♥️', '💖', '💗', '💓', '💞', '💕', '😍', '🥰', '😘', '💘', '🧡', '💜', '🩷']);
const FIRE_EMOJIS = new Set(['🔥', '❤️‍🔥', '🌶️', '💥']);
const LAUGH_EMOJIS = new Set(['😂', '🤣', '😹', '😆', '😜', '😝']);
const THUMBS_UP_EMOJIS = new Set(['👍', '👍🏻', '👍🏼', '👍🏽', '👍🏾', '👍🏿', '🤝', '💪']);
const THUMBS_DOWN_EMOJIS = new Set(['👎', '👎🏻', '👎🏼', '👎🏽', '👎🏾', '👎🏿', '😒', '🙄']);
const SHOCK_EMOJIS = new Set(['😮', '🤯', '😱', '⚡', '😳', '😲', '🙀']);
const SAD_EMOJIS = new Set(['😢', '😭', '💔', '🥶', '🥹', '😔', '🌧️', '😿']);
const ANGRY_EMOJIS = new Set(['😡', '🤬', '😤', '💢', '😠']);
const BLESSED_EMOJIS = new Set(['🙏', '✨', '🌟', '👑', '🙌', '🫶', '💫']);
const SPOOKY_EMOJIS = new Set(['💀', '☠️', '👻', '🦇', '🎃']);
const HYPE_EMOJIS = new Set(['💯', '🎉', '🥳', '👏', '🚀', '🏆', '🪩', '🎊']);

export function classifyReactionEmoji(rawEmoji: string): ReactionEffectKind {
  if (!rawEmoji) return 'none';
  if (isAvatarReactionKey(rawEmoji)) {
    const mood = getAvatarReactionMood(rawEmoji);
    return mood ? mood.effectKind : 'custom';
  }
  if (isTagReactionKey(rawEmoji)) return 'custom';
  if (FIRE_EMOJIS.has(rawEmoji)) return 'fire';
  if (LOVE_EMOJIS.has(rawEmoji)) return 'love';
  if (LAUGH_EMOJIS.has(rawEmoji)) return 'laugh';
  if (THUMBS_UP_EMOJIS.has(rawEmoji)) return 'thumbs_up';
  if (THUMBS_DOWN_EMOJIS.has(rawEmoji)) return 'thumbs_down';
  if (SHOCK_EMOJIS.has(rawEmoji)) return 'shock';
  if (SAD_EMOJIS.has(rawEmoji)) return 'sad';
  if (ANGRY_EMOJIS.has(rawEmoji)) return 'angry';
  if (BLESSED_EMOJIS.has(rawEmoji)) return 'blessed';
  if (SPOOKY_EMOJIS.has(rawEmoji)) return 'spooky';
  if (HYPE_EMOJIS.has(rawEmoji)) return 'hype';
  return 'custom';
}

export function resolveReactionEffect(
  reactions?: Record<string, string[]>
): { kind: ReactionEffectKind; emoji: string } {
  if (!reactions) return { kind: 'none', emoji: '' };
  const entries = Object.entries(reactions)
    .filter(([, users]) => Array.isArray(users) && users.length > 0)
    .sort((a, b) => b[1].length - a[1].length);

  if (entries.length === 0) return { kind: 'none', emoji: '' };

  const emojis = entries.map(([e]) => e);
  const topEmoji = emojis[0];

  if (isAvatarReactionKey(topEmoji)) {
    const mood = getAvatarReactionMood(topEmoji);
    if (mood) return { kind: mood.effectKind, emoji: mood.emoji };
  }
  if (isTagReactionKey(topEmoji)) {
    return { kind: 'custom', emoji: topEmoji };
  }

  const fire = emojis.find((e) => FIRE_EMOJIS.has(e));
  if (fire && topEmoji === fire) {
    return { kind: 'fire', emoji: fire };
  }

  return { kind: classifyReactionEmoji(topEmoji), emoji: topEmoji };
}

export function getReactionBubbleClasses(kind: ReactionEffectKind): string {
  switch (kind) {
    case 'fire':
      return 'ring-1 ring-orange-400/60 animate-reaction-fire';
    case 'love':
      return 'ring-1 ring-rose-400/50 animate-reaction-heart';
    case 'laugh':
      return 'ring-1 ring-amber-400/45 animate-reaction-laugh shadow-[0_2px_18px_-2px_rgba(251,191,36,0.22)]';
    case 'thumbs_up':
      return 'ring-1 ring-amber-300/50 shadow-[0_2px_18px_-2px_rgba(245,158,11,0.24)]';
    case 'thumbs_down':
      return 'ring-1 ring-slate-400/40 shadow-[0_2px_14px_-2px_rgba(148,163,184,0.18)]';
    case 'shock':
      return 'ring-1 ring-sky-400/60 animate-reaction-shock';
    case 'sad':
      return 'ring-1 ring-sky-400/40 shadow-[0_2px_16px_-2px_rgba(56,189,248,0.18)]';
    case 'angry':
      return 'ring-1 ring-red-500/60 shadow-[0_2px_20px_-2px_rgba(239,68,68,0.3)]';
    case 'blessed':
      return 'ring-1 ring-amber-300/50 shadow-[0_2px_20px_-2px_rgba(253,224,71,0.22)]';
    case 'spooky':
      return 'ring-1 ring-purple-400/50 shadow-[0_2px_20px_-2px_rgba(168,85,247,0.26)]';
    case 'hype':
      return 'ring-1 ring-emerald-400/50 shadow-[0_2px_20px_-2px_rgba(52,211,153,0.24)]';
    case 'custom':
      return 'ring-1 ring-fuchsia-400/40 shadow-[0_2px_16px_-2px_rgba(217,70,239,0.2)]';
    default:
      return '';
  }
}

function StarGlint({ className, style }: { className: string; style?: React.CSSProperties }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      style={style}
    >
      <path d="M12 1.5L13.9 9.6L22 11.5L13.9 13.4L12 21.5L10.1 13.4L2 11.5L10.1 9.6L12 1.5Z" />
    </svg>
  );
}

function HeartGlyph({
  className,
  style,
  gradId,
}: {
  className: string;
  style?: React.CSSProperties;
  gradId: string;
}) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={style}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fda4af" />
          <stop offset="55%" stopColor="#f43f5e" />
          <stop offset="100%" stopColor="#be123c" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradId})`}
        d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
      />
    </svg>
  );
}

export function ReactionBubbleEffects({
  kind,
}: {
  kind: ReactionEffectKind;
  emoji?: string;
}) {
  const uid = useId().replace(/:/g, '');

  if (kind === 'none') return null;

  if (kind === 'fire') {
    const flameGradId = `flame-${uid}`;
    return (
      <>
        {/* Subtle volumetric magma heat bed inside bubble (preserves text contrast) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-orange-600/24 via-red-500/8 to-transparent" />
          <div className="absolute -bottom-2 inset-x-1 h-5 bg-gradient-to-t from-amber-400/45 via-orange-500/25 to-transparent blur-md" />
        </div>

        {/* Organic SVG flame tongues & glowing sparks along top & bottom edges */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-0.5 -top-3.5 bottom-0 overflow-visible z-20"
        >
          <svg
            viewBox="0 0 28 36"
            className="absolute left-[10%] bottom-0 w-4 h-5 opacity-85 animate-reaction-flame drop-shadow-[0_0_6px_rgba(251,146,60,0.85)]"
            style={{ animationDelay: '0ms' }}
          >
            <defs>
              <linearGradient id={`${flameGradId}-1`} x1="0.5" y1="1" x2="0.5" y2="0">
                <stop offset="0%" stopColor="#ea580c" stopOpacity="0.95" />
                <stop offset="55%" stopColor="#fb923c" stopOpacity="0.85" />
                <stop offset="100%" stopColor="#fef08a" stopOpacity="0.1" />
              </linearGradient>
            </defs>
            <path
              fill={`url(#${flameGradId}-1)`}
              d="M14 2C17 9 24 13 24 22C24 29 19.5 34 14 34C8.5 34 4 29 4 22C4 14 10 10 14 2Z"
            />
          </svg>

          <svg
            viewBox="0 0 28 36"
            className="absolute left-[48%] -top-0.5 w-3.5 h-4 opacity-80 animate-reaction-flame drop-shadow-[0_0_6px_rgba(251,191,36,0.8)]"
            style={{ animationDelay: '480ms' }}
          >
            <path
              fill={`url(#${flameGradId}-1)`}
              d="M14 2C18 10 23 15 23 23C23 29 19 34 14 34C9 34 5 29 5 23C5 15 11 10 14 2Z"
            />
          </svg>

          <svg
            viewBox="0 0 28 36"
            className="absolute right-[10%] bottom-0.5 w-3.5 h-4.5 opacity-80 animate-reaction-flame drop-shadow-[0_0_6px_rgba(249,115,22,0.85)]"
            style={{ animationDelay: '920ms' }}
          >
            <path
              fill={`url(#${flameGradId}-1)`}
              d="M14 2C17 9 24 13 24 22C24 29 19.5 34 14 34C8.5 34 4 29 4 22C4 14 10 10 14 2Z"
            />
          </svg>

          {/* Rising luminous embers with horizontal drift */}
          <span
            className="absolute left-[22%] bottom-1 w-1 h-1 rounded-full bg-amber-200 shadow-[0_0_6px_#fbbf24] animate-reaction-ember"
            style={{ animationDelay: '120ms', ['--ember-x' as string]: '10px' }}
          />
          <span
            className="absolute left-[62%] bottom-2 w-1 h-1 rounded-full bg-orange-300 shadow-[0_0_6px_#fb923c] animate-reaction-ember"
            style={{ animationDelay: '720ms', ['--ember-x' as string]: '-9px' }}
          />
          <span
            className="absolute right-[24%] bottom-0.5 w-1.5 h-1.5 rounded-full bg-yellow-200 shadow-[0_0_8px_#fde047] animate-reaction-ember"
            style={{ animationDelay: '1320ms', ['--ember-x' as string]: '6px' }}
          />
        </div>
      </>
    );
  }

  if (kind === 'love') {
    const heartGradId = `heart-${uid}`;
    return (
      <>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
        >
          <div className="absolute inset-0 bg-gradient-to-br from-rose-500/18 via-transparent to-pink-500/16" />
          <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-rose-200/15 to-transparent animate-reaction-shimmer" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-0.5 -top-3 bottom-0 overflow-visible z-20"
        >
          <HeartGlyph
            gradId={`${heartGradId}-1`}
            className="absolute left-[14%] bottom-1 w-3 h-3 drop-shadow-[0_0_6px_rgba(244,63,94,0.75)] animate-reaction-float"
            style={{ animationDelay: '0ms', ['--drift-x' as string]: '-7px' }}
          />
          <HeartGlyph
            gradId={`${heartGradId}-2`}
            className="absolute right-[16%] -top-0.5 w-3.5 h-3.5 drop-shadow-[0_0_7px_rgba(236,72,153,0.75)] animate-reaction-float"
            style={{ animationDelay: '850ms', ['--drift-x' as string]: '8px' }}
          />
          <span
            className="absolute left-[54%] bottom-1.5 w-1.5 h-1.5 rounded-full bg-rose-300 shadow-[0_0_8px_#fda4af] animate-reaction-ember"
            style={{ animationDelay: '450ms', ['--ember-x' as string]: '4px' }}
          />
        </div>
      </>
    );
  }

  if (kind === 'laugh') {
    return (
      <>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/15 via-transparent to-yellow-300/12" />
          <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/18 to-transparent animate-reaction-shimmer" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-x-0.5 -top-2.5 bottom-0 overflow-visible z-20"
        >
          <span
            className="absolute left-[16%] bottom-1 w-2 h-1 rounded-full bg-amber-300 rotate-45 shadow-[0_0_6px_#fcd34d] animate-reaction-float"
            style={{ animationDelay: '0ms', ['--drift-x' as string]: '-10px' }}
          />
          <span
            className="absolute right-[20%] bottom-1.5 w-2 h-1 rounded-full bg-pink-400 -rotate-45 shadow-[0_0_6px_#f472b6] animate-reaction-float"
            style={{ animationDelay: '520ms', ['--drift-x' as string]: '10px' }}
          />
          <StarGlint
            className="absolute right-[10%] -top-1.5 w-3 h-3 text-amber-200 drop-shadow-[0_0_5px_rgba(253,224,71,0.85)] animate-reaction-twinkle"
            style={{ animationDelay: '220ms' }}
          />
        </div>
      </>
    );
  }

  if (kind === 'shock') {
    return (
      <>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
        >
          <div className="absolute inset-0 bg-gradient-to-r from-sky-500/14 via-indigo-500/10 to-cyan-400/16" />
          <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-cyan-200/22 to-transparent animate-reaction-shimmer" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 overflow-visible z-20"
        >
          {/* Delicate SVG electric arc filaments */}
          <svg
            viewBox="0 0 36 24"
            fill="none"
            className="absolute -right-1 -top-2 w-7 h-5 text-cyan-300 drop-shadow-[0_0_6px_rgba(103,232,249,0.9)] animate-reaction-arc"
            style={{ animationDelay: '0ms' }}
          >
            <path
              d="M2 16 L12 10 L15 14 L26 6 L29 9 L34 3"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <svg
            viewBox="0 0 32 20"
            fill="none"
            className="absolute -left-1 -bottom-1.5 w-6 h-4 text-sky-300 drop-shadow-[0_0_6px_rgba(56,189,248,0.85)] animate-reaction-arc"
            style={{ animationDelay: '1100ms' }}
          >
            <path
              d="M2 4 L11 11 L14 8 L24 16 L30 14"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </>
    );
  }

  if (kind === 'sad') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-sky-500/16 via-blue-950/12 to-indigo-950/22" />
        {/* Glossy raindrop streaks gliding softly across glass */}
        <span
          className="absolute left-[18%] top-0 w-[1.5px] h-4 rounded-full bg-gradient-to-b from-transparent via-sky-300/65 to-sky-100/90 animate-reaction-tear"
          style={{ animationDelay: '0ms' }}
        />
        <span
          className="absolute left-[49%] top-0 w-[1.5px] h-5 rounded-full bg-gradient-to-b from-transparent via-cyan-300/60 to-white/85 animate-reaction-tear"
          style={{ animationDelay: '740ms' }}
        />
        <span
          className="absolute right-[21%] top-0 w-[1.5px] h-4 rounded-full bg-gradient-to-b from-transparent via-sky-300/65 to-sky-100/90 animate-reaction-tear"
          style={{ animationDelay: '1420ms' }}
        />
      </div>
    );
  }

  if (kind === 'thumbs_up') {
    return (
      <>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/14 via-transparent to-yellow-300/14" />
          <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-amber-200/22 to-transparent animate-reaction-shimmer" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 overflow-visible z-20"
        >
          <StarGlint
            className="absolute right-2 -top-1.5 w-3 h-3 text-amber-300 drop-shadow-[0_0_6px_rgba(251,191,36,0.85)] animate-reaction-twinkle"
            style={{ animationDelay: '0ms' }}
          />
        </div>
      </>
    );
  }

  if (kind === 'thumbs_down') {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
      >
        <div className="absolute inset-0 bg-gradient-to-b from-slate-500/10 via-transparent to-slate-900/22" />
      </div>
    );
  }

  if (kind === 'angry') {
    return (
      <>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-red-600/22 via-rose-500/10 to-transparent" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 overflow-visible z-20"
        >
          <span
            className="absolute left-[14%] bottom-0 w-5 h-2.5 rounded-full bg-red-400/35 blur-sm animate-reaction-vapor"
            style={{ animationDelay: '0ms' }}
          />
          <span
            className="absolute right-[16%] bottom-0 w-5 h-2.5 rounded-full bg-orange-400/35 blur-sm animate-reaction-vapor"
            style={{ animationDelay: '900ms' }}
          />
        </div>
      </>
    );
  }

  if (kind === 'blessed' || kind === 'hype') {
    const isHype = kind === 'hype';
    return (
      <>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
        >
          <div
            className={`absolute inset-0 bg-gradient-to-tr ${
              isHype
                ? 'from-emerald-500/16 via-transparent to-fuchsia-500/14'
                : 'from-amber-400/16 via-transparent to-yellow-200/12'
            }`}
          />
          <div
            className={`absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent ${
              isHype ? 'via-emerald-200/22' : 'via-amber-100/24'
            } to-transparent animate-reaction-shimmer`}
          />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 overflow-visible z-20"
        >
          <StarGlint
            className={`absolute left-2.5 -top-1.5 w-3 h-3 animate-reaction-twinkle ${
              isHype
                ? 'text-emerald-200 drop-shadow-[0_0_6px_rgba(52,211,153,0.85)]'
                : 'text-amber-200 drop-shadow-[0_0_6px_rgba(253,224,71,0.85)]'
            }`}
            style={{ animationDelay: '0ms' }}
          />
          <StarGlint
            className={`absolute right-2.5 -bottom-1 w-2.5 h-2.5 animate-reaction-twinkle ${
              isHype
                ? 'text-fuchsia-200 drop-shadow-[0_0_6px_rgba(232,121,249,0.85)]'
                : 'text-yellow-100 drop-shadow-[0_0_6px_rgba(254,240,138,0.85)]'
            }`}
            style={{ animationDelay: '950ms' }}
          />
        </div>
      </>
    );
  }

  if (kind === 'spooky') {
    return (
      <>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
        >
          <div className="absolute inset-0 bg-gradient-to-t from-purple-700/22 via-transparent to-emerald-500/12" />
        </div>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 overflow-visible z-20"
        >
          {/* Ethereal spectral vapor wisps */}
          <span
            className="absolute left-[18%] bottom-1 w-6 h-3 rounded-full bg-purple-400/35 blur-sm animate-reaction-vapor"
            style={{ animationDelay: '0ms' }}
          />
          <span
            className="absolute right-[18%] bottom-0 w-7 h-3 rounded-full bg-emerald-400/30 blur-sm animate-reaction-vapor"
            style={{ animationDelay: '1300ms' }}
          />
        </div>
      </>
    );
  }

  // Fallback for custom emoji reactions: subtle glass prism sweep + tiny glint
  return (
    <>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden z-0"
      >
        <div className="absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-fuchsia-200/18 to-transparent animate-reaction-shimmer" />
      </div>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-1 overflow-visible z-20"
      >
        <StarGlint
          className="absolute right-2 -top-1.5 w-2.5 h-2.5 text-fuchsia-200/90 drop-shadow-[0_0_5px_rgba(232,121,249,0.8)] animate-reaction-twinkle"
          style={{ animationDelay: '0ms' }}
        />
      </div>
    </>
  );
}
