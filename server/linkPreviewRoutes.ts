import dns from 'node:dns/promises';
import net from 'node:net';
import type { Express, Request, Response } from 'express';

export interface LinkPreviewPayload {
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

interface CachedPreview {
  data: LinkPreviewPayload;
  expiresAt: number;
}

const PREVIEW_CACHE_TTL_MS = 30 * 60 * 1000;
const MAX_CACHE_ENTRIES = 300;
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 4500;
const MAX_HTML_BYTES = 256 * 1024;

const previewCache = new Map<string, CachedPreview>();
const inFlightLookups = new Map<string, Promise<LinkPreviewPayload | null>>();

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === 'ip6-localhost' ||
    host === 'ip6-loopback' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localdomain')
  ) {
    return true;
  }
  return false;
}

function isPublicIPv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT 100.64.0.0/10
  if (a === 169 && b === 254) return false; // Link-local / Cloud metadata 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return false; // RFC1918
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return false; // IETF / TEST-NET-1
  if (a === 192 && b === 168) return false; // RFC1918
  if (a === 198 && (b === 18 || b === 19)) return false; // Benchmarking
  if (a === 198 && b === 51 && c === 100) return false; // TEST-NET-2
  if (a === 203 && b === 0 && c === 113) return false; // TEST-NET-3
  if (a >= 224) return false; // Multicast & Reserved
  return true;
}

function isPublicIpAddress(rawIp: string): boolean {
  const clean = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '').split('%')[0];
  const version = net.isIP(clean);
  if (version === 4) {
    return isPublicIPv4(clean);
  }
  if (version === 6) {
    if (clean === '::' || clean === '::1') return false;
    if (clean.startsWith('::ffff:')) {
      const mapped = clean.slice('::ffff:'.length);
      if (net.isIP(mapped) === 4) {
        return isPublicIPv4(mapped);
      }
      return false;
    }
    if (
      clean.startsWith('fe80:') ||
      clean.startsWith('fe9') ||
      clean.startsWith('fea') ||
      clean.startsWith('feb') ||
      clean.startsWith('fc') ||
      clean.startsWith('fd') ||
      clean.startsWith('ff')
    ) {
      return false;
    }
    return true;
  }
  return false;
}

async function validatePublicUrl(rawUrl: string): Promise<URL> {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 1800) {
    throw new Error('Invalid URL length.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Malformed URL.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only HTTP and HTTPS URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('Authenticated URLs are not allowed.');
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (isBlockedHostname(host)) {
    throw new Error('Private or local hosts cannot be previewed.');
  }

  const literalIpVersion = net.isIP(host);
  if (literalIpVersion !== 0) {
    if (!isPublicIpAddress(host)) {
      throw new Error('Private IP addresses cannot be previewed.');
    }
    return parsed;
  }

  let resolved: { address: string; family: number }[];
  try {
    resolved = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error('Unable to resolve destination host.');
  }

  if (!resolved || resolved.length === 0) {
    throw new Error('Unable to resolve destination host.');
  }

  for (const record of resolved) {
    if (!isPublicIpAddress(record.address)) {
      throw new Error('Destination resolves to a restricted network address.');
    }
  }

  return parsed;
}

function decodeHtmlEntities(input: string): string {
  const named: Record<string, string> = {
    amp: '&',
    lt: '<',
    gt: '>',
    quot: '"',
    apos: "'",
    '#39': "'",
    nbsp: ' ',
    mdash: '—',
    ndash: '–',
    hellip: '…',
    rsquo: '’',
    lsquo: '‘',
    rdquo: '”',
    ldquo: '“',
  };

  return input
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&#([0-9]+);/g, (_m, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : '';
    })
    .replace(/&([a-z0-9#]+);/gi, (full, key: string) => named[key.toLowerCase()] ?? full)
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMetaAttribute(tag: string, attrName: string): string {
  const re = new RegExp(`${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i');
  const match = re.exec(tag);
  return (match?.[1] || match?.[2] || match?.[3] || '').trim();
}

function parseMetaTags(html: string): Map<string, string> {
  const map = new Map<string, string>();
  const metaTagRe = /<meta\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaTagRe.exec(html)) !== null) {
    const tag = match[0];
    const key = (
      extractMetaAttribute(tag, 'property') ||
      extractMetaAttribute(tag, 'name') ||
      extractMetaAttribute(tag, 'itemprop')
    ).toLowerCase();
    const content = extractMetaAttribute(tag, 'content');
    if (key && content && !map.has(key)) {
      map.set(key, decodeHtmlEntities(content));
    }
  }
  return map;
}

function parseTitleTag(html: string): string {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!match?.[1]) return '';
  return decodeHtmlEntities(match[1].replace(/<[^>]+>/g, ''));
}

function parseFaviconHref(html: string): string {
  const linkRe = /<link\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = linkRe.exec(html)) !== null) {
    const tag = match[0];
    const rel = extractMetaAttribute(tag, 'rel').toLowerCase();
    if (rel.includes('icon')) {
      const href = extractMetaAttribute(tag, 'href');
      if (href) return href;
    }
  }
  return '';
}

function resolveSafeAssetUrl(rawCandidate: string, baseUrl: string): string | null {
  if (!rawCandidate) return null;
  try {
    const resolved = new URL(rawCandidate, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') {
      return null;
    }
    const host = resolved.hostname.replace(/^\[|\]$/g, '');
    if (isBlockedHostname(host)) return null;
    if (net.isIP(host) !== 0 && !isPublicIpAddress(host)) return null;
    return resolved.toString().slice(0, 1200);
  } catch {
    return null;
  }
}

async function readLimitedText(res: globalThis.Response, maxBytes: number): Promise<string> {
  if (!res.body) {
    const txt = await res.text();
    return txt.slice(0, maxBytes);
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { value, done } = await reader.read();
      if (done || !value) break;
      const remaining = maxBytes - total;
      const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
      chunks.push(slice);
      total += slice.byteLength;
      if (total >= maxBytes) {
        await reader.cancel().catch(() => {});
        break;
      }
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString('utf8');
}

function isYouTubeHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return (
    h === 'youtube.com' ||
    h === 'www.youtube.com' ||
    h === 'm.youtube.com' ||
    h === 'youtu.be' ||
    h === 'music.youtube.com'
  );
}

async function fetchYouTubeOEmbedFallback(
  targetUrl: string
): Promise<LinkPreviewPayload | null> {
  try {
    const endpoint = `https://www.youtube.com/oembed?url=${encodeURIComponent(targetUrl)}&format=json`;
    const res = await fetch(endpoint, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(3500),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
      provider_name?: string;
    };
    if (!data.title) return null;
    return {
      url: targetUrl,
      finalUrl: targetUrl,
      domain: 'youtube.com',
      title: data.title.slice(0, 140),
      description: data.author_name ? `Video by ${data.author_name}` : 'Watch on YouTube',
      siteName: data.provider_name || 'YouTube',
      image: resolveSafeAssetUrl(data.thumbnail_url || '', targetUrl),
      favicon: 'https://www.youtube.com/favicon.ico',
      kind: 'video',
    };
  } catch {
    return null;
  }
}

async function fetchSafePreview(rawUrl: string): Promise<LinkPreviewPayload | null> {
  const initialUrl = await validatePublicUrl(rawUrl);
  const cacheKey = initialUrl.toString();

  const cached = previewCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  let currentUrl = initialUrl;
  let response: globalThis.Response | null = null;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const res = await fetch(currentUrl.toString(), {
      method: 'GET',
      redirect: 'manual',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; GupShupLinkPreview/1.0; +https://gupshup.app)',
        Accept: 'text/html,application/xhtml+xml;q=0.9,image/*;q=0.5,*/*;q=0.2',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      await res.body?.cancel().catch(() => {});
      if (!location || hop === MAX_REDIRECTS) {
        throw new Error('Too many redirects.');
      }
      const nextResolved = new URL(location, currentUrl.toString()).toString();
      currentUrl = await validatePublicUrl(nextResolved);
      continue;
    }

    response = res;
    break;
  }

  const finalUrlStr = currentUrl.toString();
  const domain = currentUrl.hostname.replace(/^www\./i, '');

  if (!response || !response.ok) {
    await response?.body?.cancel().catch(() => {});
    if (isYouTubeHost(currentUrl.hostname)) {
      const yt = await fetchYouTubeOEmbedFallback(finalUrlStr);
      if (yt) {
        storeCache(cacheKey, yt);
        return yt;
      }
    }
    return null;
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (contentType.startsWith('image/')) {
    await response.body?.cancel().catch(() => {});
    const imagePreview: LinkPreviewPayload = {
      url: cacheKey,
      finalUrl: finalUrlStr,
      domain,
      title: currentUrl.pathname.split('/').filter(Boolean).pop() || domain,
      description: `Image from ${domain}`,
      siteName: domain,
      image: finalUrlStr,
      favicon: resolveSafeAssetUrl('/favicon.ico', finalUrlStr),
      kind: 'image',
    };
    storeCache(cacheKey, imagePreview);
    return imagePreview;
  }

  if (
    !contentType.includes('text/html') &&
    !contentType.includes('application/xhtml+xml') &&
    contentType !== ''
  ) {
    await response.body?.cancel().catch(() => {});
    const fallback: LinkPreviewPayload = {
      url: cacheKey,
      finalUrl: finalUrlStr,
      domain,
      title: currentUrl.pathname.split('/').filter(Boolean).pop() || domain,
      description: finalUrlStr.slice(0, 180),
      siteName: domain,
      image: null,
      favicon: resolveSafeAssetUrl('/favicon.ico', finalUrlStr),
      kind: 'article',
    };
    storeCache(cacheKey, fallback);
    return fallback;
  }

  const html = await readLimitedText(response, MAX_HTML_BYTES);
  const meta = parseMetaTags(html);

  const rawTitle =
    meta.get('og:title') ||
    meta.get('twitter:title') ||
    parseTitleTag(html) ||
    domain;

  const rawDesc =
    meta.get('og:description') ||
    meta.get('twitter:description') ||
    meta.get('description') ||
    '';

  const rawImage =
    meta.get('og:image:secure_url') ||
    meta.get('og:image') ||
    meta.get('twitter:image') ||
    meta.get('twitter:image:src') ||
    '';

  const rawSiteName = meta.get('og:site_name') || domain;
  const rawFavicon = parseFaviconHref(html) || '/favicon.ico';
  const ogType = (meta.get('og:type') || '').toLowerCase();

  if (isYouTubeHost(currentUrl.hostname) && (!rawTitle || rawTitle === 'YouTube' || !rawImage)) {
    const yt = await fetchYouTubeOEmbedFallback(finalUrlStr);
    if (yt) {
      storeCache(cacheKey, yt);
      return yt;
    }
  }

  const payload: LinkPreviewPayload = {
    url: cacheKey,
    finalUrl: finalUrlStr,
    domain,
    title: rawTitle.slice(0, 140),
    description: rawDesc.slice(0, 240),
    siteName: rawSiteName.slice(0, 60),
    image: resolveSafeAssetUrl(rawImage, finalUrlStr),
    favicon: resolveSafeAssetUrl(rawFavicon, finalUrlStr),
    kind: ogType.includes('video') || isYouTubeHost(currentUrl.hostname) ? 'video' : 'article',
  };

  storeCache(cacheKey, payload);
  return payload;
}

function storeCache(key: string, data: LinkPreviewPayload): void {
  if (previewCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey) previewCache.delete(oldestKey);
  }
  previewCache.set(key, {
    data,
    expiresAt: Date.now() + PREVIEW_CACHE_TTL_MS,
  });
}

async function handlePreviewRequest(rawUrl: string, res: Response): Promise<void> {
  if (!rawUrl.trim()) {
    res.status(400).json({ error: 'A valid HTTP or HTTPS url parameter is required.' });
    return;
  }

  try {
    const validated = await validatePublicUrl(rawUrl);
    const key = validated.toString();

    const cached = previewCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ preview: cached.data });
      return;
    }

    let pending = inFlightLookups.get(key);
    if (!pending) {
      pending = fetchSafePreview(key).finally(() => {
        inFlightLookups.delete(key);
      });
      inFlightLookups.set(key, pending);
    }

    const preview = await pending;
    if (!preview) {
      res.status(404).json({ error: 'No preview metadata available for this URL.' });
      return;
    }
    res.json({ preview });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to preview URL.';
    res.status(400).json({ error: message });
  }
}

export function attachLinkPreviewRoutes(app: Express): void {
  app.get('/api/links/preview', async (req: Request, res: Response) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url : '';
    await handlePreviewRequest(rawUrl, res);
  });

  app.post('/api/links/preview', async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const rawUrl = typeof body.url === 'string' ? body.url : '';
    await handlePreviewRequest(rawUrl, res);
  });
}
