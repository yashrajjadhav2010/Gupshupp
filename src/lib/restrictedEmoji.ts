export const RESTRICTED_EMOJI = '🪔';
export const RESTRICTED_EMOJI_UNIFIED = '1fa94';
export const RESTRICTED_EMOJI_REGEX = /\u{1FA94}[\uFE0E\uFE0F]?/gu;
export const RESTRICTED_EMOJI_ERROR =
  'The 🪔 emoji is restricted and cannot be sent anywhere on Tashaan.';
export const RESTRICTED_EMOJI_EVENT = 'gupshup:restricted-emoji';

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

let lastNotifiedAt = 0;

export function notifyRestrictedEmoji(message: string = RESTRICTED_EMOJI_ERROR): void {
  if (typeof window === 'undefined') return;
  const now = Date.now();
  if (now - lastNotifiedAt < 350) return;
  lastNotifiedAt = now;
  try {
    window.dispatchEvent(
      new CustomEvent(RESTRICTED_EMOJI_EVENT, {
        detail: { message },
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
  if (!containsRestrictedEmoji(value)) {
    return { value, blocked: false };
  }
  const cleaned = stripRestrictedEmoji(value);
  notifyRestrictedEmoji();
  onBlocked?.(RESTRICTED_EMOJI_ERROR);
  return { value: cleaned, blocked: true };
}
