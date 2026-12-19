import {
  PollData,
  SparkAudience,
  SparkCarouselSlide,
  SparkCommentPolicy,
  SparkPhotoTag,
  SparkPost,
  UserProfile,
} from '../types';
import { canViewerSeePrivateAccount, FollowingLookup, isFollowingAuthor } from './privacy';

export const SPARK_PAYLOAD_PREFIX = 'gupshup:spark:v1:';

export type SparkPostKind = 'photo' | 'text' | 'poll' | 'thread';
export type SparkFontStyle = 'sans' | 'serif' | 'mono' | 'bold';

export interface SparkThreadItem {
  id: string;
  text: string;
  imageUrl?: string | null;
}

export interface SparkTheme {
  id: string;
  name: string;
  bgClass: string;
  ambientClass: string;
  swatchClass: string;
  accentBarClass: string;
}

export const SPARK_THEMES: SparkTheme[] = [
  {
    id: 'midnight-violet',
    name: 'Violet',
    bgClass: 'bg-gradient-to-br from-[#1d103b] via-[#3b1261] to-[#0f172a]',
    ambientClass: 'bg-gradient-to-br from-violet-900/60 via-fuchsia-900/50 to-slate-950',
    swatchClass: 'bg-gradient-to-br from-violet-500 via-fuchsia-500 to-indigo-600',
    accentBarClass: 'bg-gradient-to-r from-violet-500/55 to-fuchsia-500/55',
  },
  {
    id: 'velvet-rose',
    name: 'Rose',
    bgClass: 'bg-gradient-to-br from-[#3b0b28] via-[#7a1647] to-[#17091b]',
    ambientClass: 'bg-gradient-to-br from-rose-900/60 via-pink-900/45 to-zinc-950',
    swatchClass: 'bg-gradient-to-br from-rose-500 via-pink-500 to-fuchsia-700',
    accentBarClass: 'bg-gradient-to-r from-rose-500/55 to-pink-500/55',
  },
  {
    id: 'ocean-pulse',
    name: 'Ocean',
    bgClass: 'bg-gradient-to-br from-[#071c2f] via-[#0e4466] to-[#081326]',
    ambientClass: 'bg-gradient-to-br from-sky-900/60 via-cyan-900/45 to-slate-950',
    swatchClass: 'bg-gradient-to-br from-sky-400 via-cyan-500 to-blue-700',
    accentBarClass: 'bg-gradient-to-r from-sky-500/55 to-cyan-500/55',
  },
  {
    id: 'emerald-dusk',
    name: 'Emerald',
    bgClass: 'bg-gradient-to-br from-[#06241d] via-[#0c513f] to-[#07171a]',
    ambientClass: 'bg-gradient-to-br from-emerald-900/60 via-teal-900/45 to-slate-950',
    swatchClass: 'bg-gradient-to-br from-emerald-400 via-teal-500 to-emerald-700',
    accentBarClass: 'bg-gradient-to-r from-emerald-500/55 to-teal-500/55',
  },
  {
    id: 'amber-noir',
    name: 'Amber',
    bgClass: 'bg-gradient-to-br from-[#2b1708] via-[#6b3410] to-[#120d0a]',
    ambientClass: 'bg-gradient-to-br from-amber-900/55 via-orange-900/45 to-stone-950',
    swatchClass: 'bg-gradient-to-br from-amber-400 via-orange-500 to-rose-600',
    accentBarClass: 'bg-gradient-to-r from-amber-500/55 to-orange-500/55',
  },
  {
    id: 'obsidian-slate',
    name: 'Obsidian',
    bgClass: 'bg-gradient-to-br from-[#12131c] via-[#1d2030] to-[#090a10]',
    ambientClass: 'bg-gradient-to-br from-zinc-900/80 via-slate-900/70 to-black',
    swatchClass: 'bg-gradient-to-br from-zinc-500 via-zinc-700 to-zinc-900',
    accentBarClass: 'bg-gradient-to-r from-zinc-400/45 to-slate-300/45',
  },
];

export interface SparkCollabMeta {
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string;
  status: 'pending' | 'accepted';
}

export interface SparkControlsMeta {
  collab?: SparkCollabMeta | null;
  hideLikes?: boolean;
  commentPolicy?: SparkCommentPolicy;
  audience?: SparkAudience;
}

export interface RepostedSparkSnapshot {
  originalSparkId: string;
  originalAuthorId: string;
  originalAuthorHandle: string;
  originalAuthorName: string;
  originalAuthorAvatar: string;
  originalCreatedAt: string;
  originalImageUrl: string;
  originalCaption: string;
}

export type ParsedSparkContent =
  | {
      kind: 'photo';
      imageUrl: string;
      photoTags?: SparkPhotoTag[];
      altText?: string;
      collab?: SparkCollabMeta | null;
      hideLikes?: boolean;
      commentPolicy?: SparkCommentPolicy;
      audience?: SparkAudience;
    }
  | {
      kind: 'carousel';
      slides: SparkCarouselSlide[];
      collab?: SparkCollabMeta | null;
      hideLikes?: boolean;
      commentPolicy?: SparkCommentPolicy;
      audience?: SparkAudience;
    }
  | {
      kind: 'text';
      text: string;
      themeId: string;
      fontStyle: SparkFontStyle;
      collab?: SparkCollabMeta | null;
      hideLikes?: boolean;
      commentPolicy?: SparkCommentPolicy;
      audience?: SparkAudience;
    }
  | {
      kind: 'poll';
      poll: PollData;
      themeId: string;
      collab?: SparkCollabMeta | null;
      hideLikes?: boolean;
      commentPolicy?: SparkCommentPolicy;
      audience?: SparkAudience;
    }
  | {
      kind: 'repost';
      quoteText: string;
      themeId: string;
      repost: RepostedSparkSnapshot;
      collab?: SparkCollabMeta | null;
      hideLikes?: boolean;
      commentPolicy?: SparkCommentPolicy;
      audience?: SparkAudience;
    }
  | {
      kind: 'thread';
      items: SparkThreadItem[];
      themeId: string;
      collab?: SparkCollabMeta | null;
      hideLikes?: boolean;
      commentPolicy?: SparkCommentPolicy;
      audience?: SparkAudience;
    };

export function getSparkTheme(themeId?: string): SparkTheme {
  return SPARK_THEMES.find((t) => t.id === themeId) || SPARK_THEMES[0];
}

export function getSparkFontClass(fontStyle?: SparkFontStyle): string {
  switch (fontStyle) {
    case 'serif':
      return 'font-serif font-semibold';
    case 'mono':
      return 'font-mono font-semibold';
    case 'bold':
      return 'font-sans font-black tracking-tight';
    default:
      return 'font-sans font-bold tracking-tight';
  }
}

function sanitizeCollab(raw: any): SparkCollabMeta | null {
  if (!raw || typeof raw !== 'object' || typeof raw.userId !== 'string' || !raw.userId.trim()) {
    return null;
  }
  return {
    userId: String(raw.userId),
    handle: String(raw.handle || 'user'),
    displayName: String(raw.displayName || 'Co-Author'),
    avatarUrl: String(raw.avatarUrl || ''),
    status: raw.status === 'accepted' ? 'accepted' : 'pending',
  };
}

function sanitizePhotoTags(raw: any): SparkPhotoTag[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SparkPhotoTag[] = [];
  for (const t of raw) {
    if (!t || typeof t !== 'object' || typeof t.userId !== 'string' || !t.userId.trim()) continue;
    if (seen.has(t.userId)) continue;
    seen.add(t.userId);
    out.push({
      userId: String(t.userId),
      handle: String(t.handle || 'user'),
      displayName: String(t.displayName || 'User'),
      x: Math.max(8, Math.min(92, Number(t.x) || 50)),
      y: Math.max(10, Math.min(90, Number(t.y) || 50)),
    });
  }
  return out.slice(0, 12);
}

function sanitizeCommentPolicy(raw: any): SparkCommentPolicy {
  if (raw === 'followers' || raw === 'off') return raw;
  return 'everyone';
}

function sanitizeAudience(raw: any): SparkAudience {
  return raw === 'close_friends' ? 'close_friends' : 'everyone';
}

function sanitizeAltText(raw: any): string {
  return typeof raw === 'string' ? raw.trim().slice(0, 220) : '';
}

function buildMetaFields(payload: SparkControlsMeta): Record<string, any> {
  return {
    ...(payload.collab ? { collab: payload.collab } : {}),
    ...(payload.hideLikes ? { hideLikes: true } : {}),
    ...(payload.commentPolicy && payload.commentPolicy !== 'everyone'
      ? { commentPolicy: payload.commentPolicy }
      : {}),
    ...(payload.audience === 'close_friends' ? { audience: 'close_friends' } : {}),
  };
}

export function encodeSparkPhotoPayload(payload: {
  imageUrl: string;
  photoTags?: SparkPhotoTag[];
  altText?: string;
  collab?: SparkCollabMeta | null;
  hideLikes?: boolean;
  commentPolicy?: SparkCommentPolicy;
  audience?: SparkAudience;
}): string {
  const tags = sanitizePhotoTags(payload.photoTags);
  const altText = sanitizeAltText(payload.altText);
  const hasMeta =
    Boolean(payload.collab) ||
    tags.length > 0 ||
    Boolean(altText) ||
    Boolean(payload.hideLikes) ||
    payload.audience === 'close_friends' ||
    (payload.commentPolicy && payload.commentPolicy !== 'everyone');

  if (!hasMeta) return payload.imageUrl;
  return `${SPARK_PAYLOAD_PREFIX}${JSON.stringify({
    kind: 'photo',
    imageUrl: payload.imageUrl,
    ...(tags.length > 0 ? { photoTags: tags } : {}),
    ...(altText ? { altText } : {}),
    ...buildMetaFields(payload),
  })}`;
}

export function encodeSparkCarouselPayload(payload: {
  slides: SparkCarouselSlide[];
  collab?: SparkCollabMeta | null;
  hideLikes?: boolean;
  commentPolicy?: SparkCommentPolicy;
  audience?: SparkAudience;
}): string {
  const cleanedSlides = payload.slides
    .filter((s) => typeof s.imageUrl === 'string' && s.imageUrl.trim().length > 0)
    .slice(0, 10)
    .map((s) => {
      const tags = sanitizePhotoTags(s.tags);
      const alt = sanitizeAltText(s.alt);
      return {
        imageUrl: s.imageUrl,
        ...(tags.length > 0 ? { tags } : {}),
        ...(alt ? { alt } : {}),
      };
    });

  if (cleanedSlides.length === 1) {
    return encodeSparkPhotoPayload({
      imageUrl: cleanedSlides[0].imageUrl,
      photoTags: cleanedSlides[0].tags,
      altText: cleanedSlides[0].alt,
      collab: payload.collab,
      hideLikes: payload.hideLikes,
      commentPolicy: payload.commentPolicy,
      audience: payload.audience,
    });
  }

  return `${SPARK_PAYLOAD_PREFIX}${JSON.stringify({
    kind: 'carousel',
    slides: cleanedSlides,
    ...buildMetaFields(payload),
  })}`;
}

export function encodeSparkTextPayload(payload: {
  text: string;
  themeId: string;
  fontStyle: SparkFontStyle;
  collab?: SparkCollabMeta | null;
  hideLikes?: boolean;
  commentPolicy?: SparkCommentPolicy;
  audience?: SparkAudience;
}): string {
  return `${SPARK_PAYLOAD_PREFIX}${JSON.stringify({
    kind: 'text',
    text: payload.text.trim(),
    themeId: payload.themeId,
    fontStyle: payload.fontStyle,
    ...buildMetaFields(payload),
  })}`;
}

export function encodeSparkPollPayload(payload: {
  poll: PollData;
  themeId: string;
  collab?: SparkCollabMeta | null;
  hideLikes?: boolean;
  commentPolicy?: SparkCommentPolicy;
  audience?: SparkAudience;
}): string {
  return `${SPARK_PAYLOAD_PREFIX}${JSON.stringify({
    kind: 'poll',
    poll: payload.poll,
    themeId: payload.themeId,
    ...buildMetaFields(payload),
  })}`;
}

export function encodeSparkRepostPayload(payload: {
  quoteText?: string;
  repost: RepostedSparkSnapshot;
  themeId?: string;
  collab?: SparkCollabMeta | null;
  hideLikes?: boolean;
  commentPolicy?: SparkCommentPolicy;
  audience?: SparkAudience;
}): string {
  return `${SPARK_PAYLOAD_PREFIX}${JSON.stringify({
    kind: 'repost',
    quoteText: (payload.quoteText || '').trim(),
    themeId: payload.themeId || 'obsidian-slate',
    repost: payload.repost,
    ...buildMetaFields(payload),
  })}`;
}

export function encodeSparkThreadPayload(payload: {
  items: SparkThreadItem[];
  themeId?: string;
  collab?: SparkCollabMeta | null;
  hideLikes?: boolean;
  commentPolicy?: SparkCommentPolicy;
  audience?: SparkAudience;
}): string {
  const cleaned = payload.items
    .map((item, idx) => ({
      id: item.id || `t_${Date.now()}_${idx}`,
      text: item.text.trim(),
      imageUrl: item.imageUrl || null,
    }))
    .filter((item) => item.text.length > 0 || Boolean(item.imageUrl));
  return `${SPARK_PAYLOAD_PREFIX}${JSON.stringify({
    kind: 'thread',
    themeId: payload.themeId || 'obsidian-slate',
    items: cleaned,
    ...buildMetaFields(payload),
  })}`;
}

export function isStructuredSparkUrl(imageUrl?: string | null): boolean {
  if (!imageUrl || !imageUrl.startsWith(SPARK_PAYLOAD_PREFIX)) return false;
  const k = parseSparkContent(imageUrl).kind;
  return k !== 'photo' && k !== 'carousel';
}

export function parseSparkContent(imageUrl?: string | null): ParsedSparkContent {
  if (!imageUrl || !imageUrl.startsWith(SPARK_PAYLOAD_PREFIX)) {
    return { kind: 'photo', imageUrl: imageUrl || '', photoTags: [], collab: null };
  }
  try {
    const raw = JSON.parse(imageUrl.slice(SPARK_PAYLOAD_PREFIX.length)) as Record<string, any>;
    const collab = sanitizeCollab(raw?.collab);
    const hideLikes = Boolean(raw?.hideLikes);
    const commentPolicy = sanitizeCommentPolicy(raw?.commentPolicy);
    const audience = sanitizeAudience(raw?.audience);

    if (raw?.kind === 'photo' && typeof raw.imageUrl === 'string') {
      return {
        kind: 'photo',
        imageUrl: raw.imageUrl,
        photoTags: sanitizePhotoTags(raw.photoTags),
        altText: sanitizeAltText(raw.altText) || undefined,
        collab,
        hideLikes,
        commentPolicy,
        audience,
      };
    }
    if (raw?.kind === 'carousel' && Array.isArray(raw.slides) && raw.slides.length > 0) {
      const slides: SparkCarouselSlide[] = raw.slides
        .filter((s: any) => s && typeof s.imageUrl === 'string' && s.imageUrl.trim())
        .map((s: any) => {
          const alt = sanitizeAltText(s.alt);
          return {
            imageUrl: String(s.imageUrl),
            tags: sanitizePhotoTags(s.tags),
            ...(alt ? { alt } : {}),
          };
        });
      if (slides.length > 0) {
        return {
          kind: 'carousel',
          slides,
          collab,
          hideLikes,
          commentPolicy,
          audience,
        };
      }
    }
    if (raw?.kind === 'text' && typeof raw.text === 'string') {
      const fontStyle: SparkFontStyle =
        raw.fontStyle === 'serif' ||
        raw.fontStyle === 'mono' ||
        raw.fontStyle === 'bold' ||
        raw.fontStyle === 'sans'
          ? raw.fontStyle
          : 'bold';
      return {
        kind: 'text',
        text: raw.text,
        themeId: typeof raw.themeId === 'string' ? raw.themeId : SPARK_THEMES[0].id,
        fontStyle,
        collab,
        hideLikes,
        commentPolicy,
        audience,
      };
    }
    if (raw?.kind === 'poll' && raw.poll && Array.isArray(raw.poll.options)) {
      const poll: PollData = {
        question: String(raw.poll.question || ''),
        allowMultiple: Boolean(raw.poll.allowMultiple),
        options: raw.poll.options.map((o: any, idx: number) => ({
          id: String(o?.id || `opt_${idx}`),
          text: String(o?.text || ''),
          votes: Array.isArray(o?.votes) ? o.votes.map(String) : [],
        })),
      };
      return {
        kind: 'poll',
        poll,
        themeId: typeof raw.themeId === 'string' ? raw.themeId : SPARK_THEMES[0].id,
        collab,
        hideLikes,
        commentPolicy,
        audience,
      };
    }
    if (raw?.kind === 'repost' && raw.repost && typeof raw.repost.originalSparkId === 'string') {
      const r = raw.repost;
      return {
        kind: 'repost',
        quoteText: typeof raw.quoteText === 'string' ? raw.quoteText : '',
        themeId: typeof raw.themeId === 'string' ? raw.themeId : 'obsidian-slate',
        collab,
        hideLikes,
        commentPolicy,
        audience,
        repost: {
          originalSparkId: String(r.originalSparkId),
          originalAuthorId: String(r.originalAuthorId || ''),
          originalAuthorHandle: String(r.originalAuthorHandle || 'user'),
          originalAuthorName: String(r.originalAuthorName || 'Tashaan User'),
          originalAuthorAvatar: String(r.originalAuthorAvatar || ''),
          originalCreatedAt: String(r.originalCreatedAt || ''),
          originalImageUrl: String(r.originalImageUrl || ''),
          originalCaption: String(r.originalCaption || ''),
        },
      };
    }
    if (raw?.kind === 'thread' && Array.isArray(raw.items) && raw.items.length > 0) {
      const items: SparkThreadItem[] = raw.items
        .map((item: any, idx: number) => ({
          id: String(item?.id || `t_${idx}`),
          text: String(item?.text || ''),
          imageUrl: typeof item?.imageUrl === 'string' && item.imageUrl ? item.imageUrl : null,
        }))
        .filter((item: SparkThreadItem) => item.text.trim().length > 0 || Boolean(item.imageUrl));
      if (items.length > 0) {
        return {
          kind: 'thread',
          items,
          themeId: typeof raw.themeId === 'string' ? raw.themeId : 'obsidian-slate',
          collab,
          hideLikes,
          commentPolicy,
          audience,
        };
      }
    }
  } catch {
    // Fall back safely to photo
  }
  return { kind: 'photo', imageUrl, photoTags: [], collab: null };
}

export function getSparkCollab(spark: Pick<SparkPost, 'image_url'>): SparkCollabMeta | null {
  return parseSparkContent(spark.image_url).collab || null;
}

export function getSparkPhotoTags(spark: Pick<SparkPost, 'image_url'>): SparkPhotoTag[] {
  const parsed = parseSparkContent(spark.image_url);
  if (parsed.kind === 'photo') return parsed.photoTags || [];
  if (parsed.kind === 'carousel') {
    const map = new Map<string, SparkPhotoTag>();
    for (const slide of parsed.slides) {
      for (const tag of slide.tags || []) {
        if (!map.has(tag.userId)) map.set(tag.userId, tag);
      }
    }
    return Array.from(map.values());
  }
  return [];
}

export function getSparkPrimaryImageUrl(imageUrl?: string | null): string | null {
  const parsed = parseSparkContent(imageUrl);
  if (parsed.kind === 'photo') return parsed.imageUrl || null;
  if (parsed.kind === 'carousel') return parsed.slides[0]?.imageUrl || null;
  if (parsed.kind === 'thread') return parsed.items.find((i) => i.imageUrl)?.imageUrl || null;
  return null;
}

export function getSparkCommentPolicy(spark: Pick<SparkPost, 'image_url'>): SparkCommentPolicy {
  return parseSparkContent(spark.image_url).commentPolicy || 'everyone';
}

export function getSparkAudience(spark: Pick<SparkPost, 'image_url'>): SparkAudience {
  return parseSparkContent(spark.image_url).audience || 'everyone';
}

export function canViewerSeeSpark(
  spark: Pick<SparkPost, 'author_id' | 'image_url'>,
  viewerId?: string | null,
  author?: UserProfile | null,
  followingLookup?: FollowingLookup,
  usersById?: Record<string, UserProfile>
): boolean {
  if (author?.is_private) {
    if (!viewerId) return false;
    const isAuthorOrAcceptedCollab = isSparkAuthorOrCollab(spark, viewerId);
    if (!isAuthorOrAcceptedCollab && !isFollowingAuthor(followingLookup, viewerId, spark.author_id)) {
      return false;
    }
  }

  const parsed = parseSparkContent(spark.image_url);
  if (parsed.kind === 'repost' && usersById) {
    const origAuthor = usersById[parsed.repost.originalAuthorId];
    if (origAuthor && !canViewerSeePrivateAccount(origAuthor, viewerId, followingLookup)) {
      return false;
    }
  }

  const audience = parsed.audience || 'everyone';
  if (audience !== 'close_friends') return true;
  if (!viewerId) return false;
  if (isSparkAuthorOrCollab(spark, viewerId)) return true;
  const closeFriends = author?.vault_settings?.closeFriendsIds || [];
  return closeFriends.includes(viewerId);
}

export function getSparkPhotoAlt(
  spark: Pick<SparkPost, 'image_url'>,
  slideIndex = 0
): string {
  const parsed = parseSparkContent(spark.image_url);
  if (parsed.kind === 'photo') return parsed.altText || '';
  if (parsed.kind === 'carousel') return parsed.slides[slideIndex]?.alt || '';
  return '';
}

export function isSparkLikeCountHidden(
  spark: Pick<SparkPost, 'image_url'>,
  viewerHideAll?: boolean
): boolean {
  return Boolean(viewerHideAll || parseSparkContent(spark.image_url).hideLikes);
}

export function isSparkAuthorOrCollab(
  spark: Pick<SparkPost, 'author_id' | 'image_url'>,
  userId?: string | null
): boolean {
  if (!userId) return false;
  if (spark.author_id === userId) return true;
  const collab = getSparkCollab(spark);
  return Boolean(collab && collab.userId === userId && collab.status === 'accepted');
}

export function updateSparkControlsInImageUrl(
  imageUrl: string,
  patch: {
    collab?: SparkCollabMeta | null;
    hideLikes?: boolean;
    commentPolicy?: SparkCommentPolicy;
    audience?: SparkAudience;
  }
): string {
  const parsed = parseSparkContent(imageUrl);
  const nextCollab = patch.collab !== undefined ? patch.collab : parsed.collab || null;
  const nextHideLikes = patch.hideLikes !== undefined ? patch.hideLikes : Boolean(parsed.hideLikes);
  const nextPolicy =
    patch.commentPolicy !== undefined ? patch.commentPolicy : parsed.commentPolicy || 'everyone';
  const nextAudience: SparkAudience =
    patch.audience !== undefined ? patch.audience : parsed.audience || 'everyone';

  if (parsed.kind === 'photo') {
    return encodeSparkPhotoPayload({
      imageUrl: parsed.imageUrl,
      photoTags: parsed.photoTags,
      altText: parsed.altText,
      collab: nextCollab,
      hideLikes: nextHideLikes,
      commentPolicy: nextPolicy,
      audience: nextAudience,
    });
  }
  if (parsed.kind === 'carousel') {
    return encodeSparkCarouselPayload({
      slides: parsed.slides,
      collab: nextCollab,
      hideLikes: nextHideLikes,
      commentPolicy: nextPolicy,
      audience: nextAudience,
    });
  }
  if (parsed.kind === 'text') {
    return encodeSparkTextPayload({
      text: parsed.text,
      themeId: parsed.themeId,
      fontStyle: parsed.fontStyle,
      collab: nextCollab,
      hideLikes: nextHideLikes,
      commentPolicy: nextPolicy,
      audience: nextAudience,
    });
  }
  if (parsed.kind === 'poll') {
    return encodeSparkPollPayload({
      poll: parsed.poll,
      themeId: parsed.themeId,
      collab: nextCollab,
      hideLikes: nextHideLikes,
      commentPolicy: nextPolicy,
      audience: nextAudience,
    });
  }
  if (parsed.kind === 'thread') {
    return encodeSparkThreadPayload({
      items: parsed.items,
      themeId: parsed.themeId,
      collab: nextCollab,
      hideLikes: nextHideLikes,
      commentPolicy: nextPolicy,
      audience: nextAudience,
    });
  }
  return encodeSparkRepostPayload({
    quoteText: parsed.quoteText,
    repost: parsed.repost,
    themeId: parsed.themeId,
    collab: nextCollab,
    hideLikes: nextHideLikes,
    commentPolicy: nextPolicy,
    audience: nextAudience,
  });
}

export function updateSparkCollabInImageUrl(
  imageUrl: string,
  nextCollab: SparkCollabMeta | null
): string {
  return updateSparkControlsInImageUrl(imageUrl, { collab: nextCollab });
}

export function toggleSparkPollVote(
  poll: PollData,
  optionId: string,
  userId: string
): PollData {
  const options = poll.options.map((opt) => {
    const hasVoted = opt.votes.includes(userId);
    if (opt.id === optionId) {
      return {
        ...opt,
        votes: hasVoted ? opt.votes.filter((id) => id !== userId) : [...opt.votes, userId],
      };
    }
    if (!poll.allowMultiple && hasVoted) {
      return {
        ...opt,
        votes: opt.votes.filter((id) => id !== userId),
      };
    }
    return opt;
  });
  return { ...poll, options };
}

export function getSparkSummaryText(spark: Pick<SparkPost, 'image_url' | 'caption'>): string {
  const parsed = parseSparkContent(spark.image_url);
  if (parsed.kind === 'poll') {
    return parsed.poll.question || spark.caption || 'Vote in this poll';
  }
  if (parsed.kind === 'text') {
    return parsed.text || spark.caption || 'Check out this Spark!';
  }
  if (parsed.kind === 'thread') {
    const first = parsed.items[0]?.text || 'Spark Thread';
    return `${first}${parsed.items.length > 1 ? ` (1/${parsed.items.length})` : ''}`;
  }
  if (parsed.kind === 'carousel') {
    return spark.caption || `Photo album (${parsed.slides.length} photos)`;
  }
  if (parsed.kind === 'repost') {
    if (parsed.quoteText) return parsed.quoteText;
    const nested = parseSparkContent(parsed.repost.originalImageUrl);
    if (nested.kind === 'text') return nested.text;
    if (nested.kind === 'poll') return nested.poll.question;
    if (nested.kind === 'thread') return nested.items[0]?.text || 'Reposted thread';
    return parsed.repost.originalCaption || `Reposted @${parsed.repost.originalAuthorHandle}`;
  }
  return spark.caption || 'Check out this Spark!';
}

export function formatSparkTweetTime(iso?: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const date = d.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  return `${time} · ${date}`;
}

export function formatSparkRelativeShort(iso?: string | null): string {
  if (!iso) return '';
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return 'now';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(ms).toLocaleDateString([], { month: 'short', day: 'numeric' });
}
