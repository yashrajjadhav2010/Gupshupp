export const RESTRICTED_EMOJI_REGEX = /\u{1FA94}[\uFE0E\uFE0F]?/gu;
export const RESTRICTED_EMOJI_ERROR =
  'The 🪔 emoji is restricted and cannot be sent anywhere on Tashaan.';

function hasRestrictedInUnknown(value: unknown, depth: number): boolean {
  if (depth > 8 || value == null) return false;
  if (typeof value === 'string') {
    RESTRICTED_EMOJI_REGEX.lastIndex = 0;
    return RESTRICTED_EMOJI_REGEX.test(value);
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      if (hasRestrictedInUnknown(item, depth + 1)) return true;
    }
    return false;
  }
  if (typeof value === 'object') {
    for (const val of Object.values(value as Record<string, unknown>)) {
      if (hasRestrictedInUnknown(val, depth + 1)) return true;
    }
  }
  return false;
}

export function containsRestrictedEmoji(value: unknown): boolean {
  return hasRestrictedInUnknown(value, 0);
}

export function stripRestrictedEmoji(text: string): string {
  if (!text) return text;
  RESTRICTED_EMOJI_REGEX.lastIndex = 0;
  return text.replace(RESTRICTED_EMOJI_REGEX, '');
}
