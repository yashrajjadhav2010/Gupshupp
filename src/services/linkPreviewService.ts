export interface LinkPreviewData {
  url: string;
  finalUrl: string;
  domain: string;
  title: string;
  description: string;
  siteName: string;
  image: string | null;
  favicon: string | null;
  kind: 'article' | 'video' | 'image';
}

export interface TextLinkSegment {
  type: 'text' | 'url';
  value: string;
  href?: string;
}

const URL_TOKEN_RE = /(https?:\/\/[^\s<>"'`]+)/gi;
const NEGATIVE_CACHE_MS = 5 * 60 * 1000;
const POSITIVE_CACHE_MS = 30 * 60 * 1000;

interface ClientCacheEntry {
  data: LinkPreviewData | null;
  expiresAt: number;
}

const clientPreviewCache = new Map<string, ClientCacheEntry>();
const pendingPreviewRequests = new Map<string, Promise<LinkPreviewData | null>>();

function trimTrailingPunctuation(rawUrl: string): { clean: string; trailing: string } {
  let clean = rawUrl;
  let trailing = '';
  const trailingPunct = new Set(['.', ',', '!', '?', ';', ':', '"', "'", '>', ']']);

  while (clean.length > 0) {
    const last = clean[clean.length - 1];
    if (trailingPunct.has(last)) {
      trailing = last + trailing;
      clean = clean.slice(0, -1);
      continue;
    }
    if (last === ')') {
      const opens = (clean.match(/\(/g) || []).length;
      const closes = (clean.match(/\)/g) || []).length;
      if (closes > opens) {
        trailing = last + trailing;
        clean = clean.slice(0, -1);
        continue;
      }
    }
    break;
  }

  return { clean, trailing };
}

export function sanitizeHttpUrl(candidate: string): string | null {
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function splitTextWithUrls(text: string): TextLinkSegment[] {
  if (!text) return [];
  const segments: TextLinkSegment[] = [];
  let lastIndex = 0;
  URL_TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = URL_TOKEN_RE.exec(text)) !== null) {
    const matchIndex = match.index;
    if (matchIndex > lastIndex) {
      segments.push({ type: 'text', value: text.slice(lastIndex, matchIndex) });
    }

    const rawToken = match[0];
    const { clean, trailing } = trimTrailingPunctuation(rawToken);
    const safeHref = sanitizeHttpUrl(clean);

    if (safeHref) {
      segments.push({ type: 'url', value: clean, href: safeHref });
      if (trailing) {
        segments.push({ type: 'text', value: trailing });
      }
    } else {
      segments.push({ type: 'text', value: rawToken });
    }

    lastIndex = matchIndex + rawToken.length;
  }

  if (lastIndex < text.length) {
    segments.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return segments;
}

export function extractFirstHttpUrl(text: string): string | null {
  if (!text) return null;
  const segments = splitTextWithUrls(text);
  const firstLink = segments.find((s) => s.type === 'url' && s.href);
  return firstLink?.href || null;
}

export async function fetchLinkPreview(url: string): Promise<LinkPreviewData | null> {
  const safeUrl = sanitizeHttpUrl(url);
  if (!safeUrl) return null;

  const cached = clientPreviewCache.get(safeUrl);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  const inflight = pendingPreviewRequests.get(safeUrl);
  if (inflight) return inflight;

  const promise = (async (): Promise<LinkPreviewData | null> => {
    try {
      const res = await fetch(`/api/links/preview?url=${encodeURIComponent(safeUrl)}`);
      if (!res.ok) {
        clientPreviewCache.set(safeUrl, {
          data: null,
          expiresAt: Date.now() + NEGATIVE_CACHE_MS,
        });
        return null;
      }
      const data = (await res.json()) as { preview?: LinkPreviewData };
      const preview = data.preview || null;
      clientPreviewCache.set(safeUrl, {
        data: preview,
        expiresAt: Date.now() + (preview ? POSITIVE_CACHE_MS : NEGATIVE_CACHE_MS),
      });
      return preview;
    } catch {
      clientPreviewCache.set(safeUrl, {
        data: null,
        expiresAt: Date.now() + NEGATIVE_CACHE_MS,
      });
      return null;
    } finally {
      pendingPreviewRequests.delete(safeUrl);
    }
  })();

  pendingPreviewRequests.set(safeUrl, promise);
  return promise;
}
