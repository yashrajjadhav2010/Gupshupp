import fs from 'node:fs';
import fsp from 'node:fs/promises';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import type { PushSubscription } from 'web-push';

const require = createRequire(import.meta.url);
const webpush = require('web-push') as typeof import('web-push');

export type PushCategory = 'messages' | 'calls' | 'gamesAndStreaks' | 'social' | 'test';

export interface PushCategoryPreferences {
  maskNotifications: boolean;
  messages: boolean;
  calls: boolean;
  gamesAndStreaks: boolean;
  social: boolean;
}

export interface StoredPushSubscription {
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

export interface PushNotificationInput {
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

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.join(DATA_DIR, 'push_subscriptions.json');
const MAX_SUBSCRIPTIONS = 500;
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

let vapidKeysCache: { publicKey: string; privateKey: string; subject: string; configuredViaEnv: boolean } | null =
  null;
let memorySubscriptions: StoredPushSubscription[] | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function getVapidConfig(): {
  publicKey: string;
  privateKey: string;
  subject: string;
  configuredViaEnv: boolean;
} {
  if (vapidKeysCache) return vapidKeysCache;

  const envPub = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPriv = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const rawSubject = (process.env.VAPID_SUBJECT || 'mailto:support@tashaan.app').trim();
  const subject =
    rawSubject.startsWith('mailto:') || rawSubject.startsWith('https://')
      ? rawSubject
      : 'mailto:support@tashaan.app';

  if (envPub && envPriv) {
    vapidKeysCache = {
      publicKey: envPub,
      privateKey: envPriv,
      subject,
      configuredViaEnv: true,
    };
  } else {
    // Ephemeral runtime fallback so Web Push works out-of-the-box in Preview/dev without storing private keys on disk
    const generated = webpush.generateVAPIDKeys();
    vapidKeysCache = {
      publicKey: generated.publicKey,
      privateKey: generated.privateKey,
      subject,
      configuredViaEnv: false,
    };
  }

  webpush.setVapidDetails(
    vapidKeysCache.subject,
    vapidKeysCache.publicKey,
    vapidKeysCache.privateKey
  );
  return vapidKeysCache;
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
    if (host === '::1' || host === '::' || host.startsWith('fe80:') || host.startsWith('fc') || host.startsWith('fd')) {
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

function normalizeStoredSubscription(raw: unknown): StoredPushSubscription | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const userId = typeof obj.userId === 'string' ? obj.userId.trim().slice(0, 120) : '';
  const endpoint = obj.endpoint;
  const keysObj = obj.keys && typeof obj.keys === 'object' ? (obj.keys as Record<string, unknown>) : null;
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

function loadSubscriptionsSync(): StoredPushSubscription[] {
  if (memorySubscriptions) return memorySubscriptions;
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memorySubscriptions = parsed
          .map((item) => normalizeStoredSubscription(item))
          .filter((item): item is StoredPushSubscription => Boolean(item))
          .slice(0, MAX_SUBSCRIPTIONS);
        return memorySubscriptions;
      }
    }
  } catch {
    // Start fresh if unreadable
  }
  memorySubscriptions = [];
  return memorySubscriptions;
}

function persistSubscriptions(subs: StoredPushSubscription[]): Promise<void> {
  memorySubscriptions = subs.slice(0, MAX_SUBSCRIPTIONS);
  const snapshot = JSON.stringify(memorySubscriptions, null, 2);
  writeQueue = writeQueue
    .then(async () => {
      await fsp.mkdir(DATA_DIR, { recursive: true });
      await fsp.writeFile(DATA_FILE, snapshot, 'utf8');
    })
    .catch((err) => {
      console.error('Failed to persist push subscriptions:', err);
    });
  return writeQueue;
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

export async function sendPushToUsers(
  recipientIds: string[],
  input: PushNotificationInput
): Promise<{
  sent: number;
  removed: number;
  attempted: number;
  failed: number;
  lastStatusCode?: number;
}> {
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

  getVapidConfig();
  const subs = loadSubscriptionsSync();
  const targets = subs.filter(
    (sub) => cleanIds.includes(sub.userId) && shouldDeliverCategory(sub.prefs, input.category)
  );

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
        await webpush.sendNotification(pushSubscription, payload, {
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
        if (statusCode) lastStatusCode = statusCode;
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
    const remaining = loadSubscriptionsSync().filter((s) => !staleEndpoints.has(s.endpoint));
    await persistSubscriptions(remaining);
  }

  return {
    sent,
    removed: staleEndpoints.size,
    attempted: targets.length,
    failed,
    ...(lastStatusCode !== undefined ? { lastStatusCode } : {}),
  };
}

export function attachPushRoutes(app: Express): void {
  const config = getVapidConfig();

  app.get('/api/push/config', (_req: Request, res: Response) => {
    res.json({
      supported: true,
      configured: true,
      publicKey: config.publicKey,
      configuredViaEnv: config.configuredViaEnv,
    });
  });

  app.post('/api/push/subscribe', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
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
      const userAgent =
        typeof req.headers['user-agent'] === 'string'
          ? req.headers['user-agent'].slice(0, 180)
          : '';

      const existing = loadSubscriptionsSync().filter(
        (item) => !(item.endpoint === endpoint.trim() && item.userId === userId)
      );

      const nextSub: StoredPushSubscription = {
        userId,
        endpoint: endpoint.trim(),
        keys: { p256dh, auth },
        prefs,
        userAgent,
        updatedAt: new Date().toISOString(),
      };

      await persistSubscriptions([nextSub, ...existing]);
      res.status(201).json({
        ok: true,
        subscriptionCount: loadSubscriptionsSync().filter((s) => s.userId === userId).length,
      });
    } catch {
      res.status(500).json({ error: 'Unable to save Web Push subscription.' });
    }
  });

  app.post('/api/push/unsubscribe', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const userId = typeof body.userId === 'string' ? body.userId.trim().slice(0, 120) : '';
      const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';

      if (!userId && !endpoint) {
        res.status(400).json({ error: 'userId or endpoint is required.' });
        return;
      }

      const current = loadSubscriptionsSync();
      const filtered = current.filter((item) => {
        if (endpoint && userId) return !(item.endpoint === endpoint && item.userId === userId);
        if (endpoint) return item.endpoint !== endpoint;
        return item.userId !== userId;
      });

      await persistSubscriptions(filtered);
      res.json({ ok: true, removed: current.length - filtered.length });
    } catch {
      res.status(500).json({ error: 'Unable to remove Web Push subscription.' });
    }
  });

  app.post('/api/push/prefs', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const userId = typeof body.userId === 'string' ? body.userId.trim().slice(0, 120) : '';
      if (!userId) {
        res.status(400).json({ error: 'Valid userId is required.' });
        return;
      }
      const nextPrefs = normalizePrefs(body.prefs);
      const current = loadSubscriptionsSync();
      let updated = 0;
      const mapped = current.map((sub) => {
        if (sub.userId !== userId) return sub;
        updated += 1;
        return {
          ...sub,
          prefs: nextPrefs,
          updatedAt: new Date().toISOString(),
        };
      });
      if (updated > 0) {
        await persistSubscriptions(mapped);
      }
      res.json({ ok: true, updated });
    } catch {
      res.status(500).json({ error: 'Unable to update push preferences.' });
    }
  });

  app.post('/api/push/test', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const userId = typeof body.userId === 'string' ? body.userId.trim().slice(0, 120) : '';
      if (!userId) {
        res.status(400).json({ error: 'Valid userId is required.' });
        return;
      }
      const result = await sendPushToUsers([userId], {
        category: 'test',
        title: 'Tashaan Push Active 🔔',
        body: 'Background alerts are live for chats, voice calls, game turns & streaks.',
        url: '/?pushTab=chats',
        tab: 'chats',
        tag: 'tashaan-test',
      });
      res.json({ ok: true, ...result });
    } catch {
      res.status(500).json({ error: 'Unable to send test notification.' });
    }
  });

  app.post('/api/push/notify', async (req: Request, res: Response) => {
    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const recipientIds = Array.isArray(body.recipientIds)
        ? body.recipientIds.filter((id): id is string => typeof id === 'string')
        : [];
      const rawCat = typeof body.category === 'string' ? (body.category as PushCategory) : 'messages';
      const category = VALID_CATEGORIES.has(rawCat) ? rawCat : 'messages';
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const messageBody = typeof body.body === 'string' ? body.body.trim() : '';

      if (recipientIds.length === 0 || !title || !messageBody) {
        res.status(400).json({ error: 'recipientIds, title, and body are required.' });
        return;
      }

      const result = await sendPushToUsers(recipientIds, {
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

      res.json({ ok: true, ...result });
    } catch {
      res.status(500).json({ error: 'Unable to dispatch push notification.' });
    }
  });
}
