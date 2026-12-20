import { Chat } from '../types';
import {
  getChatVerificationTier,
  isChatBroadcastMode,
  VerificationTier,
} from '../components/common/VerificationBadge';

export const INVITE_CONFIG_KEY = '__invite_config';
export const INVITE_REQUESTS_KEY = '__invite_requests';

export interface GroupInviteConfig {
  code: string;
  enabled: boolean;
  requireApproval: boolean;
  createdBy: string;
  updatedAt: string;
}

export interface GroupJoinRequest {
  userId: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  requestedAt: string;
  note?: string;
}

export interface PublicGroupInvitePreview {
  code: string;
  chatId: string;
  groupName: string;
  groupDescription: string;
  groupAvatar: string;
  memberCount: number;
  verifiedTier: VerificationTier;
  isBroadcast: boolean;
  enabled: boolean;
  requireApproval: boolean;
  viewerStatus?: 'member' | 'pending' | 'eligible';
  updatedAt: string;
}

const VALID_INVITE_CODE_RE = /^[a-z0-9_-]{6,24}$/;

export function generateInviteCode(length = 10): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let result = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < length; i += 1) {
      result += chars[bytes[i] % chars.length];
    }
    return result;
  }
  for (let i = 0; i < length; i += 1) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function normalizeInviteCodeClient(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  return VALID_INVITE_CODE_RE.test(cleaned) ? cleaned : '';
}

export function extractInviteCodeFromInput(rawInput: string): string {
  const trimmed = rawInput.trim();
  if (!trimmed) return '';

  // Support direct invite code entry
  const direct = normalizeInviteCodeClient(trimmed);
  if (direct) return direct;

  // Support full invite URL like https://tashaan.app/join/abc12345 or ?join=abc12345
  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://tashaan.app/${trimmed.replace(/^\/+/, '')}`);
    const pathMatch = /^\/join\/([a-z0-9_-]{6,24})\/?$/i.exec(parsed.pathname);
    if (pathMatch?.[1]) {
      return normalizeInviteCodeClient(pathMatch[1]);
    }
    const joinParam = parsed.searchParams.get('join');
    if (joinParam) {
      return normalizeInviteCodeClient(joinParam);
    }
  } catch {
    // Fall back to regex extraction
  }

  const pathRegexMatch = /\/join\/([a-z0-9_-]{6,24})/i.exec(trimmed);
  if (pathRegexMatch?.[1]) {
    return normalizeInviteCodeClient(pathRegexMatch[1]);
  }

  const match = /[?&]join=([a-z0-9_-]{6,24})/i.exec(trimmed);
  return match?.[1] ? normalizeInviteCodeClient(match[1]) : '';
}

export function buildGroupInviteUrl(code: string): string {
  const safeCode = normalizeInviteCodeClient(code) || code.trim();
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/join/${encodeURIComponent(safeCode)}`;
  }
  return `/join/${encodeURIComponent(safeCode)}`;
}

export function readGroupInviteConfig(chat?: Chat | null): GroupInviteConfig | null {
  if (!chat?.is_group) return null;
  const raw = chat.nicknames?.[INVITE_CONFIG_KEY];
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<GroupInviteConfig>;
    const code = typeof parsed.code === 'string' ? normalizeInviteCodeClient(parsed.code) : '';
    if (!code) return null;
    return {
      code,
      enabled: parsed.enabled === undefined ? true : Boolean(parsed.enabled),
      requireApproval: Boolean(parsed.requireApproval),
      createdBy: typeof parsed.createdBy === 'string' ? parsed.createdBy : '',
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function readGroupJoinRequests(chat?: Chat | null): GroupJoinRequest[] {
  if (!chat?.is_group) return [];
  const raw = chat.nicknames?.[INVITE_REQUESTS_KEY];
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is GroupJoinRequest =>
        Boolean(item) &&
        typeof (item as GroupJoinRequest).userId === 'string' &&
        (item as GroupJoinRequest).userId.trim().length > 0
    );
  } catch {
    return [];
  }
}

export function buildInvitePreviewFromChat(
  chat: Chat,
  config: GroupInviteConfig,
  viewerUserId?: string
): PublicGroupInvitePreview {
  const pending = readGroupJoinRequests(chat);
  const viewerStatus =
    viewerUserId && chat.participants.includes(viewerUserId)
      ? 'member'
      : viewerUserId && pending.some((r) => r.userId === viewerUserId)
      ? 'pending'
      : 'eligible';

  return {
    code: config.code,
    chatId: chat.id,
    groupName: chat.group_name || 'Group Chat',
    groupDescription: chat.group_description || '',
    groupAvatar: chat.group_avatar || '',
    memberCount: chat.participants.length,
    verifiedTier: getChatVerificationTier(chat, {}),
    isBroadcast: isChatBroadcastMode(chat),
    enabled: config.enabled,
    requireApproval: config.requireApproval,
    viewerStatus,
    updatedAt: config.updatedAt,
  };
}
