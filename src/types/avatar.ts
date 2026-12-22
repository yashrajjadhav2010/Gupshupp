export type AvatarHairStyle =
  | 'short'
  | 'fade'
  | 'low_fade'
  | 'side_part'
  | 'pompadour'
  | 'messy_quiff'
  | 'undercut'
  | 'curtain'
  | 'wolf_cut'
  | 'shoulder_shag'
  | 'mullet'
  | 'spiky'
  | 'mohawk'
  | 'curly'
  | 'afro'
  | 'dreads'
  | 'buzz'
  | 'pixie'
  | 'bob'
  | 'wavy'
  | 'long'
  | 'bangs_long'
  | 'half_up'
  | 'ponytail'
  | 'bun'
  | 'twin_buns'
  | 'braids'
  | 'french_braids'
  | 'turban'
  | 'hijab';

export type AvatarFaceShape =
  | 'oval'
  | 'round'
  | 'heart'
  | 'square'
  | 'diamond'
  | 'chiseled'
  | 'petite'
  | 'oblong';

export type AvatarEyeShape =
  | 'almond'
  | 'round'
  | 'doe'
  | 'sharp'
  | 'hooded'
  | 'relaxed'
  | 'upturned'
  | 'downturned'
  | 'monolid'
  | 'wide_set';

export type AvatarEyebrowStyle =
  | 'natural'
  | 'arched'
  | 'bold'
  | 'soft'
  | 'slit'
  | 'groomed'
  | 'straight'
  | 'feathered'
  | 'high_arch'
  | 'thick_bushy';

export type AvatarNoseStyle =
  | 'soft'
  | 'straight'
  | 'sharp'
  | 'wide'
  | 'button'
  | 'roman'
  | 'upturned'
  | 'broad'
  | 'delicate';

export type AvatarMouthDefault =
  | 'smile'
  | 'full'
  | 'smirk'
  | 'grin'
  | 'wide_smile'
  | 'pout'
  | 'chill'
  | 'tongue'
  | 'kiss'
  | 'cat_mouth'
  | 'vamp_fangs'
  | 'whistle';

export type AvatarFacialHair =
  | 'none'
  | 'stubble'
  | 'soul_patch'
  | 'goatee'
  | 'anchor'
  | 'moustache'
  | 'handlebar'
  | 'walrus'
  | 'chin_strap'
  | 'boxed_beard'
  | 'full_beard'
  | 'lumberjack';

export type AvatarBlushLevel =
  | 'none'
  | 'soft'
  | 'rosy'
  | 'peach'
  | 'sunkissed'
  | 'berry'
  | 'sunburn_nose'
  | 'bronze_contour';

export type AvatarEyeMakeup =
  | 'none'
  | 'winged'
  | 'smoky'
  | 'glam_gold'
  | 'rose_tint'
  | 'neon_liner'
  | 'kohl_kajal'
  | 'pastel_lilac'
  | 'cut_crease'
  | 'glitter_tear';

export type AvatarFaceDetail =
  | 'none'
  | 'freckles'
  | 'beauty_mark'
  | 'bindi'
  | 'gold_bindi'
  | 'nose_stud'
  | 'bandaid'
  | 'hearts'
  | 'stars'
  | 'lightning'
  | 'anime_blush'
  | 'dimples'
  | 'scar'
  | 'tear_drop';

export type AvatarOutfitStyle =
  | 'hoodie'
  | 'jacket'
  | 'leather_jacket'
  | 'puffer'
  | 'trench'
  | 'varsity'
  | 'blazer'
  | 'track_jacket'
  | 'kurta'
  | 'nehru_vest'
  | 'sherwani'
  | 'saree_drape'
  | 'jersey'
  | 'flannel'
  | 'turtleneck'
  | 'sweater'
  | 'tee'
  | 'tank';

export type AvatarEyewear =
  | 'none'
  | 'round_specs'
  | 'geek_frames'
  | 'rimless'
  | 'wayfarer'
  | 'shades'
  | 'aviator'
  | 'tinted_amber'
  | 'visor'
  | 'cyber_goggles'
  | 'cat_eye'
  | 'heart_shades'
  | 'monocle';

export type AvatarAccessory =
  | 'none'
  | 'headphones'
  | 'glasses'
  | 'shades'
  | 'crown'
  | 'tiara'
  | 'halo'
  | 'beanie'
  | 'cap'
  | 'beret'
  | 'bucket_hat'
  | 'cowboy'
  | 'bandana'
  | 'headband'
  | 'cat_ears'
  | 'devil_horns'
  | 'earrings'
  | 'flower';

export type AvatarPose =
  | 'chill'
  | 'wave'
  | 'peace'
  | 'thumbs_up'
  | 'heart_hands'
  | 'shrug'
  | 'flex'
  | 'think'
  | 'selfie'
  | 'party';

export type AvatarStickerMotion =
  | 'wave'
  | 'bounce'
  | 'pulse_heart'
  | 'laugh_shake'
  | 'vibe_groove'
  | 'hype_jump'
  | 'wink_sparkle'
  | 'sleepy_float';

export type AvatarMoodId =
  | 'chill'
  | 'hey'
  | 'hype'
  | 'love'
  | 'lol'
  | 'slay'
  | 'vibe'
  | 'peace'
  | 'shock'
  | 'gm'
  | 'idk'
  | 'party'
  | 'sleepy';

export interface CustomAvatarConfig {
  skinTone: string;
  faceShape?: AvatarFaceShape;
  hairStyle: AvatarHairStyle;
  hairColor: string;
  hairHighlight?: string;
  eyeShape?: AvatarEyeShape;
  eyeColor?: string;
  eyeMakeup?: AvatarEyeMakeup;
  eyebrowStyle?: AvatarEyebrowStyle;
  noseStyle?: AvatarNoseStyle;
  mouthDefault?: AvatarMouthDefault;
  lipColor?: string;
  facialHair?: AvatarFacialHair;
  blush?: AvatarBlushLevel;
  faceDetail?: AvatarFaceDetail;
  outfitStyle?: AvatarOutfitStyle;
  outfitColor: string;
  eyewear?: AvatarEyewear;
  accessory: AvatarAccessory;
  pose?: AvatarPose;
  bgColor: string;
  bgGradientEnd?: string;
}

export interface AnimatedAvatarStickerMeta {
  config: CustomAvatarConfig;
  presetId: AvatarMoodId;
  pose: AvatarPose;
  motion: AvatarStickerMotion;
  caption: string;
  badgeEmoji: string;
  ringGradient: [string, string];
  eyeStyle: 'happy' | 'heart' | 'laugh' | 'wink' | 'cool' | 'shock' | 'soft' | 'sleepy' | 'default';
  mouthStyle: 'grin' | 'smile' | 'laugh' | 'smirk' | 'o' | 'cat' | 'default';
  usePhoto?: boolean;
}

