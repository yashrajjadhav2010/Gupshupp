export const RESTRICTED_EMOJI = '🪔';
export const RESTRICTED_EMOJI_UNIFIED = '1fa94';
export const RESTRICTED_EMOJI_REGEX = /\u{1FA94}[\uFE0E\uFE0F]?/gu;
export const RESTRICTED_EMOJI_ERROR =
  'The 🪔 emoji is restricted and cannot be sent anywhere on Tashaan.';

export const CANDLE_EMOJI = '🕯️';
export const CANDLE_EMOJI_UNIFIED = '1f56f';
export const CANDLE_EMOJI_REGEX = /\u{1F56F}[\uFE0E\uFE0F]?/gu;
export const CANDLE_EMOJI_ERROR =
  'The 🕯️ emoji has been restricted on your account by an admin and cannot be sent.';

export const RESTRICTED_EMOJI_EVENT = 'gupshup:restricted-emoji';

let activeUserCandleRestricted = false;
let lastMatchedError: string = RESTRICTED_EMOJI_ERROR;

export function setActiveUserCandleRestriction(restricted: boolean): void {
  activeUserCandleRestricted = Boolean(restricted);
  if (!activeUserCandleRestricted && lastMatchedError === CANDLE_EMOJI_ERROR) {
    lastMatchedError = RESTRICTED_EMOJI_ERROR;
  }
}

export function isActiveUserCandleRestricted(): boolean {
  return activeUserCandleRestricted;
}

export function getHiddenEmojiUnifiedIds(
  candleRestricted: boolean = activeUserCandleRestricted
): string[] {
  return candleRestricted
    ? [RESTRICTED_EMOJI_UNIFIED, CANDLE_EMOJI_UNIFIED]
    : [RESTRICTED_EMOJI_UNIFIED];
}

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

export function getRestrictedEmojiErrorForValue(
  value: unknown,
  candleRestricted: boolean = activeUserCandleRestricted
): string {
  const reason = matchRestrictedReason(value, 0, candleRestricted);
  if (reason === 'candle') return CANDLE_EMOJI_ERROR;
  return RESTRICTED_EMOJI_ERROR;
}

export function containsRestrictedEmoji(
  value: unknown,
  options?: { candleRestricted?: boolean }
): boolean {
  const checkCandle = options?.candleRestricted ?? activeUserCandleRestricted;
  const reason = matchRestrictedReason(value, 0, checkCandle);
  if (!reason) return false;
  lastMatchedError = reason === 'candle' ? CANDLE_EMOJI_ERROR : RESTRICTED_EMOJI_ERROR;
  return true;
}

export function stripRestrictedEmoji(
  text: string,
  options?: { candleRestricted?: boolean }
): string {
  if (!text) return text;
  const checkCandle = options?.candleRestricted ?? activeUserCandleRestricted;
  RESTRICTED_EMOJI_REGEX.lastIndex = 0;
  let cleaned = text.replace(RESTRICTED_EMOJI_REGEX, '');
  if (checkCandle) {
    CANDLE_EMOJI_REGEX.lastIndex = 0;
    cleaned = cleaned.replace(CANDLE_EMOJI_REGEX, '');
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
  const reason = matchRestrictedReason(value, 0, activeUserCandleRestricted);
  if (!reason) {
    return { value, blocked: false };
  }
  const errorMsg = reason === 'candle' ? CANDLE_EMOJI_ERROR : RESTRICTED_EMOJI_ERROR;
  lastMatchedError = errorMsg;
  const cleaned = stripRestrictedEmoji(value);
  notifyRestrictedEmoji(errorMsg);
  onBlocked?.(errorMsg);
  return { value: cleaned, blocked: true };
}
