import { UserProfile } from '../types';

const MENTION_REGEX = /(^|[\s([{"'])@([A-Za-z0-9_.]{1,30})/g;

export interface ActiveMentionMatch {
  query: string;
  startIndex: number;
  endIndex: number;
}

export function extractMentionHandles(text?: string | null): string[] {
  if (!text) return [];
  const handles = new Set<string>();
  let match: RegExpExecArray | null;
  const regex = new RegExp(MENTION_REGEX.source, 'g');
  while ((match = regex.exec(text)) !== null) {
    const raw = (match[2] || '').replace(/[.,!?]+$/, '').toLowerCase();
    if (raw) handles.add(raw);
  }
  return Array.from(handles);
}

export function resolveMentionedUsers(
  text: string | null | undefined,
  users: UserProfile[],
  excludeUserId?: string | null
): UserProfile[] {
  const handles = extractMentionHandles(text);
  if (handles.length === 0) return [];
  const handleSet = new Set(handles);
  const found: UserProfile[] = [];
  const seenIds = new Set<string>();
  for (const u of users) {
    if (!u.handle) continue;
    if (excludeUserId && u.id === excludeUserId) continue;
    if (handleSet.has(u.handle.toLowerCase()) && !seenIds.has(u.id)) {
      seenIds.add(u.id);
      found.push(u);
    }
  }
  return found;
}

export function getActiveMentionQuery(
  text: string,
  cursorPos?: number | null
): ActiveMentionMatch | null {
  const pos = typeof cursorPos === 'number' && cursorPos >= 0 ? cursorPos : text.length;
  const beforeCursor = text.slice(0, pos);
  const match = /(^|[\s([{"'])@([A-Za-z0-9_.]{0,30})$/.exec(beforeCursor);
  if (!match) return null;
  const query = match[2] || '';
  const startIndex = pos - query.length - 1; // points to '@'
  return {
    query,
    startIndex,
    endIndex: pos,
  };
}

export function applyMentionSuggestion(
  text: string,
  startIndex: number,
  endIndex: number,
  handle: string,
  maxLength?: number
): { nextText: string; nextCursor: number } {
  const inserted = `@${handle} `;
  const combined = `${text.slice(0, startIndex)}${inserted}${text.slice(endIndex)}`;
  const nextText = typeof maxLength === 'number' ? combined.slice(0, maxLength) : combined;
  const nextCursor = Math.min(nextText.length, startIndex + inserted.length);
  return { nextText, nextCursor };
}

export function filterMentionCandidates(
  users: UserProfile[],
  query: string,
  excludeUserId?: string | null,
  limit = 6
): UserProfile[] {
  const q = query.trim().toLowerCase();
  const eligible = users.filter((u) => {
    if (excludeUserId && u.id === excludeUserId) return false;
    if (!u.handle) return false;
    if (!q) return true;
    return (
      u.handle.toLowerCase().includes(q) ||
      u.display_name.toLowerCase().includes(q)
    );
  });

  eligible.sort((a, b) => {
    if (q) {
      const aHandleStarts = a.handle.toLowerCase().startsWith(q) ? 1 : 0;
      const bHandleStarts = b.handle.toLowerCase().startsWith(q) ? 1 : 0;
      if (aHandleStarts !== bHandleStarts) return bHandleStarts - aHandleStarts;
      const aNameStarts = a.display_name.toLowerCase().startsWith(q) ? 1 : 0;
      const bNameStarts = b.display_name.toLowerCase().startsWith(q) ? 1 : 0;
      if (aNameStarts !== bNameStarts) return bNameStarts - aNameStarts;
    }
    if (a.is_verified !== b.is_verified) return a.is_verified ? -1 : 1;
    return a.display_name.localeCompare(b.display_name);
  });

  return eligible.slice(0, limit);
}

export function findUserByHandle(
  users: UserProfile[],
  rawMentionToken: string
): UserProfile | null {
  const clean = rawMentionToken.replace(/^@/, '').replace(/[.,!?]+$/, '').toLowerCase();
  if (!clean) return null;
  return users.find((u) => u.handle.toLowerCase() === clean) || null;
}

export type MentionChatSource = 'note' | 'blink' | 'spark' | 'comment' | 'photo_tag';

export interface MentionChatCardData {
  cardKind: 'mention';
  mentionSource: MentionChatSource;
  sourceId: string;
  authorId: string;
  quote: string;
  previewImageUrl?: string | null;
  gradientStyle?: string;
  noteThemeId?: string;
  sparkCaption?: string;
  musicTitle?: string | null;
  musicArtist?: string | null;
  closeFriendsOnly?: boolean;
  chatPreview?: string;
}

export function getMentionChatPreviewText(source: MentionChatSource): string {
  switch (source) {
    case 'note':
      return '🏷️ Mentioned you in a 24h Note';
    case 'blink':
      return '🏷️ Mentioned you in a Blink';
    case 'spark':
      return '🏷️ Mentioned you in a Spark';
    case 'photo_tag':
      return '🏷️ Tagged you in a Spark';
    case 'comment':
      return '🏷️ Mentioned you in a comment';
    default:
      return '🏷️ Mentioned you';
  }
}

export function parseMentionChatCard(
  meta?: Record<string, any> | null
): MentionChatCardData | null {
  if (!meta || meta.cardKind !== 'mention' || typeof meta.mentionSource !== 'string') {
    return null;
  }
  const allowed: MentionChatSource[] = ['note', 'blink', 'spark', 'comment', 'photo_tag'];
  const mentionSource = allowed.includes(meta.mentionSource as MentionChatSource)
    ? (meta.mentionSource as MentionChatSource)
    : 'spark';
  return {
    cardKind: 'mention',
    mentionSource,
    sourceId: typeof meta.sourceId === 'string' ? meta.sourceId : '',
    authorId: typeof meta.authorId === 'string' ? meta.authorId : '',
    quote: typeof meta.quote === 'string' ? meta.quote : '',
    previewImageUrl: typeof meta.previewImageUrl === 'string' ? meta.previewImageUrl : null,
    gradientStyle: typeof meta.gradientStyle === 'string' ? meta.gradientStyle : undefined,
    noteThemeId: typeof meta.noteThemeId === 'string' ? meta.noteThemeId : undefined,
    sparkCaption: typeof meta.sparkCaption === 'string' ? meta.sparkCaption : undefined,
    musicTitle: typeof meta.musicTitle === 'string' ? meta.musicTitle : null,
    musicArtist: typeof meta.musicArtist === 'string' ? meta.musicArtist : null,
    closeFriendsOnly: Boolean(meta.closeFriendsOnly),
    chatPreview: typeof meta.chatPreview === 'string' ? meta.chatPreview : undefined,
  };
}

