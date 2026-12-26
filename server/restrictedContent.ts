export const RESTRICTED_EMOJI_REGEX = /\u{1FA94}[\uFE0E\uFE0F]?/gu;
export const RESTRICTED_EMOJI_ERROR =
  'The 🪔 emoji is restricted and cannot be sent anywhere on Tashaan.';

export const CANDLE_EMOJI_REGEX = /\u{1F56F}[\uFE0E\uFE0F]?/gu;
export const CANDLE_EMOJI_ERROR =
  'The 🕯️ emoji has been restricted on your account by an admin and cannot be sent.';

function matchRestrictedReason(
  value: unknown,
  depth: number,
  checkCandle: boolean
): 'diya' | 'candle' | null {
  if (depth > 8 || value == null) return null;
  if (typeof value === 'string') {
    RESTRICTED_EMOJI_REGEX.lastIndex = 0;
    if (RESTRICTED_EMOJI_REGEX.test(value)) return 'diya';
    if (checkCandle) {
      CANDLE_EMOJI_REGEX.lastIndex = 0;
      if (CANDLE_EMOJI_REGEX.test(value)) return 'candle';
    }
    return null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const reason = matchRestrictedReason(item, depth + 1, checkCandle);
      if (reason) return reason;
    }
    return null;
  }
  if (typeof value === 'object') {
    for (const val of Object.values(value as Record<string, unknown>)) {
      const reason = matchRestrictedReason(val, depth + 1, checkCandle);
      if (reason) return reason;
    }
  }
  return null;
}

export function containsRestrictedEmoji(
  value: unknown,
  options?: { candleRestricted?: boolean }
): boolean {
  return Boolean(matchRestrictedReason(value, 0, Boolean(options?.candleRestricted)));
}

export function getRestrictedEmojiError(
  value: unknown,
  options?: { candleRestricted?: boolean }
): string {
  const reason = matchRestrictedReason(value, 0, Boolean(options?.candleRestricted));
  return reason === 'candle' ? CANDLE_EMOJI_ERROR : RESTRICTED_EMOJI_ERROR;
}

export function stripRestrictedEmoji(
  text: string,
  options?: { candleRestricted?: boolean }
): string {
  if (!text) return text;
  RESTRICTED_EMOJI_REGEX.lastIndex = 0;
  let cleaned = text.replace(RESTRICTED_EMOJI_REGEX, '');
  if (options?.candleRestricted) {
    CANDLE_EMOJI_REGEX.lastIndex = 0;
    cleaned = cleaned.replace(CANDLE_EMOJI_REGEX, '');
  }
  return cleaned;
}
