import { BlinkHighlightItem, BlinkStory, BlinkYouTubeClip, SparkPost, UserProfile } from '../types';
import { extractMentionHandles } from './mentions';
import { canViewerSeePrivateAccount, FollowingLookup } from './privacy';
import { parseSparkContent } from './sparkContent';

export const CLOSE_FRIENDS_MOOD_PREFIX = '__cf__|';
export const BLINK_RESHARE_PREFIX = 'gupshup:blink_share:v1:';

export interface BlinkRepostPayload {
  kind: 'blink_repost';
  originalBlinkId: string;
  originalAuthorId: string;
  originalAuthorHandle: string;
  originalAuthorName: string;
  originalAuthorAvatar: string;
  originalMediaType: 'image' | 'text';
  originalImageUrl?: string | null;
  originalTextContent?: string | null;
  originalGradientStyle?: string;
  originalFontStyle?: 'sans' | 'serif' | 'mono' | 'bold';
  originalMoodTag?: string;
  originalCreatedAt: string;
}

export interface BlinkPollStickerOption {
  id: string;
  text: string;
  votes: string[];
}

export interface BlinkQuestionResponse {
  id: string;
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string;
  text: string;
  anonymous: boolean;
  createdAt: string;
}

export interface BlinkAddYoursChainSeed {
  chainId: string;
  prompt: string;
  starterUserId: string;
  starterHandle: string;
}

export type BlinkSticker =
  | {
      kind: 'sticker';
      stickerId: string;
      stickerType: 'poll';
      x: number;
      y: number;
      question: string;
      options: BlinkPollStickerOption[];
    }
  | {
      kind: 'sticker';
      stickerId: string;
      stickerType: 'question';
      x: number;
      y: number;
      prompt: string;
      responses: BlinkQuestionResponse[];
    }
  | {
      kind: 'sticker';
      stickerId: string;
      stickerType: 'slider';
      x: number;
      y: number;
      prompt: string;
      emoji: string;
      /** Map of userId -> 0..100 slider score */
      scores: Record<string, number>;
    }
  | {
      kind: 'sticker';
      stickerId: string;
      stickerType: 'countdown';
      x: number;
      y: number;
      title: string;
      targetAt: string;
      emoji?: string;
      subscribers: string[];
    }
  | {
      kind: 'sticker';
      stickerId: string;
      stickerType: 'quiz';
      x: number;
      y: number;
      question: string;
      options: BlinkPollStickerOption[];
      correctOptionId: string;
    }
  | {
      kind: 'sticker';
      stickerId: string;
      stickerType: 'link';
      x: number;
      y: number;
      url: string;
      label: string;
      clicks: number;
    }
  | {
      kind: 'sticker';
      stickerId: string;
      stickerType: 'add_yours';
      x: number;
      y: number;
      chainId: string;
      prompt: string;
      starterUserId: string;
      starterHandle: string;
    };

export function normalizeStickerHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getUrlDisplayHost(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, '');
  } catch {
    return rawUrl;
  }
}

export interface SparkReshareBlinkPayload {
  kind: 'spark_reshare';
  sparkId: string;
  authorId: string;
  authorHandle: string;
  authorName: string;
  authorAvatar: string;
  sparkKind: 'photo' | 'text' | 'poll' | 'repost' | 'thread';
  imageUrl?: string | null;
  caption?: string;
  textBody?: string;
  pollQuestion?: string;
  pollOptions?: string[];
  threadCount?: number;
  themeId?: string;
  fontStyle?: 'sans' | 'serif' | 'mono' | 'bold';
  location?: string | null;
  createdAt: string;
}

export interface VibeRecapBlinkPayload {
  kind: 'vibe_recap';
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string;
  archetype: string;
  archetypeTagline: string;
  themeId: 'obsidian' | 'sunset' | 'aurora' | 'rose';
  sparksCount: number;
  totalLikes: number;
  bestStreak: number;
  followersCount: number;
  messagesSent?: number;
  blinksCount?: number;
  topEmoji?: string;
  peakTimeLabel?: string;
  gamesPlayed?: number;
  topBuddyName?: string;
  topBuddyHandle?: string;
  anthemTitle?: string;
  anthemArtist?: string;
  periodLabel: string;
}

export interface AmaAnswerBlinkPayload {
  kind: 'ama_answer';
  questionId: string;
  questionText: string;
  promptText?: string;
  answerText: string;
  recipientId: string;
  recipientHandle: string;
  recipientName: string;
  recipientAvatar: string;
}

export type BlinkResharePayload =
  | BlinkRepostPayload
  | SparkReshareBlinkPayload
  | VibeRecapBlinkPayload
  | AmaAnswerBlinkPayload;

export function isBlinkStickerEntry(entry: any): entry is BlinkSticker {
  return Boolean(
    entry &&
      typeof entry === 'object' &&
      entry.kind === 'sticker' &&
      typeof entry.stickerId === 'string' &&
      (entry.stickerType === 'poll' ||
        entry.stickerType === 'question' ||
        entry.stickerType === 'slider' ||
        entry.stickerType === 'countdown' ||
        entry.stickerType === 'quiz' ||
        entry.stickerType === 'link' ||
        entry.stickerType === 'add_yours')
  );
}

export const BLINK_YOUTUBE_CLIP_KIND = 'youtube_clip' as const;
const YOUTUBE_VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

export interface BlinkYouTubeClipEntry extends BlinkYouTubeClip {
  kind: typeof BLINK_YOUTUBE_CLIP_KIND;
}

export function isBlinkYouTubeClipEntry(entry: any): entry is BlinkYouTubeClipEntry {
  return Boolean(
    entry &&
      typeof entry === 'object' &&
      entry.kind === BLINK_YOUTUBE_CLIP_KIND &&
      typeof entry.videoId === 'string' &&
      YOUTUBE_VIDEO_ID_RE.test(entry.videoId)
  );
}

export function clampBlinkVideoPlacement(
  x = 50,
  y = 46,
  widthPct = 82
): { x: number; y: number; widthPct: number } {
  const safeWidth = Math.max(54, Math.min(94, Math.round(Number.isFinite(widthPct) ? widthPct : 82)));
  const minX = Math.max(18, Math.min(48, safeWidth / 2 + 3));
  const maxX = 100 - minX;
  const safeX = Math.max(minX, Math.min(maxX, Number.isFinite(x) ? x : 50));
  const safeY = Math.max(20, Math.min(78, Number.isFinite(y) ? y : 46));
  return {
    x: Number(safeX.toFixed(1)),
    y: Number(safeY.toFixed(1)),
    widthPct: safeWidth,
  };
}

export function normalizeBlinkYouTubeClip(
  clip: Omit<BlinkYouTubeClip, 'userId' | 'blinkId'> & { userId?: string; blinkId?: string },
  fallbackUserId = '',
  fallbackBlinkId = ''
): BlinkYouTubeClip {
  const safeDuration = Math.max(
    1,
    Math.round(Number.isFinite(clip.durationSec) && clip.durationSec > 0 ? clip.durationSec : 30)
  );
  const clipLength = Math.min(30, safeDuration);
  const maxStart = Math.max(0, safeDuration - clipLength);
  const startSec = Math.max(
    0,
    Math.min(maxStart, Math.round(Number.isFinite(clip.startSec) ? clip.startSec : 0))
  );
  const requestedEnd = Math.round(Number.isFinite(clip.endSec) ? clip.endSec : startSec + clipLength);
  const endSec = Math.min(safeDuration, Math.max(startSec + 1, Math.min(startSec + 30, requestedEnd)));
  const placement = clampBlinkVideoPlacement(clip.x, clip.y, clip.widthPct);

  return {
    videoId: clip.videoId,
    title: String(clip.title || 'YouTube Song').slice(0, 140),
    thumbnailUrl:
      clip.thumbnailUrl || `https://i.ytimg.com/vi/${clip.videoId}/hqdefault.jpg`,
    channelName: String(clip.channelName || 'YouTube').slice(0, 80),
    durationSec: safeDuration,
    startSec,
    endSec,
    userId: String(clip.userId || fallbackUserId || ''),
    blinkId: String(clip.blinkId || fallbackBlinkId || ''),
    x: placement.x,
    y: placement.y,
    widthPct: placement.widthPct,
  };
}

export function buildBlinkYouTubeClipEntry(clip: BlinkYouTubeClip): BlinkYouTubeClipEntry {
  return {
    kind: BLINK_YOUTUBE_CLIP_KIND,
    ...clip,
  };
}

export function getBlinkYouTubeClip(
  blink?: Pick<BlinkStory, 'id' | 'author_id' | 'mentions' | 'youtube_clip'> | null
): BlinkYouTubeClip | null {
  if (!blink) return null;
  if (blink.youtube_clip && YOUTUBE_VIDEO_ID_RE.test(blink.youtube_clip.videoId)) {
    return normalizeBlinkYouTubeClip(blink.youtube_clip, blink.author_id, blink.id);
  }
  if (!Array.isArray(blink.mentions)) return null;
  const entry = (blink.mentions as Array<any>).find(isBlinkYouTubeClipEntry);
  if (!entry) return null;
  return normalizeBlinkYouTubeClip(entry, blink.author_id, blink.id);
}

export function getBlinkStickers(mentions?: Array<any> | null): BlinkSticker[] {
  if (!Array.isArray(mentions)) return [];
  return mentions.filter(isBlinkStickerEntry);
}

export function getBlinkAddYoursEntries(
  blinks: BlinkStory[],
  chainId: string,
  viewerId: string | null | undefined,
  usersById?: Record<string, UserProfile>,
  mutedUserIds: string[] = [],
  followingLookup?: FollowingLookup
): { blink: BlinkStory; sticker: Extract<BlinkSticker, { stickerType: 'add_yours' }> }[] {
  if (!chainId) return [];
  const muted = new Set(mutedUserIds);
  const now = new Date();
  const entries: {
    blink: BlinkStory;
    sticker: Extract<BlinkSticker, { stickerType: 'add_yours' }>;
  }[] = [];

  for (const blink of blinks) {
    if (muted.has(blink.author_id)) continue;
    if (new Date(blink.expires_at) <= now) continue;
    if (!canViewerSeeBlink(blink, viewerId, usersById?.[blink.author_id], followingLookup, usersById)) {
      continue;
    }
    const match = getBlinkStickers(blink.mentions).find(
      (s): s is Extract<BlinkSticker, { stickerType: 'add_yours' }> =>
        s.stickerType === 'add_yours' && s.chainId === chainId
    );
    if (match) {
      entries.push({ blink, sticker: match });
    }
  }

  return entries.sort(
    (a, b) => new Date(b.blink.created_at).getTime() - new Date(a.blink.created_at).getTime()
  );
}

export function getBlinkMentionChips(mentions?: Array<any> | null) {
  if (!Array.isArray(mentions)) return [];
  return mentions.filter(
    (m) => !isBlinkStickerEntry(m) && !isBlinkYouTubeClipEntry(m) && typeof m?.userId === 'string'
  );
}

export function encodeBlinkMoodTag(moodTag: string | undefined, closeFriendsOnly: boolean): string {
  const clean = (moodTag || '').replace(CLOSE_FRIENDS_MOOD_PREFIX, '').trim();
  return closeFriendsOnly ? `${CLOSE_FRIENDS_MOOD_PREFIX}${clean}` : clean;
}

export function isCloseFriendsBlink(blink?: Pick<BlinkStory, 'mood_tag'> | null): boolean {
  return Boolean(blink?.mood_tag && blink.mood_tag.startsWith(CLOSE_FRIENDS_MOOD_PREFIX));
}

export function getBlinkDisplayMood(blink?: Pick<BlinkStory, 'mood_tag'> | null): string {
  if (!blink?.mood_tag) return '';
  return blink.mood_tag.startsWith(CLOSE_FRIENDS_MOOD_PREFIX)
    ? blink.mood_tag.slice(CLOSE_FRIENDS_MOOD_PREFIX.length)
    : blink.mood_tag;
}

export function encodeBlinkResharePayload(payload: BlinkResharePayload): string {
  return `${BLINK_RESHARE_PREFIX}${JSON.stringify(payload)}`;
}

export function parseBlinkResharePayload(imageUrl?: string | null): BlinkResharePayload | null {
  if (!imageUrl || !imageUrl.startsWith(BLINK_RESHARE_PREFIX)) return null;
  try {
    const raw = JSON.parse(imageUrl.slice(BLINK_RESHARE_PREFIX.length)) as Record<string, any>;
    if (raw?.kind === 'blink_repost' && typeof raw.originalBlinkId === 'string') {
      return {
        kind: 'blink_repost',
        originalBlinkId: String(raw.originalBlinkId),
        originalAuthorId: String(raw.originalAuthorId || ''),
        originalAuthorHandle: String(raw.originalAuthorHandle || 'user'),
        originalAuthorName: String(raw.originalAuthorName || 'Tashaan User'),
        originalAuthorAvatar: String(raw.originalAuthorAvatar || ''),
        originalMediaType: raw.originalMediaType === 'image' ? 'image' : 'text',
        originalImageUrl: typeof raw.originalImageUrl === 'string' ? raw.originalImageUrl : null,
        originalTextContent:
          typeof raw.originalTextContent === 'string' ? raw.originalTextContent : '',
        originalGradientStyle:
          typeof raw.originalGradientStyle === 'string'
            ? raw.originalGradientStyle
            : 'from-violet-600 via-fuchsia-600 to-pink-500',
        originalFontStyle:
          raw.originalFontStyle === 'serif' ||
          raw.originalFontStyle === 'mono' ||
          raw.originalFontStyle === 'bold' ||
          raw.originalFontStyle === 'sans'
            ? raw.originalFontStyle
            : 'bold',
        originalMoodTag: typeof raw.originalMoodTag === 'string' ? raw.originalMoodTag : '',
        originalCreatedAt: String(raw.originalCreatedAt || ''),
      };
    }
    if (raw?.kind === 'spark_reshare' && typeof raw.sparkId === 'string') {
      const sparkKind =
        raw.sparkKind === 'text' ||
        raw.sparkKind === 'poll' ||
        raw.sparkKind === 'repost' ||
        raw.sparkKind === 'thread'
          ? raw.sparkKind
          : 'photo';
      return {
        kind: 'spark_reshare',
        sparkId: String(raw.sparkId),
        authorId: String(raw.authorId || ''),
        authorHandle: String(raw.authorHandle || 'user'),
        authorName: String(raw.authorName || 'Tashaan User'),
        authorAvatar: String(raw.authorAvatar || ''),
        sparkKind,
        imageUrl: typeof raw.imageUrl === 'string' ? raw.imageUrl : null,
        caption: typeof raw.caption === 'string' ? raw.caption : '',
        textBody: typeof raw.textBody === 'string' ? raw.textBody : '',
        pollQuestion: typeof raw.pollQuestion === 'string' ? raw.pollQuestion : '',
        pollOptions: Array.isArray(raw.pollOptions) ? raw.pollOptions.map(String) : [],
        threadCount: typeof raw.threadCount === 'number' ? raw.threadCount : undefined,
        themeId: typeof raw.themeId === 'string' ? raw.themeId : undefined,
        fontStyle:
          raw.fontStyle === 'serif' ||
          raw.fontStyle === 'mono' ||
          raw.fontStyle === 'bold' ||
          raw.fontStyle === 'sans'
            ? raw.fontStyle
            : 'bold',
        location: typeof raw.location === 'string' ? raw.location : null,
        createdAt: String(raw.createdAt || ''),
      };
    }
    if (raw?.kind === 'vibe_recap' && typeof raw.archetype === 'string') {
      const themeId =
        raw.themeId === 'sunset' || raw.themeId === 'aurora' || raw.themeId === 'rose'
          ? raw.themeId
          : 'obsidian';
      return {
        kind: 'vibe_recap',
        userId: String(raw.userId || ''),
        handle: String(raw.handle || 'user'),
        displayName: String(raw.displayName || 'Tashaan User'),
        avatarUrl: String(raw.avatarUrl || ''),
        archetype: String(raw.archetype),
        archetypeTagline: String(raw.archetypeTagline || ''),
        themeId,
        sparksCount: Number(raw.sparksCount || 0),
        totalLikes: Number(raw.totalLikes || 0),
        bestStreak: Number(raw.bestStreak || 0),
        followersCount: Number(raw.followersCount || 0),
        topBuddyName: typeof raw.topBuddyName === 'string' ? raw.topBuddyName : undefined,
        topBuddyHandle: typeof raw.topBuddyHandle === 'string' ? raw.topBuddyHandle : undefined,
        anthemTitle: typeof raw.anthemTitle === 'string' ? raw.anthemTitle : undefined,
        anthemArtist: typeof raw.anthemArtist === 'string' ? raw.anthemArtist : undefined,
        periodLabel: String(raw.periodLabel || 'Tashaan Recap'),
      };
    }
    if (raw?.kind === 'ama_answer' && typeof raw.questionText === 'string') {
      return {
        kind: 'ama_answer',
        questionId: String(raw.questionId || ''),
        questionText: String(raw.questionText).slice(0, 180),
        promptText: typeof raw.promptText === 'string' ? raw.promptText.slice(0, 90) : undefined,
        answerText: String(raw.answerText || '').slice(0, 240),
        recipientId: String(raw.recipientId || ''),
        recipientHandle: String(raw.recipientHandle || 'user'),
        recipientName: String(raw.recipientName || 'Tashaan User'),
        recipientAvatar: String(raw.recipientAvatar || ''),
      };
    }
  } catch {
    return null;
  }
  return null;
}

export function getBlinkCoverImageUrl(
  blink?: Pick<BlinkStory, 'media_type' | 'image_url'> | null
): string | null {
  if (!blink?.image_url) return null;
  const reshare = parseBlinkResharePayload(blink.image_url);
  if (reshare) {
    if (reshare.kind === 'blink_repost') {
      return reshare.originalMediaType === 'image' && reshare.originalImageUrl
        ? reshare.originalImageUrl
        : null;
    }
    if (reshare.kind === 'spark_reshare') {
      return reshare.sparkKind === 'photo' && reshare.imageUrl ? reshare.imageUrl : null;
    }
    return null;
  }
  return blink.media_type === 'image' ? blink.image_url : null;
}

export function isUserMentionedInBlink(
  blink?: BlinkStory | null,
  user?: Pick<UserProfile, 'id' | 'handle'> | null
): boolean {
  if (!blink || !user) return false;
  if (blink.author_id === user.id) return false;
  const normalizedHandle = (user.handle || '').toLowerCase();
  if (
    getBlinkMentionChips(blink.mentions).some(
      (m) =>
        m.userId === user.id ||
        (normalizedHandle && (m.handle || '').toLowerCase() === normalizedHandle)
    )
  ) {
    return true;
  }
  if (normalizedHandle) {
    const inlineHandles = extractMentionHandles(blink.text_content);
    if (inlineHandles.includes(normalizedHandle)) {
      return true;
    }
  }
  return false;
}

export function buildBlinkRepostPayload(
  blink: BlinkStory,
  author?: UserProfile | null
): BlinkRepostPayload {
  const existing = parseBlinkResharePayload(blink.image_url);
  if (existing && existing.kind === 'blink_repost') {
    return existing;
  }
  return {
    kind: 'blink_repost',
    originalBlinkId: blink.id,
    originalAuthorId: blink.author_id,
    originalAuthorHandle: author?.handle || 'user',
    originalAuthorName: author?.display_name || 'Tashaan User',
    originalAuthorAvatar: author?.avatar_url || '',
    originalMediaType: blink.media_type,
    originalImageUrl:
      blink.media_type === 'image' && blink.image_url && !blink.image_url.startsWith(BLINK_RESHARE_PREFIX)
        ? blink.image_url
        : null,
    originalTextContent: blink.text_content || '',
    originalGradientStyle: blink.gradient_style || 'from-violet-600 via-fuchsia-600 to-pink-500',
    originalFontStyle: blink.font_style || 'bold',
    originalMoodTag: getBlinkDisplayMood(blink),
    originalCreatedAt: blink.created_at,
  };
}

export function buildSparkResharePayload(
  spark: SparkPost,
  author?: UserProfile | null,
  usersById?: Record<string, UserProfile>
): SparkReshareBlinkPayload {
  const parsed = parseSparkContent(spark.image_url);

  if (parsed.kind === 'repost' && !parsed.quoteText) {
    const origAuthor = usersById?.[parsed.repost.originalAuthorId];
    const nested = parseSparkContent(parsed.repost.originalImageUrl);
    if (nested.kind === 'photo') {
      return {
        kind: 'spark_reshare',
        sparkId: parsed.repost.originalSparkId || spark.id,
        authorId: parsed.repost.originalAuthorId || spark.author_id,
        authorHandle: origAuthor?.handle || parsed.repost.originalAuthorHandle,
        authorName: origAuthor?.display_name || parsed.repost.originalAuthorName,
        authorAvatar: origAuthor?.avatar_url || parsed.repost.originalAuthorAvatar,
        sparkKind: 'photo',
        imageUrl: nested.imageUrl,
        caption: parsed.repost.originalCaption,
        location: spark.location || null,
        createdAt: parsed.repost.originalCreatedAt || spark.created_at,
      };
    }
    if (nested.kind === 'text') {
      return {
        kind: 'spark_reshare',
        sparkId: parsed.repost.originalSparkId || spark.id,
        authorId: parsed.repost.originalAuthorId || spark.author_id,
        authorHandle: origAuthor?.handle || parsed.repost.originalAuthorHandle,
        authorName: origAuthor?.display_name || parsed.repost.originalAuthorName,
        authorAvatar: origAuthor?.avatar_url || parsed.repost.originalAuthorAvatar,
        sparkKind: 'text',
        textBody: nested.text,
        themeId: nested.themeId,
        fontStyle: nested.fontStyle,
        createdAt: parsed.repost.originalCreatedAt || spark.created_at,
      };
    }
    if (nested.kind === 'poll') {
      return {
        kind: 'spark_reshare',
        sparkId: parsed.repost.originalSparkId || spark.id,
        authorId: parsed.repost.originalAuthorId || spark.author_id,
        authorHandle: origAuthor?.handle || parsed.repost.originalAuthorHandle,
        authorName: origAuthor?.display_name || parsed.repost.originalAuthorName,
        authorAvatar: origAuthor?.avatar_url || parsed.repost.originalAuthorAvatar,
        sparkKind: 'poll',
        pollQuestion: nested.poll.question,
        pollOptions: nested.poll.options.slice(0, 4).map((o) => o.text),
        themeId: nested.themeId,
        createdAt: parsed.repost.originalCreatedAt || spark.created_at,
      };
    }
  }

  const base = {
    kind: 'spark_reshare' as const,
    sparkId: spark.id,
    authorId: spark.author_id,
    authorHandle: author?.handle || 'user',
    authorName: author?.display_name || 'Tashaan User',
    authorAvatar: author?.avatar_url || '',
    location: spark.location || null,
    createdAt: spark.created_at,
  };

  if (parsed.kind === 'photo') {
    return {
      ...base,
      sparkKind: 'photo',
      imageUrl: parsed.imageUrl,
      caption: spark.caption,
    };
  }

  if (parsed.kind === 'carousel') {
    return {
      ...base,
      sparkKind: 'photo',
      imageUrl: parsed.slides[0]?.imageUrl || null,
      caption: spark.caption,
    };
  }

  if (parsed.kind === 'text') {
    return {
      ...base,
      sparkKind: 'text',
      textBody: parsed.text,
      themeId: parsed.themeId,
      fontStyle: parsed.fontStyle,
    };
  }

  if (parsed.kind === 'poll') {
    return {
      ...base,
      sparkKind: 'poll',
      pollQuestion: parsed.poll.question,
      pollOptions: parsed.poll.options.slice(0, 4).map((o) => o.text),
      themeId: parsed.themeId,
    };
  }

  if (parsed.kind === 'thread') {
    return {
      ...base,
      sparkKind: 'thread',
      textBody: parsed.items[0]?.text || 'Spark Thread',
      threadCount: parsed.items.length,
      imageUrl: parsed.items.find((i) => i.imageUrl)?.imageUrl || null,
      themeId: parsed.themeId,
    };
  }

  return {
    ...base,
    sparkKind: 'repost',
    textBody: parsed.quoteText || `Reposted @${parsed.repost.originalAuthorHandle}`,
    caption: parsed.repost.originalCaption || '',
    themeId: parsed.themeId,
  };
}

export function canViewerSeeBlink(
  blink: BlinkStory,
  viewerId: string | null | undefined,
  author?: UserProfile | null,
  followingLookup?: FollowingLookup,
  usersById?: Record<string, UserProfile>
): boolean {
  if (author && !canViewerSeePrivateAccount(author, viewerId, followingLookup)) {
    return false;
  }
  const reshare = parseBlinkResharePayload(blink.image_url);
  if (reshare && usersById) {
    const origId =
      reshare.kind === 'blink_repost'
        ? reshare.originalAuthorId
        : reshare.kind === 'spark_reshare'
        ? reshare.authorId
        : null;
    const origAuthor = origId ? usersById[origId] : undefined;
    if (origAuthor && !canViewerSeePrivateAccount(origAuthor, viewerId, followingLookup)) {
      return false;
    }
  }
  if (!isCloseFriendsBlink(blink)) return true;
  if (!viewerId) return false;
  if (blink.author_id === viewerId) return true;
  const cfIds = author?.vault_settings?.closeFriendsIds || [];
  return cfIds.includes(viewerId);
}

export function blinkToHighlightItem(blink: BlinkStory): BlinkHighlightItem {
  const youtubeClip = getBlinkYouTubeClip(blink);
  return {
    id: blink.id,
    media_type: blink.media_type,
    image_url: blink.image_url || null,
    text_content: blink.text_content || '',
    gradient_style: blink.gradient_style || 'from-violet-600 via-fuchsia-600 to-pink-500',
    font_style: blink.font_style || 'bold',
    mood_tag: getBlinkDisplayMood(blink),
    music_track: blink.music_track || null,
    youtube_clip: youtubeClip,
    created_at: blink.created_at,
  };
}
