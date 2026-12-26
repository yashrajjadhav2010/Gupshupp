export const CANDLE_EMOJI = '🕯️';
export const RESTRICTED_EMOJI_ERROR =
  'This emoji has been restricted on your account by an admin and cannot be sent.';
export const CANDLE_EMOJI_ERROR =
  'The 🕯️ emoji has been restricted on your account by an admin and cannot be sent.';

export const MAX_RESTRICTED_EMOJIS_PER_USER = 100;

const VARIATION_SELECTOR_REGEX = /[\uFE0E\uFE0F]/g;
const EMOJI_CHAR_TEST_REGEX = /\p{Extended_Pictographic}/u;
const FALLBACK_EMOJI_MATCH_REGEX =
  /(\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?)*)/gu;

export interface VaultEmojiRestrictionFields {
  restrictedEmojis?: string[] | null;
  candleEmojiRestricted?: boolean | null;
}

export function normalizeEmojiKey(emoji: string): string {
  return emoji.trim().replace(VARIATION_SELECTOR_REGEX, '');
}

function extractEmojisFromText(input: string): string[] {
  if (!input || typeof input !== 'string') return [];
  const results: string[] = [];
  const seen = new Set<string>();

  const pushCandidate = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 24) return;
    if (!EMOJI_CHAR_TEST_REGEX.test(trimmed) && !/\p{Regional_Indicator}{2}/u.test(trimmed)) {
      return;
    }
    const key = normalizeEmojiKey(trimmed);
    if (!key || seen.has(key)) return;
    seen.add(key);
    results.push(trimmed);
  };

  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    try {
      const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      for (const seg of segmenter.segment(input)) {
        pushCandidate(seg.segment);
      }
      return results;
    } catch {
      // Fall through to regex extractor
    }
  }

  FALLBACK_EMOJI_MATCH_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = FALLBACK_EMOJI_MATCH_REGEX.exec(input)) !== null) {
    pushCandidate(match[0]);
  }
  return results;
}

export function normalizeRestrictedEmojiList(list?: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of list) {
    if (typeof item !== 'string') continue;
    for (const emoji of extractEmojisFromText(item)) {
      const key = normalizeEmojiKey(emoji);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push(emoji);
      if (out.length >= MAX_RESTRICTED_EMOJIS_PER_USER) return out;
    }
  }
  return out;
}

/**
 * Combines `restrictedEmojis` with legacy `candleEmojiRestricted`.
 * No emoji is globally restricted for everyone.
 */
export function getEffectiveRestrictedEmojis(
  vaultSettings?: VaultEmojiRestrictionFields | null
): string[] {
  const base = normalizeRestrictedEmojiList(vaultSettings?.restrictedEmojis);
  if (!vaultSettings?.candleEmojiRestricted) return base;
  const candleKey = normalizeEmojiKey(CANDLE_EMOJI);
  if (base.some((em) => normalizeEmojiKey(em) === candleKey)) {
    return base;
  }
  return [CANDLE_EMOJI, ...base].slice(0, MAX_RESTRICTED_EMOJIS_PER_USER);
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildRegexes(list: string[]): Array<{ emoji: string; regex: RegExp }> {
  return list
    .filter((em) => normalizeEmojiKey(em).length > 0)
    .sort((a, b) => normalizeEmojiKey(b).length - normalizeEmojiKey(a).length)
    .map((emoji) => {
      const key = normalizeEmojiKey(emoji);
      const pattern = Array.from(key)
        .map((ch) => `${escapeRegExp(ch)}[\\uFE0E\\uFE0F]?`)
        .join('');
      return {
        emoji,
        regex: new RegExp(pattern, 'gu'),
      };
    });
}

function resolveEmojiList(options?: {
  restrictedEmojis?: string[];
  candleRestricted?: boolean;
}): string[] {
  if (options?.restrictedEmojis !== undefined) {
    const normalized = normalizeRestrictedEmojiList(options.restrictedEmojis);
    if (options.candleRestricted) {
      const candleKey = normalizeEmojiKey(CANDLE_EMOJI);
      if (!normalized.some((em) => normalizeEmojiKey(em) === candleKey)) {
        return [CANDLE_EMOJI, ...normalized].slice(0, MAX_RESTRICTED_EMOJIS_PER_USER);
      }
    }
    return normalized;
  }
  if (options?.candleRestricted) {
    return [CANDLE_EMOJI];
  }
  return [];
}

function findMatchedEmoji(
  value: unknown,
  depth: number,
  regexes: Array<{ emoji: string; regex: RegExp }>
): string | null {
  if (depth > 8 || value == null || regexes.length === 0) return null;
  if (typeof value === 'string') {
    for (const entry of regexes) {
      entry.regex.lastIndex = 0;
      if (entry.regex.test(value)) return entry.emoji;
    }
    return null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const matched = findMatchedEmoji(item, depth + 1, regexes);
      if (matched) return matched;
    }
    return null;
  }
  if (typeof value === 'object') {
    for (const val of Object.values(value as Record<string, unknown>)) {
      const matched = findMatchedEmoji(val, depth + 1, regexes);
      if (matched) return matched;
    }
  }
  return null;
}

export function formatRestrictedEmojiError(emoji?: string | null): string {
  const clean = emoji?.trim();
  if (!clean) return RESTRICTED_EMOJI_ERROR;
  return `The ${clean} emoji has been restricted on your account by an admin and cannot be sent.`;
}

export function containsRestrictedEmoji(
  value: unknown,
  options?: { restrictedEmojis?: string[]; candleRestricted?: boolean }
): boolean {
  const regexes = buildRegexes(resolveEmojiList(options));
  return Boolean(findMatchedEmoji(value, 0, regexes));
}

export function getRestrictedEmojiError(
  value: unknown,
  options?: { restrictedEmojis?: string[]; candleRestricted?: boolean }
): string {
  const regexes = buildRegexes(resolveEmojiList(options));
  return formatRestrictedEmojiError(findMatchedEmoji(value, 0, regexes));
}

export function stripRestrictedEmoji(
  text: string,
  options?: { restrictedEmojis?: string[]; candleRestricted?: boolean }
): string {
  if (!text) return text;
  const regexes = buildRegexes(resolveEmojiList(options));
  let cleaned = text;
  for (const entry of regexes) {
    entry.regex.lastIndex = 0;
    cleaned = cleaned.replace(entry.regex, '');
  }
  return cleaned;
}
