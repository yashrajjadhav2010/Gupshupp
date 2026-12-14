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
const RATE_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = 25;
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
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const vParam = req.query?.v;
  const videoId = (Array.isArray(vParam) ? vParam[0] : vParam || '').trim();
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
      res.status(200).json({ item: fallback });
      return;
    }
    const data = (await response.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };
    res.status(200).json({
      item: {
        videoId,
        title: decodeBasicEntities(String(data.title || fallback.title)),
        channel: decodeBasicEntities(String(data.author_name || fallback.channel)),
        thumbnail: safeYouTubeThumbnail(data.thumbnail_url, videoId),
      },
    });
  } catch {
    res.status(200).json({ item: fallback });
  }
}
