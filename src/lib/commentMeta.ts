export const COMMENT_META_PREFIX = '__cm__:';

export interface ParsedSparkComment {
  text: string;
  parentId: string | null;
  likes: string[];
  whisper: boolean;
  restricted: boolean;
  pinned: boolean;
  gifUrl: string | null;
}

export function encodeSparkCommentBody(payload: {
  text: string;
  parentId?: string | null;
  likes?: string[];
  whisper?: boolean;
  restricted?: boolean;
  pinned?: boolean;
  gifUrl?: string | null;
}): string {
  const cleanText = payload.text.trim();
  const parentId = payload.parentId || null;
  const likes = Array.from(new Set((payload.likes || []).filter(Boolean)));
  const whisper = Boolean(payload.whisper);
  const restricted = Boolean(payload.restricted);
  const pinned = Boolean(payload.pinned);
  const gifUrl =
    typeof payload.gifUrl === 'string' && /^https?:\/\//i.test(payload.gifUrl.trim())
      ? payload.gifUrl.trim()
      : null;
  if (!parentId && likes.length === 0 && !whisper && !restricted && !pinned && !gifUrl) {
    return cleanText;
  }
  return `${COMMENT_META_PREFIX}${JSON.stringify({
    t: cleanText,
    p: parentId || undefined,
    l: likes.length > 0 ? likes : undefined,
    w: whisper ? 1 : undefined,
    r: restricted ? 1 : undefined,
    n: pinned ? 1 : undefined,
    g: gifUrl || undefined,
  })}`;
}

export function parseSparkCommentBody(raw?: string | null): ParsedSparkComment {
  if (!raw) {
    return {
      text: '',
      parentId: null,
      likes: [],
      whisper: false,
      restricted: false,
      pinned: false,
      gifUrl: null,
    };
  }
  if (!raw.startsWith(COMMENT_META_PREFIX)) {
    return {
      text: raw,
      parentId: null,
      likes: [],
      whisper: false,
      restricted: false,
      pinned: false,
      gifUrl: null,
    };
  }
  try {
    const parsed = JSON.parse(raw.slice(COMMENT_META_PREFIX.length)) as {
      t?: string;
      p?: string | null;
      l?: string[];
      w?: number | boolean;
      r?: number | boolean;
      n?: number | boolean;
      g?: string | null;
    };
    const safeGif =
      typeof parsed.g === 'string' && /^https?:\/\//i.test(parsed.g.trim())
        ? parsed.g.trim()
        : null;
    return {
      text: typeof parsed.t === 'string' ? parsed.t : raw,
      parentId: typeof parsed.p === 'string' && parsed.p ? parsed.p : null,
      likes: Array.isArray(parsed.l) ? parsed.l.map(String) : [],
      whisper: Boolean(parsed.w),
      restricted: Boolean(parsed.r),
      pinned: Boolean(parsed.n),
      gifUrl: safeGif,
    };
  } catch {
    return {
      text: raw,
      parentId: null,
      likes: [],
      whisper: false,
      restricted: false,
      pinned: false,
      gifUrl: null,
    };
  }
}
