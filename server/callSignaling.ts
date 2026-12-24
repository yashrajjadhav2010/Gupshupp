import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import type { Express, NextFunction, Request, Response } from 'express';
import { Server as SocketIOServer, type Socket } from 'socket.io';
import { sendPushToUsers } from './pushRoutes.ts';

export type ServerCallStatus =
  | 'ringing'
  | 'active'
  | 'ended'
  | 'missed'
  | 'declined'
  | 'cancelled'
  | 'failed';

export interface ServerCallParticipant {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string;
  is_verified?: boolean;
  badges?: string[];
}

export interface ServerCallLog {
  id: string;
  caller_id: string;
  callee_id: string;
  chat_id: string | null;
  status: ServerCallStatus;
  ended_reason: string | null;
  started_at: string;
  answered_at: string | null;
  ended_at: string | null;
  duration_sec: number;
  created_at: string;
}

interface ActiveServerCall {
  callId: string;
  callerId: string;
  calleeId: string;
  chatId: string | null;
  callerProfile: ServerCallParticipant;
  calleeProfile: ServerCallParticipant;
  status: 'ringing' | 'active';
  startedAt: string;
  answeredAt: string | null;
  ringTimer: ReturnType<typeof setTimeout> | null;
}

interface AuthenticatedSocketData {
  userId: string;
  profile: ServerCallParticipant;
  authMode: 'clerk' | 'preview';
  bearerToken?: string;
}

interface ClerkJwk {
  kid?: string;
  kty: string;
  n?: string;
  e?: string;
  alg?: string;
  use?: string;
}

const RING_TIMEOUT_MS = 35_000;
const DISCONNECT_GRACE_MS = 4_000;
const PREVIEW_TOKEN_TTL_MS = 1000 * 60 * 60 * 12; // 12h
const MAX_SDP_BYTES = 65_536;
const MAX_ICE_BYTES = 8_192;

// Ephemeral fallback secret per server process when CALL_SESSION_SECRET isn't provided (Preview Mode only)
const RUNTIME_PREVIEW_SECRET =
  process.env.CALL_SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

const jwksCache: { keys: ClerkJwk[]; fetchedAt: number; issuerUrl: string } = {
  keys: [],
  fetchedAt: 0,
  issuerUrl: '',
};

function getClerkPublishableKey(): string {
  return (process.env.VITE_CLERK_PUBLISHABLE_KEY || '').trim();
}

function getSupabaseUrl(): string {
  return (process.env.VITE_SUPABASE_URL || '').trim().replace(/\/$/, '');
}

function getSupabaseAnonKey(): string {
  return (process.env.VITE_SUPABASE_ANON_KEY || '').trim();
}

function getSupabaseServiceKey(): string {
  return (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
}

export function isLiveAuthConfigured(): boolean {
  const pk = getClerkPublishableKey();
  const sbUrl = getSupabaseUrl();
  const sbKey = getSupabaseAnonKey();
  return Boolean(pk.startsWith('pk_') && sbUrl.startsWith('http') && sbKey.length > 15);
}

function deriveClerkIssuerUrl(publishableKey: string): string | null {
  try {
    const parts = publishableKey.split('_');
    if (parts.length < 3) return null;
    const encoded = parts.slice(2).join('_');
    const decoded = Buffer.from(encoded, 'base64').toString('utf8').replace(/\$+$/, '');
    if (!decoded || !decoded.includes('.')) return null;
    return `https://${decoded}`;
  } catch {
    return null;
  }
}

function base64UrlDecode(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + '='.repeat(padLen), 'base64');
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function fetchClerkJwks(issuerUrl: string, forceRefresh = false): Promise<ClerkJwk[]> {
  const now = Date.now();
  if (
    !forceRefresh &&
    jwksCache.issuerUrl === issuerUrl &&
    jwksCache.keys.length > 0 &&
    now - jwksCache.fetchedAt < 10 * 60_000
  ) {
    return jwksCache.keys;
  }

  const res = await fetch(`${issuerUrl}/.well-known/jwks.json`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch Clerk JWKS (${res.status})`);
  }
  const body = (await res.json()) as { keys?: ClerkJwk[] };
  const keys = Array.isArray(body.keys) ? body.keys : [];
  jwksCache.keys = keys;
  jwksCache.fetchedAt = now;
  jwksCache.issuerUrl = issuerUrl;
  return keys;
}

async function verifyClerkJwt(token: string): Promise<{ sub: string }> {
  const segments = token.split('.');
  if (segments.length !== 3) {
    throw new Error('Malformed JWT');
  }
  const [headerB64, payloadB64, sigB64] = segments;
  const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
    sub?: string;
    exp?: number;
    nbf?: number;
    iss?: string;
  };

  if (header.alg !== 'RS256') {
    throw new Error('Unsupported JWT algorithm');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Missing JWT subject');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp === 'number' && nowSec > payload.exp + 60) {
    throw new Error('Token expired');
  }
  if (typeof payload.nbf === 'number' && nowSec + 60 < payload.nbf) {
    throw new Error('Token not yet valid');
  }

  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');
  const signature = base64UrlDecode(sigB64);

  const staticPem = (process.env.CLERK_JWT_KEY || '').trim();
  if (staticPem) {
    const ok = crypto.verify(
      'RSA-SHA256',
      signingInput,
      staticPem.replace(/\\n/g, '\n'),
      signature
    );
    if (!ok) throw new Error('Invalid JWT signature');
    return { sub: payload.sub };
  }

  const issuerUrl = deriveClerkIssuerUrl(getClerkPublishableKey());
  if (!issuerUrl) {
    throw new Error('Cannot derive Clerk JWKS issuer');
  }
  if (payload.iss && payload.iss.replace(/\/$/, '') !== issuerUrl.replace(/\/$/, '')) {
    throw new Error('Invalid JWT issuer');
  }

  let keys = await fetchClerkJwks(issuerUrl, false);
  let matched = header.kid ? keys.find((k) => k.kid === header.kid) : keys[0];
  if (!matched && header.kid) {
    keys = await fetchClerkJwks(issuerUrl, true);
    matched = keys.find((k) => k.kid === header.kid);
  }
  if (!matched) {
    throw new Error('Matching Clerk signing key not found');
  }

  const publicKey = crypto.createPublicKey({
    key: matched as unknown as crypto.JsonWebKey,
    format: 'jwk',
  });
  const ok = crypto.verify('RSA-SHA256', signingInput, publicKey, signature);
  if (!ok) {
    throw new Error('Invalid JWT signature');
  }

  return { sub: payload.sub };
}

function signPreviewSessionToken(profile: ServerCallParticipant): string {
  const payload = {
    sub: profile.id,
    handle: profile.handle,
    display_name: profile.display_name,
    avatar_url: profile.avatar_url,
    is_verified: Boolean(profile.is_verified),
    exp: Date.now() + PREVIEW_TOKEN_TTL_MS,
  };
  const encoded = base64UrlEncode(JSON.stringify(payload));
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', RUNTIME_PREVIEW_SECRET).update(encoded).digest()
  );
  return `pv1.${encoded}.${sig}`;
}

function verifyPreviewSessionToken(token: string): ServerCallParticipant {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'pv1') {
    throw new Error('Invalid preview token format');
  }
  const encoded = parts[1];
  const providedSig = parts[2];
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', RUNTIME_PREVIEW_SECRET).update(encoded).digest()
  );
  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new Error('Invalid preview token signature');
  }

  const parsed = JSON.parse(base64UrlDecode(encoded).toString('utf8')) as {
    sub?: string;
    handle?: string;
    display_name?: string;
    avatar_url?: string;
    is_verified?: boolean;
    exp?: number;
  };
  if (!parsed.sub || typeof parsed.sub !== 'string') {
    throw new Error('Missing preview subject');
  }
  if (!parsed.exp || Date.now() > parsed.exp) {
    throw new Error('Preview token expired');
  }
  return {
    id: parsed.sub,
    handle: String(parsed.handle || parsed.sub).slice(0, 40),
    display_name: String(parsed.display_name || parsed.sub).slice(0, 80),
    avatar_url: String(parsed.avatar_url || '').slice(0, 500),
    is_verified: Boolean(parsed.is_verified),
  };
}

function supabaseHeaders(tokenOverride?: string): Record<string, string> {
  const serviceKey = getSupabaseServiceKey();
  const anonKey = getSupabaseAnonKey();
  const keyToUse = serviceKey || anonKey;
  return {
    apikey: keyToUse,
    Authorization: `Bearer ${serviceKey || tokenOverride || anonKey}`,
    'Content-Type': 'application/json',
  };
}

async function supabaseFetch(
  pathAndQuery: string,
  init: RequestInit = {},
  bearerToken?: string
): Promise<globalThis.Response | null> {
  const sbUrl = getSupabaseUrl();
  const anonKey = getSupabaseAnonKey();
  if (!sbUrl || !anonKey) return null;

  const serviceKey = getSupabaseServiceKey();
  const url = `${sbUrl}${pathAndQuery}`;

  const firstRes = await fetch(url, {
    ...init,
    headers: {
      ...supabaseHeaders(bearerToken),
      ...(init.headers as Record<string, string> | undefined),
    },
  });

  if (!serviceKey && bearerToken && (firstRes.status === 401 || firstRes.status === 403)) {
    return fetch(url, {
      ...init,
      headers: {
        ...supabaseHeaders(anonKey),
        ...(init.headers as Record<string, string> | undefined),
      },
    });
  }

  return firstRes;
}

const PROFILE_CACHE_TTL_MS = 60_000;
const profileLookupCache = new Map<string, { profile: ServerCallParticipant; expiresAt: number }>();

export async function fetchSupabaseUserProfile(
  userId: string,
  bearerToken?: string
): Promise<ServerCallParticipant | null> {
  const now = Date.now();
  const cached = profileLookupCache.get(userId);
  if (cached && cached.expiresAt > now) {
    return cached.profile;
  }
  try {
    const res = await supabaseFetch(
      `/rest/v1/users?id=eq.${encodeURIComponent(
        userId
      )}&select=id,handle,display_name,avatar_url,is_verified,badges&limit=1`,
      {},
      bearerToken
    );
    if (!res || !res.ok) return null;
    const rows = (await res.json()) as ServerCallParticipant[];
    const row = rows[0] || null;
    if (row) {
      if (profileLookupCache.size > 2500) {
        const oldestKey = profileLookupCache.keys().next().value;
        if (oldestKey) profileLookupCache.delete(oldestKey);
      }
      profileLookupCache.set(userId, { profile: row, expiresAt: now + PROFILE_CACHE_TTL_MS });
    }
    return row;
  } catch {
    return null;
  }
}

export async function checkSupabaseBlockedPair(
  userA: string,
  userB: string,
  bearerToken?: string
): Promise<boolean> {
  try {
    const a = encodeURIComponent(userA);
    const b = encodeURIComponent(userB);
    const res = await supabaseFetch(
      `/rest/v1/blocked_users?or=(and(blocker_id.eq.${a},blocked_id.eq.${b}),and(blocker_id.eq.${b},blocked_id.eq.${a}))&select=id&limit=1`,
      {},
      bearerToken
    );
    if (!res || !res.ok) return false;
    const rows = (await res.json()) as Array<{ id: string }>;
    return rows.length > 0;
  } catch {
    return false;
  }
}

async function persistCallLogToSupabase(
  log: ServerCallLog,
  bearerToken?: string
): Promise<void> {
  try {
    await supabaseFetch(
      '/rest/v1/call_logs',
      {
        method: 'POST',
        headers: {
          Prefer: 'resolution=merge-duplicates',
        },
        body: JSON.stringify(log),
      },
      bearerToken
    );
  } catch {
    // Non-fatal fallback: in-memory log store remains available
  }
}

async function fetchSupabaseCallHistory(
  userId: string,
  bearerToken?: string
): Promise<ServerCallLog[]> {
  try {
    const uid = encodeURIComponent(userId);
    const res = await supabaseFetch(
      `/rest/v1/call_logs?or=(caller_id.eq.${uid},callee_id.eq.${uid})&order=created_at.desc&limit=60`,
      {},
      bearerToken
    );
    if (!res || !res.ok) return [];
    const rows = (await res.json()) as ServerCallLog[];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function sanitizeParticipant(
  userId: string,
  raw?: Partial<ServerCallParticipant> | null
): ServerCallParticipant {
  const safeBadges = Array.isArray(raw?.badges)
    ? raw!.badges
        .filter((b): b is string => typeof b === 'string')
        .map((b) => b.slice(0, 40))
        .slice(0, 10)
    : undefined;
  return {
    id: userId,
    handle: String(raw?.handle || userId).slice(0, 40),
    display_name: String(raw?.display_name || raw?.handle || 'Tashaan User').slice(0, 80),
    avatar_url: String(raw?.avatar_url || '').slice(0, 500),
    is_verified: Boolean(raw?.is_verified),
    ...(safeBadges ? { badges: safeBadges } : {}),
  };
}

function isValidSdpPayload(val: unknown): val is { type: string; sdp: string } {
  if (!val || typeof val !== 'object') return false;
  const obj = val as Record<string, unknown>;
  if (typeof obj.type !== 'string' || typeof obj.sdp !== 'string') return false;
  if (!['offer', 'answer'].includes(obj.type)) return false;
  return obj.sdp.length > 0 && obj.sdp.length <= MAX_SDP_BYTES;
}

function isValidIceCandidate(val: unknown): boolean {
  if (!val || typeof val !== 'object') return false;
  try {
    return JSON.stringify(val).length <= MAX_ICE_BYTES;
  } catch {
    return false;
  }
}

async function authenticateRequestToken(
  token: string,
  liveMode: boolean
): Promise<{ userId: string; authMode: 'clerk' | 'preview'; profile?: ServerCallParticipant }> {
  if (!token) {
    throw new Error('Authentication required');
  }
  if (liveMode) {
    const verified = await verifyClerkJwt(token);
    return { userId: verified.sub, authMode: 'clerk' };
  }
  const previewProfile = verifyPreviewSessionToken(token);
  return { userId: previewProfile.id, authMode: 'preview', profile: previewProfile };
}

export async function authenticateBearerRequest(req: Request): Promise<{
  userId: string;
  authMode: 'clerk' | 'preview';
  profile?: ServerCallParticipant;
  token: string;
}> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const liveMode = isLiveAuthConfigured();
  const auth = await authenticateRequestToken(token, liveMode);
  return { ...auth, token };
}

export function attachCallSignaling(app: Express, httpServer: HttpServer): SocketIOServer {
  const liveMode = isLiveAuthConfigured();

  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: true,
      credentials: true,
    },
    transports: ['polling', 'websocket'],
    pingInterval: 20_000,
    pingTimeout: 25_000,
    httpCompression: { threshold: 2048 },
    perMessageDeflate: {
      threshold: 2048,
    },
    maxHttpBufferSize: 1_000_000,
  });

  // Active call state & metadata store
  const userSockets = new Map<string, Set<string>>();
  const socketTokens = new Map<string, string>();
  const userProfiles = new Map<string, ServerCallParticipant>();
  const userBlocks = new Map<string, Set<string>>();
  const activeCalls = new Map<string, ActiveServerCall>();
  const userActiveCall = new Map<string, string>();
  const disconnectTimers = new Map<string, ReturnType<typeof setTimeout>>();
  const callHistoryStore: ServerCallLog[] = [];
  const pendingPresenceChanges = new Map<string, boolean>();
  let presenceFlushTimer: ReturnType<typeof setTimeout> | null = null;

  const queuePresenceBroadcast = (uid: string, online: boolean) => {
    pendingPresenceChanges.set(uid, online);
    if (presenceFlushTimer) return;
    presenceFlushTimer = setTimeout(() => {
      presenceFlushTimer = null;
      if (pendingPresenceChanges.size === 0) return;
      const changes: Array<{ userId: string; online: boolean }> = [];
      for (const [id, isOnline] of pendingPresenceChanges.entries()) {
        changes.push({ userId: id, online: isOnline });
      }
      pendingPresenceChanges.clear();
      if (changes.length === 1) {
        io.emit('call:presence', changes[0]);
      } else {
        io.emit('call:presence-batch', { changes });
      }
    }, 250);
  };

  const recordCallHistory = (log: ServerCallLog, bearerToken?: string) => {
    const idx = callHistoryStore.findIndex((item) => item.id === log.id);
    if (idx === -1) {
      callHistoryStore.unshift(log);
      if (callHistoryStore.length > 400) {
        callHistoryStore.length = 400;
      }
    } else {
      callHistoryStore[idx] = log;
    }
    void persistCallLogToSupabase(log, bearerToken);
    emitToUser(log.caller_id, 'call:history-updated', log);
    emitToUser(log.callee_id, 'call:history-updated', log);
  };

  function emitToUser(userId: string, event: string, payload: unknown): void {
    const sockets = userSockets.get(userId);
    if (!sockets || sockets.size === 0) return;
    io.to(`user:${userId}`).emit(event, payload);
  }

  function clearCallTimers(call: ActiveServerCall): void {
    if (call.ringTimer) {
      clearTimeout(call.ringTimer);
      call.ringTimer = null;
    }
  }

  function finalizeCall(
    call: ActiveServerCall,
    status: Exclude<ServerCallStatus, 'ringing' | 'active'>,
    endedReason: string,
    actorUserId?: string
  ): ServerCallLog {
    clearCallTimers(call);
    activeCalls.delete(call.callId);
    if (userActiveCall.get(call.callerId) === call.callId) {
      userActiveCall.delete(call.callerId);
    }
    if (userActiveCall.get(call.calleeId) === call.callId) {
      userActiveCall.delete(call.calleeId);
    }

    const endedAt = new Date().toISOString();
    const durationSec = call.answeredAt
      ? Math.max(0, Math.round((Date.parse(endedAt) - Date.parse(call.answeredAt)) / 1000))
      : 0;

    const log: ServerCallLog = {
      id: call.callId,
      caller_id: call.callerId,
      callee_id: call.calleeId,
      chat_id: call.chatId,
      status,
      ended_reason: endedReason,
      started_at: call.startedAt,
      answered_at: call.answeredAt,
      ended_at: endedAt,
      duration_sec: durationSec,
      created_at: call.startedAt,
    };

    const bearer =
      socketTokens.get(Array.from(userSockets.get(call.callerId) || [])[0] || '') ||
      socketTokens.get(Array.from(userSockets.get(call.calleeId) || [])[0] || '');

    recordCallHistory(log, bearer);

    const endPayload = {
      callId: call.callId,
      status,
      endedReason,
      actorUserId: actorUserId || null,
      durationSec,
      endedAt,
      log,
    };

    emitToUser(call.callerId, 'call:ended', endPayload);
    emitToUser(call.calleeId, 'call:ended', endPayload);
    return log;
  }

  // Healthcheck
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      mode: liveMode ? 'live' : 'preview',
      activeCalls: activeCalls.size,
      connectedUsers: userSockets.size,
    });
  });

  // Preview session token minter (strictly disabled when Clerk is configured)
  app.post('/api/calls/preview-session', (req: Request, res: Response) => {
    if (liveMode) {
      res.status(403).json({ error: 'Preview session endpoint is disabled in live auth mode.' });
      return;
    }
    const body = (req.body || {}) as Record<string, unknown>;
    const rawId = typeof body.userId === 'string' ? body.userId : typeof body.id === 'string' ? body.id : '';
    const userId = rawId.trim();
    if (!userId || userId.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(userId)) {
      res.status(400).json({ error: 'Valid preview userId is required.' });
      return;
    }
    const profile = sanitizeParticipant(userId, {
      id: userId,
      handle: typeof body.handle === 'string' ? body.handle : userId,
      display_name: typeof body.display_name === 'string' ? body.display_name : userId,
      avatar_url: typeof body.avatar_url === 'string' ? body.avatar_url : '',
      is_verified: Boolean(body.is_verified),
    });
    const token = signPreviewSessionToken(profile);
    res.json({ token, userId, expiresInMs: PREVIEW_TOKEN_TTL_MS });
  });

  // Authenticated Call History endpoint (metadata only — zero audio)
  app.get('/api/calls/history', async (req: Request, res: Response, _next: NextFunction) => {
    try {
      const authHeader = req.headers.authorization || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      const auth = await authenticateRequestToken(token, liveMode);

      const memoryRows = callHistoryStore.filter(
        (c) => c.caller_id === auth.userId || c.callee_id === auth.userId
      );
      const dbRows = liveMode ? await fetchSupabaseCallHistory(auth.userId, token) : [];

      const mergedMap = new Map<string, ServerCallLog>();
      for (const row of dbRows) mergedMap.set(row.id, row);
      for (const row of memoryRows) mergedMap.set(row.id, row);

      const merged = Array.from(mergedMap.values()).sort(
        (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
      );
      res.json({ logs: merged.slice(0, 60) });
    } catch {
      res.status(401).json({ error: 'Unauthorized' });
    }
  });

  // Authenticated Socket.IO Middleware
  io.use(async (socket, next) => {
    try {
      const auth = (socket.handshake.auth || {}) as {
        token?: unknown;
        profile?: Partial<ServerCallParticipant>;
        blockedIds?: unknown;
      };
      const token = typeof auth.token === 'string' ? auth.token.trim() : '';
      const verified = await authenticateRequestToken(token, liveMode);

      let resolvedProfile: ServerCallParticipant;
      if (liveMode) {
        const dbProfile = await fetchSupabaseUserProfile(verified.userId, token);
        resolvedProfile = sanitizeParticipant(verified.userId, dbProfile || auth.profile);
      } else {
        resolvedProfile = verified.profile || sanitizeParticipant(verified.userId, auth.profile);
      }

      const data = socket.data as AuthenticatedSocketData;
      data.userId = verified.userId;
      data.profile = resolvedProfile;
      data.authMode = verified.authMode;
      data.bearerToken = token;

      if (Array.isArray(auth.blockedIds)) {
        const cleanSet = new Set(
          auth.blockedIds
            .filter((x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 80)
        );
        userBlocks.set(verified.userId, cleanSet);
      }

      next();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unauthorized';
      next(new Error(message));
    }
  });

  io.on('connection', (socket: Socket) => {
    const authData = socket.data as AuthenticatedSocketData;
    const userId = authData.userId;

    userProfiles.set(userId, authData.profile);
    if (authData.bearerToken) {
      socketTokens.set(socket.id, authData.bearerToken);
    }

    void socket.join(`user:${userId}`);

    let set = userSockets.get(userId);
    if (!set) {
      set = new Set();
      userSockets.set(userId, set);
    }
    const isFirstSocket = set.size === 0;
    set.add(socket.id);

    // Cancel any pending disconnect teardown if user reconnected within grace window
    const pendingTimer = disconnectTimers.get(userId);
    if (pendingTimer) {
      clearTimeout(pendingTimer);
      disconnectTimers.delete(userId);
    }

    // Send initial snapshot to connecting socket, and coalesce presence delta only on first tab
    socket.emit('call:ready', {
      userId,
      onlineUserIds: Array.from(userSockets.keys()),
    });
    if (isFirstSocket) {
      queuePresenceBroadcast(userId, true);
    }

    // Sync active/ringing call if user refreshed or opened a second tab
    const syncCallForSocket = () => {
      const currentCallId = userActiveCall.get(userId);
      if (!currentCallId) {
        socket.emit('call:sync-state', { activeCall: null });
        return;
      }
      const call = activeCalls.get(currentCallId);
      if (!call) {
        userActiveCall.delete(userId);
        socket.emit('call:sync-state', { activeCall: null });
        return;
      }
      const isCaller = call.callerId === userId;
      socket.emit('call:sync-state', {
        activeCall: {
          callId: call.callId,
          callerId: call.callerId,
          calleeId: call.calleeId,
          chatId: call.chatId,
          direction: isCaller ? 'outgoing' : 'incoming',
          peer: isCaller ? call.calleeProfile : call.callerProfile,
          status: call.status,
          startedAt: call.startedAt,
          answeredAt: call.answeredAt,
        },
      });
    };

    syncCallForSocket();

    socket.on('call:sync-request', () => {
      syncCallForSocket();
    });

    socket.on('call:sync-blocks', (payload: { blockedIds?: unknown }) => {
      if (!payload || !Array.isArray(payload.blockedIds)) return;
      const cleanSet = new Set(
        payload.blockedIds.filter(
          (x): x is string => typeof x === 'string' && x.length > 0 && x.length <= 80
        )
      );
      userBlocks.set(userId, cleanSet);
    });

    // 1. Initiate outgoing 1-to-1 voice call
    socket.on(
      'call:initiate',
      async (
        payload: {
          calleeId?: unknown;
          chatId?: unknown;
          calleeProfile?: Partial<ServerCallParticipant>;
        },
        ack?: (resp: Record<string, unknown>) => void
      ) => {
        try {
          const calleeId =
            typeof payload?.calleeId === 'string' ? payload.calleeId.trim() : '';
          const chatId =
            typeof payload?.chatId === 'string' && payload.chatId.trim()
              ? payload.chatId.trim()
              : null;

          if (!calleeId || calleeId.length > 80) {
            ack?.({ ok: false, error: 'Invalid recipient.' });
            return;
          }
          if (calleeId === userId) {
            ack?.({ ok: false, error: 'You cannot call yourself.' });
            return;
          }

          if (userActiveCall.has(userId)) {
            ack?.({ ok: false, error: 'You are already in another call.' });
            return;
          }

          // Block verification (server-side memory + live Supabase check)
          const callerBlocked = userBlocks.get(userId)?.has(calleeId) ?? false;
          const calleeBlocked = userBlocks.get(calleeId)?.has(userId) ?? false;
          const dbBlocked = liveMode
            ? await checkSupabaseBlockedPair(userId, calleeId, authData.bearerToken)
            : false;

          if (callerBlocked || calleeBlocked || dbBlocked) {
            ack?.({ ok: false, error: 'Cannot place a call to this user.' });
            return;
          }

          let calleeProfile = userProfiles.get(calleeId);
          if (liveMode) {
            const dbCallee = await fetchSupabaseUserProfile(calleeId, authData.bearerToken);
            if (dbCallee) {
              calleeProfile = sanitizeParticipant(calleeId, dbCallee);
            } else if (!calleeProfile) {
              ack?.({ ok: false, error: 'Recipient account could not be verified.' });
              return;
            }
          } else if (!calleeProfile) {
            calleeProfile = sanitizeParticipant(calleeId, payload?.calleeProfile);
          }

          // Busy check
          if (userActiveCall.has(calleeId)) {
            const callId = crypto.randomUUID();
            const nowIso = new Date().toISOString();
            recordCallHistory(
              {
                id: callId,
                caller_id: userId,
                callee_id: calleeId,
                chat_id: chatId,
                status: 'missed',
                ended_reason: 'User is busy on another call',
                started_at: nowIso,
                answered_at: null,
                ended_at: nowIso,
                duration_sec: 0,
                created_at: nowIso,
              },
              authData.bearerToken
            );
            ack?.({ ok: false, busy: true, error: `${calleeProfile.display_name} is on another call.` });
            return;
          }

          const calleeSockets = userSockets.get(calleeId);
          if (!calleeSockets || calleeSockets.size === 0) {
            const callId = crypto.randomUUID();
            const nowIso = new Date().toISOString();
            const callerProfile = userProfiles.get(userId) || authData.profile;
            void sendPushToUsers([calleeId], {
              category: 'calls',
              title: `Missed voice call from ${callerProfile.display_name}`,
              body: `Tap to open your chat with @${callerProfile.handle}`,
              maskedTitle: 'Tashaan Voice Call',
              maskedBody: 'Someone tried calling you on Tashaan',
              chatId: chatId || undefined,
              tab: 'chats',
              tag: `tashaan-call-${callId}`,
            });
            recordCallHistory(
              {
                id: callId,
                caller_id: userId,
                callee_id: calleeId,
                chat_id: chatId,
                status: 'missed',
                ended_reason: 'User is offline or unreachable',
                started_at: nowIso,
                answered_at: null,
                ended_at: nowIso,
                duration_sec: 0,
                created_at: nowIso,
              },
              authData.bearerToken
            );
            ack?.({
              ok: false,
              offline: true,
              error: `${calleeProfile.display_name} is currently offline.`,
            });
            return;
          }

          const callId = crypto.randomUUID();
          const startedAt = new Date().toISOString();
          const callerProfile = userProfiles.get(userId) || authData.profile;

          const call: ActiveServerCall = {
            callId,
            callerId: userId,
            calleeId,
            chatId,
            callerProfile,
            calleeProfile,
            status: 'ringing',
            startedAt,
            answeredAt: null,
            ringTimer: null,
          };

          call.ringTimer = setTimeout(() => {
            const current = activeCalls.get(callId);
            if (current && current.status === 'ringing') {
              finalizeCall(current, 'missed', 'No answer');
            }
          }, RING_TIMEOUT_MS);

          activeCalls.set(callId, call);
          userActiveCall.set(userId, callId);
          userActiveCall.set(calleeId, callId);

          emitToUser(calleeId, 'call:incoming', {
            callId,
            callerId: userId,
            calleeId,
            chatId,
            caller: callerProfile,
            startedAt,
          });

          void sendPushToUsers([calleeId], {
            category: 'calls',
            title: `${callerProfile.display_name} is calling`,
            body: 'Incoming Tashaan voice call — tap to answer',
            maskedTitle: 'Incoming Voice Call',
            maskedBody: 'Tap to open Tashaan',
            chatId: chatId || undefined,
            tab: 'chats',
            tag: `tashaan-call-${callId}`,
            requireInteraction: true,
          });

          ack?.({
            ok: true,
            call: {
              callId,
              callerId: userId,
              calleeId,
              chatId,
              callee: calleeProfile,
              startedAt,
            },
          });
        } catch (err) {
          ack?.({
            ok: false,
            error: err instanceof Error ? err.message : 'Unable to start call.',
          });
        }
      }
    );

    // 2. Callee accepts incoming call
    socket.on(
      'call:accept',
      (payload: { callId?: unknown }, ack?: (resp: Record<string, unknown>) => void) => {
        const callId = typeof payload?.callId === 'string' ? payload.callId.trim() : '';
        const call = activeCalls.get(callId);
        if (!call) {
          ack?.({ ok: false, error: 'Call is no longer available.' });
          return;
        }
        if (call.calleeId !== userId) {
          ack?.({ ok: false, error: 'Unauthorized: only the recipient can accept.' });
          return;
        }
        if (call.status !== 'ringing') {
          ack?.({ ok: false, error: 'Call already answered or ended.' });
          return;
        }

        clearCallTimers(call);
        call.status = 'active';
        call.answeredAt = new Date().toISOString();

        // Inform caller that callee accepted
        emitToUser(call.callerId, 'call:accepted', {
          callId: call.callId,
          answeredAt: call.answeredAt,
          callee: call.calleeProfile,
        });

        // Inform callee's current socket to connect, and dismiss other tabs of callee
        socket.emit('call:accepted', {
          callId: call.callId,
          answeredAt: call.answeredAt,
          caller: call.callerProfile,
        });
        const calleeSockets = userSockets.get(call.calleeId);
        if (calleeSockets) {
          for (const sid of calleeSockets) {
            if (sid !== socket.id) {
              io.to(sid).emit('call:handled-elsewhere', { callId: call.callId });
            }
          }
        }

        ack?.({ ok: true, answeredAt: call.answeredAt });
      }
    );

    // 3. Callee declines incoming call
    socket.on('call:decline', (payload: { callId?: unknown }) => {
      const callId = typeof payload?.callId === 'string' ? payload.callId.trim() : '';
      const call = activeCalls.get(callId);
      if (!call || call.calleeId !== userId || call.status !== 'ringing') return;
      finalizeCall(call, 'declined', 'Declined', userId);
    });

    // 4. Caller cancels outgoing ringing call
    socket.on('call:cancel', (payload: { callId?: unknown }) => {
      const callId = typeof payload?.callId === 'string' ? payload.callId.trim() : '';
      const call = activeCalls.get(callId);
      if (!call || call.callerId !== userId || call.status !== 'ringing') return;
      finalizeCall(call, 'cancelled', 'Cancelled by caller', userId);
    });

    // 5. Either participant ends call or reports unrecoverable P2P/mic failure
    socket.on('call:end', (payload: { callId?: unknown; reason?: unknown; failed?: unknown }) => {
      const callId = typeof payload?.callId === 'string' ? payload.callId.trim() : '';
      const call = activeCalls.get(callId);
      if (!call) return;
      if (call.callerId !== userId && call.calleeId !== userId) return;

      const customReason =
        typeof payload?.reason === 'string' && payload.reason.trim()
          ? payload.reason.trim().slice(0, 120)
          : null;

      if (payload?.failed === true) {
        finalizeCall(call, 'failed', customReason || 'Peer connection failed', userId);
        return;
      }

      if (call.status === 'ringing') {
        if (call.callerId === userId) {
          finalizeCall(call, 'cancelled', customReason || 'Cancelled', userId);
        } else {
          finalizeCall(call, 'declined', customReason || 'Declined', userId);
        }
        return;
      }

      finalizeCall(call, 'ended', customReason || 'Call ended', userId);
    });

    // 6. WebRTC Offer / Answer / ICE Candidate Relay (Strict Participant Authorization)
    socket.on('webrtc:offer', (payload: { callId?: unknown; sdp?: unknown }) => {
      const callId = typeof payload?.callId === 'string' ? payload.callId.trim() : '';
      const call = activeCalls.get(callId);
      if (!call || (call.callerId !== userId && call.calleeId !== userId)) return;
      if (!isValidSdpPayload(payload?.sdp) || payload.sdp.type !== 'offer') return;
      const peerId = call.callerId === userId ? call.calleeId : call.callerId;
      emitToUser(peerId, 'webrtc:offer', {
        callId,
        fromUserId: userId,
        sdp: payload.sdp,
      });
    });

    socket.on('webrtc:answer', (payload: { callId?: unknown; sdp?: unknown }) => {
      const callId = typeof payload?.callId === 'string' ? payload.callId.trim() : '';
      const call = activeCalls.get(callId);
      if (!call || (call.callerId !== userId && call.calleeId !== userId)) return;
      if (!isValidSdpPayload(payload?.sdp) || payload.sdp.type !== 'answer') return;
      const peerId = call.callerId === userId ? call.calleeId : call.callerId;
      emitToUser(peerId, 'webrtc:answer', {
        callId,
        fromUserId: userId,
        sdp: payload.sdp,
      });
    });

    socket.on('webrtc:ice-candidate', (payload: { callId?: unknown; candidate?: unknown }) => {
      const callId = typeof payload?.callId === 'string' ? payload.callId.trim() : '';
      const call = activeCalls.get(callId);
      if (!call || (call.callerId !== userId && call.calleeId !== userId)) return;
      if (!isValidIceCandidate(payload?.candidate)) return;
      const peerId = call.callerId === userId ? call.calleeId : call.callerId;
      emitToUser(peerId, 'webrtc:ice-candidate', {
        callId,
        fromUserId: userId,
        candidate: payload.candidate,
      });
    });

    // 7. Real-time mute state indicator sync
    socket.on('call:mute-state', (payload: { callId?: unknown; muted?: unknown }) => {
      const callId = typeof payload?.callId === 'string' ? payload.callId.trim() : '';
      const call = activeCalls.get(callId);
      if (!call || (call.callerId !== userId && call.calleeId !== userId)) return;
      const peerId = call.callerId === userId ? call.calleeId : call.callerId;
      emitToUser(peerId, 'call:peer-mute-state', {
        callId,
        userId,
        muted: Boolean(payload?.muted),
      });
    });

    // 8. Re-negotiation trigger (e.g., ICE restart or refresh recovery)
    socket.on('call:renegotiate', (payload: { callId?: unknown }) => {
      const callId = typeof payload?.callId === 'string' ? payload.callId.trim() : '';
      const call = activeCalls.get(callId);
      if (!call || (call.callerId !== userId && call.calleeId !== userId)) return;
      const peerId = call.callerId === userId ? call.calleeId : call.callerId;
      emitToUser(peerId, 'call:renegotiate', {
        callId,
        fromUserId: userId,
      });
    });

    // 8b. Zero-cost transient audio relay fallback when direct P2P UDP is blocked by symmetric NAT/firewalls
    socket.on('call:relay-mode', (payload: { callId?: unknown; active?: unknown }) => {
      const callId = typeof payload?.callId === 'string' ? payload.callId.trim() : '';
      const call = activeCalls.get(callId);
      if (!call || (call.callerId !== userId && call.calleeId !== userId)) return;
      const peerId = call.callerId === userId ? call.calleeId : call.callerId;
      emitToUser(peerId, 'call:relay-mode', {
        callId,
        fromUserId: userId,
        active: Boolean(payload?.active),
      });
    });

    socket.on('call:relay-audio', (payload: { callId?: unknown; frame?: unknown }) => {
      const callId = typeof payload?.callId === 'string' ? payload.callId.trim() : '';
      const call = activeCalls.get(callId);
      if (!call || (call.callerId !== userId && call.calleeId !== userId)) return;
      const frame = typeof payload?.frame === 'string' ? payload.frame : '';
      if (!frame || frame.length > 12_288) return;
      const peerId = call.callerId === userId ? call.calleeId : call.callerId;
      emitToUser(peerId, 'call:relay-audio', {
        callId,
        fromUserId: userId,
        frame,
      });
    });

    // 9. Disconnect cleanup with short grace window for brief refreshes/network drops
    socket.on('disconnect', () => {
      socketTokens.delete(socket.id);
      const sockets = userSockets.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          userSockets.delete(userId);
          queuePresenceBroadcast(userId, false);

          const activeId = userActiveCall.get(userId);
          if (activeId) {
            const timer = setTimeout(() => {
              disconnectTimers.delete(userId);
              if (userSockets.has(userId)) return;
              const call = activeCalls.get(activeId);
              if (!call) return;
              if (call.status === 'ringing') {
                finalizeCall(
                  call,
                  call.callerId === userId ? 'cancelled' : 'missed',
                  'Connection interrupted',
                  userId
                );
              } else {
                finalizeCall(call, 'ended', 'Connection interrupted', userId);
              }
            }, DISCONNECT_GRACE_MS);
            disconnectTimers.set(userId, timer);
          }
        }
      }
    });
  });

  return io;
}
