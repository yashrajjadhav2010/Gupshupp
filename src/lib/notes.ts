import { UserNote, UserProfile } from '../types';
import { canViewerSeePrivateAccount, FollowingLookup } from './privacy';

export const MAX_NOTE_CHARS = 100;

export const NOTE_QUICK_PROMPTS: string[] = [
  'Coffee run ☕',
  'Who’s free tonight? 👀',
  'Currently obsessed 🎧',
  'Late night grind 💻',
  'In my chill era ✨',
  'Drop a song rec 🎶',
];

export const NOTE_QUICK_REACTIONS: string[] = ['❤️', '🔥', '😂', '😮', '👏', '🫶'];

export function isNoteActive(
  note?: UserNote | null,
  nowMs: number = Date.now()
): note is UserNote {
  if (!note) return false;
  const hasContent = Boolean(note.text?.trim() || note.musicTrack);
  if (!hasContent) return false;
  const expiresMs = Date.parse(note.expiresAt);
  if (Number.isNaN(expiresMs)) return false;
  return expiresMs > nowMs;
}

export function getActiveNote(
  user?: UserProfile | null,
  nowMs: number = Date.now()
): UserNote | null {
  if (!user?.active_note) return null;
  return isNoteActive(user.active_note, nowMs) ? user.active_note : null;
}

export function canViewerSeeNote(
  author: UserProfile | null | undefined,
  viewerId: string | null | undefined,
  followingLookup?: FollowingLookup,
  nowMs: number = Date.now()
): boolean {
  if (!author || !getActiveNote(author, nowMs)) return false;
  return canViewerSeePrivateAccount(author, viewerId, followingLookup);
}

export function formatNoteTimeLeft(expiresAt: string, nowMs: number = Date.now()): string {
  const diffMs = Math.max(0, Date.parse(expiresAt) - nowMs);
  if (!Number.isFinite(diffMs) || diffMs <= 0) return 'Expired';
  const totalMins = Math.floor(diffMs / 60_000);
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs >= 1) return `${hrs}h left`;
  if (mins >= 1) return `${mins}m left`;
  return '<1m left';
}

export function formatNoteAge(createdAt: string, nowMs: number = Date.now()): string {
  const diffMs = Math.max(0, nowMs - Date.parse(createdAt));
  if (!Number.isFinite(diffMs)) return 'Just now';
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

const LIKED_NOTES_KEY_PREFIX = 'gupshup_liked_notes_v1_';

export function getLocallyLikedNoteIds(viewerId?: string | null): string[] {
  if (!viewerId || typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${LIKED_NOTES_KEY_PREFIX}${viewerId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function setLocallyLikedNoteId(
  viewerId: string,
  noteId: string,
  liked: boolean
): string[] {
  const current = new Set(getLocallyLikedNoteIds(viewerId));
  if (liked) current.add(noteId);
  else current.delete(noteId);
  const arr = Array.from(current).slice(-60);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(`${LIKED_NOTES_KEY_PREFIX}${viewerId}`, JSON.stringify(arr));
    } catch {
      // Ignore storage quota errors
    }
  }
  return arr;
}

