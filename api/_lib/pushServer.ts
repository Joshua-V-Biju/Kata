import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { sendNotification, setVapidDetails } from 'web-push';

export interface WebPushKeys {
  p256dh: string;
  auth: string;
}

export interface BrowserPushSubscription {
  endpoint: string;
  expirationTime?: number | null;
  keys: WebPushKeys;
}

export interface StoredPushSubscription {
  id?: string;
  user_id: string | null;
  device_key: string;
  device_label: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  timezone: string;
  last_reminded_date?: string | null;
  last_reminded_at?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  url?: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: Record<string, unknown>;
}

export interface PushSendResult {
  endpoint: string;
  deviceLabel: string;
  status: 'sent' | 'expired' | 'failed';
  statusCode?: number;
  error?: string;
}

interface ReminderSystemConfig {
  enabled?: boolean;
  collegeStartTime?: string;
  collegeEndTime?: string;
  dailyReminderTime?: string;
  repeatIntervalMinutes?: number;
  activeDays?: number[];
  includeTasks?: boolean;
  includeReminders?: boolean;
  quietDuringCollege?: boolean;
}

interface KataCloudState {
  habits?: Array<{
    id: string;
    name: string;
    scheduleDays?: number[];
    archived?: boolean;
  }>;
  dayLogs?: Record<
    string,
    {
      completedHabitIds?: string[];
      tasks?: Array<{
        id: string;
        text: string;
        dueTime?: string;
        completed?: boolean;
        remindAfterCollege?: boolean;
      }>;
    }
  >;
  reminders?: Array<{
    id: string;
    title: string;
    dueDate?: string;
    dueTime?: string;
    completed?: boolean;
    remindAfterCollege?: boolean;
  }>;
  settings?: {
    reminderSystem?: ReminderSystemConfig;
  };
}

const LOCAL_SUBSCRIPTIONS_PATH = path.resolve(process.cwd(), 'push_subscriptions.json');
const LOCAL_KATA_DATA_PATH = path.resolve(process.cwd(), 'kata_data.json');
const DEFAULT_TIMEZONE = 'Asia/Kolkata';

const isVercelProduction = () => process.env.VERCEL === '1';

const getSupabaseEnv = () => {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  return { url, anonKey, serviceRoleKey };
};

/**
 * Configures web-push VAPID credentials from environment variables.
 */
export function ensureVapidConfigured(): { ok: true; publicKey: string } | { ok: false; error: string } {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:notifications@kata.app').trim();

  if (!publicKey || !privateKey) {
    return {
      ok: false,
      error: 'Missing VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY environment variables.',
    };
  }

  setVapidDetails(subject, publicKey, privateKey);
  return { ok: true, publicKey };
}

/**
 * Extracts bearer token from an Authorization header value.
 */
export function extractBearerToken(authHeader?: string | string[]): string | null {
  const value = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!value) return null;
  const match = value.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

/**
 * Validates the cron secret using constant-time comparison.
 */
export function verifyCronAuthorization(headers: Record<string, string | string[] | undefined>): {
  authorized: boolean;
  reason?: string;
} {
  const expectedSecret = (process.env.CRON_SECRET || '').trim();
  if (!expectedSecret) {
    return {
      authorized: false,
      reason: 'CRON_SECRET is not configured on the server.',
    };
  }

  const bearer = extractBearerToken(headers['authorization']);
  const customHeaderRaw = headers['x-cron-secret'];
  const customHeader = Array.isArray(customHeaderRaw) ? customHeaderRaw[0] : customHeaderRaw;
  const candidate = (bearer || customHeader || '').trim();

  if (!candidate) {
    return { authorized: false, reason: 'Missing Authorization Bearer or x-cron-secret header.' };
  }

  const expectedBuf = Buffer.from(expectedSecret, 'utf8');
  const candidateBuf = Buffer.from(candidate, 'utf8');
  if (expectedBuf.length !== candidateBuf.length) {
    return { authorized: false, reason: 'Invalid cron secret.' };
  }

  const match = crypto.timingSafeEqual(expectedBuf, candidateBuf);
  return match ? { authorized: true } : { authorized: false, reason: 'Invalid cron secret.' };
}

/**
 * Verifies a Supabase user JWT via /auth/v1/user so user_id is server-trusted.
 */
export async function verifySupabaseUser(authToken?: string | null): Promise<{ id: string; email?: string } | null> {
  if (!authToken) return null;
  const { url, anonKey, serviceRoleKey } = getSupabaseEnv();
  const apiKey = anonKey || serviceRoleKey;
  if (!url || !apiKey) return null;

  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      method: 'GET',
      signal: AbortSignal.timeout(5000),
      headers: {
        apikey: apiKey,
        Authorization: `Bearer ${authToken}`,
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { id?: string; email?: string };
    return data?.id ? { id: data.id, email: data.email } : null;
  } catch {
    return null;
  }
}

function getSupabaseHeaders(authToken?: string | null, useServiceRole = true): Record<string, string> | null {
  const { url, anonKey, serviceRoleKey } = getSupabaseEnv();
  if (!url) return null;

  const bearer = useServiceRole && serviceRoleKey ? serviceRoleKey : authToken || anonKey;
  const apiKey = serviceRoleKey && useServiceRole ? serviceRoleKey : anonKey;
  if (!apiKey || !bearer) return null;

  return {
    apikey: apiKey,
    Authorization: `Bearer ${bearer}`,
    'Content-Type': 'application/json',
  };
}

// ---------- Local dev JSON store (used only outside Vercel when Supabase table/service key isn't active) ----------

function readLocalSubscriptions(): StoredPushSubscription[] {
  try {
    if (!fs.existsSync(LOCAL_SUBSCRIPTIONS_PATH)) return [];
    const raw = fs.readFileSync(LOCAL_SUBSCRIPTIONS_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalSubscriptions(items: StoredPushSubscription[]): void {
  if (isVercelProduction()) return;
  fs.writeFileSync(LOCAL_SUBSCRIPTIONS_PATH, JSON.stringify(items, null, 2), 'utf8');
}

function upsertLocalSubscription(row: StoredPushSubscription): StoredPushSubscription[] {
  const existing = readLocalSubscriptions();
  const nowIso = new Date().toISOString();
  const idx = existing.findIndex((item) => item.endpoint === row.endpoint);
  if (idx >= 0) {
    existing[idx] = {
      ...existing[idx],
      ...row,
      updated_at: nowIso,
    };
  } else {
    existing.push({
      ...row,
      id: row.id || crypto.randomUUID(),
      created_at: nowIso,
      updated_at: nowIso,
    });
  }
  writeLocalSubscriptions(existing);
  return existing;
}

function deleteLocalSubscriptionByEndpoint(endpoint: string): void {
  if (isVercelProduction()) return;
  const existing = readLocalSubscriptions();
  const filtered = existing.filter((item) => item.endpoint !== endpoint);
  if (filtered.length !== existing.length) {
    writeLocalSubscriptions(filtered);
  }
}

// ---------- Subscription CRUD ----------

export function validatePushSubscription(sub: unknown): sub is BrowserPushSubscription {
  if (!sub || typeof sub !== 'object') return false;
  const candidate = sub as Partial<BrowserPushSubscription>;
  return (
    typeof candidate.endpoint === 'string' &&
    candidate.endpoint.startsWith('https://') &&
    Boolean(candidate.keys) &&
    typeof candidate.keys?.p256dh === 'string' &&
    candidate.keys.p256dh.length > 0 &&
    typeof candidate.keys?.auth === 'string' &&
    candidate.keys.auth.length > 0
  );
}

/**
 * Saves or updates a device's Web Push subscription (supports multiple devices per user).
 */
export async function savePushSubscription(
  input: {
    subscription: BrowserPushSubscription;
    userId: string | null;
    deviceKey: string;
    deviceLabel?: string;
    timezone?: string;
  },
  authToken?: string | null
): Promise<{ ok: true; storage: 'supabase' | 'local'; deviceCount: number } | { ok: false; error: string }> {
  const row: StoredPushSubscription = {
    user_id: input.userId,
    device_key: input.deviceKey,
    device_label: (input.deviceLabel || 'Browser').slice(0, 80),
    endpoint: input.subscription.endpoint,
    p256dh: input.subscription.keys.p256dh,
    auth: input.subscription.keys.auth,
    timezone: input.timezone || DEFAULT_TIMEZONE,
    updated_at: new Date().toISOString(),
  };

  const { url, serviceRoleKey } = getSupabaseEnv();
  const headers = getSupabaseHeaders(authToken, Boolean(serviceRoleKey));
  const canTrySupabase = Boolean(url && headers && (serviceRoleKey || (authToken && input.userId)));

  if (canTrySupabase && headers) {
    try {
      const res = await fetch(`${url}/rest/v1/kata_push_subscriptions?on_conflict=endpoint`, {
        method: 'POST',
        signal: AbortSignal.timeout(5000),
        headers: {
          ...headers,
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify(row),
      });

      if (res.ok) {
        const siblings = await listSubscriptionsForOwner(
          { userId: input.userId, deviceKey: input.deviceKey },
          authToken
        );
        if (!isVercelProduction()) {
          upsertLocalSubscription(row);
        }
        return {
          ok: true,
          storage: 'supabase',
          deviceCount: Math.max(1, siblings.length),
        };
      }

      const errText = await res.text();
      if (isVercelProduction()) {
        return {
          ok: false,
          error: `Supabase subscription save failed (${res.status}): ${errText}. Ensure migration kata_push_subscriptions is applied.`,
        };
      }
      console.warn('[Kata Push] Supabase unavailable in local dev, using push_subscriptions.json:', errText);
    } catch (err) {
      if (isVercelProduction()) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Failed to reach Supabase.',
        };
      }
    }
  } else if (isVercelProduction()) {
    return {
      ok: false,
      error:
        'Sign in with your Kata account (or configure SUPABASE_SERVICE_ROLE_KEY on Vercel) to register push devices in production.',
    };
  }

  // Local dev fallback
  const allLocal = upsertLocalSubscription(row);
  const matching = allLocal.filter((item) =>
    input.userId ? item.user_id === input.userId : item.device_key === input.deviceKey
  );
  return {
    ok: true,
    storage: 'local',
    deviceCount: Math.max(1, matching.length),
  };
}

/**
 * Removes a PushSubscription by endpoint from Supabase and/or local fallback storage.
 */
export async function deleteSubscriptionByEndpoint(
  endpoint: string,
  authToken?: string | null
): Promise<boolean> {
  let deleted = false;
  const { url, serviceRoleKey } = getSupabaseEnv();
  const headers = getSupabaseHeaders(authToken, Boolean(serviceRoleKey));

  if (url && headers) {
    try {
      const encoded = encodeURIComponent(endpoint);
      const res = await fetch(`${url}/rest/v1/kata_push_subscriptions?endpoint=eq.${encoded}`, {
        method: 'DELETE',
        signal: AbortSignal.timeout(5000),
        headers,
      });
      if (res.ok) deleted = true;
    } catch {
      // Ignore network failure during cleanup
    }
  }

  if (!isVercelProduction()) {
    deleteLocalSubscriptionByEndpoint(endpoint);
    deleted = true;
  }

  return deleted;
}

/**
 * Lists all active device subscriptions belonging to a user (or anonymous device key).
 */
export async function listSubscriptionsForOwner(
  owner: { userId: string | null; deviceKey?: string | null },
  authToken?: string | null
): Promise<StoredPushSubscription[]> {
  const { url, serviceRoleKey } = getSupabaseEnv();
  const headers = getSupabaseHeaders(authToken, Boolean(serviceRoleKey));

  if (url && headers && (owner.userId || (owner.deviceKey && serviceRoleKey))) {
    try {
      const filter = owner.userId
        ? `user_id=eq.${encodeURIComponent(owner.userId)}`
        : `device_key=eq.${encodeURIComponent(owner.deviceKey || '')}`;
      const res = await fetch(`${url}/rest/v1/kata_push_subscriptions?select=*&${filter}`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
        headers,
      });
      if (res.ok) {
        const rows = (await res.json()) as StoredPushSubscription[];
        if (Array.isArray(rows) && rows.length > 0) {
          return rows;
        }
      }
    } catch {
      // Fall through to local dev list if outside Vercel
    }
  }

  if (!isVercelProduction()) {
    const local = readLocalSubscriptions();
    return local.filter((item) => {
      if (owner.userId && item.user_id === owner.userId) return true;
      if (owner.deviceKey && item.device_key === owner.deviceKey) return true;
      return false;
    });
  }

  return [];
}

/**
 * Lists every stored subscription across all users for the scheduled cron job.
 */
async function listAllSubscriptionsForCron(): Promise<StoredPushSubscription[]> {
  const { url, serviceRoleKey } = getSupabaseEnv();
  if (url && serviceRoleKey) {
    const headers = getSupabaseHeaders(null, true);
    if (headers) {
      try {
        const res = await fetch(`${url}/rest/v1/kata_push_subscriptions?select=*`, {
          method: 'GET',
          signal: AbortSignal.timeout(5000),
          headers,
        });
        if (res.ok) {
          const rows = (await res.json()) as StoredPushSubscription[];
          if (Array.isArray(rows)) return rows;
        }
      } catch {
        // Fallback below in non-Vercel dev
      }
    }
  }

  if (!isVercelProduction()) {
    return readLocalSubscriptions();
  }

  return [];
}

async function markSubscriptionReminded(endpoint: string, dateStr: string, timestampMs: number): Promise<void> {
  const { url, serviceRoleKey } = getSupabaseEnv();
  const headers = getSupabaseHeaders(null, true);
  if (url && serviceRoleKey && headers) {
    try {
      await fetch(
        `${url}/rest/v1/kata_push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}`,
        {
          method: 'PATCH',
          signal: AbortSignal.timeout(5000),
          headers,
          body: JSON.stringify({
            last_reminded_date: dateStr,
            last_reminded_at: timestampMs,
            updated_at: new Date().toISOString(),
          }),
        }
      );
    } catch {
      // Non-fatal
    }
  }

  if (!isVercelProduction()) {
    const items = readLocalSubscriptions();
    const idx = items.findIndex((i) => i.endpoint === endpoint);
    if (idx >= 0) {
      items[idx].last_reminded_date = dateStr;
      items[idx].last_reminded_at = timestampMs;
      items[idx].updated_at = new Date().toISOString();
      writeLocalSubscriptions(items);
    }
  }
}

// ---------- Web Push Dispatch with 410 / 404 Auto-Cleanup ----------

export async function dispatchPushToTargets(
  targets: StoredPushSubscription[],
  payload: PushNotificationPayload,
  authToken?: string | null
): Promise<{
  sent: number;
  pruned: number;
  failed: number;
  results: PushSendResult[];
}> {
  const vapid = ensureVapidConfigured();
  if (!vapid.ok) {
    throw new Error(vapid.error);
  }

  const serialized = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/?view=habits',
    icon: payload.icon || '/icon.svg',
    badge: payload.badge || '/icon.svg',
    tag: payload.tag || 'kata-habit-reminder',
    data: payload.data || {},
  });

  const results: PushSendResult[] = [];
  let sent = 0;
  let pruned = 0;
  let failed = 0;

  await Promise.all(
    targets.map(async (sub) => {
      try {
        await sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          serialized,
          { TTL: 86400, timeout: 8000, urgency: 'high' }
        );
        sent += 1;
        results.push({
          endpoint: sub.endpoint,
          deviceLabel: sub.device_label,
          status: 'sent',
          statusCode: 201,
        });
      } catch (err: unknown) {
        const pushErr = err as { statusCode?: number; body?: string; message?: string };
        const statusCode = pushErr?.statusCode;
        const rawBody = pushErr?.body ? ` - ${String(pushErr.body).slice(0, 140)}` : '';

        // Clean up stale / revoked endpoints automatically on 410 Gone or 404 Not Found
        if (statusCode === 410 || statusCode === 404) {
          await deleteSubscriptionByEndpoint(sub.endpoint, authToken);
          pruned += 1;
          results.push({
            endpoint: sub.endpoint,
            deviceLabel: sub.device_label,
            status: 'expired',
            statusCode,
            error: `Subscription expired (${statusCode}) and removed. Re-enable notifications.`,
          });
        } else {
          failed += 1;
          results.push({
            endpoint: sub.endpoint,
            deviceLabel: sub.device_label,
            status: 'failed',
            statusCode,
            error: `${statusCode ? `Push service ${statusCode}: ` : ''}${pushErr?.message || 'Push delivery failed.'}${rawBody}`,
          });
        }
      }
    })
  );

  return { sent, pruned, failed, results };
}

// ---------- Due Habit & Reminder Evaluation for Cron ----------

function parseMinutes24Or12(timeStr?: string): number | null {
  if (!timeStr) return null;
  const trimmed = timeStr.trim();
  const m12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (m12) {
    let h = parseInt(m12[1], 10);
    const m = parseInt(m12[2], 10);
    const p = m12[3].toLowerCase();
    if (p === 'pm' && h !== 12) h += 12;
    if (p === 'am' && h === 12) h = 0;
    return h * 60 + m;
  }
  const m24 = trimmed.match(/^(\d{1,2}):(\d{2})$/);
  if (m24) {
    return parseInt(m24[1], 10) * 60 + parseInt(m24[2], 10);
  }
  return null;
}

function getZonedClock(timezone: string, now = new Date()): {
  dateStr: string;
  dayOfWeek: number;
  minutesOfDay: number;
} {
  let validTz = DEFAULT_TIMEZONE;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timezone });
    validTz = timezone || DEFAULT_TIMEZONE;
  } catch {
    validTz = DEFAULT_TIMEZONE;
  }

  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: validTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);

  const map: Record<string, string> = {};
  for (const part of parts) {
    map[part.type] = part.value;
  }

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };

  const hour = Number(map.hour || '0');
  const minute = Number(map.minute || '0');
  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    dayOfWeek: weekdayMap[map.weekday] ?? now.getDay(),
    minutesOfDay: hour * 60 + minute,
  };
}

async function fetchUserKataState(userId: string | null): Promise<KataCloudState | null> {
  const { url, serviceRoleKey } = getSupabaseEnv();
  if (userId && url && serviceRoleKey) {
    const headers = getSupabaseHeaders(null, true);
    if (headers) {
      try {
        const res = await fetch(
          `${url}/rest/v1/kata_user_data?select=kata_data&user_id=eq.${encodeURIComponent(userId)}&limit=1`,
          { method: 'GET', signal: AbortSignal.timeout(5000), headers }
        );
        if (res.ok) {
          const rows = (await res.json()) as Array<{ kata_data?: KataCloudState }>;
          if (rows?.[0]?.kata_data) return rows[0].kata_data;
        }
      } catch {
        // Ignore and try local dev fallback below
      }
    }
  }

  if (!isVercelProduction() && fs.existsSync(LOCAL_KATA_DATA_PATH)) {
    try {
      const raw = fs.readFileSync(LOCAL_KATA_DATA_PATH, 'utf8');
      return JSON.parse(raw) as KataCloudState;
    } catch {
      return null;
    }
  }

  return null;
}

function buildDueReminderPayload(
  kataData: KataCloudState | null,
  sub: StoredPushSubscription,
  now: Date,
  force: boolean
): { shouldSend: boolean; dateStr: string; payload?: PushNotificationPayload; reason?: string } {
  const tz = sub.timezone || DEFAULT_TIMEZONE;
  const clock = getZonedClock(tz, now);
  const remConfig: ReminderSystemConfig = {
    enabled: true,
    collegeStartTime: '09:20',
    collegeEndTime: '16:10',
    dailyReminderTime: '16:10',
    repeatIntervalMinutes: 60,
    activeDays: [0, 1, 2, 3, 4, 5, 6],
    includeTasks: true,
    includeReminders: true,
    quietDuringCollege: true,
    ...(kataData?.settings?.reminderSystem || {}),
  };

  const habits = kataData?.habits || [];
  const todayLog = kataData?.dayLogs?.[clock.dateStr];
  const completedIds = new Set(todayLog?.completedHabitIds || []);

  const dueHabits = habits.filter((h) => {
    if (h.archived) return false;
    const days = Array.isArray(h.scheduleDays) ? h.scheduleDays : [0, 1, 2, 3, 4, 5, 6];
    return days.includes(clock.dayOfWeek) && !completedIds.has(h.id);
  });

  const dueTasks =
    remConfig.includeTasks !== false
      ? (todayLog?.tasks || []).filter((t) => !t.completed && t.remindAfterCollege !== false)
      : [];

  const dueReminders =
    remConfig.includeReminders !== false
      ? (kataData?.reminders || []).filter(
          (r) =>
            !r.completed &&
            ((r.dueDate && r.dueDate <= clock.dateStr) || r.remindAfterCollege !== false)
        )
      : [];

  const totalDue = dueHabits.length + dueTasks.length + dueReminders.length;

  let slotTag = `${clock.dateStr}-force`;

  if (!force) {
    if (remConfig.enabled === false) {
      return { shouldSend: false, dateStr: clock.dateStr, reason: 'Reminder system disabled' };
    }

    const activeDays = remConfig.activeDays || [0, 1, 2, 3, 4, 5, 6];
    if (!activeDays.includes(clock.dayOfWeek)) {
      return { shouldSend: false, dateStr: clock.dateStr, reason: 'Inactive day of week' };
    }

    const collegeStart = parseMinutes24Or12(remConfig.collegeStartTime) ?? 9 * 60 + 20;
    const collegeEnd = parseMinutes24Or12(remConfig.collegeEndTime) ?? 16 * 60 + 10;
    const dailyTime = parseMinutes24Or12(remConfig.dailyReminderTime) ?? collegeEnd;

    if (remConfig.quietDuringCollege !== false && clock.minutesOfDay >= collegeStart && clock.minutesOfDay < collegeEnd) {
      return { shouldSend: false, dateStr: clock.dateStr, reason: 'Within college quiet hours' };
    }

    if (totalDue === 0) {
      return { shouldSend: false, dateStr: clock.dateStr, reason: 'All habits and tasks completed' };
    }

    const lastRemindedClock =
      sub.last_reminded_at && Number.isFinite(sub.last_reminded_at)
        ? getZonedClock(tz, new Date(sub.last_reminded_at))
        : null;
    const lastRemindedMinutesToday =
      lastRemindedClock && lastRemindedClock.dateStr === clock.dateStr
        ? lastRemindedClock.minutesOfDay
        : sub.last_reminded_date === clock.dateStr
        ? dailyTime
        : -1;

    // Check if an explicit dueTime task or reminder just arrived inside this 15-minute window
    const timedMatch = [...(todayLog?.tasks || []), ...(kataData?.reminders || [])].find((item) => {
      if (item.completed || !('dueTime' in item) || !item.dueTime) return false;
      const targetMins = parseMinutes24Or12(item.dueTime);
      if (targetMins === null) return false;
      const inWindow = clock.minutesOfDay >= targetMins && clock.minutesOfDay < targetMins + 15;
      const alreadySentForSlot = lastRemindedMinutesToday >= targetMins;
      return inWindow && !alreadySentForSlot;
    });

    const effectiveTrigger = Math.max(collegeEnd, dailyTime);
    if (timedMatch) {
      slotTag = `${clock.dateStr}-timed-${parseMinutes24Or12((timedMatch as { dueTime?: string }).dueTime)}`;
    } else {
      if (clock.minutesOfDay < effectiveTrigger || clock.minutesOfDay >= 23 * 60 + 30) {
        return { shouldSend: false, dateStr: clock.dateStr, reason: 'Outside reminder window' };
      }

      // Strictly idempotent slot bucketing for 5-10 min cron runs:
      // Each repeat interval window (slot 0 = 16:10..17:09, slot 1 = 17:10..18:09, etc.) fires at most once.
      const repeatMins = remConfig.repeatIntervalMinutes ?? 60;
      if (repeatMins <= 0) {
        if (sub.last_reminded_date === clock.dateStr) {
          return { shouldSend: false, dateStr: clock.dateStr, reason: 'Already reminded today' };
        }
        slotTag = `${clock.dateStr}-daily`;
      } else {
        const currentSlot = Math.floor((clock.minutesOfDay - effectiveTrigger) / repeatMins);
        if (lastRemindedMinutesToday >= effectiveTrigger) {
          const lastSlot = Math.floor((lastRemindedMinutesToday - effectiveTrigger) / repeatMins);
          if (lastSlot >= currentSlot) {
            return { shouldSend: false, dateStr: clock.dateStr, reason: 'Idempotent window already sent' };
          }
        }
        slotTag = `${clock.dateStr}-slot-${currentSlot}`;
      }
    }
  }

  const parts: string[] = [];
  if (dueHabits.length > 0) {
    const firstNames = dueHabits
      .slice(0, 2)
      .map((h) => h.name)
      .join(', ');
    parts.push(`${dueHabits.length} habit${dueHabits.length === 1 ? '' : 's'} (${firstNames})`);
  }
  if (dueTasks.length > 0) {
    parts.push(`${dueTasks.length} task${dueTasks.length === 1 ? '' : 's'}`);
  }
  if (dueReminders.length > 0) {
    parts.push(`${dueReminders.length} reminder${dueReminders.length === 1 ? '' : 's'}`);
  }

  const body =
    parts.length > 0
      ? `Remaining today: ${parts.join(' • ')}. Lock in!`
      : 'All habits complete for today — check in to review your streak!';

  return {
    shouldSend: true,
    dateStr: clock.dateStr,
    payload: {
      title: 'Kata • 習慣 Daily Check-In',
      body,
      url: '/?view=habits',
      icon: '/icon.svg',
      badge: '/icon.svg',
      tag: `kata-reminder-${slotTag}`,
    },
  };
}

/**
 * Evaluates due habit/task reminders for every registered device and sends Web Push alerts.
 */
export async function runDueHabitRemindersCron(options?: { force?: boolean }): Promise<{
  checkedDevices: number;
  sent: number;
  pruned: number;
  skipped: number;
  failed: number;
}> {
  const vapid = ensureVapidConfigured();
  if (!vapid.ok) {
    throw new Error(vapid.error);
  }

  const allSubs = await listAllSubscriptionsForCron();
  if (allSubs.length === 0) {
    return { checkedDevices: 0, sent: 0, pruned: 0, skipped: 0, failed: 0 };
  }

  const now = new Date();
  const force = Boolean(options?.force);

  // Cache kata_data lookup per unique user_id
  const userStateCache = new Map<string, KataCloudState | null>();
  let totalSent = 0;
  let totalPruned = 0;
  let totalSkipped = 0;
  let totalFailed = 0;

  for (const sub of allSubs) {
    const cacheKey = sub.user_id || '__local__';
    if (!userStateCache.has(cacheKey)) {
      userStateCache.set(cacheKey, await fetchUserKataState(sub.user_id));
    }
    const kataData = userStateCache.get(cacheKey) || null;
    const evaluation = buildDueReminderPayload(kataData, sub, now, force);

    if (!evaluation.shouldSend || !evaluation.payload) {
      totalSkipped += 1;
      continue;
    }

    const result = await dispatchPushToTargets([sub], evaluation.payload);
    totalSent += result.sent;
    totalPruned += result.pruned;
    totalFailed += result.failed;

    if (result.sent > 0) {
      await markSubscriptionReminded(sub.endpoint, evaluation.dateStr, now.getTime());
    }
  }

  return {
    checkedDevices: allSubs.length,
    sent: totalSent,
    pruned: totalPruned,
    skipped: totalSkipped,
    failed: totalFailed,
  };
}
