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

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function ensurePushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isPushSupported()) return null;
  try {
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (existing) {
      return existing;
    }
    const registered = await navigator.serviceWorker.register('/push-sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;
    return registered;
  } catch {
    return null;
  }
}

export async function getActivePushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const reg =
      (await navigator.serviceWorker.getRegistration('/')) ||
      (await navigator.serviceWorker.ready.catch(() => null));
    if (!reg || !reg.pushManager) return null;
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

async function fetchVapidPublicKey(): Promise<string> {
  const res = await fetch('/api/push/config');
  if (!res.ok) {
    throw new Error('Could not load push configuration from server.');
  }
  const data = (await res.json()) as { publicKey?: string };
  if (!data.publicKey || typeof data.publicKey !== 'string') {
    throw new Error('Server did not provide a valid VAPID public key.');
  }
  return data.publicKey;
}

export async function subscribeToWebPush(
  userId: string,
  prefs: PushPrefsPayload
): Promise<{ ok: true; subscription: PushSubscription } | { ok: false; error: string }> {
  if (!isPushSupported()) {
    return { ok: false, error: 'Web Push is not supported in this browser.' };
  }

  try {
    let permission = Notification.permission;
    if (permission === 'default') {
      permission = await Notification.requestPermission();
    }
    if (permission !== 'granted') {
      return {
        ok: false,
        error: 'Notification permission was blocked. Enable it in browser site settings.',
      };
    }

    const reg = await ensurePushServiceWorker();
    if (!reg) {
      return { ok: false, error: 'Could not register background service worker.' };
    }

    const readyReg = await navigator.serviceWorker.ready.catch(() => reg);
    let subscription = await readyReg.pushManager.getSubscription();

    if (!subscription) {
      const publicKey = await fetchVapidPublicKey();
      const applicationServerKey = urlBase64ToUint8Array(publicKey);
      subscription = await readyReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
      });
    }

    const saveRes = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId,
        subscription: subscription.toJSON(),
        prefs,
      }),
    });

    if (!saveRes.ok) {
      const errData = (await saveRes.json().catch(() => ({}))) as { error?: string };
      return { ok: false, error: errData.error || 'Failed to save push subscription.' };
    }

    return { ok: true, subscription };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to enable push notifications.',
    };
  }
}

export async function unsubscribeFromWebPush(userId: string): Promise<void> {
  try {
    const sub = await getActivePushSubscription();
    const endpoint = sub?.endpoint || '';
    if (sub) {
      await sub.unsubscribe().catch(() => {});
    }
    await fetch('/api/push/unsubscribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, endpoint }),
    }).catch(() => {});
  } catch {
    // Best-effort cleanup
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

export async function sendTestWebPush(
  userId: string
): Promise<{ ok: boolean; sent?: number; error?: string }> {
  try {
    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      sent?: number;
      error?: string;
    };
    if (!res.ok) {
      return { ok: false, error: data.error || 'Failed to send test alert.' };
    }
    return { ok: Boolean(data.ok), sent: data.sent ?? 0 };
  } catch {
    return { ok: false, error: 'Network error while sending test alert.' };
  }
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
