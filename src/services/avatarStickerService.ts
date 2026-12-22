import { ReactionEffectKind } from '../components/chat/ReactionBubbleEffects';
import type {
  AnimatedAvatarStickerMeta,
  AvatarAccessory,
  AvatarBlushLevel,
  AvatarEyebrowStyle,
  AvatarEyeMakeup,
  AvatarEyeShape,
  AvatarEyewear,
  AvatarFaceDetail,
  AvatarFaceShape,
  AvatarFacialHair,
  AvatarHairStyle,
  AvatarMoodId,
  AvatarMouthDefault,
  AvatarNoseStyle,
  AvatarOutfitStyle,
  AvatarPose,
  AvatarStickerMotion,
  CustomAvatarConfig,
} from '../types/avatar';

export type {
  AnimatedAvatarStickerMeta,
  AvatarAccessory,
  AvatarBlushLevel,
  AvatarEyebrowStyle,
  AvatarEyeMakeup,
  AvatarEyeShape,
  AvatarEyewear,
  AvatarFaceDetail,
  AvatarFaceShape,
  AvatarFacialHair,
  AvatarHairStyle,
  AvatarMoodId,
  AvatarMouthDefault,
  AvatarNoseStyle,
  AvatarOutfitStyle,
  AvatarPose,
  AvatarStickerMotion,
  CustomAvatarConfig,
} from '../types/avatar';

export interface AvatarStickerPreset {
  id: AvatarMoodId;
  label: string;
  caption: string;
  badgeEmoji: string;
  ringGradient: [string, string];
  eyeStyle: 'happy' | 'heart' | 'laugh' | 'wink' | 'cool' | 'shock' | 'soft' | 'sleepy' | 'default';
  mouthStyle: 'grin' | 'smile' | 'laugh' | 'smirk' | 'o' | 'cat' | 'default';
  pose: AvatarPose;
  motion: AvatarStickerMotion;
}

export const AVATAR_SKIN_TONES = [
  '#fff0e5',
  '#ffe6d4',
  '#fde6d4',
  '#f9d3b8',
  '#f5c7a3',
  '#f2be98',
  '#e9b28a',
  '#e4a87c',
  '#d99a6c',
  '#d28e60',
  '#c47f52',
  '#b87447',
  '#ab683d',
  '#9e5e36',
  '#91542f',
  '#844b2a',
  '#6a391e',
  '#512a16',
  '#3b1e0f',
  '#29140a',
];

export const AVATAR_HAIR_COLORS = [
  '#141418',
  '#231f20',
  '#2c1a12',
  '#4a2511',
  '#6d3618',
  '#8b4513',
  '#a14a22',
  '#b46927',
  '#c2410c',
  '#d4a13c',
  '#eab308',
  '#f5d0a9',
  '#7f1d1d',
  '#be123c',
  '#db2777',
  '#f472b6',
  '#c084fc',
  '#7c3aed',
  '#38bdf8',
  '#0284c7',
  '#059669',
  '#34d399',
  '#94a3b8',
  '#e4e4e7',
];

export const AVATAR_HIGHLIGHT_COLORS = [
  'none',
  '#f472b6',
  '#fb7185',
  '#c084fc',
  '#a78bfa',
  '#38bdf8',
  '#2563eb',
  '#2dd4bf',
  '#84cc16',
  '#fbbf24',
  '#fb923c',
  '#f87171',
  '#9f1239',
  '#f4f4f5',
];

export const AVATAR_EYE_COLORS = [
  '#18100c',
  '#271811',
  '#4b2c1d',
  '#6b4423',
  '#785224',
  '#a16207',
  '#ca8a04',
  '#2563eb',
  '#38bdf8',
  '#0ea5e9',
  '#0d9488',
  '#16a34a',
  '#10b981',
  '#7c3aed',
  '#be123c',
  '#475569',
];

export const AVATAR_LIP_COLORS = [
  '#d98878',
  '#c97e70',
  '#b96a64',
  '#9b4d4d',
  '#a8556f',
  '#c95c76',
  '#f43f5e',
  '#e11d48',
  '#be123c',
  '#9f1239',
  '#701a3e',
  '#7c3636',
  '#92400e',
  '#4c0519',
];

export const AVATAR_OUTFIT_COLORS = [
  '#7c3aed',
  '#8b5cf6',
  '#ec4899',
  '#e11d48',
  '#9f1239',
  '#0284c7',
  '#06b6d4',
  '#10b981',
  '#059669',
  '#84cc16',
  '#f59e0b',
  '#ea580c',
  '#ef4444',
  '#78350f',
  '#1e293b',
  '#3f3f46',
  '#6366f1',
  '#f4f4f5',
];

export interface AvatarBackdropPreset {
  id: string;
  label: string;
  start: string;
  end: string;
}

export const AVATAR_BACKDROP_PRESETS: AvatarBackdropPreset[] = [
  { id: 'studio_light', label: 'Snap Studio', start: '#f1f5f9', end: '#cbd5e1' },
  { id: 'lilac_sky', label: 'Lilac Mist', start: '#ede9fe', end: '#c4b5fd' },
  { id: 'peach_cream', label: 'Peach Glow', start: '#ffedd5', end: '#fda4af' },
  { id: 'mint_breeze', label: 'Mint Breeze', start: '#d1fae5', end: '#99f6e4' },
  { id: 'candy_pop', label: 'Candy Cloud', start: '#fce7f3', end: '#fbcfe8' },
  { id: 'sky_day', label: 'Sky Blue', start: '#e0f2fe', end: '#7dd3fc' },
  { id: 'golden_hour', label: 'Golden Hour', start: '#fef3c7', end: '#f59e0b' },
  { id: 'desert_dune', label: 'Desert Dune', start: '#fde68a', end: '#b45309' },
  { id: 'tropical_lagoon', label: 'Lagoon', start: '#67e8f9', end: '#0f766e' },
  { id: 'midnight', label: 'Midnight', start: '#312e81', end: '#09090b' },
  { id: 'insta', label: 'Insta Glow', start: '#a21caf', end: '#4338ca' },
  { id: 'snap', label: 'Sunny Pop', start: '#facc15', end: '#ea580c' },
  { id: 'cyber', label: 'Cyber Aura', start: '#0284c7', end: '#4c1d95' },
  { id: 'electric_neon', label: 'Electric Neon', start: '#06b6d4', end: '#db2777' },
  { id: 'rose', label: 'Rose Velvet', start: '#9f1239', end: '#1e1b4b' },
  { id: 'velvet_plum', label: 'Velvet Plum', start: '#581c87', end: '#09090b' },
  { id: 'aurora', label: 'Aurora', start: '#059669', end: '#1e1b4b' },
  { id: 'obsidian', label: 'Obsidian', start: '#27272a', end: '#050507' },
];

export interface AvatarStarterPreset {
  id: string;
  label: string;
  tag: string;
  config: CustomAvatarConfig;
}

export const AVATAR_STARTER_PRESETS: AvatarStarterPreset[] = [
  {
    id: 'snap_classic',
    label: 'Snap Classic',
    tag: 'Hoodie + Specs',
    config: {
      skinTone: '#e4a87c',
      faceShape: 'oval',
      hairStyle: 'short',
      hairColor: '#141418',
      hairHighlight: 'none',
      eyeShape: 'almond',
      eyeColor: '#4b2c1d',
      eyeMakeup: 'none',
      eyebrowStyle: 'natural',
      noseStyle: 'soft',
      mouthDefault: 'smile',
      lipColor: '#b96a64',
      facialHair: 'none',
      blush: 'none',
      faceDetail: 'none',
      outfitStyle: 'hoodie',
      outfitColor: '#10b981',
      eyewear: 'geek_frames',
      accessory: 'none',
      bgColor: '#f1f5f9',
      bgGradientEnd: '#cbd5e1',
    },
  },
  {
    id: 'street_king',
    label: 'Street Vibe',
    tag: 'Fade + Varsity',
    config: {
      skinTone: '#d28e60',
      faceShape: 'square',
      hairStyle: 'fade',
      hairColor: '#141418',
      hairHighlight: 'none',
      eyeShape: 'almond',
      eyeColor: '#271811',
      eyeMakeup: 'none',
      eyebrowStyle: 'slit',
      noseStyle: 'straight',
      mouthDefault: 'smirk',
      lipColor: '#9b4d4d',
      facialHair: 'stubble',
      blush: 'none',
      faceDetail: 'none',
      outfitStyle: 'varsity',
      outfitColor: '#1e293b',
      eyewear: 'none',
      accessory: 'none',
      bgColor: '#ede9fe',
      bgGradientEnd: '#c4b5fd',
    },
  },
  {
    id: 'glam_babe',
    label: 'Soft Glam',
    tag: 'Wavy + Winged',
    config: {
      skinTone: '#e4a87c',
      faceShape: 'heart',
      hairStyle: 'wavy',
      hairColor: '#2c1a12',
      hairHighlight: '#fbbf24',
      eyeShape: 'doe',
      eyeColor: '#4b2c1d',
      eyeMakeup: 'winged',
      eyebrowStyle: 'arched',
      noseStyle: 'button',
      mouthDefault: 'full',
      lipColor: '#c95c76',
      facialHair: 'none',
      blush: 'rosy',
      faceDetail: 'beauty_mark',
      outfitStyle: 'sweater',
      outfitColor: '#ec4899',
      eyewear: 'none',
      accessory: 'earrings',
      bgColor: '#ffedd5',
      bgGradientEnd: '#fda4af',
    },
  },
  {
    id: 'curtain_boy',
    label: 'K-Pop Chill',
    tag: 'Curtain + Specs',
    config: {
      skinTone: '#f9d3b8',
      faceShape: 'oval',
      hairStyle: 'curtain',
      hairColor: '#141418',
      hairHighlight: '#38bdf8',
      eyeShape: 'sharp',
      eyeColor: '#271811',
      eyeMakeup: 'rose_tint',
      eyebrowStyle: 'natural',
      noseStyle: 'sharp',
      mouthDefault: 'smile',
      lipColor: '#b96a64',
      facialHair: 'none',
      blush: 'peach',
      faceDetail: 'none',
      outfitStyle: 'turtleneck',
      outfitColor: '#1e293b',
      eyewear: 'round_specs',
      accessory: 'none',
      bgColor: '#e0f2fe',
      bgGradientEnd: '#7dd3fc',
    },
  },
  {
    id: 'desi_royal',
    label: 'Desi Glam',
    tag: 'Kurta + Bindi',
    config: {
      skinTone: '#b87447',
      faceShape: 'oval',
      hairStyle: 'long',
      hairColor: '#141418',
      hairHighlight: 'none',
      eyeShape: 'almond',
      eyeColor: '#271811',
      eyeMakeup: 'glam_gold',
      eyebrowStyle: 'arched',
      noseStyle: 'straight',
      mouthDefault: 'smile',
      lipColor: '#9f1239',
      facialHair: 'none',
      blush: 'soft',
      faceDetail: 'bindi',
      outfitStyle: 'kurta',
      outfitColor: '#f59e0b',
      eyewear: 'none',
      accessory: 'earrings',
      bgColor: '#fef3c7',
      bgGradientEnd: '#f59e0b',
    },
  },
  {
    id: 'curly_creator',
    label: 'Studio Beats',
    tag: 'Curly + Shades',
    config: {
      skinTone: '#844b2a',
      faceShape: 'round',
      hairStyle: 'curly',
      hairColor: '#141418',
      hairHighlight: '#a78bfa',
      eyeShape: 'round',
      eyeColor: '#4b2c1d',
      eyeMakeup: 'none',
      eyebrowStyle: 'bold',
      noseStyle: 'wide',
      mouthDefault: 'grin',
      lipColor: '#7c3636',
      facialHair: 'boxed_beard',
      blush: 'none',
      faceDetail: 'none',
      outfitStyle: 'jacket',
      outfitColor: '#0284c7',
      eyewear: 'shades',
      accessory: 'headphones',
      bgColor: '#d1fae5',
      bgGradientEnd: '#99f6e4',
    },
  },
  {
    id: 'baddie_buns',
    label: 'Space Girl',
    tag: 'Buns + Hearts',
    config: {
      skinTone: '#f2be98',
      faceShape: 'diamond',
      hairStyle: 'twin_buns',
      hairColor: '#7c3aed',
      hairHighlight: '#f472b6',
      eyeShape: 'sharp',
      eyeColor: '#0d9488',
      eyeMakeup: 'winged',
      eyebrowStyle: 'groomed',
      noseStyle: 'button',
      mouthDefault: 'kiss',
      lipColor: '#e11d48',
      facialHair: 'none',
      blush: 'rosy',
      faceDetail: 'hearts',
      outfitStyle: 'tank',
      outfitColor: '#ec4899',
      eyewear: 'none',
      accessory: 'cat_ears',
      bgColor: '#fce7f3',
      bgGradientEnd: '#fbcfe8',
    },
  },
  {
    id: 'mumbai_swag',
    label: 'Mumbai Swag',
    tag: 'Nehru + Aviators',
    config: {
      skinTone: '#9e5e36',
      faceShape: 'square',
      hairStyle: 'pompadour',
      hairColor: '#141418',
      hairHighlight: 'none',
      eyeShape: 'almond',
      eyeColor: '#18100c',
      eyeMakeup: 'none',
      eyebrowStyle: 'bold',
      noseStyle: 'straight',
      mouthDefault: 'smirk',
      lipColor: '#9b4d4d',
      facialHair: 'handlebar',
      blush: 'none',
      faceDetail: 'none',
      outfitStyle: 'nehru_vest',
      outfitColor: '#e11d48',
      eyewear: 'aviator',
      accessory: 'none',
      bgColor: '#facc15',
      bgGradientEnd: '#ea580c',
    },
  },
  {
    id: 'biker_noir',
    label: 'Biker Noir',
    tag: 'Undercut + Scar',
    config: {
      skinTone: '#e4a87c',
      faceShape: 'square',
      hairStyle: 'undercut',
      hairColor: '#141418',
      hairHighlight: '#f4f4f5',
      eyeShape: 'sharp',
      eyeColor: '#475569',
      eyeMakeup: 'none',
      eyebrowStyle: 'slit',
      noseStyle: 'sharp',
      mouthDefault: 'chill',
      lipColor: '#7c3636',
      facialHair: 'chin_strap',
      blush: 'none',
      faceDetail: 'scar',
      outfitStyle: 'jacket',
      outfitColor: '#1e293b',
      eyewear: 'none',
      accessory: 'none',
      bgColor: '#27272a',
      bgGradientEnd: '#050507',
    },
  },
  {
    id: 'wolf_neon',
    label: 'Wolf Neon',
    tag: 'Wolf Cut + Liner',
    config: {
      skinTone: '#fde6d4',
      faceShape: 'diamond',
      hairStyle: 'wolf_cut',
      hairColor: '#141418',
      hairHighlight: '#2dd4bf',
      eyeShape: 'doe',
      eyeColor: '#38bdf8',
      eyeMakeup: 'neon_liner',
      eyebrowStyle: 'arched',
      noseStyle: 'sharp',
      mouthDefault: 'tongue',
      lipColor: '#9f1239',
      facialHair: 'none',
      blush: 'sunkissed',
      faceDetail: 'lightning',
      outfitStyle: 'jersey',
      outfitColor: '#7c3aed',
      eyewear: 'none',
      accessory: 'bandana',
      bgColor: '#0284c7',
      bgGradientEnd: '#4c1d95',
    },
  },
  {
    id: 'afro_royalty',
    label: 'Afro Royalty',
    tag: 'Big Afro + Blazer',
    config: {
      skinTone: '#6a391e',
      faceShape: 'oval',
      hairStyle: 'afro',
      hairColor: '#141418',
      hairHighlight: '#fbbf24',
      eyeShape: 'doe',
      eyeColor: '#271811',
      eyeMakeup: 'glam_gold',
      eyebrowStyle: 'arched',
      noseStyle: 'wide',
      mouthDefault: 'full',
      lipColor: '#701a3e',
      facialHair: 'none',
      blush: 'sunkissed',
      faceDetail: 'nose_stud',
      outfitStyle: 'blazer',
      outfitColor: '#7c3aed',
      eyewear: 'cat_eye',
      accessory: 'crown',
      bgColor: '#312e81',
      bgGradientEnd: '#09090b',
    },
  },
  {
    id: 'boho_queen',
    label: 'Cat-Eye Boho',
    tag: 'Half-Up + Tiara',
    config: {
      skinTone: '#d28e60',
      faceShape: 'heart',
      hairStyle: 'half_up',
      hairColor: '#4a2511',
      hairHighlight: '#fbbf24',
      eyeShape: 'almond',
      eyeColor: '#16a34a',
      eyeMakeup: 'smoky',
      eyebrowStyle: 'groomed',
      noseStyle: 'soft',
      mouthDefault: 'pout',
      lipColor: '#c97e70',
      facialHair: 'none',
      blush: 'peach',
      faceDetail: 'freckles',
      outfitStyle: 'blazer',
      outfitColor: '#10b981',
      eyewear: 'heart_shades',
      accessory: 'tiara',
      bgColor: '#ffedd5',
      bgGradientEnd: '#fda4af',
    },
  },
  {
    id: 'cyber_punk',
    label: 'Skater Punk',
    tag: 'Mohawk + Visor',
    config: {
      skinTone: '#f2be98',
      faceShape: 'square',
      hairStyle: 'mohawk',
      hairColor: '#db2777',
      hairHighlight: '#38bdf8',
      eyeShape: 'sharp',
      eyeColor: '#7c3aed',
      eyeMakeup: 'smoky',
      eyebrowStyle: 'slit',
      noseStyle: 'straight',
      mouthDefault: 'tongue',
      lipColor: '#701a3e',
      facialHair: 'goatee',
      blush: 'none',
      faceDetail: 'bandaid',
      outfitStyle: 'jersey',
      outfitColor: '#06b6d4',
      eyewear: 'visor',
      accessory: 'devil_horns',
      bgColor: '#a21caf',
      bgGradientEnd: '#4338ca',
    },
  },
  {
    id: 'royal_sardar',
    label: 'Royal Sardar',
    tag: 'Turban + Beard',
    config: {
      skinTone: '#c47f52',
      faceShape: 'oval',
      hairStyle: 'turban',
      hairColor: '#141418',
      hairHighlight: 'none',
      eyeShape: 'almond',
      eyeColor: '#271811',
      eyeMakeup: 'none',
      eyebrowStyle: 'bold',
      noseStyle: 'straight',
      mouthDefault: 'smile',
      lipColor: '#9b4d4d',
      facialHair: 'full_beard',
      blush: 'none',
      faceDetail: 'none',
      outfitStyle: 'nehru_vest',
      outfitColor: '#0284c7',
      eyewear: 'monocle',
      accessory: 'none',
      bgColor: '#fef3c7',
      bgGradientEnd: '#f59e0b',
    },
  },
  {
    id: 'midnight_rockstar',
    label: 'Rockstar Night',
    tag: 'Leather + Shades',
    config: {
      skinTone: '#f2be98',
      faceShape: 'chiseled',
      hairStyle: 'shoulder_shag',
      hairColor: '#141418',
      hairHighlight: '#fb7185',
      eyeShape: 'sharp',
      eyeColor: '#475569',
      eyeMakeup: 'kohl_kajal',
      eyebrowStyle: 'slit',
      noseStyle: 'roman',
      mouthDefault: 'vamp_fangs',
      lipColor: '#9f1239',
      facialHair: 'anchor',
      blush: 'none',
      faceDetail: 'scar',
      outfitStyle: 'leather_jacket',
      outfitColor: '#1e293b',
      eyewear: 'wayfarer',
      accessory: 'none',
      bgColor: '#581c87',
      bgGradientEnd: '#09090b',
    },
  },
  {
    id: 'desi_bridal_glam',
    label: 'Desi Royale',
    tag: 'Saree + Gold',
    config: {
      skinTone: '#d99a6c',
      faceShape: 'heart',
      hairStyle: 'french_braids',
      hairColor: '#141418',
      hairHighlight: 'none',
      eyeShape: 'doe',
      eyeColor: '#271811',
      eyeMakeup: 'kohl_kajal',
      eyebrowStyle: 'high_arch',
      noseStyle: 'delicate',
      mouthDefault: 'smile',
      lipColor: '#be123c',
      facialHair: 'none',
      blush: 'rosy',
      faceDetail: 'gold_bindi',
      outfitStyle: 'saree_drape',
      outfitColor: '#e11d48',
      eyewear: 'none',
      accessory: 'earrings',
      bgColor: '#fef3c7',
      bgGradientEnd: '#f59e0b',
    },
  },
  {
    id: 'cozy_gamer',
    label: 'Cozy Gamer',
    tag: 'Cat Ears + Pastel',
    config: {
      skinTone: '#ffe6d4',
      faceShape: 'petite',
      hairStyle: 'bangs_long',
      hairColor: '#c084fc',
      hairHighlight: '#38bdf8',
      eyeShape: 'round',
      eyeColor: '#7c3aed',
      eyeMakeup: 'pastel_lilac',
      eyebrowStyle: 'soft',
      noseStyle: 'button',
      mouthDefault: 'cat_mouth',
      lipColor: '#c95c76',
      facialHair: 'none',
      blush: 'peach',
      faceDetail: 'stars',
      outfitStyle: 'puffer',
      outfitColor: '#8b5cf6',
      eyewear: 'rimless',
      accessory: 'cat_ears',
      bgColor: '#ede9fe',
      bgGradientEnd: '#c4b5fd',
    },
  },
  {
    id: 'retro_90s',
    label: 'Retro 90s',
    tag: 'Flannel + Bucket',
    config: {
      skinTone: '#b87447',
      faceShape: 'square',
      hairStyle: 'low_fade',
      hairColor: '#2c1a12',
      hairHighlight: 'none',
      eyeShape: 'relaxed',
      eyeColor: '#271811',
      eyeMakeup: 'none',
      eyebrowStyle: 'thick_bushy',
      noseStyle: 'broad',
      mouthDefault: 'wide_smile',
      lipColor: '#9b4d4d',
      facialHair: 'soul_patch',
      blush: 'sunkissed',
      faceDetail: 'dimples',
      outfitStyle: 'flannel',
      outfitColor: '#ef4444',
      eyewear: 'tinted_amber',
      accessory: 'bucket_hat',
      bgColor: '#fde68a',
      bgGradientEnd: '#b45309',
    },
  },
];

export const AVATAR_BG_COLORS = AVATAR_BACKDROP_PRESETS.map((b) => b.start);

export const AVATAR_FACE_SHAPE_OPTIONS: { id: AvatarFaceShape; label: string }[] = [
  { id: 'oval', label: 'Oval' },
  { id: 'round', label: 'Round' },
  { id: 'heart', label: 'Heart' },
  { id: 'square', label: 'Jawline' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'chiseled', label: 'Chiseled' },
  { id: 'petite', label: 'Petite' },
  { id: 'oblong', label: 'Sculpted Long' },
];

export const AVATAR_HAIR_STYLE_OPTIONS: { id: AvatarHairStyle; label: string }[] = [
  { id: 'short', label: 'Crop' },
  { id: 'fade', label: 'Clean Fade' },
  { id: 'low_fade', label: 'Low Taper Fade' },
  { id: 'side_part', label: 'Side Part' },
  { id: 'pompadour', label: 'Quiff' },
  { id: 'messy_quiff', label: 'Messy Quiff' },
  { id: 'undercut', label: 'Undercut' },
  { id: 'curtain', label: 'Curtain' },
  { id: 'wolf_cut', label: 'Wolf Cut' },
  { id: 'shoulder_shag', label: 'Layered Shag' },
  { id: 'mullet', label: 'Mullet' },
  { id: 'spiky', label: 'Spiky' },
  { id: 'mohawk', label: 'Mohawk' },
  { id: 'curly', label: 'Curly Fro' },
  { id: 'afro', label: 'Big Afro' },
  { id: 'dreads', label: 'Dreads' },
  { id: 'buzz', label: 'Buzz' },
  { id: 'pixie', label: 'Pixie Cut' },
  { id: 'bob', label: 'Sleek Bob' },
  { id: 'wavy', label: 'Wavy' },
  { id: 'long', label: 'Long Flow' },
  { id: 'bangs_long', label: 'Hime Bangs' },
  { id: 'half_up', label: 'Half-Up Bun' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'bun', label: 'Top Bun' },
  { id: 'twin_buns', label: 'Space Buns' },
  { id: 'braids', label: 'Braids' },
  { id: 'french_braids', label: 'French Braids' },
  { id: 'turban', label: 'Turban' },
  { id: 'hijab', label: 'Hijab' },
];

export const AVATAR_EYE_SHAPE_OPTIONS: { id: AvatarEyeShape; label: string }[] = [
  { id: 'almond', label: 'Almond' },
  { id: 'round', label: 'Big Bright' },
  { id: 'doe', label: 'Lashed' },
  { id: 'sharp', label: 'Fox Sharp' },
  { id: 'hooded', label: 'Hooded' },
  { id: 'relaxed', label: 'Chill' },
  { id: 'upturned', label: 'Cat Upturned' },
  { id: 'downturned', label: 'Puppy Soft' },
  { id: 'monolid', label: 'Sleek Monolid' },
  { id: 'wide_set', label: 'Dreamy Wide' },
];

export const AVATAR_EYE_MAKEUP_OPTIONS: { id: AvatarEyeMakeup; label: string }[] = [
  { id: 'none', label: 'Natural' },
  { id: 'winged', label: 'Winged Liner' },
  { id: 'kohl_kajal', label: 'Bold Kajal' },
  { id: 'smoky', label: 'Smoky Eye' },
  { id: 'glam_gold', label: 'Gold Shimmer' },
  { id: 'rose_tint', label: 'Rose Tint' },
  { id: 'pastel_lilac', label: 'Lilac Dream' },
  { id: 'cut_crease', label: 'Cut Crease' },
  { id: 'glitter_tear', label: 'Starry Shimmer' },
  { id: 'neon_liner', label: 'Neon Liner' },
];

export const AVATAR_EYEBROW_OPTIONS: { id: AvatarEyebrowStyle; label: string }[] = [
  { id: 'natural', label: 'Natural' },
  { id: 'arched', label: 'Arched' },
  { id: 'high_arch', label: 'High Arch' },
  { id: 'bold', label: 'Bold' },
  { id: 'thick_bushy', label: 'Thick Bushy' },
  { id: 'feathered', label: 'Feathered' },
  { id: 'straight', label: 'Straight K-Pop' },
  { id: 'soft', label: 'Soft' },
  { id: 'slit', label: 'Brow Slit' },
  { id: 'groomed', label: 'Trim' },
];

export const AVATAR_NOSE_OPTIONS: { id: AvatarNoseStyle; label: string }[] = [
  { id: 'soft', label: 'Soft' },
  { id: 'straight', label: 'Classic' },
  { id: 'sharp', label: 'Sharp' },
  { id: 'roman', label: 'Roman Bridge' },
  { id: 'upturned', label: 'Upturned' },
  { id: 'delicate', label: 'Delicate Slim' },
  { id: 'wide', label: 'Warm' },
  { id: 'broad', label: 'Broad Strong' },
  { id: 'button', label: 'Button' },
];

export const AVATAR_MOUTH_OPTIONS: { id: AvatarMouthDefault; label: string }[] = [
  { id: 'smile', label: 'Warm Smile' },
  { id: 'wide_smile', label: 'Radiant Smile' },
  { id: 'full', label: 'Full Lips' },
  { id: 'grin', label: 'Big Grin' },
  { id: 'smirk', label: 'Smirk' },
  { id: 'pout', label: 'Cute Pout' },
  { id: 'chill', label: 'Calm' },
  { id: 'cat_mouth', label: 'Anime :3' },
  { id: 'tongue', label: 'Tongue Out' },
  { id: 'kiss', label: 'Kiss Pout' },
  { id: 'vamp_fangs', label: 'Vamp Fangs' },
  { id: 'whistle', label: 'Whistle O' },
];

export const AVATAR_FACIAL_HAIR_OPTIONS: { id: AvatarFacialHair; label: string }[] = [
  { id: 'none', label: 'Clean' },
  { id: 'stubble', label: 'Stubble' },
  { id: 'soul_patch', label: 'Soul Patch' },
  { id: 'moustache', label: 'Stache' },
  { id: 'handlebar', label: 'Handlebar' },
  { id: 'walrus', label: 'Walrus Stache' },
  { id: 'goatee', label: 'Goatee' },
  { id: 'anchor', label: 'Anchor Beard' },
  { id: 'chin_strap', label: 'Chin Strap' },
  { id: 'boxed_beard', label: 'Trim Beard' },
  { id: 'full_beard', label: 'Full Beard' },
  { id: 'lumberjack', label: 'Heavy Beard' },
];

export const AVATAR_BLUSH_OPTIONS: { id: AvatarBlushLevel; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'soft', label: 'Soft Glow' },
  { id: 'rosy', label: 'Rosy' },
  { id: 'peach', label: 'Peach Glow' },
  { id: 'sunkissed', label: 'Sunkissed' },
  { id: 'berry', label: 'Berry Flush' },
  { id: 'sunburn_nose', label: 'Sunburnt Nose' },
  { id: 'bronze_contour', label: 'Bronze Contour' },
];

export const AVATAR_FACE_DETAIL_OPTIONS: { id: AvatarFaceDetail; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'freckles', label: 'Freckles' },
  { id: 'beauty_mark', label: 'Beauty Mark' },
  { id: 'dimples', label: 'Cute Dimples' },
  { id: 'bindi', label: 'Red Bindi' },
  { id: 'gold_bindi', label: 'Gold Bindi' },
  { id: 'nose_stud', label: 'Nose Stud' },
  { id: 'bandaid', label: 'Street Patch' },
  { id: 'hearts', label: 'Cheek Hearts' },
  { id: 'stars', label: 'Star Stickers' },
  { id: 'lightning', label: 'Bolt Mark' },
  { id: 'anime_blush', label: 'Anime Lines' },
  { id: 'scar', label: 'Brow Scar' },
  { id: 'tear_drop', label: 'Glitter Tear' },
];

export const AVATAR_OUTFIT_OPTIONS: { id: AvatarOutfitStyle; label: string }[] = [
  { id: 'hoodie', label: 'Zip Hoodie' },
  { id: 'jacket', label: 'Denim Jacket' },
  { id: 'leather_jacket', label: 'Biker Leather' },
  { id: 'puffer', label: 'Quilted Puffer' },
  { id: 'trench', label: 'Trench Coat' },
  { id: 'varsity', label: 'Varsity Jacket' },
  { id: 'blazer', label: 'Suit & Tie' },
  { id: 'track_jacket', label: 'Track Jacket' },
  { id: 'kurta', label: 'Silk Kurta' },
  { id: 'nehru_vest', label: 'Nehru Vest' },
  { id: 'sherwani', label: 'Royal Sherwani' },
  { id: 'saree_drape', label: 'Zari Saree' },
  { id: 'jersey', label: 'Pro Jersey' },
  { id: 'flannel', label: 'Tartan Flannel' },
  { id: 'turtleneck', label: 'Turtleneck' },
  { id: 'sweater', label: 'Prep Sweater' },
  { id: 'tee', label: 'Graphic Tee' },
  { id: 'tank', label: 'Sport Tank' },
];

export const AVATAR_EYEWEAR_OPTIONS: { id: AvatarEyewear; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'round_specs', label: 'Round Specs' },
  { id: 'geek_frames', label: 'Square Frames' },
  { id: 'rimless', label: 'Rimless Clear' },
  { id: 'wayfarer', label: 'Retro Wayfarer' },
  { id: 'shades', label: 'Dark Shades' },
  { id: 'aviator', label: 'Aviators' },
  { id: 'tinted_amber', label: 'Amber Tint' },
  { id: 'cat_eye', label: 'Cat-Eye' },
  { id: 'heart_shades', label: 'Heart Shades' },
  { id: 'monocle', label: 'Gold Monocle' },
  { id: 'visor', label: 'Neon Visor' },
  { id: 'cyber_goggles', label: 'Cyber Goggles' },
];

export const AVATAR_ACCESSORY_OPTIONS: { id: AvatarAccessory; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'headphones', label: 'Studio Beats' },
  { id: 'cap', label: 'Street Cap' },
  { id: 'beanie', label: 'Beanie' },
  { id: 'beret', label: 'Artist Beret' },
  { id: 'bucket_hat', label: 'Bucket Hat' },
  { id: 'cowboy', label: 'Cowboy Hat' },
  { id: 'bandana', label: 'Bandana' },
  { id: 'headband', label: 'Sport Band' },
  { id: 'cat_ears', label: 'Cat Ears' },
  { id: 'devil_horns', label: 'Devil Horns' },
  { id: 'earrings', label: 'Gold Hoops' },
  { id: 'flower', label: 'Flower Clip' },
  { id: 'tiara', label: 'Princess Tiara' },
  { id: 'crown', label: 'Crown' },
  { id: 'halo', label: 'Halo' },
];

export const AVATAR_POSE_OPTIONS: { id: AvatarPose; label: string; emoji: string }[] = [
  { id: 'chill', label: 'Relaxed', emoji: '🧍' },
  { id: 'wave', label: 'Wave Hi', emoji: '👋' },
  { id: 'peace', label: 'Peace Sign', emoji: '✌️' },
  { id: 'thumbs_up', label: 'Approved', emoji: '👍' },
  { id: 'heart_hands', label: 'Finger Heart', emoji: '🫰' },
  { id: 'shrug', label: 'Shrug IDK', emoji: '🤷' },
  { id: 'flex', label: 'Power Flex', emoji: '💪' },
  { id: 'think', label: 'Thinking', emoji: '🤔' },
  { id: 'selfie', label: 'Snap Selfie', emoji: '🤳' },
  { id: 'party', label: 'Hype Hands', emoji: '🙌' },
];

export const AVATAR_STUDIO_EXPRESSIONS: AvatarStickerPreset[] = [
  {
    id: 'chill',
    label: 'Natural',
    caption: 'JUST ME ✨',
    badgeEmoji: '😎',
    ringGradient: ['#8b5cf6', '#ec4899'],
    eyeStyle: 'default',
    mouthStyle: 'default',
    pose: 'chill',
    motion: 'bounce',
  },
  {
    id: 'hey',
    label: 'Hey',
    caption: 'HEY THERE!',
    badgeEmoji: '👋',
    ringGradient: ['#22c55e', '#06b6d4'],
    eyeStyle: 'happy',
    mouthStyle: 'smile',
    pose: 'wave',
    motion: 'wave',
  },
  {
    id: 'hype',
    label: 'Hype',
    caption: 'ON FIRE!',
    badgeEmoji: '🔥',
    ringGradient: ['#f97316', '#ef4444'],
    eyeStyle: 'happy',
    mouthStyle: 'grin',
    pose: 'flex',
    motion: 'hype_jump',
  },
  {
    id: 'love',
    label: 'Love',
    caption: 'LOVE U',
    badgeEmoji: '❤️',
    ringGradient: ['#f43f5e', '#ec4899'],
    eyeStyle: 'heart',
    mouthStyle: 'smile',
    pose: 'heart_hands',
    motion: 'pulse_heart',
  },
  {
    id: 'lol',
    label: 'LOL',
    caption: 'LMAO 💀',
    badgeEmoji: '😂',
    ringGradient: ['#f59e0b', '#ec4899'],
    eyeStyle: 'laugh',
    mouthStyle: 'laugh',
    pose: 'party',
    motion: 'laugh_shake',
  },
  {
    id: 'slay',
    label: 'Slay',
    caption: 'SLAY',
    badgeEmoji: '👑',
    ringGradient: ['#fbbf24', '#a855f7'],
    eyeStyle: 'wink',
    mouthStyle: 'smirk',
    pose: 'selfie',
    motion: 'wink_sparkle',
  },
  {
    id: 'vibe',
    label: 'Vibing',
    caption: 'VIBING',
    badgeEmoji: '🎧',
    ringGradient: ['#8b5cf6', '#06b6d4'],
    eyeStyle: 'cool',
    mouthStyle: 'cat',
    pose: 'chill',
    motion: 'vibe_groove',
  },
  {
    id: 'peace',
    label: 'Peace',
    caption: 'PEACE OUT',
    badgeEmoji: '✌️',
    ringGradient: ['#3b82f6', '#a855f7'],
    eyeStyle: 'wink',
    mouthStyle: 'smile',
    pose: 'peace',
    motion: 'wink_sparkle',
  },
  {
    id: 'shock',
    label: 'Shocked',
    caption: 'NO WAY!',
    badgeEmoji: '😱',
    ringGradient: ['#38bdf8', '#6366f1'],
    eyeStyle: 'shock',
    mouthStyle: 'o',
    pose: 'shrug',
    motion: 'laugh_shake',
  },
  {
    id: 'gm',
    label: 'Morning',
    caption: 'GM ✨',
    badgeEmoji: '☀️',
    ringGradient: ['#facc15', '#f97316'],
    eyeStyle: 'soft',
    mouthStyle: 'smile',
    pose: 'thumbs_up',
    motion: 'bounce',
  },
  {
    id: 'idk',
    label: 'IDK',
    caption: 'IDK 🤷',
    badgeEmoji: '🤷',
    ringGradient: ['#ec4899', '#6366f1'],
    eyeStyle: 'soft',
    mouthStyle: 'smirk',
    pose: 'shrug',
    motion: 'vibe_groove',
  },
  {
    id: 'party',
    label: 'Party',
    caption: "LET'S GO!",
    badgeEmoji: '🙌',
    ringGradient: ['#ec4899', '#facc15'],
    eyeStyle: 'happy',
    mouthStyle: 'grin',
    pose: 'party',
    motion: 'hype_jump',
  },
  {
    id: 'sleepy',
    label: 'BRB',
    caption: 'BRB 💤',
    badgeEmoji: '🌙',
    ringGradient: ['#6366f1', '#1e293b'],
    eyeStyle: 'sleepy',
    mouthStyle: 'o',
    pose: 'think',
    motion: 'sleepy_float',
  },
];

export const AVATAR_STICKER_PRESETS: AvatarStickerPreset[] = AVATAR_STUDIO_EXPRESSIONS.filter(
  (p) => p.id !== 'chill'
);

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

export function shadeHexColor(hex: string, amount: number): string {
  const clean = (hex || '#e4a87c').replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return hex;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(((num >> 16) & 0xff) + amount);
  const g = clamp(((num >> 8) & 0xff) + amount);
  const b = clamp((num & 0xff) + amount);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

export function normalizeAvatarConfig(
  raw?: Partial<CustomAvatarConfig> | null,
  seed = 'tashaan'
): Required<CustomAvatarConfig> {
  const base = getDefaultAvatarConfig(seed);
  const merged = { ...base, ...(raw || {}) };

  // Migrate legacy accessory glasses/shades into eyewear automatically if eyewear is unset
  let eyewear: AvatarEyewear = merged.eyewear || 'none';
  let accessory: AvatarAccessory = merged.accessory || 'none';
  if ((!raw || raw.eyewear === undefined) && (accessory === 'glasses' || accessory === 'shades')) {
    eyewear = accessory === 'shades' ? 'shades' : 'round_specs';
    accessory = 'none';
  }

  return {
    skinTone: merged.skinTone || base.skinTone,
    faceShape: merged.faceShape || 'oval',
    hairStyle: merged.hairStyle || base.hairStyle,
    hairColor: merged.hairColor || base.hairColor,
    hairHighlight: merged.hairHighlight || 'none',
    eyeShape: merged.eyeShape || 'almond',
    eyeColor: merged.eyeColor || '#271811',
    eyeMakeup: merged.eyeMakeup || 'none',
    eyebrowStyle: merged.eyebrowStyle || 'natural',
    noseStyle: merged.noseStyle || 'soft',
    mouthDefault: merged.mouthDefault || 'smile',
    lipColor: merged.lipColor || '#b96a64',
    facialHair: merged.facialHair || 'none',
    blush: merged.blush || 'soft',
    faceDetail: merged.faceDetail || 'none',
    outfitStyle: merged.outfitStyle || 'hoodie',
    outfitColor: merged.outfitColor || base.outfitColor,
    eyewear,
    accessory,
    pose: merged.pose || 'chill',
    bgColor: merged.bgColor || base.bgColor,
    bgGradientEnd: merged.bgGradientEnd || base.bgGradientEnd || '#cbd5e1',
  };
}

export function getDefaultAvatarConfig(seed = 'tashaan'): CustomAvatarConfig {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const styles: AvatarHairStyle[] = ['short', 'fade', 'curtain', 'curly', 'bob', 'wavy', 'long', 'bun'];
  const faceShapes: AvatarFaceShape[] = ['oval', 'round', 'heart', 'square'];
  const eyeShapes: AvatarEyeShape[] = ['almond', 'round', 'doe', 'sharp'];
  const outfits: AvatarOutfitStyle[] = ['hoodie', 'jacket', 'varsity', 'kurta', 'sweater', 'tee'];
  const backdrops = AVATAR_BACKDROP_PRESETS[hash % AVATAR_BACKDROP_PRESETS.length];
  return {
    skinTone: AVATAR_SKIN_TONES[(hash >> 1) % AVATAR_SKIN_TONES.length],
    faceShape: faceShapes[(hash >> 2) % faceShapes.length],
    hairStyle: styles[(hash >> 3) % styles.length],
    hairColor: AVATAR_HAIR_COLORS[(hash >> 5) % 4],
    hairHighlight: 'none',
    eyeShape: eyeShapes[(hash >> 6) % eyeShapes.length],
    eyeColor: AVATAR_EYE_COLORS[(hash >> 7) % 4],
    eyeMakeup: 'none',
    eyebrowStyle: 'natural',
    noseStyle: 'soft',
    mouthDefault: 'smile',
    lipColor: AVATAR_LIP_COLORS[(hash >> 8) % 3],
    facialHair: 'none',
    blush: 'soft',
    faceDetail: 'none',
    outfitStyle: outfits[(hash >> 9) % outfits.length],
    outfitColor: AVATAR_OUTFIT_COLORS[(hash >> 10) % AVATAR_OUTFIT_COLORS.length],
    eyewear: 'none',
    accessory: 'none',
    pose: 'chill',
    bgColor: backdrops.start,
    bgGradientEnd: backdrops.end,
  };
}

export function generateRandomAvatarConfig(): CustomAvatarConfig {
  const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
  const backdrop = pick(AVATAR_BACKDROP_PRESETS);
  return {
    skinTone: pick(AVATAR_SKIN_TONES),
    faceShape: pick(AVATAR_FACE_SHAPE_OPTIONS).id,
    hairStyle: pick(AVATAR_HAIR_STYLE_OPTIONS).id,
    hairColor: pick(AVATAR_HAIR_COLORS),
    hairHighlight: Math.random() > 0.65 ? pick(AVATAR_HIGHLIGHT_COLORS.slice(1)) : 'none',
    eyeShape: pick(AVATAR_EYE_SHAPE_OPTIONS).id,
    eyeColor: pick(AVATAR_EYE_COLORS),
    eyeMakeup: Math.random() > 0.62 ? pick(AVATAR_EYE_MAKEUP_OPTIONS).id : 'none',
    eyebrowStyle: pick(AVATAR_EYEBROW_OPTIONS).id,
    noseStyle: pick(AVATAR_NOSE_OPTIONS).id,
    mouthDefault: pick(AVATAR_MOUTH_OPTIONS).id,
    lipColor: pick(AVATAR_LIP_COLORS),
    facialHair: Math.random() > 0.65 ? pick(AVATAR_FACIAL_HAIR_OPTIONS).id : 'none',
    blush: pick(AVATAR_BLUSH_OPTIONS).id,
    faceDetail: Math.random() > 0.6 ? pick(AVATAR_FACE_DETAIL_OPTIONS).id : 'none',
    outfitStyle: pick(AVATAR_OUTFIT_OPTIONS).id,
    outfitColor: pick(AVATAR_OUTFIT_COLORS),
    eyewear: Math.random() > 0.55 ? pick(AVATAR_EYEWEAR_OPTIONS).id : 'none',
    accessory: Math.random() > 0.55 ? pick(AVATAR_ACCESSORY_OPTIONS).id : 'none',
    pose: Math.random() > 0.35 ? pick(AVATAR_POSE_OPTIONS).id : 'chill',
    bgColor: backdrop.start,
    bgGradientEnd: backdrop.end,
  };
}

export function loadCustomAvatarConfig(userId: string): CustomAvatarConfig {
  try {
    const raw = localStorage.getItem(`gupshup_avatar_cfg_${userId}`);
    if (raw) {
      return normalizeAvatarConfig(JSON.parse(raw), userId);
    }
  } catch {
    // Ignore storage parse failures
  }
  return normalizeAvatarConfig(null, userId);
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

function closestPaletteHex(rgb: [number, number, number], palette: string[]): string {
  let best = palette[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const hex of palette) {
    const clean = hex.replace('#', '');
    const num = parseInt(clean, 16);
    const pr = (num >> 16) & 0xff;
    const pg = (num >> 8) & 0xff;
    const pb = num & 0xff;
    const d = (rgb[0] - pr) ** 2 + (rgb[1] - pg) ** 2 + (rgb[2] - pb) ** 2;
    if (d < bestDist) {
      bestDist = d;
      best = hex;
    }
  }
  return best;
}

/**
 * Pure client-side selfie palette sampler (Snap/Insta mirror style).
 * Samples center face region for skin tone, upper-head band for hair color,
 * and lower torso band for outfit color — zero paid vision API required.
 */
export function analyzeSelfiePaletteFromSource(
  source: HTMLImageElement | HTMLVideoElement
): { skinTone: string; hairColor: string; outfitColor: string } {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      skinTone: AVATAR_SKIN_TONES[3],
      hairColor: AVATAR_HAIR_COLORS[0],
      outfitColor: AVATAR_OUTFIT_COLORS[0],
    };
  }

  const sw = source instanceof HTMLVideoElement ? source.videoWidth || size : source.naturalWidth || size;
  const sh = source instanceof HTMLVideoElement ? source.videoHeight || size : source.naturalHeight || size;
  const side = Math.min(sw, sh);
  const sx = Math.max(0, (sw - side) / 2);
  const sy = Math.max(0, (sh - side) / 2);
  ctx.drawImage(source, sx, sy, side, side, 0, 0, size, size);

  const avgRegion = (rx: number, ry: number, rw: number, rh: number): [number, number, number] => {
    const data = ctx.getImageData(rx, ry, rw, rh).data;
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 100) continue;
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count++;
    }
    if (!count) return [180, 130, 100];
    return [r / count, g / count, b / count];
  };

  const skinRgb = avgRegion(34, 38, 28, 24);
  const hairRgb = avgRegion(30, 10, 36, 16);
  const outfitRgb = avgRegion(26, 76, 44, 16);

  return {
    skinTone: closestPaletteHex(skinRgb, AVATAR_SKIN_TONES),
    hairColor: closestPaletteHex(hairRgb, AVATAR_HAIR_COLORS),
    outfitColor: closestPaletteHex(outfitRgb, AVATAR_OUTFIT_COLORS),
  };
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

function drawHeadPathOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  shape: AvatarFaceShape
) {
  ctx.beginPath();
  if (shape === 'square' || shape === 'chiseled') {
    const topY = cy - ry * 0.96;
    const botY = cy + ry * (shape === 'chiseled' ? 1.02 : 0.96);
    ctx.moveTo(cx, topY);
    ctx.bezierCurveTo(cx + rx * 0.86, topY, cx + rx, cy - ry * 0.3, cx + rx * 0.96, cy + ry * 0.38);
    ctx.quadraticCurveTo(cx + rx * (shape === 'chiseled' ? 0.8 : 0.92), botY * 0.98, cx, botY);
    ctx.quadraticCurveTo(cx - rx * (shape === 'chiseled' ? 0.8 : 0.92), botY * 0.98, cx - rx * 0.96, cy + ry * 0.38);
    ctx.bezierCurveTo(cx - rx, cy - ry * 0.3, cx - rx * 0.86, topY, cx, topY);
  } else if (shape === 'heart' || shape === 'petite') {
    const topY = cy - ry * 0.96;
    const botY = cy + ry * (shape === 'petite' ? 0.9 : 1.0);
    const pr = shape === 'petite' ? 0.92 : 1.0;
    ctx.moveTo(cx, topY);
    ctx.bezierCurveTo(cx + rx * 0.92 * pr, topY, cx + rx * 1.05 * pr, cy - ry * 0.25, cx + rx * 0.84 * pr, cy + ry * 0.32);
    ctx.quadraticCurveTo(cx + rx * 0.42 * pr, botY * 0.96, cx, botY);
    ctx.quadraticCurveTo(cx - rx * 0.42 * pr, botY * 0.96, cx - rx * 0.84 * pr, cy + ry * 0.32);
    ctx.bezierCurveTo(cx - rx * 1.05 * pr, cy - ry * 0.25, cx - rx * 0.92 * pr, topY, cx, topY);
  } else if (shape === 'round') {
    ctx.ellipse(cx, cy, rx * 1.06, ry * 0.95, 0, 0, Math.PI * 2);
  } else if (shape === 'oblong') {
    ctx.ellipse(cx, cy, rx * 0.9, ry * 1.08, 0, 0, Math.PI * 2);
  } else if (shape === 'diamond') {
    const topY = cy - ry * 0.98;
    const botY = cy + ry;
    ctx.moveTo(cx, topY);
    ctx.bezierCurveTo(cx + rx * 0.72, topY + ry * 0.1, cx + rx * 1.05, cy - ry * 0.08, cx + rx * 0.98, cy + ry * 0.18);
    ctx.quadraticCurveTo(cx + rx * 0.46, botY * 0.95, cx, botY);
    ctx.quadraticCurveTo(cx - rx * 0.46, botY * 0.95, cx - rx * 0.98, cy + ry * 0.18);
    ctx.bezierCurveTo(cx - rx * 1.05, cy - ry * 0.08, cx - rx * 0.72, topY + ry * 0.1, cx, topY);
  } else {
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  }
  ctx.closePath();
}

export function drawVectorAvatarOnCanvas(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rawConfig: CustomAvatarConfig,
  preset: AvatarStickerPreset
) {
  const config = normalizeAvatarConfig(rawConfig);
  const skinDark = shadeHexColor(config.skinTone, -28);
  const skinMid = shadeHexColor(config.skinTone, -14);
  const hairDark = shadeHexColor(config.hairColor, -24);
  const hairLight =
    config.hairHighlight && config.hairHighlight !== 'none'
      ? config.hairHighlight
      : shadeHexColor(config.hairColor, 28);
  const outfitDark = shadeHexColor(config.outfitColor, -26);
  const outfitLight = shadeHexColor(config.outfitColor, 22);

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // Studio Backdrop
  const bgGrad = ctx.createRadialGradient(cx, cy - radius * 0.25, radius * 0.08, cx, cy, radius);
  bgGrad.addColorStop(0, config.bgColor);
  bgGrad.addColorStop(1, config.bgGradientEnd || '#09090b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // Soft studio rim glow
  const rimGrad = ctx.createRadialGradient(cx, cy - radius * 0.1, radius * 0.25, cx, cy, radius);
  rimGrad.addColorStop(0, 'rgba(255,255,255,0.14)');
  rimGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = rimGrad;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

  // Halo behind head
  if (config.accessory === 'halo') {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = radius * 0.065;
    ctx.shadowColor = '#facc15';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.ellipse(cx, cy - radius * 0.65, radius * 0.34, radius * 0.085, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Back hair layer
  ctx.fillStyle = hairDark;
  if (
    config.hairStyle === 'long' ||
    config.hairStyle === 'wavy' ||
    config.hairStyle === 'bangs_long' ||
    config.hairStyle === 'half_up' ||
    config.hairStyle === 'wolf_cut' ||
    config.hairStyle === 'shoulder_shag' ||
    config.hairStyle === 'mullet'
  ) {
    ctx.beginPath();
    ctx.ellipse(
      cx,
      cy + radius * 0.14,
      config.hairStyle === 'mullet' ? radius * 0.44 : radius * 0.52,
      config.hairStyle === 'long' || config.hairStyle === 'bangs_long' ? radius * 0.88 : radius * 0.68,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  } else if (config.hairStyle === 'afro') {
    ctx.beginPath();
    ctx.arc(cx, cy - radius * 0.08, radius * 0.56, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.hairStyle === 'bob') {
    ctx.beginPath();
    ctx.ellipse(cx, cy - radius * 0.02, radius * 0.5, radius * 0.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.hairStyle === 'ponytail') {
    ctx.beginPath();
    ctx.ellipse(cx + radius * 0.28, cy - radius * 0.2, radius * 0.18, radius * 0.45, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (
    config.hairStyle === 'braids' ||
    config.hairStyle === 'french_braids' ||
    config.hairStyle === 'dreads'
  ) {
    [-1, 1].forEach((side) => {
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(cx + side * radius * 0.38, cy + radius * (0.14 + i * 0.16), radius * 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  } else if (config.hairStyle === 'hijab') {
    ctx.fillStyle = config.outfitColor;
    ctx.beginPath();
    ctx.ellipse(cx, cy + radius * 0.02, radius * 0.5, radius * 0.62, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shoulders & Outfit
  const outGrad = ctx.createLinearGradient(cx, cy + radius * 0.45, cx, cy + radius);
  outGrad.addColorStop(0, outfitLight);
  outGrad.addColorStop(0.5, config.outfitColor);
  outGrad.addColorStop(1, outfitDark);
  ctx.fillStyle = outGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 0.92, radius * 0.72, radius * 0.48, 0, Math.PI, 0, false);
  ctx.lineTo(cx + radius * 0.72, cy + radius);
  ctx.lineTo(cx - radius * 0.72, cy + radius);
  ctx.closePath();
  ctx.fill();

  // Tailored Outfit Details
  if (config.outfitStyle === 'hoodie') {
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.14, cy + radius * 0.52);
    ctx.lineTo(cx + radius * 0.14, cy + radius * 0.52);
    ctx.lineTo(cx + radius * 0.1, cy + radius * 0.98);
    ctx.lineTo(cx - radius * 0.1, cy + radius * 0.98);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.78)';
    ctx.lineWidth = Math.max(2, radius * 0.026);
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.12, cy + radius * 0.64);
    ctx.lineTo(cx - radius * 0.12, cy + radius * 0.88);
    ctx.moveTo(cx + radius * 0.12, cy + radius * 0.64);
    ctx.lineTo(cx + radius * 0.12, cy + radius * 0.88);
    ctx.stroke();
  } else if (config.outfitStyle === 'kurta') {
    ctx.fillStyle = outfitDark;
    drawRoundedRectPath(ctx, cx - radius * 0.055, cy + radius * 0.52, radius * 0.11, radius * 0.36, 4);
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    [0.62, 0.72, 0.82].forEach((by) => {
      ctx.beginPath();
      ctx.arc(cx, cy + radius * by, radius * 0.018, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (config.outfitStyle === 'sherwani') {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = Math.max(2, radius * 0.03);
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.12, cy + radius * 0.5);
    ctx.lineTo(cx + radius * 0.06, cy + radius * 0.68);
    ctx.lineTo(cx + radius * 0.06, cy + radius * 0.98);
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(cx + radius * 0.24, cy + radius * 0.68, radius * 0.034, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.outfitStyle === 'nehru_vest') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.18, cy + radius * 0.52);
    ctx.lineTo(cx + radius * 0.18, cy + radius * 0.52);
    ctx.lineTo(cx + radius * 0.11, cy + radius * 0.98);
    ctx.lineTo(cx - radius * 0.11, cy + radius * 0.98);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx + radius * 0.22, cy + radius * 0.72, radius * 0.032, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.outfitStyle === 'blazer' || config.outfitStyle === 'trench') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.16, cy + radius * 0.52);
    ctx.lineTo(cx + radius * 0.16, cy + radius * 0.52);
    ctx.lineTo(cx, cy + radius * 0.95);
    ctx.closePath();
    ctx.fill();
    if (config.outfitStyle === 'blazer') {
      ctx.fillStyle = '#e11d48';
      ctx.fillRect(cx - radius * 0.03, cy + radius * 0.55, radius * 0.06, radius * 0.34);
    } else {
      ctx.fillStyle = '#18181b';
      [-0.14, 0.14].forEach((bx) => {
        ctx.beginPath();
        ctx.arc(cx + radius * bx, cy + radius * 0.76, radius * 0.025, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (config.outfitStyle === 'track_jacket') {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(2, radius * 0.032);
    ctx.beginPath();
    ctx.moveTo(cx, cy + radius * 0.5);
    ctx.lineTo(cx, cy + radius * 0.98);
    ctx.moveTo(cx - radius * 0.48, cy + radius * 0.62);
    ctx.lineTo(cx - radius * 0.65, cy + radius * 0.95);
    ctx.moveTo(cx + radius * 0.48, cy + radius * 0.62);
    ctx.lineTo(cx + radius * 0.65, cy + radius * 0.95);
    ctx.stroke();
  } else if (config.outfitStyle === 'jersey') {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(2, radius * 0.04);
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.18, cy + radius * 0.52);
    ctx.lineTo(cx, cy + radius * 0.7);
    ctx.lineTo(cx + radius * 0.18, cy + radius * 0.52);
    ctx.stroke();
  } else if (config.outfitStyle === 'turtleneck') {
    ctx.fillStyle = outfitDark;
    drawRoundedRectPath(ctx, cx - radius * 0.15, cy + radius * 0.44, radius * 0.3, radius * 0.14, 6);
    ctx.fill();
  } else if (config.outfitStyle === 'saree_drape') {
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.44, cy + radius * 0.62);
    ctx.lineTo(cx + radius * 0.42, cy + radius * 0.98);
    ctx.lineTo(cx + radius * 0.24, cy + radius * 0.98);
    ctx.lineTo(cx - radius * 0.52, cy + radius * 0.72);
    ctx.closePath();
    ctx.fill();
  } else if (config.outfitStyle === 'puffer') {
    ctx.strokeStyle = outfitDark;
    ctx.lineWidth = Math.max(2, radius * 0.03);
    [0.64, 0.8].forEach((py) => {
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.6, cy + radius * py);
      ctx.lineTo(cx + radius * 0.6, cy + radius * py);
      ctx.stroke();
    });
  } else if (
    config.outfitStyle === 'jacket' ||
    config.outfitStyle === 'varsity' ||
    config.outfitStyle === 'leather_jacket' ||
    config.outfitStyle === 'flannel'
  ) {
    ctx.fillStyle = config.outfitStyle === 'leather_jacket' ? '#27272a' : '#f4f4f5';
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.14, cy + radius * 0.52);
    ctx.lineTo(cx + radius * 0.14, cy + radius * 0.52);
    ctx.lineTo(cx + radius * 0.09, cy + radius * 0.98);
    ctx.lineTo(cx - radius * 0.09, cy + radius * 0.98);
    ctx.closePath();
    ctx.fill();
  }

  // Neck + Chin shadow
  ctx.fillStyle = config.skinTone;
  ctx.fillRect(cx - radius * 0.14, cy + radius * 0.32, radius * 0.28, radius * 0.28);
  ctx.fillStyle = skinDark;
  ctx.beginPath();
  ctx.ellipse(cx, cy + radius * 0.39, radius * 0.15, radius * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ears + Gold Hoops
  if (config.hairStyle !== 'hijab') {
    ctx.fillStyle = config.skinTone;
    [-1, 1].forEach((side) => {
      const ex = cx + side * radius * 0.4;
      const ey = cy + radius * 0.01;
      ctx.beginPath();
      ctx.ellipse(ex, ey, radius * 0.085, radius * 0.125, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = skinMid;
      ctx.beginPath();
      ctx.ellipse(ex - side * radius * 0.015, ey, radius * 0.04, radius * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = config.skinTone;

      if (config.accessory === 'earrings') {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = Math.max(2, radius * 0.025);
        ctx.beginPath();
        ctx.arc(ex, ey + radius * 0.13, radius * 0.055, 0, Math.PI * 2);
        ctx.stroke();
      }
    });
  }

  // Head with subtle skin shading
  const headGrad = ctx.createRadialGradient(cx - radius * 0.08, cy - radius * 0.14, radius * 0.05, cx, cy, radius * 0.5);
  headGrad.addColorStop(0, shadeHexColor(config.skinTone, 10));
  headGrad.addColorStop(0.75, config.skinTone);
  headGrad.addColorStop(1, skinMid);
  ctx.fillStyle = headGrad;
  drawHeadPathOnCanvas(ctx, cx, cy - radius * 0.02, radius * 0.39, radius * 0.45, config.faceShape);
  ctx.fill();

  // Cheek Blush
  if (config.blush !== 'none') {
    ctx.fillStyle =
      config.blush === 'rosy'
        ? 'rgba(244, 114, 182, 0.36)'
        : config.blush === 'peach'
        ? 'rgba(251, 146, 60, 0.28)'
        : config.blush === 'sunkissed' || config.blush === 'sunburn_nose'
        ? 'rgba(249, 115, 22, 0.28)'
        : config.blush === 'berry'
        ? 'rgba(190, 24, 93, 0.28)'
        : config.blush === 'bronze_contour'
        ? 'rgba(146, 64, 14, 0.24)'
        : 'rgba(244, 114, 182, 0.2)';
    ctx.beginPath();
    ctx.ellipse(cx - radius * 0.21, cy + radius * 0.085, radius * 0.095, radius * 0.052, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + radius * 0.21, cy + radius * 0.085, radius * 0.095, radius * 0.052, 0, 0, Math.PI * 2);
    if (config.blush === 'sunburn_nose') {
      ctx.ellipse(cx, cy + radius * 0.06, radius * 0.14, radius * 0.04, 0, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  // Face details
  if (config.faceDetail === 'freckles') {
    ctx.fillStyle = skinDark;
    [
      [-0.22, 0.06], [-0.17, 0.08], [-0.25, 0.09],
      [0.22, 0.06], [0.17, 0.08], [0.25, 0.09],
    ].forEach(([dx, dy]) => {
      ctx.beginPath();
      ctx.arc(cx + radius * dx, cy + radius * dy, radius * 0.013, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (config.faceDetail === 'beauty_mark') {
    ctx.fillStyle = '#3f2214';
    ctx.beginPath();
    ctx.arc(cx + radius * 0.16, cy + radius * 0.12, radius * 0.018, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.faceDetail === 'dimples') {
    ctx.strokeStyle = skinDark;
    ctx.lineWidth = Math.max(1.5, radius * 0.016);
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.arc(cx + side * radius * 0.19, cy + radius * 0.2, radius * 0.032, side < 0 ? 0.6 : 2.1, side < 0 ? 2.5 : 4.2);
      ctx.stroke();
    });
  } else if (config.faceDetail === 'bindi' || config.faceDetail === 'gold_bindi') {
    ctx.fillStyle = config.faceDetail === 'gold_bindi' ? '#fbbf24' : '#dc2626';
    ctx.beginPath();
    ctx.arc(cx, cy - radius * 0.16, radius * 0.028, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.faceDetail === 'nose_stud') {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(cx + radius * 0.06, cy + radius * 0.09, radius * 0.018, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.faceDetail === 'bandaid') {
    ctx.save();
    ctx.translate(cx - radius * 0.19, cy + radius * 0.08);
    ctx.rotate(-0.2);
    ctx.fillStyle = '#fde68a';
    drawRoundedRectPath(ctx, -radius * 0.07, -radius * 0.03, radius * 0.14, radius * 0.06, 3);
    ctx.fill();
    ctx.restore();
  } else if (config.faceDetail === 'hearts' || config.faceDetail === 'stars') {
    ctx.fillStyle = config.faceDetail === 'stars' ? '#facc15' : '#f43f5e';
    [-0.22, 0.22].forEach((side) => {
      ctx.beginPath();
      ctx.arc(cx + radius * side, cy + radius * 0.09, radius * 0.028, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (config.faceDetail === 'tear_drop') {
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx + radius * 0.19, cy + radius * 0.05, radius * 0.022, 0, Math.PI * 2);
    ctx.fill();
  } else if (config.faceDetail === 'lightning') {
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(cx + radius * 0.22, cy + radius * 0.04);
    ctx.lineTo(cx + radius * 0.18, cy + radius * 0.1);
    ctx.lineTo(cx + radius * 0.23, cy + radius * 0.1);
    ctx.lineTo(cx + radius * 0.19, cy + radius * 0.16);
    ctx.lineTo(cx + radius * 0.26, cy + radius * 0.08);
    ctx.lineTo(cx + radius * 0.21, cy + radius * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (config.faceDetail === 'anime_blush') {
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = Math.max(1.5, radius * 0.018);
    [-0.22, 0.18].forEach((bx) => {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + radius * (bx + i * 0.03), cy + radius * 0.06);
        ctx.lineTo(cx + radius * (bx + i * 0.03 - 0.015), cy + radius * 0.11);
        ctx.stroke();
      }
    });
  } else if (config.faceDetail === 'scar') {
    ctx.strokeStyle = skinDark;
    ctx.lineWidth = Math.max(1.6, radius * 0.02);
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.21, cy - radius * 0.19);
    ctx.lineTo(cx - radius * 0.14, cy - radius * 0.07);
    ctx.stroke();
  }

  // Facial Hair
  if (config.facialHair !== 'none') {
    ctx.fillStyle = config.facialHair === 'stubble' ? `${hairDark}55` : `${hairDark}cc`;
    if (
      config.facialHair === 'full_beard' ||
      config.facialHair === 'boxed_beard' ||
      config.facialHair === 'lumberjack' ||
      config.facialHair === 'stubble'
    ) {
      ctx.beginPath();
      ctx.ellipse(
        cx,
        cy + radius * (config.facialHair === 'lumberjack' ? 0.29 : 0.25),
        radius * 0.34,
        radius * (config.facialHair === 'lumberjack' ? 0.28 : 0.22),
        0,
        0,
        Math.PI,
        false
      );
      ctx.quadraticCurveTo(cx - radius * 0.28, cy + radius * 0.14, cx, cy + radius * 0.16);
      ctx.quadraticCurveTo(cx + radius * 0.28, cy + radius * 0.14, cx + radius * 0.34, cy + radius * 0.25);
      ctx.fill();
    } else if (config.facialHair === 'chin_strap') {
      ctx.strokeStyle = hairDark;
      ctx.lineWidth = Math.max(3, radius * 0.055);
      ctx.beginPath();
      ctx.arc(cx, cy + radius * 0.12, radius * 0.34, 0.14 * Math.PI, 0.86 * Math.PI, false);
      ctx.stroke();
    } else if (config.facialHair === 'soul_patch') {
      ctx.beginPath();
      ctx.ellipse(cx, cy + radius * 0.29, radius * 0.045, radius * 0.06, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (config.facialHair === 'goatee' || config.facialHair === 'anchor') {
      ctx.beginPath();
      ctx.ellipse(cx, cy + radius * 0.32, radius * (config.facialHair === 'anchor' ? 0.16 : 0.13), radius * 0.12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (
      config.facialHair === 'moustache' ||
      config.facialHair === 'handlebar' ||
      config.facialHair === 'walrus' ||
      config.facialHair === 'goatee' ||
      config.facialHair === 'anchor' ||
      config.facialHair === 'full_beard' ||
      config.facialHair === 'boxed_beard' ||
      config.facialHair === 'lumberjack'
    ) {
      ctx.fillStyle = hairDark;
      ctx.beginPath();
      ctx.moveTo(cx, cy + radius * 0.14);
      ctx.quadraticCurveTo(
        cx - radius * 0.11,
        cy + radius * 0.12,
        cx - radius * (config.facialHair === 'handlebar' || config.facialHair === 'walrus' ? 0.22 : 0.16),
        cy + radius * (config.facialHair === 'handlebar' ? 0.14 : config.facialHair === 'walrus' ? 0.23 : 0.19)
      );
      ctx.quadraticCurveTo(cx - radius * 0.06, cy + radius * 0.17, cx, cy + radius * 0.17);
      ctx.quadraticCurveTo(
        cx + radius * 0.06,
        cy + radius * 0.17,
        cx + radius * (config.facialHair === 'handlebar' || config.facialHair === 'walrus' ? 0.22 : 0.16),
        cy + radius * (config.facialHair === 'handlebar' ? 0.14 : config.facialHair === 'walrus' ? 0.23 : 0.19)
      );
      ctx.quadraticCurveTo(cx + radius * 0.11, cy + radius * 0.12, cx, cy + radius * 0.14);
      ctx.fill();
    }
  }

  // Eyes & Eyebrows
  const eyeY = cy - radius * 0.04;
  const eyeOffset = radius * 0.16;
  ctx.strokeStyle = hairDark;
  ctx.lineWidth = Math.max(2, radius * 0.032);
  ctx.lineCap = 'round';
  [-1, 1].forEach((side) => {
    const bx = cx + side * eyeOffset;
    const by = eyeY - radius * 0.11;
    ctx.beginPath();
    if (config.eyebrowStyle === 'arched') {
      ctx.moveTo(bx - radius * 0.08, by + radius * 0.015);
      ctx.quadraticCurveTo(bx, by - radius * 0.035, bx + radius * 0.08, by + radius * 0.015);
    } else {
      ctx.moveTo(bx - radius * 0.075, by + radius * 0.008);
      ctx.quadraticCurveTo(bx, by - radius * 0.016, bx + radius * 0.075, by + radius * 0.008);
    }
    ctx.stroke();
  });

  // Eyes expression
  const exprEye = preset.eyeStyle;
  ctx.strokeStyle = '#18181b';
  ctx.fillStyle = '#18181b';
  if (exprEye === 'heart') {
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
  } else if (exprEye === 'laugh' || exprEye === 'soft') {
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.arc(cx + side * eyeOffset, eyeY + radius * 0.02, radius * 0.075, Math.PI, 0, false);
      ctx.stroke();
    });
  } else if (exprEye === 'sleepy') {
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.arc(cx + side * eyeOffset, eyeY, radius * 0.075, 0, Math.PI, false);
      ctx.stroke();
    });
  } else if (exprEye === 'wink') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx - eyeOffset, eyeY, radius * 0.075, radius * 0.058, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = config.eyeColor;
    ctx.beginPath();
    ctx.arc(cx - eyeOffset, eyeY, radius * 0.044, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#09090b';
    ctx.beginPath();
    ctx.arc(cx - eyeOffset, eyeY, radius * 0.022, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx - eyeOffset - 1.5, eyeY - 1.5, radius * 0.015, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx + eyeOffset, eyeY + radius * 0.02, radius * 0.075, Math.PI, 0, false);
    ctx.stroke();
  } else {
    const rScale = exprEye === 'shock' ? 1.25 : 1;
    [-1, 1].forEach((side) => {
      const ex = cx + side * eyeOffset;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, radius * 0.078 * rScale, radius * 0.058 * rScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = config.eyeColor;
      ctx.beginPath();
      ctx.arc(ex, eyeY, radius * 0.042, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(ex, eyeY, radius * 0.022, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - radius * 0.016, eyeY - radius * 0.016, radius * 0.014, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // Nose shading
  ctx.strokeStyle = skinDark;
  ctx.lineWidth = Math.max(1.8, radius * 0.024);
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius * 0.01);
  ctx.quadraticCurveTo(cx + radius * 0.035, cy + radius * 0.085, cx - radius * 0.02, cy + radius * 0.1);
  ctx.stroke();

  // Mouth
  const mouthY = cy + radius * 0.21;
  const mouthStyle = preset.mouthStyle === 'default' ? config.mouthDefault : preset.mouthStyle;
  ctx.strokeStyle = '#18181b';
  if (mouthStyle === 'grin' || mouthStyle === 'laugh' || mouthStyle === 'tongue' || mouthStyle === 'wide_smile') {
    ctx.fillStyle = '#881337';
    ctx.beginPath();
    ctx.arc(cx, mouthY - radius * 0.025, radius * (mouthStyle === 'wide_smile' ? 0.16 : 0.13), 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - radius * 0.1, mouthY - radius * 0.025, radius * 0.2, radius * 0.045);
    if (mouthStyle === 'tongue') {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(cx, mouthY + radius * 0.08, radius * 0.06, radius * 0.075, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mouthStyle === 'vamp_fangs') {
    ctx.fillStyle = '#881337';
    ctx.beginPath();
    ctx.arc(cx, mouthY - radius * 0.02, radius * 0.12, 0, Math.PI, false);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.07, mouthY - radius * 0.02);
    ctx.lineTo(cx - radius * 0.05, mouthY + radius * 0.055);
    ctx.lineTo(cx - radius * 0.03, mouthY - radius * 0.02);
    ctx.moveTo(cx + radius * 0.03, mouthY - radius * 0.02);
    ctx.lineTo(cx + radius * 0.05, mouthY + radius * 0.055);
    ctx.lineTo(cx + radius * 0.07, mouthY - radius * 0.02);
    ctx.fill();
  } else if (mouthStyle === 'cat_mouth' || mouthStyle === 'cat') {
    ctx.strokeStyle = config.lipColor;
    ctx.lineWidth = Math.max(2, radius * 0.032);
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.1, mouthY);
    ctx.quadraticCurveTo(cx - radius * 0.05, mouthY + radius * 0.045, cx, mouthY);
    ctx.quadraticCurveTo(cx + radius * 0.05, mouthY + radius * 0.045, cx + radius * 0.1, mouthY);
    ctx.stroke();
  } else if (mouthStyle === 'o' || mouthStyle === 'kiss' || mouthStyle === 'whistle') {
    ctx.fillStyle = mouthStyle === 'kiss' ? config.lipColor : '#9f1239';
    ctx.beginPath();
    ctx.ellipse(cx, mouthY + radius * 0.01, radius * (mouthStyle === 'whistle' ? 0.04 : 0.055), radius * (mouthStyle === 'whistle' ? 0.045 : 0.068), 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mouthStyle === 'smirk') {
    ctx.strokeStyle = config.lipColor;
    ctx.lineWidth = Math.max(2.2, radius * 0.034);
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.08, mouthY + radius * 0.015);
    ctx.quadraticCurveTo(cx + radius * 0.06, mouthY + radius * 0.045, cx + radius * 0.12, mouthY - radius * 0.035);
    ctx.stroke();
  } else {
    ctx.strokeStyle = config.lipColor;
    ctx.lineWidth = Math.max(2.2, radius * 0.036);
    ctx.beginPath();
    ctx.arc(cx, mouthY - radius * 0.02, radius * 0.11, 0.16 * Math.PI, 0.84 * Math.PI, false);
    ctx.stroke();
  }

  // Front Hair / Turban / Hijab
  ctx.fillStyle = config.hairColor;
  if (config.hairStyle === 'turban') {
    ctx.fillStyle = config.outfitColor;
    ctx.beginPath();
    ctx.ellipse(cx, cy - radius * 0.36, radius * 0.44, radius * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = outfitDark;
    ctx.lineWidth = radius * 0.03;
    ctx.beginPath();
    ctx.moveTo(cx - radius * 0.36, cy - radius * 0.28);
    ctx.quadraticCurveTo(cx, cy - radius * 0.42, cx + radius * 0.36, cy - radius * 0.28);
    ctx.stroke();
  } else if (config.hairStyle === 'hijab') {
    ctx.strokeStyle = config.outfitColor;
    ctx.lineWidth = radius * 0.14;
    ctx.beginPath();
    ctx.ellipse(cx, cy - radius * 0.03, radius * 0.41, radius * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (config.hairStyle === 'curly' || config.hairStyle === 'afro') {
    const scale = config.hairStyle === 'afro' ? 1.24 : 1.0;
    const puffs = [
      [-0.28 * scale, -0.34 * scale, 0.17 * scale],
      [-0.1 * scale, -0.44 * scale, 0.19 * scale],
      [0.12 * scale, -0.44 * scale, 0.19 * scale],
      [0.29 * scale, -0.33 * scale, 0.17 * scale],
      [-0.36 * scale, -0.19 * scale, 0.13 * scale],
      [0.36 * scale, -0.19 * scale, 0.13 * scale],
    ];
    puffs.forEach(([px, py, pr]) => {
      ctx.beginPath();
      ctx.arc(cx + radius * px, cy + radius * py, radius * pr, 0, Math.PI * 2);
      ctx.fill();
    });
  } else if (config.hairStyle === 'spiky' || config.hairStyle === 'mohawk') {
    ctx.beginPath();
    if (config.hairStyle === 'mohawk') {
      ctx.moveTo(cx - radius * 0.14, cy - radius * 0.22);
      ctx.lineTo(cx - radius * 0.12, cy - radius * 0.64);
      ctx.lineTo(cx, cy - radius * 0.52);
      ctx.lineTo(cx + radius * 0.12, cy - radius * 0.64);
      ctx.lineTo(cx + radius * 0.14, cy - radius * 0.22);
    } else {
      ctx.moveTo(cx - radius * 0.4, cy - radius * 0.18);
      ctx.lineTo(cx - radius * 0.3, cy - radius * 0.52);
      ctx.lineTo(cx - radius * 0.12, cy - radius * 0.36);
      ctx.lineTo(cx, cy - radius * 0.58);
      ctx.lineTo(cx + radius * 0.14, cy - radius * 0.36);
      ctx.lineTo(cx + radius * 0.32, cy - radius * 0.52);
      ctx.lineTo(cx + radius * 0.4, cy - radius * 0.18);
    }
    ctx.quadraticCurveTo(cx, cy - radius * 0.32, cx - radius * 0.14, cy - radius * 0.22);
    ctx.fill();
  } else if (config.hairStyle === 'curtain') {
    ctx.beginPath();
    ctx.ellipse(cx, cy - radius * 0.33, radius * 0.42, radius * 0.22, 0, Math.PI, 0);
    ctx.quadraticCurveTo(cx + radius * 0.05, cy - radius * 0.12, cx - radius * 0.42, cy - radius * 0.14);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx, cy - radius * 0.44);
    ctx.quadraticCurveTo(cx + radius * 0.28, cy - radius * 0.32, cx + radius * 0.42, cy - radius * 0.14);
    ctx.lineTo(cx + radius * 0.42, cy - radius * 0.28);
    ctx.closePath();
    ctx.fill();
  } else {
    if (config.hairStyle === 'bun' || config.hairStyle === 'half_up') {
      ctx.beginPath();
      ctx.arc(cx, cy - radius * 0.55, radius * (config.hairStyle === 'half_up' ? 0.16 : 0.19), 0, Math.PI * 2);
      ctx.fill();
    } else if (config.hairStyle === 'twin_buns') {
      ctx.beginPath();
      ctx.arc(cx - radius * 0.31, cy - radius * 0.48, radius * 0.15, 0, Math.PI * 2);
      ctx.arc(cx + radius * 0.31, cy - radius * 0.48, radius * 0.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(cx, cy - radius * 0.32, radius * 0.41, radius * 0.23, 0, Math.PI, 0);
    if (config.hairStyle === 'bangs_long') {
      ctx.lineTo(cx + radius * 0.4, cy - radius * 0.18);
      ctx.lineTo(cx - radius * 0.4, cy - radius * 0.18);
    } else {
      ctx.quadraticCurveTo(cx + radius * 0.18, cy - radius * 0.16, cx - radius * 0.41, cy - radius * 0.24);
    }
    ctx.fill();

    // Subtle gloss highlight
    ctx.strokeStyle = hairLight;
    ctx.lineWidth = Math.max(2, radius * 0.024);
    ctx.beginPath();
    ctx.arc(cx, cy - radius * 0.29, radius * 0.28, Math.PI * 1.15, Math.PI * 1.65);
    ctx.stroke();
  }

  // Eyewear
  if (config.eyewear !== 'none') {
    const isShades =
      config.eyewear === 'shades' ||
      config.eyewear === 'aviator' ||
      config.eyewear === 'wayfarer' ||
      config.eyewear === 'cat_eye' ||
      config.eyewear === 'heart_shades';
    ctx.strokeStyle =
      config.eyewear === 'visor' || config.eyewear === 'cyber_goggles'
        ? '#22d3ee'
        : config.eyewear === 'aviator' || config.eyewear === 'monocle' || config.eyewear === 'tinted_amber'
        ? '#fbbf24'
        : config.eyewear === 'heart_shades'
        ? '#f43f5e'
        : config.eyewear === 'rimless'
        ? '#e4e4e7'
        : '#18181b';
    ctx.lineWidth = config.eyewear === 'rimless' ? radius * 0.016 : radius * 0.03;
    ctx.fillStyle =
      config.eyewear === 'visor' || config.eyewear === 'cyber_goggles'
        ? 'rgba(34, 211, 238, 0.35)'
        : config.eyewear === 'tinted_amber'
        ? 'rgba(245, 158, 11, 0.45)'
        : config.eyewear === 'heart_shades'
        ? 'rgba(225, 29, 72, 0.78)'
        : isShades
        ? 'rgba(9, 9, 11, 0.92)'
        : 'rgba(255, 255, 255, 0.12)';
    if (config.eyewear === 'visor' || config.eyewear === 'cyber_goggles') {
      drawRoundedRectPath(ctx, cx - radius * 0.33, eyeY - radius * 0.09, radius * 0.66, radius * 0.18, radius * 0.06);
      ctx.fill();
      ctx.stroke();
    } else if (config.eyewear === 'monocle') {
      ctx.beginPath();
      ctx.arc(cx + eyeOffset, eyeY, radius * 0.105, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      [-1, 1].forEach((side) => {
        const lx = cx + side * eyeOffset - radius * 0.12;
        if (config.eyewear === 'round_specs') {
          ctx.beginPath();
          ctx.arc(cx + side * eyeOffset, eyeY, radius * 0.105, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          drawRoundedRectPath(ctx, lx, eyeY - radius * 0.08, radius * 0.24, radius * 0.16, radius * 0.05);
          ctx.fill();
          ctx.stroke();
        }
      });
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.04, eyeY - radius * 0.01);
      ctx.lineTo(cx + radius * 0.04, eyeY - radius * 0.01);
      ctx.stroke();
    }
  }

  // Accessories (Headwear)
  if (config.accessory === 'headphones') {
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
  } else if (config.accessory === 'crown' || config.accessory === 'tiara') {
    ctx.fillStyle = config.accessory === 'tiara' ? '#e2e8f0' : '#facc15';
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
  } else if (config.accessory === 'beanie' || config.accessory === 'beret') {
    ctx.fillStyle = config.accessory === 'beret' ? '#be123c' : '#f43f5e';
    ctx.beginPath();
    ctx.ellipse(cx + (config.accessory === 'beret' ? radius * 0.06 : 0), cy - radius * 0.36, radius * 0.46, radius * 0.24, 0, Math.PI, 0);
    ctx.fill();
    if (config.accessory === 'beanie') {
      drawRoundedRectPath(ctx, cx - radius * 0.42, cy - radius * 0.38, radius * 0.84, radius * 0.12, 8);
      ctx.fillStyle = '#be123c';
      ctx.fill();
    }
  } else if (config.accessory === 'cap' || config.accessory === 'bucket_hat' || config.accessory === 'cowboy') {
    ctx.fillStyle =
      config.accessory === 'cowboy' ? '#78350f' : config.accessory === 'bucket_hat' ? '#0ea5e9' : '#2563eb';
    ctx.beginPath();
    ctx.ellipse(cx, cy - radius * 0.35, radius * 0.42, radius * 0.23, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle =
      config.accessory === 'cowboy' ? '#451a03' : config.accessory === 'bucket_hat' ? '#0284c7' : '#1d4ed8';
    drawRoundedRectPath(
      ctx,
      cx - radius * (config.accessory === 'cap' ? 0.42 : 0.56),
      cy - radius * 0.34,
      radius * (config.accessory === 'cap' ? 0.92 : 1.12),
      radius * 0.09,
      6
    );
    ctx.fill();
  } else if (config.accessory === 'bandana' || config.accessory === 'headband') {
    ctx.fillStyle = config.accessory === 'headband' ? '#f43f5e' : config.outfitColor;
    drawRoundedRectPath(ctx, cx - radius * 0.39, cy - radius * 0.28, radius * 0.78, radius * 0.09, 6);
    ctx.fill();
  } else if (config.accessory === 'cat_ears' || config.accessory === 'devil_horns') {
    ctx.fillStyle = config.accessory === 'devil_horns' ? '#dc2626' : '#f472b6';
    [-1, 1].forEach((side) => {
      ctx.beginPath();
      ctx.moveTo(cx + side * radius * 0.18, cy - radius * 0.38);
      ctx.lineTo(cx + side * radius * 0.32, cy - radius * 0.62);
      ctx.lineTo(cx + side * radius * 0.38, cy - radius * 0.34);
      ctx.closePath();
      ctx.fill();
    });
  } else if (config.accessory === 'flower') {
    const fx = cx + radius * 0.32;
    const fy = cy - radius * 0.24;
    ctx.fillStyle = '#f472b6';
    for (let a = 0; a < 5; a++) {
      const ang = (a / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(fx + Math.cos(ang) * radius * 0.055, fy + Math.sin(ang) * radius * 0.055, radius * 0.04, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(fx, fy, radius * 0.032, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive Pose Arms & Hands
  const activePose = preset.pose || config.pose || 'chill';
  if (activePose !== 'chill') {
    const sleeveCol =
      config.outfitStyle === 'tank'
        ? config.skinTone
        : config.outfitStyle === 'varsity' || config.outfitStyle === 'nehru_vest'
        ? '#f8fafc'
        : config.outfitColor;
    ctx.lineCap = 'round';
    ctx.strokeStyle = sleeveCol;
    ctx.lineWidth = radius * 0.16;

    if (activePose === 'wave') {
      ctx.beginPath();
      ctx.moveTo(cx + radius * 0.52, cy + radius * 0.78);
      ctx.quadraticCurveTo(cx + radius * 0.72, cy + radius * 0.52, cx + radius * 0.68, cy + radius * 0.3);
      ctx.stroke();
      ctx.fillStyle = config.skinTone;
      ctx.beginPath();
      ctx.arc(cx + radius * 0.68, cy + radius * 0.22, radius * 0.11, 0, Math.PI * 2);
      ctx.fill();
    } else if (activePose === 'peace') {
      ctx.beginPath();
      ctx.moveTo(cx + radius * 0.48, cy + radius * 0.82);
      ctx.quadraticCurveTo(cx + radius * 0.62, cy + radius * 0.58, cx + radius * 0.5, cy + radius * 0.38);
      ctx.stroke();
      ctx.strokeStyle = config.skinTone;
      ctx.lineWidth = radius * 0.045;
      ctx.beginPath();
      ctx.moveTo(cx + radius * 0.48, cy + radius * 0.3);
      ctx.lineTo(cx + radius * 0.42, cy + radius * 0.14);
      ctx.moveTo(cx + radius * 0.52, cy + radius * 0.3);
      ctx.lineTo(cx + radius * 0.58, cy + radius * 0.14);
      ctx.stroke();
      ctx.fillStyle = config.skinTone;
      ctx.beginPath();
      ctx.arc(cx + radius * 0.5, cy + radius * 0.32, radius * 0.095, 0, Math.PI * 2);
      ctx.fill();
    } else if (activePose === 'thumbs_up') {
      ctx.beginPath();
      ctx.moveTo(cx + radius * 0.46, cy + radius * 0.86);
      ctx.quadraticCurveTo(cx + radius * 0.6, cy + radius * 0.7, cx + radius * 0.52, cy + radius * 0.5);
      ctx.stroke();
      ctx.fillStyle = config.skinTone;
      ctx.beginPath();
      ctx.arc(cx + radius * 0.52, cy + radius * 0.46, radius * 0.1, 0, Math.PI * 2);
      ctx.fill();
      drawRoundedRectPath(ctx, cx + radius * 0.46, cy + radius * 0.28, radius * 0.06, radius * 0.16, 4);
      ctx.fill();
    } else if (activePose === 'heart_hands') {
      ctx.beginPath();
      ctx.moveTo(cx - radius * 0.52, cy + radius * 0.84);
      ctx.quadraticCurveTo(cx - radius * 0.32, cy + radius * 0.62, cx - radius * 0.15, cy + radius * 0.55);
      ctx.moveTo(cx + radius * 0.52, cy + radius * 0.84);
      ctx.quadraticCurveTo(cx + radius * 0.32, cy + radius * 0.62, cx + radius * 0.15, cy + radius * 0.55);
      ctx.stroke();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.arc(cx - radius * 0.07, cy + radius * 0.42, radius * 0.08, 0, Math.PI * 2);
      ctx.arc(cx + radius * 0.07, cy + radius * 0.42, radius * 0.08, 0, Math.PI * 2);
      ctx.moveTo(cx - radius * 0.145, cy + radius * 0.44);
      ctx.lineTo(cx, cy + radius * 0.58);
      ctx.lineTo(cx + radius * 0.145, cy + radius * 0.44);
      ctx.fill();
    } else if (activePose === 'shrug' || activePose === 'flex' || activePose === 'party') {
      const targetY = activePose === 'party' ? 0.18 : 0.44;
      [-1, 1].forEach((side) => {
        ctx.strokeStyle = sleeveCol;
        ctx.lineWidth = radius * 0.15;
        ctx.beginPath();
        ctx.moveTo(cx + side * radius * 0.58, cy + radius * 0.84);
        ctx.quadraticCurveTo(cx + side * radius * 0.74, cy + radius * 0.54, cx + side * radius * 0.66, cy + radius * targetY);
        ctx.stroke();
        ctx.fillStyle = config.skinTone;
        ctx.beginPath();
        ctx.arc(cx + side * radius * 0.66, cy + radius * (targetY - 0.05), radius * 0.095, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (activePose === 'selfie') {
      ctx.beginPath();
      ctx.moveTo(cx + radius * 0.52, cy + radius * 0.84);
      ctx.quadraticCurveTo(cx + radius * 0.66, cy + radius * 0.62, cx + radius * 0.56, cy + radius * 0.42);
      ctx.stroke();
      ctx.fillStyle = '#18181b';
      drawRoundedRectPath(ctx, cx + radius * 0.45, cy + radius * 0.12, radius * 0.22, radius * 0.36, 5);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      drawRoundedRectPath(ctx, cx + radius * 0.48, cy + radius * 0.16, radius * 0.16, radius * 0.28, 3);
      ctx.fill();
    } else if (activePose === 'think') {
      ctx.beginPath();
      ctx.moveTo(cx + radius * 0.42, cy + radius * 0.9);
      ctx.quadraticCurveTo(cx + radius * 0.34, cy + radius * 0.6, cx + radius * 0.12, cy + radius * 0.38);
      ctx.stroke();
      ctx.fillStyle = config.skinTone;
      ctx.beginPath();
      ctx.arc(cx + radius * 0.08, cy + radius * 0.34, radius * 0.085, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export async function renderSvgElementToPngBlob(
  svgElement: SVGSVGElement,
  size = 640
): Promise<Blob> {
  const clone = svgElement.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', String(size));
  clone.setAttribute('height', String(size));
  clone.setAttribute('viewBox', '0 0 200 200');
  clone.removeAttribute('class');
  clone.querySelectorAll('[data-avatar-bg]').forEach((el) => {
    el.setAttribute('opacity', '1');
  });

  const svgMarkup = new XMLSerializer().serializeToString(clone);
  const svgBlob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await loadCorsImage(svgUrl);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');
    ctx.drawImage(img, 0, 0, size, size);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not export Bitmoji portrait'));
      }, 'image/png');
    });
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export async function renderAvatarPortraitPngBlob(
  config: CustomAvatarConfig,
  size = 640
): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  drawVectorAvatarOnCanvas(
    ctx,
    size / 2,
    size / 2,
    size / 2,
    config,
    AVATAR_STUDIO_EXPRESSIONS[0]
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not export avatar portrait'));
    }, 'image/png');
  });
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
