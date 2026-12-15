import { Chat, MusicJamSession, MusicJamTrack } from '../types';

export const MUSIC_JAM_NICKNAME_KEY = '__music_jam__';
export const YOUTUBE_VIDEO_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

export interface YouTubeLookupResult {
  videoId: string;
  title: string;
  channel: string;
  thumbnail: string;
  durationSec?: number;
  embeddable?: boolean;
}

export interface YouTubeSearchResponse {
  configured: boolean;
  items: YouTubeLookupResult[];
  nextPageToken?: string;
  prevPageToken?: string;
  totalResults?: number;
  error?: string;
}

export const STARTER_JAM_TRACKS: YouTubeLookupResult[] = [
  {
    videoId: 'lTRiuFIWV54',
    title: '1 A.M Study Session [lofi hip hop]',
    channel: 'Lofi Girl',
    thumbnail: 'https://i.ytimg.com/vi/lTRiuFIWV54/mqdefault.jpg',
    durationSec: 3600,
    embeddable: true,
  },
  {
    videoId: 'n61ULEU7CO0',
    title: 'Best of lofi hip hop [beats to relax/study to]',
    channel: 'Lofi Girl',
    thumbnail: 'https://i.ytimg.com/vi/n61ULEU7CO0/mqdefault.jpg',
    durationSec: 3600,
    embeddable: true,
  },
  {
    videoId: '4xDzrJKXOOY',
    title: 'synthwave radio - beats to chill/game to',
    channel: 'Lofi Girl',
    thumbnail: 'https://i.ytimg.com/vi/4xDzrJKXOOY/mqdefault.jpg',
    durationSec: 3600,
    embeddable: true,
  },
  {
    videoId: '5yx6BWlEVcY',
    title: 'Chillhop Radio - jazzy & lofi hip hop beats',
    channel: 'Chillhop Music',
    thumbnail: 'https://i.ytimg.com/vi/5yx6BWlEVcY/mqdefault.jpg',
    durationSec: 3600,
    embeddable: true,
  },
];

export function extractYouTubeVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (YOUTUBE_VIDEO_ID_REGEX.test(trimmed)) return trimmed;

  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const url = new URL(withProto);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const candidate = url.pathname.split('/').filter(Boolean)[0] || '';
      return YOUTUBE_VIDEO_ID_REGEX.test(candidate) ? candidate : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = url.searchParams.get('v');
      if (vParam && YOUTUBE_VIDEO_ID_REGEX.test(vParam)) return vParam;

      const segments = url.pathname.split('/').filter(Boolean);
      if (
        segments.length >= 2 &&
        (segments[0] === 'shorts' || segments[0] === 'embed' || segments[0] === 'live')
      ) {
        return YOUTUBE_VIDEO_ID_REGEX.test(segments[1]) ? segments[1] : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function getChatMusicJam(chat?: Pick<Chat, 'nicknames'> | null): MusicJamSession | null {
  const raw = chat?.nicknames?.[MUSIC_JAM_NICKNAME_KEY];
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw) as Partial<MusicJamSession>;
    if (!parsed || typeof parsed !== 'object' || !parsed.active) return null;
    const isValidTrack = (t: any): t is MusicJamTrack =>
      Boolean(
        t &&
          typeof t === 'object' &&
          typeof t.videoId === 'string' &&
          YOUTUBE_VIDEO_ID_REGEX.test(t.videoId)
      );

    const currentTrack = isValidTrack(parsed.currentTrack) ? parsed.currentTrack : null;
    const queue = Array.isArray(parsed.queue) ? parsed.queue.filter(isValidTrack) : [];

    return {
      active: true,
      hostId: String(parsed.hostId || ''),
      currentTrack,
      queue,
      isPlaying: Boolean(parsed.isPlaying),
      positionSec: typeof parsed.positionSec === 'number' && Number.isFinite(parsed.positionSec)
        ? Math.max(0, parsed.positionSec)
        : 0,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      listeners: Array.isArray(parsed.listeners)
        ? parsed.listeners.filter((id): id is string => typeof id === 'string')
        : [],
      rev: typeof parsed.rev === 'number' && Number.isFinite(parsed.rev) ? parsed.rev : undefined,
      lastActionBy: typeof parsed.lastActionBy === 'string' ? parsed.lastActionBy : undefined,
      lastActionText: typeof parsed.lastActionText === 'string' ? parsed.lastActionText : undefined,
    };
  } catch {
    return null;
  }
}

export function computeSyncedJamPosition(session: MusicJamSession, nowMs = Date.now()): number {
  if (!session.isPlaying) return Math.max(0, session.positionSec || 0);
  const updatedMs = Date.parse(session.updatedAt);
  if (Number.isNaN(updatedMs)) return Math.max(0, session.positionSec || 0);
  const elapsedSec = Math.max(0, (nowMs - updatedMs) / 1000);
  return Math.max(0, (session.positionSec || 0) + elapsedSec);
}

export async function searchYouTubeTracks(
  query: string,
  options?: { pageToken?: string; musicOnly?: boolean }
): Promise<YouTubeSearchResponse> {
  const clean = query.trim();
  if (!clean) return { configured: true, items: [] };

  const params = new URLSearchParams({ q: clean });
  if (options?.pageToken) params.set('pageToken', options.pageToken);
  if (options?.musicOnly) params.set('musicOnly', '1');

  const res = await fetch(`/api/youtube/search?${params.toString()}`, {
    cache: 'no-store',
  });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return {
      configured: false,
      items: [],
      error: 'YouTube search backend is unavailable on this host. Paste any YouTube link above to play!',
    };
  }
  const data = (await res.json().catch(() => ({}))) as Partial<YouTubeSearchResponse>;
  return {
    configured: Boolean(data.configured),
    items: Array.isArray(data.items) ? data.items : [],
    nextPageToken: typeof data.nextPageToken === 'string' ? data.nextPageToken : undefined,
    prevPageToken: typeof data.prevPageToken === 'string' ? data.prevPageToken : undefined,
    totalResults: typeof data.totalResults === 'number' ? data.totalResults : undefined,
    error: data.error,
  };
}

export async function lookupYouTubeTrackById(videoId: string): Promise<YouTubeLookupResult | null> {
  if (!YOUTUBE_VIDEO_ID_REGEX.test(videoId)) return null;
  try {
    const res = await fetch(`/api/youtube/oembed?v=${encodeURIComponent(videoId)}`);
    if (!res.ok) {
      return {
        videoId,
        title: `YouTube Track (${videoId})`,
        channel: 'YouTube',
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      };
    }
    const data = (await res.json()) as { item?: YouTubeLookupResult };
    return (
      data.item || {
        videoId,
        title: `YouTube Track (${videoId})`,
        channel: 'YouTube',
        thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      }
    );
  } catch {
    return {
      videoId,
      title: `YouTube Track (${videoId})`,
      channel: 'YouTube',
      thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  }
}

export async function fetchYouTubeSearchStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/youtube/status', { cache: 'no-store' });
    const data = (await res.json().catch(() => ({}))) as { configured?: boolean };
    return Boolean(data.configured);
  } catch {
    return false;
  }
}
