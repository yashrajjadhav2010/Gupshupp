export const COMMENT_META_PREFIX = '__cm__:';

export interface ParsedSparkComment {
  text: string;
  parentId: string | null;
  likes: string[];
}

export function encodeSparkCommentBody(payload: {
  text: string;
  parentId?: string | null;
  likes?: string[];
}): string {
  const cleanText = payload.text.trim();
  const parentId = payload.parentId || null;
  const likes = Array.from(new Set((payload.likes || []).filter(Boolean)));
  if (!parentId && likes.length === 0) {
    return cleanText;
  }
  return `${COMMENT_META_PREFIX}${JSON.stringify({
    t: cleanText,
    p: parentId || undefined,
    l: likes.length > 0 ? likes : undefined,
  })}`;
}

export function parseSparkCommentBody(raw?: string | null): ParsedSparkComment {
  if (!raw) {
    return { text: '', parentId: null, likes: [] };
  }
  if (!raw.startsWith(COMMENT_META_PREFIX)) {
    return { text: raw, parentId: null, likes: [] };
  }
  try {
    const parsed = JSON.parse(raw.slice(COMMENT_META_PREFIX.length)) as {
      t?: string;
      p?: string | null;
      l?: string[];
    };
    return {
      text: typeof parsed.t === 'string' ? parsed.t : raw,
      parentId: typeof parsed.p === 'string' && parsed.p ? parsed.p : null,
      likes: Array.isArray(parsed.l) ? parsed.l.map(String) : [],
    };
  } catch {
    return { text: raw, parentId: null, likes: [] };
  }
}
