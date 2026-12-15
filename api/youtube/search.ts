import process from 'node:process';

interface YouTubeSearchItem {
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

function parseIso8601Duration(iso?: unknown): number | undefined {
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

  const pageParam = req.query?.pageToken;
  const rawPage = (Array.isArray(pageParam) ? pageParam[0] : pageParam || '').trim();
  const pageToken = /^[A-Za-z0-9_-]{1,64}$/.test(rawPage) ? rawPage : '';

  const musicParam = req.query?.musicOnly;
  const rawMusic = Array.isArray(musicParam) ? musicParam[0] : musicParam;
  const musicOnly = rawMusic === '1' || rawMusic === 'true';

  const cacheKey = `${rawQ.toLowerCase()}::${musicOnly ? 'music' : 'all'}::${pageToken}`;
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.status(200).json({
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

    res.status(200).json({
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
}
