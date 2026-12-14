import process from 'node:process';

interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
}

interface ServerlessReq {
  method?: string;
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
}

interface ServerlessRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ServerlessRes;
  json: (body: unknown) => void;
}

const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;
const SEARCH_CACHE_TTL_MS = 30 * 60 * 1000;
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

function checkRateLimit(req: ServerlessReq): boolean {
  const rawFwd = req.headers?.['x-forwarded-for'];
  const ip = (Array.isArray(rawFwd) ? rawFwd[0] : rawFwd)?.split(',')[0]?.trim() || 'unknown';
  const now = Date.now();
  if (rateLimits.size > 1000) {
    for (const [k, v] of rateLimits.entries()) {
      if (now > v.resetAt) rateLimits.delete(k);
    }
  }
  const entry = rateLimits.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimits.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count += 1;
  return true;
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed', configured: true, items: [] });
    return;
  }

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  if (!apiKey) {
    res.status(200).json({ configured: false, items: [] });
    return;
  }

  const qParam = req.query?.q;
  const rawQ = (Array.isArray(qParam) ? qParam[0] : qParam || '').trim();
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
    res.status(200).json({ configured: true, cached: true, items: cached.items });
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

    res.status(200).json({ configured: true, cached: false, items });
  } catch {
    res.status(502).json({
      configured: true,
      error: 'Network issue contacting YouTube. Paste any YouTube link directly instead.',
      items: [],
    });
  }
}
