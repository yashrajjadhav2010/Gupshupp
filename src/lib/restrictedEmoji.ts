export const DIYA_EMOJI = '🪔';
export const CANDLE_EMOJI = '🕯️';
export const RESTRICTED_EMOJI = DIYA_EMOJI;
export const RESTRICTED_EMOJI_ERROR =
  'This emoji has been restricted on your account by an admin and cannot be sent.';
export const CANDLE_EMOJI_ERROR =
  'The 🕯️ emoji has been restricted on your account by an admin and cannot be sent.';
export const RESTRICTED_EMOJI_EVENT = 'gupshup:restricted-emoji';

export const MAX_RESTRICTED_EMOJIS_PER_USER = 100;

const VARIATION_SELECTOR_REGEX = /[\uFE0E\uFE0F]/g;
const EMOJI_CHAR_TEST_REGEX = /\p{Extended_Pictographic}/u;
const FALLBACK_EMOJI_MATCH_REGEX =
  /(\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\uFE0E)?(?:\p{Emoji_Modifier})?)*)/gu;

/**
 * Normalizes an emoji to a canonical comparison key by stripping text/emoji
 * variation selectors (U+FE0E, U+FE0F) while preserving ZWJ & skin tones.
 */
export function normalizeEmojiKey(emoji: string): string {
  return emoji.trim().replace(VARIATION_SELECTOR_REGEX, '');
}

/**
 * Extracts individual emoji graphemes from free-form text (handles ZWJ sequences,
 * skin tone modifiers, flags, and variation selectors).
 */
export function extractEmojisFromText(input: string): string[] {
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

/**
 * Sanitizes and deduplicates an array of restricted emojis.
 */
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
 * Combines `restrictedEmojis` with the legacy `candleEmojiRestricted` boolean
 * so existing accounts keep their restriction seamlessly.
 * No emoji is globally blocked by default.
 */
export function getEffectiveRestrictedEmojis(
  vaultSettings?: {
    restrictedEmojis?: string[] | null;
    candleEmojiRestricted?: boolean | null;
  } | null
): string[] {
  const base = normalizeRestrictedEmojiList(vaultSettings?.restrictedEmojis);
  if (!vaultSettings?.candleEmojiRestricted) return base;
  const candleKey = normalizeEmojiKey(CANDLE_EMOJI);
  if (base.some((em) => normalizeEmojiKey(em) === candleKey)) {
    return base;
  }
  return [CANDLE_EMOJI, ...base].slice(0, MAX_RESTRICTED_EMOJIS_PER_USER);
}

/**
 * Converts an emoji string into `emoji-picker-react` unified ID(s).
 */
export function emojiToUnifiedIds(emoji: string): string[] {
  const clean = emoji.trim();
  if (!clean) return [];
  const fullParts: string[] = [];
  const strippedParts: string[] = [];
  for (const char of clean) {
    const cp = char.codePointAt(0);
    if (cp === undefined) continue;
    const hex = cp.toString(16).toLowerCase();
    fullParts.push(hex);
    if (cp !== 0xfe0f && cp !== 0xfe0e) {
      strippedParts.push(hex);
    }
  }
  const ids = new Set<string>();
  if (strippedParts.length > 0) ids.add(strippedParts.join('-'));
  if (fullParts.length > 0) ids.add(fullParts.join('-'));
  return Array.from(ids);
}

export function formatRestrictedEmojiError(emoji?: string | null): string {
  const clean = emoji?.trim();
  if (!clean) return RESTRICTED_EMOJI_ERROR;
  return `The ${clean} emoji has been restricted on your account by an admin and cannot be sent.`;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildEmojiPattern(emoji: string): RegExp {
  const key = normalizeEmojiKey(emoji);
  const chars = Array.from(key);
  const pattern = chars.map((ch) => `${escapeRegExp(ch)}[\\uFE0E\\uFE0F]?`).join('');
  return new RegExp(pattern, 'gu');
}

function buildRegexes(list: string[]): Array<{ emoji: string; regex: RegExp }> {
  return list
    .filter((em) => normalizeEmojiKey(em).length > 0)
    .sort((a, b) => normalizeEmojiKey(b).length - normalizeEmojiKey(a).length)
    .map((emoji) => ({
      emoji,
      regex: buildEmojiPattern(emoji),
    }));
}

let activeRestrictedEmojis: string[] = [];
let activeRestrictedRegexes: Array<{ emoji: string; regex: RegExp }> = [];
let lastMatchedError: string = RESTRICTED_EMOJI_ERROR;

export function setActiveUserRestrictedEmojis(emojis: string[]): void {
  const normalized = normalizeRestrictedEmojiList(emojis);
  activeRestrictedEmojis = normalized;
  activeRestrictedRegexes = buildRegexes(normalized);
  if (normalized.length === 0) {
    lastMatchedError = RESTRICTED_EMOJI_ERROR;
  }
}

export function getActiveUserRestrictedEmojis(): string[] {
  return activeRestrictedEmojis;
}

export function setActiveUserCandleRestriction(restricted: boolean): void {
  const candleKey = normalizeEmojiKey(CANDLE_EMOJI);
  const withoutCandle = activeRestrictedEmojis.filter(
    (em) => normalizeEmojiKey(em) !== candleKey
  );
  setActiveUserRestrictedEmojis(
    restricted ? [CANDLE_EMOJI, ...withoutCandle] : withoutCandle
  );
}

export function isActiveUserCandleRestricted(): boolean {
  const candleKey = normalizeEmojiKey(CANDLE_EMOJI);
  return activeRestrictedEmojis.some((em) => normalizeEmojiKey(em) === candleKey);
}

export function getHiddenEmojiUnifiedIds(
  restrictedEmojis: string[] = activeRestrictedEmojis
): string[] {
  const ids = new Set<string>();
  for (const emoji of restrictedEmojis) {
    for (const id of emojiToUnifiedIds(emoji)) {
      ids.add(id);
    }
  }
  return Array.from(ids);
}

function resolveCheckRegexes(options?: {
  restrictedEmojis?: string[];
  candleRestricted?: boolean;
}): Array<{ emoji: string; regex: RegExp }> {
  if (options?.restrictedEmojis !== undefined) {
    return buildRegexes(normalizeRestrictedEmojiList(options.restrictedEmojis));
  }
  if (options?.candleRestricted !== undefined) {
    const candleKey = normalizeEmojiKey(CANDLE_EMOJI);
    const filtered = activeRestrictedEmojis.filter(
      (em) => normalizeEmojiKey(em) !== candleKey
    );
    const combined = options.candleRestricted
      ? [CANDLE_EMOJI, ...filtered]
      : filtered;
    return buildRegexes(combined);
  }
  return activeRestrictedRegexes;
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

export function getRestrictedEmojiErrorForValue(
  value: unknown,
  restrictedEmojis?: string[] | boolean
): string {
  const regexes = Array.isArray(restrictedEmojis)
    ? resolveCheckRegexes({ restrictedEmojis })
    : typeof restrictedEmojis === 'boolean'
    ? resolveCheckRegexes({ candleRestricted: restrictedEmojis })
    : activeRestrictedRegexes;
  const matched = findMatchedEmoji(value, 0, regexes);
  return formatRestrictedEmojiError(matched);
}

export function containsRestrictedEmoji(
  value: unknown,
  options?: { restrictedEmojis?: string[]; candleRestricted?: boolean }
): boolean {
  const regexes = resolveCheckRegexes(options);
  const matched = findMatchedEmoji(value, 0, regexes);
  if (!matched) return false;
  lastMatchedError = formatRestrictedEmojiError(matched);
  return true;
}

export function stripRestrictedEmoji(
  text: string,
  options?: { restrictedEmojis?: string[]; candleRestricted?: boolean }
): string {
  if (!text) return text;
  const regexes = resolveCheckRegexes(options);
  let cleaned = text;
  for (const entry of regexes) {
    entry.regex.lastIndex = 0;
    cleaned = cleaned.replace(entry.regex, '');
  }
  return cleaned;
}

let lastNotifiedAt = 0;

export function notifyRestrictedEmoji(message?: string): void {
  if (typeof window === 'undefined') return;
  const resolvedMessage = message || lastMatchedError || RESTRICTED_EMOJI_ERROR;
  const now = Date.now();
  if (now - lastNotifiedAt < 350) return;
  lastNotifiedAt = now;
  try {
    window.dispatchEvent(
      new CustomEvent(RESTRICTED_EMOJI_EVENT, {
        detail: { message: resolvedMessage },
      })
    );
  } catch {
    // Ignore CustomEvent dispatch failures
  }
}

export function sanitizeRestrictedInput(
  value: string,
  onBlocked?: (message: string) => void
): { value: string; blocked: boolean } {
  const matched = findMatchedEmoji(value, 0, activeRestrictedRegexes);
  if (!matched) {
    return { value, blocked: false };
  }
  const errorMsg = formatRestrictedEmojiError(matched);
  lastMatchedError = errorMsg;
  const cleaned = stripRestrictedEmoji(value);
  notifyRestrictedEmoji(errorMsg);
  onBlocked?.(errorMsg);
  return { value: cleaned, blocked: true };
}
