import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import type { Server as SocketIOServer } from 'socket.io';
import { sendPushToUsers } from './pushRoutes.ts';

export type InviteVerificationTier = 'none' | 'verified' | 'official' | 'gupshup';

export interface ServerGroupJoinRequest {
  userId: string;
  displayName: string;
  handle: string;
  avatarUrl: string;
  requestedAt: string;
  note?: string;
}

export interface ServerGroupInviteRecord {
  code: string;
  chatId: string;
  groupName: string;
  groupDescription: string;
  groupAvatar: string;
  memberCount: number;
  verifiedTier: InviteVerificationTier;
  isBroadcast: boolean;
  enabled: boolean;
  requireApproval: boolean;
  adminIds: string[];
  participantIds: string[];
  createdBy: string;
  updatedAt: string;
  pendingRequests: ServerGroupJoinRequest[];
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'group_invites.json');
const MAX_STORED_INVITES = 400;
const VALID_CODE_RE = /^[a-z0-9_-]{6,24}$/;

let memoryInvites: ServerGroupInviteRecord[] | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function getSupabaseConfig(): { url: string; apiKey: string; authBearer: string } | null {
  const url = (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
  const anonKey = (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || (!anonKey && !serviceKey)) return null;
  return {
    url,
    apiKey: serviceKey || anonKey,
    authBearer: serviceKey || anonKey,
  };
}

export function normalizeInviteCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toLowerCase();
  return VALID_CODE_RE.test(cleaned) ? cleaned : '';
}

function normalizeStringArray(raw: unknown, maxItems = 300): string[] {
  if (!Array.isArray(raw)) return [];
  const unique = new Set<string>();
  for (const item of raw) {
    if (typeof item === 'string' && item.trim()) {
      unique.add(item.trim().slice(0, 120));
      if (unique.size >= maxItems) break;
    }
  }
  return Array.from(unique);
}

function normalizeJoinRequest(raw: unknown): ServerGroupJoinRequest | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const userId = typeof obj.userId === 'string' ? obj.userId.trim().slice(0, 120) : '';
  if (!userId) return null;
  return {
    userId,
    displayName:
      typeof obj.displayName === 'string' && obj.displayName.trim()
        ? obj.displayName.trim().slice(0, 80)
        : 'Member',
    handle:
      typeof obj.handle === 'string' && obj.handle.trim()
        ? obj.handle.trim().slice(0, 60)
        : 'user',
    avatarUrl: typeof obj.avatarUrl === 'string' ? obj.avatarUrl.trim().slice(0, 600) : '',
    requestedAt:
      typeof obj.requestedAt === 'string' && !Number.isNaN(Date.parse(obj.requestedAt))
        ? obj.requestedAt
        : new Date().toISOString(),
    note: typeof obj.note === 'string' ? obj.note.trim().slice(0, 180) : undefined,
  };
}

function normalizeInviteRecord(raw: unknown): ServerGroupInviteRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const code = normalizeInviteCode(obj.code);
  const chatId = typeof obj.chatId === 'string' ? obj.chatId.trim().slice(0, 120) : '';
  if (!code || !chatId) return null;

  const tier =
    obj.verifiedTier === 'verified' ||
    obj.verifiedTier === 'official' ||
    obj.verifiedTier === 'gupshup'
      ? obj.verifiedTier
      : 'none';

  const pendingRaw = Array.isArray(obj.pendingRequests) ? obj.pendingRequests : [];
  const pendingMap = new Map<string, ServerGroupJoinRequest>();
  for (const item of pendingRaw) {
    const normalized = normalizeJoinRequest(item);
    if (normalized) pendingMap.set(normalized.userId, normalized);
  }

  const participants = normalizeStringArray(obj.participantIds, 500);
  const admins = normalizeStringArray(obj.adminIds, 100);
  const memberCount =
    typeof obj.memberCount === 'number' && Number.isFinite(obj.memberCount)
      ? Math.max(participants.length, Math.round(obj.memberCount))
      : participants.length;

  return {
    code,
    chatId,
    groupName:
      typeof obj.groupName === 'string' && obj.groupName.trim()
        ? obj.groupName.trim().slice(0, 100)
        : 'Group Chat',
    groupDescription:
      typeof obj.groupDescription === 'string' ? obj.groupDescription.trim().slice(0, 260) : '',
    groupAvatar: typeof obj.groupAvatar === 'string' ? obj.groupAvatar.trim().slice(0, 600) : '',
    memberCount,
    verifiedTier: tier,
    isBroadcast: Boolean(obj.isBroadcast),
    enabled: obj.enabled === undefined ? true : Boolean(obj.enabled),
    requireApproval: Boolean(obj.requireApproval),
    adminIds: admins,
    participantIds: participants,
    createdBy: typeof obj.createdBy === 'string' ? obj.createdBy.trim().slice(0, 120) : '',
    updatedAt:
      typeof obj.updatedAt === 'string' && !Number.isNaN(Date.parse(obj.updatedAt))
        ? obj.updatedAt
        : new Date().toISOString(),
    pendingRequests: Array.from(pendingMap.values()),
  };
}

function loadInvitesSync(): ServerGroupInviteRecord[] {
  if (memoryInvites) return memoryInvites;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memoryInvites = parsed
          .map((item) => normalizeInviteRecord(item))
          .filter((item): item is ServerGroupInviteRecord => Boolean(item))
          .slice(0, MAX_STORED_INVITES);
        return memoryInvites;
      }
    }
  } catch {
    // Start fresh if unreadable
  }
  memoryInvites = [];
  return memoryInvites;
}

function persistInvites(invites: ServerGroupInviteRecord[]): Promise<void> {
  memoryInvites = invites.slice(0, MAX_STORED_INVITES);
  const snapshot = JSON.stringify(memoryInvites, null, 2);
  writeQueue = writeQueue
    .then(async () => {
      await fsp.mkdir(DATA_DIR, { recursive: true });
      await fsp.writeFile(DATA_FILE, snapshot, 'utf8');
    })
    .catch(() => {
      // Keep in-memory store intact
    });
  return writeQueue;
}

function toPublicInviteView(record: ServerGroupInviteRecord, viewerUserId?: string) {
  const viewerStatus =
    viewerUserId && record.participantIds.includes(viewerUserId)
      ? 'member'
      : viewerUserId && record.pendingRequests.some((r) => r.userId === viewerUserId)
      ? 'pending'
      : 'eligible';

  return {
    code: record.code,
    chatId: record.chatId,
    groupName: record.groupName,
    groupDescription: record.groupDescription,
    groupAvatar: record.groupAvatar,
    memberCount: Math.max(record.memberCount, record.participantIds.length),
    verifiedTier: record.verifiedTier,
    isBroadcast: record.isBroadcast,
    enabled: record.enabled,
    requireApproval: record.requireApproval,
    viewerStatus,
    updatedAt: record.updatedAt,
  };
}

async function addMemberToSupabaseChat(
  chatId: string,
  newParticipantId: string,
  removePendingUserId?: string
): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg || !chatId || !newParticipantId) return false;

  try {
    const getRes = await fetch(
      `${cfg.url}/rest/v1/chats?id=eq.${encodeURIComponent(chatId)}&select=participants,deleted_by,nicknames`,
      {
        headers: {
          apikey: cfg.apiKey,
          Authorization: `Bearer ${cfg.authBearer}`,
        },
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!getRes.ok) return false;
    const rows = (await getRes.json()) as {
      participants?: string[];
      deleted_by?: string[];
      nicknames?: Record<string, string>;
    }[];
    const row = rows?.[0];
    if (!row) return false;

    const participants = Array.from(
      new Set([...(row.participants || []), newParticipantId])
    );
    const deletedBy = (row.deleted_by || []).filter((id) => id !== newParticipantId);
    const nicknames = { ...(row.nicknames || {}) };
    if (removePendingUserId && nicknames.__invite_requests) {
      try {
        const parsed = JSON.parse(nicknames.__invite_requests) as ServerGroupJoinRequest[];
        if (Array.isArray(parsed)) {
          nicknames.__invite_requests = JSON.stringify(
            parsed.filter((r) => r.userId !== removePendingUserId)
          );
        }
      } catch {
        // Ignore malformed JSON
      }
    }

    const patchRes = await fetch(
      `${cfg.url}/rest/v1/chats?id=eq.${encodeURIComponent(chatId)}`,
      {
        method: 'PATCH',
        headers: {
          apikey: cfg.apiKey,
          Authorization: `Bearer ${cfg.authBearer}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({
          participants,
          deleted_by: deletedBy,
          nicknames,
          updated_at: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(4000),
      }
    );
    return patchRes.ok;
  } catch {
    return false;
  }
}

export function getPublicInviteByCode(codeRaw: string, viewerUserId?: string) {
  const code = normalizeInviteCode(codeRaw);
  if (!code) return null;
  const record = loadInvitesSync().find((item) => item.code === code && item.enabled);
  return record ? toPublicInviteView(record, viewerUserId) : null;
}

export function listActivePublicInviteCodes(): { code: string; updatedAt: string }[] {
  return loadInvitesSync()
    .filter((item) => item.enabled)
    .slice(0, 100)
    .map((item) => ({ code: item.code, updatedAt: item.updatedAt }));
}

export function attachInviteRoutes(app: Express, io?: SocketIOServer): void {
  app.get('/api/invites/chat/:chatId/status', (req: Request, res: Response) => {
    const chatId = String(req.params.chatId || '').trim();
    const viewerUserId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
    if (!chatId) {
      res.status(400).json({ error: 'chatId is required.' });
      return;
    }

    const existing = loadInvitesSync().find((item) => item.chatId === chatId);
    if (!existing) {
      res.json({ invite: null, pendingRequests: [] });
      return;
    }

    const isAdmin = viewerUserId && existing.adminIds.includes(viewerUserId);
    res.json({
      invite: toPublicInviteView(existing, viewerUserId),
      pendingRequests: isAdmin ? existing.pendingRequests : [],
    });
  });

  app.get('/api/invites/:code', (req: Request, res: Response) => {
    const code = normalizeInviteCode(req.params.code);
    const viewerUserId = typeof req.query.userId === 'string' ? req.query.userId.trim() : '';
    if (!code) {
      res.status(400).json({ error: 'Invalid invite code format.' });
      return;
    }

    const record = loadInvitesSync().find((item) => item.code === code);
    if (!record || !record.enabled) {
      res.status(404).json({ error: 'This invite link is expired or disabled.' });
      return;
    }

    res.json({ invite: toPublicInviteView(record, viewerUserId) });
  });

  app.post('/api/invites', async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const actorUserId =
      typeof body.actorUserId === 'string' ? body.actorUserId.trim().slice(0, 120) : '';
    const chatId = typeof body.chatId === 'string' ? body.chatId.trim().slice(0, 120) : '';
    const code = normalizeInviteCode(body.code);

    if (!actorUserId || !chatId || !code) {
      res.status(400).json({ error: 'actorUserId, chatId, and valid invite code are required.' });
      return;
    }

    const current = loadInvitesSync();
    const existingForChat = current.find((item) => item.chatId === chatId);
    if (
      existingForChat &&
      existingForChat.adminIds.length > 0 &&
      !existingForChat.adminIds.includes(actorUserId)
    ) {
      res.status(403).json({ error: 'Only group admins can update invite links.' });
      return;
    }

    const nextAdmins = normalizeStringArray(body.adminIds, 100);
    if (nextAdmins.length > 0 && !nextAdmins.includes(actorUserId)) {
      res.status(403).json({ error: 'Only group admins can manage invite links.' });
      return;
    }

    const normalized = normalizeInviteRecord({
      code,
      chatId,
      groupName: body.groupName ?? existingForChat?.groupName ?? 'Group Chat',
      groupDescription: body.groupDescription ?? existingForChat?.groupDescription ?? '',
      groupAvatar: body.groupAvatar ?? existingForChat?.groupAvatar ?? '',
      memberCount: body.memberCount ?? existingForChat?.memberCount ?? 1,
      verifiedTier: body.verifiedTier ?? existingForChat?.verifiedTier ?? 'none',
      isBroadcast: body.isBroadcast ?? existingForChat?.isBroadcast ?? false,
      enabled: body.enabled ?? existingForChat?.enabled ?? true,
      requireApproval: body.requireApproval ?? existingForChat?.requireApproval ?? false,
      adminIds: nextAdmins.length > 0 ? nextAdmins : existingForChat?.adminIds || [actorUserId],
      participantIds:
        Array.isArray(body.participantIds) && body.participantIds.length > 0
          ? body.participantIds
          : existingForChat?.participantIds || [actorUserId],
      createdBy: existingForChat?.createdBy || actorUserId,
      updatedAt: new Date().toISOString(),
      pendingRequests: Array.isArray(body.pendingRequests)
        ? body.pendingRequests
        : existingForChat?.pendingRequests || [],
    });

    if (!normalized) {
      res.status(400).json({ error: 'Invalid invite configuration payload.' });
      return;
    }

    // Replace previous invite for the same chatId or same code
    const filtered = current.filter(
      (item) => item.chatId !== chatId && item.code !== normalized.code
    );
    await persistInvites([normalized, ...filtered]);
    io?.emit('invites:updated', { chatId, code: normalized.code });

    res.status(201).json({
      ok: true,
      invite: toPublicInviteView(normalized, actorUserId),
      pendingRequests: normalized.pendingRequests,
    });
  });

  app.post('/api/invites/:code/request', async (req: Request, res: Response) => {
    const code = normalizeInviteCode(req.params.code);
    const body = (req.body || {}) as Record<string, unknown>;
    const reqUser = normalizeJoinRequest({
      userId: body.userId,
      displayName: body.displayName,
      handle: body.handle,
      avatarUrl: body.avatarUrl,
      note: body.note,
      requestedAt: new Date().toISOString(),
    });

    if (!code || !reqUser) {
      res.status(400).json({ error: 'Valid invite code and requester info are required.' });
      return;
    }

    const current = loadInvitesSync();
    const record = current.find((item) => item.code === code);
    if (!record || !record.enabled) {
      res.status(404).json({ error: 'This invite link is expired or disabled.' });
      return;
    }

    if (record.participantIds.includes(reqUser.userId)) {
      res.json({
        status: 'already_member',
        invite: toPublicInviteView(record, reqUser.userId),
      });
      return;
    }

    if (!record.requireApproval) {
      const nextParticipants = Array.from(new Set([...record.participantIds, reqUser.userId]));
      const updatedRecord: ServerGroupInviteRecord = {
        ...record,
        participantIds: nextParticipants,
        memberCount: Math.max(record.memberCount, nextParticipants.length),
        pendingRequests: record.pendingRequests.filter((r) => r.userId !== reqUser.userId),
        updatedAt: new Date().toISOString(),
      };
      const nextList = current.map((item) => (item.code === code ? updatedRecord : item));
      await persistInvites(nextList);
      const supabaseSynced = await addMemberToSupabaseChat(
        record.chatId,
        reqUser.userId,
        reqUser.userId
      );
      io?.emit('invites:updated', {
        chatId: record.chatId,
        code,
        joinedUserId: reqUser.userId,
      });

      if (record.adminIds.length > 0) {
        void sendPushToUsers(record.adminIds, {
          category: 'social',
          title: `${reqUser.displayName} joined ${record.groupName}`,
          body: `@${reqUser.handle} joined via group invite link.`,
          chatId: record.chatId,
          tab: 'chats',
          tag: `invite-join-${record.chatId}`,
        });
      }

      res.json({
        status: 'joined',
        supabaseSynced,
        invite: toPublicInviteView(updatedRecord, reqUser.userId),
      });
      return;
    }

    // Approval required path
    const nextPending = [
      reqUser,
      ...record.pendingRequests.filter((r) => r.userId !== reqUser.userId),
    ].slice(0, 100);

    const updatedRecord: ServerGroupInviteRecord = {
      ...record,
      pendingRequests: nextPending,
      updatedAt: new Date().toISOString(),
    };
    const nextList = current.map((item) => (item.code === code ? updatedRecord : item));
    await persistInvites(nextList);
    io?.emit('invites:updated', {
      chatId: record.chatId,
      code,
      pendingUserId: reqUser.userId,
    });

    if (record.adminIds.length > 0) {
      void sendPushToUsers(record.adminIds, {
        category: 'social',
        title: `Join request for ${record.groupName}`,
        body: `${reqUser.displayName} (@${reqUser.handle}) requested to join. Tap to review.`,
        chatId: record.chatId,
        tab: 'chats',
        tag: `invite-req-${record.chatId}`,
      });
    }

    res.status(202).json({
      status: 'pending',
      invite: toPublicInviteView(updatedRecord, reqUser.userId),
    });
  });

  app.post('/api/invites/:code/resolve', async (req: Request, res: Response) => {
    const code = normalizeInviteCode(req.params.code);
    const body = (req.body || {}) as Record<string, unknown>;
    const actorUserId =
      typeof body.actorUserId === 'string' ? body.actorUserId.trim().slice(0, 120) : '';
    const targetUserId =
      typeof body.targetUserId === 'string' ? body.targetUserId.trim().slice(0, 120) : '';
    const action = body.action === 'approve' ? 'approve' : body.action === 'decline' ? 'decline' : '';

    if (!code || !actorUserId || !targetUserId || !action) {
      res.status(400).json({ error: 'code, actorUserId, targetUserId, and action are required.' });
      return;
    }

    const current = loadInvitesSync();
    const record = current.find((item) => item.code === code);
    if (!record) {
      res.status(404).json({ error: 'Invite record not found.' });
      return;
    }

    if (record.adminIds.length > 0 && !record.adminIds.includes(actorUserId)) {
      res.status(403).json({ error: 'Only group admins can review join requests.' });
      return;
    }

    const remainingPending = record.pendingRequests.filter((r) => r.userId !== targetUserId);
    const nextParticipants =
      action === 'approve'
        ? Array.from(new Set([...record.participantIds, targetUserId]))
        : record.participantIds;

    const updatedRecord: ServerGroupInviteRecord = {
      ...record,
      participantIds: nextParticipants,
      memberCount:
        action === 'approve'
          ? Math.max(record.memberCount, nextParticipants.length)
          : record.memberCount,
      pendingRequests: remainingPending,
      updatedAt: new Date().toISOString(),
    };

    await persistInvites(current.map((item) => (item.code === code ? updatedRecord : item)));

    if (action === 'approve') {
      await addMemberToSupabaseChat(record.chatId, targetUserId, targetUserId);
      void sendPushToUsers([targetUserId], {
        category: 'social',
        title: `Approved for ${record.groupName}`,
        body: 'An admin approved your request to join. Jump into the chat!',
        chatId: record.chatId,
        tab: 'chats',
        tag: `invite-approved-${record.chatId}`,
      });
    }

    io?.emit('invites:updated', {
      chatId: record.chatId,
      code,
      resolvedUserId: targetUserId,
      action,
    });

    res.json({
      ok: true,
      action,
      invite: toPublicInviteView(updatedRecord, actorUserId),
      pendingRequests: updatedRecord.pendingRequests,
    });
  });
}
