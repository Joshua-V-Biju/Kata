import type { VercelRequest, VercelResponse } from '@vercel/node';
import { runDueHabitRemindersCron, verifyCronAuthorization } from '../_lib/pushServer';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  const auth = verifyCronAuthorization(req.headers);
  if (!auth.authorized) {
    const status = auth.reason?.includes('not configured') ? 500 : 401;
    return res.status(status).json({ error: auth.reason || 'Unauthorized' });
  }

  try {
    const forceParam = Array.isArray(req.query?.force) ? req.query.force[0] : req.query?.force;
    const force = forceParam === '1' || forceParam === 'true';

    const summary = await runDueHabitRemindersCron({ force });
    return res.status(200).json({
      ok: true,
      timestamp: new Date().toISOString(),
      ...summary,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Cron execution failed.';
    return res.status(500).json({ error: errorMsg });
  }
}
