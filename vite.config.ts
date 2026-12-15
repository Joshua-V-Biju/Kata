import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {
  deleteSubscriptionByEndpoint,
  dispatchPushToTargets,
  extractBearerToken,
  listSubscriptionsForOwner,
  runDueHabitRemindersCron,
  savePushSubscription,
  StoredPushSubscription,
  validatePushSubscription,
  verifyCronAuthorization,
  verifySupabaseUser,
} from './api/_lib/pushServer';

function readJsonBody(req: any): Promise<any> {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk: any) => {
      raw += chunk;
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function sendJson(res: any, statusCode: number, data: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(data));
}

function diskStoragePlugin(): Plugin {
  const handler = async (req: any, res: any, next: any) => {
    const reqUrl = new URL(req.url || '/', 'http://localhost');
    const url = reqUrl.pathname;

    if (url === '/api/kata-storage') {
      const filePath = path.resolve(__dirname, 'kata_data.json');
      if (req.method === 'GET') {
        res.setHeader('Content-Type', 'application/json');
        if (fs.existsSync(filePath)) {
          try {
            return res.end(fs.readFileSync(filePath, 'utf-8'));
          } catch (e) {
            return res.end(JSON.stringify(null));
          }
        }
        return res.end(JSON.stringify(null));
      } else if (req.method === 'POST') {
        let body = '';
        req.on('data', (chunk: any) => { body += chunk; });
        req.on('end', () => {
          try {
            fs.writeFileSync(filePath, body, 'utf-8');
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ success: true }));
          } catch (e) {
            res.statusCode = 500;
            return res.end(JSON.stringify({ error: String(e) }));
          }
        });
        return;
      }
    } else if (url === '/api/forge-storage') {
      const filePath = path.resolve(__dirname, 'forge_data.json');
      if (req.method === 'GET') {
        res.setHeader('Content-Type', 'application/json');
        if (fs.existsSync(filePath)) {
          try {
            return res.end(fs.readFileSync(filePath, 'utf-8'));
          } catch (e) {
            return res.end(JSON.stringify(null));
          }
        }
        return res.end(JSON.stringify(null));
      } else if (req.method === 'POST') {
        let body = '';
        req.on('data', (chunk: any) => { body += chunk; });
        req.on('end', () => {
          try {
            fs.writeFileSync(filePath, body, 'utf-8');
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ success: true }));
          } catch (e) {
            res.statusCode = 500;
            return res.end(JSON.stringify({ error: String(e) }));
          }
        });
        return;
      }
    } else if (url === '/api/push/subscribe') {
      const authToken = extractBearerToken(req.headers.authorization);
      const verifiedUser = await verifySupabaseUser(authToken);
      const body = await readJsonBody(req);

      if (req.method === 'POST') {
        const { subscription, deviceKey, deviceLabel, timezone, userId } = body;
        if (!validatePushSubscription(subscription)) {
          return sendJson(res, 400, { error: 'Invalid PushSubscription payload.' });
        }
        if (!deviceKey || typeof deviceKey !== 'string') {
          return sendJson(res, 400, { error: 'deviceKey is required.' });
        }
        const resolvedUserId = verifiedUser?.id || (typeof userId === 'string' && userId ? userId : null);
        const result = await savePushSubscription(
          { subscription, userId: resolvedUserId, deviceKey, deviceLabel, timezone },
          authToken
        );
        return result.ok
          ? sendJson(res, 200, { ok: true, storage: result.storage, deviceCount: result.deviceCount })
          : sendJson(res, 500, { error: result.error });
      }

      if (req.method === 'DELETE') {
        if (!body?.endpoint) {
          return sendJson(res, 400, { error: 'endpoint is required to unsubscribe.' });
        }
        await deleteSubscriptionByEndpoint(body.endpoint, authToken);
        return sendJson(res, 200, { ok: true });
      }

      return sendJson(res, 405, { error: 'Method Not Allowed' });
    } else if (url === '/api/push/test') {
      if (req.method !== 'POST') {
        return sendJson(res, 405, { error: 'Method Not Allowed' });
      }
      try {
        const authToken = extractBearerToken(req.headers.authorization);
        const verifiedUser = await verifySupabaseUser(authToken);
        const body = await readJsonBody(req);
        const resolvedUserId = verifiedUser?.id || (typeof body.userId === 'string' && body.userId ? body.userId : null);

        let targets = await listSubscriptionsForOwner(
          { userId: resolvedUserId, deviceKey: body.deviceKey || null },
          authToken
        );

        if (validatePushSubscription(body.subscription)) {
          const exists = targets.some((t) => t.endpoint === body.subscription.endpoint);
          if (!exists) {
            const directTarget: StoredPushSubscription = {
              user_id: resolvedUserId,
              device_key: body.deviceKey || 'current-device',
              device_label: 'Current Device',
              endpoint: body.subscription.endpoint,
              p256dh: body.subscription.keys.p256dh,
              auth: body.subscription.keys.auth,
              timezone: 'Asia/Kolkata',
            };
            targets = [...targets, directTarget];
          }
        }

        if (targets.length === 0) {
          return sendJson(res, 404, { error: 'No saved push subscriptions found. Enable Notifications first.' });
        }

        const dispatch = await dispatchPushToTargets(
          targets,
          {
            title: body.title || 'Kata • 習慣 Test Alert',
            body:
              body.message ||
              `Push notifications are active! Sent across ${targets.length} registered device${
                targets.length === 1 ? '' : 's'
              }.`,
            url: body.url || '/?view=habits',
            icon: '/icon.svg',
            tag: 'kata-test-notification',
          },
          authToken
        );

        if (dispatch.sent === 0) {
          const firstErr = dispatch.results.find((r) => r.error)?.error || 'Push delivery failed.';
          const status = dispatch.pruned > 0 && dispatch.failed === 0 ? 410 : 502;
          return sendJson(res, status, {
            ok: false,
            error: firstErr,
            totalTargets: targets.length,
            sent: dispatch.sent,
            pruned: dispatch.pruned,
            failed: dispatch.failed,
            results: dispatch.results,
          });
        }

        return sendJson(res, 200, {
          ok: true,
          totalTargets: targets.length,
          sent: dispatch.sent,
          pruned: dispatch.pruned,
          failed: dispatch.failed,
          results: dispatch.results,
        });
      } catch (err: unknown) {
        return sendJson(res, 500, { error: err instanceof Error ? err.message : 'Test push failed.' });
      }
    } else if (url === '/api/push/cron') {
      if (req.method !== 'GET' && req.method !== 'POST') {
        return sendJson(res, 405, { error: 'Method Not Allowed' });
      }
      const auth = verifyCronAuthorization(req.headers);
      if (!auth.authorized) {
        return sendJson(res, auth.reason?.includes('not configured') ? 500 : 401, {
          error: auth.reason || 'Unauthorized',
        });
      }
      try {
        const force = reqUrl.searchParams.get('force') === '1' || reqUrl.searchParams.get('force') === 'true';
        const summary = await runDueHabitRemindersCron({ force });
        return sendJson(res, 200, { ok: true, timestamp: new Date().toISOString(), ...summary });
      } catch (err: unknown) {
        return sendJson(res, 500, { error: err instanceof Error ? err.message : 'Cron failed.' });
      }
    }
    next();
  };

  return {
    name: 'disk-storage-plugin',
    configureServer(server) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use(handler);
    }
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, __dirname, '');
  for (const [k, v] of Object.entries(env)) {
    if (process.env[k] === undefined) {
      process.env[k] = v;
    }
  }

  return {
    root: __dirname,
    envDir: __dirname,
    base: '/',
    plugins: [react(), diskStoragePlugin()],
    server: {
      port: 5173,
      host: true,
      open: true
    },
    build: {
      chunkSizeWarningLimit: 1000,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-react': ['react', 'react-dom'],
            'vendor-icons': ['lucide-react'],
            'vendor-utils': ['canvas-confetti', 'zustand']
          }
        }
      }
    }
  };
});
