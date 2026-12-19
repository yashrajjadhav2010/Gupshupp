import { ReactionEffectKind } from '../components/chat/ReactionBubbleEffects';

export type AvatarHairStyle =
  | 'short'
  | 'curly'
  | 'bob'
  | 'long'
  | 'spiky'
  | 'bun';

export type AvatarAccessory =
  | 'none'
  | 'headphones'
  | 'glasses'
  | 'shades'
  | 'crown'
  | 'halo';

export type AvatarMoodId =
  | 'hype'
  | 'love'
  | 'lol'
  | 'slay'
  | 'vibe'
  | 'shock'
  | 'gm'
  | 'sleepy';

export interface CustomAvatarConfig {
  skinTone: string;
  hairStyle: AvatarHairStyle;
  hairColor: string;
  accessory: AvatarAccessory;
  outfitColor: string;
  bgColor: string;
}

export interface AvatarStickerPreset {
  id: AvatarMoodId;
  label: string;
  caption: string;
  badgeEmoji: string;
  ringGradient: [string, string];
  eyeStyle: 'happy' | 'heart' | 'laugh' | 'wink' | 'cool' | 'shock' | 'soft' | 'sleepy';
  mouthStyle: 'grin' | 'smile' | 'laugh' | 'smirk' | 'o' | 'cat';
}

export const AVATAR_SKIN_TONES = [
  '#fde2c8',
  '#f6c8a5',
  '#e0a87e',
  '#c18054',
  '#8d5534',
  '#5a321c',
];

export const AVATAR_HAIR_COLORS = [
  '#18181b',
  '#451a03',
  '#92400e',
  '#eab308',
  '#dc2626',
  '#ec4899',
  '#8b5cf6',
  '#38bdf8',
  '#e4e4e7',
];

export const AVATAR_OUTFIT_COLORS = [
  '#7c3aed',
  '#ec4899',
  '#0284c7',
  '#10b981',
  '#f59e0b',
  '#ef4444',
  '#27272a',
];

export const AVATAR_BG_COLORS = [
  '#1e1b4b',
  '#3b0764',
  '#4c0519',
  '#064e3b',
  '#0c4a6e',
  '#451a03',
];

export const AVATAR_STICKER_PRESETS: AvatarStickerPreset[] = [
  {
    id: 'hype',
    label: 'Hype',
    caption: 'ON FIRE!',
    badgeEmoji: '🔥',
    ringGradient: ['#f97316', '#ef4444'],
    eyeStyle: 'happy',
    mouthStyle: 'grin',
  },
  {
    id: 'love',
    label: 'Love',
    caption: 'LOVE U',
    badgeEmoji: '❤️',
    ringGradient: ['#f43f5e', '#ec4899'],
    eyeStyle: 'heart',
    mouthStyle: 'smile',
  },
  {
    id: 'lol',
    label: 'LOL',
    caption: 'LMAO 💀',
    badgeEmoji: '😂',
    ringGradient: ['#f59e0b', '#ec4899'],
    eyeStyle: 'laugh',
    mouthStyle: 'laugh',
  },
  {
    id: 'slay',
    label: 'Slay',
    caption: 'SLAY',
    badgeEmoji: '👑',
    ringGradient: ['#fbbf24', '#a855f7'],
    eyeStyle: 'wink',
    mouthStyle: 'smirk',
  },
  {
    id: 'vibe',
    label: 'Vibing',
    caption: 'VIBING',
    badgeEmoji: '🎧',
    ringGradient: ['#8b5cf6', '#06b6d4'],
    eyeStyle: 'cool',
    mouthStyle: 'cat',
  },
  {
    id: 'shock',
    label: 'Shocked',
    caption: 'NO WAY!',
    badgeEmoji: '😱',
    ringGradient: ['#38bdf8', '#6366f1'],
    eyeStyle: 'shock',
    mouthStyle: 'o',
  },
  {
    id: 'gm',
    label: 'Morning',
    caption: 'GM ✨',
    badgeEmoji: '☀️',
    ringGradient: ['#facc15', '#f97316'],
    eyeStyle: 'soft',
    mouthStyle: 'smile',
  },
  {
    id: 'sleepy',
    label: 'BRB',
    caption: 'BRB 💤',
    badgeEmoji: '🌙',
    ringGradient: ['#6366f1', '#1e293b'],
    eyeStyle: 'sleepy',
    mouthStyle: 'o',
  },
];

export interface AvatarReactionMood {
  id: string;
  emoji: string;
  label: string;
  effectKind: ReactionEffectKind;
}

export const AVATAR_REACTION_MOODS: AvatarReactionMood[] = [
  { id: 'love', emoji: '❤️', label: 'Love', effectKind: 'love' },
  { id: 'laugh', emoji: '😂', label: 'Laugh', effectKind: 'laugh' },
  { id: 'fire', emoji: '🔥', label: 'Fire', effectKind: 'fire' },
  { id: 'shock', emoji: '😮', label: 'Whoa', effectKind: 'shock' },
  { id: 'sad', emoji: '😢', label: 'Sad', effectKind: 'sad' },
  { id: 'crown', emoji: '👑', label: 'Royalty', effectKind: 'blessed' },
  { id: 'skull', emoji: '💀', label: 'Dead', effectKind: 'spooky' },
  { id: 'vibe', emoji: '🎧', label: 'Vibing', effectKind: 'hype' },
];

export function isAvatarReactionKey(key: string): boolean {
  return key.startsWith('avatar:');
}

export function isTagReactionKey(key: string): boolean {
  return key.startsWith('tag:');
}

export function getAvatarReactionMood(key: string): AvatarReactionMood | null {
  if (!isAvatarReactionKey(key)) return null;
  const moodId = key.slice('avatar:'.length);
  return AVATAR_REACTION_MOODS.find((m) => m.id === moodId) || AVATAR_REACTION_MOODS[0];
}

export function getTagReactionText(key: string): string {
  return key.startsWith('tag:') ? key.slice('tag:'.length) : key;
}

export function getDefaultAvatarConfig(seed = 'tashaan'): CustomAvatarConfig {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const styles: AvatarHairStyle[] = ['short', 'curly', 'bob', 'long', 'spiky', 'bun'];
  const accessories: AvatarAccessory[] = ['none', 'headphones', 'glasses', 'shades', 'crown', 'halo'];
  return {
    skinTone: AVATAR_SKIN_TONES[hash % AVATAR_SKIN_TONES.length],
    hairStyle: styles[(hash >> 2) % styles.length],
    hairColor: AVATAR_HAIR_COLORS[(hash >> 4) % AVATAR_HAIR_COLORS.length],
    accessory: accessories[(hash >> 6) % accessories.length],
    outfitColor: AVATAR_OUTFIT_COLORS[(hash >> 8) % AVATAR_OUTFIT_COLORS.length],
    bgColor: AVATAR_BG_COLORS[(hash >> 10) % AVATAR_BG_COLORS.length],
  };
}

export function loadCustomAvatarConfig(userId: string): CustomAvatarConfig {
  try {
    const raw = localStorage.getItem(`gupshup_avatar_cfg_${userId}`);
    if (raw) {
      return { ...getDefaultAvatarConfig(userId), ...JSON.parse(raw) };
    }
  } catch {
    // Ignore storage parse failures
  }
  return getDefaultAvatarConfig(userId);
}

export function saveCustomAvatarConfig(userId: string, config: CustomAvatarConfig): void {
  try {
    localStorage.setItem(`gupshup_avatar_cfg_${userId}`, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadCustomQuickReactions(
  userId: string,
  defaults: string[]
): string[] {
  try {
    const raw = localStorage.getItem(`gupshup_quick_reactions_${userId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.slice(0, 8);
      }
    }
  } catch {
    // Ignore
  }
  return defaults;
}

export function saveCustomQuickReactions(userId: string, items: string[]): void {
  try {
    localStorage.setItem(`gupshup_quick_reactions_${userId}`, JSON.stringify(items.slice(0, 8)));
  } catch {
    // Ignore
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function loadCorsImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith('data:') && !url.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => reject(new Error('Image timeout')), 5000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      reject(new Error('Image load error'));
    };
    img.src = url;
  });
}

function drawVectorAvatarOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  config: CustomAvatarConfig,
  preset: AvatarStickerPreset
) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // Inner mood background
  const bgGrad = ctx.createRadialGradient(cx, cy - radius * 0.25, radius * 0.1, cx, cy, radius);
  bgGrad.addColorStop(0, config.bgColor);
  bgGrad.addColorStop(1, '#09090b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // Halo behind head if chosen
  if (config.accessory === 'halo') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = radius * 0.065;
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.ellipse(cx, cy - radius * 0.62, radius * 0.34, radius * 0.09, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Long/bob back hair layer
  if (config.hairStyle === 'long' || config.hairStyle === 'bob') {
    ctx.fillStyle = config.hairColor;
    ctx.beginPath();
    const hairH = config.hairStyle === 'long' ? radius * 0.95 : radius * 0.55;
    ctx.ellipse(cx, cy + radius * 0.05, radius * 0.52, hairH, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shoulders / hoodie
  ctx.fillStyle = config.outfitColor;
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 0.92, radius * 0.66, radius * 0.48, 0, Math.PI, 0, false);
  ctx.lineTo(cx + radius * 0.66, cy + radius);
  ctx.lineTo(cx - radius * 0.66, cy + radius);
  ctx.closePath();
  ctx.fill();

  // Neck
  ctx.fillStyle = config.skinTone;
  ctx.fillRect(cx - radius * 0.13, cy + radius * 0.32, radius * 0.26, radius * 0.26);

  // Ears
  ctx.fillStyle = config.skinTone;
  ctx.beginPath();
  ctx.arc(cx - radius * 0.4, cy + radius * 0.02, radius * 0.11, 0, Math.PI * 2);
  ctx.arc(cx + radius * 0.4, cy + radius * 0.02, radius * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = config.skinTone;
  ctx.beginPath();
  ctx.ellipse(cx, cy - radius * 0.02, radius * 0.39, radius * 0.44, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft blush cheeks
  ctx.fillStyle = 'rgba(244, 114, 182, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.22, cy + radius * 0.09, radius * 0.09, radius * 0.055, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + radius * 0.22, cy + radius * 0.09, radius * 0.09, radius * 0.055, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair Front
  ctx.fillStyle = config.hairColor;
  if (config.hairStyle === 'curly') {
    const puffs = [
      [-0.28, -0.34, 0.18],
      [-0.1, -0.44, 0.2],
      [0.12, -0.44, 0.2],
      [0.29, -0.33, 0.18],
      [-0.36, -0.18, 0.14],
      [0.36, -0.18, 0.14],
    ];
    puffs.forEach(([px, py, pr]) => {
      ctx.beginPath();
      ctx.arc(cx + radius * px, cy + radius * py, radius * pr, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (config.hairStyle === 'spiky') {
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.4, cy - radius * 0.18);
    ctx.lineTo(cx - radius * 0.3, cy - radius * 0.52);
    ctx.lineTo(cx - radius * 0.12, cy - radius * 0.36);
    ctx.lineTo(cx, cy - radius * 0.58);
    ctx.lineTo(cx + radius * 0.14, cy - radius * 0.36);
    ctx.lineTo(cx + radius * 0.32, cy - radius * 0.52);
    ctx.lineTo(cx + radius * 0.4, cy - radius * 0.18);
    ctx.quadraticCurveTo(cx, cy - radius * 0.32, cx - radius * 0.4, cy - radius * 0.18);
    ctx.fill();
  } else {
    if (config.hairStyle === 'bun') {
      ctx.beginPath();
      ctx.arc(cx, cy - radius * 0.54, radius * 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(cx, cy - radius * 0.31, radius * 0.41, radius * 0.24, 0, Math.PI, 0);
    ctx.quadraticCurveTo(cx + radius * 0.18, cy - radius * 0.16, cx - radius * 0.41, cy - radius * 0.24);
    ctx.fill();
  }

  // Eyes based on mood
  const eyeY = cy - radius * 0.03;
  const eyeOffset = radius * 0.16;
  ctx.strokeStyle = '#18181b';
  ctx.fillStyle = '#18181b';
  ctx.lineWidth = Math.max(2.5, radius * 0.038);
  ctx.lineCap = 'round';

  if (preset.eyeStyle === 'heart') {
    ctx.fillStyle = '#e11d48';
    [-1, 1].forEach((side) => {
      const ex = cx + side * eyeOffset;
      const s = radius * 0.085;
      ctx.beginPath();
      ctx.moveTo(ex, eyeY + s * 0.7);
      ctx.bezierCurveTo(ex - s * 1.4, eyeY - s * 0.3, ex - s * 0.6, eyeY - s * 1.3, ex, eyeY - s * 0.4);
      ctx.bezierCurveTo(ex + s * 0.6, eyeY - s * 1.3, ex + s * 1.4, eyeY - s * 0.3, ex, eyeY + s * 0.7);
      ctx.fill();
    });
  } else if (preset.eyeStyle === 'laugh' || preset.eyeStyle === 'soft') {
    [-1, 1].forEach((side) => {
      const ex = cx + side * eyeOffset;
      ctx.beginPath();
      ctx.arc(ex, eyeY + radius * 0.02, radius * 0.075, Math.PI, 0, false);
      ctx.stroke();
    });
  } else if (preset.eyeStyle === 'sleepy') {
    [-1, 1].forEach((side) => {
      const ex = cx + side * eyeOffset;
      ctx.beginPath();
      ctx.arc(ex, eyeY, radius * 0.075, 0, Math.PI, false);
      ctx.stroke();
    });
  } else if (preset.eyeStyle === 'wink') {
    ctx.beginPath();
    ctx.arc(cx - eyeOffset, eyeY, radius * 0.055, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + eyeOffset, eyeY + radius * 0.02, radius * 0.075, Math.PI, 0, false);
    ctx.stroke();
  } else if (preset.eyeStyle === 'shock') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - eyeOffset, eyeY, radius * 0.085, 0, Math.PI * 2);
    ctx.arc(cx + eyeOffset, eyeY, radius * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(cx - eyeOffset, eyeY, radius * 0.038, 0, Math.PI * 2);
    ctx.arc(cx + eyeOffset, eyeY, radius * 0.038, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(cx - eyeOffset, eyeY, radius * 0.055, 0, Math.PI * 2);
    ctx.arc(cx + eyeOffset, eyeY, radius * 0.055, 0, Math.PI * 2);
    ctx.fill();
    // Eye highlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - eyeOffset - 2, eyeY - 2, radius * 0.02, 0, Math.PI * 2);
    ctx.arc(cx + eyeOffset - 2, eyeY - 2, radius * 0.02, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth
  const mouthY = cy + radius * 0.19;
  ctx.strokeStyle = '#18181b';
  ctx.fillStyle = '#9f1239';
  if (preset.mouthStyle === 'grin' || preset.mouthStyle === 'laugh') {
    ctx.beginPath();
    ctx.arc(cx, mouthY - radius * 0.03, radius * 0.14, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - radius * 0.1, mouthY - radius * 0.03, radius * 0.2, radius * 0.045);
  } else if (preset.mouthStyle === 'o') {
    ctx.fillStyle = '#be123c';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + radius * 0.01, radius * 0.06, radius * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (preset.mouthStyle === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.08, mouthY + radius * 0.02);
    ctx.quadraticCurveTo(cx + radius * 0.06, mouthY + radius * 0.05, cx + radius * 0.13, mouthY - radius * 0.04);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(cx, mouthY - radius * 0.02, radius * 0.11, 0.15 * Math.PI, 0.85 * Math.PI, false);
    ctx.stroke();
  }

  // Foreground accessories
  if (config.accessory === 'glasses' || config.accessory === 'shades') {
    const isShades = config.accessory === 'shades';
    ctx.strokeStyle = '#e4e4e7';
    ctx.lineWidth = radius * 0.032;
    ctx.fillStyle = isShades ? 'rgba(9, 9, 11, 0.92)' : 'rgba(255, 255, 255, 0.12)';
    [-1, 1].forEach((side) => {
      const lx = cx + side * eyeOffset - radius * 0.12;
      drawRoundedRectPath(ctx, lx, eyeY - radius * 0.08, radius * 0.24, radius * 0.16, radius * 0.05);
      ctx.fill();
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.04, eyeY - radius * 0.01);
    ctx.lineTo(cx + radius * 0.04, eyeY - radius * 0.01);
    ctx.stroke();
  } else if (config.accessory === 'headphones') {
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = radius * 0.075;
    ctx.beginPath();
    ctx.arc(cx, cy - radius * 0.04, radius * 0.44, Math.PI * 1.08, Math.PI * -0.08, false);
    ctx.stroke();
    ctx.fillStyle = '#c026d3';
    drawRoundedRectPath(ctx, cx - radius * 0.49, cy - radius * 0.11, radius * 0.12, radius * 0.24, radius * 0.05);
    ctx.fill();
    drawRoundedRectPath(ctx, cx + radius * 0.37, cy - radius * 0.11, radius * 0.12, radius * 0.24, radius * 0.05);
    ctx.fill();
  } else if (config.accessory === 'crown') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    const baseY = cy - radius * 0.44;
    ctx.moveTo(cx - radius * 0.24, baseY);
    ctx.lineTo(cx - radius * 0.27, baseY - radius * 0.2);
    ctx.lineTo(cx - radius * 0.1, baseY - radius * 0.1);
    ctx.lineTo(cx, baseY - radius * 0.26);
    ctx.lineTo(cx + radius * 0.1, baseY - radius * 0.1);
    ctx.lineTo(cx + radius * 0.27, baseY - radius * 0.2);
    ctx.lineTo(cx + radius * 0.24, baseY);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

export async function renderAvatarStickerPngBlob({
  config,
  photoUrl,
  usePhoto,
  preset,
  customCaption,
}: {
  config: CustomAvatarConfig;
  photoUrl?: string | null;
  usePhoto: boolean;
  preset: AvatarStickerPreset;
  customCaption?: string;
}): Promise<Blob> {
  const size = 360;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  const cx = size / 2;
  const cy = 152;
  const avatarR = 108;

  // Outer die-cut white sticker silhouette + drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, avatarR + 14, 0, Math.PI * 2);
  ctx.fill();

  const caption = (customCaption || preset.caption).trim().slice(0, 16) || preset.caption;
  ctx.font = '900 28px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  const textWidth = ctx.measureText(caption).width;
  const pillW = Math.min(312, Math.max(150, textWidth + 56));
  const pillH = 54;
  const pillX = cx - pillW / 2;
  const pillY = 250;

  // Die-cut border around caption pill
  drawRoundedRectPath(ctx, pillX - 8, pillY - 8, pillW + 16, pillH + 16, 35);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  // Die-cut circle around mood badge
  const badgeX = cx + avatarR * 0.72;
  const badgeY = cy - avatarR * 0.72;
  ctx.beginPath();
  ctx.arc(badgeX, badgeY, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Vibrant gradient ring around avatar
  const ringGrad = ctx.createLinearGradient(cx - avatarR, cy - avatarR, cx + avatarR, cy + avatarR);
  ringGrad.addColorStop(0, preset.ringGradient[0]);
  ringGrad.addColorStop(1, preset.ringGradient[1]);
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, avatarR + 5, 0, Math.PI * 2);
  ctx.fill();

  // Avatar Artwork (Photo if requested & CORS-safe, otherwise Vector Custom Avatar)
  let drewPhoto = false;
  if (usePhoto && photoUrl) {
    try {
      const img = await loadCorsImage(photoUrl);
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, avatarR - 3, 0, Math.PI * 2);
      ctx.clip();
      const aspect = img.width / Math.max(1, img.height);
      const target = (avatarR - 3) * 2;
      let dw = target;
      let dh = target;
      if (aspect > 1) dw = target * aspect;
      else dh = target / aspect;
      ctx.drawImage(img, cx - dw / 2, cy - dh / 2, dw, dh);
      ctx.restore();
      drewPhoto = true;
    } catch {
      drewPhoto = false;
    }
  }

  if (!drewPhoto) {
    drawVectorAvatarOnCanvas(ctx, cx, cy, avatarR - 3, config, preset);
  }

  // Floating Mood Badge circle
  ctx.fillStyle = '#18181b';
  ctx.beginPath();
  ctx.arc(badgeX, badgeY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '30px system-ui, Apple Color Emoji, Segoe UI Emoji, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(preset.badgeEmoji, badgeX, badgeY + 2);

  // Caption Pill Gradient
  const pillGrad = ctx.createLinearGradient(pillX, pillY, pillX + pillW, pillY + pillH);
  pillGrad.addColorStop(0, preset.ringGradient[0]);
  pillGrad.addColorStop(1, preset.ringGradient[1]);
  drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, 27);
  ctx.fillStyle = pillGrad;
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 25px system-ui, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 4;
  ctx.fillText(caption, cx, pillY + pillH / 2 + 1, pillW - 28);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not export sticker PNG'));
    }, 'image/png');
  });
}
