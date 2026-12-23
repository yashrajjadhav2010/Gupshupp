import { UserProfile } from '../types';

export const PRESENCE_HEARTBEAT_INTERVAL_MS = 30_000;
export const STALE_ONLINE_THRESHOLD_MS = 75_000;
const INITIAL_SYNC_GRACE_MS = 90_000;

export interface EvaluateUserOnlineParams {
  user?: UserProfile | null;
  userId?: string | null;
  onlineUserIds: Set<string>;
  presenceJoinedAtMs?: Record<string, number>;
  presenceLeftAtMs?: Record<string, number>;
  presenceSynced: boolean;
  isPreviewMode: boolean;
  nowMs?: number;
}

export function isUserActuallyOnline({
  user,
  userId,
  onlineUserIds,
  presenceJoinedAtMs,
  presenceLeftAtMs,
  presenceSynced,
  isPreviewMode,
  nowMs = Date.now(),
}: EvaluateUserOnlineParams): boolean {
  const resolvedId = user?.id || userId || '';
  if (!resolvedId) return false;

  if (isPreviewMode) {
    return onlineUserIds.has(resolvedId) || Boolean(user?.is_online);
  }

  if (onlineUserIds.has(resolvedId)) {
    if (user && user.is_online === false && user.last_seen) {
      const joinedAtMs = presenceJoinedAtMs?.[resolvedId];
      const lastSeenMs = Date.parse(user.last_seen);
      if (
        joinedAtMs &&
        !Number.isNaN(lastSeenMs) &&
        lastSeenMs > joinedAtMs + 1500
      ) {
        return false;
      }
    }
    return true;
  }

  if (!user || !user.is_online || !user.last_seen) {
    return false;
  }

  const lastSeenMs = Date.parse(user.last_seen);
  if (Number.isNaN(lastSeenMs)) {
    return false;
  }

  const leftAtMs = presenceLeftAtMs?.[resolvedId];
  if (leftAtMs && leftAtMs >= lastSeenMs + 1000) {
    return false;
  }

  const ageMs = nowMs - lastSeenMs;
  const maxAgeMs = presenceSynced ? STALE_ONLINE_THRESHOLD_MS : INITIAL_SYNC_GRACE_MS;
  return ageMs >= -60_000 && ageMs < maxAgeMs;
}
