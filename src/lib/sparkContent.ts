import { PollData, SparkPost } from '../types';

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
    }
  | {
      kind: 'text';
      text: string;
      themeId: string;
      fontStyle: SparkFontStyle;
    }
  | {
      kind: 'poll';
      poll: PollData;
      themeId: string;
    }
  | {
      kind: 'repost';
      quoteText: string;
      themeId: string;
      repost: RepostedSparkSnapshot;
    }
  | {
      kind: 'thread';
      items: SparkThreadItem[];
      themeId: string;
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

export function encodeSparkTextPayload(payload: {
  text: string;
  themeId: string;
  fontStyle: SparkFontStyle;
}): string {
  return `${SPARK_PAYLOAD_PREFIX}${JSON.stringify({
    kind: 'text',
    text: payload.text.trim(),
    themeId: payload.themeId,
    fontStyle: payload.fontStyle,
  })}`;
}

export function encodeSparkPollPayload(payload: {
  poll: PollData;
  themeId: string;
}): string {
  return `${SPARK_PAYLOAD_PREFIX}${JSON.stringify({
    kind: 'poll',
    poll: payload.poll,
    themeId: payload.themeId,
  })}`;
}

export function encodeSparkRepostPayload(payload: {
  quoteText?: string;
  repost: RepostedSparkSnapshot;
  themeId?: string;
}): string {
  return `${SPARK_PAYLOAD_PREFIX}${JSON.stringify({
    kind: 'repost',
    quoteText: (payload.quoteText || '').trim(),
    themeId: payload.themeId || 'obsidian-slate',
    repost: payload.repost,
  })}`;
}

export function encodeSparkThreadPayload(payload: {
  items: SparkThreadItem[];
  themeId?: string;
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
  })}`;
}

export function isStructuredSparkUrl(imageUrl?: string | null): boolean {
  return Boolean(imageUrl && imageUrl.startsWith(SPARK_PAYLOAD_PREFIX));
}

export function parseSparkContent(imageUrl?: string | null): ParsedSparkContent {
  if (!imageUrl || !imageUrl.startsWith(SPARK_PAYLOAD_PREFIX)) {
    return { kind: 'photo', imageUrl: imageUrl || '' };
  }
  try {
    const raw = JSON.parse(imageUrl.slice(SPARK_PAYLOAD_PREFIX.length)) as Record<string, any>;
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
      };
    }
    if (raw?.kind === 'repost' && raw.repost && typeof raw.repost.originalSparkId === 'string') {
      const r = raw.repost;
      return {
        kind: 'repost',
        quoteText: typeof raw.quoteText === 'string' ? raw.quoteText : '',
        themeId: typeof raw.themeId === 'string' ? raw.themeId : 'obsidian-slate',
        repost: {
          originalSparkId: String(r.originalSparkId),
          originalAuthorId: String(r.originalAuthorId || ''),
          originalAuthorHandle: String(r.originalAuthorHandle || 'user'),
          originalAuthorName: String(r.originalAuthorName || 'GupShup User'),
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
        };
      }
    }
  } catch {
    // Fall back safely to photo
  }
  return { kind: 'photo', imageUrl };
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
