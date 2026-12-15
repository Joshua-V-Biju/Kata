import { getStoredAuthUser, getSupabase } from './supabase';

const DEVICE_KEY_STORAGE = 'kata_push_device_key_v1';

export interface WebPushDiagnostics {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  isIos: boolean;
  isStandalone: boolean;
  needsIosHomeScreen: boolean;
  vapidConfigured: boolean;
}

export interface SubscribeWebPushResult {
  ok: boolean;
  permission?: NotificationPermission | 'unsupported';
  deviceCount?: number;
  storage?: 'supabase' | 'local';
  error?: string;
}

export interface TestPushResult {
  ok: boolean;
  status?: number;
  sent?: number;
  pruned?: number;
  failed?: number;
  totalTargets?: number;
  error?: string;
}

const REQUEST_TIMEOUT_MS = 10_000;

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, fallbackValue: T): Promise<T> {
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(fallbackValue);
      }
    }, timeoutMs);

    promise
      .then((val) => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(val);
        }
      })
      .catch(() => {
        if (!settled) {
          settled = true;
          window.clearTimeout(timer);
          resolve(fallbackValue);
        }
      });
  });
}

function uint8ArraysEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/**
 * Converts a URL-safe base64 VAPID public key string into a Uint8Array
 * compatible with PushManager.subscribe({ applicationServerKey }).
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);

  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

export function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches === true ||
    nav.standalone === true
  );
}

export function getWebPushDiagnostics(): WebPushDiagnostics {
  const hasWindow = typeof window !== 'undefined';
  const hasSw = hasWindow && 'serviceWorker' in navigator;
  const hasPush = hasWindow && 'PushManager' in window;
  const hasNotif = hasWindow && 'Notification' in window;

  const isIos = isIosDevice();
  const isStandalone = isStandalonePwa();
  // iOS Safari only exposes Web Push (PushManager) when installed via "Add to Home Screen" (iOS 16.4+)
  const needsIosHomeScreen = isIos && !isStandalone && !hasPush;

  const vapidKey = (import.meta.env.VITE_VAPID_PUBLIC_KEY || '').trim();

  return {
    supported: Boolean(hasSw && hasPush && hasNotif),
    permission: hasNotif ? Notification.permission : 'unsupported',
    isIos,
    isStandalone,
    needsIosHomeScreen,
    vapidConfigured: Boolean(vapidKey),
  };
}

export function getOrCreateDeviceKey(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY_STORAGE);
    if (existing) return existing;
    const created =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_KEY_STORAGE, created);
    return created;
  } catch {
    return 'default-device';
  }
}

export function detectDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Browser';
  const ua = navigator.userAgent || '';

  let os = 'Device';
  if (/Windows/i.test(ua)) os = 'Windows PC';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/iPhone|iPad|iPod/i.test(ua)) os = 'iOS';
  else if (/Mac/i.test(ua)) os = 'Mac';
  else if (/Linux/i.test(ua)) os = 'Linux';

  let mode = 'Browser';
  if (isStandalonePwa()) mode = 'PWA';
  else if (/Edg\//i.test(ua)) mode = 'Edge';
  else if (/Chrome\//i.test(ua)) mode = 'Chrome';
  else if (/Firefox\//i.test(ua)) mode = 'Firefox';
  else if (/Safari\//i.test(ua)) mode = 'Safari';

  return `${os} • ${mode}`;
}

async function getAuthContext(): Promise<{ accessToken: string | null; userId: string | null }> {
  const stored = getStoredAuthUser();
  const fallback = {
    accessToken: null,
    userId: stored?.id || null,
  };

  try {
    const supabase = getSupabase();
    if (supabase) {
      const sessionResult = await withTimeout(supabase.auth.getSession(), 2500, null);
      if (sessionResult?.data?.session) {
        return {
          accessToken: sessionResult.data.session.access_token || null,
          userId: sessionResult.data.session.user?.id || stored?.id || null,
        };
      }
    }
  } catch {
    // Fallback to cached auth user metadata
  }

  return fallback;
}

async function getReadyServiceWorkerRegistration(): Promise<ServiceWorkerRegistration> {
  const existing = await withTimeout(navigator.serviceWorker.getRegistration('/'), 3000, undefined);
  if (!existing) {
    await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  }
  const ready = await withTimeout(navigator.serviceWorker.ready, 5000, existing ?? null);
  if (!ready) {
    throw new Error('Service Worker did not become ready in time. Reload the page and try again.');
  }
  return ready;
}

export async function getActivePushSubscription(): Promise<PushSubscription | null> {
  const diag = getWebPushDiagnostics();
  if (!diag.supported) return null;
  try {
    const reg = await withTimeout(navigator.serviceWorker.getRegistration('/'), 3000, undefined);
    if (!reg) return null;
    return await withTimeout(reg.pushManager.getSubscription(), 3000, null);
  } catch {
    return null;
  }
}

async function postSubscriptionToBackend(subscription: PushSubscription): Promise<{
  ok: boolean;
  deviceCount?: number;
  storage?: 'supabase' | 'local';
  error?: string;
}> {
  const { accessToken, userId } = await getAuthContext();
  const deviceKey = getOrCreateDeviceKey();
  const deviceLabel = detectDeviceLabel();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        deviceKey,
        deviceLabel,
        timezone,
        userId,
      }),
    });

    const rawText = await res.text().catch(() => '');
    let payload: Record<string, any> = {};
    try {
      payload = rawText ? JSON.parse(rawText) : {};
    } catch {
      payload = {};
    }

    if (!res.ok) {
      const detail = payload?.error || rawText.slice(0, 180) || res.statusText || 'Request failed';
      return { ok: false, error: `HTTP ${res.status}: ${detail}` };
    }

    return {
      ok: true,
      deviceCount: payload.deviceCount,
      storage: payload.storage,
    };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, error: 'HTTP 408: Subscription request timed out after 10s.' };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to save push subscription.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

/**
 * Explicitly requests permission on user action, subscribes via PushManager,
 * and saves the PushSubscription for this device on the backend.
 */
export async function enableWebPushNotifications(): Promise<SubscribeWebPushResult> {
  const diag = getWebPushDiagnostics();
  if (diag.needsIosHomeScreen) {
    return {
      ok: false,
      error: 'On iPhone/iPad, tap Share -> "Add to Home Screen" first, then open Kata from your Home Screen to enable Push.',
    };
  }
  if (!diag.supported) {
    return {
      ok: false,
      permission: diag.permission,
      error: 'Web Push notifications are not supported in this browser.',
    };
  }
  if (!diag.vapidConfigured) {
    return {
      ok: false,
      error: 'VITE_VAPID_PUBLIC_KEY is missing. Add your VAPID public key to .env and rebuild.',
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return {
      ok: false,
      permission,
      error:
        permission === 'denied'
          ? 'Notifications are blocked in your browser site settings. Allow notifications for this site and try again.'
          : 'Notification permission prompt was dismissed.',
    };
  }

  try {
    const registration = await getReadyServiceWorkerRegistration();
    const applicationServerKey = urlBase64ToUint8Array(import.meta.env.VITE_VAPID_PUBLIC_KEY.trim());

    let subscription = await registration.pushManager.getSubscription();
    if (subscription?.options?.applicationServerKey) {
      const existingKey = new Uint8Array(subscription.options.applicationServerKey);
      if (!uint8ArraysEqual(existingKey, applicationServerKey)) {
        // Unsubscribe stale VAPID key subscription so push endpoints match the current server key
        await subscription.unsubscribe().catch(() => undefined);
        subscription = null;
      }
    }

    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey,
      });
    }

    const saved = await postSubscriptionToBackend(subscription);
    if (!saved.ok) {
      return {
        ok: false,
        permission,
        error: saved.error || 'Failed to save push subscription to server.',
      };
    }

    return {
      ok: true,
      permission,
      deviceCount: saved.deviceCount,
      storage: saved.storage,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      permission,
      error: err instanceof Error ? err.message : 'Failed to subscribe to Web Push notifications.',
    };
  }
}

/**
 * Unsubscribes the current browser/PWA from Web Push and removes it from backend storage.
 */
export async function disableWebPushNotifications(): Promise<{ ok: boolean; error?: string }> {
  try {
    const subscription = await getActivePushSubscription();
    if (!subscription) {
      return { ok: true };
    }

    const { accessToken } = await getAuthContext();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;

    await fetch('/api/push/subscribe', {
      method: 'DELETE',
      headers,
      body: JSON.stringify({ endpoint: subscription.endpoint }),
    }).catch(() => undefined);

    await subscription.unsubscribe();
    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to disable push notifications.',
    };
  }
}

/**
 * Sends a test Web Push via the backend across all saved devices for the user.
 * Enforces a 10-second AbortController timeout so callers never hang in "Sending...".
 */
export async function sendTestPushNotification(): Promise<TestPushResult> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const { accessToken, userId } = await getAuthContext();
    const deviceKey = getOrCreateDeviceKey();
    const activeSub = await getActivePushSubscription();

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (accessToken) headers['Authorization'] = `Bearer ${accessToken}`;

    const res = await fetch('/api/push/test', {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        subscription: activeSub ? activeSub.toJSON() : undefined,
        deviceKey,
        userId,
      }),
    });

    const rawText = await res.text().catch(() => '');
    let payload: Record<string, any> = {};
    try {
      payload = rawText ? JSON.parse(rawText) : {};
    } catch {
      payload = {};
    }

    if (!res.ok) {
      const detail = payload?.error || rawText.slice(0, 200) || res.statusText || 'Unknown error';
      return {
        ok: false,
        status: res.status,
        sent: payload?.sent,
        pruned: payload?.pruned,
        failed: payload?.failed,
        error: `HTTP ${res.status}: ${detail}`,
      };
    }

    if ((payload?.sent ?? 0) === 0 && ((payload?.failed ?? 0) > 0 || (payload?.pruned ?? 0) > 0)) {
      const firstIssue = Array.isArray(payload.results)
        ? payload.results.find((r: any) => r?.error)?.error
        : undefined;
      return {
        ok: false,
        status: res.status,
        sent: payload.sent,
        pruned: payload.pruned,
        failed: payload.failed,
        totalTargets: payload.totalTargets,
        error: firstIssue || `HTTP ${res.status}: Delivery failed for ${payload.failed} device(s).`,
      };
    }

    return {
      ok: true,
      status: res.status,
      sent: payload.sent,
      pruned: payload.pruned,
      failed: payload.failed,
      totalTargets: payload.totalTargets,
    };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        status: 408,
        error: 'HTTP 408 Timeout: /api/push/test took longer than 10s. Check your server logs or network.',
      };
    }
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to send test push notification.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
