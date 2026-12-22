export type EmojiMotionPreset =
  | 'heartbeat'
  | 'laugh'
  | 'cry'
  | 'flame'
  | 'kiss'
  | 'bounce'
  | 'wave'
  | 'shock'
  | 'angry'
  | 'twinkle'
  | 'sleepy'
  | 'spooky'
  | 'peek'
  | 'pop';

export type EmojiParticleKind =
  | 'hearts'
  | 'sparkles'
  | 'embers'
  | 'tears'
  | 'confetti'
  | 'zzz'
  | 'none';

export type EmojiCategoryId =
  | 'recent'
  | 'popular'
  | 'smileys'
  | 'love'
  | 'gestures'
  | 'vibes'
  | 'fun';

export interface AnimatedEmojiEntry {
  emoji: string;
  name: string;
  keywords: string;
  category: Exclude<EmojiCategoryId, 'recent' | 'popular'>;
  popular?: boolean;
  motion: EmojiMotionPreset;
  particles?: EmojiParticleKind;
  glow?: string;
}

const RECENT_EMOJIS_KEY = 'gupshup_animated_recent_emojis_v1';
const DEFAULT_RECENTS = ['❤️', '😂', '🔥', '👍', '😭', '🥰', '🎉', '🙏', '😮', '✨', '💯', '😎'];

export const ANIMATED_EMOJI_CATALOG: AnimatedEmojiEntry[] = [
  // Smileys & Expressions
  { emoji: '😂', name: 'Face with Tears of Joy', keywords: 'laugh lol haha funny cry', category: 'smileys', popular: true, motion: 'laugh', particles: 'tears', glow: 'rgba(251,191,36,0.35)' },
  { emoji: '🤣', name: 'Rolling on the Floor Laughing', keywords: 'rofl lmao haha funny', category: 'smileys', popular: true, motion: 'laugh', particles: 'tears', glow: 'rgba(251,191,36,0.35)' },
  { emoji: '😭', name: 'Loudly Crying Face', keywords: 'cry sob sad tears', category: 'smileys', popular: true, motion: 'cry', particles: 'tears', glow: 'rgba(56,189,248,0.32)' },
  { emoji: '🥺', name: 'Pleading Face', keywords: 'puppy eyes please cute', category: 'smileys', popular: true, motion: 'cry', particles: 'sparkles', glow: 'rgba(251,191,36,0.28)' },
  { emoji: '🥹', name: 'Face Holding Back Tears', keywords: 'touched emotional proud', category: 'smileys', popular: true, motion: 'cry', particles: 'sparkles', glow: 'rgba(251,191,36,0.28)' },
  { emoji: '😍', name: 'Smiling Face with Heart-Eyes', keywords: 'love crush adore', category: 'smileys', popular: true, motion: 'kiss', particles: 'hearts', glow: 'rgba(244,63,94,0.35)' },
  { emoji: '🥰', name: 'Smiling Face with Hearts', keywords: 'love warm adore sweet', category: 'smileys', popular: true, motion: 'kiss', particles: 'hearts', glow: 'rgba(244,63,94,0.35)' },
  { emoji: '😘', name: 'Face Blowing a Kiss', keywords: 'kiss muah love flirt', category: 'smileys', popular: true, motion: 'kiss', particles: 'hearts', glow: 'rgba(244,63,94,0.35)' },
  { emoji: '😎', name: 'Smiling Face with Sunglasses', keywords: 'cool swag chill boss', category: 'smileys', popular: true, motion: 'bounce', particles: 'sparkles', glow: 'rgba(251,191,36,0.3)' },
  { emoji: '🥳', name: 'Partying Face', keywords: 'party birthday celebrate', category: 'smileys', popular: true, motion: 'bounce', particles: 'confetti', glow: 'rgba(217,70,239,0.34)' },
  { emoji: '🤯', name: 'Exploding Head', keywords: 'mind blown shock wow', category: 'smileys', popular: true, motion: 'shock', particles: 'embers', glow: 'rgba(249,115,22,0.36)' },
  { emoji: '😮', name: 'Face with Open Mouth', keywords: 'wow omg surprised shocked', category: 'smileys', popular: true, motion: 'shock', particles: 'sparkles', glow: 'rgba(56,189,248,0.3)' },
  { emoji: '😱', name: 'Face Screaming in Fear', keywords: 'scared omg shock', category: 'smileys', motion: 'shock', particles: 'none', glow: 'rgba(56,189,248,0.32)' },
  { emoji: '😊', name: 'Smiling Face with Smiling Eyes', keywords: 'happy blush warm', category: 'smileys', motion: 'bounce', particles: 'sparkles', glow: 'rgba(251,191,36,0.28)' },
  { emoji: '😁', name: 'Beaming Face', keywords: 'grin happy cheese', category: 'smileys', motion: 'bounce', particles: 'sparkles', glow: 'rgba(251,191,36,0.28)' },
  { emoji: '😄', name: 'Grinning Face with Smiling Eyes', keywords: 'happy smile', category: 'smileys', motion: 'laugh', particles: 'none', glow: 'rgba(251,191,36,0.28)' },
  { emoji: '😅', name: 'Grinning Face with Sweat', keywords: 'phew nervous haha', category: 'smileys', motion: 'laugh', particles: 'tears', glow: 'rgba(56,189,248,0.24)' },
  { emoji: '😉', name: 'Winking Face', keywords: 'wink flirt cheeky', category: 'smileys', motion: 'peek', particles: 'sparkles', glow: 'rgba(251,191,36,0.28)' },
  { emoji: '😜', name: 'Winking Face with Tongue', keywords: 'silly playful goofy', category: 'smileys', motion: 'wave', particles: 'confetti', glow: 'rgba(251,191,36,0.28)' },
  { emoji: '🤪', name: 'Zany Face', keywords: 'crazy goofy wild', category: 'smileys', motion: 'laugh', particles: 'confetti', glow: 'rgba(217,70,239,0.28)' },
  { emoji: '🤩', name: 'Star-Struck', keywords: 'wow amazed stars hype', category: 'smileys', motion: 'twinkle', particles: 'sparkles', glow: 'rgba(250,204,21,0.38)' },
  { emoji: '😇', name: 'Smiling Face with Halo', keywords: 'angel innocent sweet', category: 'smileys', motion: 'twinkle', particles: 'sparkles', glow: 'rgba(250,204,21,0.3)' },
  { emoji: '🤗', name: 'Hugging Face', keywords: 'hug warm care', category: 'smileys', motion: 'wave', particles: 'hearts', glow: 'rgba(251,191,36,0.28)' },
  { emoji: '🤭', name: 'Face with Hand Over Mouth', keywords: 'giggle oops tea', category: 'smileys', motion: 'laugh', particles: 'sparkles', glow: 'rgba(251,191,36,0.26)' },
  { emoji: '🤫', name: 'Shushing Face', keywords: 'secret quiet shh', category: 'smileys', motion: 'peek', particles: 'none', glow: 'rgba(168,85,247,0.25)' },
  { emoji: '🫣', name: 'Face with Peeking Eye', keywords: 'peek shy suspense', category: 'smileys', motion: 'peek', particles: 'none', glow: 'rgba(251,191,36,0.25)' },
  { emoji: '🤔', name: 'Thinking Face', keywords: 'hmm think wonder', category: 'smileys', motion: 'peek', particles: 'none', glow: 'rgba(251,191,36,0.24)' },
  { emoji: '😏', name: 'Smirking Face', keywords: 'smirk sly mood', category: 'smileys', motion: 'peek', particles: 'sparkles', glow: 'rgba(217,70,239,0.26)' },
  { emoji: '🙄', name: 'Face with Rolling Eyes', keywords: 'eyeroll whatever', category: 'smileys', motion: 'peek', particles: 'none', glow: 'rgba(148,163,184,0.22)' },
  { emoji: '😬', name: 'Grimacing Face', keywords: 'awkward yikes', category: 'smileys', motion: 'angry', particles: 'none', glow: 'rgba(251,191,36,0.22)' },
  { emoji: '🫠', name: 'Melting Face', keywords: 'melt heat awkward done', category: 'smileys', motion: 'sleepy', particles: 'none', glow: 'rgba(251,191,36,0.24)' },
  { emoji: '😴', name: 'Sleeping Face', keywords: 'sleep tired night zzz', category: 'smileys', motion: 'sleepy', particles: 'zzz', glow: 'rgba(99,102,241,0.3)' },
  { emoji: '🥱', name: 'Yawning Face', keywords: 'sleepy bored tired', category: 'smileys', motion: 'sleepy', particles: 'zzz', glow: 'rgba(99,102,241,0.25)' },
  { emoji: '😢', name: 'Crying Face', keywords: 'sad tear hurt', category: 'smileys', motion: 'cry', particles: 'tears', glow: 'rgba(56,189,248,0.28)' },
  { emoji: '😔', name: 'Pensive Face', keywords: 'sad down quiet', category: 'smileys', motion: 'sleepy', particles: 'none', glow: 'rgba(96,165,250,0.22)' },
  { emoji: '💔', name: 'Broken Heart', keywords: 'heartbreak sad hurt', category: 'love', motion: 'cry', particles: 'tears', glow: 'rgba(244,63,94,0.3)' },
  { emoji: '😡', name: 'Pouting Face', keywords: 'angry mad furious', category: 'smileys', motion: 'angry', particles: 'embers', glow: 'rgba(239,68,68,0.4)' },
  { emoji: '🤬', name: 'Face with Symbols on Mouth', keywords: 'swear rage angry', category: 'smileys', motion: 'angry', particles: 'embers', glow: 'rgba(239,68,68,0.4)' },
  { emoji: '😤', name: 'Face with Steam From Nose', keywords: 'hmph proud mad', category: 'smileys', motion: 'angry', particles: 'embers', glow: 'rgba(249,115,22,0.3)' },
  { emoji: '😈', name: 'Smiling Face with Horns', keywords: 'devil mischievous hype', category: 'smileys', motion: 'angry', particles: 'sparkles', glow: 'rgba(168,85,247,0.38)' },
  { emoji: '🤡', name: 'Clown Face', keywords: 'clown joke funny', category: 'smileys', motion: 'spooky', particles: 'confetti', glow: 'rgba(244,63,94,0.28)' },
  { emoji: '💀', name: 'Skull', keywords: 'dead lmao funny spooky', category: 'smileys', popular: true, motion: 'spooky', particles: 'sparkles', glow: 'rgba(168,85,247,0.32)' },
  { emoji: '👻', name: 'Ghost', keywords: 'boo spooky ghosted', category: 'smileys', motion: 'spooky', particles: 'sparkles', glow: 'rgba(168,85,247,0.28)' },

  // Love & Hearts
  { emoji: '❤️', name: 'Red Heart', keywords: 'love heart like', category: 'love', popular: true, motion: 'heartbeat', particles: 'hearts', glow: 'rgba(244,63,94,0.42)' },
  { emoji: '❤️‍🔥', name: 'Heart on Fire', keywords: 'passion love fire', category: 'love', popular: true, motion: 'heartbeat', particles: 'embers', glow: 'rgba(249,115,22,0.42)' },
  { emoji: '💖', name: 'Sparkling Heart', keywords: 'love sparkle pink', category: 'love', motion: 'heartbeat', particles: 'sparkles', glow: 'rgba(236,72,153,0.4)' },
  { emoji: '💗', name: 'Growing Heart', keywords: 'love pulse', category: 'love', motion: 'heartbeat', particles: 'hearts', glow: 'rgba(236,72,153,0.38)' },
  { emoji: '💓', name: 'Beating Heart', keywords: 'love beat', category: 'love', motion: 'heartbeat', particles: 'hearts', glow: 'rgba(244,63,94,0.4)' },
  { emoji: '💕', name: 'Two Hearts', keywords: 'love couple cute', category: 'love', motion: 'kiss', particles: 'hearts', glow: 'rgba(244,63,94,0.34)' },
  { emoji: '💞', name: 'Revolving Hearts', keywords: 'love spin', category: 'love', motion: 'twinkle', particles: 'hearts', glow: 'rgba(236,72,153,0.34)' },
  { emoji: '💘', name: 'Heart with Arrow', keywords: 'cupid crush love', category: 'love', motion: 'heartbeat', particles: 'hearts', glow: 'rgba(244,63,94,0.36)' },
  { emoji: '💝', name: 'Heart with Ribbon', keywords: 'gift love', category: 'love', motion: 'bounce', particles: 'sparkles', glow: 'rgba(236,72,153,0.34)' },
  { emoji: '🩷', name: 'Pink Heart', keywords: 'love pink cute', category: 'love', motion: 'heartbeat', particles: 'hearts', glow: 'rgba(244,114,182,0.38)' },
  { emoji: '💜', name: 'Purple Heart', keywords: 'love purple vibe', category: 'love', motion: 'heartbeat', particles: 'sparkles', glow: 'rgba(168,85,247,0.4)' },
  { emoji: '💙', name: 'Blue Heart', keywords: 'love blue chill', category: 'love', motion: 'heartbeat', particles: 'sparkles', glow: 'rgba(56,189,248,0.36)' },
  { emoji: '🩵', name: 'Light Blue Heart', keywords: 'love sky cyan', category: 'love', motion: 'heartbeat', particles: 'sparkles', glow: 'rgba(34,211,238,0.36)' },
  { emoji: '💚', name: 'Green Heart', keywords: 'love green fresh', category: 'love', motion: 'heartbeat', particles: 'sparkles', glow: 'rgba(16,185,129,0.36)' },
  { emoji: '💛', name: 'Yellow Heart', keywords: 'love gold friendship', category: 'love', motion: 'heartbeat', particles: 'sparkles', glow: 'rgba(250,204,21,0.36)' },
  { emoji: '🧡', name: 'Orange Heart', keywords: 'love warm orange', category: 'love', motion: 'heartbeat', particles: 'sparkles', glow: 'rgba(249,115,22,0.36)' },
  { emoji: '🖤', name: 'Black Heart', keywords: 'love dark aesthetic', category: 'love', motion: 'heartbeat', particles: 'sparkles', glow: 'rgba(161,161,170,0.3)' },
  { emoji: '🤍', name: 'White Heart', keywords: 'love pure clean', category: 'love', motion: 'heartbeat', particles: 'sparkles', glow: 'rgba(255,255,255,0.32)' },
  { emoji: '💋', name: 'Kiss Mark', keywords: 'kiss lips muah', category: 'love', motion: 'kiss', particles: 'hearts', glow: 'rgba(244,63,94,0.35)' },
  { emoji: '🌹', name: 'Rose', keywords: 'flower love romantic', category: 'love', motion: 'wave', particles: 'hearts', glow: 'rgba(244,63,94,0.32)' },
  { emoji: '💐', name: 'Bouquet', keywords: 'flowers congrats love', category: 'love', motion: 'bounce', particles: 'sparkles', glow: 'rgba(236,72,153,0.3)' },
  { emoji: '🫂', name: 'People Hugging', keywords: 'hug comfort care', category: 'love', motion: 'heartbeat', particles: 'hearts', glow: 'rgba(56,189,248,0.28)' },

  // Gestures & Hands
  { emoji: '👍', name: 'Thumbs Up', keywords: 'yes ok good like agree', category: 'gestures', popular: true, motion: 'bounce', particles: 'sparkles', glow: 'rgba(250,204,21,0.35)' },
  { emoji: '👎', name: 'Thumbs Down', keywords: 'no dislike bad', category: 'gestures', motion: 'bounce', particles: 'none', glow: 'rgba(148,163,184,0.25)' },
  { emoji: '🙏', name: 'Folded Hands', keywords: 'please thanks pray namaste', category: 'gestures', popular: true, motion: 'wave', particles: 'sparkles', glow: 'rgba(250,204,21,0.3)' },
  { emoji: '👏', name: 'Clapping Hands', keywords: 'clap bravo applause congrats', category: 'gestures', popular: true, motion: 'bounce', particles: 'confetti', glow: 'rgba(250,204,21,0.34)' },
  { emoji: '🙌', name: 'Raising Hands', keywords: 'hooray praise celebrate', category: 'gestures', motion: 'bounce', particles: 'confetti', glow: 'rgba(250,204,21,0.32)' },
  { emoji: '🫶', name: 'Heart Hands', keywords: 'love support cute', category: 'gestures', popular: true, motion: 'heartbeat', particles: 'hearts', glow: 'rgba(244,63,94,0.36)' },
  { emoji: '👋', name: 'Waving Hand', keywords: 'hi hello bye wave', category: 'gestures', popular: true, motion: 'wave', particles: 'sparkles', glow: 'rgba(250,204,21,0.3)' },
  { emoji: '🤝', name: 'Handshake', keywords: 'deal agree team', category: 'gestures', motion: 'wave', particles: 'sparkles', glow: 'rgba(250,204,21,0.28)' },
  { emoji: '👌', name: 'OK Hand', keywords: 'ok perfect nice', category: 'gestures', motion: 'bounce', particles: 'sparkles', glow: 'rgba(250,204,21,0.28)' },
  { emoji: '🤌', name: 'Pinched Fingers', keywords: 'chef kiss italian exact', category: 'gestures', motion: 'wave', particles: 'sparkles', glow: 'rgba(250,204,21,0.28)' },
  { emoji: '✌️', name: 'Victory Hand', keywords: 'peace chill two', category: 'gestures', motion: 'wave', particles: 'sparkles', glow: 'rgba(250,204,21,0.28)' },
  { emoji: '🤞', name: 'Crossed Fingers', keywords: 'luck hope wish', category: 'gestures', motion: 'bounce', particles: 'sparkles', glow: 'rgba(250,204,21,0.28)' },
  { emoji: '🤙', name: 'Call Me Hand', keywords: 'shaka chill call', category: 'gestures', motion: 'wave', particles: 'sparkles', glow: 'rgba(250,204,21,0.28)' },
  { emoji: '🫡', name: 'Saluting Face', keywords: 'respect yes sir', category: 'gestures', motion: 'bounce', particles: 'sparkles', glow: 'rgba(16,185,129,0.28)' },
  { emoji: '💪', name: 'Flexed Biceps', keywords: 'strong gym workout hype', category: 'gestures', motion: 'bounce', particles: 'embers', glow: 'rgba(249,115,22,0.32)' },
  { emoji: '👀', name: 'Eyes', keywords: 'look tea gossip watching', category: 'gestures', popular: true, motion: 'peek', particles: 'none', glow: 'rgba(56,189,248,0.26)' },
  { emoji: '🫂', name: 'Hug', keywords: 'hug embrace', category: 'gestures', motion: 'heartbeat', particles: 'hearts', glow: 'rgba(56,189,248,0.28)' },
  { emoji: '💃', name: 'Woman Dancing', keywords: 'dance party vibe', category: 'gestures', motion: 'wave', particles: 'confetti', glow: 'rgba(244,63,94,0.34)' },
  { emoji: '🕺', name: 'Man Dancing', keywords: 'dance disco party', category: 'gestures', motion: 'wave', particles: 'confetti', glow: 'rgba(168,85,247,0.34)' },

  // Vibes, Party & Symbols
  { emoji: '🔥', name: 'Fire', keywords: 'lit hot flame amazing', category: 'vibes', popular: true, motion: 'flame', particles: 'embers', glow: 'rgba(249,115,22,0.45)' },
  { emoji: '🎉', name: 'Party Popper', keywords: 'party congrats celebrate', category: 'vibes', popular: true, motion: 'bounce', particles: 'confetti', glow: 'rgba(217,70,239,0.38)' },
  { emoji: '🎊', name: 'Confetti Ball', keywords: 'celebrate party', category: 'vibes', motion: 'twinkle', particles: 'confetti', glow: 'rgba(250,204,21,0.34)' },
  { emoji: '✨', name: 'Sparkles', keywords: 'magic aesthetic shine clean', category: 'vibes', popular: true, motion: 'twinkle', particles: 'sparkles', glow: 'rgba(250,204,21,0.4)' },
  { emoji: '💯', name: 'Hundred Points', keywords: '100 facts real perfect', category: 'vibes', popular: true, motion: 'bounce', particles: 'embers', glow: 'rgba(239,68,68,0.4)' },
  { emoji: '🚀', name: 'Rocket', keywords: 'launch fast hype moon', category: 'vibes', motion: 'flame', particles: 'embers', glow: 'rgba(56,189,248,0.38)' },
  { emoji: '⚡', name: 'High Voltage', keywords: 'fast energy zap electric', category: 'vibes', motion: 'shock', particles: 'sparkles', glow: 'rgba(250,204,21,0.4)' },
  { emoji: '💥', name: 'Collision', keywords: 'boom bang impact', category: 'vibes', motion: 'shock', particles: 'embers', glow: 'rgba(249,115,22,0.4)' },
  { emoji: '🌟', name: 'Glowing Star', keywords: 'star shine special', category: 'vibes', motion: 'twinkle', particles: 'sparkles', glow: 'rgba(250,204,21,0.38)' },
  { emoji: '💫', name: 'Dizzy', keywords: 'star swirl vibe', category: 'vibes', motion: 'twinkle', particles: 'sparkles', glow: 'rgba(250,204,21,0.35)' },
  { emoji: '👑', name: 'Crown', keywords: 'king queen boss royal', category: 'vibes', motion: 'bounce', particles: 'sparkles', glow: 'rgba(250,204,21,0.38)' },
  { emoji: '🏆', name: 'Trophy', keywords: 'win champion first', category: 'vibes', motion: 'bounce', particles: 'confetti', glow: 'rgba(250,204,21,0.38)' },
  { emoji: '💎', name: 'Gem Stone', keywords: 'diamond rare rich', category: 'vibes', motion: 'twinkle', particles: 'sparkles', glow: 'rgba(56,189,248,0.38)' },
  { emoji: '🪩', name: 'Mirror Ball', keywords: 'disco party music club', category: 'vibes', motion: 'twinkle', particles: 'sparkles', glow: 'rgba(217,70,239,0.38)' },
  { emoji: '🎵', name: 'Musical Note', keywords: 'music song jam', category: 'vibes', motion: 'wave', particles: 'sparkles', glow: 'rgba(168,85,247,0.35)' },
  { emoji: '🎶', name: 'Musical Notes', keywords: 'music melody jam', category: 'vibes', motion: 'wave', particles: 'sparkles', glow: 'rgba(217,70,239,0.35)' },
  { emoji: '🎧', name: 'Headphone', keywords: 'music listen chill', category: 'vibes', motion: 'bounce', particles: 'sparkles', glow: 'rgba(168,85,247,0.35)' },
  { emoji: '🎬', name: 'Clapper Board', keywords: 'movie cinema watch party', category: 'vibes', motion: 'bounce', particles: 'sparkles', glow: 'rgba(250,204,21,0.3)' },
  { emoji: '🎮', name: 'Video Game', keywords: 'game play squad', category: 'vibes', motion: 'bounce', particles: 'sparkles', glow: 'rgba(139,92,246,0.34)' },
  { emoji: '🌈', name: 'Rainbow', keywords: 'pride colorful happy', category: 'vibes', motion: 'wave', particles: 'sparkles', glow: 'rgba(236,72,153,0.3)' },
  { emoji: '🦋', name: 'Butterfly', keywords: 'pretty aesthetic nature', category: 'vibes', motion: 'wave', particles: 'sparkles', glow: 'rgba(56,189,248,0.32)' },
  { emoji: '🌙', name: 'Crescent Moon', keywords: 'night owl chill sleep', category: 'vibes', motion: 'sleepy', particles: 'sparkles', glow: 'rgba(250,204,21,0.28)' },
  { emoji: '☀️', name: 'Sun', keywords: 'morning good day bright', category: 'vibes', motion: 'twinkle', particles: 'sparkles', glow: 'rgba(251,191,36,0.38)' },
  { emoji: '✅', name: 'Check Mark Button', keywords: 'done yes verified', category: 'vibes', motion: 'bounce', particles: 'sparkles', glow: 'rgba(16,185,129,0.32)' },
  { emoji: '🚩', name: 'Triangular Flag', keywords: 'red flag warning', category: 'vibes', motion: 'wave', particles: 'none', glow: 'rgba(239,68,68,0.3)' },

  // Food, Fun & Reactions
  { emoji: '🍿', name: 'Popcorn', keywords: 'movie drama watch', category: 'fun', motion: 'bounce', particles: 'sparkles', glow: 'rgba(250,204,21,0.32)' },
  { emoji: '🍕', name: 'Pizza', keywords: 'food party slice', category: 'fun', motion: 'wave', particles: 'none', glow: 'rgba(249,115,22,0.3)' },
  { emoji: '🍔', name: 'Hamburger', keywords: 'food burger', category: 'fun', motion: 'bounce', particles: 'none', glow: 'rgba(249,115,22,0.28)' },
  { emoji: '☕', name: 'Hot Beverage', keywords: 'coffee tea morning chai', category: 'fun', motion: 'sleepy', particles: 'sparkles', glow: 'rgba(217,119,6,0.28)' },
  { emoji: '🧋', name: 'Bubble Tea', keywords: 'boba drink aesthetic', category: 'fun', motion: 'bounce', particles: 'sparkles', glow: 'rgba(217,70,239,0.28)' },
  { emoji: '🎂', name: 'Birthday Cake', keywords: 'birthday party wish', category: 'fun', motion: 'bounce', particles: 'confetti', glow: 'rgba(244,63,94,0.34)' },
  { emoji: '🥂', name: 'Clinking Glasses', keywords: 'cheers toast celebrate', category: 'fun', motion: 'wave', particles: 'confetti', glow: 'rgba(250,204,21,0.34)' },
  { emoji: '🍻', name: 'Clinking Beer Mugs', keywords: 'cheers party', category: 'fun', motion: 'wave', particles: 'confetti', glow: 'rgba(250,204,21,0.34)' },
  { emoji: '🧁', name: 'Cupcake', keywords: 'sweet dessert cute', category: 'fun', motion: 'bounce', particles: 'sparkles', glow: 'rgba(236,72,153,0.28)' },
  { emoji: '🍓', name: 'Strawberry', keywords: 'fruit sweet red', category: 'fun', motion: 'bounce', particles: 'sparkles', glow: 'rgba(244,63,94,0.28)' },
  { emoji: '🌶️', name: 'Hot Pepper', keywords: 'spicy roast hot', category: 'fun', motion: 'flame', particles: 'embers', glow: 'rgba(239,68,68,0.35)' },
  { emoji: '🐶', name: 'Dog Face', keywords: 'puppy cute pet', category: 'fun', motion: 'bounce', particles: 'hearts', glow: 'rgba(251,191,36,0.28)' },
  { emoji: '🐱', name: 'Cat Face', keywords: 'kitty cute pet', category: 'fun', motion: 'peek', particles: 'hearts', glow: 'rgba(251,191,36,0.28)' },
  { emoji: '🦄', name: 'Unicorn', keywords: 'magic fantasy rare', category: 'fun', motion: 'twinkle', particles: 'sparkles', glow: 'rgba(217,70,239,0.35)' },
  { emoji: '🐝', name: 'Honeybee', keywords: 'busy cute buzz', category: 'fun', motion: 'wave', particles: 'sparkles', glow: 'rgba(250,204,21,0.3)' },
  { emoji: '🐸', name: 'Frog', keywords: 'meme sip tea', category: 'fun', motion: 'bounce', particles: 'none', glow: 'rgba(16,185,129,0.3)' },
  { emoji: '🐐', name: 'Goat', keywords: 'goat greatest legend', category: 'fun', motion: 'bounce', particles: 'sparkles', glow: 'rgba(250,204,21,0.32)' },
  { emoji: '⚽', name: 'Soccer Ball', keywords: 'football sport goal', category: 'fun', motion: 'bounce', particles: 'confetti', glow: 'rgba(16,185,129,0.28)' },
  { emoji: '🏏', name: 'Cricket Game', keywords: 'cricket match six', category: 'fun', motion: 'bounce', particles: 'confetti', glow: 'rgba(16,185,129,0.28)' },
  { emoji: '🎁', name: 'Wrapped Gift', keywords: 'gift surprise present', category: 'fun', motion: 'bounce', particles: 'confetti', glow: 'rgba(244,63,94,0.32)' },
  { emoji: '🎈', name: 'Balloon', keywords: 'party birthday float', category: 'fun', motion: 'sleepy', particles: 'confetti', glow: 'rgba(244,63,94,0.32)' },
];

const ENTRY_BY_EMOJI = new Map<string, AnimatedEmojiEntry>(
  ANIMATED_EMOJI_CATALOG.map((item) => [item.emoji, item])
);

const EMOJI_PRESET_FALLBACK_RULES: { match: RegExp; preset: EmojiMotionPreset; particles: EmojiParticleKind; glow: string }[] = [
  { match: /[❤️💖💗💓💘💝💕💞💟❣️🩷🧡💛💚💙🩵💜🖤🩶🤍🤎🫶]/u, preset: 'heartbeat', particles: 'hearts', glow: 'rgba(244,63,94,0.38)' },
  { match: /[😂🤣😹😆😅]/u, preset: 'laugh', particles: 'tears', glow: 'rgba(251,191,36,0.34)' },
  { match: /[😭😢😿😥😰🥹🥺]/u, preset: 'cry', particles: 'tears', glow: 'rgba(56,189,248,0.3)' },
  { match: /[🔥💥🚀🌶️]/u, preset: 'flame', particles: 'embers', glow: 'rgba(249,115,22,0.4)' },
  { match: /[😘😗😙😚🥰😍🤩💋]/u, preset: 'kiss', particles: 'hearts', glow: 'rgba(244,63,94,0.34)' },
  { match: /[😡🤬😠😤💢😈👿]/u, preset: 'angry', particles: 'embers', glow: 'rgba(239,68,68,0.38)' },
  { match: /[😮😲🤯😱😨😳😵]/u, preset: 'shock', particles: 'sparkles', glow: 'rgba(56,189,248,0.32)' },
  { match: /[✨⭐🌟💫🪩💎🌈☀️🦄]/u, preset: 'twinkle', particles: 'sparkles', glow: 'rgba(250,204,21,0.36)' },
  { match: /[😴🥱😪🌙☁️🧊🫠]/u, preset: 'sleepy', particles: 'zzz', glow: 'rgba(99,102,241,0.28)' },
  { match: /[💀☠️👻🎃🦇🤡]/u, preset: 'spooky', particles: 'sparkles', glow: 'rgba(168,85,247,0.3)' },
  { match: /[👋🤚✋🖖🙏🤝✌️🤙💃🕺🎵🎶]/u, preset: 'wave', particles: 'sparkles', glow: 'rgba(250,204,21,0.3)' },
  { match: /[🎉🎊🥳🎂🥂🍻🏆]/u, preset: 'bounce', particles: 'confetti', glow: 'rgba(217,70,239,0.34)' },
  { match: /[👀🫣🤔🤨🧐😏🤫]/u, preset: 'peek', particles: 'none', glow: 'rgba(56,189,248,0.25)' },
];

export function getEmojiAnimationMeta(emoji: string): {
  motion: EmojiMotionPreset;
  particles: EmojiParticleKind;
  glow: string;
} {
  const normalized = emoji.trim();
  const exact = ENTRY_BY_EMOJI.get(normalized);
  if (exact) {
    return {
      motion: exact.motion,
      particles: exact.particles || 'none',
      glow: exact.glow || 'rgba(217,70,239,0.28)',
    };
  }
  for (const rule of EMOJI_PRESET_FALLBACK_RULES) {
    if (rule.match.test(normalized)) {
      return {
        motion: rule.preset,
        particles: rule.particles,
        glow: rule.glow,
      };
    }
  }
  return {
    motion: 'pop',
    particles: 'sparkles',
    glow: 'rgba(217,70,239,0.24)',
  };
}

export function getEmojiMotionClass(motion: EmojiMotionPreset): string {
  return `animate-emoji-${motion}`;
}

export function splitGraphemes(text: string): string[] {
  if (!text) return [];
  const IntlAny = Intl as unknown as {
    Segmenter?: new (
      locale?: string,
      options?: { granularity: 'grapheme' }
    ) => { segment: (input: string) => Iterable<{ segment: string }> };
  };
  if (typeof IntlAny.Segmenter === 'function') {
    const segmenter = new IntlAny.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

// Matches Unicode pictographic emojis, keycaps (1️⃣), regional flags (🇮🇳), and variation-selector emoji forms
const SINGLE_EMOJI_GRAPHEME_RE =
  /^(?:[\p{Extended_Pictographic}]|[\u{1F1E6}-\u{1F1FF}]{2}|[#*0-9]\uFE0F?\u20E3|[\u2600-\u27BF])(?:\uFE0F|\uFE0E|[\u{1F3FB}-\u{1F3FF}]|\u200D(?:[\p{Extended_Pictographic}]|[\u2600-\u27BF]|\u2640|\u2642|\u2695|\u2696|\u2708|\uFE0F)*)*$/u;

export function isSingleEmojiGrapheme(grapheme: string): boolean {
  if (!grapheme) return false;
  return SINGLE_EMOJI_GRAPHEME_RE.test(grapheme);
}

export function analyzeEmojiOnlyMessage(text: string): {
  isEmojiOnly: boolean;
  emojis: string[];
  count: number;
} {
  const trimmed = (text || '').trim();
  if (!trimmed) return { isEmojiOnly: false, emojis: [], count: 0 };

  const graphemes = splitGraphemes(trimmed).filter((g) => !/^\s+$/.test(g));
  if (graphemes.length === 0) return { isEmojiOnly: false, emojis: [], count: 0 };

  for (const g of graphemes) {
    if (!isSingleEmojiGrapheme(g)) {
      return { isEmojiOnly: false, emojis: [], count: 0 };
    }
  }

  return {
    isEmojiOnly: true,
    emojis: graphemes,
    count: graphemes.length,
  };
}

export interface TextEmojiSegment {
  type: 'text' | 'emoji';
  value: string;
}

export function splitTextWithEmojis(text: string): TextEmojiSegment[] {
  if (!text) return [];
  const graphemes = splitGraphemes(text);
  const out: TextEmojiSegment[] = [];
  let textBuffer = '';

  for (const g of graphemes) {
    if (isSingleEmojiGrapheme(g)) {
      if (textBuffer) {
        out.push({ type: 'text', value: textBuffer });
        textBuffer = '';
      }
      out.push({ type: 'emoji', value: g });
    } else {
      textBuffer += g;
    }
  }

  if (textBuffer) {
    out.push({ type: 'text', value: textBuffer });
  }

  return out;
}

export function loadRecentEmojis(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_EMOJIS_KEY);
    if (!raw) return DEFAULT_RECENTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 18);
    }
  } catch {
    // ignore storage failures
  }
  return DEFAULT_RECENTS;
}

export function recordRecentEmoji(emoji: string): string[] {
  const clean = emoji.trim();
  if (!clean) return loadRecentEmojis();
  const prev = loadRecentEmojis();
  const next = [clean, ...prev.filter((item) => item !== clean)].slice(0, 18);
  try {
    localStorage.setItem(RECENT_EMOJIS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage failures
  }
  return next;
}
