import type { Express, Request, Response } from 'express';

export interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
}

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const SEARCH_CACHE_TTL_MS = 30 * 60 * 1000; // 30 min cache to conserve free YouTube quota
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 25;

const searchCache = new Map<string, { expiresAt: number; items: YouTubeSearchItem[] }>();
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

    const cacheKey = rawQ.toLowerCase();
    const cached = searchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ configured: true, cached: true, items: cached.items });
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

      const data = (await response.json()) as { items?: any[] };
      const items: YouTubeSearchItem[] = (data.items || [])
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

      if (searchCache.size > 200) {
        const oldestKey = searchCache.keys().next().value;
        if (oldestKey) searchCache.delete(oldestKey);
      }
      searchCache.set(cacheKey, { expiresAt: Date.now() + SEARCH_CACHE_TTL_MS, items });

      res.json({ configured: true, cached: false, items });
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
      const response = await fetch(oembedUrl, { signal: AbortSignal.timeout(6000) });
      if (!response.ok) {
        res.json({ item: fallback });
        return;
      }
      const data = (await response.json()) as {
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
        },
      });
    } catch {
      res.json({ item: fallback });
    }
  });
}
