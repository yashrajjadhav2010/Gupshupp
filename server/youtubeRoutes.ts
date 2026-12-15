import type { Express, Request, Response } from 'express';

export interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  durationSec?: number;
  embeddable?: boolean;
}

interface SearchCacheEntry {
  expiresAt: number;
  items: YouTubeSearchItem[];
  nextPageToken?: string;
  prevPageToken?: string;
  totalResults?: number;
}

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const SEARCH_CACHE_TTL_MS = 30 * 60 * 1000; // 30 min cache to conserve free YouTube quota
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 30;

const searchCache = new Map<string, SearchCacheEntry>();
const rateLimits = new Map<string, { count: number; resetAt: number }>();

function decodeBasicEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

export function parseIso8601Duration(iso?: unknown): number | undefined {
  if (typeof iso !== 'string' || !iso) return undefined;
  const match = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(iso.trim());
  if (!match) return undefined;
  const days = Number(match[1] || 0);
  const hours = Number(match[2] || 0);
  const mins = Number(match[3] || 0);
  const secs = Number(match[4] || 0);
  const total = days * 86400 + hours * 3600 + mins * 60 + secs;
  return Number.isFinite(total) && total > 0 ? total : undefined;
}

function safeYouTubeThumbnail(url: unknown, videoId: string): string {
  const fallback = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  if (typeof url !== 'string') return fallback;
  try {
    const parsed = new URL(url);
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname.endsWith('.ytimg.com') || parsed.hostname === 'i.ytimg.com')
    ) {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

function checkRateLimit(req: Request): boolean {
  const key = req.ip || 'unknown';
  const now = Date.now();
  if (rateLimits.size > 1000) {
    for (const [k, v] of rateLimits.entries()) {
      if (now > v.resetAt) rateLimits.delete(k);
    }
  }
  const entry = rateLimits.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimits.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

async function fetchVideoDetailsMap(
  videoIds: string[],
  apiKey: string
): Promise<Record<string, { durationSec?: number; embeddable: boolean }>> {
  if (videoIds.length === 0) return {};
  try {
    const detailParams = new URLSearchParams({
      part: 'contentDetails,status',
      id: videoIds.slice(0, 25).join(','),
      key: apiKey,
    });
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${detailParams.toString()}`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) return {};
    const json = (await res.json()) as { items?: any[] };
    const map: Record<string, { durationSec?: number; embeddable: boolean }> = {};
    for (const item of json.items || []) {
      const id = String(item?.id || '');
      if (!YOUTUBE_ID_REGEX.test(id)) continue;
      map[id] = {
        durationSec: parseIso8601Duration(item?.contentDetails?.duration),
        embeddable: item?.status?.embeddable !== false,
      };
    }
    return map;
  } catch {
    return {};
  }
}

export function attachYouTubeRoutes(app: Express): void {
  app.get('/api/youtube/status', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const configured = Boolean(process.env.YOUTUBE_API_KEY?.trim());
    res.json({ configured });
  });

  app.get('/api/youtube/search', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const apiKey = process.env.YOUTUBE_API_KEY?.trim();
    if (!apiKey) {
      res.json({ configured: false, items: [] });
      return;
    }

    const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQ) {
      res.status(400).json({ error: 'Search query is required.', configured: true, items: [] });
      return;
    }
    if (rawQ.length > 100) {
      res.status(400).json({ error: 'Search query is too long.', configured: true, items: [] });
      return;
    }

    const pageToken =
      typeof req.query.pageToken === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(req.query.pageToken.trim())
        ? req.query.pageToken.trim()
        : '';
    const musicOnly = req.query.musicOnly === '1' || req.query.musicOnly === 'true';

    const cacheKey = `${rawQ.toLowerCase()}::${musicOnly ? 'music' : 'all'}::${pageToken}`;
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({
        configured: true,
        cached: true,
        items: cached.items,
        nextPageToken: cached.nextPageToken,
        prevPageToken: cached.prevPageToken,
        totalResults: cached.totalResults,
      });
      return;
    }

    if (!checkRateLimit(req)) {
      res
        .status(429)
        .json({ error: 'Too many searches. Please wait a moment.', configured: true, items: [] });
      return;
    }

    try {
      const params = new URLSearchParams({
        part: 'snippet',
        type: 'video',
        videoEmbeddable: 'true',
        maxResults: '10',
        q: rawQ,
        key: apiKey,
      });
      if (musicOnly) {
        params.set('videoCategoryId', '10');
      }
      if (pageToken) {
        params.set('pageToken', pageToken);
      }

      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/search?${params.toString()}`,
        { signal: AbortSignal.timeout(8000) }
      );

      if (!response.ok) {
        const errPayload = await response.json().catch(() => ({}));
        const reason =
          (errPayload as any)?.error?.errors?.[0]?.reason ||
          (errPayload as any)?.error?.message ||
          'YouTube search unavailable';
        res.status(response.status === 403 ? 429 : 502).json({
          configured: true,
          error:
            reason === 'quotaExceeded'
              ? 'Daily free YouTube search quota reached. You can still paste any YouTube link!'
              : 'Could not search YouTube right now. Try pasting a YouTube link instead.',
          items: [],
        });
        return;
      }

      const data = (await response.json()) as {
        items?: any[];
        nextPageToken?: string;
        prevPageToken?: string;
        pageInfo?: { totalResults?: number };
      };
      const baseItems: YouTubeSearchItem[] = (data.items || [])
        .map((item) => {
          const videoId = String(item?.id?.videoId || '');
          if (!YOUTUBE_ID_REGEX.test(videoId)) return null;
          const snippet = item?.snippet || {};
          const rawThumb =
            snippet?.thumbnails?.medium?.url ||
            snippet?.thumbnails?.high?.url ||
            snippet?.thumbnails?.default?.url;
          return {
            videoId,
            title: decodeBasicEntities(String(snippet?.title || 'YouTube Track')),
            channel: decodeBasicEntities(String(snippet?.channelTitle || 'YouTube')),
            thumbnail: safeYouTubeThumbnail(rawThumb, videoId),
          };
        })
        .filter((x): x is YouTubeSearchItem => Boolean(x));

      const detailsMap = await fetchVideoDetailsMap(
        baseItems.map((b) => b.videoId),
        apiKey
      );

      const items: YouTubeSearchItem[] = baseItems
        .map((item) => {
          const det = detailsMap[item.videoId];
          if (!det) return item;
          return {
            ...item,
            durationSec: det.durationSec,
            embeddable: det.embeddable,
          };
        })
        .filter((item) => item.embeddable !== false);

      if (searchCache.size > 200) {
        const oldestKey = searchCache.keys().next().value;
        if (oldestKey) searchCache.delete(oldestKey);
      }
      const nextPageToken = typeof data.nextPageToken === 'string' ? data.nextPageToken : undefined;
      const prevPageToken = typeof data.prevPageToken === 'string' ? data.prevPageToken : undefined;
      const totalResults =
        typeof data.pageInfo?.totalResults === 'number' ? data.pageInfo.totalResults : undefined;

      searchCache.set(cacheKey, {
        expiresAt: Date.now() + SEARCH_CACHE_TTL_MS,
        items,
        nextPageToken,
        prevPageToken,
        totalResults,
      });

      res.json({
        configured: true,
        cached: false,
        items,
        nextPageToken,
        prevPageToken,
        totalResults,
      });
    } catch {
      res.status(502).json({
        configured: true,
        error: 'Network issue contacting YouTube. Paste any YouTube link directly instead.',
        items: [],
      });
    }
  });

  // Zero-quota YouTube metadata lookup for pasted links (hardcoded YouTube host + strict 11-char ID check)
  app.get('/api/youtube/oembed', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    const videoId = typeof req.query.v === 'string' ? req.query.v.trim() : '';
    if (!YOUTUBE_ID_REGEX.test(videoId)) {
      res.status(400).json({ error: 'Invalid YouTube video ID.' });
      return;
    }

    if (!checkRateLimit(req)) {
      res.status(429).json({ error: 'Too many requests. Please wait a moment.' });
      return;
    }

    const fallback: YouTubeSearchItem = {
      videoId,
      title: `YouTube Track (${videoId})`,
      channel: 'YouTube',
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };

    try {
      const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
      const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
      const apiKey = process.env.YOUTUBE_API_KEY?.trim();

      const [oembedRes, detailsMap] = await Promise.all([
        fetch(oembedUrl, { signal: AbortSignal.timeout(6000) }).catch(() => null),
        apiKey ? fetchVideoDetailsMap([videoId], apiKey) : Promise.resolve({}),
      ]);

      const det = (detailsMap as Record<string, { durationSec?: number; embeddable: boolean }>)[videoId];

      if (!oembedRes || !oembedRes.ok) {
        res.json({
          item: {
            ...fallback,
            ...(det ? { durationSec: det.durationSec, embeddable: det.embeddable } : {}),
          },
        });
        return;
      }
      const data = (await oembedRes.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      res.json({
        item: {
          videoId,
          title: decodeBasicEntities(String(data.title || fallback.title)),
          channel: decodeBasicEntities(String(data.author_name || fallback.channel)),
          thumbnail: safeYouTubeThumbnail(data.thumbnail_url, videoId),
          ...(det ? { durationSec: det.durationSec, embeddable: det.embeddable } : {}),
        },
      });
    } catch {
      res.json({ item: fallback });
    }
  });
}
