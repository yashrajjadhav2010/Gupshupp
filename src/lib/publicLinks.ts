import { extractInviteCodeFromInput } from './groupInvites';

export type PublicShareRoute =
  | { kind: 'profile'; handle: string }
  | { kind: 'invite'; code: string }
  | { kind: 'watch'; code: string };

const HANDLE_RE = /^[a-z0-9_.-]{2,40}$/i;
const WATCH_CODE_RE = /^[A-Z0-9]{4,12}$/;

export function normalizePublicHandle(raw: string): string {
  const cleaned = raw.trim().replace(/^@+/, '').toLowerCase();
  return HANDLE_RE.test(cleaned) ? cleaned : '';
}

export function buildPublicProfileUrl(handle: string): string {
  const safeHandle = normalizePublicHandle(handle) || handle.trim().replace(/^@+/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/@${encodeURIComponent(safeHandle)}`;
  }
  return `/@${encodeURIComponent(safeHandle)}`;
}

export function parsePublicShareRoute(
  pathname: string,
  search = ''
): PublicShareRoute | null {
  const cleanPath = (pathname || '/').trim();

  // Support /watch/<code>
  const watchPathMatch = /^\/watch\/([a-z0-9]{4,12})\/?$/i.exec(cleanPath);
  if (watchPathMatch?.[1]) {
    const code = watchPathMatch[1].trim().toUpperCase();
    if (WATCH_CODE_RE.test(code)) return { kind: 'watch', code };
  }

  // Support /join/<code>
  const joinPathMatch = /^\/join\/([a-z0-9_-]{6,24})\/?$/i.exec(cleanPath);
  if (joinPathMatch?.[1]) {
    const code = extractInviteCodeFromInput(joinPathMatch[1]);
    if (code) return { kind: 'invite', code };
  }

  // Support /@handle or /u/handle
  const handlePathMatch = /^\/(?:@|u\/)([a-z0-9_.-]{2,40})\/?$/i.exec(cleanPath);
  if (handlePathMatch?.[1]) {
    const handle = normalizePublicHandle(decodeURIComponent(handlePathMatch[1]));
    if (handle) return { kind: 'profile', handle };
  }

  // Backward-compatible query params: ?watch=<code>, ?join=<code> and ?u=<handle>
  if (search) {
    const params = new URLSearchParams(search);
    const rawWatch = params.get('watch');
    if (rawWatch) {
      const code = rawWatch.trim().toUpperCase();
      if (WATCH_CODE_RE.test(code)) return { kind: 'watch', code };
    }
    const rawJoin = params.get('join');
    if (rawJoin) {
      const code = extractInviteCodeFromInput(rawJoin);
      if (code) return { kind: 'invite', code };
    }
    const rawHandle = params.get('u');
    if (rawHandle) {
      const handle = normalizePublicHandle(rawHandle);
      if (handle) return { kind: 'profile', handle };
    }
  }

  return null;
}

export async function shareOrCopyLink(params: {
  url: string;
  title: string;
  text: string;
}): Promise<'shared' | 'copied' | 'failed'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: params.title,
        text: params.text,
        url: params.url,
      });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'failed';
      }
    }
  }

  try {
    await navigator.clipboard.writeText(params.url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
