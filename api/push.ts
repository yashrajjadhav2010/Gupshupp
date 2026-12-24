import net from 'node:net';
import process from 'node:process';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  sendNotification,
  setVapidDetails,
  type PushSubscription,
} from 'web-push';

type PushCategory = 'messages' | 'calls' | 'gamesAndStreaks' | 'social' | 'test';

interface PushCategoryPreferences {
  maskNotifications: boolean;
  messages: boolean;
  calls: boolean;
  gamesAndStreaks: boolean;
  social: boolean;
}

interface StoredPushSubscription {
  userId: string;
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  prefs: PushCategoryPreferences;
  userAgent: string;
  updatedAt: string;
}

interface PushNotificationInput {
  category: PushCategory;
  title: string;
  body: string;
  maskedTitle?: string;
  maskedBody?: string;
  url?: string;
  tag?: string;
  chatId?: string;
  tab?: string;
  icon?: string;
  requireInteraction?: boolean;
}

interface ServerlessReq {
  method?: string;
  url?: string;
  query?: Record<string, string | string[] | undefined>;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ServerlessRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => ServerlessRes;
  json: (body: unknown) => void;
  end: (body?: string) => void;
}

const VALID_CATEGORIES = new Set<PushCategory>([
  'messages',
  'calls',
  'gamesAndStreaks',
  'social',
  'test',
]);

const DEFAULT_PREFS: PushCategoryPreferences = {
  maskNotifications: false,
  messages: true,
  calls: true,
  gamesAndStreaks: true,
  social: true,
};

const MAX_SUBSCRIPTIONS_PER_USER = 8;
const memoryFallbackSubs = new Map<string, StoredPushSubscription[]>();

function cleanEnvValue(raw: string | undefined): string {
  return (raw || '')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .trim();
}

function getVapidConfig(): {
  configured: boolean;
  publicKey: string;
  privateKey: string;
  subject: string;
  reason?: 'missing_both' | 'missing_public_key' | 'missing_private_key' | 'invalid_vapid_keys';
  error?: string;
} {
  const publicKey = cleanEnvValue(process.env.VAPID_PUBLIC_KEY);
  const privateKey = cleanEnvValue(process.env.VAPID_PRIVATE_KEY);
  const rawSubject = cleanEnvValue(process.env.VAPID_SUBJECT) || 'mailto:support@tashaan.app';
  const subject =
    rawSubject.startsWith('mailto:') || rawSubject.startsWith('https://')
      ? rawSubject
      : 'mailto:support@tashaan.app';

  if (!publicKey && !privateKey) {
    return { configured: false, publicKey: '', privateKey: '', subject, reason: 'missing_both' };
  }
  if (!publicKey) {
    return { configured: false, publicKey: '', privateKey, subject, reason: 'missing_public_key' };
  }
  if (!privateKey) {
    return { configured: false, publicKey, privateKey: '', subject, reason: 'missing_private_key' };
  }

  try {
    setVapidDetails(subject, publicKey, privateKey);
    return { configured: true, publicKey, privateKey, subject };
  } catch (err) {
    return {
      configured: false,
      publicKey: '',
      privateKey: '',
      subject,
      reason: 'invalid_vapid_keys',
      error: err instanceof Error ? err.message : 'Invalid VAPID key format.',
    };
  }
}

function getSupabaseAdminOrAnon(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    ''
  ).trim();
  if (!url || !key || !url.startsWith('http')) {
    return null;
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function isPrivateOrBlockedHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return true;
  }
  const ipVersion = net.isIP(host);
  if (ipVersion === 4) {
    const parts = host.split('.').map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (ipVersion === 6) {
    if (
      host === '::1' ||
      host === '::' ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd')
    ) {
      return true;
    }
    return false;
  }
  return false;
}

function isValidPushEndpoint(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return false;
    if (isPrivateOrBlockedHost(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function normalizePrefs(raw: unknown): PushCategoryPreferences {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    maskNotifications: Boolean(obj.maskNotifications),
    messages: obj.messages === undefined ? DEFAULT_PREFS.messages : Boolean(obj.messages),
    calls: obj.calls === undefined ? DEFAULT_PREFS.calls : Boolean(obj.calls),
    gamesAndStreaks:
      obj.gamesAndStreaks === undefined
        ? DEFAULT_PREFS.gamesAndStreaks
        : Boolean(obj.gamesAndStreaks),
    social: obj.social === undefined ? DEFAULT_PREFS.social : Boolean(obj.social),
  };
}

function normalizeStoredSubscription(
  raw: unknown,
  fallbackUserId = ''
): StoredPushSubscription | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const userId =
    (typeof obj.userId === 'string' ? obj.userId.trim() : fallbackUserId).slice(0, 120);
  const endpoint = obj.endpoint;
  const keysObj =
    obj.keys && typeof obj.keys === 'object' ? (obj.keys as Record<string, unknown>) : null;
  const p256dh = typeof keysObj?.p256dh === 'string' ? keysObj.p256dh.trim().slice(0, 300) : '';
  const auth = typeof keysObj?.auth === 'string' ? keysObj.auth.trim().slice(0, 200) : '';

  if (!userId || !isValidPushEndpoint(endpoint) || !p256dh || !auth) {
    return null;
  }

  return {
    userId,
    endpoint: endpoint.trim(),
    keys: { p256dh, auth },
    prefs: normalizePrefs(obj.prefs),
    userAgent: typeof obj.userAgent === 'string' ? obj.userAgent.slice(0, 180) : '',
    updatedAt:
      typeof obj.updatedAt === 'string' && !Number.isNaN(Date.parse(obj.updatedAt))
        ? obj.updatedAt
        : new Date().toISOString(),
  };
}

function parseJsonBody(req: ServerlessReq): Record<string, unknown> {
  const raw = req.body;
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
    } catch {
      return {};
    }
  }
  if (typeof raw === 'object') {
    return raw as Record<string, unknown>;
  }
  return {};
}

function extractAction(req: ServerlessReq): string {
  const qAction = req.query?.action;
  const raw = (Array.isArray(qAction) ? qAction[0] : qAction || '').trim();
  if (raw) {
    return raw.replace(/^\/+|\/+$/g, '').toLowerCase();
  }
  const urlPath = (req.url || '').split('?')[0];
  const match = /\/api\/push\/([^/]+)/i.exec(urlPath);
  return (match?.[1] || '').trim().toLowerCase();
}

function shouldDeliverCategory(prefs: PushCategoryPreferences, category: PushCategory): boolean {
  if (category === 'test') return true;
  if (category === 'messages') return prefs.messages;
  if (category === 'calls') return prefs.calls;
  if (category === 'gamesAndStreaks') return prefs.gamesAndStreaks;
  if (category === 'social') return prefs.social;
  return true;
}

function buildSafeUrl(url?: string, chatId?: string, tab?: string): string {
  if (typeof url === 'string' && url.startsWith('/')) {
    return url.slice(0, 200);
  }
  const params = new URLSearchParams();
  if (chatId) params.set('pushChat', chatId.slice(0, 80));
  if (tab) params.set('pushTab', tab.slice(0, 32));
  const query = params.toString();
  return query ? `/?${query}` : '/';
}

async function readUserVaultAndSubs(
  sb: SupabaseClient | null,
  userId: string
): Promise<{ vault: Record<string, unknown>; subs: StoredPushSubscription[] }> {
  if (!sb) {
    return { vault: {}, subs: memoryFallbackSubs.get(userId) || [] };
  }
  const { data } = await sb
    .from('users')
    .select('vault_settings')
    .eq('id', userId)
    .maybeSingle();

  const rawVault =
    data && typeof (data as { vault_settings?: unknown }).vault_settings === 'object'
      ? ((data as { vault_settings?: Record<string, unknown> }).vault_settings || {})
      : {};
  const rawList = Array.isArray(rawVault.pushSubscriptions) ? rawVault.pushSubscriptions : [];
  const subs = rawList
    .map((item) => normalizeStoredSubscription(item, userId))
    .filter((item): item is StoredPushSubscription => Boolean(item))
    .slice(0, MAX_SUBSCRIPTIONS_PER_USER);

  return { vault: rawVault, subs };
}

async function writeUserSubs(
  sb: SupabaseClient | null,
  userId: string,
  vault: Record<string, unknown>,
  subs: StoredPushSubscription[]
): Promise<{ subs: StoredPushSubscription[]; dbError?: string }> {
  const cleanSubs = subs.slice(0, MAX_SUBSCRIPTIONS_PER_USER);
  memoryFallbackSubs.set(userId, cleanSubs);
  if (!sb) return { subs: cleanSubs };

  const nextVault = {
    ...vault,
    pushSubscriptions: cleanSubs,
  };
  const { error } = await sb
    .from('users')
    .update({
      vault_settings: nextVault,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);

  return { subs: cleanSubs, dbError: error?.message };
}

async function sendPushToRecipients(
  sb: SupabaseClient | null,
  recipientIds: string[],
  input: PushNotificationInput
): Promise<{
  sent: number;
  removed: number;
  attempted: number;
  failed: number;
  lastStatusCode?: number;
}> {
  const vapid = getVapidConfig();
  if (!vapid.configured) {
    return { sent: 0, removed: 0, attempted: 0, failed: 0 };
  }

  const cleanIds = Array.from(
    new Set(
      recipientIds
        .filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        .map((id) => id.trim().slice(0, 120))
    )
  ).slice(0, 30);

  if (cleanIds.length === 0) {
    return { sent: 0, removed: 0, attempted: 0, failed: 0 };
  }

  const userRows = new Map<
    string,
    { vault: Record<string, unknown>; subs: StoredPushSubscription[] }
  >();

  if (sb) {
    const { data } = await sb
      .from('users')
      .select('id, vault_settings')
      .in('id', cleanIds);

    for (const row of data || []) {
      const uid = String((row as { id?: string }).id || '');
      if (!uid) continue;
      const rawVault =
        typeof (row as { vault_settings?: unknown }).vault_settings === 'object' &&
        (row as { vault_settings?: unknown }).vault_settings !== null
          ? ((row as { vault_settings?: Record<string, unknown> }).vault_settings as Record<
              string,
              unknown
            >)
          : {};
      const rawList = Array.isArray(rawVault.pushSubscriptions) ? rawVault.pushSubscriptions : [];
      const subs = rawList
        .map((item) => normalizeStoredSubscription(item, uid))
        .filter((item): item is StoredPushSubscription => Boolean(item))
        .slice(0, MAX_SUBSCRIPTIONS_PER_USER);
      userRows.set(uid, { vault: rawVault, subs });
    }
  } else {
    for (const uid of cleanIds) {
      userRows.set(uid, { vault: {}, subs: memoryFallbackSubs.get(uid) || [] });
    }
  }

  const targets: StoredPushSubscription[] = [];
  for (const [, entry] of userRows.entries()) {
    for (const sub of entry.subs) {
      if (shouldDeliverCategory(sub.prefs, input.category)) {
        targets.push(sub);
      }
    }
  }

  if (targets.length === 0) {
    return { sent: 0, removed: 0, attempted: 0, failed: 0 };
  }

  const staleEndpoints = new Set<string>();
  let sent = 0;
  let failed = 0;
  let lastStatusCode: number | undefined;

  await Promise.all(
    targets.map(async (sub) => {
      const masked = sub.prefs.maskNotifications && input.category !== 'test';
      const title = (masked ? input.maskedTitle || 'Tashaan' : input.title).slice(0, 80);
      const body = (
        masked ? input.maskedBody || 'You have a new notification' : input.body
      ).slice(0, 180);

      const payload = JSON.stringify({
        title,
        body,
        icon: input.icon || '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: (input.tag || `tashaan-${input.category}`).slice(0, 64),
        url: buildSafeUrl(input.url, input.chatId, input.tab),
        chatId: input.chatId ? input.chatId.slice(0, 80) : undefined,
        tab: input.tab ? input.tab.slice(0, 32) : undefined,
        category: input.category,
        requireInteraction: Boolean(input.requireInteraction),
      });

      const pushSubscription: PushSubscription = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.keys.p256dh,
          auth: sub.keys.auth,
        },
      };

      try {
        await sendNotification(pushSubscription, payload, {
          TTL: input.category === 'calls' ? 35 : 60 * 60,
          urgency: input.category === 'calls' ? 'high' : 'normal',
        });
        sent += 1;
      } catch (err: unknown) {
        failed += 1;
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
        if (statusCode) {
          lastStatusCode = statusCode;
        }
        if (
          statusCode === 401 ||
          statusCode === 403 ||
          statusCode === 404 ||
          statusCode === 410
        ) {
          staleEndpoints.add(sub.endpoint);
        }
      }
    })
  );

  if (staleEndpoints.size > 0) {
    await Promise.all(
      Array.from(userRows.entries()).map(async ([uid, entry]) => {
        const remaining = entry.subs.filter((s) => !staleEndpoints.has(s.endpoint));
        if (remaining.length !== entry.subs.length) {
          await writeUserSubs(sb, uid, entry.vault, remaining);
        }
      })
    );
  }

  return {
    sent,
    removed: staleEndpoints.size,
    attempted: targets.length,
    failed,
    ...(lastStatusCode !== undefined ? { lastStatusCode } : {}),
  };
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const action = extractAction(req);
  const vapid = getVapidConfig();

  if (action === 'config') {
    if (req.method && req.method !== 'GET') {
      res.status(405).json({ error: 'Method not allowed' });
      return;
    }
    res.status(200).json({
      supported: true,
      configured: vapid.configured,
      publicKey: vapid.configured ? vapid.publicKey : null,
      configuredViaEnv: vapid.configured,
      ...(vapid.reason ? { reason: vapid.reason } : {}),
      ...(vapid.error ? { error: vapid.error } : {}),
    });
    return;
  }

  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const body = parseJsonBody(req);
  const sb = getSupabaseAdminOrAnon();

  if (action === 'subscribe') {
    try {
      const userId = typeof body.userId === 'string' ? body.userId.trim().slice(0, 120) : '';
      if (!userId) {
        res.status(400).json({ error: 'Valid userId is required.' });
        return;
      }

      const subRaw =
        body.subscription && typeof body.subscription === 'object'
          ? (body.subscription as Record<string, unknown>)
          : null;
      const endpoint = subRaw?.endpoint;
      const keys =
        subRaw?.keys && typeof subRaw.keys === 'object'
          ? (subRaw.keys as Record<string, unknown>)
          : null;
      const p256dh = typeof keys?.p256dh === 'string' ? keys.p256dh.trim().slice(0, 300) : '';
      const auth = typeof keys?.auth === 'string' ? keys.auth.trim().slice(0, 200) : '';

      if (!isValidPushEndpoint(endpoint) || !p256dh || !auth) {
        res.status(400).json({ error: 'Invalid Web Push subscription payload.' });
        return;
      }

      const prefs = normalizePrefs(body.prefs);
      const rawUa = req.headers?.['user-agent'];
      const userAgent = (Array.isArray(rawUa) ? rawUa[0] : rawUa || '').slice(0, 180);

      const { vault, subs } = await readUserVaultAndSubs(sb, userId);
      const filtered = subs.filter((item) => item.endpoint !== endpoint.trim());
      const nextSub: StoredPushSubscription = {
        userId,
        endpoint: endpoint.trim(),
        keys: { p256dh, auth },
        prefs,
        userAgent,
        updatedAt: new Date().toISOString(),
      };

      const saved = await writeUserSubs(sb, userId, vault, [nextSub, ...filtered]);
      res.status(201).json({
        ok: true,
        subscriptionCount: saved.subs.length,
        pushSubscriptions: saved.subs,
        ...(saved.dbError ? { dbError: saved.dbError } : {}),
      });
    } catch {
      res.status(500).json({ error: 'Unable to save Web Push subscription.' });
    }
    return;
  }

  if (action === 'unsubscribe') {
    try {
      const userId = typeof body.userId === 'string' ? body.userId.trim().slice(0, 120) : '';
      const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';

      if (!userId) {
        res.status(400).json({ error: 'userId is required.' });
        return;
      }

      const { vault, subs } = await readUserVaultAndSubs(sb, userId);
      const filtered = endpoint ? subs.filter((item) => item.endpoint !== endpoint) : [];
      await writeUserSubs(sb, userId, vault, filtered);

      res.status(200).json({
        ok: true,
        removed: subs.length - filtered.length,
        pushSubscriptions: filtered,
      });
    } catch {
      res.status(500).json({ error: 'Unable to remove Web Push subscription.' });
    }
    return;
  }

  if (action === 'prefs') {
    try {
      const userId = typeof body.userId === 'string' ? body.userId.trim().slice(0, 120) : '';
      if (!userId) {
        res.status(400).json({ error: 'Valid userId is required.' });
        return;
      }
      const nextPrefs = normalizePrefs(body.prefs);
      const { vault, subs } = await readUserVaultAndSubs(sb, userId);
      if (subs.length > 0) {
        const mapped = subs.map((sub) => ({
          ...sub,
          prefs: nextPrefs,
          updatedAt: new Date().toISOString(),
        }));
        await writeUserSubs(sb, userId, vault, mapped);
      }
      res.status(200).json({ ok: true, updated: subs.length });
    } catch {
      res.status(500).json({ error: 'Unable to update push preferences.' });
    }
    return;
  }

  if (action === 'test') {
    try {
      const userId = typeof body.userId === 'string' ? body.userId.trim().slice(0, 120) : '';
      if (!userId) {
        res.status(400).json({ error: 'Valid userId is required.' });
        return;
      }
      if (!vapid.configured) {
        res.status(200).json({
          ok: true,
          configured: false,
          sent: 0,
          attempted: 0,
        });
        return;
      }
      const result = await sendPushToRecipients(sb, [userId], {
        category: 'test',
        title: 'Tashaan Push Active 🔔',
        body: 'Background alerts are live for chats, voice calls, game turns & streaks.',
        url: '/?pushTab=chats',
        tab: 'chats',
        tag: 'tashaan-test',
      });
      res.status(200).json({ ok: true, configured: true, ...result });
    } catch {
      res.status(500).json({ error: 'Unable to send test notification.' });
    }
    return;
  }

  if (action === 'notify') {
    try {
      const recipientIds = Array.isArray(body.recipientIds)
        ? body.recipientIds.filter((id): id is string => typeof id === 'string')
        : [];
      const rawCat =
        typeof body.category === 'string' ? (body.category as PushCategory) : 'messages';
      const category = VALID_CATEGORIES.has(rawCat) ? rawCat : 'messages';
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const messageBody = typeof body.body === 'string' ? body.body.trim() : '';

      if (recipientIds.length === 0 || !title || !messageBody) {
        res.status(400).json({ error: 'recipientIds, title, and body are required.' });
        return;
      }

      const result = await sendPushToRecipients(sb, recipientIds, {
        category,
        title,
        body: messageBody,
        maskedTitle: typeof body.maskedTitle === 'string' ? body.maskedTitle : undefined,
        maskedBody: typeof body.maskedBody === 'string' ? body.maskedBody : undefined,
        url: typeof body.url === 'string' ? body.url : undefined,
        tag: typeof body.tag === 'string' ? body.tag : undefined,
        chatId: typeof body.chatId === 'string' ? body.chatId : undefined,
        tab: typeof body.tab === 'string' ? body.tab : undefined,
        requireInteraction: Boolean(body.requireInteraction),
      });

      res.status(200).json({ ok: true, ...result });
    } catch {
      res.status(500).json({ error: 'Unable to dispatch push notification.' });
    }
    return;
  }

  res.status(404).json({ error: 'Unknown push action.' });
}
