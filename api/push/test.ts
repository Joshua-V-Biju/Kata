import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  dispatchPushToTargets,
  extractBearerToken,
  listSubscriptionsForOwner,
  StoredPushSubscription,
  validatePushSubscription,
  verifySupabaseUser,
} from '../_lib/pushServer';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const authToken = extractBearerToken(req.headers.authorization);
    const verifiedUser = await verifySupabaseUser(authToken);
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};

    const { subscription, deviceKey, userId, title, message, url } = body as {
      subscription?: unknown;
      deviceKey?: string;
      userId?: string | null;
      title?: string;
      message?: string;
      url?: string;
    };

    const resolvedUserId = verifiedUser?.id || (typeof userId === 'string' && userId ? userId : null);
    let targets = await listSubscriptionsForOwner(
      { userId: resolvedUserId, deviceKey: typeof deviceKey === 'string' ? deviceKey : null },
      authToken
    );

    // Ensure the current browser subscription is included even if initial DB sync happened concurrently
    if (validatePushSubscription(subscription)) {
      const exists = targets.some((t) => t.endpoint === subscription.endpoint);
      if (!exists) {
        const directTarget: StoredPushSubscription = {
          user_id: resolvedUserId,
          device_key: deviceKey || 'current-device',
          device_label: 'Current Device',
          endpoint: subscription.endpoint,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          timezone: 'Asia/Kolkata',
        };
        targets = [...targets, directTarget];
      }
    }

    if (targets.length === 0) {
      return res.status(404).json({
        error: 'No saved push subscriptions found. Enable Notifications first.',
      });
    }

    const dispatch = await dispatchPushToTargets(
      targets,
      {
        title: title || 'Kata • 習慣 Test Alert',
        body:
          message ||
          `Push notifications are active! Sent across ${targets.length} registered device${
            targets.length === 1 ? '' : 's'
          }.`,
        url: url || '/?view=habits',
        icon: '/icon.svg',
        tag: 'kata-test-notification',
      },
      authToken
    );

    if (dispatch.sent === 0) {
      const firstErr = dispatch.results.find((r) => r.error)?.error || 'Push delivery failed.';
      const status = dispatch.pruned > 0 && dispatch.failed === 0 ? 410 : 502;
      return res.status(status).json({
        ok: false,
        error: firstErr,
        totalTargets: targets.length,
        sent: dispatch.sent,
        pruned: dispatch.pruned,
        failed: dispatch.failed,
        results: dispatch.results,
      });
    }

    return res.status(200).json({
      ok: true,
      totalTargets: targets.length,
      sent: dispatch.sent,
      pruned: dispatch.pruned,
      failed: dispatch.failed,
      results: dispatch.results,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Failed to send test push notification.';
    return res.status(500).json({ error: errorMsg });
  }
}
