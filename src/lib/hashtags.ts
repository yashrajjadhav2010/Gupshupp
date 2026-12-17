import { SparkPost, UserProfile } from '../types';
import { canViewerSeeNote } from './notes';
import { FollowingLookup } from './privacy';
import { parseSparkContent } from './sparkContent';

const HASHTAG_REGEX = /(^|[\s([{"'])#([A-Za-z0-9_]{1,40})/g;

export interface TrendingHashtag {
  tag: string; // normalized lowercase without '#'
  displayTag: string; // preferred casing without '#'
  postsCount: number;
  notesCount: number;
  totalEngagement: number;
  latestAt: string;
  sampleSparkId?: string;
}

export function normalizeHashtag(raw: string): string {
  return raw.replace(/^#/, '').trim().toLowerCase();
}

export function extractHashtags(text?: string | null): { normalized: string; raw: string }[] {
  if (!text) return [];
  const seen = new Map<string, string>();
  const regex = new RegExp(HASHTAG_REGEX.source, 'g');
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const raw = (match[2] || '').trim();
    const norm = raw.toLowerCase();
    if (norm && !seen.has(norm)) {
      seen.set(norm, raw);
    }
  }
  return Array.from(seen.entries()).map(([normalized, raw]) => ({ normalized, raw }));
}

export function getSparkSearchableText(spark: Pick<SparkPost, 'image_url' | 'caption'>): string {
  const parsed = parseSparkContent(spark.image_url);
  if (parsed.kind === 'text') {
    return `${parsed.text} ${spark.caption || ''}`.trim();
  }
  if (parsed.kind === 'thread') {
    return `${parsed.items.map((i) => i.text).join(' ')} ${spark.caption || ''}`.trim();
  }
  if (parsed.kind === 'poll') {
    return `${parsed.poll.question} ${spark.caption || ''}`.trim();
  }
  if (parsed.kind === 'repost') {
    const nested = parseSparkContent(parsed.repost.originalImageUrl);
    const nestedText =
      nested.kind === 'text'
        ? nested.text
        : nested.kind === 'thread'
        ? nested.items.map((i) => i.text).join(' ')
        : nested.kind === 'poll'
        ? nested.poll.question
        : '';
    return `${parsed.quoteText || ''} ${spark.caption || ''} ${nestedText} ${parsed.repost.originalCaption || ''}`.trim();
  }
  return spark.caption || '';
}

export function filterSparksByHashtag(sparks: SparkPost[], rawTag: string): SparkPost[] {
  const target = normalizeHashtag(rawTag);
  if (!target) return [];
  return sparks.filter((spark) => {
    const tags = extractHashtags(getSparkSearchableText(spark));
    return tags.some((t) => t.normalized === target);
  });
}

export function computeTrendingHashtags(
  sparks: SparkPost[],
  users: UserProfile[],
  limit = 12,
  viewerId?: string | null,
  followingLookup?: FollowingLookup
): TrendingHashtag[] {
  const map = new Map<string, TrendingHashtag>();
  const nowIso = new Date().toISOString();

  for (const spark of sparks) {
    const tags = extractHashtags(getSparkSearchableText(spark));
    if (tags.length === 0) continue;
    const parsed = parseSparkContent(spark.image_url);
    const pollVotes =
      parsed.kind === 'poll'
        ? parsed.poll.options.reduce((sum, opt) => sum + opt.votes.length, 0)
        : 0;
    const engagement = (spark.likes?.length || 0) + (spark.comments_count || 0) + pollVotes;

    for (const { normalized, raw } of tags) {
      const existing = map.get(normalized);
      if (existing) {
        existing.postsCount += 1;
        existing.totalEngagement += engagement;
        if (spark.created_at > existing.latestAt) {
          existing.latestAt = spark.created_at;
          existing.sampleSparkId = spark.id;
        }
      } else {
        map.set(normalized, {
          tag: normalized,
          displayTag: raw,
          postsCount: 1,
          notesCount: 0,
          totalEngagement: engagement,
          latestAt: spark.created_at,
          sampleSparkId: spark.id,
        });
      }
    }
  }

  for (const u of users) {
    if (!u.active_note || u.active_note.expiresAt <= nowIso) continue;
    if (viewerId !== undefined) {
      if (!canViewerSeeNote(u, viewerId, followingLookup)) continue;
    } else if (u.is_private) {
      continue;
    }
    const tags = extractHashtags(u.active_note.text);
    for (const { normalized, raw } of tags) {
      const existing = map.get(normalized);
      if (existing) {
        existing.notesCount += 1;
        if (u.active_note.createdAt > existing.latestAt) {
          existing.latestAt = u.active_note.createdAt;
        }
      } else {
        map.set(normalized, {
          tag: normalized,
          displayTag: raw,
          postsCount: 0,
          notesCount: 1,
          totalEngagement: 1,
          latestAt: u.active_note.createdAt,
        });
      }
    }
  }

  return Array.from(map.values())
    .sort((a, b) => {
      const scoreA = a.postsCount * 3 + a.notesCount * 2 + a.totalEngagement;
      const scoreB = b.postsCount * 3 + b.notesCount * 2 + b.totalEngagement;
      if (scoreA !== scoreB) return scoreB - scoreA;
      return new Date(b.latestAt).getTime() - new Date(a.latestAt).getTime();
    })
    .slice(0, limit);
}
