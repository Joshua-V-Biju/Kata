import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  deleteSubscriptionByEndpoint,
  extractBearerToken,
  savePushSubscription,
  validatePushSubscription,
  verifySupabaseUser,
} from '../_lib/pushServer';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const authToken = extractBearerToken(req.headers.authorization);
  const verifiedUser = await verifySupabaseUser(authToken);

  if (req.method === 'POST') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const { subscription, deviceKey, deviceLabel, timezone, userId } = body as {
      subscription?: unknown;
      deviceKey?: string;
      deviceLabel?: string;
      timezone?: string;
      userId?: string | null;
    };

    if (!validatePushSubscription(subscription)) {
      return res.status(400).json({ error: 'Invalid PushSubscription payload.' });
    }

    if (!deviceKey || typeof deviceKey !== 'string') {
      return res.status(400).json({ error: 'deviceKey is required.' });
    }

    const resolvedUserId = verifiedUser?.id || (typeof userId === 'string' && userId ? userId : null);
    const result = await savePushSubscription(
      {
        subscription,
        userId: resolvedUserId,
        deviceKey,
        deviceLabel,
        timezone,
      },
      authToken
    );

    if (!result.ok) {
      return res.status(500).json({ error: result.error });
    }

    return res.status(200).json({
      ok: true,
      storage: result.storage,
      deviceCount: result.deviceCount,
    });
  }

  if (req.method === 'DELETE') {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const endpoint = typeof body?.endpoint === 'string' ? body.endpoint : '';

    if (!endpoint) {
      return res.status(400).json({ error: 'endpoint is required to unsubscribe.' });
    }

    await deleteSubscriptionByEndpoint(endpoint, authToken);
    return res.status(200).json({ ok: true });
  }

  res.setHeader('Allow', 'POST, DELETE');
  return res.status(405).json({ error: 'Method Not Allowed' });
}
