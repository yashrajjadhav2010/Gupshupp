export type PushCategory = 'messages' | 'calls' | 'gamesAndStreaks' | 'social' | 'test';

export interface PushPrefsPayload {
  maskNotifications: boolean;
  messages: boolean;
  calls: boolean;
  gamesAndStreaks: boolean;
  social: boolean;
}

export interface RemotePushRequest {
  recipientIds: string[];
  category: PushCategory;
  title: string;
  body: string;
  maskedTitle?: string;
  maskedBody?: string;
  url?: string;
  tag?: string;
  chatId?: string;
  tab?: string;
  requireInteraction?: boolean;
}

export interface PushServerConfig {
  supported: boolean;
  configured: boolean;
  publicKey: string | null;
}

export type SubscribePushResult =
  | {
      ok: true;
      mode: 'push' | 'device';
      subscription: PushSubscription | null;
      pushSubscriptions?: unknown[];
      notice?: string;
    }
  | { ok: false; error: string };

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'Notification' in window
  );
}

export function isWebPushManagerSupported(): boolean {
  return isPushSupported() && 'PushManager' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const clean = base64String.trim();
  const padding = '='.repeat((4 - (clean.length % 4)) % 4);
  const base64 = (clean + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function waitForReadyRegistration(
  fallback: ServiceWorkerRegistration | null
): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null;
  try {
    const ready = await Promise.race<ServiceWorkerRegistration | null>([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 6000)),
    ]);
    return ready || fallback;
  } catch {
    return fallback;
  }
}

async function safeFetchJson<T>(
  url: string,
  init?: RequestInit
): Promise<{ ok: boolean; status: number; data: T | null; isHtml: boolean; error?: string }> {
  try {
    const res = await fetch(url, init);
    const text = await res.text();
    const trimmed = text.trim();
    const contentType = (res.headers.get('content-type') || '').toLowerCase();

    if (!trimmed) {
      return {
        ok: res.ok,
        status: res.status,
        data: null,
        isHtml: false,
        error: res.ok ? undefined : `Server returned ${res.status}`,
      };
    }

    if (
      trimmed.startsWith('<') ||
      contentType.includes('text/html')
    ) {
      return {
        ok: false,
        status: res.status,
        data: null,
        isHtml: true,
        error: 'Push API endpoint is unavailable on this host.',
      };
    }

    try {
      const parsed = JSON.parse(trimmed) as T & { error?: string };
      return {
        ok: res.ok,
        status: res.status,
        data: parsed,
        isHtml: false,
        error: !res.ok && typeof parsed?.error === 'string' ? parsed.error : undefined,
      };
    } catch {
      return {
        ok: false,
        status: res.status,
        data: null,
        isHtml: false,
        error: `Push server returned an unreadable response (${res.status}).`,
      };
    }
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      isHtml: false,
      error: err instanceof Error ? err.message : 'Network error reaching push service.',
    };
  }
}

export async function ensurePushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (existing) {
      return await waitForReadyRegistration(existing);
    }
    const registered = await navigator.serviceWorker.register('/push-sw.js', { scope: '/' });
    return await waitForReadyRegistration(registered);
  } catch {
    return null;
  }
}

export async function getActivePushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushManagerSupported()) return null;
  try {
    const reg =
      (await navigator.serviceWorker.getRegistration('/')) ||
      (await waitForReadyRegistration(null));
    if (!reg || !reg.pushManager) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function fetchPushServerConfig(): Promise<PushServerConfig> {
  const res = await safeFetchJson<{
    supported?: boolean;
    configured?: boolean;
    publicKey?: string | null;
  }>('/api/push/config', { cache: 'no-store' });

  if (!res.ok || !res.data || res.isHtml) {
    return { supported: false, configured: false, publicKey: null };
  }

  const publicKey =
    typeof res.data.publicKey === 'string' && res.data.publicKey.trim().length > 20
      ? res.data.publicKey.trim()
      : null;
  const configured =
    res.data.configured !== undefined ? Boolean(res.data.configured && publicKey) : Boolean(publicKey);

  return {
    supported: res.data.supported !== false,
    configured,
    publicKey,
  };
}

export async function subscribeToWebPush(
  userId: string,
  prefs: PushPrefsPayload
): Promise<SubscribePushResult> {
  if (!isPushSupported()) {
    return { ok: false, error: 'Notifications are not supported in this browser.' };
  }

  try {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Promise.resolve(Notification.requestPermission());
    }
    if (permission !== 'granted') {
      return {
        ok: false,
        error: 'Notification permission was blocked. Enable it in browser site settings.',
      };
    }

    const reg = await ensurePushServiceWorker();
    if (!reg) {
      return { ok: false, error: 'Could not activate background notification worker.' };
    }

    const readyReg = (await waitForReadyRegistration(reg)) || reg;
    const serverConfig = await fetchPushServerConfig();

    if (!isWebPushManagerSupported() || !serverConfig.configured || !serverConfig.publicKey) {
      return {
        ok: true,
        mode: 'device',
        subscription: null,
        notice: !serverConfig.configured
          ? 'Device alerts enabled! (To also wake closed tabs via Web Push, add VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY in host env settings.)'
          : 'Device notifications enabled!',
      };
    }

    let subscription = await readyReg.pushManager.getSubscription();
    if (!subscription) {
      const applicationServerKey = urlBase64ToUint8Array(serverConfig.publicKey);
      subscription = await readyReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
      });
    }

    const saveRes = await safeFetchJson<{
      ok?: boolean;
      error?: string;
      pushSubscriptions?: unknown[];
    }>('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        subscription: subscription.toJSON(),
        prefs,
      }),
    });

    if (!saveRes.ok || saveRes.data?.ok === false) {
      return {
        ok: false,
        error: saveRes.error || saveRes.data?.error || 'Failed to save push subscription.',
      };
    }

    return {
      ok: true,
      mode: 'push',
      subscription,
      pushSubscriptions: Array.isArray(saveRes.data?.pushSubscriptions)
        ? saveRes.data.pushSubscriptions
        : undefined,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to enable push notifications.',
    };
  }
}

export async function unsubscribeFromWebPush(userId: string): Promise<unknown[] | undefined> {
  try {
    const sub = await getActivePushSubscription();
    const endpoint = sub?.endpoint || '';
    if (sub) {
      await sub.unsubscribe().catch(() => {});
    }
    const res = await safeFetchJson<{ ok?: boolean; pushSubscriptions?: unknown[] }>(
      '/api/push/unsubscribe',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, endpoint }),
      }
    );
    return Array.isArray(res.data?.pushSubscriptions) ? res.data.pushSubscriptions : undefined;
  } catch {
    return undefined;
  }
}

export async function syncPushPrefsToServer(
  userId: string,
  prefs: PushPrefsPayload
): Promise<void> {
  if (!userId) return;
  try {
    await fetch('/api/push/prefs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, prefs }),
    });
  } catch {
    // Non-fatal
  }
}

export async function showDeviceNotificationBanner(params: {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}): Promise<boolean> {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted'
  ) {
    return false;
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await ensurePushServiceWorker();
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(params.title, {
          body: params.body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: params.tag || 'tashaan-device-alert',
          data: { url: params.url || '/', tab: 'chats' },
        });
        return true;
      }
    }
    new Notification(params.title, {
      body: params.body,
      icon: '/pwa-192x192.png',
    });
    return true;
  } catch {
    return false;
  }
}

export async function sendTestWebPush(
  userId: string
): Promise<{ ok: boolean; sent?: number; mode?: 'push' | 'device'; error?: string }> {
  const res = await safeFetchJson<{
    ok?: boolean;
    configured?: boolean;
    sent?: number;
    error?: string;
  }>('/api/push/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId }),
  });

  if (res.ok && res.data?.ok && res.data.configured !== false && (res.data.sent || 0) > 0) {
    return { ok: true, mode: 'push', sent: res.data.sent ?? 0 };
  }

  // Fallback to local Service Worker notification banner when VAPID push isn't configured or endpoint returned 0
  const showedLocal = await showDeviceNotificationBanner({
    title: 'Tashaan Alerts Active 🔔',
    body: 'Notifications are working on this device for chats, calls, games & streaks.',
    url: '/?pushTab=chats',
    tag: 'tashaan-test',
  });
  if (showedLocal) {
    return { ok: true, mode: 'device', sent: 1 };
  }

  if (!res.ok) {
    return { ok: false, error: res.error || res.data?.error || 'Failed to send test alert.' };
  }
  return { ok: Boolean(res.data?.ok), mode: 'push', sent: res.data?.sent ?? 0 };
}

export function triggerRemoteWebPush(request: RemotePushRequest): void {
  if (!request.recipientIds.length || !request.title || !request.body) return;
  void fetch('/api/push/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
    keepalive: true,
  }).catch(() => {});
}
