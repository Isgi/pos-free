// Cloudflare Worker: serves the Mini App (dist/ via the ASSETS binding) and runs
// the same tgcloud/ endpoints, handlers and tasks as Telegram Serverless.
//   POST /api/<name>       Mini App calls (header: Authorization: tma <initData>)
//   POST /telegram         Bot webhook: messages + inline buttons (header: X-Telegram-Bot-Api-Secret-Token)
//   POST /telegram/setup   Registers the webhook + menu button (header: X-Setup-Secret)
//   GET  /img/<key>        Product photos from R2 (only if the IMAGES bucket is bound)

import { EndpointError } from './sdk/index.js';
import { setEnv } from './sdk/env.js';
import { verifyInitData } from './initData.js';
import { moveImagesToR2, serveImage } from './images.js';
import { endpoints } from './endpoints.js';
import { getMember } from '../tgcloud/lib/auth.js';
import { can } from '../tgcloud/lib/permissions.js';
import handleMessage from '../tgcloud/handlers/message.js';
import handleCallbackQuery from '../tgcloud/handlers/callback_query.js';
import dailyJobs from '../tgcloud/tasks/dailyJobs.js';
import reconcilePending from '../tgcloud/tasks/reconcilePending.js';
import { api } from './sdk/index.js';

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
});
const refuse = (status, error_type, description, parameters = {}) => json({ ok: false, error_type, description, parameters }, status);

function sameSecret(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function callEndpoint(request, env, name) {
  const mod = Object.hasOwn(endpoints, name) ? endpoints[name] : null;
  if (!mod) return refuse(404, 'NOT_FOUND', 'Unknown endpoint');
  if (!env.BOT_TOKEN) return refuse(500, 'NOT_CONFIGURED', 'BOT_TOKEN secret is not set');

  const auth = request.headers.get('Authorization') ?? '';
  const initData = await verifyInitData(auth.startsWith('tma ') ? auth.slice(4) : '', env.BOT_TOKEN);
  if (!initData) return refuse(401, 'UNAUTHORIZED', 'Open this app from Telegram');

  let input;
  try {
    input = await request.json();
  } catch {
    input = null;
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return refuse(400, 'BAD_REQUEST', 'Body must be a JSON object');

  try {
    const canWrite = async (action) => can(await getMember(initData.user.id), action);
    const result = await mod.default(await moveImagesToR2(env, name, input, canWrite), { initData });
    return json({ ok: true, result: result ?? null });
  } catch (e) {
    if (e instanceof EndpointError) return refuse(400, 'ENDPOINT_ERROR', e.description, e.parameters);
    console.error(`endpoint ${name} failed`, e);
    return refuse(500, 'INTERNAL', 'Internal error');
  }
}

async function telegramWebhook(request, env, ctx) {
  if (!sameSecret(request.headers.get('X-Telegram-Bot-Api-Secret-Token'), env.WEBHOOK_SECRET)) return new Response('Forbidden', { status: 403 });
  const update = await request.json().catch(() => null);
  // Answer Telegram at once; a slow handler must not cause redelivery.
  if (update?.message) {
    ctx.waitUntil(handleMessage(update.message, { update }).catch((e) => console.error('message handler failed', e)));
  } else if (update?.callback_query) {
    ctx.waitUntil(handleCallbackQuery(update.callback_query, { update }).catch((e) => console.error('callback handler failed', e)));
  }
  return new Response('ok');
}

async function setupTelegram(request, env) {
  if (!sameSecret(request.headers.get('X-Setup-Secret'), env.WEBHOOK_SECRET)) return new Response('Forbidden', { status: 403 });
  const origin = new URL(request.url).origin;
  await api.setWebhook({ url: `${origin}/telegram`, secret_token: env.WEBHOOK_SECRET, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true });
  await api.setChatMenuButton({ menu_button: { type: 'web_app', text: 'Open', web_app: { url: `${origin}/` } } });
  const me = await api.getMe();
  return json({ ok: true, bot: me.username, miniAppUrl: `${origin}/`, webhook: `${origin}/telegram` });
}

export default {
  async fetch(request, env, ctx) {
    setEnv(env);
    const url = new URL(request.url);
    const path = url.pathname;
    if (path.startsWith('/api/')) {
      if (request.method !== 'POST') return refuse(405, 'METHOD_NOT_ALLOWED', 'Use POST');
      return callEndpoint(request, env, path.slice(5));
    }
    if (path === '/telegram' && request.method === 'POST') return telegramWebhook(request, env, ctx);
    if (path === '/telegram/setup' && request.method === 'POST') return setupTelegram(request, env);
    if (path.startsWith('/img/')) return serveImage(env, path.slice(5));
    return env.ASSETS.fetch(request);
  },

  async scheduled(_event, env, ctx) {
    setEnv(env);
    // Same order as on Telegram Serverless: rollbacks first, then daily summary/backup.
    // Independent: a failing rollback must not stop the daily summary, and vice versa.
    ctx.waitUntil((async () => {
      await reconcilePending({}, { task: { name: 'reconcilePending' } }).catch((e) => console.error('reconcilePending failed', e));
      await dailyJobs({}, { task: { name: 'dailyJobs' } }).catch((e) => console.error('dailyJobs failed', e));
    })());
  },
};
