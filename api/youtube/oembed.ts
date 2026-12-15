import process from 'node:process';

interface YouTubeSearchItem {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  durationSec?: number;
  embeddable?: boolean;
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
const RATE_LIMIT_MAX = 30;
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

async function fetchSingleVideoDetails(
  videoId: string,
  apiKey?: string
): Promise<{ durationSec?: number; embeddable?: boolean }> {
  if (!apiKey) return {};
  try {
    const params = new URLSearchParams({
      part: 'contentDetails,status',
      id: videoId,
      key: apiKey,
    });
    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?${params.toString()}`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) return {};
    const json = (await res.json()) as { items?: any[] };
    const item = json.items?.[0];
    if (!item) return {};
    return {
      durationSec: parseIso8601Duration(item?.contentDetails?.duration),
      embeddable: item?.status?.embeddable !== false,
    };
  } catch {
    return {};
  }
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
    const apiKey = process.env.YOUTUBE_API_KEY?.trim();

    const [oembedRes, det] = await Promise.all([
      fetch(oembedUrl, { signal: AbortSignal.timeout(6000) }).catch(() => null),
      fetchSingleVideoDetails(videoId, apiKey),
    ]);

    if (!oembedRes || !oembedRes.ok) {
      res.status(200).json({
        item: {
          ...fallback,
          ...(det.durationSec !== undefined ? { durationSec: det.durationSec } : {}),
          ...(det.embeddable !== undefined ? { embeddable: det.embeddable } : {}),
        },
      });
      return;
    }
    const data = (await oembedRes.json()) as {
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
        ...(det.durationSec !== undefined ? { durationSec: det.durationSec } : {}),
        ...(det.embeddable !== undefined ? { embeddable: det.embeddable } : {}),
      },
    });
  } catch {
    res.status(200).json({ item: fallback });
  }
}
